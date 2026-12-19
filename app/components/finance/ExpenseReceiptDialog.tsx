'use client';

import React, { useEffect, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { PlannedExpense } from '@/app/lib/interface';

const TYPES = ['One-Time', 'Recurring'] as const;
const PRIORITIES = ['Essential', 'Important', 'Optional'] as const;
const FREQUENCIES = ['Once', 'Daily', 'Weekly', 'Monthly', 'Yearly'] as const;

const PRIORITY_STYLES = {
  essential: {
    band: 'bg-rose-50 dark:bg-rose-950/60',
    bandDark: 'bg-rose-950/60',
    bandLight: 'bg-rose-50',
    chipDark: 'bg-rose-500/20 text-rose-300 ring-rose-500/30',
    chipLight: 'bg-rose-100 text-rose-700 ring-rose-200',
    dot: 'bg-rose-500',
    iconDark: 'text-rose-300 bg-rose-500/20',
    iconLight: 'text-rose-600 bg-rose-100',
  },
  important: {
    band: 'bg-amber-50 dark:bg-amber-950/50',
    bandDark: 'bg-amber-950/50',
    bandLight: 'bg-amber-50',
    chipDark: 'bg-amber-500/20 text-amber-300 ring-amber-500/30',
    chipLight: 'bg-amber-100 text-amber-800 ring-amber-200',
    dot: 'bg-amber-500',
    iconDark: 'text-amber-300 bg-amber-500/20',
    iconLight: 'text-amber-600 bg-amber-100',
  },
  optional: {
    band: 'bg-sky-50 dark:bg-sky-950/50',
    bandDark: 'bg-sky-950/50',
    bandLight: 'bg-sky-50',
    chipDark: 'bg-sky-500/20 text-sky-300 ring-sky-500/30',
    chipLight: 'bg-sky-100 text-sky-700 ring-sky-200',
    dot: 'bg-sky-500',
    iconDark: 'text-sky-300 bg-sky-500/20',
    iconLight: 'text-sky-600 bg-sky-100',
  },
} as const;

const nextIn = <T extends readonly string[]>(list: T, current: string): T[number] => {
  const i = list.findIndex((x) => x.toLowerCase() === (current || '').toLowerCase());
  return list[(i + 1) % list.length];
};

function getDueInfo(isoDate: string, isFutureCycle: boolean, isPaid: boolean) {
  if (!isoDate) return { label: 'Tap to set a date', tone: 'text-slate-500', date: null };

  const due = new Date(isoDate + 'T00:00:00');
  if (Number.isNaN(due.getTime())) {
    return { label: 'Tap to set a date', tone: 'text-slate-500', date: null };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((due.getTime() - today.getTime()) / 86400000);

  let label = '';
  let tone = 'text-emerald-600';

  if (isPaid) {
    label = 'Paid in full';
    tone = 'text-emerald-600';
  } else if (diff < 0 && !isFutureCycle) {
    label = `Overdue by ${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'}`;
    tone = 'text-rose-600';
  } else if (diff === 0) {
    label = 'Due today';
    tone = 'text-rose-600';
  } else if (diff === 1) {
    label = 'Due tomorrow';
    tone = 'text-amber-600';
  } else if (diff <= 7 && diff > 0) {
    label = `Due in ${diff} days`;
    tone = 'text-amber-600';
  } else if (diff > 7) {
    label = `Due in ${diff} days`;
    tone = 'text-emerald-600';
  } else {
    label = 'Scheduled';
    tone = 'text-slate-500';
  }

  return {
    label,
    tone,
    date: {
      day: due.toLocaleDateString('en-GB', { day: '2-digit' }),
      month: due.toLocaleDateString('en-GB', { month: 'short' }),
      year: due.getFullYear(),
      weekday: due.toLocaleDateString('en-GB', { weekday: 'long' }),
    },
  };
}

const fmtNum = (n: number) => Math.round(Number(n || 0)).toLocaleString('en-PK');
const fmtShortD = (s: string | Date) => {
  const d =
    typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
      ? (() => {
          const [y, m, day] = s.split('-').map(Number);
          return new Date(y, m - 1, day);
        })()
      : new Date(s);
  return isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

/* ---------- tiny inline icons ---------- */
const Icon = ({ children, className = 'h-5 w-5' }: { children: React.ReactNode; className?: string }) => (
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

const RepeatIcon = () => (
  <Icon>
    <path d="M17 2l4 4-4 4" />
    <path d="M3 11V9a3 3 0 013-3h15" />
    <path d="M7 22l-4-4 4-4" />
    <path d="M21 13v2a3 3 0 01-3 3H3" />
  </Icon>
);
const OnceIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v8M9.5 10L12 8" />
  </Icon>
);
const FlagIcon = () => (
  <Icon>
    <path d="M5 21V4" />
    <path d="M5 4h11l-2 4 2 4H5" />
  </Icon>
);
const ClockIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icon>
);
const CheckIcon = () => (
  <Icon>
    <path d="M20 6L9 17l-5-5" />
  </Icon>
);
const PencilIcon = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <Icon className={className}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" />
  </Icon>
);
const TrashIcon = () => (
  <Icon className="h-4 w-4">
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6l-1 14H6L5 6" />
    <path d="M10 11v6M14 11v6" />
  </Icon>
);
const CloseIcon = () => (
  <Icon>
    <path d="M18 6L6 18M6 6l12 12" />
  </Icon>
);
const SwapIcon = () => (
  <Icon className="h-3.5 w-3.5">
    <path d="M7 4L3 8l4 4" />
    <path d="M3 8h14" />
    <path d="M17 20l4-4-4-4" />
    <path d="M21 16H7" />
  </Icon>
);

function InfoTile({
  icon,
  label,
  value,
  iconClass,
  isDark,
  onTap,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  iconClass: string;
  isDark: boolean;
  onTap: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`${label}: ${value}. Tap to change`}
      className={`group relative flex flex-col gap-2 rounded-2xl border p-3 text-left shadow-sm transition active:scale-95 focus:outline-none cursor-pointer ${
        isDark
          ? 'border-white/10 bg-[#282e3d] hover:border-white/25'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-md'
      }`}
    >
      <span
        className={`absolute right-2 top-2 transition ${
          isDark ? 'text-slate-500 group-hover:text-slate-300' : 'text-slate-300 group-hover:text-slate-500'
        }`}
      >
        <SwapIcon />
      </span>
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${iconClass}`}>
        {icon}
      </span>
      <div className="min-w-0">
        <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{label}</p>
        <p className={`truncate text-sm font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
          {value}
        </p>
      </div>
    </button>
  );
}

export interface ExpenseReceiptPatch {
  title?: string;
  dueOn?: string;
  type?: 'One-Time' | 'Recurring';
  priority?: 'Essential' | 'Important' | 'Optional';
  frequency?: 'Once' | 'Daily' | 'Weekly' | 'Monthly' | 'Yearly';
}

interface ExpenseReceiptDialogProps {
  open: boolean;
  expense: PlannedExpense | null;
  dueDateIso: string;
  payments: { amount: number; date: string }[];
  isFutureCycle: boolean;
  isDark: boolean;
  onClose: () => void;
  onQuickChange: (patch: ExpenseReceiptPatch) => Promise<void>;
  onMarkPaid: (customAmount?: number) => void;
  onRemoveMilestone: (index: number) => Promise<void>;
  onEdit: () => void;
  onDelete: () => void;
}

function mapPriorityToUi(p?: PlannedExpense['priority']): 'Essential' | 'Important' | 'Optional' {
  if (p === 'important') return 'Important';
  if (p === 'lifestyle' || p === 'wish_list') return 'Optional';
  return 'Essential';
}

function mapTypeToUi(expense: PlannedExpense): 'One-Time' | 'Recurring' {
  if (
    expense.expenseType === 'one_time' ||
    expense.expenseType === 'event_based' ||
    expense.recurrence === 'one_time'
  ) {
    return 'One-Time';
  }
  return 'Recurring';
}

function mapFreqToUi(expense: PlannedExpense): 'Once' | 'Daily' | 'Weekly' | 'Monthly' | 'Yearly' {
  const f = expense.frequency || expense.recurrence;
  if (f === 'one_time') return 'Once';
  if (f === 'daily') return 'Daily';
  if (f === 'weekly') return 'Weekly';
  if (f === 'yearly') return 'Yearly';
  return 'Monthly';
}

export function ExpenseReceiptDialog({
  open,
  expense,
  dueDateIso,
  payments,
  isFutureCycle,
  isDark,
  onClose,
  onQuickChange,
  onMarkPaid,
  onRemoveMilestone,
  onEdit,
  onDelete,
}: ExpenseReceiptDialogProps) {
  const [show, setShow] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleText, setTitleText] = useState('');
  const [selectedMilestone, setSelectedMilestone] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setEditingTitle(false);
      setConfirmDelete(false);
      setSelectedMilestone(null);
      const t = requestAnimationFrame(() => setShow(true));
      return () => cancelAnimationFrame(t);
    }
    setShow(false);
  }, [open, expense?.id]);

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

  if (!open || !expense) return null;

  const uiPriority = mapPriorityToUi(expense.priority);
  const uiType = mapTypeToUi(expense);
  const uiFreq = mapFreqToUi(expense);
  const pKey = uiPriority.toLowerCase() as keyof typeof PRIORITY_STYLES;
  const p = PRIORITY_STYLES[pKey] || PRIORITY_STYLES.optional;

  const totalAmt = Number(expense.expectedAmount) || 0;
  const paidSum = payments.reduce((s, item) => s + (Number(item.amount) || 0), 0);
  const remainingAmt = Math.max(0, totalAmt - paidSum);
  const done = remainingAmt <= 0 && totalAmt > 0;
  const pct = totalAmt > 0 ? Math.min(100, Math.round((paidSum / totalAmt) * 100)) : 0;

  const due = getDueInfo(dueDateIso, isFutureCycle, done);
  const isRecurring = uiType === 'Recurring';

  const commitTitle = () => {
    const t = titleText.trim();
    if (t && t !== expense.title) {
      void onQuickChange({ title: t });
    }
    setEditingTitle(false);
  };

  return (
    <div
      className={`fixed inset-0 z-[1300] flex items-end justify-center p-3 sm:p-4 transition-opacity duration-200 sm:items-center ${
        show ? 'opacity-100' : 'opacity-0'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-dialog-title"
    >
      {/* backdrop */}
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-slate-900/60 backdrop-blur-sm"
      />

      {/* panel */}
      <div
        className={`relative w-full max-w-md max-h-[92vh] overflow-y-auto no-scrollbar rounded-3xl transition-all duration-300 ${
          show ? 'translate-y-0 scale-100' : 'translate-y-6 scale-95'
        }`}
      >
        {/* ===== top part of the "receipt" ===== */}
        <div
          className={`relative overflow-hidden rounded-t-3xl ${
            isDark ? p.bandDark : p.bandLight
          } px-6 pb-7 pt-6 transition-colors duration-300`}
        >
          {/* decorative rings */}
          <div
            className={`pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full border-8 ${
              isDark ? 'border-white/10' : 'border-white/70'
            }`}
          />
          <div
            className={`pointer-events-none absolute -right-2 top-10 h-16 w-16 rounded-full border-4 ${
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

          {/* priority chip (tap to cycle) */}
          <button
            type="button"
            onClick={() =>
              void onQuickChange({
                priority: nextIn(PRIORITIES, uiPriority) as ExpenseReceiptPatch['priority'],
              })
            }
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset transition active:scale-95 cursor-pointer ${
              isDark ? p.chipDark : p.chipLight
            }`}
            aria-label={`Priority: ${uiPriority}. Tap to change`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${p.dot}`} />
            {uiPriority}
          </button>

          {/* title (tap to edit) */}
          <div className="mt-4 pr-10">
            {editingTitle ? (
              <input
                autoFocus
                value={titleText}
                onChange={(e) => setTitleText(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitTitle();
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    setEditingTitle(false);
                  }
                }}
                maxLength={60}
                aria-label="Expense title"
                className={`w-full rounded-xl border-2 px-3 py-1.5 text-2xl font-extrabold tracking-tight focus:outline-none ${
                  isDark
                    ? 'border-white/25 bg-black/30 text-white focus:border-white'
                    : 'border-slate-900/20 bg-white/80 text-slate-900 focus:border-slate-900'
                }`}
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTitleText(expense.title);
                  setEditingTitle(true);
                }}
                className="group flex items-start gap-2 rounded-xl text-left cursor-pointer focus:outline-none"
                aria-label="Edit title"
              >
                <h2
                  id="expense-dialog-title"
                  className={`text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {expense.title}
                </h2>
                <span
                  className={`mt-2 transition ${
                    isDark ? 'text-slate-400 group-hover:text-white' : 'text-slate-400 group-hover:text-slate-700'
                  }`}
                >
                  <PencilIcon />
                </span>
              </button>
            )}

            <p className={`mt-1 text-sm font-semibold tabular-nums ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {done
                ? `Rs ${fmtNum(totalAmt)} paid in full`
                : paidSum > 0
                ? `Rs ${fmtNum(remainingAmt)} left of Rs ${fmtNum(totalAmt)}`
                : `Rs ${fmtNum(totalAmt)}`}
            </p>
          </div>

          {/* due date stamp (tap to pick a date) */}
          <div className="mt-5 flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0">
              <div
                className={`flex h-full w-full flex-col items-center justify-center rounded-2xl shadow-md ring-1 transition active:scale-95 ${
                  isDark ? 'bg-[#1f2430] ring-white/15' : 'bg-white ring-slate-200'
                }`}
              >
                {due.date ? (
                  <>
                    <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {due.date.month}
                    </span>
                    <span className={`text-3xl font-extrabold leading-none ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {due.date.day}
                    </span>
                    <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                      {due.date.year}
                    </span>
                  </>
                ) : (
                  <span className={`px-2 text-center text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Set date
                  </span>
                )}
              </div>
              <input
                type="date"
                value={dueDateIso || ''}
                onChange={(e) => e.target.value && void onQuickChange({ dueOn: e.target.value })}
                onClick={(e) => e.currentTarget.showPicker?.()}
                aria-label="Change due date"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
            <div>
              <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Due on</p>
              <p className={`text-base font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {due.date ? due.date.weekday : '—'}
              </p>
              <p className={`text-sm font-semibold ${due.tone}`}>{due.label}</p>
            </div>
          </div>
        </div>

        {/* ===== perforated tear line ===== */}
        <div className="relative h-0">
          <div className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-slate-900/60 backdrop-blur-sm" />
          <div className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-slate-900/60 backdrop-blur-sm" />
          <div
            className={`absolute inset-x-6 -top-px border-t-2 border-dashed ${
              isDark ? 'border-white/15' : 'border-slate-300'
            }`}
          />
        </div>

        {/* ===== bottom part of the "receipt" ===== */}
        <div
          className={`rounded-b-3xl px-6 pb-6 pt-6 shadow-2xl ${
            isDark ? 'bg-[#1a1f2b]' : 'bg-slate-50'
          }`}
        >
          {/* Partial payment milestones (shown when payments exist or partially paid) */}
          {(payments.length > 0 || !done) && (
            <div className="mb-4">
              {paidSum > 0 && (
                <div className={`mb-2.5 h-1.5 overflow-hidden rounded-full ${isDark ? 'bg-white/10' : 'bg-gray-200'}`}>
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}

              {payments.length > 0 && (
                <div className="flex overflow-x-auto py-1">
                  {payments.map((pm, idx) => (
                    <div key={idx} className="relative w-20 flex-none text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedMilestone(selectedMilestone === idx ? null : idx)}
                        className={`relative z-10 mx-auto flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white cursor-pointer ${
                          selectedMilestone === idx ? 'ring-2 ring-emerald-400 ring-offset-2' : ''
                        }`}
                      >
                        <Check size={13} strokeWidth={2.75} />
                      </button>
                      <p className={`mt-1 text-xs font-semibold tabular-nums ${isDark ? 'text-white' : 'text-gray-900'}`}>
                        {fmtNum(pm.amount)}
                      </p>
                      <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                        {fmtShortD(pm.date)}
                      </p>
                    </div>
                  ))}
                  {!done && (
                    <div className="relative w-20 flex-none text-center">
                      <button
                        type="button"
                        onClick={() => onMarkPaid(Math.max(1, Math.round(totalAmt / 4)))}
                        aria-label="Add partial payment"
                        className={`relative z-10 mx-auto flex h-6 w-6 items-center justify-center rounded-full border-2 border-dashed cursor-pointer ${
                          isDark
                            ? 'border-slate-500 text-slate-300 hover:border-emerald-400'
                            : 'border-gray-400 text-gray-600 hover:border-emerald-500'
                        }`}
                      >
                        <Plus size={13} strokeWidth={2.75} />
                      </button>
                      <p className={`mt-1 text-xs font-medium tabular-nums ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                        {fmtNum(remainingAmt)}
                      </p>
                      <p className="text-[10px] text-slate-400">due</p>
                    </div>
                  )}
                </div>
              )}

              {selectedMilestone !== null && payments[selectedMilestone] && (
                <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                  <span className={isDark ? 'text-slate-400' : 'text-gray-500'}>
                    {fmtNum(payments[selectedMilestone].amount)} on {fmtShortD(payments[selectedMilestone].date)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void onRemoveMilestone(selectedMilestone);
                      setSelectedMilestone(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 size={12} /> Remove
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <InfoTile
              label="Type"
              value={uiType}
              icon={isRecurring ? <RepeatIcon /> : <OnceIcon />}
              iconClass={isDark ? 'bg-violet-500/20 text-violet-300' : 'bg-violet-100 text-violet-600'}
              isDark={isDark}
              onTap={() =>
                void onQuickChange({
                  type: nextIn(TYPES, uiType) as ExpenseReceiptPatch['type'],
                })
              }
            />
            <InfoTile
              label="Priority"
              value={uiPriority}
              icon={<FlagIcon />}
              iconClass={isDark ? p.iconDark : p.iconLight}
              isDark={isDark}
              onTap={() =>
                void onQuickChange({
                  priority: nextIn(PRIORITIES, uiPriority) as ExpenseReceiptPatch['priority'],
                })
              }
            />
            <InfoTile
              label="Frequency"
              value={uiFreq}
              icon={<ClockIcon />}
              iconClass={isDark ? 'bg-teal-500/20 text-teal-300' : 'bg-teal-100 text-teal-600'}
              isDark={isDark}
              onTap={() =>
                void onQuickChange({
                  frequency: nextIn(FREQUENCIES, uiFreq) as ExpenseReceiptPatch['frequency'],
                })
              }
            />
          </div>
          <p className={`mt-3 text-center text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
            Tap the title, date or any tile to change it
          </p>

          {/* actions */}
          <div className="mt-5 space-y-3">
            {!done && (
              <button
                type="button"
                onClick={() => onMarkPaid()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-base font-semibold text-white shadow-lg shadow-emerald-600/30 transition hover:bg-emerald-700 active:scale-95 cursor-pointer"
              >
                <CheckIcon />
                Mark Paid
              </button>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onEdit}
                className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition active:scale-95 cursor-pointer ${
                  isDark
                    ? 'border-white/15 bg-[#282e3d] text-slate-200 hover:bg-white/10'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-100'
                }`}
              >
                <PencilIcon />
                Edit
              </button>

              {confirmDelete ? (
                <button
                  type="button"
                  onClick={onDelete}
                  onBlur={() => setConfirmDelete(false)}
                  autoFocus
                  className="flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-700 active:scale-95 cursor-pointer"
                >
                  <TrashIcon />
                  Tap again to delete
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition active:scale-95 cursor-pointer ${
                    isDark
                      ? 'border-rose-500/30 bg-rose-500/15 text-rose-400 hover:bg-rose-500/25'
                      : 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'
                  }`}
                >
                  <TrashIcon />
                  Delete
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
