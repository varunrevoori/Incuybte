import { BookingItem, EventItem, EventSearchFilters, User, UserRole } from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export interface AuthResponse {
  token: string;
  user: User;
}

export interface EventFormPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(data.error || `Request failed (${response.status})`, response.status);
  }

  return data as T;
}

export const api = {
  register(payload: { name: string; email: string; password: string; role?: UserRole }) {
    return request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listEvents(token: string, includePast = false) {
    const qs = includePast ? '?includePast=true' : '';
    return request<{ events: EventItem[] }>(`/api/events${qs}`, { method: 'GET' }, token);
  },

  searchEvents(token: string, filters: EventSearchFilters) {
    const params = new URLSearchParams();
    if (filters.name?.trim()) params.set('name', filters.name.trim());
    if (filters.venue?.trim()) params.set('venue', filters.venue.trim());
    if (filters.category?.trim()) params.set('category', filters.category.trim());
    if (filters.startDate) params.set('startDate', new Date(filters.startDate).toISOString());
    if (filters.endDate) params.set('endDate', new Date(filters.endDate).toISOString());
    if (filters.minPrice !== undefined && filters.minPrice !== '') {
      params.set('minPrice', filters.minPrice);
    }
    if (filters.maxPrice !== undefined && filters.maxPrice !== '') {
      params.set('maxPrice', filters.maxPrice);
    }

    const queryString = params.toString();
    const path = queryString ? `/api/events/search?${queryString}` : '/api/events';
    return request<{ events: EventItem[] }>(path, { method: 'GET' }, token);
  },

  createEvent(token: string, payload: EventFormPayload) {
    return request<{ event: EventItem }>(
      '/api/events',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  updateEvent(token: string, eventId: string, payload: Partial<EventFormPayload>) {
    return request<{ event: EventItem }>(
      `/api/events/${eventId}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    );
  },

  deleteEvent(token: string, eventId: string) {
    return request<{ message: string }>(`/api/events/${eventId}`, { method: 'DELETE' }, token);
  },

  addSeats(token: string, eventId: string, seats: number) {
    return request<{ event: EventItem }>(
      `/api/events/${eventId}/add-seats`,
      { method: 'POST', body: JSON.stringify({ seats }) },
      token
    );
  },

  bookTickets(token: string, eventId: string, tickets: number) {
    return request<{ booking: BookingItem; seatsAvailable: number }>(
      `/api/events/${eventId}/book`,
      { method: 'POST', body: JSON.stringify({ tickets }) },
      token
    );
  },

  getMyBookings(token: string) {
    return request<{ bookings: BookingItem[] }>('/api/bookings/me', { method: 'GET' }, token);
  },

  cancelBooking(token: string, bookingId: string) {
    return request<{ booking: BookingItem; seatsAvailable: number }>(
      `/api/bookings/${bookingId}/cancel`,
      { method: 'POST' },
      token
    );
  },
};
