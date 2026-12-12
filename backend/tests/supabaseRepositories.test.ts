import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../src/config/env';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../src/errors/AppError';
import { createSupabaseClient } from '../src/repositories/supabase/supabaseClient';
import { SupabaseBookingRepository } from '../src/repositories/supabase/SupabaseBookingRepository';
import { SupabaseEventRepository } from '../src/repositories/supabase/SupabaseEventRepository';
import { SupabaseUserRepository } from '../src/repositories/supabase/SupabaseUserRepository';

function createQueryBuilderMock(result: { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {};
  const chainMethods = [
    'select',
    'insert',
    'update',
    'delete',
    'eq',
    'ilike',
    'gt',
    'gte',
    'lte',
    'order',
  ];
  for (const method of chainMethods) {
    builder[method] = vi.fn(() => builder);
  }
  builder.maybeSingle = vi.fn().mockResolvedValue(result);
  builder.single = vi.fn().mockResolvedValue(result);
  builder.then = (resolve: (value: unknown) => void) => Promise.resolve(result).then(resolve);
  return builder;
}

const sampleEventRow = {
  id: 'e-1',
  event_code: 'CON-1',
  name: 'Synth Night',
  venue: 'Indigo Arena',
  category: 'concert',
  date_time: '2027-01-01T18:00:00.000Z',
  ticket_price: '1200.00',
  seats_available: 50,
  created_by: 'u-admin',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

describe('Supabase Repositories & Config', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('Environment Config & Supabase Client', () => {
    it('loads valid Supabase and JWT config and initializes Supabase client', () => {
      process.env.SUPABASE_URL = 'https://demo.supabase.co';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
      process.env.JWT_SECRET = 'jwt-secret';
      process.env.PORT = '4500';
      process.env.ADMIN_INVITE_CODE = 'INVITE';

      const config = loadConfig();
      expect(config).toMatchObject({
        port: 4500,
        supabaseUrl: 'https://demo.supabase.co',
        supabaseServiceRoleKey: 'service-role-key',
        jwtSecret: 'jwt-secret',
        adminInviteCode: 'INVITE',
      });

      const client = createSupabaseClient(config.supabaseUrl, config.supabaseServiceRoleKey);
      expect(client).toBeDefined();
    });

    it('throws clear error when required Supabase env vars are missing', () => {
      delete process.env.SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      delete process.env.JWT_SECRET;

      expect(() => loadConfig()).toThrow(/Missing required environment variables/);
    });
  });

  describe('SupabaseUserRepository', () => {
    it('maps database snake_case user row to domain User for findByEmail and findById', async () => {
      const row = {
        id: 'u-1',
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        password_hash: 'hashed',
        role: 'admin',
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      };
      const builder = createQueryBuilderMock({ data: row, error: null });
      const client = { from: vi.fn(() => builder) } as never;
      const repo = new SupabaseUserRepository(client);

      const byEmail = await repo.findByEmail('  ADA@example.com ');
      expect(builder.eq).toHaveBeenCalledWith('email', 'ada@example.com');
      expect(byEmail?.passwordHash).toBe('hashed');

      const byId = await repo.findById('u-1');
      expect(builder.eq).toHaveBeenCalledWith('id', 'u-1');
      expect(byId?.role).toBe('admin');
    });

    it('creates user and throws ConflictError on Postgres unique_violation (23505)', async () => {
      const okBuilder = createQueryBuilderMock({
        data: {
          id: 'u-2',
          name: 'Grace Hopper',
          email: 'grace@example.com',
          password_hash: 'hash',
          role: 'user',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        },
        error: null,
      });
      const okRepo = new SupabaseUserRepository({ from: vi.fn(() => okBuilder) } as never);
      const created = await okRepo.create({
        name: 'Grace Hopper',
        email: 'grace@example.com',
        passwordHash: 'hash',
        role: 'user',
      });
      expect(created.email).toBe('grace@example.com');

      const dupBuilder = createQueryBuilderMock({
        data: null,
        error: { code: '23505', message: 'duplicate key value violates unique constraint' },
      });
      const dupRepo = new SupabaseUserRepository({ from: vi.fn(() => dupBuilder) } as never);
      await expect(
        dupRepo.create({
          name: 'Dup',
          email: 'dup@example.com',
          passwordHash: 'hash',
          role: 'user',
        })
      ).rejects.toBeInstanceOf(ConflictError);
    });
  });

  describe('SupabaseEventRepository', () => {
    it('handles create, findById, findByCode, findUpcoming, update, and delete', async () => {
      const singleBuilder = createQueryBuilderMock({ data: sampleEventRow, error: null });
      const repo = new SupabaseEventRepository({ from: vi.fn(() => singleBuilder) } as never);

      const created = await repo.create({
        eventCode: 'CON-1',
        name: 'Synth Night',
        venue: 'Indigo Arena',
        category: 'concert',
        dateTime: '2027-01-01T18:00:00.000Z',
        ticketPrice: 1200,
        seatsAvailable: 50,
      });
      expect(created.id).toBe('e-1');

      const byId = await repo.findById('e-1');
      expect(byId?.eventCode).toBe('CON-1');

      const byCode = await repo.findByCode('CON-1');
      expect(byCode?.name).toBe('Synth Night');

      const updated = await repo.update('e-1', { name: 'Synth Night v2', ticketPrice: 1300 });
      expect(updated?.id).toBe('e-1');

      const listBuilder = createQueryBuilderMock({ data: [sampleEventRow], error: null });
      const listRepo = new SupabaseEventRepository({ from: vi.fn(() => listBuilder) } as never);
      const upcoming = await listRepo.findUpcoming(new Date('2026-12-12T00:00:00.000Z'));
      expect(upcoming).toHaveLength(1);

      const delBuilder = createQueryBuilderMock({ data: [{ id: 'e-1' }], error: null });
      const delRepo = new SupabaseEventRepository({ from: vi.fn(() => delBuilder) } as never);
      expect(await delRepo.delete('e-1')).toBe(true);
    });

    it('maps duplicate event_code (23505) on create and update to ConflictError', async () => {
      const builder = createQueryBuilderMock({
        data: null,
        error: { code: '23505', message: 'duplicate event_code' },
      });
      const repo = new SupabaseEventRepository({ from: vi.fn(() => builder) } as never);

      await expect(
        repo.create({
          eventCode: 'CON-1',
          name: 'Dup',
          venue: 'V',
          category: 'concert',
          dateTime: '2027-01-01T18:00:00.000Z',
          ticketPrice: 100,
          seatsAvailable: 10,
        })
      ).rejects.toBeInstanceOf(ConflictError);

      await expect(repo.update('e-1', { eventCode: 'CON-1' })).rejects.toBeInstanceOf(
        ConflictError
      );
    });

    it('applies upcoming filter and search criteria when querying Supabase', async () => {
      const builder = createQueryBuilderMock({
        data: [sampleEventRow],
        error: null,
      });
      const client = { from: vi.fn(() => builder) } as never;
      const repo = new SupabaseEventRepository(client);

      const now = new Date('2026-12-12T00:00:00.000Z');
      const events = await repo.search(
        {
          name: 'Synth',
          venue: 'Indigo',
          category: 'concert',
          startDate: '2026-12-20T00:00:00.000Z',
          endDate: '2027-02-01T00:00:00.000Z',
          minPrice: 500,
          maxPrice: 2000,
        },
        now
      );

      expect(builder.gt).toHaveBeenCalledWith('date_time', now.toISOString());
      expect(builder.ilike).toHaveBeenCalledWith('name', '%Synth%');
      expect(builder.ilike).toHaveBeenCalledWith('venue', '%Indigo%');
      expect(builder.ilike).toHaveBeenCalledWith('category', 'concert');
      expect(builder.gte).toHaveBeenCalledWith('ticket_price', 500);
      expect(builder.lte).toHaveBeenCalledWith('ticket_price', 2000);
      expect(events[0].ticketPrice).toBe(1200);
      expect(events[0].eventCode).toBe('CON-1');
    });

    it('calls add_event_seats RPC and maps EVENT_NOT_FOUND to NotFoundError', async () => {
      const okClient = {
        rpc: vi.fn().mockResolvedValue({
          data: { id: 'e-1', seatsAvailable: 75 },
          error: null,
        }),
      } as never;
      const okRepo = new SupabaseEventRepository(okClient);
      const updated = await okRepo.addSeats('e-1', 25);
      expect(updated.seatsAvailable).toBe(75);

      const errClient = {
        rpc: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'EVENT_NOT_FOUND: Event not found', code: 'P0002' },
        }),
      } as never;
      const errRepo = new SupabaseEventRepository(errClient);

      await expect(errRepo.addSeats('missing-id', 25)).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('SupabaseBookingRepository', () => {
    it('calls book_event_tickets and cancel_event_booking RPCs cleanly', async () => {
      const rpcPayload = {
        booking: {
          id: 'b-1',
          userId: 'u-1',
          eventId: 'e-1',
          tickets: 2,
          unitPrice: 500,
          totalPrice: 1000,
          status: 'confirmed',
          bookedAt: '2026-12-12T10:00:00.000Z',
          cancelledAt: null,
        },
        seatsAvailable: 18,
      };

      const client = {
        rpc: vi.fn().mockResolvedValue({ data: rpcPayload, error: null }),
      } as never;
      const repo = new SupabaseBookingRepository(client);

      expect(await repo.bookTickets('u-1', 'e-1', 2)).toEqual(rpcPayload);
      expect(await repo.cancelBooking('b-1', 'u-1')).toEqual(rpcPayload);
    });

    it('maps Supabase RPC business rule errors to appropriate AppError subclasses', async () => {
      const makeClientWithError = (message: string) =>
        ({
          rpc: vi.fn().mockResolvedValue({ data: null, error: { message } }),
        }) as never;

      const repoInsufficient = new SupabaseBookingRepository(
        makeClientWithError('INSUFFICIENT_SEATS: Requested 5 tickets, only 2 left')
      );
      await expect(repoInsufficient.bookTickets('u-1', 'e-1', 5)).rejects.toBeInstanceOf(
        BadRequestError
      );

      const repoForbidden = new SupabaseBookingRepository(
        makeClientWithError('FORBIDDEN_CANCELLATION: Not your booking')
      );
      await expect(repoForbidden.cancelBooking('b-1', 'u-2')).rejects.toBeInstanceOf(
        ForbiddenError
      );

      const repoDoubleCancel = new SupabaseBookingRepository(
        makeClientWithError('ALREADY_CANCELLED: Booking already cancelled')
      );
      await expect(repoDoubleCancel.cancelBooking('b-1', 'u-1')).rejects.toBeInstanceOf(
        ConflictError
      );
    });

    it('maps joined bookings query rows to BookingWithEvent[]', async () => {
      const builder = createQueryBuilderMock({
        data: [
          {
            id: 'b-1',
            user_id: 'u-1',
            event_id: 'e-1',
            tickets: 2,
            unit_price: '750.00',
            total_price: '1500.00',
            status: 'confirmed',
            booked_at: '2026-12-12T10:00:00.000Z',
            cancelled_at: null,
            events: {
              id: 'e-1',
              event_code: 'EVT-9',
              name: 'Live Gala',
              venue: 'City Hall',
              category: 'concert',
              date_time: '2027-02-01T18:00:00.000Z',
              ticket_price: '750.00',
            },
          },
        ],
        error: null,
      });
      const client = { from: vi.fn(() => builder) } as never;
      const repo = new SupabaseBookingRepository(client);

      const bookings = await repo.findByUserId('u-1');
      expect(bookings).toHaveLength(1);
      expect(bookings[0]).toMatchObject({
        id: 'b-1',
        tickets: 2,
        totalPrice: 1500,
        event: {
          eventCode: 'EVT-9',
          name: 'Live Gala',
        },
      });
    });
  });
});
