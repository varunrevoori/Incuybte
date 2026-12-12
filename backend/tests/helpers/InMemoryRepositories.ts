import { randomUUID } from 'crypto';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../src/errors/AppError';
import {
  CreateUserRecord,
  IBookingRepository,
  IEventRepository,
  IUserRepository,
} from '../../src/repositories/interfaces';
import {
  BookTicketsResult,
  Booking,
  BookingWithEvent,
  CreateEventInput,
  Event,
  EventSearchCriteria,
  UpdateEventInput,
  User,
} from '../../src/types/domain';

/**
 * In-memory repository implementations strictly for isolated unit & HTTP tests.
 * Production runtime connects exclusively to Supabase PostgreSQL repositories.
 */
export class InMemoryTestStore {
  public users: Map<string, User> = new Map();
  public events: Map<string, Event> = new Map();
  public bookings: Map<string, Booking> = new Map();

  clear(): void {
    this.users.clear();
    this.events.clear();
    this.bookings.clear();
  }
}

export class InMemoryUserRepository implements IUserRepository {
  constructor(private readonly store: InMemoryTestStore) {}

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.trim().toLowerCase();
    for (const user of this.store.users.values()) {
      if (user.email.toLowerCase() === normalized) {
        return { ...user };
      }
    }
    return null;
  }

  async findById(id: string): Promise<User | null> {
    const user = this.store.users.get(id);
    return user ? { ...user } : null;
  }

  async create(input: CreateUserRecord): Promise<User> {
    const existing = await this.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'DUPLICATE_EMAIL');
    }

    const now = new Date().toISOString();
    const user: User = {
      id: randomUUID(),
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      passwordHash: input.passwordHash,
      role: input.role,
      createdAt: now,
      updatedAt: now,
    };
    this.store.users.set(user.id, user);
    return { ...user };
  }
}

export class InMemoryEventRepository implements IEventRepository {
  constructor(private readonly store: InMemoryTestStore) {}

  async create(input: CreateEventInput): Promise<Event> {
    const existing = await this.findByCode(input.eventCode);
    if (existing) {
      throw new ConflictError(
        `Event code "${input.eventCode.trim()}" already exists`,
        'DUPLICATE_EVENT_CODE'
      );
    }

    const now = new Date().toISOString();
    const event: Event = {
      id: randomUUID(),
      eventCode: input.eventCode.trim(),
      name: input.name.trim(),
      venue: input.venue.trim(),
      category: input.category.trim().toLowerCase(),
      dateTime: new Date(input.dateTime).toISOString(),
      ticketPrice: Number(input.ticketPrice.toFixed(2)),
      seatsAvailable: input.seatsAvailable,
      createdBy: input.createdBy ?? null,
      createdAt: now,
      updatedAt: now,
    };

    this.store.events.set(event.id, event);
    return { ...event };
  }

  async findById(id: string): Promise<Event | null> {
    const event = this.store.events.get(id);
    return event ? { ...event } : null;
  }

  async findByCode(eventCode: string): Promise<Event | null> {
    const normalized = eventCode.trim().toLowerCase();
    for (const event of this.store.events.values()) {
      if (event.eventCode.trim().toLowerCase() === normalized) {
        return { ...event };
      }
    }
    return null;
  }

  async findUpcoming(now: Date, includePast = false): Promise<Event[]> {
    const nowMs = now.getTime();
    return Array.from(this.store.events.values())
      .filter((event) => includePast || new Date(event.dateTime).getTime() > nowMs)
      .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())
      .map((event) => ({ ...event }));
  }

  async search(criteria: EventSearchCriteria, now: Date): Promise<Event[]> {
    const nowMs = now.getTime();
    return Array.from(this.store.events.values())
      .filter((event) => {
        const eventMs = new Date(event.dateTime).getTime();
        if (!criteria.includePast && eventMs <= nowMs) {
          return false;
        }
        if (
          criteria.name &&
          !event.name.toLowerCase().includes(criteria.name.trim().toLowerCase())
        ) {
          return false;
        }
        if (
          criteria.venue &&
          !event.venue.toLowerCase().includes(criteria.venue.trim().toLowerCase())
        ) {
          return false;
        }
        if (
          criteria.category &&
          event.category.toLowerCase() !== criteria.category.trim().toLowerCase()
        ) {
          return false;
        }
        if (criteria.startDate && eventMs < new Date(criteria.startDate).getTime()) {
          return false;
        }
        if (criteria.endDate && eventMs > new Date(criteria.endDate).getTime()) {
          return false;
        }
        if (criteria.minPrice !== undefined && event.ticketPrice < criteria.minPrice) {
          return false;
        }
        if (criteria.maxPrice !== undefined && event.ticketPrice > criteria.maxPrice) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())
      .map((event) => ({ ...event }));
  }

  async update(id: string, input: UpdateEventInput): Promise<Event | null> {
    const existing = this.store.events.get(id);
    if (!existing) {
      return null;
    }

    if (input.eventCode !== undefined) {
      const conflict = await this.findByCode(input.eventCode);
      if (conflict && conflict.id !== id) {
        throw new ConflictError(
          `Event code "${input.eventCode.trim()}" already exists`,
          'DUPLICATE_EVENT_CODE'
        );
      }
    }

    const updated: Event = {
      ...existing,
      eventCode: input.eventCode !== undefined ? input.eventCode.trim() : existing.eventCode,
      name: input.name !== undefined ? input.name.trim() : existing.name,
      venue: input.venue !== undefined ? input.venue.trim() : existing.venue,
      category:
        input.category !== undefined ? input.category.trim().toLowerCase() : existing.category,
      dateTime:
        input.dateTime !== undefined ? new Date(input.dateTime).toISOString() : existing.dateTime,
      ticketPrice:
        input.ticketPrice !== undefined
          ? Number(input.ticketPrice.toFixed(2))
          : existing.ticketPrice,
      seatsAvailable:
        input.seatsAvailable !== undefined ? input.seatsAvailable : existing.seatsAvailable,
      updatedAt: new Date().toISOString(),
    };

    this.store.events.set(id, updated);
    return { ...updated };
  }

  async delete(id: string): Promise<boolean> {
    return this.store.events.delete(id);
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    const event = this.store.events.get(id);
    if (!event) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }
    const updated: Event = {
      ...event,
      seatsAvailable: event.seatsAvailable + seats,
      updatedAt: new Date().toISOString(),
    };
    this.store.events.set(id, updated);
    return { ...updated };
  }
}

export class InMemoryBookingRepository implements IBookingRepository {
  constructor(private readonly store: InMemoryTestStore) {}

  async bookTickets(userId: string, eventId: string, tickets: number): Promise<BookTicketsResult> {
    if (!Number.isInteger(tickets) || tickets < 1) {
      throw new BadRequestError(
        'Ticket count must be a whole number of at least 1',
        'INVALID_TICKET_COUNT'
      );
    }

    const event = this.store.events.get(eventId);
    if (!event) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    if (new Date(event.dateTime).getTime() <= Date.now()) {
      throw new BadRequestError(
        'Cannot book tickets for an event that has already started or passed',
        'EVENT_ALREADY_STARTED'
      );
    }

    if (event.seatsAvailable < tickets) {
      throw new BadRequestError(
        `Requested ${tickets} tickets, but only ${event.seatsAvailable} seats are available`,
        'INSUFFICIENT_SEATS'
      );
    }

    const remainingSeats = event.seatsAvailable - tickets;
    const updatedEvent: Event = {
      ...event,
      seatsAvailable: remainingSeats,
      updatedAt: new Date().toISOString(),
    };
    this.store.events.set(eventId, updatedEvent);

    const booking: Booking = {
      id: randomUUID(),
      userId,
      eventId,
      tickets,
      unitPrice: event.ticketPrice,
      totalPrice: Number((event.ticketPrice * tickets).toFixed(2)),
      status: 'confirmed',
      bookedAt: new Date().toISOString(),
      cancelledAt: null,
    };
    this.store.bookings.set(booking.id, booking);

    return {
      booking: { ...booking },
      seatsAvailable: remainingSeats,
    };
  }

  async findByUserId(userId: string): Promise<BookingWithEvent[]> {
    const results: BookingWithEvent[] = [];
    for (const booking of this.store.bookings.values()) {
      if (booking.userId !== userId) {
        continue;
      }
      const event = this.store.events.get(booking.eventId);
      if (!event) {
        continue;
      }
      results.push({
        ...booking,
        event: {
          id: event.id,
          eventCode: event.eventCode,
          name: event.name,
          venue: event.venue,
          category: event.category,
          dateTime: event.dateTime,
          ticketPrice: event.ticketPrice,
        },
      });
    }

    return results.sort(
      (a, b) => new Date(b.bookedAt).getTime() - new Date(a.bookedAt).getTime()
    );
  }

  async cancelBooking(bookingId: string, userId: string): Promise<BookTicketsResult> {
    const booking = this.store.bookings.get(bookingId);
    if (!booking) {
      throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    }

    if (booking.userId !== userId) {
      throw new ForbiddenError(
        'Only the user who made this booking can cancel it',
        'FORBIDDEN_CANCELLATION'
      );
    }

    if (booking.status === 'cancelled') {
      throw new ConflictError('Booking has already been cancelled', 'ALREADY_CANCELLED');
    }

    const event = this.store.events.get(booking.eventId);
    if (!event) {
      throw new NotFoundError('Associated event not found', 'EVENT_NOT_FOUND');
    }

    if (new Date(event.dateTime).getTime() <= Date.now()) {
      throw new BadRequestError(
        'Bookings cannot be cancelled after the event has started',
        'EVENT_ALREADY_STARTED'
      );
    }

    const updatedBooking: Booking = {
      ...booking,
      status: 'cancelled',
      cancelledAt: new Date().toISOString(),
    };
    this.store.bookings.set(bookingId, updatedBooking);

    const updatedSeats = event.seatsAvailable + booking.tickets;
    this.store.events.set(event.id, {
      ...event,
      seatsAvailable: updatedSeats,
      updatedAt: new Date().toISOString(),
    });

    return {
      booking: { ...updatedBooking },
      seatsAvailable: updatedSeats,
    };
  }
}
