import { useCallback, useEffect, useState } from 'react';
import { PlusCircle } from 'lucide-react';
import { api, EventFormPayload } from './api/client';
import { AdminStudio } from './components/AdminStudio';
import { AuthScreen } from './components/AuthScreen';
import { BookingModal } from './components/BookingModal';
import { EventCard } from './components/EventCard';
import { EventFilters } from './components/EventFilters';
import { MyBookingsPage } from './components/MyBookingsPage';
import { ActiveTab, Navbar, ThemeMode } from './components/Navbar';
import { BookingItem, EventItem, EventSearchFilters, User } from './types';

const TOKEN_KEY = 'stagepass_token';
const USER_KEY = 'stagepass_user';
const THEME_KEY = 'stagepass_theme';

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [filters, setFilters] = useState<EventSearchFilters>({});
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [bookingTarget, setBookingTarget] = useState<EventItem | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadEvents = useCallback(
    async (activeFilters?: EventSearchFilters, includePast = false) => {
      if (!token) return;
      setLoadingEvents(true);
      try {
        const hasFilters =
          activeFilters &&
          Object.values(activeFilters).some((v) => v !== undefined && v !== '');
        const res = hasFilters
          ? await api.searchEvents(token, activeFilters)
          : await api.listEvents(token, includePast);
        setEvents(res.events);
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Failed to load events');
      } finally {
        setLoadingEvents(false);
      }
    },
    [token, notify]
  );

  const loadBookings = useCallback(async () => {
    if (!token) return;
    setLoadingBookings(true);
    try {
      const res = await api.getMyBookings(token);
      setBookings(res.bookings);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load bookings');
    } finally {
      setLoadingBookings(false);
    }
  }, [token, notify]);

  useEffect(() => {
    if (token) {
      loadEvents(undefined, activeTab === 'admin' && user?.role === 'admin');
    }
  }, [token, activeTab, user?.role, loadEvents]);

  useEffect(() => {
    if (token && activeTab === 'bookings') {
      loadBookings();
    }
  }, [token, activeTab, loadBookings]);

  const handleAuthSuccess = (nextToken: string, nextUser: User) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    setActiveTab('events');
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setEvents([]);
    setBookings([]);
  };

  const handleBookConfirm = async (eventId: string, tickets: number) => {
    if (!token) return;
    const result = await api.bookTickets(token, eventId, tickets);
    setEvents((prev) =>
      prev.map((evt) =>
        evt.id === eventId ? { ...evt, seatsAvailable: result.seatsAvailable } : evt
      )
    );
    notify('success', `Successfully booked ${tickets} ticket(s)!`);
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (!token) return;
    try {
      await api.cancelBooking(token, bookingId);
      notify('success', 'Booking cancelled and seats restored.');
      await Promise.all([loadBookings(), loadEvents(filters)]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to cancel booking');
    }
  };

  const handleCreateEvent = async (payload: EventFormPayload) => {
    if (!token) return;
    try {
      await api.createEvent(token, payload);
      notify('success', `Event "${payload.name}" created.`);
      await loadEvents(filters, activeTab === 'admin');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to create event');
      throw err;
    }
  };

  const handleUpdateEvent = async (id: string, payload: Partial<EventFormPayload>) => {
    if (!token) return;
    try {
      await api.updateEvent(token, id, payload);
      notify('success', 'Event updated successfully.');
      await loadEvents(filters, activeTab === 'admin');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to update event');
      throw err;
    }
  };

  const handleDeleteEvent = async (id: string) => {
    if (!token) return;
    try {
      await api.deleteEvent(token, id);
      notify('success', 'Event deleted.');
      await loadEvents(filters, activeTab === 'admin');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to delete event');
    }
  };

  const handleAddSeats = async (id: string, seats: number) => {
    if (!token) return;
    try {
      const res = await api.addSeats(token, id, seats);
      setEvents((prev) => prev.map((e) => (e.id === id ? res.event : e)));
      notify('success', `Added ${seats} seat(s).`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to add seats');
    }
  };

  if (!token || !user) {
    return (
      <AuthScreen
        theme={theme}
        onToggleTheme={toggleTheme}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
      <Navbar
        user={user}
        activeTab={activeTab}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSelectTab={setActiveTab}
        onLogout={handleLogout}
      />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border text-sm font-medium shadow-xl ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/90 dark:border-emerald-500/40 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/90 dark:border-rose-500/40 dark:text-rose-200'
          }`}
        >
          {toast.message}
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'events' && (
          <section>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Upcoming Events
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Search live concerts, conferences, sports, and theatre near you.
                </p>
              </div>
              {user.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingEvent(null);
                    setActiveTab('admin');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:border-amber-500/40 dark:text-amber-300 text-sm font-semibold transition"
                >
                  <PlusCircle className="w-4 h-4" />
                  Add Event
                </button>
              )}
            </div>

            <EventFilters
              filters={filters}
              onChange={setFilters}
              onApply={() => loadEvents(filters)}
              onReset={() => {
                setFilters({});
                loadEvents({});
              }}
            />

            {loadingEvents ? (
              <div className="py-16 text-center text-slate-500 dark:text-slate-400 text-sm">
                Loading upcoming events...
              </div>
            ) : events.length === 0 ? (
              <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm dark:shadow-none">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  No upcoming events found
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Try adjusting your search filters or check back soon.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {events.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    isAdmin={user.role === 'admin'}
                    onBookClick={setBookingTarget}
                    onAddSeatsClick={(evt) => handleAddSeats(evt.id, 25)}
                    onEditClick={(evt) => {
                      setEditingEvent(evt);
                      setActiveTab('admin');
                    }}
                    onDeleteClick={(evt) => handleDeleteEvent(evt.id)}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'bookings' && (
          <section>
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                My Bookings
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                View your confirmed passes or cancel eligible bookings before the event starts.
              </p>
            </div>
            <MyBookingsPage
              bookings={bookings}
              loading={loadingBookings}
              onCancelBooking={handleCancelBooking}
            />
          </section>
        )}

        {activeTab === 'admin' && user.role === 'admin' && (
          <section>
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Admin Event Studio
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Create, edit, delete events, and manage seat inventory.
              </p>
            </div>
            <AdminStudio
              events={events}
              initialEditEvent={editingEvent}
              onClearInitialEdit={() => setEditingEvent(null)}
              onCreateEvent={handleCreateEvent}
              onUpdateEvent={handleUpdateEvent}
              onDeleteEvent={handleDeleteEvent}
              onAddSeats={handleAddSeats}
            />
          </section>
        )}
      </main>

      {bookingTarget && (
        <BookingModal
          event={bookingTarget}
          onClose={() => setBookingTarget(null)}
          onConfirm={handleBookConfirm}
        />
      )}
    </div>
  );
}

export default App;
