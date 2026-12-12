import { IBookingRepository, IEventRepository } from '../repositories/interfaces';
import { BookTicketsResult, BookingWithEvent, Event } from '../types/domain';
import { requireNonEmptyString, requirePositiveWholeNumber } from '../utils/validation';

export class BookingService {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly eventRepository: IEventRepository
  ) {}

  async bookTickets(
    userId: string,
    eventId: string,
    rawTickets: unknown
  ): Promise<BookTicketsResult> {
    const validEventId = requireNonEmptyString(eventId, 'Event ID');
    const tickets = requirePositiveWholeNumber(rawTickets, 'Tickets');
    return this.bookingRepository.bookTickets(userId, validEventId, tickets);
  }

  async addSeats(eventId: string, rawSeats: unknown): Promise<Event> {
    const validEventId = requireNonEmptyString(eventId, 'Event ID');
    const seats = requirePositiveWholeNumber(rawSeats, 'Seats');
    return this.eventRepository.addSeats(validEventId, seats);
  }

  async getMyBookings(userId: string): Promise<BookingWithEvent[]> {
    return this.bookingRepository.findByUserId(userId);
  }

  async cancelBooking(bookingId: string, userId: string): Promise<BookTicketsResult> {
    const validBookingId = requireNonEmptyString(bookingId, 'Booking ID');
    return this.bookingRepository.cancelBooking(validBookingId, userId);
  }
}
