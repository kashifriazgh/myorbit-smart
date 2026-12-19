'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { MonthlyDueDateEntry } from '@/app/lib/interface';

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export function toMonthlyDueDateEntry(monthKey: string, isoDate: string): MonthlyDueDateEntry {
  const parts = isoDate.split('-').map(Number);
  const year = parts[0] || new Date().getFullYear();
  const monthIdx = Math.min(11, Math.max(0, (parts[1] || 1) - 1));
  const day = parts[2] || 1;
  return {
    monthKey,
    date: isoDate,
    day,
    month: SHORT_MONTHS[monthIdx],
    year,
  };
}

const PRIORITIES = [
  {
    value: 'Essential' as const,
    hint: 'Must be paid',
    icon: 'bolt',
    bandLight: 'bg-rose-50',
    bandDark: 'bg-rose-950/50',
    cardLight: 'border-rose-500 bg-rose-50 text-rose-700',
    cardDark: 'border-rose-500 bg-rose-500/15 text-rose-300',
    badge: 'bg-rose-500',
    iconBoxLight: 'bg-rose-100 text-rose-600',
    iconBoxDark: 'bg-rose-500/20 text-rose-300',
  },
  {
    value: 'Important' as const,
    hint: 'Should be paid',
    icon: 'star',
    bandLight: 'bg-amber-50',
    bandDark: 'bg-amber-950/40',
    cardLight: 'border-amber-500 bg-amber-50 text-amber-800',
    cardDark: 'border-amber-500 bg-amber-500/15 text-amber-300',
    badge: 'bg-amber-500',
    iconBoxLight: 'bg-amber-100 text-amber-600',
    iconBoxDark: 'bg-amber-500/20 text-amber-300',
  },
  {
    value: 'Optional' as const,
    hint: 'Nice to have',
    icon: 'leaf',
    bandLight: 'bg-sky-50',
    bandDark: 'bg-sky-950/40',
    cardLight: 'border-sky-500 bg-sky-50 text-sky-700',
    cardDark: 'border-sky-500 bg-sky-500/15 text-sky-300',
    badge: 'bg-sky-500',
    iconBoxLight: 'bg-sky-100 text-sky-600',
    iconBoxDark: 'bg-sky-500/20 text-sky-300',
  },
];

const TYPES = [
  { value: 'Recurring' as const, hint: 'Comes back, like rent or bills', icon: 'repeat' },
  { value: 'One-Time' as const, hint: 'Pay once, like a repair', icon: 'once' },
];

export interface ExpenseCycleOption {
  offset: 0 | 1;
  year: number;
  month: number;
  name: string;
  label: string;
  rangeLabel: string;
  startDate: Date;
  endDate: Date;
  tag: string;
}

export interface ExpenseCreatePayload {
  title: string;
  amount: number;
  type: 'Recurring' | 'One-Time';
  priority: 'Essential' | 'Important' | 'Optional';
  dueOn: string;
  frequency: 'Monthly' | 'Once';
  dueDateEntry: MonthlyDueDateEntry;
  cycleOffset: 0 | 1;
}

interface WeekSlot {
  index: number;
  label: string;
  sub: string;
  days: Date[];
}

const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function buildCycleWeeks(cycle: ExpenseCycleOption): WeekSlot[] {
  const endDay = new Date(
    cycle.endDate.getFullYear(),
    cycle.endDate.getMonth(),
    cycle.endDate.getDate()
  );
  let cursor = new Date(
    cycle.startDate.getFullYear(),
    cycle.startDate.getMonth(),
    cycle.startDate.getDate()
  );

  const slots: WeekSlot[] = [];
  let idx = 0;

  while (cursor <= endDay && idx < 5) {
    const days: Date[] = [];
    for (let i = 0; i < 7 && cursor <= endDay; i++) {
      days.push(new Date(cursor));
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
    }
    const first = days[0];
    const last = days[days.length - 1];
    const sameMonth = first.getMonth() === last.getMonth();
    const sub =
      first.getTime() === last.getTime()
        ? `${first.getDate()} ${SHORT_MONTHS[first.getMonth()]}`
        : sameMonth
        ? `${first.getDate()}–${last.getDate()} ${SHORT_MONTHS[first.getMonth()]}`
        : `${first.getDate()} ${SHORT_MONTHS[first.getMonth()]}–${last.getDate()} ${SHORT_MONTHS[last.getMonth()]}`;

    slots.push({
      index: idx,
      label: `Week ${idx + 1}`,
      sub,
      days,
    });
    idx += 1;
  }

  return slots;
}

/* ---------- icons ---------- */
const Svg = ({ children, className = 'h-5 w-5' }: { children: React.ReactNode; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {children}
  </svg>
);

function GlyphIcon({ name, className }: { name: string; className?: string }) {
  switch (name) {
    case 'bolt':
      return (
        <Svg className={className}>
          <polygon points="13 2 4 14 11 14 10 22 20 9 13 9 13 2" />
        </Svg>
      );
    case 'star':
      return (
        <Svg className={className}>
          <polygon points="12 2 15 9 22 9.5 17 14.5 18.5 22 12 18 5.5 22 7 14.5 2 9.5 9 9" />
        </Svg>
      );
    case 'leaf':
      return (
        <Svg className={className}>
          <path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14z" />
          <path d="M5 19l7-7" />
        </Svg>
      );
    case 'repeat':
      return (
        <Svg className={className}>
          <path d="M17 2l4 4-4 4" />
          <path d="M3 11V9a3 3 0 013-3h15" />
          <path d="M7 22l-4-4 4-4" />
          <path d="M21 13v2a3 3 0 01-3 3H3" />
        </Svg>
      );
    case 'once':
      return (
        <Svg className={className}>
          <circle cx="12" cy="12" r="9" />
          <path d="M10.5 9.5L12.5 8v8" />
        </Svg>
      );
    default:
      return null;
  }
}

const CloseIcon = () => (
  <Svg>
    <path d="M18 6L6 18M6 6l12 12" />
  </Svg>
);
const CheckIcon = ({ className = 'h-3.5 w-3.5' }: { className?: string }) => (
  <Svg className={className}>
    <path d="M20 6L9 17l-5-5" />
  </Svg>
);
const ChevronIcon = ({ dir = 'right' }: { dir?: 'left' | 'right' }) => (
  <Svg className="h-4 w-4">
    <path d={dir === 'right' ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} />
  </Svg>
);
const PlusIcon = () => (
  <Svg>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);

function Label({ children, hint, isDark }: { children: React.ReactNode; hint?: string; isDark: boolean }) {
  return (
    <div className="mb-2 flex items-baseline justify-between">
      <span className={`text-sm font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
        {children}
      </span>
      {hint && <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-400'}`}>{hint}</span>}
    </div>
  );
}

function SelectBadge({ className }: { className: string }) {
  return (
    <span
      className={`absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full text-white ${className}`}
    >
      <CheckIcon />
    </span>
  );
}

interface ExpenseCreateDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: ExpenseCreatePayload) => Promise<void> | void;
  monthOptions: ExpenseCycleOption[];
  initialCycleOffset?: 0 | 1;
  saving?: boolean;
  currency?: string;
  isDark?: boolean;
  initialValues?: {
    title: string;
    amount: string;
    type: 'Recurring' | 'One-Time';
    priority: 'Essential' | 'Important' | 'Optional';
    dueOn?: string;
  } | null;
}

export function ExpenseCreateDialog({
  open,
  onClose,
  onSubmit,
  monthOptions,
  initialCycleOffset = 0,
  saving = false,
  currency = 'Rs',
  isDark = true,
  initialValues = null,
}: ExpenseCreateDialogProps) {
  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [show, setShow] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'Recurring' | 'One-Time'>('Recurring');
  const [priority, setPriority] = useState<'Essential' | 'Important' | 'Optional'>('Important');
  const [cycleOffset, setCycleOffset] = useState<0 | 1>(initialCycleOffset);
  const [weekIdx, setWeekIdx] = useState<number | null>(null);
  const [selectedIso, setSelectedIso] = useState<string>('');

  const activeCycle = monthOptions[cycleOffset] || monthOptions[0];
  const weekSlots = useMemo(() => buildCycleWeeks(activeCycle), [activeCycle]);

  // Reset form every time the dialog opens
  useEffect(() => {
    if (!open) return;

    if (initialValues) {
      setTitle(initialValues.title || '');
      setAmount(initialValues.amount || '');
      setType(initialValues.type || 'Recurring');
      setPriority(initialValues.priority || 'Important');
      setCycleOffset(initialCycleOffset);
      const dueIso = initialValues.dueOn || '';
      setSelectedIso(dueIso);

      const targetCycle = monthOptions[initialCycleOffset] || monthOptions[0];
      const slots = buildCycleWeeks(targetCycle);
      const matchedWeek = dueIso
        ? slots.findIndex((slot) => slot.days.some((d) => toIso(d) === dueIso))
        : -1;
      setWeekIdx(matchedWeek >= 0 ? matchedWeek : null);
    } else {
      setTitle('');
      setAmount('');
      setType('Recurring');
      setPriority('Important');
      setCycleOffset(initialCycleOffset);
      setWeekIdx(null);
      setSelectedIso('');
    }
  }, [open, initialValues, initialCycleOffset, monthOptions]);

  // Enter animation
  useEffect(() => {
    if (open) {
      const t = requestAnimationFrame(() => setShow(true));
      return () => cancelAnimationFrame(t);
    }
    setShow(false);
  }, [open]);

  // Esc to close + lock body scroll
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || !activeCycle) return null;

  const p = PRIORITIES.find((x) => x.value === priority) || PRIORITIES[1];
  const isEditing = Boolean(initialValues);

  const changeCycle = (nextOffset: 0 | 1) => {
    if (nextOffset === cycleOffset) return;
    setCycleOffset(nextOffset);
    setWeekIdx(null);
    setSelectedIso('');
  };

  const pickWeek = (idx: number) => {
    setWeekIdx(idx);
    const slot = weekSlots[idx];
    if (selectedIso && slot && !slot.days.some((d) => toIso(d) === selectedIso)) {
      setSelectedIso('');
    }
  };

  const amountNum = parseFloat(amount);
  const missing: string[] = [];
  if (!title.trim()) missing.push('a title');
  if (!(amountNum > 0)) missing.push('an amount');
  if (!selectedIso) missing.push('a due day');
  const ready = missing.length === 0 && !saving;

  const selectedDateObj = selectedIso ? new Date(selectedIso + 'T00:00:00') : null;
  const selectedLabel = selectedDateObj
    ? `${selectedDateObj.getDate()} ${SHORT_MONTHS[selectedDateObj.getMonth()]}`
    : '';

  const summary =
    missing.length === 0
      ? `${title.trim()} · ${currency} ${amountNum.toLocaleString('en-US')} · ${
          type === 'Recurring' ? 'Monthly' : 'Once'
        } · Due ${selectedLabel}`
      : `Still needed: ${missing.join(', ')}`;

  const submit = () => {
    if (!ready) return;
    const cycleKey = `${activeCycle.year}-${activeCycle.month}`;
    void onSubmit({
      title: title.trim(),
      amount: amountNum,
      type,
      priority,
      dueOn: selectedIso,
      frequency: type === 'Recurring' ? 'Monthly' : 'Once',
      dueDateEntry: toMonthlyDueDateEntry(cycleKey, selectedIso),
      cycleOffset,
    });
  };

  const activeWeekSlot = weekIdx !== null ? weekSlots[weekIdx] : null;

  return (
    <div
      className={`fixed inset-0 z-[1300] flex items-end justify-center p-2 sm:p-4 transition-opacity duration-200 sm:items-center ${
        show ? 'opacity-100' : 'opacity-0'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-expense-title"
    >
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-slate-900/60 backdrop-blur-sm"
      />

      <div
        className={`relative flex max-h-[94vh] w-full max-w-md flex-col overflow-hidden rounded-3xl shadow-2xl transition-all duration-300 ${
          isDark ? 'bg-[#1a1f2b] text-white' : 'bg-white text-slate-900'
        } ${show ? 'translate-y-0 scale-100' : 'translate-y-6 scale-95'}`}
      >
        {/* ===== header (colour follows priority) ===== */}
        <div
          className={`relative shrink-0 overflow-hidden px-6 pb-5 pt-6 transition-colors duration-300 ${
            isDark ? p.bandDark : p.bandLight
          }`}
        >
          <div
            className={`pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full border-8 ${
              isDark ? 'border-white/10' : 'border-white/70'
            }`}
          />
          <div
            className={`pointer-events-none absolute right-2 top-12 h-14 w-14 rounded-full border-4 ${
              isDark ? 'border-white/10' : 'border-white/60'
            }`}
          />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full shadow-sm transition cursor-pointer ${
              isDark
                ? 'bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white'
                : 'bg-white/80 text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            <CloseIcon />
          </button>

          <div className="flex items-center gap-3">
            <span
              className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                isDark ? p.iconBoxDark : p.iconBoxLight
              }`}
            >
              <PlusIcon />
            </span>
            <div>
              <h2
                id="create-expense-title"
                className={`text-2xl font-extrabold tracking-tight ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              >
                {isEditing ? 'Edit expense' : 'Add an expense'}
              </h2>
              <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {isEditing ? 'Update the details below' : 'Fill in the details below'}
              </p>
            </div>
          </div>
        </div>

        {/* ===== scrollable form ===== */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 no-scrollbar">
          {/* Title */}
          <div>
            <Label isDark={isDark}>Title</Label>
            <input
              autoFocus={!isEditing}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              placeholder="e.g. House rent"
              className={`w-full rounded-2xl border-2 px-4 py-3 text-base font-semibold transition focus:outline-none ${
                isDark
                  ? 'border-white/10 bg-[#252b3b] text-white placeholder-slate-500 focus:border-white/40'
                  : 'border-slate-200 bg-slate-50 text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:bg-white'
              }`}
            />
          </div>

          {/* Amount */}
          <div>
            <Label isDark={isDark}>Amount</Label>
            <div
              className={`flex items-center rounded-2xl border-2 transition ${
                isDark
                  ? 'border-white/10 bg-[#252b3b] focus-within:border-white/40'
                  : 'border-slate-200 bg-slate-50 focus-within:border-slate-900 focus-within:bg-white'
              }`}
            >
              <span className={`pl-4 text-lg font-bold ${isDark ? 'text-slate-400' : 'text-slate-400'}`}>
                {currency}
              </span>
              <input
                value={amount}
                inputMode="decimal"
                onChange={(e) => {
                  let v = e.target.value.replace(/[^\d.]/g, '');
                  const dot = v.indexOf('.');
                  if (dot !== -1) {
                    v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, '').slice(0, 2);
                  }
                  setAmount(v);
                }}
                placeholder="0"
                aria-label="Amount"
                className={`w-full bg-transparent px-3 py-3 text-2xl font-extrabold focus:outline-none ${
                  isDark ? 'text-white placeholder-slate-600' : 'text-slate-900 placeholder-slate-300'
                }`}
              />
            </div>
          </div>

          {/* Type */}
          <div>
            <Label isDark={isDark}>Type</Label>
            <div className="grid grid-cols-2 gap-3">
              {TYPES.map((t) => {
                const on = type === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setType(t.value)}
                    aria-pressed={on}
                    className={`relative flex flex-col items-start gap-2 rounded-2xl border-2 p-3 text-left transition active:scale-95 cursor-pointer ${
                      on
                        ? isDark
                          ? 'border-violet-500 bg-violet-500/15'
                          : 'border-violet-500 bg-violet-50'
                        : isDark
                        ? 'border-white/10 bg-[#252b3b] hover:border-white/25'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    {on && <SelectBadge className="bg-violet-500" />}
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                        on
                          ? isDark
                            ? 'bg-violet-500/25 text-violet-300'
                            : 'bg-violet-100 text-violet-600'
                          : isDark
                          ? 'bg-white/10 text-slate-400'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <GlyphIcon name={t.icon} />
                    </span>
                    <span>
                      <span className={`block text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {t.value}
                      </span>
                      <span className={`block text-xs leading-snug ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        {t.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Priority */}
          <div>
            <Label isDark={isDark}>Priority</Label>
            <div className="grid grid-cols-3 gap-2.5">
              {PRIORITIES.map((o) => {
                const on = priority === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => setPriority(o.value)}
                    aria-pressed={on}
                    className={`relative flex flex-col items-center gap-2 rounded-2xl border-2 px-2 py-3 text-center transition active:scale-95 cursor-pointer ${
                      on
                        ? isDark
                          ? o.cardDark
                          : o.cardLight
                        : isDark
                        ? 'border-white/10 bg-[#252b3b] text-slate-300 hover:border-white/25'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {on && <SelectBadge className={o.badge} />}
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        on
                          ? isDark
                            ? o.iconBoxDark
                            : o.iconBoxLight
                          : isDark
                          ? 'bg-white/10 text-slate-400'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <GlyphIcon name={o.icon} className="h-6 w-6" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold">{o.value}</span>
                      <span className="block text-[11px] leading-snug opacity-70">{o.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Due on (restricted to Current & Next Month cycles, no past dates) */}
          <div>
            <Label hint="Pick a week, then a day" isDark={isDark}>
              Due on
            </Label>

            {/* cycle switcher (Current Month <-> Next Month only) */}
            <div
              className={`mb-3 flex items-center justify-between rounded-2xl p-1 ${
                isDark ? 'bg-[#252b3b]' : 'bg-slate-100'
              }`}
            >
              <button
                type="button"
                disabled={cycleOffset === 0}
                onClick={() => changeCycle(0)}
                aria-label="Current month"
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
                  cycleOffset === 0
                    ? 'opacity-30 cursor-not-allowed'
                    : isDark
                    ? 'text-slate-300 hover:bg-white/10 cursor-pointer'
                    : 'text-slate-600 hover:bg-white cursor-pointer'
                }`}
              >
                <ChevronIcon dir="left" />
              </button>
              <div className="text-center leading-tight">
                <span className={`block text-sm font-semibold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  {activeCycle.label}
                </span>
                <span className={`block text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {activeCycle.rangeLabel}
                </span>
              </div>
              <button
                type="button"
                disabled={cycleOffset === 1 || !monthOptions[1]}
                onClick={() => changeCycle(1)}
                aria-label="Next month"
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
                  cycleOffset === 1 || !monthOptions[1]
                    ? 'opacity-30 cursor-not-allowed'
                    : isDark
                    ? 'text-slate-300 hover:bg-white/10 cursor-pointer'
                    : 'text-slate-600 hover:bg-white cursor-pointer'
                }`}
              >
                <ChevronIcon dir="right" />
              </button>
            </div>

            {/* dynamic week slots based on budgetStartDay */}
            <div
              className={`grid gap-2 ${
                weekSlots.length > 4 ? 'grid-cols-3 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              {weekSlots.map((slot) => {
                const on = weekIdx === slot.index;
                const allPast = slot.days.every((d) => d < todayStart);
                return (
                  <button
                    key={slot.index}
                    type="button"
                    disabled={allPast}
                    onClick={() => pickWeek(slot.index)}
                    aria-pressed={on}
                    className={`flex flex-col items-center rounded-2xl border-2 px-1 py-2.5 transition active:scale-95 ${
                      allPast
                        ? isDark
                          ? 'border-white/5 bg-white/[0.02] text-slate-600 cursor-not-allowed'
                          : 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed'
                        : on
                        ? isDark
                          ? 'border-white bg-white text-slate-950 shadow-md cursor-pointer'
                          : 'border-slate-900 bg-slate-900 text-white shadow-md cursor-pointer'
                        : isDark
                        ? 'border-white/10 bg-[#252b3b] text-slate-200 hover:border-white/25 cursor-pointer'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 cursor-pointer'
                    }`}
                  >
                    <span className="text-xs font-bold">{slot.label}</span>
                    <span
                      className={`text-[10px] ${
                        on
                          ? isDark
                            ? 'text-slate-600'
                            : 'text-slate-300'
                          : isDark
                          ? 'text-slate-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {slot.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* days of the chosen week (past dates disabled) */}
            <div
              className={`mt-3 rounded-2xl border p-3 ${
                isDark ? 'border-white/10 bg-[#252b3b]/60' : 'border-slate-200 bg-slate-50'
              }`}
            >
              {!activeWeekSlot ? (
                <p className={`py-4 text-center text-sm ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                  Choose a week above to see its days
                </p>
              ) : (
                <>
                  <p className={`mb-2 text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {activeWeekSlot.label}: {activeWeekSlot.sub}
                  </p>
                  <div className="grid grid-cols-7 gap-1.5">
                    {activeWeekSlot.days.map((dObj) => {
                      const iso = toIso(dObj);
                      const on = selectedIso === iso;
                      const isPast = dObj < todayStart;
                      const isToday = dObj.getTime() === todayStart.getTime();
                      const dayNum = dObj.getDate();

                      return (
                        <button
                          key={iso}
                          type="button"
                          disabled={isPast}
                          onClick={() => setSelectedIso(iso)}
                          aria-pressed={on}
                          aria-label={`${dayNum} ${SHORT_MONTHS[dObj.getMonth()]}`}
                          className={`relative flex h-14 flex-col items-center justify-center rounded-xl transition active:scale-95 ${
                            isPast
                              ? isDark
                                ? 'border border-white/5 bg-white/[0.02] text-slate-600 cursor-not-allowed'
                                : 'border border-slate-100 bg-slate-100 text-slate-300 cursor-not-allowed'
                              : on
                              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 cursor-pointer'
                              : isDark
                              ? 'border border-white/10 bg-[#1a1f2b] text-slate-200 hover:border-white/30 cursor-pointer'
                              : 'border border-slate-200 bg-white text-slate-800 hover:border-slate-400 cursor-pointer'
                          }`}
                        >
                          {isToday && (
                            <span
                              className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${
                                on ? 'bg-white' : 'bg-emerald-500'
                              }`}
                            />
                          )}
                          <span className="text-base font-bold leading-none">{dayNum}</span>
                          <span
                            className={`mt-1 text-[10px] ${
                              on
                                ? 'text-emerald-100'
                                : isPast
                                ? 'opacity-50'
                                : isDark
                                ? 'text-slate-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {dObj.toLocaleDateString('en-US', { weekday: 'short' })}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ===== sticky footer ===== */}
        <div
          className={`shrink-0 border-t px-6 pb-6 pt-4 ${
            isDark ? 'border-white/10 bg-[#1a1f2b]' : 'border-slate-200 bg-white'
          }`}
        >
          <p
            className={`mb-3 truncate text-center text-sm ${
              missing.length === 0
                ? isDark
                  ? 'font-medium text-slate-200'
                  : 'font-medium text-slate-700'
                : isDark
                ? 'text-slate-500'
                : 'text-slate-400'
            }`}
          >
            {summary}
          </p>
          <button
            type="button"
            onClick={submit}
            disabled={!ready}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-base font-semibold transition ${
              ready
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 hover:bg-emerald-700 active:scale-95 cursor-pointer'
                : isDark
                ? 'cursor-not-allowed bg-white/10 text-slate-500'
                : 'cursor-not-allowed bg-slate-200 text-slate-400'
            }`}
          >
            <CheckIcon className="h-5 w-5" />
            {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Add expense'}
          </button>
        </div>
      </div>
    </div>
  );
}
