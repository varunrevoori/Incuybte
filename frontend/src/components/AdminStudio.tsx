import React, { useEffect, useState } from 'react';
import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { EventFormPayload } from '../api/client';
import { EventItem } from '../types';

interface AdminStudioProps {
  events: EventItem[];
  initialEditEvent?: EventItem | null;
  onClearInitialEdit?: () => void;
  onCreateEvent: (payload: EventFormPayload) => Promise<void>;
  onUpdateEvent: (id: string, payload: Partial<EventFormPayload>) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
  onAddSeats: (id: string, seats: number) => Promise<void>;
}

const DEFAULT_DATE = () => {
  const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  future.setMinutes(future.getMinutes() - future.getTimezoneOffset());
  return future.toISOString().slice(0, 16);
};

export const AdminStudio: React.FC<AdminStudioProps> = ({
  events,
  initialEditEvent = null,
  onClearInitialEdit,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  onAddSeats,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('concert');
  const [dateTime, setDateTime] = useState(DEFAULT_DATE);
  const [ticketPrice, setTicketPrice] = useState('');
  const [seatsAvailable, setSeatsAvailable] = useState('');
  const [seatAdditions, setSeatAdditions] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setEventCode('');
    setName('');
    setVenue('');
    setCategory('concert');
    setDateTime(DEFAULT_DATE());
    setTicketPrice('');
    setSeatsAvailable('');
    onClearInitialEdit?.();
  };

  const startEdit = (event: EventItem) => {
    const localDate = new Date(event.dateTime);
    localDate.setMinutes(localDate.getMinutes() - localDate.getTimezoneOffset());
    setEditingId(event.id);
    setEventCode(event.eventCode);
    setName(event.name);
    setVenue(event.venue);
    setCategory(event.category);
    setDateTime(localDate.toISOString().slice(0, 16));
    setTicketPrice(String(event.ticketPrice));
    setSeatsAvailable(String(event.seatsAvailable));
  };

  useEffect(() => {
    if (initialEditEvent) {
      startEdit(initialEditEvent);
    }
  }, [initialEditEvent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload: EventFormPayload = {
        eventCode: eventCode.trim(),
        name: name.trim(),
        venue: venue.trim(),
        category,
        dateTime: new Date(dateTime).toISOString(),
        ticketPrice: Number(ticketPrice),
        seatsAvailable: Number(seatsAvailable),
      };

      if (editingId) {
        await onUpdateEvent(editingId, payload);
      } else {
        await onCreateEvent(payload);
      }
      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  const fieldClass =
    'w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 dark:bg-slate-950 dark:border-slate-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1';

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      {/* Create / Edit Event Form */}
      <div className="lg:col-span-5 bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 h-fit shadow-sm dark:shadow-none">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            {editingId ? 'Edit Event' : 'Create New Event'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="evt-code" className={labelClass}>
              Event Code
            </label>
            <input
              id="evt-code"
              type="text"
              required
              value={eventCode}
              onChange={(e) => setEventCode(e.target.value)}
              placeholder="CON-2026-009"
              className={fieldClass}
            />
          </div>

          <div>
            <label htmlFor="evt-name" className={labelClass}>
              Event Name
            </label>
            <input
              id="evt-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Electronic Symphony Live"
              className={fieldClass}
            />
          </div>

          <div>
            <label htmlFor="evt-venue" className={labelClass}>
              Venue
            </label>
            <input
              id="evt-venue"
              type="text"
              required
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Indigo Arena, Bengaluru"
              className={fieldClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="evt-category" className={labelClass}>
                Category
              </label>
              <select
                id="evt-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={fieldClass}
              >
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
                <option value="workshop">Workshop</option>
              </select>
            </div>

            <div>
              <label htmlFor="evt-date" className={labelClass}>
                Date & Time
              </label>
              <input
                id="evt-date"
                type="datetime-local"
                required
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                className={fieldClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="evt-price" className={labelClass}>
                Ticket Price (₹)
              </label>
              <input
                id="evt-price"
                type="number"
                min={0}
                step="0.01"
                required
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                placeholder="1499"
                className={fieldClass}
              />
            </div>

            <div>
              <label htmlFor="evt-seats" className={labelClass}>
                Seats Available
              </label>
              <input
                id="evt-seats"
                type="number"
                min={0}
                step={1}
                required
                value={seatsAvailable}
                onChange={(e) => setSeatsAvailable(e.target.value)}
                placeholder="100"
                className={fieldClass}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold transition shadow-lg shadow-indigo-600/25"
          >
            {submitting
              ? 'Saving...'
              : editingId
                ? 'Save Event Changes'
                : 'Create Event'}
          </button>
        </form>
      </div>

      {/* Manage Existing Events */}
      <div className="lg:col-span-7 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
          Manage Events ({events.length})
        </h2>

        {events.map((event) => (
          <div
            key={event.id}
            className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm dark:shadow-none"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                  {event.eventCode}
                </span>
                <span className="text-xs text-slate-400 dark:text-slate-500">•</span>
                <span className="text-xs uppercase text-slate-500 dark:text-slate-400">
                  {event.category}
                </span>
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white">{event.name}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {event.venue} • ₹{event.ticketPrice} •{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  {event.seatsAvailable} seats
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  step={1}
                  placeholder="+Seats"
                  value={seatAdditions[event.id] ?? '25'}
                  onChange={(e) =>
                    setSeatAdditions((prev) => ({ ...prev, [event.id]: e.target.value }))
                  }
                  className="w-20 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-slate-900 dark:bg-slate-950 dark:border-slate-800 dark:text-white text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    onAddSeats(event.id, Number(seatAdditions[event.id] ?? 25))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 dark:border-emerald-500/30 dark:text-emerald-300 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Seats
                </button>
              </div>

              <button
                type="button"
                onClick={() => startEdit(event)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>

              <button
                type="button"
                onClick={() => onDeleteEvent(event.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 dark:border-rose-500/30 dark:text-rose-300 text-xs font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
