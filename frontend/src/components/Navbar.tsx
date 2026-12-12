import React from 'react';
import { CalendarDays, LogOut, Moon, Shield, Sun, Ticket, TicketCheck } from 'lucide-react';
import { User } from '../types';

export type ActiveTab = 'events' | 'bookings' | 'admin';
export type ThemeMode = 'light' | 'dark';

interface NavbarProps {
  user: User;
  activeTab: ActiveTab;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSelectTab: (tab: ActiveTab) => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  activeTab,
  theme,
  onToggleTheme,
  onSelectTab,
  onLogout,
}) => {
  const navBtn = (tab: ActiveTab, label: string, icon: React.ReactNode) => {
    const active = activeTab === tab;
    return (
      <button
        type="button"
        onClick={() => onSelectTab(tab)}
        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition ${
          active
            ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800/70'
        }`}
      >
        {icon}
        {label}
      </button>
    );
  };

  return (
    <header className="sticky top-0 z-30 backdrop-blur-xl bg-white/85 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800/80 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
            <Ticket className="w-5 h-5 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            StagePass
          </span>
        </div>

        <nav className="flex items-center gap-1.5 sm:gap-2">
          {navBtn('events', 'Upcoming Events', <CalendarDays className="w-4 h-4" />)}
          {navBtn('bookings', 'My Bookings', <TicketCheck className="w-4 h-4" />)}
          {user.role === 'admin' &&
            navBtn('admin', 'Admin Studio', <Shield className="w-4 h-4" />)}
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-300 dark:hover:text-white transition"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <div className="hidden sm:flex flex-col items-end">
            <span className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
              {user.name}
            </span>
            <span
              className={`text-[11px] font-semibold uppercase tracking-wider ${
                user.role === 'admin'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-indigo-600 dark:text-indigo-400'
              }`}
            >
              {user.role}
            </span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            title="Sign Out"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-300 dark:hover:text-white text-xs font-semibold transition"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden md:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
};
