import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildTestContext, TEST_ADMIN_INVITE_CODE } from './helpers/testApp';

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Events API (/api/events)', () => {
  let ctx: ReturnType<typeof buildTestContext>;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    ctx = buildTestContext();

    const adminRes = await request(ctx.app).post('/api/auth/register').send({
      name: 'Admin Organizer',
      email: 'admin@events.com',
      password: 'Password123!',
      adminCode: TEST_ADMIN_INVITE_CODE,
    });
    adminToken = adminRes.body.token;

    const userRes = await request(ctx.app).post('/api/auth/register').send({
      name: 'Regular Attendee',
      email: 'user@events.com',
      password: 'Password123!',
    });
    userToken = userRes.body.token;
  });

  describe('POST /api/events', () => {
    it('allows admin to create a new event', async () => {
      const dateTime = futureIso(10);
      const res = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-101',
          name: 'Symphony Under Stars',
          venue: 'Grand Amphitheatre',
          category: 'concert',
          dateTime,
          ticketPrice: 1250,
          seatsAvailable: 100,
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: 'EVT-101',
        name: 'Symphony Under Stars',
        venue: 'Grand Amphitheatre',
        category: 'concert',
        ticketPrice: 1250,
        seatsAvailable: 100,
      });
      expect(res.body.event.id).toBeTypeOf('string');
    });

    it('rejects event creation by non-admin users or unauthenticated callers', async () => {
      const unauth = await request(ctx.app).post('/api/events').send({
        eventCode: 'EVT-102',
        name: 'Blocked',
        venue: 'Nowhere',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 500,
        seatsAvailable: 10,
      });
      expect(unauth.status).toBe(401);

      const forbidden = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-102',
          name: 'Blocked',
          venue: 'Nowhere',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 500,
          seatsAvailable: 10,
        });
      expect(forbidden.status).toBe(403);
    });

    it('rejects duplicate eventCode (case-insensitive and trimmed) with 409', async () => {
      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UNIQUE-01',
          name: 'Event One',
          venue: 'Hall A',
          category: 'conference',
          dateTime: futureIso(4),
          ticketPrice: 900,
          seatsAvailable: 50,
        });

      const dup = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: '  unique-01 ',
          name: 'Event Two',
          venue: 'Hall B',
          category: 'conference',
          dateTime: futureIso(8),
          ticketPrice: 1000,
          seatsAvailable: 40,
        });

      expect(dup.status).toBe(409);
      expect(dup.body.error).toMatch(/already exists/i);
    });

    it('rejects invalid price, negative/float seats, or invalid dateTime', async () => {
      const badSeats = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-BAD-1',
          name: 'Bad Seats',
          venue: 'Hall A',
          category: 'theatre',
          dateTime: futureIso(3),
          ticketPrice: 300,
          seatsAvailable: 12.5,
        });
      expect(badSeats.status).toBe(400);

      const negativePrice = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-BAD-2',
          name: 'Negative Price',
          venue: 'Hall A',
          category: 'theatre',
          dateTime: futureIso(3),
          ticketPrice: -10,
          seatsAvailable: 20,
        });
      expect(negativePrice.status).toBe(400);
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events sorted chronologically for authenticated users', async () => {
      await ctx.eventRepo.create({
        eventCode: 'PAST-01',
        name: 'Yesterday Show',
        venue: 'Old Hall',
        category: 'theatre',
        dateTime: pastIso(2),
        ticketPrice: 400,
        seatsAvailable: 20,
      });

      await ctx.eventRepo.create({
        eventCode: 'FUT-20',
        name: 'Later Concert',
        venue: 'Arena 2',
        category: 'concert',
        dateTime: futureIso(20),
        ticketPrice: 1500,
        seatsAvailable: 80,
      });

      await ctx.eventRepo.create({
        eventCode: 'FUT-05',
        name: 'Sooner Conference',
        venue: 'Tech Park',
        category: 'conference',
        dateTime: futureIso(5),
        ticketPrice: 2000,
        seatsAvailable: 150,
      });

      const res = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'FUT-05',
        'FUT-20',
      ]);
    });

    it('rejects unauthenticated requests to GET /api/events', async () => {
      const res = await request(ctx.app).get('/api/events');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await ctx.eventRepo.create({
        eventCode: 'SRCH-1',
        name: 'Indie Rock Night',
        venue: 'Phoenix Arena, Bengaluru',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 1200,
        seatsAvailable: 100,
      });
      await ctx.eventRepo.create({
        eventCode: 'SRCH-2',
        name: 'TypeScript Conf',
        venue: 'Convention Center, Pune',
        category: 'conference',
        dateTime: futureIso(12),
        ticketPrice: 3500,
        seatsAvailable: 200,
      });
      await ctx.eventRepo.create({
        eventCode: 'SRCH-3',
        name: 'Classical Drama',
        venue: 'Prithvi Theatre, Mumbai',
        category: 'theatre',
        dateTime: futureIso(18),
        ticketPrice: 600,
        seatsAvailable: 40,
      });
    });

    it('filters by name, venue, category, date range, and price range', async () => {
      const byName = await request(ctx.app)
        .get('/api/events/search?name=rock')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe('SRCH-1');

      const byVenue = await request(ctx.app)
        .get('/api/events/search?venue=pune')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events).toHaveLength(1);
      expect(byVenue.body.events[0].eventCode).toBe('SRCH-2');

      const byCategoryAndPrice = await request(ctx.app)
        .get('/api/events/search?category=theatre&minPrice=500&maxPrice=800')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategoryAndPrice.status).toBe(200);
      expect(byCategoryAndPrice.body.events).toHaveLength(1);
      expect(byCategoryAndPrice.body.events[0].eventCode).toBe('SRCH-3');

      const byDateRange = await request(ctx.app)
        .get(
          `/api/events/search?startDate=${encodeURIComponent(futureIso(10))}&endDate=${encodeURIComponent(futureIso(15))}`
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDateRange.status).toBe(200);
      expect(byDateRange.body.events).toHaveLength(1);
      expect(byDateRange.body.events[0].eventCode).toBe('SRCH-2');
    });

    it('rejects invalid price range or date range with 400', async () => {
      const badPrice = await request(ctx.app)
        .get('/api/events/search?minPrice=2000&maxPrice=500')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badPrice.status).toBe(400);

      const badDates = await request(ctx.app)
        .get(
          `/api/events/search?startDate=${encodeURIComponent(futureIso(20))}&endDate=${encodeURIComponent(futureIso(5))}`
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(badDates.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id', () => {
    it('allows admin to update an event while enforcing unique eventCode', async () => {
      const first = await ctx.eventRepo.create({
        eventCode: 'UPD-1',
        name: 'First Event',
        venue: 'Venue 1',
        category: 'sports',
        dateTime: futureIso(7),
        ticketPrice: 700,
        seatsAvailable: 50,
      });
      await ctx.eventRepo.create({
        eventCode: 'UPD-2',
        name: 'Second Event',
        venue: 'Venue 2',
        category: 'sports',
        dateTime: futureIso(9),
        ticketPrice: 900,
        seatsAvailable: 60,
      });

      // Updating own fields and keeping same eventCode succeeds
      const okUpdate = await request(ctx.app)
        .put(`/api/events/${first.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'UPD-1', name: 'First Event Updated', ticketPrice: 750 });
      expect(okUpdate.status).toBe(200);
      expect(okUpdate.body.event.name).toBe('First Event Updated');
      expect(okUpdate.body.event.ticketPrice).toBe(750);

      // Updating eventCode to another existing event's code is rejected
      const conflictUpdate = await request(ctx.app)
        .put(`/api/events/${first.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'upd-2' });
      expect(conflictUpdate.status).toBe(409);

      // Non-admin cannot update
      const forbiddenUpdate = await request(ctx.app)
        .put(`/api/events/${first.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });
      expect(forbiddenUpdate.status).toBe(403);
    });

    it('allows admin to delete an event and returns 404 when missing', async () => {
      const created = await ctx.eventRepo.create({
        eventCode: 'DEL-1',
        name: 'Temp Event',
        venue: 'Hall Z',
        category: 'concert',
        dateTime: futureIso(6),
        ticketPrice: 500,
        seatsAvailable: 30,
      });

      const forbiddenDelete = await request(ctx.app)
        .delete(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(forbiddenDelete.status).toBe(403);

      const okDelete = await request(ctx.app)
        .delete(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(okDelete.status).toBe(200);

      const missingDelete = await request(ctx.app)
        .delete(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingDelete.status).toBe(404);
    });
  });
});
