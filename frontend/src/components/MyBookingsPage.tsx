import React, { useState } from 'react';
import { Calendar, CheckCircle2, MapPin, XCircle } from 'lucide-react';
import { BookingItem } from '../types';

interface MyBookingsPageProps {
  bookings: BookingItem[];
  loading: boolean;
  onCancelBooking: (bookingId: string) => Promise<void>;
}

export const MyBookingsPage: React.FC<MyBookingsPageProps> = ({
  bookings,
  loading,
  onCancelBooking,
}) => {
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const handleCancel = async (bookingId: string) => {
    setCancellingId(bookingId);
    try {
      await onCancelBooking(bookingId);
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-slate-500 dark:text-slate-400 text-sm">
        Loading your bookings...
      </div>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm dark:shadow-none">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-white">No bookings yet</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Explore upcoming events and reserve your first seat.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {bookings.map((booking) => {
        const eventDate = new Date(booking.event.dateTime);
        const canCancel =
          booking.status === 'confirmed' && eventDate.getTime() > Date.now();

        return (
          <div
            key={booking.id}
            className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm dark:shadow-none"
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-mono text-indigo-600 bg-indigo-50 border-indigo-200 dark:text-indigo-400 dark:bg-slate-950 dark:border-slate-800 px-2 py-0.5 rounded border">
                  {booking.event.eventCode}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${
                    booking.status === 'confirmed'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                      : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                  }`}
                >
                  {booking.status === 'confirmed' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  {booking.status}
                </span>
              </div>

              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {booking.event.name}
              </h3>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {booking.event.venue}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {eventDate.toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </span>
                <span>Booked on {new Date(booking.bookedAt).toLocaleDateString()}</span>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-5 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-200 dark:border-slate-800">
              <div className="text-left sm:text-right">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                </div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                  ₹{Number(booking.totalPrice).toLocaleString()}
                </div>
              </div>

              {canCancel && (
                <button
                  type="button"
                  disabled={cancellingId === booking.id}
                  onClick={() => handleCancel(booking.id)}
                  className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 dark:text-rose-300 text-xs font-semibold transition disabled:opacity-50"
                >
                  {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
