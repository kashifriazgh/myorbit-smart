'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Check, ChevronRight, X } from 'lucide-react';
import { ExpenseCategoryIconBadge } from '../ExpenseCategoryIcon';

export type ExpenseAnalyticsCategoryId =
  | 'house_rent'
  | 'groceries'
  | 'utilities'
  | 'education'
  | 'healthcare'
  | 'transport'
  | 'mobile_internet'
  | 'clothing'
  | 'entertainment'
  | 'loans'
  | 'charity'
  | 'family'
  | 'personal'
  | 'other';

export interface ExpenseAnalyticsItem {
  id: string;
  title: string;
  categoryId: ExpenseAnalyticsCategoryId;
  amount: number;
  paidAmount: number;
  paid: boolean;
  dueDate?: string;
  sourceType?: 'planned' | 'expenditure';
  categoryLabel?: string;
}

export interface ExpensePayEnvelopeOption {
  id: string;
  name: string;
  amount: number;
  isSpendable: boolean;
}

export interface ExpensePayWalletOption {
  id: string;
  name: string;
  amount: number;
  envelopes: ExpensePayEnvelopeOption[];
}

interface CategoryDef {
  id: ExpenseAnalyticsCategoryId;
  label: string;
  grad: string;
}

export const DEFAULT_EXPENSE_ANALYTICS_CATEGORIES: CategoryDef[] = [
  { id: 'house_rent', label: 'House rent', grad: 'from-rose-400 to-red-500' },
  { id: 'groceries', label: 'Groceries and food', grad: 'from-emerald-400 to-green-600' },
  { id: 'utilities', label: 'Electricity, gas and water', grad: 'from-yellow-300 to-yellow-500' },
  { id: 'education', label: "Children's education", grad: 'from-sky-400 to-blue-600' },
  { id: 'healthcare', label: 'Healthcare and medicines', grad: 'from-pink-400 to-red-500' },
  { id: 'transport', label: 'Transport and fuel', grad: 'from-indigo-400 to-violet-600' },
  { id: 'mobile_internet', label: 'Mobile and internet', grad: 'from-cyan-300 to-sky-500' },
  { id: 'clothing', label: 'Clothing and shopping', grad: 'from-fuchsia-400 to-purple-600' },
  { id: 'entertainment', label: 'Entertainment', grad: 'from-purple-400 to-violet-700' },
  { id: 'loans', label: 'Loans and installments', grad: 'from-orange-400 to-red-500' },
  { id: 'charity', label: 'Charity', grad: 'from-teal-300 to-teal-600' },
  { id: 'family', label: 'Family', grad: 'from-pink-400 to-rose-500' },
  { id: 'personal', label: 'Personal', grad: 'from-amber-300 to-orange-500' },
  { id: 'other', label: 'Other expenses', grad: 'from-zinc-400 to-zinc-600' },
];

export function mapExpenseCategoryToId(category?: string): ExpenseAnalyticsCategoryId {
  const c = (category || '').toLowerCase().trim();
  if (!c) return 'other';
  if (c.includes('rent') || c.includes('house')) return 'house_rent';
  if (c.includes('grocer') || c.includes('food')) return 'groceries';
  if (c.includes('electric') || c.includes('gas') || c.includes('water') || c.includes('utilit')) return 'utilities';
  if (c.includes('education') || c.includes('school') || c.includes('fee')) return 'education';
  if (c.includes('health') || c.includes('medic') || c.includes('doctor')) return 'healthcare';
  if (c.includes('transport') || c.includes('fuel') || c.includes('petrol')) return 'transport';
  if (c.includes('mobile') || c.includes('internet') || c.includes('wifi')) return 'mobile_internet';
  if (c.includes('cloth') || c.includes('shop')) return 'clothing';
  if (c.includes('entertain') || c.includes('netflix') || c.includes('subscrip')) return 'entertainment';
  if (c.includes('loan') || c.includes('installment') || c.includes('debt')) return 'loans';
  if (c.includes('charity') || c.includes('sadqa') || c.includes('zakat')) return 'charity';
  if (c.includes('family')) return 'family';
  if (c.includes('personal')) return 'personal';
  return 'other';
}

const formatRs = (n: number) => `Rs. ${Math.round(Number(n || 0)).toLocaleString('en-PK')}`;
const formatCardRs = (n: number) => `Rs ${Math.round(Number(n || 0)).toLocaleString('en-PK')}`;

function CheckCircleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5 sm:size-6"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12.5 2.5 2.5 4.5-5" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5 sm:size-6"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function ExpenseStatCard({
  label,
  urdu,
  amountText,
  icon,
  tone,
  isDark,
}: {
  label: string;
  urdu: string;
  amountText: string;
  icon: React.ReactNode;
  tone: string;
  isDark: boolean;
}) {
  return (
    <div
      className={`min-w-0 rounded-xl border p-3 sm:p-4 transition-colors ${
        isDark
          ? 'border-white/10 bg-[#282e3d]'
          : 'border-gray-200 bg-white'
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <span
          className={`text-xs sm:text-sm font-medium ${
            isDark ? 'text-gray-400' : 'text-gray-600'
          }`}
        >
          {label}
        </span>
        <span
          lang="ur"
          dir="rtl"
          className={`text-[9px] leading-none ${
            isDark ? 'text-gray-500' : 'text-gray-400'
          }`}
        >
          {urdu}
        </span>
      </div>

      <div className="mt-2.5 sm:mt-3.5 flex items-center gap-2 sm:gap-3">
        <div
          className={`flex size-9 sm:size-11 shrink-0 items-center justify-center rounded-lg sm:rounded-xl ${tone}`}
        >
          {icon}
        </div>
        <p
          className={`min-w-0 truncate text-[15px] sm:text-xl font-semibold tracking-tight tabular-nums ${
            isDark ? 'text-gray-50' : 'text-gray-900'
          }`}
        >
          {amountText}
        </p>
      </div>
    </div>
  );
}

const FALLBACK_CATEGORY =
  DEFAULT_EXPENSE_ANALYTICS_CATEGORIES[DEFAULT_EXPENSE_ANALYTICS_CATEGORIES.length - 1];

function catOfLabel(id: ExpenseAnalyticsCategoryId): string {
  return DEFAULT_EXPENSE_ANALYTICS_CATEGORIES.find((c) => c.id === id)?.label ?? FALLBACK_CATEGORY.label;
}

function parseLocalDay(iso?: string): Date | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0);
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

interface ExpenseAnalyticsProps {
  expenses: ExpenseAnalyticsItem[];
  income?: number;
  heroCount?: number;
  topCount?: number;
  balancesVisible?: boolean;
  expensesHref?: string;
  loading?: boolean;
  isDark?: boolean;
  wallets?: ExpensePayWalletOption[];
  onMarkPaid?: (
    expense: ExpenseAnalyticsItem,
    walletId: string,
    envelopeId: string | null
  ) => Promise<void> | void;
}

export default function ExpenseAnalytics({
  expenses = [],
  income = 0,
  topCount: _topCount = 5,
  balancesVisible = true,
  expensesHref = '/finance/expenses',
  loading = false,
  isDark = true,
  wallets = [],
  onMarkPaid,
}: ExpenseAnalyticsProps) {
  const displayRs = (n: number) => (balancesVisible ? formatRs(n) : 'Rs. •••••');

  const [payingExpense, setPayingExpense] = useState<ExpenseAnalyticsItem | null>(null);
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [selectedEnvelopeId, setSelectedEnvelopeId] = useState<string>('');
  const [submittingPay, setSubmittingPay] = useState(false);

  const openPayDialog = (e: ExpenseAnalyticsItem) => {
    const remaining = Math.max(0, e.amount - (e.paidAmount || 0));
    const preferred =
      wallets.find((w) => w.amount >= remaining) ||
      wallets.find((w) => w.amount > 0) ||
      wallets[0];
    setSelectedWalletId(preferred?.id || '');
    const prefEnv =
      preferred?.envelopes.find((env) => env.isSpendable && env.amount >= remaining) ||
      preferred?.envelopes.find((env) => env.isSpendable) ||
      preferred?.envelopes[0];
    setSelectedEnvelopeId(prefEnv?.id || '');
    setPayingExpense(e);
  };

  const activePayWallet = wallets.find((w) => w.id === selectedWalletId) || null;
  const activePayEnvelopes = activePayWallet?.envelopes || [];
  const activePayEnvelope =
    activePayEnvelopes.find((env) => env.id === selectedEnvelopeId) || null;
  const payRemaining = payingExpense
    ? Math.max(0, payingExpense.amount - (payingExpense.paidAmount || 0))
    : 0;
  const hasSufficientBalance = activePayWallet
    ? activePayEnvelope
      ? activePayEnvelope.amount >= payRemaining
      : activePayWallet.amount >= payRemaining
    : false;

  const { total, paidTotal, pendingTotal, paidPct, dueSoonItems } = useMemo(() => {
    let tot = 0;
    let paidSum = 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

    const todayList: (ExpenseAnalyticsItem & { dayKind: 'today' | 'tomorrow' })[] = [];
    const tomorrowList: (ExpenseAnalyticsItem & { dayKind: 'today' | 'tomorrow' })[] = [];

    expenses.forEach((e) => {
      const amt = Math.max(0, Number(e.amount) || 0);
      if (amt <= 0) return;
      const paidPortion = e.paid ? amt : Math.min(amt, Math.max(0, Number(e.paidAmount) || 0));

      tot += amt;
      paidSum += paidPortion;

      if (!e.paid && e.dueDate) {
        const dueDay = parseLocalDay(e.dueDate);
        if (dueDay) {
          if (dueDay.getTime() === today.getTime()) {
            todayList.push({ ...e, dayKind: 'today' });
          } else if (dueDay.getTime() === tomorrow.getTime()) {
            tomorrowList.push({ ...e, dayKind: 'tomorrow' });
          }
        }
      }
    });

    todayList.sort((a, b) => b.amount - a.amount);
    tomorrowList.sort((a, b) => b.amount - a.amount);

    const combined =
      todayList.length >= 5
        ? todayList.slice(0, 5)
        : [...todayList, ...tomorrowList].slice(0, 5);

    const pendingSum = Math.max(0, tot - paidSum);
    const pPct = tot > 0 ? Math.round((paidSum / tot) * 100) : 0;

    return {
      total: Math.round(tot),
      paidTotal: Math.round(paidSum),
      pendingTotal: Math.round(pendingSum),
      paidPct: pPct,
      dueSoonItems: combined,
    };
  }, [expenses]);

  return (
    <div
      className={`w-full h-full flex flex-col justify-between rounded-3xl border p-4 sm:p-5 transition-colors ${
        isDark
          ? 'border-white/10 bg-[#1f2430] text-white shadow-xl'
          : 'border-slate-200 bg-white text-slate-900 shadow-sm'
      }`}
    >
      {loading ? (
        <div className="animate-pulse space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-2">
              <div className={`h-3.5 w-44 rounded-full ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />
              <div className={`h-8 w-36 rounded-xl ${isDark ? 'bg-white/15' : 'bg-slate-200'}`} />
            </div>
            <div className={`h-8 w-8 rounded-full ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />
          </div>

          <div className={`h-3 w-full rounded-full ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />

          <div className="grid grid-cols-2 gap-3">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className={`rounded-xl border p-3 sm:p-4 space-y-3 ${
                  isDark ? 'border-white/10 bg-[#282e3d]' : 'border-gray-200 bg-slate-50'
                }`}
              >
                <div className={`h-3 w-16 rounded-full ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />
                <div className="flex items-center gap-2.5">
                  <div className={`size-9 sm:size-11 rounded-lg sm:rounded-xl ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />
                  <div className={`h-5 w-20 rounded-lg ${isDark ? 'bg-white/15' : 'bg-slate-200'}`} />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-1">
            <div className={`h-3 w-32 rounded-full ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className={`flex items-center justify-between rounded-xl px-3 py-3 ${
                  isDark ? 'bg-[#282e3d]' : 'bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`size-2.5 rounded-full ${isDark ? 'bg-white/15' : 'bg-slate-300'}`} />
                  <div className={`h-4 w-28 sm:w-36 rounded-full ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />
                </div>
                <div className={`h-4 w-16 rounded-full ${isDark ? 'bg-white/15' : 'bg-slate-200'}`} />
              </div>
            ))}
          </div>
        </div>
      ) : (
      <div>
        {/* Header & Total */}
        <Link
          href={expensesHref}
          className="group flex items-start justify-between gap-2"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className={`text-xs sm:text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Total expenses this month
              </p>
              <span
                dir="rtl"
                className={`text-xs font-semibold ${
                  isDark ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                اخراجات
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-end gap-2">
              <h2 className="text-3xl font-extrabold tracking-tight tabular-nums">
                {displayRs(total)}
              </h2>
              {income > 0 && total > 0 && (
                <span
                  className={`mb-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    isDark ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {Math.round((total / income) * 100)}% of income
                </span>
              )}
            </div>
          </div>
          <span
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
              isDark
                ? 'bg-white/5 text-slate-400 group-hover:bg-white/10 group-hover:text-amber-400'
                : 'bg-slate-100 text-slate-500 group-hover:bg-amber-50 group-hover:text-amber-600'
            }`}
          >
            <ChevronRight size={17} />
          </span>
        </Link>

        {/* Paid / Pending Bar */}
        <div className="mt-3 flex h-3 w-full gap-1.5">
          {total > 0 ? (
            <>
              {paidTotal > 0 && (
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${paidPct}%` }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="rounded-full bg-green-500"
                />
              )}
              {pendingTotal > 0 && (
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${100 - paidPct}%` }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="rounded-full bg-amber-500"
                />
              )}
            </>
          ) : (
            <div className={`w-full rounded-full ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <ExpenseStatCard
            label="Paid"
            urdu="ادا شدہ"
            amountText={balancesVisible ? formatCardRs(paidTotal) : 'Rs •••••'}
            icon={<CheckCircleIcon />}
            tone={
              isDark
                ? 'bg-emerald-950/80 text-emerald-400'
                : 'bg-emerald-50 text-emerald-700'
            }
            isDark={isDark}
          />
          <ExpenseStatCard
            label="Pending"
            urdu="زیر التوا"
            amountText={balancesVisible ? formatCardRs(pendingTotal) : 'Rs •••••'}
            icon={<ClockIcon />}
            tone={
              isDark
                ? 'bg-amber-950/80 text-amber-400'
                : 'bg-amber-50 text-amber-700'
            }
            isDark={isDark}
          />
        </div>

        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <p className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              Due on today &amp; Tomorrow
            </p>
            {dueSoonItems.length > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-100 text-amber-700'
                }`}
              >
                {dueSoonItems.length} due
              </span>
            )}
          </div>

          {dueSoonItems.length === 0 ? (
            <div
              className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed px-4 py-6 text-center ${
                isDark
                  ? 'border-emerald-500/25 bg-emerald-950/20 text-emerald-300'
                  : 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
              }`}
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full ${
                  isDark ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-600'
                }`}
              >
                <Check size={18} strokeWidth={2.5} />
              </span>
              <p className="text-sm font-semibold">
                You are all clear for today and tomorrow.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {dueSoonItems.map((e) => {
                const remaining = Math.max(0, e.amount - (e.paidAmount || 0));
                const isToday = e.dayKind === 'today';
                return (
                  <li
                    key={e.id}
                    className={`group flex items-center gap-3 rounded-2xl border p-3 transition-all ${
                      isToday
                        ? isDark
                          ? 'border-rose-500/25 bg-gradient-to-r from-rose-950/35 to-[#282e3d] hover:border-rose-500/45'
                          : 'border-rose-200/80 bg-gradient-to-r from-rose-50/80 to-white hover:border-rose-300 shadow-xs'
                        : isDark
                        ? 'border-white/10 bg-[#282e3d] hover:border-sky-500/35'
                        : 'border-slate-200/80 bg-white hover:border-sky-200 shadow-xs'
                    }`}
                  >
                    {/* Mark-paid checkbox */}
                    <button
                      type="button"
                      onClick={() => openPayDialog(e)}
                      title="Mark as paid"
                      aria-label={`Mark ${e.title || catOfLabel(e.categoryId)} as paid`}
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-all active:scale-90 cursor-pointer ${
                        isDark
                          ? 'border-slate-500 bg-transparent text-transparent hover:border-emerald-400 hover:bg-emerald-500/15 hover:text-emerald-300'
                          : 'border-slate-300 bg-white text-transparent hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-600'
                      }`}
                    >
                      <Check size={14} strokeWidth={3} />
                    </button>

                    <ExpenseCategoryIconBadge
                      title={e.title}
                      category={e.categoryLabel || catOfLabel(e.categoryId)}
                      isDark={isDark}
                    />

                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                        {e.title || catOfLabel(e.categoryId)}
                      </p>
                      <span
                        className={`mt-0.5 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isToday
                            ? isDark
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-rose-100 text-rose-700'
                            : isDark
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {isToday ? 'Today' : 'Tomorrow'}
                      </span>
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={`text-sm font-extrabold tabular-nums ${
                          isToday
                            ? isDark
                              ? 'text-rose-300'
                              : 'text-rose-700'
                            : isDark
                            ? 'text-amber-300'
                            : 'text-amber-700'
                        }`}
                      >
                        {balancesVisible
                          ? `Rs. ${Math.round(remaining).toLocaleString('en-PK')}`
                          : 'Rs. •••••'}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <Link
            href={expensesHref}
            className={`block pt-1 text-center text-[11px] font-semibold hover:underline ${
              isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            View all expenses →
          </Link>
        </div>
      </div>
      )}

      {/* ── Mark Paid: Select Wallet & Envelope Dialog ────────────── */}
      {payingExpense && (
        <div
          className="fixed inset-0 z-[1400] flex items-end justify-center bg-black/60 p-4 backdrop-blur-xs sm:items-center"
          onMouseDown={(ev) => ev.target === ev.currentTarget && !submittingPay && setPayingExpense(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Mark expense as paid"
        >
          <div
            className={`w-full max-w-md rounded-3xl border p-5 shadow-2xl ${
              isDark ? 'border-white/10 bg-[#1f2430] text-white' : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold">Mark as Paid</h3>
                <p className={`truncate text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {payingExpense.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submittingPay && setPayingExpense(null)}
                aria-label="Close"
                className={`rounded-full p-1.5 cursor-pointer ${
                  isDark ? 'text-slate-400 hover:bg-white/10' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                <X size={17} />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div
                className={`rounded-2xl p-3 text-center ${
                  isDark ? 'bg-emerald-500/10 text-emerald-300' : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
                  Amount to deduct
                </p>
                <p className="mt-0.5 text-2xl font-extrabold tabular-nums">
                  Rs. {Math.round(payRemaining).toLocaleString('en-PK')}
                </p>
              </div>

              {/* Wallet picker */}
              <div>
                <p className={`mb-1.5 text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Select Wallet
                </p>
                <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                  {wallets.map((w) => {
                    const active = w.id === selectedWalletId;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          setSelectedWalletId(w.id);
                          const nextEnv =
                            w.envelopes.find((env) => env.isSpendable && env.amount >= payRemaining) ||
                            w.envelopes.find((env) => env.isSpendable) ||
                            w.envelopes[0];
                          setSelectedEnvelopeId(nextEnv?.id || '');
                        }}
                        className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                          active
                            ? isDark
                              ? 'border-emerald-400 bg-emerald-500/15 text-white'
                              : 'border-emerald-500 bg-emerald-50 text-emerald-900'
                            : isDark
                            ? 'border-white/10 bg-[#282e3d] text-slate-200 hover:border-white/20'
                            : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300'
                        }`}
                      >
                        <p className="truncate text-xs font-bold">{w.name}</p>
                        <p className={`text-[11px] font-semibold tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          Rs. {Math.round(w.amount).toLocaleString('en-PK')}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Envelope picker */}
              {activePayEnvelopes.length > 0 && (
                <div>
                  <p className={`mb-1.5 text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    Select Envelope
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activePayEnvelopes.map((env) => {
                      const active = env.id === selectedEnvelopeId;
                      return (
                        <button
                          key={env.id}
                          type="button"
                          onClick={() => setSelectedEnvelopeId(env.id)}
                          className={`rounded-xl border px-3 py-2 text-left text-xs transition cursor-pointer ${
                            active
                              ? isDark
                                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                                : 'border-emerald-500 bg-emerald-50 text-emerald-800'
                              : isDark
                              ? 'border-white/10 bg-[#282e3d] text-slate-300 hover:border-white/20'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <span className="font-bold">{env.name}</span>
                          <span className="ml-1.5 opacity-75 tabular-nums">
                            Rs. {Math.round(env.amount).toLocaleString('en-PK')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activePayWallet && !hasSufficientBalance && (
                <p className="text-xs font-semibold text-rose-500">
                  Insufficient balance in selected wallet/envelope.
                </p>
              )}

              <button
                type="button"
                disabled={!activePayWallet || !hasSufficientBalance || submittingPay}
                onClick={async () => {
                  if (!payingExpense || !activePayWallet) return;
                  setSubmittingPay(true);
                  try {
                    await onMarkPaid?.(
                      payingExpense,
                      activePayWallet.id,
                      activePayEnvelope ? activePayEnvelope.id : null
                    );
                    setPayingExpense(null);
                  } finally {
                    setSubmittingPay(false);
                  }
                }}
                className="w-full rounded-2xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-emerald-500 active:scale-95 disabled:opacity-40 cursor-pointer"
              >
                {submittingPay ? 'Saving...' : 'Confirm Paid'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

