import { SupabaseClient } from '@supabase/supabase-js';
import { ConflictError } from '../../errors/AppError';
import {
  CreateEventInput,
  Event,
  EventSearchCriteria,
  UpdateEventInput,
} from '../../types/domain';
import { IEventRepository } from '../interfaces';
import { escapeLikePattern, mapSupabaseRpcError } from './supabaseErrorMapper';

interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number | string;
  seats_available: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

function mapRowToEvent(row: EventRow): Event {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: row.date_time,
    ticketPrice: Number(row.ticket_price),
    seatsAvailable: row.seats_available,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseEventRepository implements IEventRepository {
  constructor(private readonly client: SupabaseClient) {}

  async create(input: CreateEventInput): Promise<Event> {
    const { data, error } = await this.client
      .from('events')
      .insert({
        event_code: input.eventCode.trim(),
        name: input.name.trim(),
        venue: input.venue.trim(),
        category: input.category.trim().toLowerCase(),
        date_time: input.dateTime,
        ticket_price: input.ticketPrice,
        seats_available: input.seatsAvailable,
        created_by: input.createdBy ?? null,
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError(
          `Event code "${input.eventCode.trim()}" already exists`,
          'DUPLICATE_EVENT_CODE'
        );
      }
      throw new Error(`Failed to create event: ${error.message}`);
    }

    return mapRowToEvent(data as EventRow);
  }

  async findById(id: string): Promise<Event | null> {
    const { data, error } = await this.client
      .from('events')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to fetch event: ${error.message}`);
    }

    return data ? mapRowToEvent(data as EventRow) : null;
  }

  async findByCode(eventCode: string): Promise<Event | null> {
    const { data, error } = await this.client
      .from('events')
      .select('*')
      .ilike('event_code', escapeLikePattern(eventCode.trim()))
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to find event by code: ${error.message}`);
    }

    return data ? mapRowToEvent(data as EventRow) : null;
  }

  async findUpcoming(now: Date, includePast = false): Promise<Event[]> {
    let query = this.client.from('events').select('*');
    if (!includePast) {
      query = query.gt('date_time', now.toISOString());
    }

    const { data, error } = await query.order('date_time', { ascending: true });
    if (error) {
      throw new Error(`Failed to list events: ${error.message}`);
    }

    return ((data ?? []) as EventRow[]).map(mapRowToEvent);
  }

  async search(criteria: EventSearchCriteria, now: Date): Promise<Event[]> {
    let query = this.client.from('events').select('*');

    if (!criteria.includePast) {
      query = query.gt('date_time', now.toISOString());
    }
    if (criteria.name) {
      query = query.ilike('name', `%${escapeLikePattern(criteria.name)}%`);
    }
    if (criteria.venue) {
      query = query.ilike('venue', `%${escapeLikePattern(criteria.venue)}%`);
    }
    if (criteria.category) {
      query = query.ilike('category', escapeLikePattern(criteria.category));
    }
    if (criteria.startDate) {
      query = query.gte('date_time', criteria.startDate);
    }
    if (criteria.endDate) {
      query = query.lte('date_time', criteria.endDate);
    }
    if (criteria.minPrice !== undefined) {
      query = query.gte('ticket_price', criteria.minPrice);
    }
    if (criteria.maxPrice !== undefined) {
      query = query.lte('ticket_price', criteria.maxPrice);
    }

    const { data, error } = await query.order('date_time', { ascending: true });
    if (error) {
      throw new Error(`Failed to search events: ${error.message}`);
    }

    return ((data ?? []) as EventRow[]).map(mapRowToEvent);
  }

  async update(id: string, input: UpdateEventInput): Promise<Event | null> {
    const patch: Record<string, unknown> = {};
    if (input.eventCode !== undefined) patch.event_code = input.eventCode.trim();
    if (input.name !== undefined) patch.name = input.name.trim();
    if (input.venue !== undefined) patch.venue = input.venue.trim();
    if (input.category !== undefined) patch.category = input.category.trim().toLowerCase();
    if (input.dateTime !== undefined) patch.date_time = input.dateTime;
    if (input.ticketPrice !== undefined) patch.ticket_price = input.ticketPrice;
    if (input.seatsAvailable !== undefined) patch.seats_available = input.seatsAvailable;

    const { data, error } = await this.client
      .from('events')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError(
          `Event code "${input.eventCode?.trim()}" already exists`,
          'DUPLICATE_EVENT_CODE'
        );
      }
      throw new Error(`Failed to update event: ${error.message}`);
    }

    return data ? mapRowToEvent(data as EventRow) : null;
  }

  async delete(id: string): Promise<boolean> {
    const { data, error } = await this.client
      .from('events')
      .delete()
      .eq('id', id)
      .select('id');

    if (error) {
      throw new Error(`Failed to delete event: ${error.message}`);
    }

    return Array.isArray(data) && data.length > 0;
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    const { data, error } = await this.client.rpc('add_event_seats', {
      p_event_id: id,
      p_seats: seats,
    });

    if (error) {
      throw mapSupabaseRpcError(error);
    }

    return data as Event;
  }
}
