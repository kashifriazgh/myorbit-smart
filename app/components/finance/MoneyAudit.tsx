'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Check,
  ChevronDown,
  Landmark,
  Smartphone,
  User,
} from 'lucide-react';

export type AuditWalletType = 'cash' | 'mobile' | 'bank' | 'virtual';

export type AuditHolder =
  | { kind: 'person'; name: string }
  | { kind: 'wallet'; walletId: string };

export interface AuditEnvelope {
  id: string;
  name: string;
  amount: number;
  holder?: AuditHolder;
  isDefault?: boolean;
}

export interface AuditWallet {
  id: string;
  name: string;
  type: AuditWalletType;
  holder?: AuditHolder;
  envelopes: AuditEnvelope[];
}

export interface AuditReceivable {
  id: string;
  person: string;
  amount: number;
}

type PlaceKind = 'bank' | 'mobile' | 'cash' | 'person' | 'unassigned';

interface AuditItem {
  id: string;
  wallet: string;
  name: string;
  amount: number;
  isDefault?: boolean;
}

interface AuditPlace {
  key: string;
  kind: PlaceKind;
  name: string;
  who?: string;
  total: number;
  items: AuditItem[];
}

const fmt = (n: number) => Math.round(Number(n || 0)).toLocaleString('en-PK');

const KINDS: Record<
  PlaceKind,
  {
    sub: string;
    lightTint: string;
    darkTint: string;
    hint: string;
    Icon: React.ComponentType<{ size?: number }>;
  }
> = {
  bank: {
    sub: 'Bank account',
    lightTint: 'bg-sky-50 text-sky-700',
    darkTint: 'bg-sky-500/15 text-sky-300',
    hint: 'Open your bank app and match this balance.',
    Icon: Landmark,
  },
  mobile: {
    sub: 'Mobile wallet',
    lightTint: 'bg-rose-50 text-rose-700',
    darkTint: 'bg-rose-500/15 text-rose-300',
    hint: 'Open the app and match this balance.',
    Icon: Smartphone,
  },
  cash: {
    sub: 'Cash in hand',
    lightTint: 'bg-emerald-50 text-emerald-700',
    darkTint: 'bg-emerald-500/15 text-emerald-300',
    hint: 'Count the cash you have.',
    Icon: Banknote,
  },
  person: {
    sub: 'Held by a person',
    lightTint: 'bg-violet-50 text-violet-700',
    darkTint: 'bg-violet-500/15 text-violet-300',
    hint: 'Confirm this amount with them.',
    Icon: User,
  },
  unassigned: {
    sub: 'No holder set',
    lightTint: 'bg-amber-50 text-amber-700',
    darkTint: 'bg-amber-500/15 text-amber-300',
    hint: 'Set a holder on this virtual wallet so you know where to look.',
    Icon: AlertTriangle,
  },
};

const UNASSIGNED: { key: string; kind: PlaceKind; name: string } = {
  key: 'unassigned',
  kind: 'unassigned',
  name: 'No holder set',
};

function walletPlace(w?: AuditWallet): { key: string; kind: PlaceKind; name: string } {
  if (!w || w.type === 'virtual') return UNASSIGNED;
  return { key: `w:${w.id}`, kind: w.type, name: w.name };
}

function resolvePlace(
  wallet: AuditWallet,
  envelope: AuditEnvelope,
  byId: Record<string, AuditWallet>
): { key: string; kind: PlaceKind; name: string; who?: string } {
  const h = envelope.holder ?? (wallet.type === 'virtual' ? wallet.holder : undefined);
  if (h?.kind === 'person' && h.name.trim()) {
    const clean = h.name.trim();
    return {
      key: `p:${clean.toLowerCase()}`,
      kind: 'person',
      name: `With ${clean}`,
      who: clean,
    };
  }
  if (h?.kind === 'wallet') {
    return walletPlace(byId[h.walletId]);
  }
  return walletPlace(wallet);
}

function buildPlaces(wallets: AuditWallet[]): AuditPlace[] {
  const byId = Object.fromEntries(wallets.map((w) => [w.id, w]));
  const map = new Map<string, AuditPlace>();

  wallets.forEach((w) => {
    w.envelopes.forEach((e) => {
      if (!e.amount || e.amount <= 0) return;
      const place = resolvePlace(w, e, byId);
      if (!map.has(place.key)) {
        map.set(place.key, { ...place, total: 0, items: [] });
      }
      const p = map.get(place.key)!;
      p.total += e.amount;
      p.items.push({
        id: `${w.id}-${e.id}`,
        wallet: w.name,
        name: e.name,
        amount: e.amount,
        isDefault: e.isDefault,
      });
    });
  });

  return Array.from(map.values()).sort((a, b) => b.total - a.total);
}

export function MoneyAudit({
  wallets,
  receivables = [],
  currency = 'PKR',
  isDark = true,
}: {
  wallets: AuditWallet[];
  receivables?: AuditReceivable[];
  currency?: string;
  isDark?: boolean;
}) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const places = useMemo(() => buildPlaces(wallets), [wallets]);
  const total = places.reduce((s, p) => s + p.total, 0);
  const checkedCount = places.filter((p) => checked[p.key]).length;
  const recoverTotal = receivables.reduce((s, r) => s + r.amount, 0);

  const toggle = (
    setter: React.Dispatch<React.SetStateAction<Record<string, boolean>>>,
    key: string
  ) => setter((s) => ({ ...s, [key]: !s[key] }));

  return (
    <div className="mx-auto w-full max-w-md space-y-3">
      {/* Title */}
      <div>
        <h2 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
          Where my money is
        </h2>
        <p className={`text-[13px] ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
          You should have this money at these places. Check them one by one.
        </p>
      </div>

      {/* Summary */}
      <div
        className={`rounded-2xl border px-4 py-3.5 shadow-sm ${
          isDark ? 'border-white/10 bg-[#1f2430]' : 'border-gray-200 bg-white'
        }`}
      >
        <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>Total to find</p>
        <p className={`mt-0.5 text-2xl font-bold tabular-nums ${isDark ? 'text-white' : 'text-gray-900'}`}>
          {fmt(total)}{' '}
          <span className={`text-sm font-normal ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
            {currency}
          </span>
        </p>
      </div>

      {/* Places */}
      <div className="flex items-center justify-between pt-1">
        <p
          className={`text-xs font-semibold uppercase tracking-wide ${
            isDark ? 'text-slate-400' : 'text-gray-500'
          }`}
        >
          Places to check
        </p>
        <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-gray-400'}`}>
          {checkedCount} of {places.length} checked
        </p>
      </div>

      {places.length === 0 ? (
        <div
          className={`rounded-2xl border px-4 py-6 text-center text-xs ${
            isDark
              ? 'border-white/10 bg-[#1f2430] text-slate-400'
              : 'border-gray-200 bg-white text-gray-500'
          }`}
        >
          No wallet balances to audit yet.
        </div>
      ) : (
        places.map((p) => {
          const k = KINDS[p.kind];
          const KindIcon = k.Icon;
          const isOpen = !!open[p.key];
          const isChecked = !!checked[p.key];
          const showEnvelopesList =
            p.items.length > 1 || p.items.some((i) => !i.isDefault || i.wallet !== p.name);

          return (
            <div
              key={p.key}
              className={`rounded-2xl border shadow-sm transition-colors ${
                isChecked
                  ? isDark
                    ? 'border-emerald-500/40 bg-emerald-950/30'
                    : 'border-emerald-200 bg-emerald-50'
                  : isDark
                  ? 'border-white/10 bg-[#1f2430]'
                  : 'border-gray-200 bg-white'
              }`}
            >
              <button
                type="button"
                onClick={() => toggle(setOpen, p.key)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-3 px-3.5 py-3 text-left cursor-pointer"
              >
                <span
                  className={`flex h-9 w-9 flex-none items-center justify-center rounded-full ${
                    isDark ? k.darkTint : k.lightTint
                  }`}
                >
                  <KindIcon size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={`block truncate text-[15px] font-semibold ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}
                  >
                    {p.name}
                  </span>
                  <span className={`block text-xs ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                    {k.sub}
                    {isChecked && (
                      <span className={isDark ? 'text-emerald-400' : 'text-emerald-700'}>
                        {' '}
                        · Checked
                      </span>
                    )}
                  </span>
                </span>
                <span className="text-right shrink-0">
                  <span
                    className={`block text-[15px] font-semibold tabular-nums ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}
                  >
                    {fmt(p.total)}
                  </span>
                  {showEnvelopesList && (
                    <span className={`block text-xs ${isDark ? 'text-slate-400' : 'text-gray-400'}`}>
                      {p.items.length} {p.items.length > 1 ? 'envelopes' : 'item'}
                    </span>
                  )}
                </span>
                <span
                  className={`transition-transform ${isOpen ? 'rotate-180' : ''} ${
                    isDark ? 'text-slate-400' : 'text-gray-400'
                  }`}
                >
                  <ChevronDown size={16} />
                </span>
              </button>

              {isOpen && (
                <div
                  className={`border-t px-3.5 pb-3 pt-2.5 ${
                    isDark ? 'border-white/10' : 'border-gray-100'
                  }`}
                >
                  {showEnvelopesList && (
                    <ul className="space-y-2 mb-3">
                      {p.items.map((i) => (
                        <li key={i.id} className="flex items-center justify-between gap-2">
                          <span className="min-w-0 flex-1">
                            <span
                              className={`block truncate text-sm ${
                                isDark ? 'text-slate-200' : 'text-gray-900'
                              }`}
                            >
                              {i.name}
                            </span>
                            {i.wallet !== p.name && (
                              <span
                                className={`block truncate text-xs ${
                                  isDark ? 'text-slate-400' : 'text-gray-500'
                                }`}
                              >
                                from {i.wallet}
                              </span>
                            )}
                          </span>
                          <span
                            className={`shrink-0 text-sm font-semibold tabular-nums ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}
                          >
                            {fmt(i.amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                    {p.kind === 'person' ? `Confirm ${fmt(p.total)} with ${p.who}.` : k.hint}
                  </p>

                  {p.kind !== 'unassigned' && (
                    <button
                      type="button"
                      onClick={() => toggle(setChecked, p.key)}
                      className={`mt-2.5 flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium transition active:scale-95 cursor-pointer ${
                        isChecked
                          ? isDark
                            ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : 'border border-emerald-300 bg-white text-emerald-700'
                          : 'bg-emerald-600 text-white hover:bg-emerald-500'
                      }`}
                    >
                      <Check size={14} strokeWidth={2.5} />
                      {isChecked ? 'Checked · Undo' : 'I checked this'}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}

      {/* To recover */}
      {receivables.length > 0 && (
        <div
          className={`rounded-2xl border px-3.5 py-3 shadow-sm ${
            isDark ? 'border-white/10 bg-[#1f2430]' : 'border-gray-200 bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-[15px] font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                To recover
              </p>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                Loans you gave, from {receivables.length}{' '}
                {receivables.length > 1 ? 'people' : 'person'}
              </p>
            </div>
            <p className={`text-[15px] font-semibold tabular-nums ${isDark ? 'text-white' : 'text-gray-900'}`}>
              {fmt(recoverTotal)}
            </p>
          </div>
          <ul
            className={`mt-2.5 space-y-1.5 border-t pt-2.5 ${
              isDark ? 'border-white/10' : 'border-gray-100'
            }`}
          >
            {receivables.map((r) => (
              <li key={r.id} className="flex items-center justify-between text-sm">
                <span className={isDark ? 'text-slate-300' : 'text-gray-700'}>{r.person}</span>
                <span className={`font-semibold tabular-nums ${isDark ? 'text-white' : 'text-gray-900'}`}>
                  {fmt(r.amount)}
                </span>
              </li>
            ))}
          </ul>
          <p className={`mt-2 text-xs ${isDark ? 'text-slate-400' : 'text-gray-400'}`}>
            Not counted in the total above, because it is with others.
          </p>
        </div>
      )}
    </div>
  );
}
