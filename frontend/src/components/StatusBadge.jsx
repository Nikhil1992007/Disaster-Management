import React from 'react';

const BADGE_CONFIG = {
  // Priorities
  critical: { bg: 'bg-red-100 dark:bg-red-950/80', text: 'text-red-700 dark:text-red-300', border: 'border-red-300 dark:border-red-800' },
  high: { bg: 'bg-orange-100 dark:bg-orange-950/80', text: 'text-orange-700 dark:text-orange-300', border: 'border-orange-300 dark:border-orange-800' },
  medium: { bg: 'bg-amber-100 dark:bg-amber-950/80', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-300 dark:border-amber-800' },
  low: { bg: 'bg-blue-100 dark:bg-blue-950/80', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-300 dark:border-blue-800' },

  // Request / Disaster Statuses
  pending: { bg: 'bg-amber-100 dark:bg-amber-950/80', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-300 dark:border-amber-800' },
  assigned: { bg: 'bg-indigo-100 dark:bg-indigo-950/80', text: 'text-indigo-700 dark:text-indigo-300', border: 'border-indigo-300 dark:border-indigo-800' },
  en_route: { bg: 'bg-purple-100 dark:bg-purple-950/80', text: 'text-purple-700 dark:text-purple-300', border: 'border-purple-300 dark:border-purple-800' },
  resolved: { bg: 'bg-emerald-100 dark:bg-emerald-950/80', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-300 dark:border-emerald-800' },
  active: { bg: 'bg-red-100 dark:bg-red-950/80', text: 'text-red-700 dark:text-red-300', border: 'border-red-300 dark:border-red-800' },
  contained: { bg: 'bg-cyan-100 dark:bg-cyan-950/80', text: 'text-cyan-700 dark:text-cyan-300', border: 'border-cyan-300 dark:border-cyan-800' },

  // Shelter Statuses
  open: { bg: 'bg-emerald-100 dark:bg-emerald-950/80', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-300 dark:border-emerald-800' },
  full: { bg: 'bg-red-100 dark:bg-red-950/80', text: 'text-red-700 dark:text-red-300', border: 'border-red-300 dark:border-red-800' },
  closed: { bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-700 dark:text-slate-300', border: 'border-slate-300 dark:border-slate-700' },

  // Team Statuses
  available: { bg: 'bg-emerald-100 dark:bg-emerald-950/80', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-300 dark:border-emerald-800' },
  busy: { bg: 'bg-rose-100 dark:bg-rose-950/80', text: 'text-rose-700 dark:text-rose-300', border: 'border-rose-300 dark:border-rose-800' },
  offline: { bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-700 dark:text-slate-300', border: 'border-slate-300 dark:border-slate-700' },

  // Victim Statuses
  trapped: { bg: 'bg-rose-100 dark:bg-rose-950/80', text: 'text-rose-700 dark:text-rose-300', border: 'border-rose-300 dark:border-rose-800' },
  rescued: { bg: 'bg-sky-100 dark:bg-sky-950/80', text: 'text-sky-700 dark:text-sky-300', border: 'border-sky-300 dark:border-sky-800' },
  sheltered: { bg: 'bg-emerald-100 dark:bg-emerald-950/80', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-300 dark:border-emerald-800' }
};

export default function StatusBadge({ value, className = '' }) {
  if (!value) return null;
  const key = String(value).toLowerCase();
  const cfg = BADGE_CONFIG[key] || {
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-300 dark:border-slate-700'
  };

  const isCritical = key === 'critical';

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider border ${cfg.bg} ${cfg.text} ${cfg.border} ${isCritical ? 'pulse-critical font-bold' : ''} ${className}`}>
      {key === 'critical' && <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-red-600 animate-ping inline-block" />}
      {value}
    </span>
  );
}

