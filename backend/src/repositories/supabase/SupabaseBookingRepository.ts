import { SupabaseClient } from '@supabase/supabase-js';
import { BookingStatus, BookingWithEvent, BookTicketsResult } from '../../types/domain';
import { IBookingRepository } from '../interfaces';
import { mapSupabaseRpcError } from './supabaseErrorMapper';

interface JoinedBookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  unit_price: number | string;
  total_price: number | string;
  status: BookingStatus;
  booked_at: string;
  cancelled_at: string | null;
  events: {
    id: string;
    event_code: string;
    name: string;
    venue: string;
    category: string;
    date_time: string;
    ticket_price: number | string;
  };
}

export class SupabaseBookingRepository implements IBookingRepository {
  constructor(private readonly client: SupabaseClient) {}

  async bookTickets(userId: string, eventId: string, tickets: number): Promise<BookTicketsResult> {
    const { data, error } = await this.client.rpc('book_event_tickets', {
      p_user_id: userId,
      p_event_id: eventId,
      p_tickets: tickets,
    });

    if (error) {
      throw mapSupabaseRpcError(error);
    }

    return data as BookTicketsResult;
  }

  async findByUserId(userId: string): Promise<BookingWithEvent[]> {
    const { data, error } = await this.client
      .from('bookings')
      .select(
        'id, user_id, event_id, tickets, unit_price, total_price, status, booked_at, cancelled_at, events!inner(id, event_code, name, venue, category, date_time, ticket_price)'
      )
      .eq('user_id', userId)
      .order('booked_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch user bookings: ${error.message}`);
    }

    return ((data ?? []) as unknown as JoinedBookingRow[]).map((row) => ({
      id: row.id,
      userId: row.user_id,
      eventId: row.event_id,
      tickets: row.tickets,
      unitPrice: Number(row.unit_price),
      totalPrice: Number(row.total_price),
      status: row.status,
      bookedAt: row.booked_at,
      cancelledAt: row.cancelled_at,
      event: {
        id: row.events.id,
        eventCode: row.events.event_code,
        name: row.events.name,
        venue: row.events.venue,
        category: row.events.category,
        dateTime: row.events.date_time,
        ticketPrice: Number(row.events.ticket_price),
      },
    }));
  }

  async cancelBooking(bookingId: string, userId: string): Promise<BookTicketsResult> {
    const { data, error } = await this.client.rpc('cancel_event_booking', {
      p_booking_id: bookingId,
      p_user_id: userId,
    });

    if (error) {
      throw mapSupabaseRpcError(error);
    }

    return data as BookTicketsResult;
  }
}
