'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

export type WalletHomeType = 'spendable' | 'reserved' | 'savings' | 'amanat';
export type WalletHomeKind = 'bank' | 'cash' | 'mobile' | 'virtual';

export interface WalletHomeEnvelope {
  id: string;
  name: string;
  amount: number;
  type: WalletHomeType;
  owner: string;
}

export interface WalletHomeItem {
  id: string;
  name: string;
  kind: WalletHomeKind;
  amount: number;
  type: WalletHomeType;
  owner: string;
  envelopes: WalletHomeEnvelope[];
}

export interface WalletHomeLoan {
  id: string;
  counterparty: string;
  amount: number;
  paidAmount: number;
  remaining: number;
  note?: string;
  fromWalletKey: string;
  fromEnvelopeId?: string | null;
  fromEnvelopeName?: string | null;
}

export type WalletHomeAction =
  | { type: 'add'; walletId: string; envelopeId: string | null; amount: number; note: string }
  | {
      type: 'deduct';
      walletId: string;
      envelopeId: string | null;
      amount: number;
      label: string;
      isLoan?: boolean;
      counterparty?: string;
      note?: string;
    }
  | {
      type: 'move';
      from: { walletId: string; envelopeId: string | null };
      to: { walletId: string; envelopeId: string | null };
      amount: number;
    }
  | {
      type: 'typeOwner';
      walletId: string;
      envelopeId: string | null;
      scope: 'pocket' | 'wallet';
      amountType: WalletHomeType;
      owner: string;
      name?: string;
    }
  | {
      type: 'deleteEnvelope';
      walletId: string;
      envelopeId: string;
      name: string;
    }
  | {
      type: 'newEnvelope';
      walletId: string;
      envelopeId: string;
      name: string;
      amountType: WalletHomeType;
      owner: string;
      fill: number;
    }
  | {
      type: 'newWallet';
      walletId: string;
      name: string;
      kind: WalletHomeKind;
      amount: number;
      amountType: WalletHomeType;
      owner: string;
    };

interface Pocket {
  key: string;
  walletId: string;
  walletName: string;
  kind: WalletHomeKind;
  envId: string | null;
  loose: boolean;
  name: string;
  amount: number;
  type: WalletHomeType;
  owner: string;
}

interface ActivityEntry {
  id: string;
  at: string;
  walletIds: string[];
  tone: 'in' | 'out' | 'move' | 'edit';
  text: string;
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

function Glyph({ name, className }: { name: string; className?: string }) {
  switch (name) {
    case 'wallet':
      return <Svg className={className}><path d="M3 7a2 2 0 012-2h13v4" /><path d="M3 7v11a2 2 0 002 2h15V9H5a2 2 0 01-2-2z" /><path d="M16 14.5h.01" /></Svg>;
    case 'bank':
      return <Svg className={className}><path d="M3 10l9-6 9 6" /><path d="M5 10v8M9 10v8M15 10v8M19 10v8" /><path d="M3 20h18" /></Svg>;
    case 'cash':
      return <Svg className={className}><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="3" /><path d="M6 12h.01M18 12h.01" /></Svg>;
    case 'phone':
      return <Svg className={className}><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></Svg>;
    case 'sparkle':
      return <Svg className={className}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 17v4M17 19h4" /></Svg>;
    case 'lock':
      return <Svg className={className}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></Svg>;
    case 'shield':
      return <Svg className={className}><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M9 12l2 2 4-4" /></Svg>;
    case 'plus':
      return <Svg className={className}><path d="M12 5v14M5 12h14" /></Svg>;
    case 'minus':
      return <Svg className={className}><path d="M5 12h14" /></Svg>;
    case 'swap':
      return <Svg className={className}><path d="M7 7h13M16 3l4 4-4 4" /><path d="M17 17H4M8 13l-4 4 4 4" /></Svg>;
    case 'user':
      return <Svg className={className}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0116 0" /></Svg>;
    case 'close':
      return <Svg className={className}><path d="M18 6L6 18M6 6l12 12" /></Svg>;
    case 'check':
      return <Svg className={className}><path d="M20 6L9 17l-5-5" /></Svg>;
    case 'chevron-down':
      return <Svg className={className}><path d="M6 9l6 6 6-6" /></Svg>;
    case 'arrow-down':
      return <Svg className={className}><path d="M12 5v14M5 12l7 7 7-7" /></Svg>;
    case 'undo':
      return <Svg className={className}><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 010 12h-3" /></Svg>;
    case 'coins':
      return <Svg className={className}><circle cx="9" cy="9" r="6" /><path d="M15.5 9.5A6 6 0 1120.5 15" /></Svg>;
    case 'info':
      return <Svg className={className}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></Svg>;
    default:
      return null;
  }
}

/* ---------- metadata ---------- */
const TYPES: Record<
  WalletHomeType,
  {
    label: string;
    hint: string;
    icon: string;
    dot: string;
    bar: string;
    seal: string;
    flap: string;
    soft: string;
    card: string;
  }
> = {
  spendable: {
    label: 'Spendable',
    hint: 'Yours, spend freely',
    icon: 'wallet',
    dot: 'bg-emerald-500',
    bar: 'bg-emerald-400',
    seal: 'bg-emerald-500',
    flap: 'fill-emerald-50 stroke-emerald-200',
    soft: 'bg-emerald-50 text-emerald-800',
    card: 'border-emerald-500 bg-emerald-50 text-emerald-800',
  },
  reserved: {
    label: 'Reserved',
    hint: 'Yours, set aside for a purpose',
    icon: 'lock',
    dot: 'bg-amber-500',
    bar: 'bg-amber-400',
    seal: 'bg-amber-500',
    flap: 'fill-amber-50 stroke-amber-200',
    soft: 'bg-amber-50 text-amber-800',
    card: 'border-amber-500 bg-amber-50 text-amber-800',
  },
  savings: {
    label: 'Savings',
    hint: 'Yours, kept for the long term',
    icon: 'bank',
    dot: 'bg-sky-500',
    bar: 'bg-sky-400',
    seal: 'bg-sky-500',
    flap: 'fill-sky-50 stroke-sky-200',
    soft: 'bg-sky-50 text-sky-800',
    card: 'border-sky-500 bg-sky-50 text-sky-800',
  },
  amanat: {
    label: 'Amanat',
    hint: 'Not yours, held for someone',
    icon: 'shield',
    dot: 'bg-violet-500',
    bar: 'bg-violet-400',
    seal: 'bg-violet-500',
    flap: 'fill-violet-50 stroke-violet-200',
    soft: 'bg-violet-50 text-violet-800',
    card: 'border-violet-500 bg-violet-50 text-violet-800',
  },
};
const TYPE_KEYS: WalletHomeType[] = ['spendable', 'reserved', 'savings', 'amanat'];

const KINDS: Record<
  WalletHomeKind,
  { label: string; icon: string; grad: string; presets: string[] }
> = {
  bank: {
    label: 'Bank',
    icon: 'bank',
    grad: 'from-slate-600 via-slate-800 to-slate-950',
    presets: ['HBL', 'Meezan', 'UBL', 'Allied'],
  },
  cash: {
    label: 'Cash in hand',
    icon: 'cash',
    grad: 'from-emerald-500 via-emerald-600 to-teal-700',
    presets: ['Cash in hand', 'Home safe'],
  },
  mobile: {
    label: 'Mobile wallet',
    icon: 'phone',
    grad: 'from-orange-400 via-rose-500 to-fuchsia-600',
    presets: ['Easypaisa', 'JazzCash', 'SadaPay', 'NayaPay'],
  },
  virtual: {
    label: 'Virtual',
    icon: 'sparkle',
    grad: 'from-violet-500 via-fuchsia-500 to-sky-500',
    presets: [],
  },
};
const KIND_KEYS: WalletHomeKind[] = ['bank', 'cash', 'mobile', 'virtual'];

const DEDUCT_LABELS = ['Loan', 'Expense', 'Bill', 'Gift', 'Other'];

const TONES = {
  emerald: {
    band: 'bg-emerald-50',
    tile: 'bg-emerald-100 text-emerald-600',
    btn: 'bg-emerald-600 shadow-emerald-600/30 hover:bg-emerald-700 focus-visible:ring-emerald-300',
  },
  rose: {
    band: 'bg-rose-50',
    tile: 'bg-rose-100 text-rose-600',
    btn: 'bg-rose-600 shadow-rose-600/30 hover:bg-rose-700 focus-visible:ring-rose-300',
  },
  sky: {
    band: 'bg-sky-50',
    tile: 'bg-sky-100 text-sky-600',
    btn: 'bg-sky-600 shadow-sky-600/30 hover:bg-sky-700 focus-visible:ring-sky-300',
  },
  violet: {
    band: 'bg-violet-50',
    tile: 'bg-violet-100 text-violet-600',
    btn: 'bg-violet-600 shadow-violet-600/30 hover:bg-violet-700 focus-visible:ring-violet-300',
  },
  amber: {
    band: 'bg-amber-50',
    tile: 'bg-amber-100 text-amber-600',
    btn: 'bg-amber-500 shadow-amber-500/30 hover:bg-amber-600 focus-visible:ring-amber-300',
  },
  teal: {
    band: 'bg-teal-50',
    tile: 'bg-teal-100 text-teal-600',
    btn: 'bg-teal-600 shadow-teal-600/30 hover:bg-teal-700 focus-visible:ring-teal-300',
  },
};

/* ---------- helpers ---------- */
const fmt = (n: number) => Math.round(Number(n || 0)).toLocaleString('en-US');
const sum = (list: number[]) => list.reduce((s, x) => s + x, 0);
const cleanAmount = (v: string) => {
  let s = v.replace(/[^\d.]/g, '');
  const dot = s.indexOf('.');
  if (dot !== -1) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '').slice(0, 2);
  return s;
};

const looseOf = (w: WalletHomeItem) => w.amount - sum(w.envelopes.map((e) => e.amount));

const pocketsOf = (w: WalletHomeItem): Pocket[] => [
  {
    key: `${w.id}:loose`,
    walletId: w.id,
    walletName: w.name,
    kind: w.kind,
    envId: null,
    loose: true,
    name: 'Loose money',
    amount: Math.max(0, looseOf(w)),
    type: w.type,
    owner: w.owner,
  },
  ...w.envelopes.map((e) => ({
    key: `${w.id}:${e.id}`,
    walletId: w.id,
    walletName: w.name,
    kind: w.kind,
    envId: e.id,
    loose: false,
    name: e.name,
    amount: e.amount,
    type: e.type,
    owner: e.owner,
  })),
];
const allPockets = (ws: WalletHomeItem[]) => ws.flatMap(pocketsOf);
const getPocket = (ws: WalletHomeItem[], key: string | null) =>
  key ? allPockets(ws).find((p) => p.key === key) || null : null;
const pocketLabel = (p: Pocket) => (p.loose ? `${p.walletName} (loose)` : `${p.name} in ${p.walletName}`);

const adjust = (ws: WalletHomeItem[], walletId: string, envId: string | null, delta: number) =>
  ws.map((w) =>
    w.id !== walletId
      ? w
      : {
          ...w,
          amount: w.amount + delta,
          envelopes: w.envelopes.map((e) =>
            e.id === envId ? { ...e, amount: e.amount + delta } : e
          ),
        }
  );

const typeTotals = (w: WalletHomeItem) => {
  const t: Record<WalletHomeType, number> = { spendable: 0, reserved: 0, savings: 0, amanat: 0 };
  pocketsOf(w).forEach((p) => {
    t[p.type] += p.amount;
  });
  return t;
};

const guardNote = (p: Pocket | null) => {
  if (!p) return null;
  if (p.type === 'amanat') return `This money belongs to ${p.owner}.`;
  if (p.type === 'savings') return 'This money is kept for long term savings.';
  if (p.type === 'reserved') return 'This money is reserved for a purpose.';
  return null;
};

/* ---------- shared UI ---------- */
function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-sm font-semibold text-slate-800">{label}</span>
        {hint && <span className="text-xs text-slate-400">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

const textInput =
  'w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-base font-semibold text-slate-900 placeholder-slate-400 transition focus:border-slate-900 focus:bg-white focus:outline-none';

function AmountField({
  value,
  onChange,
  chips = [],
  currency,
}: {
  value: string;
  onChange: (v: string) => void;
  chips?: { label: string; value: number }[];
  currency: string;
}) {
  return (
    <div>
      <div className="flex items-center rounded-2xl border-2 border-slate-200 bg-slate-50 transition focus-within:border-slate-900 focus-within:bg-white">
        <span className="pl-4 text-lg font-bold text-slate-400">{currency}</span>
        <input
          value={value}
          inputMode="decimal"
          onChange={(e) => onChange(cleanAmount(e.target.value))}
          placeholder="0"
          aria-label="Amount"
          className="w-full bg-transparent px-3 py-3 text-3xl font-extrabold text-slate-900 placeholder-slate-300 focus:outline-none"
        />
      </div>
      {chips.length > 0 && (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {chips.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => onChange(String(c.value))}
              className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 active:scale-95"
            >
              {c.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Note({ children, tone = 'amber' }: { children: React.ReactNode; tone?: 'amber' | 'violet' | 'slate' }) {
  const cls =
    tone === 'amber'
      ? 'bg-amber-50 text-amber-800'
      : tone === 'violet'
      ? 'bg-violet-50 text-violet-800'
      : 'bg-slate-100 text-slate-700';
  return (
    <div className={`flex gap-2.5 rounded-2xl p-3 text-sm ${cls}`}>
      <Glyph name="info" className="mt-0.5 h-5 w-5 shrink-0" />
      <p>{children}</p>
    </div>
  );
}

function Seal({ type, size = 'h-8 w-8', icon = 'h-4 w-4' }: { type: WalletHomeType; size?: string; icon?: string }) {
  const t = TYPES[type];
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full text-white ring-2 ring-white ${size} ${t.seal}`}>
      <Glyph name={t.icon} className={icon} />
    </span>
  );
}

function PocketField({
  label,
  wallets,
  value,
  onChange,
  exclude,
  currency,
}: {
  label: string;
  wallets: WalletHomeItem[];
  value: string | null;
  onChange: (key: string) => void;
  exclude?: string | null;
  currency: string;
}) {
  const [open, setOpen] = useState(!value);
  const pockets = allPockets(wallets);
  const cur = pockets.find((p) => p.key === value);

  return (
    <Field label={label}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-2xl border-2 border-slate-200 bg-slate-50 p-3 text-left transition hover:border-slate-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300"
      >
        {cur ? (
          <>
            <Seal type={cur.type} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs text-slate-500">{cur.walletName}</span>
              <span className="block truncate text-sm font-bold text-slate-900">{cur.name}</span>
            </span>
            <span className="shrink-0 text-sm font-extrabold text-slate-900">
              {currency} {fmt(cur.amount)}
            </span>
          </>
        ) : (
          <span className="flex-1 text-sm font-semibold text-slate-400">Choose where</span>
        )}
        <span className={`text-slate-400 transition ${open ? 'rotate-180' : ''}`}>
          <Glyph name="chevron-down" />
        </span>
      </button>

      {open && (
        <div className="mt-2 max-h-64 space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2">
          {wallets.map((w) => {
            const list = pocketsOf(w).filter((p) => p.key !== exclude);
            if (list.length === 0) return null;
            return (
              <div key={w.id}>
                <p className="flex items-center gap-1.5 px-2 pb-1 text-xs font-bold text-slate-500">
                  <Glyph name={KINDS[w.kind].icon} className="h-3.5 w-3.5" />
                  {w.name}
                </p>
                {list.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => {
                      onChange(p.key);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-slate-50 ${
                      p.key === value ? 'bg-slate-100' : ''
                    }`}
                  >
                    <Seal type={p.type} size="h-7 w-7" icon="h-3.5 w-3.5" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900">{p.name}</span>
                      {p.type === 'amanat' && (
                        <span className="block truncate text-xs text-violet-600">{p.owner}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-sm font-bold text-slate-700">
                      {currency} {fmt(p.amount)}
                    </span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </Field>
  );
}

function TypePicker({
  type,
  onType,
  owner,
  onOwner,
  owners,
}: {
  type: WalletHomeType;
  onType: (t: WalletHomeType) => void;
  owner: string;
  onOwner: (o: string) => void;
  owners: string[];
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        {TYPE_KEYS.map((k) => {
          const t = TYPES[k];
          const on = type === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => onType(k)}
              aria-pressed={on}
              className={`flex items-start gap-2.5 rounded-2xl border-2 p-3 text-left transition active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 ${
                on ? t.card : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <Seal type={k} size="h-8 w-8" icon="h-4 w-4" />
              <span>
                <span className="block text-sm font-bold">{t.label}</span>
                <span className="block text-xs leading-snug opacity-70">{t.hint}</span>
              </span>
            </button>
          );
        })}
      </div>
      {type === 'amanat' && (
        <div>
          <input
            value={owner}
            onChange={(e) => onOwner(e.target.value)}
            maxLength={40}
            placeholder="Whose money is this?"
            aria-label="Owner name"
            className={textInput}
          />
          {owners.length > 0 && (
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {owners.map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => onOwner(o)}
                  className={`flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                    owner === o
                      ? 'border-violet-500 bg-violet-50 text-violet-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Glyph name="user" className="h-3.5 w-3.5" />
                  {o}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- bottom sheet shell ---------- */
function SheetShell({
  tone,
  icon,
  title,
  subtitle,
  onClose,
  ready,
  summary,
  cta,
  onSubmit,
  children,
}: {
  tone: keyof typeof TONES;
  icon: string;
  title: string;
  subtitle: string;
  onClose: () => void;
  ready: boolean;
  summary: string;
  cta: string;
  onSubmit: () => void;
  children: React.ReactNode;
}) {
  const [show, setShow] = useState(false);
  const t = TONES[tone];

  useEffect(() => {
    const raf = requestAnimationFrame(() => setShow(true));
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', esc);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      className={`fixed inset-0 z-[1300] flex items-end justify-center p-4 transition-opacity duration-200 sm:items-center ${
        show ? 'opacity-100' : 'opacity-0'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-slate-900/50 backdrop-blur-sm"
      />
      <div
        className={`relative flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl transition-all duration-300 ${
          show ? 'translate-y-0 scale-100' : 'translate-y-6 scale-95'
        }`}
      >
        <div className={`relative shrink-0 overflow-hidden px-6 pb-5 pt-6 ${t.band}`}>
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full border-8 border-white/70" />
          <div className="pointer-events-none absolute right-2 top-12 h-14 w-14 rounded-full border-4 border-white/60" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/80 text-slate-600 shadow-sm transition hover:bg-white hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            <Glyph name="close" />
          </button>
          <div className="flex items-center gap-3 pr-10">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${t.tile}`}>
              <Glyph name={icon} />
            </span>
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{title}</h2>
              <p className="text-sm text-slate-500">{subtitle}</p>
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">{children}</div>

        <div className="shrink-0 border-t border-slate-200 bg-white px-6 pb-6 pt-4">
          <p className={`mb-3 truncate text-center text-sm ${ready ? 'font-medium text-slate-700' : 'text-slate-400'}`}>
            {summary}
          </p>
          <button
            type="button"
            onClick={onSubmit}
            disabled={!ready}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-base font-semibold text-white shadow-lg transition focus:outline-none focus-visible:ring-4 ${
              ready ? `${t.btn} active:scale-95` : 'cursor-not-allowed bg-slate-200 text-slate-400 shadow-none'
            }`}
          >
            <Glyph name="check" />
            {cta}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- action forms ---------- */
function AddForm({
  wallets,
  initialKey,
  currency,
  onSubmit,
  onClose,
}: {
  wallets: WalletHomeItem[];
  initialKey: string;
  currency: string;
  onSubmit: (v: { key: string; amount: number; note: string }) => void;
  onClose: () => void;
}) {
  const [key, setKey] = useState(initialKey);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const p = getPocket(wallets, key);
  const n = parseFloat(amount);
  const ready = Boolean(p) && n > 0;

  return (
    <SheetShell
      tone="emerald"
      icon="plus"
      title="Add money"
      subtitle="Put money into a wallet or envelope"
      onClose={onClose}
      ready={ready}
      cta="Add money"
      summary={ready && p ? `Add ${currency} ${fmt(n)} to ${pocketLabel(p)}` : 'Enter an amount to continue'}
      onSubmit={() => onSubmit({ key, amount: n, note: note.trim() })}
    >
      <PocketField label="Add to" wallets={wallets} value={key} onChange={setKey} currency={currency} />
      <Field label="Amount">
        <AmountField
          value={amount}
          onChange={setAmount}
          currency={currency}
          chips={[500, 1000, 5000, 10000].map((v) => ({ label: fmt(v), value: v }))}
        />
      </Field>
      <Field label="Note" hint="Optional">
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={60}
          placeholder="e.g. Salary"
          className={textInput}
        />
      </Field>
    </SheetShell>
  );
}

function DeductForm({
  wallets,
  initialKey,
  currency,
  onSubmit,
  onClose,
}: {
  wallets: WalletHomeItem[];
  initialKey: string;
  currency: string;
  onSubmit: (v: {
    key: string;
    amount: number;
    label: string;
    isLoan?: boolean;
    counterparty?: string;
    note?: string;
  }) => void;
  onClose: () => void;
}) {
  const [key, setKey] = useState(initialKey);
  const [amount, setAmount] = useState('');
  const [label, setLabel] = useState('Expense');
  const [custom, setCustom] = useState('');
  const [isLoan, setIsLoan] = useState(false);
  const [counterparty, setCounterparty] = useState('');
  const [loanNote, setLoanNote] = useState('');
  const p = getPocket(wallets, key);
  const n = parseFloat(amount);
  const finalLabel = isLoan ? 'Loan' : label === 'Other' ? custom.trim() : label;
  const tooMuch = Boolean(p && n > p.amount);
  const loanValid = !isLoan || counterparty.trim().length > 0;
  const ready = Boolean(p) && n > 0 && !tooMuch && finalLabel.length > 0 && loanValid;
  const guard = guardNote(p);

  return (
    <SheetShell
      tone={isLoan ? 'amber' : 'rose'}
      icon="minus"
      title={isLoan ? 'Give as Loan' : 'Deduct money'}
      subtitle={isLoan ? 'Deduct and track it in your loans list' : 'Take money out and say why'}
      onClose={onClose}
      ready={ready}
      cta={isLoan ? 'Save loan & deduct' : 'Deduct money'}
      summary={
        ready && p
          ? isLoan
            ? `Lend ${currency} ${fmt(n)} to ${counterparty.trim()} from ${pocketLabel(p)}`
            : `Deduct ${currency} ${fmt(n)} from ${pocketLabel(p)} as ${finalLabel}`
          : tooMuch && p
          ? `Only ${currency} ${fmt(p.amount)} is available here`
          : isLoan && !counterparty.trim()
          ? 'Enter the person name for this loan'
          : 'Enter an amount and a label'
      }
      onSubmit={() =>
        onSubmit({
          key,
          amount: n,
          label: finalLabel,
          ...(isLoan
            ? { isLoan: true, counterparty: counterparty.trim(), note: loanNote.trim() }
            : {}),
        })
      }
    >
      <PocketField label="Deduct from" wallets={wallets} value={key} onChange={setKey} currency={currency} />
      {guard && <Note>{guard}</Note>}
      <Field label="Amount">
        <AmountField
          value={amount}
          onChange={setAmount}
          currency={currency}
          chips={
            p && p.amount > 0
              ? [
                  { label: `All ${fmt(p.amount)}`, value: p.amount },
                  { label: `Half ${fmt(Math.round(p.amount / 2))}`, value: Math.round(p.amount / 2) },
                ]
              : []
          }
        />
      </Field>

      <label
        className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 transition ${
          isLoan
            ? 'border-amber-500 bg-amber-50 text-amber-900'
            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
        }`}
      >
        <input
          type="checkbox"
          checked={isLoan}
          onChange={(e) => {
            const checked = e.target.checked;
            setIsLoan(checked);
            if (checked) setLabel('Loan');
          }}
          className="h-4 w-4 accent-amber-500"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">Gave as Loan</span>
          <span className="block text-xs opacity-75">
            Track in loan history and return to this wallet later
          </span>
        </span>
      </label>

      {isLoan ? (
        <div className="space-y-3">
          <Field label="Given to" hint="Person name">
            <input
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              maxLength={40}
              placeholder="e.g. Ali, Friend, Brother"
              className={textInput}
            />
          </Field>
          <Field label="Note" hint="Optional">
            <input
              value={loanNote}
              onChange={(e) => setLoanNote(e.target.value)}
              maxLength={60}
              placeholder="e.g. Short-term help"
              className={textInput}
            />
          </Field>
        </div>
      ) : (
        <Field label="Label" hint="Why is it leaving?">
          <div className="flex flex-wrap gap-2">
            {DEDUCT_LABELS.map((l) => {
              const on = label === l;
              return (
                <button
                  key={l}
                  type="button"
                  onClick={() => {
                    setLabel(l);
                    if (l === 'Loan') setIsLoan(true);
                  }}
                  aria-pressed={on}
                  className={`rounded-full border-2 px-4 py-2 text-sm font-semibold transition active:scale-95 ${
                    on ? 'border-rose-500 bg-rose-50 text-rose-800' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {l}
                </button>
              );
            })}
          </div>
          {label === 'Other' && (
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              maxLength={30}
              placeholder="Your own label"
              className={`${textInput} mt-3`}
            />
          )}
        </Field>
      )}
    </SheetShell>
  );
}

function MoveForm({
  wallets,
  initialKey,
  currency,
  onSubmit,
  onClose,
}: {
  wallets: WalletHomeItem[];
  initialKey: string;
  currency: string;
  onSubmit: (v: { fromKey: string; toKey: string; amount: number }) => void;
  onClose: () => void;
}) {
  const [fromKey, setFromKey] = useState(initialKey);
  const [toKey, setToKey] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const from = getPocket(wallets, fromKey);
  const to = getPocket(wallets, toKey);
  const n = parseFloat(amount);
  const tooMuch = Boolean(from && n > from.amount);
  const ready = Boolean(from) && Boolean(to) && n > 0 && !tooMuch;
  const guard = guardNote(from);
  const leaves = Boolean(from && to && from.type === 'amanat' && to.type !== 'amanat');

  return (
    <SheetShell
      tone="sky"
      icon="swap"
      title="Move money"
      subtitle="Between wallets or between envelopes"
      onClose={onClose}
      ready={ready}
      cta="Move money"
      summary={
        ready && from && to
          ? `Move ${currency} ${fmt(n)} from ${from.name} to ${to.name}`
          : tooMuch && from
          ? `Only ${currency} ${fmt(from.amount)} is available to move`
          : 'Choose both sides and an amount'
      }
      onSubmit={() => {
        if (toKey) onSubmit({ fromKey, toKey, amount: n });
      }}
    >
      <PocketField label="From" wallets={wallets} value={fromKey} onChange={setFromKey} exclude={toKey} currency={currency} />
      <div className="flex justify-center">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-100 text-sky-600">
          <Glyph name="arrow-down" />
        </span>
      </div>
      <PocketField label="To" wallets={wallets} value={toKey} onChange={setToKey} exclude={fromKey} currency={currency} />
      {guard && <Note>{guard}</Note>}
      {leaves && from && (
        <Note tone="violet">
          Amanat money is moving into a place that is not marked Amanat. Change its type afterwards if it
          still belongs to {from.owner}.
        </Note>
      )}
      <Field label="Amount">
        <AmountField
          value={amount}
          onChange={setAmount}
          currency={currency}
          chips={
            from && from.amount > 0
              ? [
                  { label: `All ${fmt(from.amount)}`, value: from.amount },
                  { label: `Half ${fmt(Math.round(from.amount / 2))}`, value: Math.round(from.amount / 2) },
                ]
              : []
          }
        />
      </Field>
    </SheetShell>
  );
}

function TypeOwnerForm({
  wallets,
  initialKey,
  onSubmit,
  onDelete,
  onClose,
}: {
  wallets: WalletHomeItem[];
  initialKey: string;
  onSubmit: (v: {
    walletId: string;
    envId: string | null;
    scope: 'pocket' | 'wallet';
    type: WalletHomeType;
    owner: string;
    name?: string;
  }) => void;
  onDelete?: (v: { walletId: string; envId: string; name: string }) => void;
  onClose: () => void;
}) {
  const pocket = getPocket(wallets, initialKey);
  const wallet = pocket ? wallets.find((w) => w.id === pocket.walletId) : null;
  const [scope, setScope] = useState<'pocket' | 'wallet'>('pocket');
  const [type, setType] = useState<WalletHomeType>(pocket?.type || 'spendable');
  const [owner, setOwner] = useState(pocket && pocket.owner !== 'You' ? pocket.owner : '');
  const [envName, setEnvName] = useState(pocket && !pocket.loose ? pocket.name : '');
  const [confirmDel, setConfirmDel] = useState(false);

  if (!pocket || !wallet) return null;

  const isEditingEnvelope = !pocket.loose && scope === 'pocket' && Boolean(pocket.envId);
  const owners = [
    ...new Set(
      allPockets(wallets)
        .map((p) => p.owner)
        .filter((o) => o !== 'You')
    ),
  ];
  const nameValid = !isEditingEnvelope || envName.trim().length > 0;
  const ready = nameValid && (type !== 'amanat' || owner.trim().length > 0);
  const hasEnvelopes = wallet.envelopes.length > 0;
  const displayName = isEditingEnvelope ? envName.trim() || pocket.name : pocket.name;
  const target =
    scope === 'wallet'
      ? `all of ${wallet.name}`
      : pocket.loose
      ? `loose money in ${wallet.name}`
      : displayName;

  return (
    <SheetShell
      tone="violet"
      icon="shield"
      title={isEditingEnvelope ? 'Edit envelope' : 'Type and owner'}
      subtitle={pocket.loose ? wallet.name : `${pocket.name} in ${wallet.name}`}
      onClose={onClose}
      ready={ready}
      cta="Save"
      summary={
        !nameValid
          ? 'Enter an envelope name'
          : ready
          ? type === 'amanat'
            ? `${target} becomes Amanat of ${owner.trim()}`
            : `${target} becomes ${TYPES[type].label} and yours`
          : 'Write whose money this is'
      }
      onSubmit={() =>
        onSubmit({
          walletId: wallet.id,
          envId: pocket.envId,
          scope,
          type,
          owner: type === 'amanat' ? owner.trim() : 'You',
          ...(isEditingEnvelope ? { name: envName.trim() } : {}),
        })
      }
    >
      {hasEnvelopes && (
        <Field label="Apply to">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
            {([
              ['pocket', pocket.loose ? 'Loose money' : 'This envelope'],
              ['wallet', 'Whole wallet'],
            ] as const).map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setScope(k);
                  setConfirmDel(false);
                }}
                aria-pressed={scope === k}
                className={`rounded-xl py-2 text-sm font-semibold transition ${
                  scope === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          {scope === 'wallet' && (
            <p className="mt-2 text-xs text-slate-500">
              The wallet and every envelope inside it will get the same type and owner.
            </p>
          )}
        </Field>
      )}
      {isEditingEnvelope && (
        <Field label="Envelope name">
          <input
            value={envName}
            onChange={(e) => setEnvName(e.target.value)}
            maxLength={30}
            placeholder="e.g. Groceries"
            className={textInput}
          />
        </Field>
      )}
      <Field label="What kind of money is it?">
        <TypePicker type={type} onType={setType} owner={owner} onOwner={setOwner} owners={owners} />
      </Field>
      {pocket.type === 'amanat' && type !== 'amanat' && (
        <Note>This money will be marked as yours, no longer {pocket.owner}&apos;s amanat.</Note>
      )}
      {isEditingEnvelope && onDelete && pocket.envId && (
        <div className="border-t border-slate-200 pt-4">
          {confirmDel ? (
            <div className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50 p-3">
              <p className="text-xs font-semibold text-rose-800">
                Delete &ldquo;{pocket.name}&rdquo;? Any balance inside returns to loose money in {wallet.name}.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDel(false)}
                  className="flex-1 rounded-xl border border-slate-200 bg-white py-2 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onDelete({ walletId: wallet.id, envId: pocket.envId!, name: pocket.name })
                  }
                  className="flex-1 rounded-xl bg-rose-600 py-2 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDel(true)}
              className="w-full rounded-2xl border border-rose-200 bg-rose-50 py-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-100 cursor-pointer"
            >
              Delete envelope
            </button>
          )}
        </div>
      )}
    </SheetShell>
  );
}

function EnvelopeForm({
  wallet,
  currency,
  onSubmit,
  onClose,
}: {
  wallet: WalletHomeItem;
  currency: string;
  onSubmit: (v: { walletId: string; name: string; type: WalletHomeType; owner: string; fill: number }) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletHomeType>('spendable');
  const [owner, setOwner] = useState('');
  const [fill, setFill] = useState('');
  const loose = Math.max(0, looseOf(wallet));
  const n = parseFloat(fill) || 0;
  const tooMuch = n > loose;
  const ready = name.trim().length > 0 && !tooMuch && (type !== 'amanat' || owner.trim().length > 0);

  return (
    <SheetShell
      tone="amber"
      icon="plus"
      title="New envelope"
      subtitle={`A new part of ${wallet.name}`}
      onClose={onClose}
      ready={ready}
      cta="Create envelope"
      summary={
        ready
          ? `${name.trim()}${n > 0 ? `, ${currency} ${fmt(n)} from loose money` : ''}`
          : tooMuch
          ? `Only ${currency} ${fmt(loose)} is loose in this wallet`
          : 'Give the envelope a name'
      }
      onSubmit={() =>
        onSubmit({
          walletId: wallet.id,
          name: name.trim(),
          type,
          owner: type === 'amanat' ? owner.trim() : 'You',
          fill: n,
        })
      }
    >
      <Field label="Envelope name">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={30}
          placeholder="e.g. Groceries"
          className={textInput}
        />
      </Field>
      <Field label="Kind of money">
        <TypePicker type={type} onType={setType} owner={owner} onOwner={setOwner} owners={[]} />
      </Field>
      <Field label="Fill it now" hint={`Loose: ${currency} ${fmt(loose)}`}>
        <AmountField
          value={fill}
          onChange={setFill}
          currency={currency}
          chips={loose > 0 ? [{ label: `All ${fmt(loose)}`, value: loose }] : []}
        />
        <p className="mt-2 text-xs text-slate-500">Taken from the loose money, so the wallet total does not change.</p>
      </Field>
    </SheetShell>
  );
}

function WalletForm({
  currency,
  onSubmit,
  onClose,
}: {
  currency: string;
  onSubmit: (v: { name: string; kind: WalletHomeKind; amount: number; type: WalletHomeType; owner: string }) => void;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<WalletHomeKind>('bank');
  const [name, setName] = useState('');
  const [opening, setOpening] = useState('');
  const [type, setType] = useState<WalletHomeType>('spendable');
  const [owner, setOwner] = useState('');
  const n = parseFloat(opening) || 0;
  const ready = name.trim().length > 0 && (type !== 'amanat' || owner.trim().length > 0);

  return (
    <SheetShell
      tone="teal"
      icon="wallet"
      title="New wallet"
      subtitle="Bank, cash, mobile wallet or your own"
      onClose={onClose}
      ready={ready}
      cta="Create wallet"
      summary={ready ? `${name.trim()}, starts with ${currency} ${fmt(n)}` : 'Name your wallet'}
      onSubmit={() =>
        onSubmit({
          name: name.trim(),
          kind,
          amount: n,
          type,
          owner: type === 'amanat' ? owner.trim() : 'You',
        })
      }
    >
      <div className="grid grid-cols-2 gap-3">
        {KIND_KEYS.map((k) => {
          const on = kind === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              aria-pressed={on}
              className={`flex items-center gap-2.5 rounded-2xl border-2 p-3 text-left transition active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 ${
                on ? 'border-teal-500 bg-teal-50 text-teal-800' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl text-white bg-gradient-to-br ${KINDS[k].grad}`}>
                <Glyph name={KINDS[k].icon} className="h-5 w-5" />
              </span>
              <span className="text-sm font-bold">{KINDS[k].label}</span>
            </button>
          );
        })}
      </div>
      <Field label="Wallet name" hint={kind === 'virtual' ? 'Any name you like' : ''}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={30}
          placeholder={kind === 'virtual' ? 'e.g. Hajj savings' : `e.g. ${KINDS[kind].presets[0] || 'My wallet'}`}
          className={textInput}
        />
        {KINDS[kind].presets.length > 0 && (
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {KINDS[kind].presets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setName(p)}
                className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 active:scale-95"
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </Field>
      <Field label="Money in it now">
        <AmountField value={opening} onChange={setOpening} currency={currency} />
      </Field>
      <Field label="Kind of money">
        <TypePicker type={type} onType={setType} owner={owner} onOwner={setOwner} owners={[]} />
      </Field>
    </SheetShell>
  );
}

/* ---------- cards & tiles ---------- */
const CARD_STYLES: Record<
  WalletHomeKind,
  { label: string; tint: string; amountCls: string; tagBg: string }
> = {
  bank: { label: 'Bank', tint: 'from-sky-100 to-blue-200/80', amountCls: 'text-blue-800', tagBg: 'bg-blue-700' },
  cash: { label: 'Cash in hand', tint: 'from-emerald-50 to-green-200/70', amountCls: 'text-emerald-800', tagBg: 'bg-emerald-700' },
  mobile: { label: 'Mobile wallet', tint: 'from-orange-50 to-rose-200/70', amountCls: 'text-rose-700', tagBg: 'bg-rose-600' },
  virtual: { label: 'Virtual', tint: 'from-violet-50 to-fuchsia-200/70', amountCls: 'text-violet-800', tagBg: 'bg-violet-700' },
};

function BankBadge() {
  return (
    <svg viewBox="0 0 40 40" className="h-7 w-7" aria-hidden="true">
      <path d="M20 4L36 14H4z" fill="#2563eb" />
      <rect x="7" y="17" width="5" height="14" rx="1.5" fill="#93c5fd" />
      <rect x="14.5" y="17" width="5" height="14" rx="1.5" fill="#93c5fd" />
      <rect x="22" y="17" width="5" height="14" rx="1.5" fill="#93c5fd" />
      <rect x="29" y="17" width="4" height="14" rx="1.5" fill="#93c5fd" />
      <rect x="4" y="32" width="32" height="5" rx="2" fill="#1d4ed8" />
      <circle cx="20" cy="10.5" r="2" fill="#fde047" />
    </svg>
  );
}
function CashBadge() {
  return (
    <svg viewBox="0 0 40 40" className="h-7 w-7" aria-hidden="true">
      <rect x="6" y="7" width="31" height="19" rx="4" fill="#16a34a" />
      <rect x="3" y="12" width="31" height="20" rx="4" fill="#22c55e" />
      <rect x="7" y="16" width="23" height="12" rx="2" fill="none" stroke="#bbf7d0" strokeWidth="1.6" />
      <circle cx="18.5" cy="22" r="4.6" fill="#fde047" stroke="#ca8a04" strokeWidth="1.4" />
    </svg>
  );
}
function PhoneBadge() {
  return (
    <svg viewBox="0 0 40 40" className="h-7 w-7" aria-hidden="true">
      <rect x="11" y="3" width="18" height="34" rx="5" fill="#fb7185" />
      <rect x="14" y="8" width="12" height="22" rx="2.5" fill="#fff1f2" />
      <circle cx="20" cy="19" r="4.4" fill="#fbbf24" stroke="#f59e0b" strokeWidth="1.4" />
      <circle cx="20" cy="34" r="1.4" fill="#ffffff" />
    </svg>
  );
}
function SparkleBadge() {
  return (
    <svg viewBox="0 0 40 40" className="h-7 w-7" aria-hidden="true">
      <path d="M18 5L22 16L33 20L22 24L18 35L14 24L3 20L14 16Z" fill="#8b5cf6" />
      <path d="M18 5L22 16L33 20L22 24L18 35Z" fill="#7c3aed" />
      <path d="M33 4l1.6 3.6L38 9l-3.4 1.4L33 14l-1.6-3.6L28 9l3.4-1.4z" fill="#fbbf24" />
    </svg>
  );
}
const CARD_BADGES: Record<WalletHomeKind, () => React.JSX.Element> = {
  bank: BankBadge,
  cash: CashBadge,
  mobile: PhoneBadge,
  virtual: SparkleBadge,
};

function WalletCard({
  w,
  selected,
  onSelect,
  innerRef,
  currency,
  share,
  hideAmounts,
}: {
  w: WalletHomeItem;
  selected: boolean;
  onSelect: () => void;
  innerRef: (el: HTMLButtonElement | null) => void;
  currency: string;
  share: string;
  hideAmounts: boolean;
}) {
  const k = CARD_STYLES[w.kind] || CARD_STYLES.virtual;
  const Badge = CARD_BADGES[w.kind] || SparkleBadge;
  const totals = typeTotals(w);
  const base = Math.max(w.amount, 1);
  const count = (w.envelopes || []).length;

  return (
    <button
      ref={innerRef}
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`relative flex h-48 w-56 shrink-0 cursor-pointer snap-center flex-col justify-between gap-2 overflow-hidden rounded-3xl border border-white/70 bg-gradient-to-b p-3 text-left shadow-sm transition duration-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-400 ${k.tint} ${
        selected ? '-translate-y-0.5 scale-100 shadow-lg ring-2 ring-slate-900/80' : 'scale-95 opacity-80'
      }`}
    >
      <span className="flex items-center gap-2">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/90 shadow-md ring-4 ring-white/60">
          <Badge />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-lg font-extrabold leading-tight tracking-tight text-[#0b1f4d]">
            {w.name}
          </span>
          <span className="block truncate text-[11px] leading-snug text-slate-600">{k.label}</span>
        </span>
      </span>

      <span>
        <span className={`block break-words text-xl font-black tabular-nums leading-tight tracking-tight ${k.amountCls}`}>
          {hideAmounts ? `${currency} ••••` : `${currency} ${fmt(w.amount)}`}
        </span>
        {totals.amanat > 0 && (
          <span className="block text-[11px] font-semibold text-violet-700">
            incl. {hideAmounts ? `${currency} ••••` : `${currency} ${fmt(totals.amanat)}`} amanat
          </span>
        )}
        <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className={`rounded-md px-2 py-1 text-[11px] font-bold leading-none text-white ${k.tagBg}`}>
            {count === 0 ? 'No envelopes' : `${count} ${count === 1 ? 'envelope' : 'envelopes'}`}
          </span>
          <span className="text-[11px] font-bold tabular-nums text-slate-500">
            {hideAmounts ? '••' : `${share}%`}
          </span>
        </span>
      </span>

      <span className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-white/60">
        {TYPE_KEYS.filter((t) => totals[t] > 0).map((t) => (
          <span
            key={t}
            className={`rounded-full ${TYPES[t].bar}`}
            style={{ width: `${(totals[t] / base) * 100}%` }}
          />
        ))}
      </span>
    </button>
  );
}

function EnvelopeTile({
  p,
  selected,
  dim,
  onSelect,
  currency,
  hideAmounts,
  isDark,
}: {
  p: Pocket;
  selected: boolean;
  dim: boolean;
  onSelect: () => void;
  currency: string;
  hideAmounts: boolean;
  isDark: boolean;
}) {
  const t = TYPES[p.type];
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`${p.name}, ${currency} ${fmt(p.amount)}, ${t.label}`}
      className={`relative flex h-32 flex-col justify-end overflow-hidden rounded-2xl border p-3 text-left transition active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 ${
        isDark
          ? selected
            ? 'border-emerald-400 bg-[#282e3d] shadow-lg ring-2 ring-emerald-400/20'
            : 'border-white/10 bg-[#282e3d]/70 hover:border-white/20'
          : selected
          ? 'border-slate-900 bg-white shadow-lg ring-2 ring-slate-900/10'
          : 'border-slate-200 bg-white hover:border-slate-300'
      } ${dim ? 'opacity-30' : ''}`}
    >
      {p.loose ? (
        <span
          className={`absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl ${
            isDark ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-500'
          }`}
        >
          <Glyph name="coins" />
        </span>
      ) : (
        <>
          <svg
            className={`pointer-events-none absolute inset-x-0 top-0 h-12 w-full ${t.flap} ${isDark ? 'opacity-20' : ''}`}
            viewBox="0 0 100 40"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0 0 L50 34 L100 0 Z" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="absolute left-1/2 top-6 -translate-x-1/2">
            <Seal type={p.type} size="h-7 w-7" icon="h-3.5 w-3.5" />
          </span>
        </>
      )}
      {p.loose && (
        <span className="absolute right-3 top-3">
          <Seal type={p.type} size="h-6 w-6" icon="h-3 w-3" />
        </span>
      )}
      <span className={`relative block truncate text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
        {p.name}
      </span>
      <span className={`relative block truncate text-base font-extrabold tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
        {hideAmounts ? `${currency} ••••` : `${currency} ${fmt(p.amount)}`}
      </span>
      <span
        className={`relative mt-0.5 flex items-center gap-1 truncate text-xs font-semibold ${
          p.type === 'amanat' ? (isDark ? 'text-violet-300' : 'text-violet-600') : isDark ? 'text-slate-400' : 'text-slate-400'
        }`}
      >
        {p.type === 'amanat' ? (
          <>
            <Glyph name="user" className="h-3 w-3 shrink-0" />
            <span className="truncate">{p.owner}</span>
          </>
        ) : (
          t.label
        )}
      </span>
    </button>
  );
}

function EnvelopePickerSheet({
  wallet,
  currency,
  selectedKey,
  onPick,
  onNew,
  onClose,
}: {
  wallet: WalletHomeItem;
  currency: string;
  selectedKey: string | undefined;
  onPick: (key: string) => void;
  onNew: () => void;
  onClose: () => void;
}) {
  const [show, setShow] = useState(false);
  const pockets = pocketsOf(wallet);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setShow(true));
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', esc);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      className={`fixed inset-0 z-[1300] flex items-end justify-center p-4 transition-opacity duration-200 sm:items-center ${
        show ? 'opacity-100' : 'opacity-0'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Choose envelope"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-slate-900/50 backdrop-blur-sm"
      />
      <div
        className={`relative flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl transition-all duration-300 ${
          show ? 'translate-y-0 scale-100' : 'translate-y-6 scale-95'
        }`}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-6 pb-3 pt-6">
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Choose envelope</h2>
            <p className="truncate text-sm text-slate-500">
              {wallet.name}, {currency} {fmt(wallet.amount)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            <Glyph name="close" />
          </button>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto px-4 pb-3">
          {pockets.map((p) => {
            const on = p.key === selectedKey;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => onPick(p.key)}
                aria-pressed={on}
                className={`flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 ${
                  on ? 'border-slate-900 bg-slate-50' : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <Seal type={p.type} size="h-10 w-10" icon="h-5 w-5" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-slate-900">
                    {p.loose ? 'Loose money' : p.name}
                  </span>
                  <span className={`block truncate text-xs ${p.type === 'amanat' ? 'text-violet-600' : 'text-slate-500'}`}>
                    {p.loose ? 'Not in an envelope, ' : ''}
                    {p.type === 'amanat' ? `${p.owner}'s amanat` : TYPES[p.type].label}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-extrabold text-slate-900">
                  {currency} {fmt(p.amount)}
                </span>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                    on ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300'
                  }`}
                >
                  {on && <Glyph name="check" className="h-3.5 w-3.5" />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="shrink-0 border-t border-slate-200 p-4">
          <button
            type="button"
            onClick={onNew}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-3 text-sm font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-800 active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300"
          >
            <Glyph name="plus" className="h-4 w-4" />
            New envelope
          </button>
        </div>
      </div>
    </div>
  );
}

function DockButton({
  icon,
  label,
  tone,
  isDark,
  onClick,
}: {
  icon: string;
  label: string;
  tone: keyof typeof TONES;
  isDark: boolean;
  onClick: () => void;
}) {
  const t = TONES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-center gap-1.5 rounded-2xl p-1 cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300"
    >
      <span
        className={`flex h-14 w-14 items-center justify-center rounded-2xl transition group-hover:scale-105 group-active:scale-95 ${t.tile}`}
      >
        <Glyph name={icon} className="h-6 w-6" />
      </span>
      <span className={`text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{label}</span>
    </button>
  );
}

function WalletLoansSheet({
  walletName,
  loans,
  currency,
  isDark,
  onReturn,
  onClose,
}: {
  walletName: string;
  loans: WalletHomeLoan[];
  currency: string;
  isDark: boolean;
  onReturn: (loan: WalletHomeLoan) => void | Promise<void>;
  onClose: () => void;
}) {
  const [returningId, setReturningId] = useState<string | null>(null);
  const totalOut = loans.reduce((s, l) => s + l.remaining, 0);

  return (
    <div
      className="fixed inset-0 z-[1300] flex items-end justify-center p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Loans given from this wallet"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-slate-900/50 backdrop-blur-sm"
      />
      <div
        className={`relative flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-3xl shadow-2xl ${
          isDark ? 'border border-white/10 bg-[#1f2430] text-white' : 'bg-white text-slate-900'
        }`}
      >
        <div
          className={`flex shrink-0 items-start justify-between gap-3 px-6 pb-4 pt-6 border-b ${
            isDark ? 'border-white/10 bg-amber-500/10' : 'border-amber-100 bg-amber-50'
          }`}
        >
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold tracking-tight">Given as Loan</h2>
            <p className={`truncate text-xs mt-0.5 ${isDark ? 'text-amber-200/80' : 'text-amber-800/80'}`}>
              {walletName} • {currency} {fmt(totalOut)} outstanding
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full cursor-pointer ${
              isDark ? 'bg-white/10 text-slate-200 hover:bg-white/20' : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Glyph name="close" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {loans.length === 0 ? (
            <p className={`py-6 text-center text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              No pending loans from this wallet.
            </p>
          ) : (
            loans.map((loan) => (
              <div
                key={loan.id}
                className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                  isDark ? 'border-white/10 bg-[#282e3d]' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{loan.counterparty}</p>
                  <p className={`truncate text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {loan.note || 'Loan given'}
                    {loan.fromEnvelopeName ? ` • ${loan.fromEnvelopeName}` : ''}
                  </p>
                  <p className="mt-1 text-sm font-extrabold tabular-nums text-amber-500">
                    {currency} {fmt(loan.remaining)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={returningId === loan.id}
                  onClick={async () => {
                    setReturningId(loan.id);
                    try {
                      await onReturn(loan);
                    } finally {
                      setReturningId(null);
                    }
                  }}
                  className="shrink-0 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-500 active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {returningId === loan.id ? 'Returning...' : 'Returned'}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export interface WalletHomeTransaction {
  id: string;
  walletIds: string[];
  tone: 'in' | 'out' | 'move' | 'edit';
  text: string;
  at: string;
}

export function toWalletHomeItems(
  sourceList: Array<{
    id: string;
    name: string;
    walletType?: string;
    isVirtual?: boolean;
    amount: number;
    hasOwnThisMoney?: boolean;
    owner?: string;
    allocations?: Array<{
      id: string;
      purpose?: string;
      owner?: string;
      amount: number;
      fundState?: string;
      availabilityStatus?: string;
    }>;
  }>
): WalletHomeItem[] {
  const toKind = (w: { walletType?: string; isVirtual?: boolean }): WalletHomeKind => {
    if (w.walletType === 'bank') return 'bank';
    if (w.walletType === 'mobile_wallet') return 'mobile';
    if (w.walletType === 'virtual' || w.isVirtual) return 'virtual';
    return 'cash';
  };
  const toType = (state?: string, status?: string): WalletHomeType => {
    if (state === 'amanat' || status === 'external') return 'amanat';
    if (state === 'savings' || status === 'savings') return 'savings';
    if (state === 'reserved' || status === 'reserved' || status === 'locked') return 'reserved';
    return 'spendable';
  };
  return sourceList.map((w) => {
    const allocs = Array.isArray(w.allocations) ? w.allocations : [];
    const customEnvs = allocs
      .filter((a) => !a.id.startsWith('default_'))
      .map((a) => ({
        id: a.id,
        name: a.purpose || a.owner || 'Envelope',
        amount: Math.max(0, Number(a.amount) || 0),
        type: toType(a.fundState, a.availabilityStatus),
        owner: a.owner || 'You',
      }));
    const defaultAlloc = allocs.find((a) => a.id.startsWith('default_'));
    return {
      id: w.id,
      name: w.name,
      kind: toKind(w),
      amount: Math.max(0, Number(w.amount) || 0),
      type: defaultAlloc
        ? toType(defaultAlloc.fundState, defaultAlloc.availabilityStatus)
        : w.hasOwnThisMoney === false
        ? 'amanat'
        : 'spendable',
      owner: w.owner || 'You',
      envelopes: customEnvs,
    };
  });
}

/* ---------- main component ---------- */
export function WalletsHome({
  wallets: initial = [],
  loansGiven = [],
  transactions = [],
  currency = 'Rs',
  isDark = false,
  hideAmounts = false,
  showSummary = true,
  showHistory = true,
  viewAllHref,
  onAction,
  onReturnLoan,
}: {
  wallets?: WalletHomeItem[];
  loansGiven?: WalletHomeLoan[];
  transactions?: WalletHomeTransaction[];
  currency?: string;
  isDark?: boolean;
  hideAmounts?: boolean;
  showSummary?: boolean;
  showHistory?: boolean;
  viewAllHref?: string;
  onAction?: (action: WalletHomeAction) => void | Promise<void>;
  onReturnLoan?: (loan: WalletHomeLoan) => void | Promise<void>;
}) {
  const [wallets, setWallets] = useState<WalletHomeItem[]>(initial);
  const [selectedId, setSelectedId] = useState<string | null>(initial[0]?.id || null);
  const [targetKey, setTargetKey] = useState<string | null>(initial[0] ? `${initial[0].id}:loose` : null);
  const [typeFilter, setTypeFilter] = useState<WalletHomeType | null>(null);
  const [sheet, setSheet] = useState<{ mode: string; key?: string } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loansPopupOpen, setLoansPopupOpen] = useState(false);
  const [log, setLog] = useState<ActivityEntry[]>([]);
  const [toast, setToast] = useState<{ message: string; n: number } | null>(null);
  const undoRef = useRef<{ wallets: WalletHomeItem[]; log: ActivityEntry[] } | null>(null);
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const money = (n: number) => (hideAmounts ? `${currency} ••••` : `${currency} ${fmt(n)}`);

  // Keep synced with live Firestore / demo wallet updates
  useEffect(() => {
    setWallets(initial);
    setSelectedId((prev) => (prev && initial.some((w) => w.id === prev) ? prev : initial[0]?.id || null));
  }, [initial]);

  const wallet = wallets.find((w) => w.id === selectedId) || wallets[0] || null;
  const target = wallet ? getPocket(wallets, targetKey) || getPocket(wallets, `${wallet.id}:loose`) : null;
  const grandTotal = sum(wallets.map((w) => w.amount));

  useEffect(() => {
    if (selectedId) {
      cardRefs.current[selectedId]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [selectedId]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const selectWallet = (id: string) => {
    setSelectedId(id);
    setTargetKey(`${id}:loose`);
    setTypeFilter(null);
  };

  const run = (
    next: WalletHomeItem[],
    message: string,
    entry: Omit<ActivityEntry, 'id' | 'at'>,
    action: WalletHomeAction
  ) => {
    undoRef.current = { wallets, log };
    setWallets(next);
    setLog((l) => [{ id: `${Date.now()}`, at: new Date().toISOString(), ...entry }, ...l].slice(0, 40));
    setToast({ message, n: Date.now() });
    setSheet(null);
    onAction?.(action);
  };

  const undo = () => {
    if (!undoRef.current) return;
    setWallets(undoRef.current.wallets);
    setLog(undoRef.current.log);
    undoRef.current = null;
    setToast(null);
  };

  const doAdd = ({ key, amount, note }: { key: string; amount: number; note: string }) => {
    const p = getPocket(wallets, key);
    if (!p) return;
    run(
      adjust(wallets, p.walletId, p.envId, amount),
      `Added ${money(amount)} to ${p.loose ? p.walletName : p.name}`,
      { walletIds: [p.walletId], tone: 'in', text: `Added ${money(amount)} to ${p.loose ? p.walletName : p.name}${note ? `, ${note}` : ''}` },
      { type: 'add', walletId: p.walletId, envelopeId: p.envId, amount, note }
    );
  };

  const doDeduct = ({
    key,
    amount,
    label,
    isLoan,
    counterparty,
    note,
  }: {
    key: string;
    amount: number;
    label: string;
    isLoan?: boolean;
    counterparty?: string;
    note?: string;
  }) => {
    const p = getPocket(wallets, key);
    if (!p) return;
    run(
      adjust(wallets, p.walletId, p.envId, -amount),
      isLoan ? `Lent ${money(amount)} to ${counterparty}` : `Deducted ${money(amount)} (${label})`,
      {
        walletIds: [p.walletId],
        tone: 'out',
        text: isLoan
          ? `Lent ${money(amount)} to ${counterparty} from ${p.loose ? p.walletName : p.name}`
          : `Deducted ${money(amount)} from ${p.loose ? p.walletName : p.name}, ${label}`,
      },
      { type: 'deduct', walletId: p.walletId, envelopeId: p.envId, amount, label, isLoan, counterparty, note }
    );
  };

  const doMove = ({ fromKey, toKey, amount }: { fromKey: string; toKey: string; amount: number }) => {
    const a = getPocket(wallets, fromKey);
    const b = getPocket(wallets, toKey);
    if (!a || !b) return;
    const step = adjust(wallets, a.walletId, a.envId, -amount);
    run(
      adjust(step, b.walletId, b.envId, amount),
      `Moved ${money(amount)} to ${b.loose ? b.walletName : b.name}`,
      {
        walletIds: [a.walletId, b.walletId],
        tone: 'move',
        text: `Moved ${money(amount)} from ${a.loose ? a.walletName : a.name} to ${b.loose ? b.walletName : b.name}`,
      },
      { type: 'move', from: { walletId: a.walletId, envelopeId: a.envId }, to: { walletId: b.walletId, envelopeId: b.envId }, amount }
    );
  };

  const doTypeOwner = ({
    walletId,
    envId,
    scope,
    type,
    owner,
    name,
  }: {
    walletId: string;
    envId: string | null;
    scope: 'pocket' | 'wallet';
    type: WalletHomeType;
    owner: string;
    name?: string;
  }) => {
    const next = wallets.map((w) => {
      if (w.id !== walletId) return w;
      if (scope === 'wallet') {
        return { ...w, type, owner, envelopes: w.envelopes.map((e) => ({ ...e, type, owner })) };
      }
      if (!envId) return { ...w, type, owner };
      return {
        ...w,
        envelopes: w.envelopes.map((e) =>
          e.id === envId ? { ...e, type, owner, ...(name ? { name } : {}) } : e
        ),
      };
    });
    const what = scope === 'wallet' ? 'whole wallet' : envId ? name || 'envelope' : 'loose money';
    run(
      next,
      name
        ? `Updated "${name}"`
        : type === 'amanat'
        ? `Marked as amanat of ${owner}`
        : `Marked as ${TYPES[type].label}`,
      { walletIds: [walletId], tone: 'edit', text: `${what} is now ${TYPES[type].label}${type === 'amanat' ? ` of ${owner}` : ''}` },
      { type: 'typeOwner', walletId, envelopeId: envId, scope, amountType: type, owner, ...(name ? { name } : {}) }
    );
  };

  const doDeleteEnvelope = ({
    walletId,
    envId,
    name,
  }: {
    walletId: string;
    envId: string;
    name: string;
  }) => {
    const next = wallets.map((w) =>
      w.id === walletId ? { ...w, envelopes: w.envelopes.filter((e) => e.id !== envId) } : w
    );
    run(
      next,
      `Envelope "${name}" deleted`,
      { walletIds: [walletId], tone: 'edit', text: `Deleted envelope "${name}" (returned to loose money)` },
      { type: 'deleteEnvelope', walletId, envelopeId: envId, name }
    );
    setTargetKey(`${walletId}:loose`);
  };

  const doNewEnvelope = ({
    walletId,
    name,
    type,
    owner,
    fill,
  }: {
    walletId: string;
    name: string;
    type: WalletHomeType;
    owner: string;
    fill: number;
  }) => {
    const id = `env_${Date.now()}`;
    const next = wallets.map((w) =>
      w.id === walletId ? { ...w, envelopes: [...w.envelopes, { id, name, amount: fill, type, owner }] } : w
    );
    run(
      next,
      `Envelope "${name}" created`,
      { walletIds: [walletId], tone: 'edit', text: `Created envelope ${name}${fill > 0 ? ` with ${money(fill)}` : ''}` },
      { type: 'newEnvelope', walletId, envelopeId: id, name, amountType: type, owner, fill }
    );
    setTargetKey(`${walletId}:${id}`);
  };

  const doNewWallet = ({
    name,
    kind,
    amount,
    type,
    owner,
  }: {
    name: string;
    kind: WalletHomeKind;
    amount: number;
    type: WalletHomeType;
    owner: string;
  }) => {
    const id = `w_${Date.now()}`;
    run(
      [...wallets, { id, name, kind, amount, type, owner, envelopes: [] }],
      `Wallet "${name}" created`,
      { walletIds: [id], tone: 'edit', text: `Created wallet ${name} with ${money(amount)}` },
      { type: 'newWallet', walletId: id, name, kind, amount, amountType: type, owner }
    );
    selectWallet(id);
  };

  const pockets = wallet ? pocketsOf(wallet) : [];
  const totals = wallet ? typeTotals(wallet) : null;
  const mergedHistory = wallet
    ? (transactions.length > 0
        ? transactions.filter((tx) => tx.walletIds.includes(wallet.id))
        : log.filter((l) => l.walletIds.includes(wallet.id))
      ).slice(0, 15)
    : [];
  const toneDot = {
    in: 'bg-emerald-100 text-emerald-600',
    out: 'bg-rose-100 text-rose-600',
    move: 'bg-sky-100 text-sky-600',
    edit: 'bg-violet-100 text-violet-600',
  };
  const toneIcon = { in: 'plus', out: 'minus', move: 'swap', edit: 'shield' };
  const walletTotalsAll: Record<WalletHomeType, number> = { spendable: 0, reserved: 0, savings: 0, amanat: 0 };
  wallets.forEach((w) => {
    const t = typeTotals(w);
    TYPE_KEYS.forEach((k) => {
      walletTotalsAll[k] += t[k];
    });
  });

  const walletLoans = wallet
    ? loansGiven.filter((l) => l.fromWalletKey === wallet.id && l.remaining > 0)
    : [];
  const walletLoansTotal = walletLoans.reduce((s, l) => s + l.remaining, 0);

  return (
    <section className="w-full space-y-4">
      {/* header */}
      <div
        className={`relative overflow-hidden rounded-3xl border px-4 py-3.5 sm:px-5 ${
          isDark
            ? 'border-white/10 bg-gradient-to-r from-[#1f2430] via-[#1c2838] to-blue-950/50 text-white'
            : 'border-slate-200/80 bg-gradient-to-r from-white via-sky-50/70 to-blue-50 text-slate-900 shadow-xs'
        }`}
      >
        <div
          className={`pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl ${
            isDark ? 'bg-blue-500/15' : 'bg-blue-200/50'
          }`}
        />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-md shadow-blue-600/25">
              <Glyph name="wallet" className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                  My Wallets
                </h2>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    isDark
                      ? 'bg-white/10 text-blue-200'
                      : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {wallets.length}
                </span>
              </div>
              <p className={`truncate text-xs font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                {money(grandTotal)} across active {wallets.length === 1 ? 'wallet' : 'wallets'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {viewAllHref && (
              <Link
                href={viewAllHref}
                className={`inline-flex items-center gap-1 rounded-2xl border px-3 py-2 text-xs font-bold transition active:scale-95 ${
                  isDark
                    ? 'border-white/15 bg-white/10 text-white hover:bg-white/15'
                    : 'border-blue-200 bg-white text-blue-700 hover:bg-blue-50 shadow-2xs'
                }`}
              >
                <span>See all</span>
                <Glyph name="chevron-down" className="h-3.5 w-3.5 -rotate-90" />
              </Link>
            )}
            <button
              type="button"
              onClick={() => setSheet({ mode: 'wallet' })}
              className={`flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs sm:text-sm font-bold shadow-md transition active:scale-95 cursor-pointer ${
                isDark
                  ? 'bg-emerald-500 text-white hover:bg-emerald-400'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <Glyph name="plus" className="h-4 w-4" />
              New
            </button>
          </div>
        </div>
      </div>

      {/* deck of wallet cards */}
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4 pt-2">
        {wallets.map((w) => (
          <WalletCard
            key={w.id}
            w={w}
            currency={currency}
            share={grandTotal > 0 ? ((w.amount / grandTotal) * 100).toFixed(1) : '0.0'}
            hideAmounts={hideAmounts}
            selected={w.id === wallet?.id}
            onSelect={() => selectWallet(w.id)}
            innerRef={(el) => {
              cardRefs.current[w.id] = el;
            }}
          />
        ))}
        <button
          type="button"
          onClick={() => setSheet({ mode: 'wallet' })}
          className={`flex h-48 w-40 shrink-0 snap-center flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed transition active:scale-95 cursor-pointer ${
            isDark
              ? 'border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200'
              : 'border-slate-300 text-slate-500 hover:border-slate-400 hover:text-slate-700'
          }`}
        >
          <Glyph name="plus" className="h-7 w-7" />
          <span className="text-sm font-semibold">New wallet</span>
        </button>
      </div>

      {/* the desk */}
      {wallet && totals && (
        <div
          className={`overflow-hidden rounded-3xl border shadow-sm ${
            isDark ? 'border-white/10 bg-[#1f2430] text-white' : 'border-slate-200 bg-white text-slate-900'
          }`}
        >
          <div className={`h-1.5 bg-gradient-to-r ${KINDS[wallet.kind].grad}`} />
          <div className="space-y-5 p-4 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-lg font-extrabold">{wallet.name}</p>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {KINDS[wallet.kind].label}, {wallet.envelopes.length}{' '}
                  {wallet.envelopes.length === 1 ? 'envelope' : 'envelopes'}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Balance</p>
                <p className="text-xl font-extrabold tabular-nums">{money(wallet.amount)}</p>
              </div>
            </div>

            {wallet.amount > 0 && (
              <div>
                <div className={`flex h-2.5 gap-0.5 overflow-hidden rounded-full ${isDark ? 'bg-white/10' : 'bg-slate-100'}`}>
                  {TYPE_KEYS.filter((k) => totals[k] > 0).map((k) => (
                    <span
                      key={k}
                      className={`rounded-full transition-opacity ${TYPES[k].bar} ${
                        typeFilter && typeFilter !== k ? 'opacity-30' : ''
                      }`}
                      style={{ width: `${(totals[k] / wallet.amount) * 100}%` }}
                    />
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {TYPE_KEYS.filter((k) => totals[k] > 0).map((k) => {
                    const on = typeFilter === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setTypeFilter(on ? null : k)}
                        aria-pressed={on}
                        className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-95 cursor-pointer ${
                          on
                            ? TYPES[k].card
                            : isDark
                            ? 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <span className={`h-2 w-2 rounded-full ${TYPES[k].dot}`} />
                        {TYPES[k].label}
                        <span className="font-medium opacity-70">{hideAmounts ? '••' : fmt(totals[k])}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {walletLoans.length > 0 && (
              <button
                type="button"
                onClick={() => setLoansPopupOpen(true)}
                className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-sm font-bold transition active:scale-[0.99] cursor-pointer ${
                  isDark
                    ? 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/15'
                    : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100/80'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-500">
                    <Glyph name="swap" className="h-4 w-4" />
                  </span>
                  <span className="truncate">
                    {money(walletLoansTotal)} given as loan
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-xs font-semibold opacity-80">
                  {walletLoans.length} {walletLoans.length === 1 ? 'item' : 'items'}
                  <Glyph name="chevron-down" className="h-3.5 w-3.5 -rotate-90" />
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              aria-haspopup="dialog"
              className={`flex w-full items-center gap-2.5 rounded-2xl p-3 text-left transition active:scale-[0.99] cursor-pointer ${
                isDark ? 'bg-[#282e3d] hover:bg-[#31384a]' : 'bg-slate-50 hover:bg-slate-100'
              }`}
            >
              <span className="min-w-0 flex-1">
                <span className={`block text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Acting on</span>
                <span className="mt-1 flex items-center gap-2.5">
                  {target && <Seal type={target.type} size="h-7 w-7" icon="h-3.5 w-3.5" />}
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">
                    {target ? (target.loose ? 'Loose money' : target.name) : '-'}
                  </span>
                  <span className="shrink-0 text-sm font-extrabold tabular-nums">
                    {target ? money(target.amount) : ''}
                  </span>
                </span>
                <span className={`mt-1 block text-xs ${isDark ? 'text-slate-400' : 'text-slate-400'}`}>
                  Tap to switch envelope ({pockets.length} available)
                </span>
              </span>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full shadow-sm ${
                  isDark ? 'bg-white/10 text-slate-300' : 'bg-white text-slate-500'
                }`}
              >
                <Glyph name="chevron-down" className="h-4 w-4" />
              </span>
            </button>

            <div className="grid grid-cols-4 gap-1">
              <DockButton icon="plus" label="Add" tone="emerald" isDark={isDark} onClick={() => target && setSheet({ mode: 'add', key: target.key })} />
              <DockButton icon="minus" label="Deduct" tone="rose" isDark={isDark} onClick={() => target && setSheet({ mode: 'deduct', key: target.key })} />
              <DockButton icon="swap" label="Move" tone="sky" isDark={isDark} onClick={() => target && setSheet({ mode: 'move', key: target.key })} />
              <DockButton icon="shield" label="Type & owner" tone="violet" isDark={isDark} onClick={() => target && setSheet({ mode: 'typeOwner', key: target.key })} />
            </div>

            <div>
              <p className={`mb-3 text-sm font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>Envelopes</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {pockets.map((p) => (
                  <EnvelopeTile
                    key={p.key}
                    p={p}
                    currency={currency}
                    hideAmounts={hideAmounts}
                    isDark={isDark}
                    selected={target?.key === p.key}
                    dim={Boolean(typeFilter && p.type !== typeFilter)}
                    onSelect={() => setTargetKey(p.key)}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => setSheet({ mode: 'envelope' })}
                  className={`flex h-32 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed transition active:scale-95 cursor-pointer ${
                    isDark
                      ? 'border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                      : 'border-slate-300 text-slate-500 hover:border-slate-400 hover:text-slate-700'
                  }`}
                >
                  <Glyph name="plus" className="h-6 w-6" />
                  <span className="text-xs font-semibold">New envelope</span>
                </button>
              </div>
            </div>

            {showHistory && (
              <div className={`border-t pt-4 ${isDark ? 'border-white/10' : 'border-slate-100'}`}>
                <p className={`mb-2.5 text-sm font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                  Transaction History
                </p>
                {mergedHistory.length === 0 ? (
                  <p className={`py-3 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    No transactions recorded for this wallet yet.
                  </p>
                ) : (
                  <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {mergedHistory.map((l) => (
                      <li key={l.id} className="flex items-center gap-3 text-sm">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${toneDot[l.tone]}`}>
                          <Glyph name={toneIcon[l.tone]} className="h-4 w-4" />
                        </span>
                        <span className={`min-w-0 flex-1 truncate ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                          {l.text}
                        </span>
                        <span className={`shrink-0 text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-400'}`}>
                          {new Date(l.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ·{' '}
                          {new Date(l.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {showSummary && wallets.length > 1 && (
        <div
          className={`rounded-3xl border p-4 shadow-sm sm:p-5 ${
            isDark ? 'border-white/10 bg-[#1f2430] text-white' : 'border-slate-200 bg-white text-slate-900'
          }`}
        >
          <p className={`mb-3 text-sm font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>Across all wallets</p>
          <div className={`flex h-2.5 gap-0.5 overflow-hidden rounded-full ${isDark ? 'bg-white/10' : 'bg-slate-100'}`}>
            {TYPE_KEYS.filter((k) => walletTotalsAll[k] > 0).map((k) => (
              <span
                key={k}
                className={`rounded-full ${TYPES[k].bar}`}
                style={{ width: `${(walletTotalsAll[k] / Math.max(grandTotal, 1)) * 100}%` }}
              />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {TYPE_KEYS.map((k) => (
              <div key={k}>
                <span className={`flex items-center gap-1.5 text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  <span className={`h-2 w-2 rounded-full ${TYPES[k].dot}`} />
                  {TYPES[k].label}
                </span>
                <span className="mt-0.5 block text-sm font-bold tabular-nums">{money(walletTotalsAll[k])}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {sheet?.mode === 'add' && sheet.key && (
        <AddForm wallets={wallets} initialKey={sheet.key} currency={currency} onSubmit={doAdd} onClose={() => setSheet(null)} />
      )}
      {sheet?.mode === 'deduct' && sheet.key && (
        <DeductForm wallets={wallets} initialKey={sheet.key} currency={currency} onSubmit={doDeduct} onClose={() => setSheet(null)} />
      )}
      {sheet?.mode === 'move' && sheet.key && (
        <MoveForm wallets={wallets} initialKey={sheet.key} currency={currency} onSubmit={doMove} onClose={() => setSheet(null)} />
      )}
      {sheet?.mode === 'typeOwner' && sheet.key && (
        <TypeOwnerForm
          wallets={wallets}
          initialKey={sheet.key}
          onSubmit={doTypeOwner}
          onDelete={doDeleteEnvelope}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.mode === 'envelope' && wallet && (
        <EnvelopeForm wallet={wallet} currency={currency} onSubmit={doNewEnvelope} onClose={() => setSheet(null)} />
      )}
      {sheet?.mode === 'wallet' && (
        <WalletForm currency={currency} onSubmit={doNewWallet} onClose={() => setSheet(null)} />
      )}

      {pickerOpen && wallet && (
        <EnvelopePickerSheet
          wallet={wallet}
          currency={currency}
          selectedKey={target?.key}
          onPick={(key) => {
            setTargetKey(key);
            setPickerOpen(false);
          }}
          onNew={() => {
            setPickerOpen(false);
            setSheet({ mode: 'envelope' });
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}

      {loansPopupOpen && wallet && (
        <WalletLoansSheet
          walletName={wallet.name}
          loans={walletLoans}
          currency={currency}
          isDark={isDark}
          onReturn={async (loan) => {
            await onReturnLoan?.(loan);
            if (walletLoans.length <= 1) setLoansPopupOpen(false);
          }}
          onClose={() => setLoansPopupOpen(false)}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-[1400] flex w-full max-w-sm -translate-x-1/2 items-center gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white shadow-2xl"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500">
            <Glyph name="check" className="h-3.5 w-3.5" />
          </span>
          <span className="min-w-0 flex-1 truncate">{toast.message}</span>
          <button
            type="button"
            onClick={undo}
            className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 font-semibold text-emerald-300 transition hover:bg-white/10"
          >
            <Glyph name="undo" className="h-4 w-4" />
            Undo
          </button>
        </div>
      )}
    </section>
  );
}
