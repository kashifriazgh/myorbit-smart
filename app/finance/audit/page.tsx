'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/app/lib/firebase';
import { useAuth } from '@/app/lib/context/userContext';
import { useCustomTheme } from '@/app/lib/context/themeContext';
import type {
  Bank,
  CustomPaymentHead,
  LoanRecord,
  TotalCashSnapshot,
  WalletAllocation,
} from '@/app/lib/interface';
import {
  MoneyAudit,
  type AuditEnvelope,
  type AuditHolder,
  type AuditReceivable,
  type AuditWallet,
  type AuditWalletType,
} from '@/app/components/finance/MoneyAudit';

function parseHolder(
  holderName?: string,
  parentWalletKey?: string
): AuditHolder | undefined {
  const clean = holderName?.trim();
  if (clean && clean.toLowerCase() !== 'me') {
    return { kind: 'person', name: clean };
  }
  if (parentWalletKey) {
    return { kind: 'wallet', walletId: parentWalletKey };
  }
  return undefined;
}

function buildEnvelopes(
  walletId: string,
  walletName: string,
  totalAmount: number,
  allocations?: WalletAllocation[]
): AuditEnvelope[] {
  if (!totalAmount || totalAmount <= 0) return [];
  if (!allocations || allocations.length === 0) {
    return [{ id: 'main', name: walletName, amount: totalAmount, isDefault: true }];
  }

  const customEnvs: AuditEnvelope[] = [];
  let allocated = 0;
  let defaultName = walletName;
  let defaultHolder: AuditHolder | undefined;

  allocations.forEach((a, idx) => {
    const isDefault =
      a.id?.startsWith('default_') ||
      (a.purpose && a.purpose.toLowerCase() === walletName.toLowerCase());
    const amt = Math.max(0, Number(a.amount) || 0);
    const holder = parseHolder(a.holderName);

    if (isDefault) {
      defaultName = a.purpose || walletName;
      defaultHolder = holder;
    } else if (amt > 0) {
      allocated += amt;
      customEnvs.push({
        id: a.id || `env_${idx}`,
        name: a.purpose || `Envelope ${idx + 1}`,
        amount: amt,
        holder,
        isDefault: false,
      });
    }
  });

  const defaultBal = Math.max(0, totalAmount - allocated);
  const result: AuditEnvelope[] = [];
  if (defaultBal > 0) {
    result.push({
      id: `default_${walletId}`,
      name: defaultName,
      amount: defaultBal,
      holder: defaultHolder,
      isDefault: true,
    });
  }
  return [...result, ...customEnvs];
}

export default function MoneyAuditPage() {
  const { user, loading: authLoading } = useAuth();
  const { theme } = useCustomTheme();
  const isDark = theme?.mode === 'dark';

  const [snapshot, setSnapshot] = useState<TotalCashSnapshot | null>(null);
  const [banksList, setBanksList] = useState<Bank[]>([]);
  const [customHeadsList, setCustomHeadsList] = useState<CustomPaymentHead[]>([]);
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    const uid = user.uid;
    const unsubSnap = onSnapshot(
      query(collection(db, 'totalCashSnapshots'), where('userId', '==', uid)),
      (snap) => {
        if (!snap.empty) {
          setSnapshot(snap.docs[0].data() as TotalCashSnapshot);
        }
        setLoading(false);
      },
      () => setLoading(false)
    );

    const unsubBanks = onSnapshot(
      query(collection(db, 'banks'), where('userId', '==', uid)),
      (snap) => setBanksList(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Bank) })))
    );

    const unsubCustom = onSnapshot(
      query(collection(db, 'customPaymentHeads'), where('userId', '==', uid)),
      (snap) =>
        setCustomHeadsList(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as CustomPaymentHead) }))
        )
    );

    const unsubLoans = onSnapshot(
      query(collection(db, 'loans'), where('userId', '==', uid)),
      (snap) =>
        setLoans(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LoanRecord, 'id'>) })))
    );

    return () => {
      unsubSnap();
      unsubBanks();
      unsubCustom();
      unsubLoans();
    };
  }, [user?.uid, authLoading]);

  const auditWallets: AuditWallet[] = useMemo(() => {
    if (!snapshot?.sources) return [];
    const list: AuditWallet[] = [];
    const ownership = snapshot.sourceOwnership || {};

    const BUILTIN_META: Record<string, { name: string; type: AuditWalletType }> = {
      in_hand: { name: 'Cash in Hand', type: 'cash' },
      easypaisa: { name: 'Easypaisa', type: 'mobile' },
      jazzcash: { name: 'JazzCash', type: 'mobile' },
      other: { name: 'Personal Spending', type: 'cash' },
    };

    const pushBuiltIn = (id: string, name: string, type: AuditWalletType, amount: number) => {
      if (ownership[id]?.parentWalletKey) return;
      const o = ownership[id];
      list.push({
        id,
        name,
        type,
        envelopes: buildEnvelopes(id, name, amount, o?.allocations),
      });
    };

    // 1. All numeric top-level sources (in_hand, easypaisa, jazzcash, other, and any extra numeric keys)
    Object.entries(snapshot.sources).forEach(([key, val]) => {
      if (key === 'bank' || key === 'custom' || typeof val !== 'number') return;
      const meta = BUILTIN_META[key] || { name: key, type: 'cash' as AuditWalletType };
      pushBuiltIn(key, meta.name, meta.type, val);
    });

    // 2. Bank wallets
    const bankNames = new Set<string>();
    if (snapshot.sources.bank && typeof snapshot.sources.bank === 'object') {
      Object.keys(snapshot.sources.bank).forEach((b) => bankNames.add(b));
    }
    banksList.forEach((b) => bankNames.add(b.name));

    Array.from(bankNames)
      .sort()
      .forEach((bName) => {
        const key = `bank:${bName}`;
        const o = ownership[key];
        if (o?.parentWalletKey) return;
        const amt = snapshot.sources.bank?.[bName] ?? 0;
        list.push({
          id: key,
          name: bName,
          type: 'bank',
          envelopes: buildEnvelopes(key, bName, amt, o?.allocations),
        });
      });

    // 3. Custom / Virtual wallets
    const customNames = new Set<string>();
    if (snapshot.sources.custom && typeof snapshot.sources.custom === 'object') {
      Object.keys(snapshot.sources.custom).forEach((c) => customNames.add(c));
    }
    customHeadsList.forEach((c) => customNames.add(c.name));

    Array.from(customNames)
      .sort()
      .forEach((cName) => {
        const key = `custom:${cName}`;
        const o = ownership[key];
        if (o?.parentWalletKey) return;
        const amt = snapshot.sources.custom?.[cName] ?? 0;
        const isVirtual = Boolean(o?.isVirtual);
        const type: AuditWalletType = isVirtual ? 'virtual' : 'cash';
        const holder = isVirtual ? parseHolder(o?.holderName) : undefined;

        list.push({
          id: key,
          name: cName,
          type,
          holder,
          envelopes: buildEnvelopes(key, cName, amt, o?.allocations),
        });
      });

    return list;
  }, [snapshot, banksList, customHeadsList]);

  const receivables: AuditReceivable[] = useMemo(() => {
    return loans
      .filter((l) => !l.isSettled && l.type === 'lend')
      .map((l) => ({
        id: l.id || l.counterparty,
        person: l.counterparty || 'Unknown',
        amount: Math.max(0, (Number(l.amount) || 0) - (Number(l.paidAmount) || 0)),
      }))
      .filter((r) => r.amount > 0);
  }, [loans]);

  return (
    <div
      className={`min-h-screen px-4 py-5 sm:py-8 transition-colors ${
        isDark ? 'bg-[#12161f] text-white' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <div className="mx-auto w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
              isDark
                ? 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </Link>

          <Link
            href="/finance/wallets"
            className={`text-xs font-semibold hover:underline ${
              isDark ? 'text-emerald-400' : 'text-emerald-700'
            }`}
          >
            Manage wallets →
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3 animate-pulse">
            <div className={`h-20 rounded-2xl ${isDark ? 'bg-white/5' : 'bg-slate-200'}`} />
            <div className={`h-16 rounded-2xl ${isDark ? 'bg-white/5' : 'bg-slate-200'}`} />
            <div className={`h-16 rounded-2xl ${isDark ? 'bg-white/5' : 'bg-slate-200'}`} />
          </div>
        ) : (
          <MoneyAudit wallets={auditWallets} receivables={receivables} isDark={isDark} />
        )}
      </div>
    </div>
  );
}
