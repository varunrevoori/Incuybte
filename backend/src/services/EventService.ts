import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError';
import { IEventRepository } from '../repositories/interfaces';
import {
  CreateEventInput,
  Event,
  EventSearchCriteria,
  UpdateEventInput,
} from '../types/domain';
import {
  requireNonEmptyString,
  requireNonNegativeNumber,
  requireNonNegativeWholeNumber,
  validateIsoDateTime,
} from '../utils/validation';

export interface SearchQueryInput {
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  minPrice?: unknown;
  maxPrice?: unknown;
  includePast?: unknown;
}

export class EventService {
  constructor(private readonly eventRepository: IEventRepository) {}

  async createEvent(rawInput: Record<string, unknown>, createdBy?: string): Promise<Event> {
    const input: CreateEventInput = {
      eventCode: requireNonEmptyString(rawInput.eventCode, 'Event code'),
      name: requireNonEmptyString(rawInput.name, 'Event name'),
      venue: requireNonEmptyString(rawInput.venue, 'Venue'),
      category: requireNonEmptyString(rawInput.category, 'Category').toLowerCase(),
      dateTime: validateIsoDateTime(rawInput.dateTime, 'Date and time'),
      ticketPrice: requireNonNegativeNumber(rawInput.ticketPrice, 'Ticket price'),
      seatsAvailable: requireNonNegativeWholeNumber(rawInput.seatsAvailable, 'Seats available'),
      createdBy,
    };

    const existing = await this.eventRepository.findByCode(input.eventCode);
    if (existing) {
      throw new ConflictError(
        `Event code "${input.eventCode}" already exists`,
        'DUPLICATE_EVENT_CODE'
      );
    }

    return this.eventRepository.create(input);
  }

  async listUpcomingEvents(includePast = false): Promise<Event[]> {
    return this.eventRepository.findUpcoming(new Date(), includePast);
  }

  async searchEvents(query: SearchQueryInput): Promise<Event[]> {
    const criteria: EventSearchCriteria = {
      includePast: query.includePast === 'true' || query.includePast === true,
    };

    if (typeof query.name === 'string' && query.name.trim().length > 0) {
      criteria.name = query.name.trim();
    }
    if (typeof query.venue === 'string' && query.venue.trim().length > 0) {
      criteria.venue = query.venue.trim();
    }
    if (typeof query.category === 'string' && query.category.trim().length > 0) {
      criteria.category = query.category.trim().toLowerCase();
    }
    if (typeof query.startDate === 'string' && query.startDate.trim().length > 0) {
      criteria.startDate = validateIsoDateTime(query.startDate, 'startDate');
    }
    if (typeof query.endDate === 'string' && query.endDate.trim().length > 0) {
      criteria.endDate = validateIsoDateTime(query.endDate, 'endDate');
    }
    if (
      criteria.startDate &&
      criteria.endDate &&
      new Date(criteria.startDate).getTime() > new Date(criteria.endDate).getTime()
    ) {
      throw new BadRequestError('startDate must be before or equal to endDate', 'INVALID_DATE_RANGE');
    }

    if (query.minPrice !== undefined && query.minPrice !== '') {
      const min = Number(query.minPrice);
      if (!Number.isFinite(min) || min < 0) {
        throw new BadRequestError('minPrice must be a non-negative number', 'INVALID_PRICE_RANGE');
      }
      criteria.minPrice = min;
    }

    if (query.maxPrice !== undefined && query.maxPrice !== '') {
      const max = Number(query.maxPrice);
      if (!Number.isFinite(max) || max < 0) {
        throw new BadRequestError('maxPrice must be a non-negative number', 'INVALID_PRICE_RANGE');
      }
      criteria.maxPrice = max;
    }

    if (
      criteria.minPrice !== undefined &&
      criteria.maxPrice !== undefined &&
      criteria.minPrice > criteria.maxPrice
    ) {
      throw new BadRequestError(
        'minPrice cannot be greater than maxPrice',
        'INVALID_PRICE_RANGE'
      );
    }

    return this.eventRepository.search(criteria, new Date());
  }

  async updateEvent(id: string, rawInput: Record<string, unknown>): Promise<Event> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    const update: UpdateEventInput = {};

    if (rawInput.eventCode !== undefined) {
      update.eventCode = requireNonEmptyString(rawInput.eventCode, 'Event code');
      const duplicate = await this.eventRepository.findByCode(update.eventCode);
      if (duplicate && duplicate.id !== id) {
        throw new ConflictError(
          `Event code "${update.eventCode}" already exists`,
          'DUPLICATE_EVENT_CODE'
        );
      }
    }

    if (rawInput.name !== undefined) {
      update.name = requireNonEmptyString(rawInput.name, 'Event name');
    }
    if (rawInput.venue !== undefined) {
      update.venue = requireNonEmptyString(rawInput.venue, 'Venue');
    }
    if (rawInput.category !== undefined) {
      update.category = requireNonEmptyString(rawInput.category, 'Category').toLowerCase();
    }
    if (rawInput.dateTime !== undefined) {
      update.dateTime = validateIsoDateTime(rawInput.dateTime, 'Date and time');
    }
    if (rawInput.ticketPrice !== undefined) {
      update.ticketPrice = requireNonNegativeNumber(rawInput.ticketPrice, 'Ticket price');
    }
    if (rawInput.seatsAvailable !== undefined) {
      update.seatsAvailable = requireNonNegativeWholeNumber(
        rawInput.seatsAvailable,
        'Seats available'
      );
    }

    if (Object.keys(update).length === 0) {
      throw new BadRequestError('At least one field must be provided to update', 'EMPTY_UPDATE');
    }

    const updated = await this.eventRepository.update(id, update);
    if (!updated) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    return updated;
  }

  async deleteEvent(id: string): Promise<void> {
    const deleted = await this.eventRepository.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }
  }
}
