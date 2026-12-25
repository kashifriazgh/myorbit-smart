'use client';

import React from 'react';

export type MoneyTypeKey = 'spendable' | 'reserved' | 'savings' | 'amanat';

export interface MoneyOverviewProps {
  spendable?: number;
  reserved?: number;
  savings?: number;
  amanat?: number;
  currency?: string;
  isDark?: boolean;
  hideAmounts?: boolean;
  onViewDetails?: () => void;
  onSeeAll?: () => void;
  onInsightClick?: () => void;
  onTypeClick?: (type: MoneyTypeKey) => void;
}

const safe = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

const TYPE_LIST: MoneyTypeKey[] = ['spendable', 'reserved', 'savings', 'amanat'];
const typeOf = (v: unknown): MoneyTypeKey =>
  TYPE_LIST.includes(v as MoneyTypeKey) ? (v as MoneyTypeKey) : 'spendable';

export function totalsFromWallets(
  wallets: {
    amount?: number;
    type?: MoneyTypeKey | string;
    envelopes?: { amount?: number; type?: MoneyTypeKey | string }[];
  }[] = [],
) {
  const t = { spendable: 0, reserved: 0, savings: 0, amanat: 0 };
  (wallets || []).forEach((w) => {
    const envelopes = w.envelopes || [];
    const inEnvelopes = envelopes.reduce((s, e) => s + safe(e.amount), 0);
    t[typeOf(w.type)] += safe(w.amount) - inEnvelopes;
    envelopes.forEach((e) => {
      t[typeOf(e.type)] += safe(e.amount);
    });
  });
  return t;
}

const Svg = ({
  children,
  className = 'h-5 w-5',
  fill = 'none',
}: {
  children: React.ReactNode;
  className?: string;
  fill?: string;
}) => (
  <svg
    viewBox="0 0 24 24"
    fill={fill}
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

const WalletIcon = ({ className }: { className?: string }) => (
  <Svg className={className}>
    <path d="M3 7a2 2 0 012-2h13v4" />
    <path d="M3 7v11a2 2 0 002 2h15V9H5a2 2 0 01-2-2z" />
    <path d="M16 14.5h.01" />
  </Svg>
);
const EyeIcon = ({ className }: { className?: string }) => (
  <Svg className={className}>
    <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
);
const ChevronRight = ({ className }: { className?: string }) => (
  <Svg className={className}>
    <path d="M9 6l6 6-6 6" />
  </Svg>
);
const GridIcon = ({ className }: { className?: string }) => (
  <Svg className={className}>
    <rect x="3" y="3" width="7" height="7" rx="2" />
    <rect x="14" y="3" width="7" height="7" rx="2" />
    <rect x="3" y="14" width="7" height="7" rx="2" />
    <rect x="14" y="14" width="7" height="7" rx="2" />
  </Svg>
);
const BulbIcon = ({ className }: { className?: string }) => (
  <Svg className={className}>
    <path d="M9 18h6M10 21h4" />
    <path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0012 3z" />
    <path d="M12 8v3" />
  </Svg>
);
const BarsIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <rect x="3" y="12" width="5" height="9" rx="1.6" />
    <rect x="10" y="7" width="5" height="14" rx="1.6" />
    <rect x="17" y="3" width="5" height="18" rx="1.6" />
  </svg>
);

function WalletArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 56" className={className} aria-hidden="true">
      <circle cx="30" cy="11" r="9" fill="#fbbf24" />
      <circle cx="30" cy="11" r="5.5" fill="none" stroke="#f59e0b" strokeWidth="1.6" />
      <path d="M50 8l4-3M54 15l5-1M53 3l1 4" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
      <rect x="4" y="17" width="50" height="34" rx="7" fill="#15803d" />
      <rect x="2" y="19" width="54" height="33" rx="7" fill="#16a34a" />
      <rect x="7" y="24" width="44" height="23" rx="4" fill="none" stroke="#bbf7d0" strokeWidth="1.4" strokeDasharray="3 3" />
      <rect x="42" y="30" width="20" height="12" rx="6" fill="#15803d" stroke="#166534" strokeWidth="1.4" />
      <circle cx="49" cy="36" r="2.2" fill="#fde047" />
    </svg>
  );
}

function Ring({
  percent,
  isDark,
  children,
}: {
  percent: number;
  isDark: boolean;
  children: React.ReactNode;
}) {
  const r = 66;
  const c = 2 * Math.PI * r;
  const shown = Math.min(100, Math.max(0, percent));
  return (
    <div className="relative h-32 w-32 shrink-0 sm:h-40 sm:w-40">
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          strokeWidth="14"
          className={isDark ? 'stroke-white/10' : 'stroke-slate-200/80'}
        />
        <circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          strokeWidth="14"
          strokeLinecap="round"
          className="stroke-emerald-600"
          strokeDasharray={c}
          strokeDashoffset={c - (c * shown) / 100}
          opacity={shown > 0 ? 1 : 0}
          style={{ transition: 'stroke-dashoffset 0.8s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
}

export default function MoneyOverview({
  spendable: spendableProp,
  reserved: reservedProp,
  savings: savingsProp,
  amanat: amanatProp,
  currency = 'Rs',
  isDark = false,
  hideAmounts = false,
  onViewDetails,
  onSeeAll,
  onInsightClick,
  onTypeClick,
}: MoneyOverviewProps) {
  const spendable = safe(spendableProp);
  const reserved = safe(reservedProp);
  const savings = safe(savingsProp);
  const amanat = safe(amanatProp);
  const total = spendable + reserved + savings + amanat;
  const share = (v: number) => (total > 0 ? Math.round((v / total) * 1000) / 10 : 0);
  const shareText = (v: number) => `${share(v).toFixed(1)}%`;
  const money = (n: number) =>
    hideAmounts ? `${currency} ••••` : `${currency} ${Math.round(safe(n)).toLocaleString('en-US')}`;

  const t = isDark
    ? {
        card: 'border-white/10 bg-gradient-to-br from-[#1f2430] via-[#1b2a2a] to-emerald-950/70',
        blob: 'bg-emerald-400/10',
        title: 'text-white',
        muted: 'text-slate-400',
        spendLabel: 'text-emerald-400',
        spendAmount: 'text-emerald-300',
        totalLabel: 'text-slate-300',
        totalAmount: 'text-white',
        pill: 'bg-white/10 text-slate-200 hover:bg-white/15',
        line: 'bg-white/10',
        strip: 'bg-emerald-500/10 text-slate-200 hover:bg-emerald-500/15',
        panel: 'border-white/10 bg-[#1f2430] text-white',
        seeAll: 'bg-white/10 text-slate-200 hover:bg-white/15',
        divide: 'divide-white/10',
      }
    : {
        card: 'border-white/70 bg-gradient-to-br from-white via-emerald-50/70 to-emerald-100/80',
        blob: 'bg-emerald-200/50',
        title: 'text-slate-900',
        muted: 'text-slate-500',
        spendLabel: 'text-emerald-700',
        spendAmount: 'text-emerald-800',
        totalLabel: 'text-slate-600',
        totalAmount: 'text-slate-900',
        pill: 'bg-white text-slate-700 hover:bg-slate-50',
        line: 'bg-slate-200',
        strip: 'bg-emerald-100/70 text-slate-700 hover:bg-emerald-100',
        panel: 'border-slate-100 bg-white text-slate-900',
        seeAll: 'bg-blue-50 text-slate-700 hover:bg-blue-100',
        divide: 'divide-slate-200',
      };

  const columns: {
    key: MoneyTypeKey;
    label: string;
    value: number;
    dot: string;
    pill: string;
  }[] = [
    {
      key: 'reserved',
      label: 'Reserved',
      value: reserved,
      dot: 'bg-amber-500',
      pill: isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-100 text-amber-700',
    },
    {
      key: 'savings',
      label: 'Savings',
      value: savings,
      dot: 'bg-blue-500',
      pill: isDark ? 'bg-blue-500/15 text-blue-300' : 'bg-blue-100 text-blue-700',
    },
    {
      key: 'amanat',
      label: 'Amanat',
      value: amanat,
      dot: 'bg-violet-500',
      pill: isDark ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-100 text-violet-700',
    },
  ];

  return (
    <div className="w-full space-y-4">
      {/* ---------- overview card ---------- */}
      <section
        className={`relative overflow-hidden rounded-3xl border p-4 shadow-xl shadow-emerald-200/40 sm:p-6 ${t.card} ${
          isDark ? 'shadow-black/20' : ''
        }`}
      >
        <div className={`pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full blur-2xl ${t.blob}`} />
        <div className={`pointer-events-none absolute -bottom-16 -right-10 h-44 w-44 rounded-full blur-2xl ${t.blob}`} />

        {/* header */}
        <div className="relative flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-lg shadow-emerald-600/30 sm:h-12 sm:w-12">
              <WalletIcon className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <h2 className={`text-base font-extrabold leading-tight tracking-tight sm:text-lg ${t.title}`}>
                Your Money Overview
              </h2>
              <p className={`text-xs sm:text-sm ${t.muted}`}>Total in all wallets</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onViewDetails}
            className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold shadow-md transition active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 sm:text-sm ${t.pill}`}
          >
            <EyeIcon className="h-4 w-4" />
            View Details
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* amounts and ring */}
        <div className="relative mt-5 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className={`flex items-center gap-2 text-base font-bold ${t.spendLabel}`}>
              <WalletIcon className="h-5 w-5" />
              Spendable
            </p>
            <p
              className={`mt-1 break-words text-2xl font-extrabold tabular-nums tracking-tight sm:text-4xl ${t.spendAmount}`}
            >
              {money(spendable)}
            </p>

            <div className={`my-3 h-px w-full max-w-xs ${t.line}`} />

            <p className={`flex items-center gap-2 text-sm font-semibold ${t.totalLabel}`}>
              <GridIcon className="h-5 w-5" />
              Total Across Wallets
            </p>
            <p
              className={`mt-1 break-words text-2xl font-extrabold tabular-nums tracking-tight sm:text-4xl ${t.totalAmount}`}
            >
              {money(total)}
            </p>
          </div>

          <Ring percent={share(spendable)} isDark={isDark}>
            <WalletArt className="h-9 w-10 sm:h-12 sm:w-14" />
            <span className="mt-1 text-xl font-extrabold leading-none tracking-tight text-emerald-600 sm:text-2xl">
              {hideAmounts ? '••' : shareText(spendable)}
            </span>
            <span className={`mt-1 text-[11px] leading-tight ${t.muted}`}>Ready to Spend</span>
          </Ring>
        </div>

        {/* insight */}
        <button
          type="button"
          onClick={onInsightClick ?? onViewDetails}
          className={`relative mt-5 flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition active:scale-[0.99] focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 ${t.strip}`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
            <BulbIcon className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1 text-sm">
            {spendable > 0 ? (
              <>
                About <span className="font-bold">{money(spendable)}</span> is available for your use right now.
              </>
            ) : (
              'Nothing is spendable right now. Move some money into a spendable envelope.'
            )}
          </span>
          <ChevronRight className={`h-5 w-5 shrink-0 ${t.muted}`} />
        </button>
      </section>

      {/* ---------- wallet breakdown ---------- */}
      <section className={`rounded-3xl border p-4 shadow-sm sm:p-5 ${t.panel}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BarsIcon className="h-6 w-6 text-emerald-600" />
            <h3 className="text-base font-extrabold tracking-tight sm:text-lg">Wallet Breakdown</h3>
          </div>
          <button
            type="button"
            onClick={onSeeAll}
            className={`flex cursor-pointer items-center gap-1 rounded-full px-3.5 py-2 text-xs font-semibold transition active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 sm:text-sm ${t.seeAll}`}
          >
            See all
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className={`mt-5 grid grid-cols-3 divide-x ${t.divide}`}>
          {columns.map((c, i) => (
            <button
              key={c.key}
              type="button"
              onClick={() => onTypeClick?.(c.key)}
              className={`min-w-0 text-left transition active:scale-[0.98] ${
                onTypeClick ? 'cursor-pointer' : 'cursor-default'
              } ${i === 0 ? 'pr-3' : i === 2 ? 'pl-3' : 'px-3'}`}
            >
              <p className={`flex items-center gap-1.5 text-xs font-medium sm:text-sm ${t.muted}`}>
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${c.dot}`} />
                {c.label}
              </p>
              <p className="mt-2 break-words text-sm font-extrabold tabular-nums tracking-tight sm:text-xl">
                {money(c.value)}
              </p>
              <span
                className={`mt-2 inline-flex min-w-16 justify-center rounded-full px-3 py-1.5 text-xs font-bold tabular-nums sm:px-4 sm:text-sm ${c.pill}`}
              >
                {hideAmounts ? '••' : shareText(c.value)}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
