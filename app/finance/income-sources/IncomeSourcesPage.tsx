'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/app/lib/context/userContext';
import { useCustomTheme } from '@/app/lib/context/themeContext';
import { db } from '@/app/lib/firebase';
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';

/* =====================================================================
   Types
   ===================================================================== */
type IncomeKind = 'regular' | 'daily-fixed' | 'daily-variable' | 'expected';
type RegularFrequency = 'monthly' | 'weekly' | 'biweekly';

type Receipt = { id: string; amount: number; at: string };
type Entry = {
  id: string;
  amount: number;
  at: string;
  customer?: string;
  note?: string;
};
type StatusLog = { date: string; status: 'received' | 'missed' };

interface IncomeSource {
  id: string;
  userId: string;
  name: string;
  kind: IncomeKind;
  amount: number;
  targetAmount?: number;
  frequency?: RegularFrequency | 'monthly' | 'weekly';
  days?: number[];
  entries?: Entry[];
  receipts?: Receipt[];
  statusLog?: StatusLog[];
  target?: number;
  dueOn?: string;
  party?: string;
  status?: 'expected' | 'received';
  type?: 'existing' | 'new_proposed';
  currentAmount?: number;
  initialAmount?: number;
  createdAt?: unknown;
}

/* =====================================================================
   Constants and styling
   ===================================================================== */
const DAY_CHIPS = [
  { k: 1, l: 'Mon' },
  { k: 2, l: 'Tue' },
  { k: 3, l: 'Wed' },
  { k: 4, l: 'Thu' },
  { k: 5, l: 'Fri' },
  { k: 6, l: 'Sat' },
  { k: 0, l: 'Sun' },
];

const MONTHLY_FACTORS: Record<RegularFrequency, number> = {
  monthly: 1,
  weekly: 52 / 12,
  biweekly: 26 / 12,
};
const FREQ_LABEL: Record<RegularFrequency, string> = {
  monthly: 'Monthly',
  weekly: 'Weekly',
  biweekly: 'Every 2 weeks',
};
const FREQ_WORD: Record<RegularFrequency, string> = {
  monthly: 'every month',
  weekly: 'every week',
  biweekly: 'every 2 weeks',
};

const KINDS: Record<
  IncomeKind,
  {
    icon: string;
    tile: string;
    soft: string;
    softDark: string;
    badge: string;
    btn: string;
    band: string;
    card: string;
    cardDark: string;
  }
> = {
  regular: {
    icon: 'repeat',
    tile: 'bg-teal-100 text-teal-600',
    soft: 'bg-teal-50 text-teal-800',
    softDark: 'bg-teal-500/15 text-teal-200',
    badge: 'bg-teal-500',
    btn: 'bg-teal-600 shadow-teal-600/30 hover:bg-teal-700 focus-visible:ring-teal-300',
    band: 'bg-teal-50',
    card: 'border-teal-500 bg-teal-50 text-teal-800',
    cardDark: 'border-teal-500 bg-teal-500/10 text-teal-200',
  },
  'daily-fixed': {
    icon: 'sun',
    tile: 'bg-amber-100 text-amber-600',
    soft: 'bg-amber-50 text-amber-800',
    softDark: 'bg-amber-500/15 text-amber-200',
    badge: 'bg-amber-500',
    btn: 'bg-amber-500 shadow-amber-500/30 hover:bg-amber-600 focus-visible:ring-amber-300',
    band: 'bg-amber-50',
    card: 'border-amber-500 bg-amber-50 text-amber-800',
    cardDark: 'border-amber-500 bg-amber-500/10 text-amber-200',
  },
  'daily-variable': {
    icon: 'store',
    tile: 'bg-emerald-100 text-emerald-600',
    soft: 'bg-emerald-50 text-emerald-800',
    softDark: 'bg-emerald-500/15 text-emerald-200',
    badge: 'bg-emerald-500',
    btn: 'bg-emerald-600 shadow-emerald-600/30 hover:bg-emerald-700 focus-visible:ring-emerald-300',
    band: 'bg-emerald-50',
    card: 'border-emerald-500 bg-emerald-50 text-emerald-800',
    cardDark: 'border-emerald-500 bg-emerald-500/10 text-emerald-200',
  },
  expected: {
    icon: 'hourglass',
    tile: 'bg-violet-100 text-violet-600',
    soft: 'bg-violet-50 text-violet-800',
    softDark: 'bg-violet-500/15 text-violet-200',
    badge: 'bg-violet-500',
    btn: 'bg-violet-600 shadow-violet-600/30 hover:bg-violet-700 focus-visible:ring-violet-300',
    band: 'bg-violet-50',
    card: 'border-violet-500 bg-violet-50 text-violet-800',
    cardDark: 'border-violet-500 bg-violet-500/10 text-violet-200',
  },
};

/** light / dark class tokens shared by all components */
const th = (d: boolean) => ({
  title: d ? 'text-slate-100' : 'text-slate-900',
  muted: d ? 'text-slate-400' : 'text-slate-500',
  card: d ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-white',
  soft: d ? 'bg-slate-800/70' : 'bg-slate-50',
  divider: d ? 'border-slate-800' : 'border-slate-100',
  row: d ? 'border-slate-700 text-slate-200' : 'border-slate-200 text-slate-700',
  input: d
    ? 'border-slate-700 bg-slate-800 text-slate-100 placeholder-slate-500 focus:border-slate-400'
    : 'border-slate-200 bg-slate-50 text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:bg-white',
  wrap: d
    ? 'border-slate-700 bg-slate-800 focus-within:border-slate-400'
    : 'border-slate-200 bg-slate-50 focus-within:border-slate-900 focus-within:bg-white',
  innerText: d ? 'text-slate-100 placeholder-slate-600' : 'text-slate-900 placeholder-slate-300',
  chip: d
    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-600'
    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
  panel: d ? 'bg-slate-900 text-slate-100' : 'bg-white text-slate-900',
  ghost: d ? 'text-slate-500 hover:text-slate-300' : 'text-slate-400 hover:text-slate-600',
});

const fieldBase =
  'w-full rounded-2xl border-2 px-4 py-3 text-base font-semibold transition focus:outline-none';

/* =====================================================================
   Icons
   ===================================================================== */
function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    plus: <path d="M12 5v14M5 12h14" />,
    back: <path d="M19 12H5m7-7-7 7 7 7" />,
    close: <path d="M18 6 6 18M6 6l12 12" />,
    check: <path d="m5 12 4 4L19 8" />,
    repeat: (
      <>
        <path d="M17 2l4 4-4 4" />
        <path d="M3 11V9a3 3 0 013-3h15" />
        <path d="M7 22l-4-4 4-4" />
        <path d="M21 13v2a3 3 0 01-3 3H3" />
      </>
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </>
    ),
    store: (
      <>
        <path d="M4 9l1-5h14l1 5" />
        <path d="M4 9a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0" />
        <path d="M5 12v8h14v-8" />
        <path d="M10 20v-5h4v5" />
      </>
    ),
    hourglass: (
      <>
        <path d="M6 2h12M6 22h12" />
        <path d="M7 2v4a5 5 0 002.5 4.3L12 12l2.5-1.7A5 5 0 0017 6V2" />
        <path d="M7 22v-4a5 5 0 012.5-4.3L12 12l2.5 1.7A5 5 0 0117 18v4" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    trash: <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />,
    pencil: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0116 0" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </>
    ),
    'chevron-down': <path d="M6 9l6 6 6-6" />,
    up: (
      <>
        <path d="M7 17L17 7" />
        <path d="M8 7h9v9" />
      </>
    ),
    down: (
      <>
        <path d="M7 7l10 10" />
        <path d="M17 8v9H8" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

/* =====================================================================
   Helpers
   ===================================================================== */
const fmt = (n: number) =>
  Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 });
const money = (n: number) => `Rs ${fmt(n)}`;

const pad = (n: number) => String(n).padStart(2, '0');
const toDateKey = (date: Date = new Date()) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const addDays = (date: Date, days: number) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};
const startOfDay = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const sameMonth = (iso: string, ref: Date = new Date()) => {
  const d = new Date(iso);
  return d.getMonth() === ref.getMonth() && d.getFullYear() === ref.getFullYear();
};
const sameDay = (iso: string, date: Date) =>
  toDateKey(new Date(iso)) === toDateKey(date);
const cleanAmount = (value: string) =>
  value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');

const timeStr = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const shortDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const shortDate = (key: string) => shortDay(key + 'T00:00:00');
const daysUntil = (key: string) =>
  Math.round((new Date(key + 'T00:00:00').getTime() - startOfDay(new Date()).getTime()) / 86400000);

const daysSummary = (days: number[]) => {
  if (days.length === 7) return 'Every day';
  if (days.length === 6 && !days.includes(0)) return 'Mon to Sat';
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return 'Mon to Fri';
  return DAY_CHIPS.filter((d) => days.includes(d.k))
    .map((d) => d.l)
    .join(', ');
};

const receivedTotal = (s: IncomeSource) =>
  (s.receipts || []).reduce((sum, r) => sum + Number(r.amount), 0);
const remainingOf = (s: IncomeSource) => Math.max(0, Number(s.amount) - receivedTotal(s));
const isFullyReceived = (s: IncomeSource) =>
  s.status === 'received' || (Number(s.amount) > 0 && remainingOf(s) === 0);

const monthlyOf = (s: IncomeSource) => {
  if (s.kind === 'daily-fixed') return s.amount * (s.days?.length || 0) * (52 / 12);
  if (s.kind === 'regular') {
    const f: RegularFrequency =
      s.frequency === 'weekly' || s.frequency === 'biweekly' ? s.frequency : 'monthly';
    return s.amount * MONTHLY_FACTORS[f];
  }
  return 0;
};

const dayTotal = (s: IncomeSource, date: Date) =>
  (s.entries || [])
    .filter((e) => sameDay(e.at, date))
    .reduce((sum, e) => sum + Number(e.amount), 0);

function normalizeSource(
  data: Record<string, unknown>,
  id: string,
  userId: string,
): IncomeSource {
  const kind =
    (data.kind as IncomeKind) ||
    (data.frequency === 'daily'
      ? 'daily-fixed'
      : data.type === 'new_proposed'
        ? 'expected'
        : 'regular');
  return {
    id,
    userId: String(data.userId || userId),
    name: String(data.name || data.title || 'Income source'),
    kind,
    amount: Number(data.amount ?? data.currentAmount ?? data.targetAmount ?? 0),
    targetAmount: Number(data.targetAmount ?? data.amount ?? 0),
    frequency: (data.frequency as RegularFrequency) || 'monthly',
    days: Array.isArray(data.days) ? data.days.map(Number) : [1, 2, 3, 4, 5, 6],
    entries: Array.isArray(data.entries) ? (data.entries as Entry[]) : [],
    receipts: Array.isArray(data.receipts) ? (data.receipts as Receipt[]) : [],
    statusLog: Array.isArray(data.statusLog) ? (data.statusLog as StatusLog[]) : [],
    target: data.target !== undefined ? Number(data.target) : undefined,
    dueOn: typeof data.dueOn === 'string' ? data.dueOn : undefined,
    party: typeof data.party === 'string' ? data.party : undefined,
    status: data.status === 'received' ? 'received' : 'expected',
    type: data.type === 'new_proposed' ? 'new_proposed' : 'existing',
    currentAmount: Number(data.currentAmount ?? data.amount ?? 0),
    initialAmount: Number(data.initialAmount ?? data.amount ?? 0),
  };
}

/* =====================================================================
   Small shared pieces
   ===================================================================== */
function SectionTitle({
  title,
  right,
  isDark,
}: {
  title: string;
  right?: React.ReactNode;
  isDark: boolean;
}) {
  return (
    <div className="mb-3 flex items-center justify-between px-1">
      <h2 className={`text-lg font-extrabold tracking-tight ${th(isDark).title}`}>
        {title}
      </h2>
      {right}
    </div>
  );
}

function SampleBadge() {
  return (
    <span className="rounded-full bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
      Sample
    </span>
  );
}

/** edit and delete (delete needs a second tap) */
function CardActions({
  isDark,
  onEdit,
  onDelete,
}: {
  isDark: boolean;
  onEdit: () => void;
  onDelete: () => void | Promise<void>;
}) {
  const t = th(isDark);
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="mt-3 flex justify-end gap-1">
      <button
        type="button"
        onClick={onEdit}
        className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 ${t.ghost}`}
      >
        <Icon name="pencil" size={14} /> Edit
      </button>
      {confirm ? (
        <button
          type="button"
          autoFocus
          onBlur={() => setConfirm(false)}
          onClick={() => {
            void onDelete();
          }}
          className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-300"
        >
          Delete?
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setConfirm(true)}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition hover:text-rose-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200 ${t.ghost}`}
        >
          <Icon name="trash" size={14} /> Delete
        </button>
      )}
    </div>
  );
}

/** inline "money received" box, used by the cards */
function ReceiveBox({
  isDark,
  initial,
  chips = [],
  helper,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  isDark: boolean;
  initial: number;
  chips?: { label: string; value: number }[];
  helper?: (n: number) => string | null;
  confirmLabel: (n: number) => string;
  onConfirm: (n: number) => void | Promise<void>;
  onCancel: () => void;
}) {
  const t = th(isDark);
  const [amt, setAmt] = useState(String(initial));
  const [busy, setBusy] = useState(false);
  const n = parseFloat(amt);
  const ok = n > 0;
  const note = ok && helper ? helper(n) : null;

  const go = async () => {
    if (!ok || busy) return;
    setBusy(true);
    try {
      await onConfirm(n);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-center gap-2">
        <div className={`flex h-11 flex-1 items-center rounded-xl border-2 transition ${t.wrap}`}>
          <span className="pl-3 text-sm font-bold text-slate-400">Rs</span>
          <input
            autoFocus
            value={amt}
            inputMode="decimal"
            onChange={(e) => setAmt(cleanAmount(e.target.value))}
            onKeyDown={(e) => e.key === 'Enter' && go()}
            aria-label="Amount received"
            className={`h-full w-full min-w-0 bg-transparent px-2 text-base font-extrabold focus:outline-none ${t.innerText}`}
          />
        </div>
        <button
          type="button"
          disabled={!ok || busy}
          onClick={go}
          className="h-11 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-md shadow-emerald-600/30 transition hover:bg-emerald-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"
        >
          {confirmLabel(n)}
        </button>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel"
          className={`flex h-11 w-11 items-center justify-center rounded-xl border transition active:scale-95 ${t.chip}`}
        >
          <Icon name="close" size={16} />
        </button>
      </div>
      {chips.length > 0 && (
        <div className="flex gap-2">
          {chips.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => setAmt(String(c.value))}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition active:scale-95 ${t.chip}`}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}
      {note && <p className="text-xs font-medium text-amber-600">{note}</p>}
    </div>
  );
}

/** list of dates with a checkbox each (received / not received) */
function DayChecklist({
  isDark,
  source,
  dates,
  label,
  accent,
  onStatus,
}: {
  isDark: boolean;
  source: IncomeSource;
  dates: Date[];
  label: (d: Date) => string;
  accent: string;
  onStatus: (date: Date, status: 'received' | 'missed') => Promise<void>;
}) {
  const t = th(isDark);
  return (
    <div className="mt-3 space-y-2">
      {dates.map((date) => {
        const key = toDateKey(date);
        const status = (source.statusLog || []).find((x) => x.date === key)?.status;
        return (
          <label
            key={key}
            className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-sm ${t.row}`}
          >
            <span>{label(date)}</span>
            <input
              type="checkbox"
              checked={status === 'received'}
              onChange={(e) => {
                void onStatus(date, e.target.checked ? 'received' : 'missed');
              }}
              className={`h-5 w-5 ${accent}`}
            />
          </label>
        );
      })}
    </div>
  );
}

/* =====================================================================
   Cards
   ===================================================================== */
type CardProps = {
  s: IncomeSource;
  isDark: boolean;
  isDemo: boolean;
  onAdd: () => void;
  onEdit: () => void;
  onDelete: () => void | Promise<void>;
};

/* regular income and fixed daily wage */
function SteadyCard({
  s,
  isDark,
  isDemo,
  onAdd,
  onEdit,
  onDelete,
  onReceive,
  onFixedStatus,
  onScheduleStatus,
}: CardProps & {
  onReceive: (amount: number) => Promise<void>;
  onFixedStatus: (date: Date, status: 'received' | 'missed') => Promise<void>;
  onScheduleStatus: (date: Date, status: 'received' | 'missed') => Promise<void>;
}) {
  const t = th(isDark);
  const [receiving, setReceiving] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const k = KINDS[s.kind];
  const daily = s.kind === 'daily-fixed';
  const freq: RegularFrequency =
    s.frequency === 'weekly' || s.frequency === 'biweekly' ? s.frequency : 'monthly';
  const now = new Date();
  const monthly = Math.round(monthlyOf(s));
  const receipts = s.receipts || [];
  const monthReceipts = receipts.filter((r) => sameMonth(r.at, now));
  const monthTotal = monthReceipts.reduce((sum, r) => sum + Number(r.amount), 0);
  const gotToday = receipts.some((r) => sameDay(r.at, now));
  const interval = freq === 'biweekly' ? 14 : 7;

  return (
    <li className={`list-none rounded-3xl border p-4 shadow-sm ${t.card}`}>
      <div className="flex items-center gap-3">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${k.tile}`}>
          <Icon name={k.icon} size={24} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-base font-bold ${t.title}`}>{s.name}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
            <span
              className={`rounded-full px-2 py-0.5 font-semibold ${isDark ? k.softDark : k.soft}`}
            >
              {daily ? 'Daily' : FREQ_LABEL[freq]}
            </span>
            {daily && <span className={t.muted}>{daysSummary(s.days || [])}</span>}
            {isDemo && <SampleBadge />}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block text-lg font-extrabold ${t.title}`}>
            {money(s.amount)}
            {daily && <span className="text-xs font-semibold text-slate-400"> /day</span>}
          </span>
          {(daily || freq !== 'monthly') && (
            <span className={`block text-xs ${t.muted}`}>about {money(monthly)} / month</span>
          )}
        </span>
      </div>

      <div className={`mt-3 flex items-center justify-between gap-3 border-t pt-3 ${t.divider}`}>
        <span>
          <span className={`block text-xs ${t.muted}`}>Received this month</span>
          <span
            className={`block text-sm font-bold ${
              monthTotal > 0 ? (isDark ? 'text-emerald-400' : 'text-emerald-700') : 'text-slate-400'
            }`}
          >
            {monthTotal > 0 ? money(monthTotal) : 'Nothing yet'}
            {daily && monthReceipts.length > 0 && (
              <span className="text-xs font-medium text-slate-400">
                {' '}
                ({monthReceipts.length} {monthReceipts.length === 1 ? 'day' : 'days'})
              </span>
            )}
          </span>
        </span>

        {isDemo ? (
          <button
            type="button"
            onClick={onAdd}
            className={`rounded-xl px-3.5 py-2 text-sm font-semibold text-white shadow-md transition active:scale-95 focus:outline-none focus-visible:ring-4 ${k.btn}`}
          >
            Add this type
          </button>
        ) : daily ? (
          gotToday ? (
            <span
              className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ${
                isDark ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              <Icon name="check" size={16} /> Received today
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                void onFixedStatus(new Date(), 'received');
              }}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-white shadow-md transition active:scale-95 focus:outline-none focus-visible:ring-4 ${k.btn}`}
            >
              <Icon name="check" size={16} /> Got today&apos;s pay
            </button>
          )
        ) : freq === 'monthly' ? (
          !receiving && (
            <button
              type="button"
              onClick={() => setReceiving(true)}
              className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-300 ${
                monthTotal > 0 ? `border ${t.chip}` : `text-white shadow-md ${k.btn}`
              }`}
            >
              {monthTotal > 0 ? 'Add another' : 'Mark received'}
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => setListOpen((v) => !v)}
            aria-expanded={listOpen}
            className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-300 ${
              monthTotal > 0 ? `border ${t.chip}` : `text-white shadow-md ${k.btn}`
            }`}
          >
            {monthTotal > 0 ? 'Pay days' : 'Mark received'}
          </button>
        )}
      </div>

      {!isDemo && daily && (
        <>
          <button
            type="button"
            onClick={() => setListOpen((v) => !v)}
            aria-expanded={listOpen}
            className={`mt-2 flex items-center gap-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 ${t.ghost}`}
          >
            Earlier days
            <span className={`transition ${listOpen ? 'rotate-180' : ''}`}>
              <Icon name="chevron-down" size={16} />
            </span>
          </button>
          {listOpen && (
            <DayChecklist
              isDark={isDark}
              source={s}
              dates={Array.from({ length: 4 }, (_, i) => addDays(new Date(), -i))}
              label={(d) =>
                d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
              }
              accent="accent-amber-500"
              onStatus={onFixedStatus}
            />
          )}
        </>
      )}

      {!isDemo && !daily && freq !== 'monthly' && listOpen && (
        <DayChecklist
          isDark={isDark}
          source={s}
          dates={Array.from({ length: 4 }, (_, i) => addDays(new Date(), -i * interval))}
          label={(d) =>
            d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
          }
          accent="accent-teal-600"
          onStatus={onScheduleStatus}
        />
      )}

      {!isDemo && !daily && freq === 'monthly' && receiving && (
        <ReceiveBox
          isDark={isDark}
          initial={s.amount}
          confirmLabel={() => 'Received'}
          onConfirm={async (n) => {
            await onReceive(n);
            setReceiving(false);
          }}
          onCancel={() => setReceiving(false)}
        />
      )}

      {!isDemo && <CardActions isDark={isDark} onEdit={onEdit} onDelete={onDelete} />}
    </li>
  );
}

/* daily income that varies (shopkeeper) */
function VariableCard({
  s,
  isDark,
  isDemo,
  onAdd,
  onEdit,
  onDelete,
  onOpenLog,
}: CardProps & { onOpenLog: () => void }) {
  const t = th(isDark);
  const now = new Date();
  const todays = (s.entries || []).filter((e) => sameDay(e.at, now));
  const total = todays.reduce((sum, e) => sum + Number(e.amount), 0);
  const target = s.target || 0;
  const pct = target ? Math.min(100, Math.round((total / target) * 100)) : null;

  return (
    <li
      className={`list-none rounded-3xl border p-4 shadow-sm ${
        isDark ? 'border-emerald-500/20 bg-emerald-950/30' : 'border-emerald-200 bg-emerald-50'
      }`}
    >
      <button
        type="button"
        onClick={isDemo ? onAdd : onOpenLog}
        className="block w-full text-left transition active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200"
      >
        <span className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
            <Icon name="store" size={24} />
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block truncate text-base font-bold ${t.title}`}>{s.name}</span>
            <span className="mt-0.5 flex items-center gap-1.5">
              <span
                className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${
                  isDark ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white text-emerald-700'
                }`}
              >
                Varies daily
              </span>
              {isDemo && <SampleBadge />}
            </span>
          </span>
        </span>

        <span className="mt-4 flex items-end justify-between gap-3">
          <span>
            <span className={`block text-xs ${isDark ? 'text-emerald-300/70' : 'text-emerald-800/70'}`}>
              Today
            </span>
            <span
              className={`block text-3xl font-extrabold tracking-tight ${
                isDark ? 'text-emerald-300' : 'text-emerald-800'
              }`}
            >
              {money(total)}
            </span>
          </span>
          <span
            className={`text-right text-xs font-semibold ${
              isDark ? 'text-emerald-300/70' : 'text-emerald-800/70'
            }`}
          >
            {todays.length} {todays.length === 1 ? 'sale' : 'sales'}
          </span>
        </span>

        {pct !== null && (
          <span className="mt-3 block">
            <span
              className={`block h-2 overflow-hidden rounded-full ${
                isDark ? 'bg-emerald-900' : 'bg-emerald-200'
              }`}
            >
              <span
                className="block h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </span>
            <span
              className={`mt-1 block text-xs ${isDark ? 'text-emerald-300/70' : 'text-emerald-800/70'}`}
            >
              {pct}% of {money(target)} target
            </span>
          </span>
        )}

        <span className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/30">
          <Icon name="plus" size={16} />
          Add sale
        </span>
      </button>
      {!isDemo && <CardActions isDark={isDark} onEdit={onEdit} onDelete={onDelete} />}
    </li>
  );
}

/* expected income (supports partial payments) */
function ExpectedCard({
  s,
  isDark,
  isDemo,
  onAdd,
  onEdit,
  onDelete,
  onReceive,
}: CardProps & { onReceive: (amount: number) => Promise<void> }) {
  const t = th(isDark);
  const [receiving, setReceiving] = useState(false);
  const receipts = s.receipts || [];
  const got = receivedTotal(s);
  const remaining = remainingOf(s);
  const done = isFullyReceived(s);
  const partial = got > 0 && !done;
  const pct = s.amount ? Math.min(100, Math.round((got / Number(s.amount)) * 100)) : 0;
  const d = s.dueOn ? daysUntil(s.dueOn) : null;
  const lastAt = receipts.length ? receipts[receipts.length - 1].at : null;
  const half = Math.round(remaining / 2);

  const rel =
    d === null
      ? null
      : d < 0
        ? { label: `Overdue by ${-d} day${d === -1 ? '' : 's'}`, tone: 'text-rose-500' }
        : d === 0
          ? { label: 'Due today', tone: 'text-amber-500' }
          : {
              label: `In ${d} day${d === 1 ? '' : 's'}`,
              tone: d <= 3 ? 'text-amber-500' : isDark ? 'text-violet-300' : 'text-violet-600',
            };

  const violetText = isDark ? 'text-violet-300' : 'text-violet-700';

  return (
    <li
      className={`list-none rounded-3xl p-4 transition ${
        done
          ? `border ${isDark ? 'border-slate-700 bg-slate-900/60 opacity-70' : 'border-slate-200 bg-slate-50 opacity-70'}`
          : `border-2 border-dashed ${
              isDark ? 'border-violet-500/40 bg-violet-950/20' : 'border-violet-300 bg-violet-50'
            }`
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
            done ? 'bg-emerald-100 text-emerald-600' : 'bg-violet-100 text-violet-600'
          }`}
        >
          <Icon name={done ? 'check' : 'hourglass'} size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <p className={`truncate text-base font-bold ${t.title} ${done ? 'line-through' : ''}`}>
            {s.name}
          </p>
          {s.party && (
            <p className={`mt-0.5 flex items-center gap-1 truncate text-xs ${t.muted}`}>
              <Icon name="user" size={12} />
              {s.party}
            </p>
          )}
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            {partial && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                Partly received
              </span>
            )}
            {isDemo && <SampleBadge />}
          </span>
        </div>
        <div className="shrink-0 text-right">
          <p className={`text-lg font-extrabold ${done ? t.muted : violetText}`}>
            {money(done ? got : partial ? remaining : s.amount)}
          </p>
          <p className={`text-xs ${t.muted}`}>
            {done ? 'received' : partial ? 'left to receive' : 'expected'}
          </p>
        </div>
      </div>

      {partial && (
        <div className="mt-3">
          <div className={`h-2 overflow-hidden rounded-full ${isDark ? 'bg-violet-900' : 'bg-violet-200'}`}>
            <div
              className="h-full rounded-full bg-violet-600 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className={`mt-1 text-xs ${isDark ? 'text-violet-300/80' : 'text-violet-800/80'}`}>
            {money(got)} of {money(s.amount)} received
          </p>
        </div>
      )}

      {receipts.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {receipts.slice(-3).map((r) => (
            <span
              key={r.id}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
                isDark
                  ? 'bg-slate-800 text-slate-300 ring-slate-700'
                  : 'bg-white text-slate-600 ring-slate-200'
              }`}
            >
              {money(r.amount)} on {shortDay(r.at)}
            </span>
          ))}
          {receipts.length > 3 && (
            <span className="px-1 py-1 text-xs text-slate-400">+{receipts.length - 3} earlier</span>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center gap-2 text-xs">
        <span className="text-slate-400">
          <Icon name="calendar" size={16} />
        </span>
        {done ? (
          <span className="font-semibold text-emerald-600">
            Fully received on {lastAt ? shortDay(lastAt) : s.dueOn ? shortDate(s.dueOn) : ''}
          </span>
        ) : (
          <>
            {s.dueOn && (
              <span className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                Due {shortDate(s.dueOn)}
              </span>
            )}
            {rel && <span className={`font-semibold ${rel.tone}`}>{rel.label}</span>}
          </>
        )}
      </div>

      {!done &&
        (isDemo ? (
          <button
            type="button"
            onClick={onAdd}
            className="mt-3 w-full rounded-2xl bg-violet-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/30 transition hover:bg-violet-700 active:scale-95"
          >
            Add expected income
          </button>
        ) : receiving ? (
          <ReceiveBox
            isDark={isDark}
            initial={remaining}
            chips={
              remaining > 1
                ? [
                    { label: `All ${fmt(remaining)}`, value: remaining },
                    { label: `Half ${fmt(half)}`, value: half },
                  ]
                : []
            }
            helper={(n) => (n < remaining ? `${money(remaining - n)} will stay pending` : null)}
            confirmLabel={(n) => (n < remaining ? 'Receive part' : 'Receive all')}
            onConfirm={async (n) => {
              await onReceive(n);
              setReceiving(false);
            }}
            onCancel={() => setReceiving(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setReceiving(true)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/30 transition hover:bg-violet-700 active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-300"
          >
            <Icon name="check" size={16} />
            {partial ? 'Receive more' : 'Mark received'}
          </button>
        ))}

      {!isDemo && <CardActions isDark={isDark} onEdit={onEdit} onDelete={onDelete} />}
    </li>
  );
}

/* =====================================================================
   Create / edit dialog
   ===================================================================== */
const MODES: { key: 'regular' | 'daily' | 'expected'; label: string; hint: string; icon: string }[] = [
  { key: 'regular', label: 'Regular', hint: 'Salary, rent', icon: 'repeat' },
  { key: 'daily', label: 'Daily', hint: 'Wages, shop', icon: 'sun' },
  { key: 'expected', label: 'Expected', hint: 'Not received yet', icon: 'hourglass' },
];

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-sm font-semibold">{label}</span>
        {hint && <span className="text-xs opacity-50">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function AmountInput({
  value,
  onChange,
  isDark,
  placeholder = '0',
}: {
  value: string;
  onChange: (value: string) => void;
  isDark: boolean;
  placeholder?: string;
}) {
  const t = th(isDark);
  return (
    <div className={`flex items-center rounded-2xl border-2 transition ${t.wrap}`}>
      <span className="pl-4 text-lg font-bold text-slate-400">Rs</span>
      <input
        value={value}
        inputMode="decimal"
        onChange={(e) => onChange(cleanAmount(e.target.value))}
        placeholder={placeholder}
        aria-label="Amount"
        className={`w-full bg-transparent px-3 py-3 text-2xl font-extrabold focus:outline-none ${t.innerText}`}
      />
    </div>
  );
}

function IncomeDialog({
  isDark,
  editing,
  saving,
  onClose,
  onSave,
}: {
  isDark: boolean;
  editing: IncomeSource | null;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: Omit<IncomeSource, 'id' | 'userId'>) => Promise<void>;
}) {
  const t = th(isDark);
  const startKind: IncomeKind = editing?.kind || 'regular';
  const [show, setShow] = useState(false);
  const [mode, setMode] = useState<'regular' | 'daily' | 'expected'>(
    startKind === 'expected' ? 'expected' : startKind === 'regular' ? 'regular' : 'daily',
  );
  const [dailyKind, setDailyKind] = useState<'fixed' | 'variable'>(
    startKind === 'daily-variable' ? 'variable' : 'fixed',
  );
  const [name, setName] = useState(editing?.name || '');
  const [amount, setAmount] = useState(
    editing && editing.kind !== 'daily-variable' ? String(editing.amount) : '',
  );
  const [frequency, setFrequency] = useState<RegularFrequency>(
    editing?.frequency === 'weekly' || editing?.frequency === 'biweekly'
      ? editing.frequency
      : 'monthly',
  );
  const [days, setDays] = useState<number[]>(editing?.days || [1, 2, 3, 4, 5, 6]);
  const [target, setTarget] = useState(editing?.target ? String(editing.target) : '');
  const [party, setParty] = useState(editing?.party || '');
  const [dueOn, setDueOn] = useState(editing?.dueOn || toDateKey(addDays(new Date(), 7)));

  useEffect(() => {
    const raf = requestAnimationFrame(() => setShow(true));
    const esc = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', esc);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const kind: IncomeKind =
    mode === 'daily' ? (dailyKind === 'fixed' ? 'daily-fixed' : 'daily-variable') : mode;
  const k = KINDS[kind];
  const amt = parseFloat(amount);
  const needsAmount = kind !== 'daily-variable';

  const missing: string[] = [];
  if (!name.trim()) missing.push('a name');
  if (needsAmount && !(amt > 0)) missing.push('an amount');
  if (kind === 'daily-fixed' && days.length === 0) missing.push('working days');
  if (kind === 'expected' && !dueOn) missing.push('a due date');
  const ready = missing.length === 0;

  const summary = !ready
    ? `Still needed: ${missing.join(', ')}`
    : kind === 'regular'
      ? `${name.trim()}, ${money(amt)} ${FREQ_WORD[frequency]}`
      : kind === 'daily-fixed'
        ? `${name.trim()}, ${money(amt)} a day, ${daysSummary(days).toLowerCase()}`
        : kind === 'daily-variable'
          ? `${name.trim()}, logged sale by sale each day`
          : `${name.trim()}${party.trim() ? ` from ${party.trim()}` : ''}, ${money(amt)} due ${shortDate(dueOn)}`;

  const nameCopy: Record<IncomeKind, [string, string]> = {
    regular: ['Income name', 'e.g. Salary'],
    'daily-fixed': ['Work name', 'e.g. Labour work'],
    'daily-variable': ['Source name', 'e.g. Shop sales'],
    expected: ['What is it for?', 'e.g. Logo design'],
  };

  const toggleDay = (d: number) =>
    setDays((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d]));

  const now = new Date();
  const quickDue: [string, string][] = [
    ['3 days', toDateKey(addDays(now, 3))],
    ['1 week', toDateKey(addDays(now, 7))],
    ['2 weeks', toDateKey(addDays(now, 14))],
    ['Month end', toDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0))],
  ];

  const submit = async () => {
    if (!ready || saving) return;
    // build the payload without undefined values (Firestore does not accept them)
    const payload: Record<string, unknown> = {
      name: name.trim(),
      kind,
      amount: needsAmount ? amt : 0,
      frequency: kind === 'regular' ? frequency : 'monthly',
      receipts: editing?.receipts || [],
      statusLog: editing?.statusLog || [],
    };
    if (kind === 'daily-fixed') payload.days = [...days].sort();
    if (kind === 'daily-variable') {
      payload.target = parseFloat(target) > 0 ? parseFloat(target) : 0;
      payload.entries = editing?.entries || [];
    }
    if (kind === 'expected') {
      payload.dueOn = dueOn;
      payload.party = party.trim();
      payload.status = editing?.status || 'expected';
    }
    await onSave(payload as unknown as Omit<IncomeSource, 'id' | 'userId'>);
  };

  const unselected = isDark
    ? 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center p-4 transition-opacity duration-200 sm:items-center ${
        show ? 'opacity-100' : 'opacity-0'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="income-dialog-title"
    >
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-slate-950/60 backdrop-blur-sm"
      />
      <div
        className={`relative flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-3xl shadow-2xl transition-all duration-300 ${t.panel} ${
          show ? 'translate-y-0 scale-100' : 'translate-y-6 scale-95'
        }`}
      >
        {/* header, colour follows the kind */}
        <div
          className={`relative shrink-0 overflow-hidden px-6 pb-5 pt-6 transition-colors duration-300 ${
            isDark ? 'bg-slate-800' : k.band
          }`}
        >
          <div
            className={`pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full border-8 ${
              isDark ? 'border-white/5' : 'border-white/70'
            }`}
          />
          <div
            className={`pointer-events-none absolute right-2 top-12 h-14 w-14 rounded-full border-4 ${
              isDark ? 'border-white/5' : 'border-white/60'
            }`}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
              isDark
                ? 'bg-slate-700 text-slate-200 hover:bg-slate-600'
                : 'bg-white/80 text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            <Icon name="close" />
          </button>
          <div className="flex items-center gap-3">
            <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${k.tile}`}>
              <Icon name={editing ? 'pencil' : 'plus'} />
            </span>
            <div className="pr-10">
              <h2 id="income-dialog-title" className="text-2xl font-extrabold tracking-tight">
                {editing ? 'Edit income' : 'Add income'}
              </h2>
              <p className={`text-sm ${t.muted}`}>How does this money come to you?</p>
            </div>
          </div>
        </div>

        {/* form */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
          {/* kind */}
          <div className="grid grid-cols-3 gap-3">
            {MODES.map((m) => {
              const on = mode === m.key;
              const style =
                m.key === 'daily'
                  ? KINDS[dailyKind === 'fixed' ? 'daily-fixed' : 'daily-variable']
                  : KINDS[m.key];
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMode(m.key)}
                  aria-pressed={on}
                  className={`relative flex flex-col items-center gap-2 rounded-2xl border-2 px-2 py-3 text-center transition active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 ${
                    on ? (isDark ? style.cardDark : style.card) : unselected
                  }`}
                >
                  {on && (
                    <span
                      className={`absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full text-white ${style.badge}`}
                    >
                      <Icon name="check" size={14} />
                    </span>
                  )}
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      on ? style.tile : isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Icon name={m.icon} size={24} />
                  </span>
                  <span>
                    <span className="block text-sm font-bold">{m.label}</span>
                    <span className="block text-xs leading-snug opacity-70">{m.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* daily: fixed or varies */}
          {mode === 'daily' && (
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ['fixed', 'Fixed', 'Same every day, like Rs 1,500 labour'],
                  ['variable', 'Varies', 'Log each sale, like a shopkeeper'],
                ] as ['fixed' | 'variable', string, string][]
              ).map(([key, title, hint]) => {
                const on = dailyKind === key;
                const style = KINDS[key === 'fixed' ? 'daily-fixed' : 'daily-variable'];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDailyKind(key)}
                    aria-pressed={on}
                    className={`rounded-2xl border-2 p-3 text-left transition active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 ${
                      on ? (isDark ? style.cardDark : style.card) : unselected
                    }`}
                  >
                    <span className="block text-sm font-bold">{title}</span>
                    <span className="block text-xs leading-snug opacity-70">{hint}</span>
                  </button>
                );
              })}
            </div>
          )}

          <Field label={nameCopy[kind][0]}>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder={nameCopy[kind][1]}
              className={`${fieldBase} ${t.input}`}
            />
          </Field>

          {kind === 'expected' && (
            <Field label="Project or client" hint="Optional">
              <input
                value={party}
                onChange={(e) => setParty(e.target.value)}
                maxLength={60}
                placeholder="e.g. Acme Traders"
                className={`${fieldBase} ${t.input}`}
              />
            </Field>
          )}

          {needsAmount && (
            <Field
              label={
                kind === 'daily-fixed'
                  ? 'Amount per day'
                  : kind === 'expected'
                    ? 'Expected amount'
                    : 'Amount'
              }
            >
              <AmountInput value={amount} onChange={setAmount} isDark={isDark} />
            </Field>
          )}

          {kind === 'regular' && (
            <Field label="How often">
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(FREQ_LABEL) as RegularFrequency[]).map((f) => {
                  const on = frequency === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFrequency(f)}
                      aria-pressed={on}
                      className={`rounded-xl border-2 px-1 py-2.5 text-xs font-semibold transition active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 ${
                        on ? (isDark ? KINDS.regular.cardDark : KINDS.regular.card) : unselected
                      }`}
                    >
                      {FREQ_LABEL[f]}
                    </button>
                  );
                })}
              </div>
            </Field>
          )}

          {kind === 'daily-fixed' && (
            <Field label="Works on" hint={daysSummary(days)}>
              <div className="grid grid-cols-7 gap-1.5">
                {DAY_CHIPS.map((d) => {
                  const on = days.includes(d.k);
                  return (
                    <button
                      key={d.k}
                      type="button"
                      onClick={() => toggleDay(d.k)}
                      aria-pressed={on}
                      className={`rounded-xl border-2 py-2.5 text-xs font-semibold transition active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 ${
                        on ? (isDark ? KINDS['daily-fixed'].cardDark : KINDS['daily-fixed'].card) : unselected
                      }`}
                    >
                      {d.l}
                    </button>
                  );
                })}
              </div>
            </Field>
          )}

          {kind === 'daily-variable' && (
            <>
              <Field label="Daily target" hint="Optional">
                <AmountInput
                  value={target}
                  onChange={setTarget}
                  isDark={isDark}
                  placeholder="e.g. 10,000"
                />
              </Field>
              <div
                className={`flex gap-3 rounded-2xl p-3 text-sm ${
                  isDark ? 'bg-emerald-500/10 text-emerald-200' : 'bg-emerald-50 text-emerald-800'
                }`}
              >
                <span className="mt-0.5 shrink-0 text-emerald-500">
                  <Icon name="info" />
                </span>
                <p>
                  Each time you make a sale, open this income and add the amount. The app saves the
                  date and time and adds everything up for the day.
                </p>
              </div>
            </>
          )}

          {kind === 'expected' && (
            <Field label="Due date" hint={dueOn ? shortDate(dueOn) : ''}>
              <input
                type="date"
                value={dueOn}
                onChange={(e) => setDueOn(e.target.value)}
                className={`${fieldBase} ${t.input}`}
              />
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {quickDue.map(([l, v]) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setDueOn(v)}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                      dueOn === v ? (isDark ? KINDS.expected.cardDark : KINDS.expected.card) : t.chip
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs opacity-50">
                It will not count as money in your wallet until you mark it received.
              </p>
            </Field>
          )}
        </div>

        {/* footer */}
        <div className={`shrink-0 border-t px-6 pb-6 pt-4 ${t.divider} ${t.panel}`}>
          <p
            className={`mb-3 truncate text-center text-sm ${
              ready ? 'font-medium' : 'opacity-50'
            }`}
          >
            {summary}
          </p>
          <button
            type="button"
            onClick={submit}
            disabled={!ready || saving}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-base font-semibold text-white shadow-lg transition focus:outline-none focus-visible:ring-4 ${
              ready && !saving
                ? `${k.btn} active:scale-95`
                : 'cursor-not-allowed bg-slate-300 text-slate-500 shadow-none'
            }`}
          >
            <Icon name="check" />
            {saving ? 'Saving...' : 'Save income'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   Day log sheet: shopkeeper logs every sale, totals are summed per day
   (date and time are always taken automatically)
   ===================================================================== */
function DayLogSheet({
  source,
  isDark,
  onClose,
  onAddEntry,
  onRemoveEntry,
}: {
  source: IncomeSource;
  isDark: boolean;
  onClose: () => void;
  onAddEntry: (entry: Entry) => Promise<void>;
  onRemoveEntry: (id: string) => Promise<void>;
}) {
  const t = th(isDark);
  const [show, setShow] = useState(false);
  const [offset, setOffset] = useState(0); // 0 = today, 1 = yesterday ...
  const [amount, setAmount] = useState('');
  const [more, setMore] = useState(false);
  const [customer, setCustomer] = useState('');
  const [note, setNote] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const today = useMemo(() => new Date(), []);
  const isToday = offset === 0;

  useEffect(() => {
    const raf = requestAnimationFrame(() => setShow(true));
    const f = setTimeout(() => inputRef.current?.focus(), 250);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(f);
      document.removeEventListener('keydown', esc);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  useEffect(() => {
    if (!fresh) return;
    const timer = setTimeout(() => setFresh(null), 1600);
    return () => clearTimeout(timer);
  }, [fresh]);

  const entries = source.entries || [];
  const selected = addDays(today, -offset);

  const week = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const off = 6 - i;
        const date = addDays(today, -off);
        return { off, date, total: dayTotal(source, date) };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, today],
  );
  const maxBar = Math.max(...week.map((d) => d.total), 1);

  const dayEntries = entries
    .filter((e) => sameDay(e.at, selected))
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  const total = dayEntries.reduce((s, e) => s + Number(e.amount), 0);
  const avg = dayEntries.length ? total / dayEntries.length : 0;
  const yesterdayTotal = dayTotal(source, addDays(selected, -1));
  const diff = total - yesterdayTotal;
  const target = source.target || 0;
  const targetPct = target ? Math.min(100, Math.round((total / target) * 100)) : null;

  const recent = useMemo(() => {
    const counts: Record<string, number> = {};
    [...entries]
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
      .slice(0, 40)
      .forEach((e) => {
        counts[e.amount] = (counts[e.amount] || 0) + 1;
      });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([a]) => Number(a));
  }, [entries]);

  const label =
    offset === 0
      ? 'Today'
      : offset === 1
        ? 'Yesterday'
        : selected.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });

  const amountNum = parseFloat(amount);
  const ok = amountNum > 0;

  const submit = async () => {
    if (!ok || busy) return;
    const entry: Entry = {
      id: `${Date.now()}`,
      amount: amountNum,
      at: new Date().toISOString(), // automatic date and time
    };
    if (customer.trim()) entry.customer = customer.trim();
    if (note.trim()) entry.note = note.trim();
    setBusy(true);
    try {
      await onAddEntry(entry);
      setFresh(entry.id);
      setAmount('');
      setCustomer('');
      setNote('');
      inputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const toggleMore = () => {
    const next = !more;
    setMore(next);
    if (next) {
      setTimeout(
        () => moreRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
        60,
      );
    }
  };

  const smallInput = `w-full rounded-xl border-2 px-3 py-2 text-sm font-semibold transition focus:outline-none ${t.input}`;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center p-4 transition-opacity duration-200 sm:items-center ${
        show ? 'opacity-100' : 'opacity-0'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="daylog-title"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-slate-950/60 backdrop-blur-sm"
      />
      <div
        className={`relative flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-3xl shadow-2xl transition-all duration-300 sm:max-w-lg ${t.panel} ${
          show ? 'translate-y-0 scale-100' : 'translate-y-6 scale-95'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/30 text-white backdrop-blur-sm transition hover:bg-slate-900/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Icon name="close" />
        </button>

        {/* everything scrolls together */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* header: day total + 7 day bars */}
          <div className="relative overflow-hidden bg-emerald-600 px-6 pb-4 pt-5 text-white">
            <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full border-8 border-white/10" />
            <div className="pointer-events-none absolute right-10 top-20 h-12 w-12 rounded-full border-4 border-white/10" />

            <p id="daylog-title" className="relative pr-12 text-sm font-semibold text-emerald-100">
              {source.name}
            </p>
            <p className="relative text-xs text-emerald-100/80">{label}</p>
            <p className="relative mt-1 text-5xl font-extrabold tracking-tight">{money(total)}</p>

            <div className="relative mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-white/20 px-2.5 py-1">
                {dayEntries.length} {dayEntries.length === 1 ? 'sale' : 'sales'}
              </span>
              {dayEntries.length > 0 && (
                <span className="rounded-full bg-white/20 px-2.5 py-1">
                  avg {money(Math.round(avg))}
                </span>
              )}
              {yesterdayTotal > 0 && total > 0 && (
                <span className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-emerald-700">
                  <Icon name={diff >= 0 ? 'up' : 'down'} size={14} />
                  {money(Math.abs(diff))} {diff >= 0 ? 'more' : 'less'} than the day before
                </span>
              )}
            </div>

            {targetPct !== null && (
              <div className="relative mt-3">
                <div className="h-2 overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-white transition-all duration-500"
                    style={{ width: `${targetPct}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-emerald-100">
                  {targetPct}% of the {money(target)} target
                </p>
              </div>
            )}

            <div className="relative mt-4 flex gap-2">
              {week.map((d) => {
                const on = d.off === offset;
                const h = Math.max(8, Math.round((d.total / maxBar) * 100));
                return (
                  <button
                    key={d.off}
                    type="button"
                    onClick={() => setOffset(d.off)}
                    aria-label={`${d.date.toDateString()}: ${money(d.total)}`}
                    aria-pressed={on}
                    className="flex flex-1 flex-col items-center gap-1 focus:outline-none"
                  >
                    <span className="flex h-12 w-full items-end">
                      <span
                        className={`w-full rounded-t-lg transition-all ${
                          on ? 'bg-white' : 'bg-white/30 hover:bg-white/50'
                        }`}
                        style={{ height: `${h}%` }}
                      />
                    </span>
                    <span
                      className={`text-xs font-semibold ${on ? 'text-white' : 'text-emerald-100/70'}`}
                    >
                      {d.date.toLocaleDateString('en-US', { weekday: 'short' })}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* add a sale (today only) */}
          <div className={`space-y-3 border-b px-6 py-4 ${t.divider}`}>
            {isToday ? (
              <>
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-14 flex-1 items-center rounded-2xl border-2 transition ${t.wrap}`}
                  >
                    <span className="pl-4 text-lg font-bold text-slate-400">Rs</span>
                    <input
                      ref={inputRef}
                      value={amount}
                      inputMode="decimal"
                      onChange={(e) => setAmount(cleanAmount(e.target.value))}
                      onKeyDown={(e) => e.key === 'Enter' && submit()}
                      placeholder="Amount"
                      aria-label="Amount"
                      className={`h-full w-full min-w-0 bg-transparent px-3 text-2xl font-extrabold focus:outline-none ${t.innerText}`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={submit}
                    disabled={!ok || busy}
                    className={`flex h-14 items-center gap-1.5 rounded-2xl px-5 text-base font-semibold transition focus:outline-none focus-visible:ring-4 ${
                      ok && !busy
                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 hover:bg-emerald-700 active:scale-95 focus-visible:ring-emerald-300'
                        : 'cursor-not-allowed bg-slate-300 text-slate-500'
                    }`}
                  >
                    <Icon name="plus" />
                    Add
                  </button>
                </div>

                {recent.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    <span className="shrink-0 text-xs font-medium text-slate-400">Often</span>
                    {recent.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setAmount(String(r));
                          inputRef.current?.focus();
                        }}
                        className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition active:scale-95 ${t.chip}`}
                      >
                        {fmt(r)}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={toggleMore}
                  aria-expanded={more}
                  className={`flex items-center gap-1.5 rounded-lg text-xs font-semibold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 ${t.muted}`}
                >
                  <Icon name="user" size={16} />
                  Customer and note
                  <span className={`transition ${more ? 'rotate-180' : ''}`}>
                    <Icon name="chevron-down" size={16} />
                  </span>
                </button>

                {more && (
                  <div ref={moreRef} className="space-y-2">
                    <input
                      value={customer}
                      onChange={(e) => setCustomer(e.target.value)}
                      placeholder="Customer name"
                      aria-label="Customer name"
                      maxLength={40}
                      className={smallInput}
                    />
                    <input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Note (what was sold, etc.)"
                      aria-label="Note"
                      maxLength={80}
                      className={smallInput}
                    />
                  </div>
                )}
              </>
            ) : (
              <div className={`flex items-center justify-between gap-3 rounded-2xl p-3 ${t.soft}`}>
                <p className={`text-sm ${t.muted}`}>
                  You are viewing <span className={`font-semibold ${t.title}`}>{label}</span>. New
                  sales are saved with the current date and time.
                </p>
                <button
                  type="button"
                  onClick={() => setOffset(0)}
                  className="shrink-0 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-md shadow-emerald-600/30 transition hover:bg-emerald-700 active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"
                >
                  Back to today
                </button>
              </div>
            )}
          </div>

          {/* log timeline */}
          <div className="px-6 py-4">
            <p className="mb-3 text-sm font-bold">
              Log <span className="font-medium text-slate-400">({dayEntries.length})</span>
            </p>
            {dayEntries.length === 0 ? (
              <div
                className={`rounded-2xl border-2 border-dashed p-6 text-center text-sm ${
                  isDark ? 'border-slate-700' : 'border-slate-200'
                } ${t.muted}`}
              >
                No sales yet for {label.toLowerCase()}.
                {isToday && ' Add the first one above.'}
              </div>
            ) : (
              <ul>
                {dayEntries.map((e, i) => (
                  <li key={e.id} className="flex gap-3">
                    <span className="w-16 shrink-0 pt-3.5 text-xs font-semibold text-slate-400">
                      {timeStr(e.at)}
                    </span>
                    <span className="flex flex-col items-center">
                      <span className="mt-4 h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      {i < dayEntries.length - 1 && (
                        <span className={`w-px flex-1 ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />
                      )}
                    </span>
                    <div
                      className={`mb-3 flex min-w-0 flex-1 items-center gap-2 rounded-2xl border p-3 transition-colors duration-700 ${
                        fresh === e.id
                          ? isDark
                            ? 'border-emerald-500/40 bg-emerald-500/10'
                            : 'border-emerald-300 bg-emerald-50'
                          : t.card
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-extrabold">{money(e.amount)}</p>
                        {(e.customer || e.note) && (
                          <p className={`mt-0.5 flex items-center gap-1 truncate text-xs ${t.muted}`}>
                            {e.customer && (
                              <>
                                <Icon name="user" size={12} />
                                <span className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                  {e.customer}
                                </span>
                              </>
                            )}
                            {e.customer && e.note && <span>,</span>}
                            {e.note && <span className="truncate">{e.note}</span>}
                          </p>
                        )}
                      </div>
                      {confirmId === e.id ? (
                        <button
                          type="button"
                          autoFocus
                          onBlur={() => setConfirmId(null)}
                          onClick={() => {
                            void onRemoveEntry(e.id);
                            setConfirmId(null);
                          }}
                          className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-300"
                        >
                          Remove?
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label="Remove entry"
                          onClick={() => setConfirmId(e.id)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:text-rose-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200"
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   Page
   ===================================================================== */
export default function IncomeSourcesPage() {
  const { user, loading: authLoading } = useAuth();
  const { theme } = useCustomTheme();
  const isDark = theme?.mode === 'dark';
  const t = th(isDark);

  const [sources, setSources] = useState<IncomeSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<IncomeSource | null>(null);
  const [saving, setSaving] = useState(false);
  const [daySheetId, setDaySheetId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user?.uid) {
      setSources([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(collection(db, 'incomeSources'), where('userId', '==', user.uid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot: { docs: { id: string; data: () => unknown }[] }) => {
        setSources(
          snapshot.docs.map((d) =>
            normalizeSource(d.data() as Record<string, unknown>, d.id, user.uid),
          ),
        );
        setLoading(false);
      },
      (error: unknown) => {
        console.error('Failed to load income sources:', error);
        setLoading(false);
      },
    );
    return () => unsubscribe();
  }, [user?.uid, authLoading]);

  /* ---------- data actions (same logic as before) ---------- */
  const saveSource = async (payload: Omit<IncomeSource, 'id' | 'userId'>) => {
    if (!user?.uid) return;
    setSaving(true);
    try {
      if (editing) {
        await updateDoc(doc(db, 'incomeSources', editing.id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, 'incomeSources'), {
          ...payload,
          userId: user.uid,
          type: payload.kind === 'expected' ? 'new_proposed' : 'existing',
          currentAmount: payload.amount,
          initialAmount: payload.amount,
          targetAmount:
            payload.kind === 'regular'
              ? payload.amount *
                (payload.frequency === 'weekly'
                  ? 52 / 12
                  : payload.frequency === 'biweekly'
                    ? 26 / 12
                    : 1)
              : payload.amount,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setDialogOpen(false);
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  const deleteSource = async (id: string) => {
    await deleteDoc(doc(db, 'incomeSources', id));
  };

  const addReceipt = async (id: string, amount: number, date = new Date()) => {
    const source = sources.find((s) => s.id === id);
    if (!source) return;
    const receipt: Receipt = { id: `${Date.now()}`, amount, at: date.toISOString() };
    const receipts = [...(source.receipts || []), receipt];
    const received = receipts.reduce((sum, r) => sum + Number(r.amount), 0);
    await updateDoc(doc(db, 'incomeSources', id), {
      receipts,
      status:
        source.kind === 'expected'
          ? received >= source.amount
            ? 'received'
            : 'expected'
          : source.status || 'expected',
      updatedAt: serverTimestamp(),
    });
  };

  const updateFixedStatus = async (
    source: IncomeSource,
    date: Date,
    status: 'received' | 'missed',
  ) => {
    const key = toDateKey(date);
    const oldLog = source.statusLog || [];
    const statusLog = oldLog.some((x) => x.date === key)
      ? oldLog.map((x) => (x.date === key ? { date: key, status } : x))
      : [...oldLog, { date: key, status }];

    let receipts = [...(source.receipts || [])];
    if (status === 'received') {
      if (!receipts.some((r) => toDateKey(new Date(r.at)) === key)) {
        receipts.push({
          id: `${source.id}-${key}`,
          amount: source.amount,
          at: date.toISOString(),
        });
      }
    } else {
      receipts = receipts.filter((r) => toDateKey(new Date(r.at)) !== key);
    }
    await updateDoc(doc(db, 'incomeSources', source.id), {
      statusLog,
      receipts,
      updatedAt: serverTimestamp(),
    });
  };

  const updateScheduleStatus = async (
    source: IncomeSource,
    date: Date,
    status: 'received' | 'missed',
  ) => {
    const key = toDateKey(date);
    const statusLog = [
      ...(source.statusLog || []).filter((x) => x.date !== key),
      { date: key, status },
    ];
    let receipts = [...(source.receipts || [])];
    receipts = receipts.filter((r) => toDateKey(new Date(r.at)) !== key);
    if (status === 'received') {
      receipts.push({
        id: `${source.id}-${key}`,
        amount: source.amount,
        at: date.toISOString(),
      });
    }
    await updateDoc(doc(db, 'incomeSources', source.id), {
      statusLog,
      receipts,
      updatedAt: serverTimestamp(),
    });
  };

  // arrayUnion keeps quick, back to back sales from overwriting each other
  const addEntry = async (sourceId: string, entry: Entry) => {
    await updateDoc(doc(db, 'incomeSources', sourceId), {
      entries: arrayUnion(entry),
      updatedAt: serverTimestamp(),
    });
  };

  const removeEntry = async (sourceId: string, entryId: string) => {
    const source = sources.find((s) => s.id === sourceId);
    if (!source) return;
    await updateDoc(doc(db, 'incomeSources', sourceId), {
      entries: (source.entries || []).filter((e) => e.id !== entryId),
      updatedAt: serverTimestamp(),
    });
  };

  /* ---------- overview numbers: money that was really received ---------- */
  const overview = useMemo(() => {
    const now = new Date();
    let sales = 0;
    let steady = 0;
    let projects = 0;
    let todayTotal = 0;
    let todayCount = 0;

    sources.forEach((s) => {
      if (s.kind === 'daily-variable') {
        (s.entries || []).forEach((e) => {
          if (sameMonth(e.at, now)) sales += Number(e.amount);
          if (sameDay(e.at, now)) {
            todayTotal += Number(e.amount);
            todayCount += 1;
          }
        });
      }
      (s.receipts || []).forEach((r) => {
        const amt = Number(r.amount);
        if (sameMonth(r.at, now)) {
          if (s.kind === 'expected') projects += amt;
          else if (s.kind === 'daily-variable') sales += amt;
          else steady += amt;
        }
        if (sameDay(r.at, now)) {
          todayTotal += amt;
          todayCount += 1;
        }
      });
    });

    // expected: only items due this month, and only what is still left to receive
    const pending = sources.filter((s) => s.kind === 'expected' && !isFullyReceived(s));
    const dueThisMonth = pending.filter(
      (s) => s.dueOn && sameMonth(s.dueOn + 'T00:00:00', now),
    );
    return {
      sales,
      steady,
      projects,
      total: sales + steady + projects,
      todayTotal,
      todayCount,
      expectedThisMonth: dueThisMonth.reduce((sum, s) => sum + remainingOf(s), 0),
      dueCount: dueThisMonth.length,
      pendingLeft: pending.reduce((sum, s) => sum + remainingOf(s), 0),
    };
  }, [sources]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
      </div>
    );
  }

  /* ---------- sample cards, shown until the first real source exists ---------- */
  const demoSources: IncomeSource[] = [
    {
      id: 'demo-shop',
      userId: '',
      name: 'Shop sales',
      kind: 'daily-variable',
      amount: 0,
      target: 10000,
      entries: [{ id: 'demo-e1', amount: 5500, at: new Date().toISOString() }],
      type: 'existing',
    },
    {
      id: 'demo-salary',
      userId: '',
      name: 'Government salary',
      kind: 'regular',
      amount: 65000,
      frequency: 'monthly',
      targetAmount: 65000,
      type: 'existing',
      receipts: [{ id: 'demo-r1', amount: 65000, at: new Date().toISOString() }],
    },
    {
      id: 'demo-fixed',
      userId: '',
      name: 'Labour work',
      kind: 'daily-fixed',
      amount: 1500,
      days: [1, 2, 3, 4, 5, 6],
      type: 'existing',
    },
    {
      id: 'demo-expected',
      userId: '',
      name: 'Logo design',
      kind: 'expected',
      amount: 15000,
      dueOn: toDateKey(addDays(new Date(), 5)),
      party: 'Acme Traders',
      status: 'expected',
      receipts: [{ id: 'demo-r2', amount: 5000, at: new Date().toISOString() }],
    },
  ];
  const isDemo = sources.length === 0;
  const shown = isDemo ? demoSources : sources;

  const variable = shown.filter((s) => s.kind === 'daily-variable');
  const steady = shown.filter((s) => s.kind === 'regular' || s.kind === 'daily-fixed');
  const expectedAll = shown.filter((s) => s.kind === 'expected');
  const pendingList = expectedAll
    .filter((s) => !isFullyReceived(s))
    .sort((a, b) => (a.dueOn || '').localeCompare(b.dueOn || ''));
  const receivedList = expectedAll.filter((s) => isFullyReceived(s));

  const monthName = new Date().toLocaleDateString('en-GB', { month: 'long' });
  const segs = [
    { key: 'sales', label: 'Sales', value: overview.sales, bar: 'bg-emerald-400' },
    { key: 'steady', label: 'Steady', value: overview.steady, bar: 'bg-teal-400' },
    { key: 'projects', label: 'Projects', value: overview.projects, bar: 'bg-violet-400' },
  ];

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (s: IncomeSource) => {
    setEditing(s);
    setDialogOpen(true);
  };
  const daySource = daySheetId ? sources.find((s) => s.id === daySheetId) : undefined;

  const baseCard = (s: IncomeSource) => ({
    s,
    isDark,
    isDemo,
    onAdd: openCreate,
    onEdit: () => openEdit(s),
    onDelete: () => deleteSource(s.id),
  });

  return (
    <main
      className={`min-h-screen pb-12 ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      <div className="mx-auto w-full max-w-md space-y-6 px-4 py-5 md:max-w-4xl lg:max-w-5xl">
        {/* title */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/finance"
              aria-label="Back to finance"
              className={`flex h-10 w-10 items-center justify-center rounded-full shadow-sm ${
                isDark ? 'bg-slate-800 text-slate-200' : 'bg-white text-slate-700'
              }`}
            >
              <Icon name="back" size={18} />
            </Link>
            <div>
              <h1 className={`text-3xl font-extrabold tracking-tight ${t.title}`}>Income</h1>
              <p className={`text-xs ${t.muted}`}>Plan, track and receive your earnings</p>
            </div>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-600/30 transition hover:bg-emerald-700 active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"
          >
            <Icon name="plus" size={16} />
            Add
          </button>
        </header>

        {/* overview: money that was actually received */}
        <section className="relative overflow-hidden rounded-3xl bg-slate-900 p-5 text-white shadow-xl md:p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full border-8 border-white/10" />
          <div className="pointer-events-none absolute right-8 top-16 h-12 w-12 rounded-full border-4 border-white/10" />
          <p className="relative text-sm text-slate-400">This month earning</p>
          <p className="relative mt-1 text-4xl font-extrabold tracking-tight">
            {money(overview.total)}
          </p>
          <p className="relative mt-1 text-xs text-slate-400">
            Money received so far in {monthName}
          </p>

          {overview.total > 0 && (
            <div className="relative mt-4 flex h-3 gap-1 overflow-hidden rounded-full">
              {segs
                .filter((x) => x.value > 0)
                .map((x) => (
                  <div
                    key={x.key}
                    className={`rounded-full ${x.bar}`}
                    style={{ width: `${(x.value / overview.total) * 100}%` }}
                    title={x.label}
                  />
                ))}
            </div>
          )}
          <div className="relative mt-3 grid grid-cols-3 gap-2 text-xs">
            {segs.map((x) => (
              <div key={x.key}>
                <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <span className={`h-2 w-2 rounded-full ${x.bar}`} />
                  {x.label}
                </span>
                <span className="mt-0.5 block text-slate-400">{money(x.value)}</span>
              </div>
            ))}
          </div>

          <div className="relative mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-white/10 p-3">
              <div className="text-sm font-bold text-slate-100">Today Earned</div>
              <p className="mt-1.5 text-base font-bold">{money(overview.todayTotal)}</p>
              <p className="mt-0.5 text-xs text-slate-400">
                {overview.todayCount} {overview.todayCount === 1 ? 'entry' : 'entries'}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <div className="text-sm font-bold text-slate-100">Expected</div>
              <p className="mt-1.5 text-base font-bold">{money(overview.expectedThisMonth)}</p>
              <p className="mt-0.5 text-xs text-slate-400">{overview.dueCount} due this month</p>
            </div>
          </div>
        </section>

        {isDemo && (
          <div
            className={`rounded-2xl border px-4 py-3 text-sm ${
              isDark
                ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            Sample cards are shown until you add your first income source.
          </div>
        )}

        {variable.length > 0 && (
          <section>
            <SectionTitle title="Daily sales" isDark={isDark} />
            <ul className="grid gap-3 md:grid-cols-2">
              {variable.map((s) => (
                <VariableCard
                  key={s.id}
                  {...baseCard(s)}
                  onOpenLog={() => setDaySheetId(s.id)}
                />
              ))}
            </ul>
          </section>
        )}

        {steady.length > 0 && (
          <section>
            <SectionTitle title="Steady" isDark={isDark} />
            <ul className="grid gap-3 md:grid-cols-2">
              {steady.map((s) => (
                <SteadyCard
                  key={s.id}
                  {...baseCard(s)}
                  onReceive={(amount) => addReceipt(s.id, amount)}
                  onFixedStatus={(date, status) => updateFixedStatus(s, date, status)}
                  onScheduleStatus={(date, status) => updateScheduleStatus(s, date, status)}
                />
              ))}
            </ul>
          </section>
        )}

        {expectedAll.length > 0 && (
          <section>
            <SectionTitle
              title="Expected"
              isDark={isDark}
              right={
                <span className={`text-sm font-medium ${t.muted}`}>
                  {money(
                    isDemo
                      ? pendingList.reduce((sum, s) => sum + remainingOf(s), 0)
                      : overview.pendingLeft,
                  )}{' '}
                  waiting
                </span>
              }
            />
            <ul className="grid gap-3 md:grid-cols-2">
              {[...pendingList, ...receivedList].map((s) => (
                <ExpectedCard
                  key={s.id}
                  {...baseCard(s)}
                  onReceive={(amount) => addReceipt(s.id, amount)}
                />
              ))}
            </ul>
          </section>
        )}
      </div>

      {dialogOpen && (
        <IncomeDialog
          isDark={isDark}
          editing={editing}
          saving={saving}
          onClose={() => {
            setDialogOpen(false);
            setEditing(null);
          }}
          onSave={saveSource}
        />
      )}

      {daySource && (
        <DayLogSheet
          key={daySource.id}
          source={daySource}
          isDark={isDark}
          onClose={() => setDaySheetId(null)}
          onAddEntry={(entry) => addEntry(daySource.id, entry)}
          onRemoveEntry={(entryId) => removeEntry(daySource.id, entryId)}
        />
      )}
    </main>
  );
}