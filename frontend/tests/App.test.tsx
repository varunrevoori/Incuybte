import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('StagePass Frontend SPA', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    document.documentElement.classList.remove('dark');
  });

  it('toggles between light and dark color themes and persists preference', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({}), { status: 200 })));

    render(<App />);
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    await user.click(screen.getByRole('button', { name: /toggle color theme/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('stagepass_theme')).toBe('dark');

    await user.click(screen.getByRole('button', { name: /toggle color theme/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('stagepass_theme')).toBe('light');
  });

  it('renders login/register form when unauthenticated and logs in to show upcoming events', async () => {
    const user = userEvent.setup();
    const upcomingEvents = [
      {
        id: 'evt-1',
        eventCode: 'CON-101',
        name: 'Midnight Synthwave',
        venue: 'Indigo Arena',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 1200,
        seatsAvailable: 40,
      },
      {
        id: 'evt-2',
        eventCode: 'CON-102',
        name: 'Sold Out Acoustic',
        venue: 'Skyline Hall',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 900,
        seatsAvailable: 0,
      },
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/auth/login') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            token: 'jwt-token-123',
            user: { id: 'u-1', name: 'Aarav', email: 'aarav@example.com', role: 'user' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/api/events')) {
        return new Response(JSON.stringify({ events: upcomingEvents }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    await user.type(screen.getByLabelText(/email/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    const signInSubmit = screen
      .getAllByRole('button', { name: /sign in/i })
      .find((b) => b.getAttribute('type') === 'submit')!;
    await user.click(signInSubmit);

    expect(await screen.findByText('Midnight Synthwave')).toBeInTheDocument();
    expect(screen.getByText('Sold Out Acoustic')).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /book|sold out/i });
    const enabledBook = bookButtons.find((btn) => !btn.hasAttribute('disabled'));
    const disabledBook = bookButtons.find((btn) => btn.hasAttribute('disabled'));
    expect(enabledBook).toBeDefined();
    expect(disabledBook).toBeDefined();
  });

  it('disables Book button for events that have already started', async () => {
    localStorage.setItem('stagepass_token', 'jwt-token');
    localStorage.setItem(
      'stagepass_user',
      JSON.stringify({ id: 'u-1', name: 'Aarav', email: 'aarav@example.com', role: 'user' })
    );

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/events')) {
          return new Response(
            JSON.stringify({
              events: [
                {
                  id: 'evt-past',
                  eventCode: 'OLD-1',
                  name: 'Started Show',
                  venue: 'Hall A',
                  category: 'theatre',
                  dateTime: pastIso(1),
                  ticketPrice: 500,
                  seatsAvailable: 20,
                },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify({ bookings: [] }), { status: 200 });
      })
    );

    render(<App />);
    expect(await screen.findByText('Started Show')).toBeInTheDocument();
    const bookBtn = screen.getByRole('button', { name: /^event started$/i });
    expect(bookBtn).toBeDisabled();
  });

  it('allows booking tickets via modal, searching events, and cancelling bookings in My Bookings', async () => {
    const user = userEvent.setup();
    localStorage.setItem('stagepass_token', 'jwt-token');
    localStorage.setItem(
      'stagepass_user',
      JSON.stringify({ id: 'u-1', name: 'Aarav', email: 'aarav@example.com', role: 'user' })
    );

    let currentSeats = 10;
    let bookingCancelled = false;
    const futureDate = futureIso(12);

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/events/search')) {
        return new Response(
          JSON.stringify({
            events: [
              {
                id: 'evt-1',
                eventCode: 'TECH-1',
                name: 'AI Craft Summit',
                venue: 'Nimbus Hall',
                category: 'conference',
                dateTime: futureDate,
                ticketPrice: 1000,
                seatsAvailable: currentSeats,
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/events')) {
        return new Response(
          JSON.stringify({
            events: [
              {
                id: 'evt-1',
                eventCode: 'TECH-1',
                name: 'AI Craft Summit',
                venue: 'Nimbus Hall',
                category: 'conference',
                dateTime: futureDate,
                ticketPrice: 1000,
                seatsAvailable: currentSeats,
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/events/evt-1/book') && init?.method === 'POST') {
        currentSeats = 8;
        return new Response(
          JSON.stringify({
            booking: {
              id: 'bk-1',
              userId: 'u-1',
              eventId: 'evt-1',
              tickets: 2,
              unitPrice: 1000,
              totalPrice: 2000,
              status: 'confirmed',
              bookedAt: new Date().toISOString(),
              cancelledAt: null,
            },
            seatsAvailable: 8,
          }),
          { status: 201 }
        );
      }
      if (url.endsWith('/api/bookings/me')) {
        return new Response(
          JSON.stringify({
            bookings: [
              {
                id: 'bk-1',
                userId: 'u-1',
                eventId: 'evt-1',
                tickets: 2,
                unitPrice: 1000,
                totalPrice: 2000,
                status: bookingCancelled ? 'cancelled' : 'confirmed',
                bookedAt: new Date().toISOString(),
                cancelledAt: bookingCancelled ? new Date().toISOString() : null,
                event: {
                  id: 'evt-1',
                  eventCode: 'TECH-1',
                  name: 'AI Craft Summit',
                  venue: 'Nimbus Hall',
                  category: 'conference',
                  dateTime: futureDate,
                  ticketPrice: 1000,
                },
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/bookings/bk-1/cancel') && init?.method === 'POST') {
        bookingCancelled = true;
        currentSeats = 10;
        return new Response(
          JSON.stringify({
            booking: { id: 'bk-1', status: 'cancelled' },
            seatsAvailable: 10,
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    expect(await screen.findByText('AI Craft Summit')).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText(/search by event name/i), 'AI Craft');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/events/search?name=AI+Craft'),
        expect.anything()
      );
    });

    await user.click(screen.getByRole('button', { name: /^book tickets$/i }));
    const ticketInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(ticketInput);
    await user.type(ticketInput, '2');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByText(/8 seats left/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /my bookings/i }));
    expect(await screen.findByText('AI Craft Summit')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    expect(await screen.findByText(/^cancelled$/i)).toBeInTheDocument();
  });

  it('shows Admin Studio and card-level Admin actions (Add, Edit, Delete, +Seats) for admin users and supports Admin registration', async () => {
    const user = userEvent.setup();

    let eventsList = [
      {
        id: 'evt-1',
        eventCode: 'ADM-1',
        name: 'Initial Show',
        venue: 'Main Stage',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 500,
        seatsAvailable: 20,
      },
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/auth/register') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        return new Response(
          JSON.stringify({
            token: 'admin-jwt',
            user: { id: 'adm-1', name: body.name, email: body.email, role: body.role },
          }),
          { status: 201 }
        );
      }
      if (url.includes('/api/events') && (!init?.method || init.method === 'GET')) {
        return new Response(JSON.stringify({ events: eventsList }), { status: 200 });
      }
      if (url.endsWith('/api/events') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        const created = { id: 'evt-2', ...body };
        eventsList = [...eventsList, created];
        return new Response(JSON.stringify({ event: created }), { status: 201 });
      }
      if (url.endsWith('/api/events/evt-1') && init?.method === 'DELETE') {
        eventsList = eventsList.filter((e) => e.id !== 'evt-1');
        return new Response(JSON.stringify({ message: 'Event deleted successfully' }), {
          status: 200,
        });
      }
      if (url.endsWith('/api/events/evt-1/add-seats') && init?.method === 'POST') {
        eventsList = eventsList.map((e) =>
          e.id === 'evt-1' ? { ...e, seatsAvailable: e.seatsAvailable + 25 } : e
        );
        return new Response(JSON.stringify({ event: eventsList[0] }), { status: 200 });
      }
      return new Response(JSON.stringify({ bookings: [] }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    await user.click(screen.getByRole('button', { name: /create account/i }));
    await user.type(screen.getByLabelText(/full name/i), 'Admin Organizer');
    await user.type(screen.getByLabelText(/email address/i), 'admin@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /admin/i }));

    const registerSubmit = screen
      .getAllByRole('button', { name: /create account/i })
      .find((b) => b.getAttribute('type') === 'submit')!;
    await user.click(registerSubmit);

    expect(await screen.findByText('Initial Show')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /admin studio/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/events/evt-1'),
        expect.objectContaining({ method: 'DELETE' })
      );
    });

    await user.click(screen.getByRole('button', { name: /admin studio/i }));
    expect(await screen.findByText(/create new event/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), 'NEW-2026');
    await user.type(screen.getByLabelText(/event name/i), 'Grand Finale');
    await user.type(screen.getByLabelText(/venue/i), 'Royal Hall');
    await user.type(screen.getByLabelText(/ticket price/i), '1500');
    await user.type(screen.getByLabelText(/seats available/i), '100');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/events'),
        expect.objectContaining({ method: 'POST' })
      );
    });
  });
});
