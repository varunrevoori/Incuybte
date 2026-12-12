import React from 'react';
import { Calendar, MapPin, Pencil, Plus, Ticket, Trash2, Users } from 'lucide-react';
import { EventItem } from '../types';

interface EventCardProps {
  event: EventItem;
  isAdmin?: boolean;
  onBookClick: (event: EventItem) => void;
  onEditClick?: (event: EventItem) => void;
  onDeleteClick?: (event: EventItem) => void;
  onAddSeatsClick?: (event: EventItem) => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  concert:
    'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200 dark:bg-fuchsia-500/15 dark:text-fuchsia-300 dark:border-fuchsia-500/30',
  conference:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  sports:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  theatre:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
};

export const EventCard: React.FC<EventCardProps> = ({
  event,
  isAdmin = false,
  onBookClick,
  onEditClick,
  onDeleteClick,
  onAddSeatsClick,
}) => {
  const eventDate = new Date(event.dateTime);
  const hasStarted = eventDate.getTime() <= Date.now();
  const isSoldOut = event.seatsAvailable <= 0;
  const isDisabled = hasStarted || isSoldOut;

  const badgeStyle =
    CATEGORY_COLORS[event.category.toLowerCase()] ??
    'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30';

  const buttonLabel = hasStarted
    ? 'Event Started'
    : isSoldOut
      ? 'Sold Out'
      : 'Book Tickets';

  return (
    <article className="group bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/50 rounded-2xl p-5 flex flex-col justify-between transition duration-200 shadow-sm hover:shadow-md dark:shadow-lg dark:shadow-black/20">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider border ${badgeStyle}`}
          >
            {event.category}
          </span>
          <span className="text-xs font-mono text-slate-600 bg-slate-100 border-slate-200 dark:text-slate-400 dark:bg-slate-950 dark:border-slate-800 px-2.5 py-1 rounded-lg border">
            {event.eventCode}
          </span>
        </div>

        <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition line-clamp-2">
          {event.name}
        </h3>

        <div className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              {eventDate.toLocaleString(undefined, {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-400 shrink-0" />
            <span
              className={
                isSoldOut
                  ? 'text-rose-600 dark:text-rose-400 font-medium'
                  : 'text-emerald-600 dark:text-emerald-400 font-medium'
              }
            >
              {isSoldOut ? '0 seats left' : `${event.seatsAvailable} seats left`}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Ticket Price
            </span>
            <span className="text-xl font-extrabold text-slate-900 dark:text-white">
              ₹{Number(event.ticketPrice).toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            disabled={isDisabled}
            onClick={() => onBookClick(event)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
              isDisabled
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200 dark:bg-slate-800 dark:text-slate-500 dark:border-slate-700'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/25'
            }`}
          >
            <Ticket className="w-4 h-4" />
            {buttonLabel}
          </button>
        </div>

        {isAdmin && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onAddSeatsClick?.(event)}
              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 dark:border-emerald-500/30 dark:text-emerald-300 text-xs font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5" />
              +25 Seats
            </button>
            <button
              type="button"
              onClick={() => onEditClick?.(event)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 text-xs font-semibold transition"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDeleteClick?.(event)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 dark:border-rose-500/30 dark:text-rose-300 text-xs font-semibold transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  );
};
