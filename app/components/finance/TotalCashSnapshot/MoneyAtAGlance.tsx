'use client';

import React, { useEffect, useState } from 'react';

export type GlanceType = 'spendable' | 'reserved' | 'savings' | 'amanat';

export interface GlanceSourceEntry {
  id: string;
  walletName: string;
  envelopeName?: string;
  amount: number;
}

export interface MoneyAtAGlanceProps {
  spendable?: number;
  reserved?: number;
  savings?: number;
  amanat?: number;
  sources?: Partial<Record<GlanceType, GlanceSourceEntry[]>>;
  currency?: string;
  isDark?: boolean;
  hideAmounts?: boolean;
  onSelect?: (type: GlanceType) => void;
}

const safe = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

/* ---------- small icons ---------- */
const Svg = ({ children, className = 'h-5 w-5' }: { children: React.ReactNode; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {children}
  </svg>
);
const WalletIcon = ({ className }: { className?: string }) => (
  <Svg className={className}>
    <path d="M3 7a2 2 0 012-2h13v4" />
    <path d="M3 7v11a2 2 0 002 2h15V9H5a2 2 0 01-2-2z" />
    <path d="M16 14.5h.01" />
  </Svg>
);

/* ---------- drawn badges ---------- */
function LockBadge() {
  return (
    <svg viewBox="0 0 40 44" className="h-7 w-7" aria-hidden="true">
      <path d="M10 20V14a10 10 0 0120 0v6" fill="none" stroke="#b45309" strokeWidth="5" strokeLinecap="round" />
      <rect x="4" y="19" width="32" height="22" rx="6" fill="#f59e0b" />
      <rect x="4" y="19" width="32" height="9" rx="6" fill="#fbbf24" />
      <circle cx="20" cy="30" r="3.2" fill="#78350f" />
      <rect x="18" y="31" width="4" height="7" rx="2" fill="#78350f" />
    </svg>
  );
}
function CoinJarBadge() {
  return (
    <svg viewBox="0 0 40 44" className="h-7 w-7" aria-hidden="true">
      <path d="M8 11h24v22a7 7 0 01-7 7H15a7 7 0 01-7-7z" fill="#dbeafe" stroke="#60a5fa" strokeWidth="2" strokeLinejoin="round" />
      <rect x="9" y="3" width="22" height="7" rx="3" fill="#1d4ed8" />
      <ellipse cx="20" cy="36" rx="9" ry="3" fill="#d97706" />
      <ellipse cx="20" cy="32.5" rx="9" ry="3" fill="#f59e0b" />
      <ellipse cx="20" cy="29" rx="9" ry="3" fill="#fbbf24" />
      <circle cx="24" cy="21" r="4.2" fill="#fcd34d" stroke="#f59e0b" strokeWidth="1.4" />
      <rect x="11.5" y="14" width="3" height="12" rx="1.5" fill="#ffffff" opacity="0.75" />
    </svg>
  );
}
function ShieldBadge() {
  return (
    <svg viewBox="0 0 40 44" className="h-7 w-7" aria-hidden="true">
      <path d="M20 3l15 6v13c0 9-6.5 15-15 18C11.5 37 5 31 5 22V9z" fill="#8b5cf6" />
      <path d="M20 3l15 6v13c0 9-6.5 15-15 18z" fill="#7c3aed" />
      <path d="M13 22l5 5 9-10" fill="none" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WalletCoinsArt() {
  return (
    <svg viewBox="0 0 140 72" preserveAspectRatio="xMaxYMax meet" className="h-full w-full" aria-hidden="true">
      <circle cx="124" cy="12" r="8" fill="#fbbf24" />
      <circle cx="124" cy="12" r="4.8" fill="none" stroke="#f59e0b" strokeWidth="1.5" />
      <path d="M104 8l4-3M110 4l1 4" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="100" cy="64" rx="20" ry="6.5" fill="#d97706" />
      <rect x="80" y="55" width="40" height="9" fill="#f59e0b" />
      <ellipse cx="100" cy="55" rx="20" ry="6.5" fill="#fbbf24" />
      <ellipse cx="100" cy="46" rx="20" ry="6.5" fill="#d97706" />
      <rect x="80" y="37" width="40" height="9" fill="#f59e0b" />
      <ellipse cx="100" cy="37" rx="20" ry="6.5" fill="#fcd34d" />
      <g transform="translate(2 8)">
        <circle cx="30" cy="11" r="9" fill="#fbbf24" />
        <circle cx="30" cy="11" r="5.5" fill="none" stroke="#f59e0b" strokeWidth="1.6" />
        <rect x="4" y="17" width="50" height="34" rx="7" fill="#15803d" />
        <rect x="2" y="19" width="54" height="33" rx="7" fill="#16a34a" />
        <rect x="7" y="24" width="44" height="23" rx="4" fill="none" stroke="#bbf7d0" strokeWidth="1.4" strokeDasharray="3 3" />
        <rect x="42" y="30" width="20" height="12" rx="6" fill="#15803d" stroke="#166534" strokeWidth="1.4" />
        <circle cx="49" cy="36" r="2.2" fill="#fde047" />
      </g>
    </svg>
  );
}

function AmanatArt() {
  return (
    <svg viewBox="0 0 200 110" preserveAspectRatio="xMidYMax meet" className="h-full w-full" aria-hidden="true">
      <ellipse cx="100" cy="104" rx="92" ry="6" fill="#c4b5fd" opacity="0.5" />
      <rect x="92" y="48" width="92" height="56" rx="9" fill="#ffffff" stroke="#c4b5fd" strokeWidth="2" />
      <path d="M92 54l46 30 46-30" fill="#ede9fe" stroke="#c4b5fd" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="138" cy="84" r="11" fill="#7c3aed" />
      <path d="M132.5 84.5l4 4 7-8" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M52 14l32 12v28c0 20-14 32-32 38C34 86 20 74 20 54V26z" fill="#8b5cf6" />
      <path d="M52 14l32 12v28c0 20-14 32-32 38z" fill="#7c3aed" />
      <path d="M38 52l10 10 18-20" fill="none" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- card data ---------- */
const CARDS: Record<
  GlanceType,
  {
    title: string;
    desc: string;
    tag: string;
    tagBg: string;
    bar: string;
    light: string;
    dark: string;
    amountLight: string;
    amountDark: string;
  }
> = {
  spendable: {
    title: 'Spendable',
    desc: 'Yours to use right now',
    tag: 'Qaabil e Kharch Raqm',
    tagBg: 'bg-emerald-600',
    bar: 'bg-emerald-400',
    light: 'bg-gradient-to-br from-emerald-50 via-sky-50 to-slate-100',
    dark: 'bg-gradient-to-br from-emerald-950/70 via-[#1b2a2f] to-[#1f2430]',
    amountLight: 'text-emerald-700',
    amountDark: 'text-emerald-300',
  },
  reserved: {
    title: 'Reserved',
    desc: 'Set aside for a purpose',
    tag: 'Mukhtas Raqam',
    tagBg: 'bg-orange-600',
    bar: 'bg-amber-400',
    light: 'bg-gradient-to-b from-amber-50 to-orange-100/80',
    dark: 'bg-gradient-to-b from-amber-950/50 to-[#1f2430]',
    amountLight: 'text-orange-700',
    amountDark: 'text-amber-300',
  },
  savings: {
    title: 'Savings',
    desc: 'Kept for the long term',
    tag: 'Bachat',
    tagBg: 'bg-blue-700',
    bar: 'bg-sky-400',
    light: 'bg-gradient-to-b from-sky-100 to-blue-200/80',
    dark: 'bg-gradient-to-b from-blue-950/60 to-[#1f2430]',
    amountLight: 'text-blue-800',
    amountDark: 'text-sky-300',
  },
  amanat: {
    title: 'Amanat',
    desc: 'Held for someone else',
    tag: 'Amanat',
    tagBg: 'bg-violet-700',
    bar: 'bg-violet-400',
    light: 'bg-gradient-to-b from-violet-50 to-fuchsia-100/70',
    dark: 'bg-gradient-to-b from-violet-950/60 to-[#1f2430]',
    amountLight: 'text-violet-800',
    amountDark: 'text-violet-300',
  },
};

const ALL_TYPES: GlanceType[] = ['spendable', 'reserved', 'savings', 'amanat'];

export default function MoneyAtAGlance({
  spendable: spendableProp,
  reserved: reservedProp,
  savings: savingsProp,
  amanat: amanatProp,
  sources,
  currency = 'Rs',
  isDark = false,
  hideAmounts = false,
  onSelect,
}: MoneyAtAGlanceProps) {
  const [activeType, setActiveType] = useState<GlanceType | null>(null);

  useEffect(() => {
    if (!activeType) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveType(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeType]);

  const handleCardClick = (type: GlanceType) => {
    if (sources) {
      setActiveType(type);
    } else {
      onSelect?.(type);
    }
  };
  const values: Record<GlanceType, number> = {
    spendable: safe(spendableProp),
    reserved: safe(reservedProp),
    savings: safe(savingsProp),
    amanat: safe(amanatProp),
  };
  const total = values.spendable + values.reserved + values.savings + values.amanat;
  const share = (v: number) => (total > 0 ? (Math.round((v / total) * 1000) / 10).toFixed(1) : '0.0');
  const money = (n: number) =>
    hideAmounts ? `${currency} ••••` : `${currency} ${Math.round(n).toLocaleString('en-US')}`;
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

  const title = isDark ? 'text-white' : 'text-[#0b1f4d]';
  const desc = isDark ? 'text-slate-300' : 'text-slate-600';
  const muted = isDark ? 'text-slate-400' : 'text-slate-500';

  const badge = (type: GlanceType) => {
    if (type === 'spendable') {
      return (
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-emerald-700 text-white shadow-lg ring-4 sm:h-14 sm:w-14 ${
            isDark ? 'ring-white/10' : 'ring-white/70'
          }`}
        >
          <WalletIcon className="h-6 w-6" />
        </span>
      );
    }
    return (
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full shadow-md ring-4 ${
          isDark ? 'bg-white/10 ring-white/10' : 'bg-white/90 ring-white/60'
        }`}
      >
        {type === 'reserved' ? <LockBadge /> : type === 'savings' ? <CoinJarBadge /> : <ShieldBadge />}
      </span>
    );
  };

  const renderCard = (type: GlanceType, kind: 'banner' | 'stack' | 'tall') => {
    const c = CARDS[type];
    const amountCls = isDark ? c.amountDark : c.amountLight;
    const shell = `relative overflow-hidden rounded-3xl border text-left shadow-sm transition active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-400 cursor-pointer ${
      isDark ? `border-white/10 ${c.dark}` : `border-white/70 shadow-slate-300/50 ${c.light}`
    }`;
    const tag = (
      <span className={`rounded-md px-2 py-1 text-[11px] font-bold leading-none text-white ${c.tagBg}`}>
        {c.tag}
      </span>
    );
    const pct = (
      <span className={`text-[11px] font-bold tabular-nums ${muted}`}>
        {hideAmounts ? '••' : `${share(values[type])}%`}
      </span>
    );
    const label = `${c.title}, ${hideAmounts ? 'amount hidden' : money(values[type])}`;

    if (kind === 'banner') {
      return (
        <button
          key={type}
          type="button"
          onClick={() => handleCardClick(type)}
          aria-label={label}
          className={`${shell} flex min-h-36 w-full items-stretch justify-between gap-3 p-4 sm:min-h-40 sm:p-5`}
        >
          <span className="flex min-w-0 flex-1 flex-col justify-between gap-3">
            <span className="flex items-center gap-3">
              {badge(type)}
              <span className="min-w-0">
                <span className={`block text-xl font-extrabold leading-tight tracking-tight sm:text-3xl ${title}`}>
                  {c.title}
                </span>
                <span className={`block text-xs sm:text-sm ${desc}`}>{c.desc}</span>
              </span>
            </span>
            <span className="flex items-center gap-2">
              {tag}
              {pct}
            </span>
          </span>

          <span className="flex shrink-0 flex-col items-end justify-between text-right">
            <span className={`block break-words text-2xl font-black tabular-nums leading-tight tracking-tight sm:text-4xl ${amountCls}`}>
              {money(values[type])}
            </span>
            <span className="mt-2 block h-14 w-28 sm:h-20 sm:w-40">
              <WalletCoinsArt />
            </span>
          </span>
        </button>
      );
    }

    if (kind === 'stack') {
      return (
        <button
          key={type}
          type="button"
          onClick={() => handleCardClick(type)}
          aria-label={label}
          className={`${shell} flex w-full flex-1 flex-col justify-between gap-2 p-3`}
        >
          <span className="flex items-center gap-2">
            {badge(type)}
            <span className="min-w-0">
              <span className={`block text-lg font-extrabold leading-tight tracking-tight sm:text-2xl ${title}`}>
                {c.title}
              </span>
              <span className={`block text-[11px] leading-snug sm:text-sm ${desc}`}>{c.desc}</span>
            </span>
          </span>
          <span>
            <span className={`block break-words text-xl font-black tabular-nums leading-tight tracking-tight sm:text-3xl ${amountCls}`}>
              {money(values[type])}
            </span>
            <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {tag}
              {pct}
            </span>
          </span>
        </button>
      );
    }

    return (
      <button
        key={type}
        type="button"
        onClick={() => handleCardClick(type)}
        aria-label={label}
        className={`${shell} flex w-full flex-1 flex-col gap-2 p-3`}
      >
        <span className="flex items-center gap-2">
          {badge(type)}
          <span className={`block text-lg font-extrabold leading-tight tracking-tight sm:text-2xl ${title}`}>
            {c.title}
          </span>
        </span>
        <span className={`block text-[11px] leading-snug sm:text-sm ${desc}`}>{c.desc}</span>
        <span className={`block break-words text-lg font-black tabular-nums leading-tight tracking-tight sm:text-3xl ${amountCls}`}>
          {money(values[type])}
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          {tag}
          {pct}
        </span>
        <span className="mt-auto block h-24 w-full sm:h-32">
          <AmanatArt />
        </span>
      </button>
    );
  };

  return (
    <div className="w-full space-y-4">
      {/* banner */}
      <div className="rounded-3xl bg-[#0b2a5e] px-5 py-4 shadow-xl shadow-blue-900/20 sm:px-8 sm:py-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-end gap-2.5 sm:gap-4">
            <span className="text-4xl font-black leading-none tracking-tight text-white sm:text-6xl">MONEY</span>
            <span className="pb-0.5 text-base font-extrabold leading-none tracking-tight text-white sm:text-2xl">
              AT A GLANCE
              <span className="mt-1.5 block h-1 w-3/4 rounded-full bg-gradient-to-r from-red-500 to-transparent" />
            </span>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-white/90 text-white sm:h-14 sm:w-14">
            <WalletIcon className="h-6 w-6 sm:h-8 sm:w-8" />
          </span>
        </div>
      </div>

      {/* meta line */}
      <div className="flex items-center justify-between gap-3 px-1">
        <p className={`text-sm font-bold ${title}`}>
          Total <span className="tabular-nums">{money(total)}</span>
        </p>
        <p className={`border-b-2 pb-0.5 text-sm font-medium ${muted} ${isDark ? 'border-white/20' : 'border-slate-300'}`}>
          Today • {today}
        </p>
      </div>

      {/* Spendable: full width banner */}
      {renderCard('spendable', 'banner')}

      {/* Equal-width 3-column row: Reserved, Amanat, Savings */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {(['reserved', 'amanat', 'savings'] as GlanceType[]).map((type) => {
          const c = CARDS[type];
          const amountCls = isDark ? c.amountDark : c.amountLight;
          return (
            <button
              key={type}
              type="button"
              onClick={() => handleCardClick(type)}
              aria-label={`${c.title}, ${hideAmounts ? 'amount hidden' : money(values[type])}`}
              className={`relative flex flex-col justify-between gap-2 overflow-hidden rounded-3xl border p-3 sm:p-4 text-left shadow-sm transition active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-400 cursor-pointer ${
                isDark ? `border-white/10 ${c.dark}` : `border-white/70 shadow-slate-300/50 ${c.light}`
              }`}
            >
              {/* Line 1: Icon */}
              <span>{badge(type)}</span>

              {/* Line 2: Title */}
              <span className={`block truncate text-sm sm:text-xl font-extrabold leading-tight tracking-tight ${title}`}>
                {c.title}
              </span>

              {/* Line 3: Amount */}
              <span className={`block whitespace-nowrap text-[11px] min-[390px]:text-xs sm:text-base lg:text-lg font-black tabular-nums leading-tight tracking-tight ${amountCls}`}>
                {money(values[type])}
              </span>

              {/* Line 4: Roman Urdu label + percent */}
              <span className="flex flex-wrap items-center gap-1.5">
                <span className={`rounded-md px-1.5 sm:px-2 py-0.5 sm:py-1 text-[9px] sm:text-[11px] font-bold leading-none text-white ${c.tagBg}`}>
                  {c.tag}
                </span>
                <span className={`text-[10px] sm:text-[11px] font-bold tabular-nums ${muted}`}>
                  {hideAmounts ? '••' : `${share(values[type])}%`}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Total amount card below */}
      <div
        className={`relative overflow-hidden rounded-3xl border p-4 sm:p-5 shadow-sm ${
          isDark
            ? 'border-white/10 bg-[#1f2430] text-white'
            : 'border-slate-200/80 bg-gradient-to-r from-[#0b2a5e] to-blue-800 text-white shadow-blue-900/20'
        }`}
      >
        <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full border-8 border-white/10" />
        <div className="relative flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
              Total Across All Wallets
            </p>
            <p className="mt-1 text-2xl sm:text-4xl font-black tracking-tight tabular-nums text-white">
              {money(total)}
            </p>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white">
            <WalletIcon className="h-6 w-6" />
          </span>
        </div>

        {/* Distribution bar */}
        <div className="relative mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-white/15">
          {ALL_TYPES.filter((k) => values[k] > 0).map((k) => (
            <span
              key={k}
              className={`rounded-full ${CARDS[k].bar}`}
              style={{ width: `${(values[k] / Math.max(total, 1)) * 100}%` }}
              title={CARDS[k].title}
            />
          ))}
        </div>
      </div>

      {/* Category Source Breakdown Dialog */}
      {activeType && (() => {
        const card = CARDS[activeType];
        const list = [...(sources?.[activeType] || [])].sort((a, b) => b.amount - a.amount);
        const typeTotal = values[activeType];
        return (
          <div
            className="fixed inset-0 z-[1300] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
            onMouseDown={(e) => e.target === e.currentTarget && setActiveType(null)}
            role="dialog"
            aria-modal="true"
            aria-label={`${card.title} breakdown`}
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
                  <span className={`h-3.5 w-3.5 rounded-full ${card.bar}`} />
                  <div>
                    <h3 className="text-base font-bold leading-tight">{card.title}</h3>
                    <p className={`text-xs ${muted}`}>
                      Sources across your wallets &amp; envelopes
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveType(null)}
                  aria-label="Close breakdown"
                  className={`rounded-full p-1.5 cursor-pointer ${
                    isDark
                      ? 'text-slate-400 hover:bg-white/10 hover:text-white'
                      : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  <Svg className="h-4.5 w-4.5">
                    <path d="M18 6L6 18M6 6l12 12" />
                  </Svg>
                </button>
              </div>

              <div className="mt-4">
                <p className={`text-xs ${muted}`}>Total {card.title}</p>
                <p className="mt-0.5 text-2xl font-extrabold tabular-nums">
                  {money(typeTotal)}
                </p>
              </div>

              <ul className="mt-4 space-y-2">
                {list.length === 0 ? (
                  <li
                    className={`rounded-2xl border p-4 text-center text-xs ${
                      isDark
                        ? 'border-white/10 bg-[#282e3d] text-slate-400'
                        : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    No funds in {card.title.toLowerCase()} yet.
                  </li>
                ) : (
                  list.map((src) => {
                    const pctShare =
                      typeTotal > 0 ? Math.round((src.amount / typeTotal) * 100) : 0;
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
                          <p className="truncate text-sm font-semibold">{src.walletName}</p>
                          <p className={`truncate text-xs ${muted}`}>
                            {src.envelopeName || 'Main balance'} · {pctShare}%
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-bold tabular-nums">
                          {money(src.amount)}
                        </span>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
