import {
  BookTicketsResult,
  BookingWithEvent,
  CreateEventInput,
  Event,
  EventSearchCriteria,
  UpdateEventInput,
  User,
  UserRole,
} from '../types/domain';

export interface CreateUserRecord {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export interface IUserRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  create(input: CreateUserRecord): Promise<User>;
}

export interface IEventRepository {
  create(input: CreateEventInput): Promise<Event>;
  findById(id: string): Promise<Event | null>;
  findByCode(eventCode: string): Promise<Event | null>;
  findUpcoming(now: Date, includePast?: boolean): Promise<Event[]>;
  search(criteria: EventSearchCriteria, now: Date): Promise<Event[]>;
  update(id: string, input: UpdateEventInput): Promise<Event | null>;
  delete(id: string): Promise<boolean>;
  addSeats(id: string, seats: number): Promise<Event>;
}

export interface IBookingRepository {
  bookTickets(userId: string, eventId: string, tickets: number): Promise<BookTicketsResult>;
  findByUserId(userId: string): Promise<BookingWithEvent[]>;
  cancelBooking(bookingId: string, userId: string): Promise<BookTicketsResult>;
}
