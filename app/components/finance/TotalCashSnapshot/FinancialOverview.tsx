'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Landmark,
  Wallet,
  X,
} from 'lucide-react';

export interface BreakdownSourceEntry {
  id: string;
  walletName: string;
  envelopeName?: string;
  amount: number;
}

export interface FinancialOverviewItem {
  key: 'spendable' | 'reserved' | 'savings' | 'amanat' | string;
  label: string;
  amount: number;
  bar: string;
  dot: string;
  text: string;
  tint: string;
  ring: string;
  lightText?: string;
  lightTint?: string;
  lightRing?: string;
  sources?: BreakdownSourceEntry[];
}

export interface FinancialOverviewData {
  total: number;
  items: FinancialOverviewItem[];
}

export interface OverviewWalletPreview {
  id: string;
  name: string;
  amount: number;
  icon?: 'wallet' | 'bank';
}

export const EMPTY_FINANCIAL_OVERVIEW_DATA: FinancialOverviewData = {
  total: 0,
  items: [
    {
      key: 'spendable',
      label: 'Spendable',
      amount: 0,
      bar: 'bg-emerald-400',
      dot: 'bg-emerald-400',
      text: 'text-emerald-400',
      tint: 'bg-emerald-500/10',
      ring: 'ring-emerald-500/40',
    },
    {
      key: 'reserved',
      label: 'Reserved',
      amount: 0,
      bar: 'bg-amber-400',
      dot: 'bg-amber-400',
      text: 'text-amber-400',
      tint: 'bg-amber-500/10',
      ring: 'ring-amber-500/40',
    },
    {
      key: 'savings',
      label: 'Savings',
      amount: 0,
      bar: 'bg-sky-400',
      dot: 'bg-sky-400',
      text: 'text-sky-400',
      tint: 'bg-sky-500/10',
      ring: 'ring-sky-500/40',
    },
    {
      key: 'amanat',
      label: 'Amanat',
      amount: 0,
      bar: 'bg-violet-400',
      dot: 'bg-violet-400',
      text: 'text-violet-400',
      tint: 'bg-violet-500/10',
      ring: 'ring-violet-500/40',
    },
  ],
};

interface FinancialOverviewProps {
  data?: FinancialOverviewData;
  wallets?: OverviewWalletPreview[];
  loanDueThisMonth?: number;
  daysLeft?: number;
  illustrative?: boolean;
  balancesVisible?: boolean;
  onToggleBalancesVisible?: () => void;
  onSelectWallet?: (walletId: string) => void;
  isDark?: boolean;
}

const fmt = (n: number) => Math.round(Number(n || 0)).toLocaleString('en-US');
const formatRs = (n: number) => `Rs ${fmt(n)}`;

const OTHER_META: Record<
  string,
  { label: string; hint: string; dot: string; bar: string }
> = {
  reserved: {
    label: 'Reserved',
    hint: 'Mukhtas Raqam',
    dot: 'bg-amber-400',
    bar: 'bg-amber-400',
  },
  savings: {
    label: 'Savings',
    hint: 'Bachat',
    dot: 'bg-sky-400',
    bar: 'bg-sky-400',
  },
  amanat: {
    label: 'Amanat',
    hint: 'Amanat',
    dot: 'bg-violet-400',
    bar: 'bg-violet-400',
  },
};

const WALLET_TILES_LIGHT = [
  'bg-teal-100 text-teal-600',
  'bg-indigo-100 text-indigo-600',
];
const WALLET_TILES_DARK = [
  'bg-teal-500/20 text-teal-300',
  'bg-indigo-500/20 text-indigo-300',
];

export default function FinancialOverview({
  data = EMPTY_FINANCIAL_OVERVIEW_DATA,
  wallets = [],
  loanDueThisMonth = 0,
  daysLeft = 1,
  illustrative = false,
  balancesVisible = true,
  onToggleBalancesVisible,
  onSelectWallet,
  isDark = true,
}: FinancialOverviewProps) {
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<string | null>(
    null,
  );

  const { total, items } = data;
  const spendable = items.find((i) => i.key === 'spendable');
  const spendableAmount = spendable?.amount ?? 0;

  const displayRs = (n: number) => (balancesVisible ? formatRs(n) : 'Rs ••••');
  const pct = (v: number) => (total > 0 ? Math.max(0, (v / total) * 100) : 0);

  const safeDaysLeft = Math.max(1, Math.round(daysLeft || 1));
  const perDay = Math.max(0, Math.floor(spendableAmount / safeDaysLeft));

  const others = (['reserved', 'savings', 'amanat'] as const).map((key) => {
    const found = items.find((i) => i.key === key);
    const meta = OTHER_META[key];
    return {
      key,
      label: meta.label,
      hint: meta.hint,
      dot: meta.dot,
      bar: meta.bar,
      value: found?.amount ?? 0,
    };
  });

  // Show max 2 wallets that hold at least 1 PKR
  const visibleWallets = wallets
    .filter((w) => Number(w.amount) >= 1)
    .slice(0, 2);

  const selectedItem = items.find((i) => i.key === selectedCategoryKey) ?? null;

  useEffect(() => {
    if (!selectedCategoryKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedCategoryKey(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedCategoryKey]);

  return (
    <div className="w-full space-y-4">
      {/* ── Spendable Spotlight (Top) ───────────────────────────────── */}
      <section
        onClick={() => setSelectedCategoryKey('spendable')}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelectedCategoryKey('spendable');
          }
        }}
        className={`relative overflow-hidden rounded-3xl border-2 p-5 transition-all cursor-pointer active:scale-[0.99] ${
          isDark
            ? 'border-emerald-500/30 bg-emerald-950/40 text-emerald-50 shadow-xl shadow-emerald-950/40 hover:border-emerald-500/50'
            : 'border-emerald-200 bg-emerald-50 text-emerald-900 shadow-xl shadow-emerald-600/15 hover:border-emerald-300'
        }`}
      >
        <div
          className={`pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full border-8 ${
            isDark ? 'border-emerald-400/10' : 'border-white/80'
          }`}
        />
        <div className="relative flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400 text-white shadow-sm">
              <Wallet size={19} strokeWidth={2} />
            </span>
            <p
              className={`text-sm font-semibold ${isDark ? 'text-emerald-200' : 'text-emerald-800'}`}
            >
              Spendable
            </p>
          </div>
          <div className="flex items-center gap-2">
            {illustrative && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                  isDark
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                Sample
              </span>
            )}
            <p
              className={`text-xs font-semibold ${
                isDark ? 'text-emerald-300/75' : 'text-emerald-800/70'
              }`}
            >
              Qaabil e Kharch Raqm
            </p>
          </div>
        </div>

        <p
          className={`relative mt-3 text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums ${
            isDark ? 'text-emerald-300' : 'text-emerald-700'
          }`}
        >
          {displayRs(spendableAmount)}
        </p>

        {loanDueThisMonth > 0 && (
          <p
            className={`relative mt-1 text-sm ${
              isDark ? 'text-emerald-200/80' : 'text-emerald-800/75'
            }`}
          >
            <span
              className={`font-bold tabular-nums ${isDark ? 'text-white' : 'text-emerald-950'}`}
            >
              {balancesVisible ? fmt(loanDueThisMonth) : '••••'} PKR
            </span>{' '}
            is loan due in this month
          </p>
        )}

        <div
          className={`relative mt-4 inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs sm:text-sm font-semibold shadow-sm ${
            isDark
              ? 'bg-white/10 text-emerald-200'
              : 'bg-white text-emerald-800'
          }`}
        >
          <Clock size={15} className="shrink-0" />
          <span>
            About {displayRs(perDay)} a day for {safeDaysLeft}{' '}
            {safeDaysLeft === 1 ? 'day' : 'days'} left
          </span>
        </div>
      </section>

      {/* ── Total in Wallet + Breakdown ─────────────────────────────── */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-900 p-5 text-white shadow-xl">
        <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full border-8 border-white/10" />
        <div className="pointer-events-none absolute right-8 top-16 h-12 w-12 rounded-full border-4 border-white/10" />

        <div className="relative flex items-center justify-between">
          <p className="text-sm text-slate-400">Total in wallet</p>
          {onToggleBalancesVisible && (
            <button
              type="button"
              onClick={onToggleBalancesVisible}
              aria-label={balancesVisible ? 'Hide amounts' : 'Show amounts'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-slate-200 transition hover:bg-white/20 active:scale-95 cursor-pointer"
            >
              {balancesVisible ? <Eye size={18} /> : <EyeOff size={18} />}
            </button>
          )}
        </div>

        <p className="relative mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums">
          {displayRs(total)}
        </p>

        <div className="relative mt-1.5">
          <Link
            href="/finance/audit"
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-sky-400 transition-colors hover:text-sky-300"
          >
            Audit money
            <ChevronRight size={13} />
          </Link>
        </div>

        {/* Segmented allocation bar */}
        <div className="relative mt-4 flex h-3 gap-1 overflow-hidden rounded-full bg-white/10">
          {pct(spendableAmount) > 0 && (
            <div
              className="rounded-full bg-emerald-400 transition-all duration-300"
              style={{ width: `${pct(spendableAmount)}%` }}
              title="Spendable"
            />
          )}
          {others.map((o) =>
            pct(o.value) > 0 ? (
              <div
                key={o.key}
                className={`rounded-full transition-all duration-300 ${o.bar}`}
                style={{ width: `${pct(o.value)}%` }}
                title={o.label}
              />
            ) : null,
          )}
        </div>

        {/* Clickable breakdown tiles */}
        <div className="relative mt-4 grid grid-cols-3 gap-2">
          {others.map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => setSelectedCategoryKey(o.key)}
              className="rounded-2xl bg-white/10 p-3 text-left transition hover:bg-white/15 active:scale-[0.98] cursor-pointer"
            >
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-100">
                <span className={`h-2 w-2 shrink-0 rounded-full ${o.dot}`} />
                <span className="truncate">{o.label}</span>
              </div>
              <p className="mt-1.5 truncate text-xs sm:text-sm font-bold tabular-nums text-white">
                {displayRs(o.value)}
              </p>
              <p className="mt-0.5 truncate text-[10px] sm:text-xs leading-snug text-slate-400">
                {o.hint}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* ── Wallets (Max 2 with >= 1 PKR) ──────────────────────────── */}
      <section
        className={`my-5 sm:my-6 rounded-3xl border px-3.5 py-4 sm:px-4 sm:py-5 ${
          isDark
            ? 'border-sky-400/20 bg-sky-950/20 shadow-lg shadow-sky-950/10'
            : 'border-sky-200/80 bg-sky-50/70 shadow-sm'
        }`}
      >
        <div className="mb-2.5 flex items-center justify-between px-1">
          <h2
            className={`text-base sm:text-lg font-extrabold tracking-tight ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            Wallets
          </h2>
          <Link
            href="/finance/wallets"
            className={`flex items-center gap-0.5 rounded-lg px-2 py-1 text-xs sm:text-sm font-semibold transition ${
              isDark
                ? 'text-slate-400 hover:text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            See all
            <ChevronRight size={15} />
          </Link>
        </div>

        {visibleWallets.length === 0 ? (
          <div
            className={`rounded-3xl border-2 border-dashed p-6 text-center text-sm ${
              isDark
                ? 'border-slate-700 text-slate-400'
                : 'border-slate-300 text-slate-500'
            }`}
          >
            No wallets with balance yet.
          </div>
        ) : (
          <div
            className={`grid gap-3 ${visibleWallets.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}
          >
            {visibleWallets.map((w, i) => (
              <button
                key={w.id}
                type="button"
                onClick={() => onSelectWallet?.(w.id)}
                className={`rounded-3xl border p-4 text-left transition active:scale-95 cursor-pointer ${
                  isDark
                    ? 'border-white/10 bg-[#1f2430] text-white shadow-lg hover:border-white/20'
                    : 'border-slate-200 bg-white text-slate-900 shadow-sm hover:shadow-md'
                }`}
              >
                <span className="flex items-center justify-between">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      isDark
                        ? WALLET_TILES_DARK[i % 2]
                        : WALLET_TILES_LIGHT[i % 2]
                    }`}
                  >
                    {w.icon === 'bank' ? (
                      <Landmark size={18} />
                    ) : (
                      <Wallet size={18} />
                    )}
                  </span>
                  <ChevronRight
                    size={16}
                    className={isDark ? 'text-slate-500' : 'text-slate-300'}
                  />
                </span>
                <p
                  className={`mt-3 truncate text-xs sm:text-sm ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  {w.name}
                </p>
                <p
                  className={`text-lg sm:text-xl font-extrabold tabular-nums ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {displayRs(w.amount)}
                </p>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* ── Category Source Breakdown Dialog ────────────────────────── */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-[1300] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          onMouseDown={(e) =>
            e.target === e.currentTarget && setSelectedCategoryKey(null)
          }
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedItem.label} breakdown`}
        >
          <div
            className={`w-full sm:max-w-md max-h-[85vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border p-5 shadow-2xl ${
              isDark
                ? 'border-white/10 bg-[#1f2430] text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div
              className={`flex items-center justify-between gap-2 pb-3 border-b ${
                isDark ? 'border-white/10' : 'border-slate-100'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-3.5 w-3.5 rounded-full ${selectedItem.dot}`}
                />
                <div>
                  <h3 className="text-base font-bold leading-tight">
                    {selectedItem.label}
                  </h3>
                  <p
                    className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                  >
                    Sources across your wallets &amp; envelopes
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCategoryKey(null)}
                aria-label="Close breakdown"
                className={`rounded-full p-1.5 cursor-pointer ${
                  isDark
                    ? 'text-slate-400 hover:bg-white/10 hover:text-white'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                <X size={17} />
              </button>
            </div>

            <div className="mt-4">
              <p
                className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
              >
                Total {selectedItem.label}
              </p>
              <p className="mt-0.5 text-2xl font-extrabold tabular-nums">
                {displayRs(selectedItem.amount)}
              </p>
            </div>

            <ul className="mt-4 space-y-2">
              {!selectedItem.sources || selectedItem.sources.length === 0 ? (
                <li
                  className={`rounded-2xl border p-4 text-center text-xs ${
                    isDark
                      ? 'border-white/10 bg-[#282e3d] text-slate-400'
                      : 'border-slate-200 bg-slate-50 text-slate-500'
                  }`}
                >
                  No funds in {selectedItem.label.toLowerCase()} yet.
                </li>
              ) : (
                [...selectedItem.sources]
                  .sort((a, b) => b.amount - a.amount)
                  .map((src) => {
                    const share =
                      selectedItem.amount > 0
                        ? Math.round((src.amount / selectedItem.amount) * 100)
                        : 0;
                    return (
                      <li
                        key={src.id}
                        className={`flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 border ${
                          isDark
                            ? 'border-white/10 bg-[#282e3d]'
                            : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {src.walletName}
                          </p>
                          <p
                            className={`truncate text-xs ${
                              isDark ? 'text-slate-400' : 'text-slate-500'
                            }`}
                          >
                            {src.envelopeName || 'Main balance'} · {share}%
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-bold tabular-nums">
                          {displayRs(src.amount)}
                        </span>
                      </li>
                    );
                  })
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
