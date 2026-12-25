'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Lock,
  Unlock,
  Minus,
  Plus,
  Check,
  Save,
  RotateCcw,
  Calendar,
  Sparkles,
  AlertTriangle,
  Wallet as WalletIcon,
  Receipt,
  ListChecks,
  Search,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from '@/app/lib/firebase';
import { useAuth } from '@/app/lib/context/userContext';
import { useCustomTheme } from '@/app/lib/context/themeContext';
import { PAKISTANI_EXPENSE_CATEGORIES } from '@/app/lib/constant';
import type {
  Bank,
  CustomPaymentHead,
  Expenditure,
  PlannedExpense,
  TotalCashSnapshot,
} from '@/app/lib/interface';
import { computeTotalAmount } from './TotalCashSnapshot';
import CreateWalletModal, {
  type CreateWalletPayload,
} from './TotalCashSnapshot/CreateWalletModal';

const num = (v: unknown) => Number(v) || 0;
const fmt = (n: number) => 'Rs ' + Math.round(num(n)).toLocaleString('en-PK');

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const LEVELS = [30000, 50000, 75000, 100000, 150000, 200000, 300000];

interface AllocatableExpense {
  id: string;
  docId: string;
  sourceCollection: 'plannedExpenses' | 'expenditures';
  title: string;
  category: string;
  expenseValue: number; // actual expense value (e.g. 1500 for internet)
  tag: 'Recurring' | 'This Month' | 'Event-Based' | 'Yearly' | 'Wish List';
  isEssential: boolean;
  isWant: boolean;
  isPaid: boolean; // fully paid expenses are hidden when budgeting the current month
}

interface AllocatableWallet {
  id: string;
  name: string;
  type: string;
  currentBalance: number;
  isSavingsLike: boolean;
}

interface SavedBudgetDoc {
  monthKey: string;
  budgetAmount: number;
  isManualBudget: boolean;
  selectedExpenseIds: string[];
  selectedWalletIds?: string[];
  allocations: Record<string, number>;
  followable: boolean;
}

type TabKey = 'expenses' | 'wallets' | 'review';
type ExpFilter = 'all' | 'essential' | 'want' | 'other';

/** A record counts as paid when its status says so, or when the paid amount covers the expense. */
function isPaidRecord(d: Record<string, unknown>): boolean {
  const status = String(d.paymentStatus ?? d.status ?? '').toLowerCase();
  if (['paid', 'completed', 'settled', 'done'].includes(status)) return true;
  if (d.isPaid === true || d.paid === true) return true;
  const expected = Number(d.expectedAmount ?? d.amount ?? 0);
  const paid = Number(d.actualPaidAmount ?? d.paidAmount ?? 0);
  return expected > 0 && paid >= expected;
}

function getDefaultTargetMonthKey(): { monthKey: string; isNextMonthSuggested: boolean } {
  const now = new Date();
  const day = now.getDate();
  if (day >= 23) {
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const key = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
    return { monthKey: key, isNextMonthSuggested: true };
  }
  const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return { monthKey: key, isNextMonthSuggested: false };
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${MONTH_NAMES[m - 1] ?? ''} ${y}`;
}

// Only allow current month (0) and next month (1)
function getSelectableMonths(): { key: string; label: string; isCurrent: boolean }[] {
  const now = new Date();
  return [0, 1].map((offset) => {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return {
      key,
      label: formatMonthLabel(key),
      isCurrent: offset === 0,
    };
  });
}

const BAR_TONES = {
  teal: 'bg-teal-500',
  emerald: 'bg-emerald-500',
  rose: 'bg-rose-500',
  amber: 'bg-amber-500',
};

const AVATAR_LIGHT = [
  'bg-teal-100 text-teal-700',
  'bg-violet-100 text-violet-700',
  'bg-amber-100 text-amber-800',
  'bg-sky-100 text-sky-700',
  'bg-rose-100 text-rose-700',
  'bg-emerald-100 text-emerald-700',
];
const AVATAR_DARK = [
  'bg-teal-500/15 text-teal-300',
  'bg-violet-500/15 text-violet-300',
  'bg-amber-500/15 text-amber-300',
  'bg-sky-500/15 text-sky-300',
  'bg-rose-500/15 text-rose-300',
  'bg-emerald-500/15 text-emerald-300',
];
const avatarIndex = (seed: string) =>
  [...seed].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_LIGHT.length;

/** ring that fills as the budget gets allocated */
function Donut({ pct, over }: { pct: number; over: boolean }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const shown = Math.min(100, Math.max(0, pct));
  return (
    <div className="relative h-24 w-24 shrink-0">
      <svg width="96" height="96" viewBox="0 0 96 96" className="-rotate-90" aria-hidden="true">
        <circle cx="48" cy="48" r={r} fill="none" stroke="currentColor" strokeWidth="9" className="text-white/10" />
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="9"
          strokeLinecap="round"
          className={over ? 'text-rose-400' : shown >= 100 ? 'text-emerald-400' : 'text-teal-400'}
          strokeDasharray={c}
          strokeDashoffset={c - (c * shown) / 100}
          style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-extrabold tabular-nums leading-none">{pct}%</span>
        <span className="mt-0.5 text-[10px] text-slate-400">assigned</span>
      </div>
    </div>
  );
}

export default function BudgetPlanner() {
  const { user, loading: authLoading } = useAuth();
  const { theme } = useCustomTheme();
  const isDark = theme?.mode === 'dark';

  const defaultMonthInfo = useMemo(() => getDefaultTargetMonthKey(), []);
  const monthOptions = useMemo(() => getSelectableMonths(), []);

  const [targetMonth, setTargetMonth] = useState<string>(defaultMonthInfo.monthKey);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Income & Budget Restriction Mode
  const [fetchedIncome, setFetchedIncome] = useState<number>(0);
  const [budgetInput, setBudgetInput] = useState<string>('');
  const [isBudgetLocked, setIsBudgetLocked] = useState<boolean>(true);
  const [isManualBudget, setIsManualBudget] = useState<boolean>(false);

  // Real Expenses & Wallets fetched from Firestore
  const [snapshot, setSnapshot] = useState<TotalCashSnapshot | null>(null);
  const [availableExpenses, setAvailableExpenses] = useState<AllocatableExpense[]>([]);
  const [availableWallets, setAvailableWallets] = useState<AllocatableWallet[]>([]);
  const [selectedExpenseIds, setSelectedExpenseIds] = useState<string[]>([]);
  const [selectedWalletIds, setSelectedWalletIds] = useState<string[]>([]);

  // UI state
  const [activeTab, setActiveTab] = useState<TabKey>('expenses');
  const [expFilter, setExpFilter] = useState<ExpFilter>('all');
  const [expSearch, setExpSearch] = useState('');
  const [showNotIncluded, setShowNotIncluded] = useState<boolean>(false);

  // Quick-Create Expense sheet
  const [showCreateExpense, setShowCreateExpense] = useState<boolean>(false);
  const [newExpTitle, setNewExpTitle] = useState('');
  const [newExpAmount, setNewExpAmount] = useState('');
  const [newExpCategory, setNewExpCategory] = useState<string>(
    PAKISTANI_EXPENSE_CATEGORIES?.[0] || 'House rent'
  );
  const [creatingExp, setCreatingExp] = useState(false);

  // Create Wallet modal
  const [openCreateWallet, setOpenCreateWallet] = useState(false);
  const [creatingWallet, setCreatingWallet] = useState(false);

  // Allocations map: itemId -> allocated Rs amount
  const [allocations, setAllocations] = useState<Record<string, number>>({});
  const [followable, setFollowable] = useState<boolean>(false);

  const isCurrentMonth = monthOptions.find((m) => m.key === targetMonth)?.isCurrent ?? false;

  // Fetch income, real expenses, real wallets, and saved budget for targetMonth
  const loadBudgetData = useCallback(async () => {
    if (authLoading) return;
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSaveMessage(null);

    try {
      const [targetYear, targetMonthNum] = targetMonth.split('-').map(Number);
      const targetMonthIdx = targetMonthNum - 1;
      const targetIsCurrent = targetMonth === monthOptions[0].key;

      const [snapIncome, snapPlanned, snapExp, snapDoc, snapBanks, snapHeads, savedSnap] =
        await Promise.all([
          getDocs(query(collection(db, 'incomeSources'), where('userId', '==', user.uid))),
          getDocs(query(collection(db, 'plannedExpenses'), where('userId', '==', user.uid))),
          getDocs(query(collection(db, 'expenditures'), where('userId', '==', user.uid))),
          getDoc(doc(db, 'totalCashSnapshots', user.uid)),
          getDocs(query(collection(db, 'banks'), where('userId', '==', user.uid))),
          getDocs(query(collection(db, 'customPaymentHeads'), where('userId', '==', user.uid))),
          getDoc(doc(db, 'monthlyBudgets', `${user.uid}_${targetMonth}`)),
        ]);

      // 1. Monthly Income
      let monthlyIncomeSum = 0;
      snapIncome.forEach((d) => {
        const inc = d.data();
        const amt = Number(inc.currentAmount || inc.amount || inc.initialAmount || 0);
        const freq = inc.frequency || 'monthly';
        const type = inc.type;

        if (freq === 'monthly') monthlyIncomeSum += amt;
        else if (freq === 'weekly') monthlyIncomeSum += amt * 4.33;
        else if (freq === 'daily') monthlyIncomeSum += amt * 30;
        else if (freq === 'yearly') monthlyIncomeSum += amt / 12;
        else if (freq === 'one_time' || type === 'one-time') {
          if (inc.expectedDate) {
            const dObj =
              inc.expectedDate instanceof Timestamp
                ? inc.expectedDate.toDate()
                : new Date(inc.expectedDate as string | number | Date);
            if (
              !isNaN(dObj.getTime()) &&
              dObj.getFullYear() === targetYear &&
              dObj.getMonth() === targetMonthIdx
            ) {
              monthlyIncomeSum += amt;
            }
          } else {
            monthlyIncomeSum += amt;
          }
        } else {
          monthlyIncomeSum += amt;
        }
      });
      const roundedIncome = Math.round(monthlyIncomeSum);
      setFetchedIncome(roundedIncome);

      // 2. Real Expenses (recurring, target month, annual/event-based, wish list)
      const collectedExpenses: AllocatableExpense[] = [];

      snapPlanned.forEach((d) => {
        const p = d.data() as PlannedExpense;
        const amt = Math.round(Number(p.expectedAmount) || 0);
        if (amt <= 0) return;

        const isEventBased = p.expenseType === 'event_based';
        const isYearly = p.recurrence === 'yearly' || p.frequency === 'yearly';
        const isGlobalWish =
          p.expenseType === 'wish_list' || p.priority === 'wish_list' || p.isGlobal;
        const isRecurring =
          p.expenseType === 'recurring' ||
          (p.recurrence && p.recurrence !== 'one_time' && !isYearly);

        let matchesMonth = false;
        if (p.dueDate) {
          const dt = p.dueDate instanceof Timestamp ? p.dueDate.toDate() : new Date(p.dueDate);
          if (
            !isNaN(dt.getTime()) &&
            dt.getFullYear() === targetYear &&
            dt.getMonth() === targetMonthIdx
          ) {
            matchesMonth = true;
          }
        }

        if (isRecurring || matchesMonth || isEventBased || isYearly || isGlobalWish) {
          const expenseVal = isYearly
            ? Math.round(amt / 12)
            : p.recurrence === 'weekly' || p.frequency === 'weekly'
            ? Math.round(amt * 4.33)
            : p.recurrence === 'daily' || p.frequency === 'daily'
            ? Math.round(amt * 30)
            : amt;

          const tag: AllocatableExpense['tag'] = isEventBased
            ? 'Event-Based'
            : isYearly
            ? 'Yearly'
            : isGlobalWish
            ? 'Wish List'
            : isRecurring
            ? 'Recurring'
            : 'This Month';

          const catLower = (p.category || '').toLowerCase();
          collectedExpenses.push({
            id: `plan_${d.id}`,
            docId: d.id,
            sourceCollection: 'plannedExpenses',
            title: p.title,
            category: p.category || 'Other expenses',
            expenseValue: expenseVal,
            tag,
            isEssential:
              p.priority === 'essential' ||
              /rent|grocer|food|electric|utilit|health|transport|education/.test(catLower),
            isWant:
              p.priority === 'lifestyle' ||
              p.priority === 'wish_list' ||
              /entertain|shopping|clothing/.test(catLower),
            isPaid: isPaidRecord(p as unknown as Record<string, unknown>),
          });
        }
      });

      snapExp.forEach((d) => {
        const e = d.data() as Expenditure;
        const amt = Math.round(Number(e.amount) || 0);
        if (amt <= 0) return;

        const isRecurring = e.type === 'recurring';
        let matchesMonth = false;
        if (e.dueDate) {
          const dt = e.dueDate instanceof Timestamp ? e.dueDate.toDate() : new Date(e.dueDate);
          if (
            !isNaN(dt.getTime()) &&
            dt.getFullYear() === targetYear &&
            dt.getMonth() === targetMonthIdx
          ) {
            matchesMonth = true;
          }
        }

        if (isRecurring || matchesMonth) {
          const expenseVal =
            e.frequency === 'weekly'
              ? Math.round(amt * 4.33)
              : e.frequency === 'daily'
              ? Math.round(amt * 30)
              : amt;

          collectedExpenses.push({
            id: `exp_${d.id}`,
            docId: d.id,
            sourceCollection: 'expenditures',
            title: e.title,
            category: e.category || 'Expense',
            expenseValue: expenseVal,
            tag: isRecurring ? 'Recurring' : 'This Month',
            isEssential: /rent|food|utilit|health|transport/.test((e.category || '').toLowerCase()),
            isWant: /entertain|shopping|clothing/.test((e.category || '').toLowerCase()),
            isPaid: isPaidRecord(e as unknown as Record<string, unknown>),
          });
        }
      });

      setAvailableExpenses(collectedExpenses);

      // 3. Real Wallets from totalCashSnapshots + banks + customPaymentHeads
      const snapData = snapDoc.exists() ? (snapDoc.data() as TotalCashSnapshot) : null;
      setSnapshot(snapData);

      const collectedWallets: AllocatableWallet[] = [
        {
          id: 'wallet_in_hand',
          name: 'Cash in Hand',
          type: 'cash',
          currentBalance: snapData?.sources?.in_hand ?? 0,
          isSavingsLike: false,
        },
        {
          id: 'wallet_easypaisa',
          name: 'Easypaisa',
          type: 'mobile_wallet',
          currentBalance: snapData?.sources?.easypaisa ?? 0,
          isSavingsLike: false,
        },
        {
          id: 'wallet_jazzcash',
          name: 'JazzCash',
          type: 'mobile_wallet',
          currentBalance: snapData?.sources?.jazzcash ?? 0,
          isSavingsLike: false,
        },
        {
          id: 'wallet_other',
          name: 'Personal Spending',
          type: 'cash',
          currentBalance: snapData?.sources?.other ?? 0,
          isSavingsLike: false,
        },
      ];

      const bankNames = new Set<string>(Object.keys(snapData?.sources?.bank || {}));
      snapBanks.docs.forEach((d) => {
        const b = d.data() as Bank;
        if (b.name) bankNames.add(b.name);
      });
      Array.from(bankNames)
        .sort()
        .forEach((bName) => {
          collectedWallets.push({
            id: `wallet_bank:${bName}`,
            name: bName,
            type: 'bank',
            currentBalance: snapData?.sources?.bank?.[bName] ?? 0,
            isSavingsLike: /saving|emergency|fund/i.test(bName),
          });
        });

      const customNames = new Set<string>(Object.keys(snapData?.sources?.custom || {}));
      snapHeads.docs.forEach((d) => {
        const c = d.data() as CustomPaymentHead;
        if (c.name) customNames.add(c.name);
      });
      Array.from(customNames)
        .sort()
        .forEach((cName) => {
          const own = snapData?.sourceOwnership?.[`custom:${cName}`];
          collectedWallets.push({
            id: `wallet_custom:${cName}`,
            name: cName,
            type: own?.isVirtual ? 'virtual' : 'custom',
            currentBalance: snapData?.sources?.custom?.[cName] ?? 0,
            isSavingsLike:
              Boolean(own?.isVirtual) ||
              /saving|emergency|qurbani|wedding|fund|goal/i.test(`${cName} ${own?.purpose || ''}`),
          });
        });

      setAvailableWallets(collectedWallets);

      // 4. Load saved budget if exists; otherwise default to fetchedIncome + existing expenses
      if (savedSnap.exists()) {
        const saved = savedSnap.data() as SavedBudgetDoc;
        const useManual = Boolean(saved.isManualBudget);
        setIsManualBudget(useManual);
        setBudgetInput(
          String(useManual ? saved.budgetAmount : roundedIncome || saved.budgetAmount || 0)
        );
        setSelectedExpenseIds(
          Array.isArray(saved.selectedExpenseIds)
            ? saved.selectedExpenseIds
            : collectedExpenses.filter((c) => !(targetIsCurrent && c.isPaid)).map((c) => c.id)
        );
        setSelectedWalletIds(
          Array.isArray(saved.selectedWalletIds) ? saved.selectedWalletIds : []
        );
        setAllocations(saved.allocations || {});
        setFollowable(Boolean(saved.followable));
      } else {
        setIsManualBudget(false);
        setBudgetInput(String(roundedIncome));
        // paid expenses are not part of a fresh current-month budget
        setSelectedExpenseIds(
          collectedExpenses.filter((c) => !(targetIsCurrent && c.isPaid)).map((c) => c.id)
        );
        setSelectedWalletIds([]);
        const initialAlloc: Record<string, number> = {};
        collectedExpenses.forEach((c) => {
          initialAlloc[c.id] = c.expenseValue;
        });
        setAllocations(initialAlloc);
        setFollowable(false);
      }
      setIsBudgetLocked(true);
    } catch (err) {
      console.error('Error loading budget data:', err);
      setErrorMsg('Unable to load your budget data right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [authLoading, user?.uid, targetMonth, monthOptions]);

  useEffect(() => {
    loadBudgetData();
  }, [loadBudgetData]);

  // Derived totals
  const budgetTotal = Math.max(0, num(budgetInput));

  // current month: paid expenses are left out; next month: nothing is restricted
  const candidateExpenses = useMemo(
    () => availableExpenses.filter((e) => !(isCurrentMonth && e.isPaid)),
    [availableExpenses, isCurrentMonth]
  );
  const hiddenPaidCount = availableExpenses.length - candidateExpenses.length;

  const selectedExpenses = useMemo(
    () => candidateExpenses.filter((e) => selectedExpenseIds.includes(e.id)),
    [candidateExpenses, selectedExpenseIds]
  );
  const notIncludedExpenses = useMemo(
    () => candidateExpenses.filter((e) => !selectedExpenseIds.includes(e.id)),
    [candidateExpenses, selectedExpenseIds]
  );
  const selectedWallets = useMemo(
    () => availableWallets.filter((w) => selectedWalletIds.includes(w.id)),
    [availableWallets, selectedWalletIds]
  );
  const notIncludedWallets = useMemo(
    () => availableWallets.filter((w) => !selectedWalletIds.includes(w.id)),
    [availableWallets, selectedWalletIds]
  );

  const expensesAllocated = selectedExpenses.reduce((s, e) => s + num(allocations[e.id]), 0);
  const walletsAllocated = selectedWallets.reduce((s, w) => s + num(allocations[w.id]), 0);
  const totalAllocated = expensesAllocated + walletsAllocated;
  const unallocated = budgetTotal - totalAllocated;
  const isOverBudget = budgetTotal > 0 && unallocated < 0;
  const walletsPct = budgetTotal > 0 ? Math.round((walletsAllocated / budgetTotal) * 100) : 0;
  const allocatedPct = budgetTotal > 0 ? Math.round((totalAllocated / budgetTotal) * 100) : 0;

  const wantsAllocated = selectedExpenses
    .filter((e) => e.isWant)
    .reduce((s, e) => s + num(allocations[e.id]), 0);

  const checks: [string, boolean][] = [
    [
      'Essential expenses are included in allocation',
      selectedExpenses.some((e) => e.isEssential && num(allocations[e.id]) > 0),
    ],
    [
      'Wallet / savings allocations are included',
      selectedWallets.some((w) => num(allocations[w.id]) > 0),
    ],
    [
      'Wallet / savings share is realistic (5 to 30% of budget)',
      budgetTotal > 0 && walletsAllocated / budgetTotal >= 0.05 && walletsAllocated / budgetTotal <= 0.3,
    ],
    [
      'Wants stay under 15% of budget',
      budgetTotal > 0 && wantsAllocated / budgetTotal <= 0.15,
    ],
  ];

  const toggleExpenseSelection = (id: string) => {
    setSelectedExpenseIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      const exp = availableExpenses.find((e) => e.id === id);
      if (exp && allocations[id] === undefined) {
        setAllocations((cur) => ({ ...cur, [id]: exp.expenseValue }));
      }
      return [...prev, id];
    });
  };

  const toggleWalletSelection = (id: string) => {
    setSelectedWalletIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const setItemAllocation = (id: string, nextValue: number) => {
    const safe = Math.max(0, Math.round(nextValue));
    setAllocations((prev) => ({ ...prev, [id]: safe }));
    if (saveMessage) setSaveMessage(null);
  };

  const stepItemAllocation = (id: string, delta: number) => {
    setItemAllocation(id, num(allocations[id]) + delta);
  };

  const applyBudgetPreset = (level: number) => {
    if (isBudgetLocked) return;
    setBudgetInput(String(level));
    setIsManualBudget(true);
    setSaveMessage(null);
  };

  const resetBudgetToIncome = () => {
    setBudgetInput(String(fetchedIncome));
    setIsManualBudget(false);
    setIsBudgetLocked(true);
    setSaveMessage(null);
  };

  // set every selected expense to its real expense value
  const matchAllExpenses = () => {
    setAllocations((prev) => {
      const next = { ...prev };
      selectedExpenses.forEach((e) => {
        next[e.id] = e.expenseValue;
      });
      return next;
    });
    setSaveMessage(null);
  };

  // scale the expense allocations down (or up) so they use the room the wallets leave
  const fitExpensesToBudget = () => {
    const room = Math.max(0, budgetTotal - walletsAllocated);
    if (expensesAllocated <= 0 || room <= 0 || selectedExpenses.length === 0) return;
    const factor = room / expensesAllocated;
    setAllocations((prev) => {
      const next = { ...prev };
      let used = 0;
      selectedExpenses.forEach((e, i) => {
        const isLast = i === selectedExpenses.length - 1;
        const v = isLast
          ? Math.max(0, room - used)
          : Math.max(0, Math.round((num(prev[e.id]) * factor) / 10) * 10);
        next[e.id] = v;
        used += v;
      });
      return next;
    });
    setSaveMessage(null);
  };

  // Create a new real expense in Firestore `plannedExpenses` first, then select it for allocation
  const handleQuickCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid || !newExpTitle.trim() || !num(newExpAmount)) return;
    setCreatingExp(true);
    setErrorMsg(null);
    try {
      const amt = Math.round(num(newExpAmount));
      const dueStr = `${targetMonth}-01`;
      const docRef = await addDoc(collection(db, 'plannedExpenses'), {
        userId: user.uid,
        title: newExpTitle.trim(),
        category: newExpCategory,
        expectedAmount: amt,
        allocatedBudget: amt,
        allocatedBudgetMonth: targetMonth,
        actualPaidAmount: 0,
        dueDate: dueStr,
        paymentStatus: 'pending',
        recurrence: 'monthly',
        expenseType: 'recurring',
        priority: 'essential',
        frequency: 'monthly',
        isGlobal: false,
        createdAt: serverTimestamp(),
      });

      const created: AllocatableExpense = {
        id: `plan_${docRef.id}`,
        docId: docRef.id,
        sourceCollection: 'plannedExpenses',
        title: newExpTitle.trim(),
        category: newExpCategory,
        expenseValue: amt,
        tag: 'Recurring',
        isEssential: true,
        isWant: false,
        isPaid: false,
      };

      setAvailableExpenses((prev) => [created, ...prev]);
      setSelectedExpenseIds((prev) => [...prev, created.id]);
      setAllocations((prev) => ({ ...prev, [created.id]: amt }));
      setNewExpTitle('');
      setNewExpAmount('');
      setShowCreateExpense(false);
      setSaveMessage(`Expense "${created.title}" created in Monthly Expenses and added to budget.`);
    } catch (err) {
      console.error('Error creating expense from budget planner:', err);
      setErrorMsg('Failed to create expense. Please try again.');
    } finally {
      setCreatingExp(false);
    }
  };

  // Create a new real wallet in Firestore `banks`/`customPaymentHeads` + `totalCashSnapshots` first, then select it
  const handleQuickCreateWallet = async (wData: CreateWalletPayload) => {
    if (!user?.uid) return;
    setCreatingWallet(true);
    setErrorMsg(null);
    try {
      const isBank = wData.walletType === 'bank';
      const cleanName = wData.name.trim();
      const initAmt = wData.openingBalance || 0;

      const collectionName = isBank ? 'banks' : 'customPaymentHeads';
      await addDoc(collection(db, collectionName), {
        userId: user.uid,
        name: cleanName,
        createdAt: serverTimestamp(),
      });

      const baseSnapshot: TotalCashSnapshot = snapshot ?? {
        userId: user.uid,
        sources: { in_hand: 0, bank: {}, easypaisa: 0, jazzcash: 0, other: 0, custom: {} },
        heldBy: {},
        sourceOwnership: {},
        totalAmount: 0,
        freezeAmount: 0,
        createdAt: new Date(),
      };

      const updatedSources: TotalCashSnapshot['sources'] = {
        in_hand: baseSnapshot.sources?.in_hand ?? 0,
        easypaisa: baseSnapshot.sources?.easypaisa ?? 0,
        jazzcash: baseSnapshot.sources?.jazzcash ?? 0,
        other: baseSnapshot.sources?.other ?? 0,
        bank: { ...(baseSnapshot.sources?.bank || {}) },
        custom: { ...(baseSnapshot.sources?.custom || {}) },
      };

      if (isBank) updatedSources.bank[cleanName] = initAmt;
      else updatedSources.custom[cleanName] = initAmt;

      const key = isBank ? `bank:${cleanName}` : `custom:${cleanName}`;
      const hasOwnThisMoney = wData.initialOwner.toLowerCase() === 'you';

      const ownershipEntry: NonNullable<TotalCashSnapshot['sourceOwnership']>[string] = {
        hasOwnThisMoney,
        ownerName: hasOwnThisMoney ? '' : wData.initialOwner,
        isLocked: wData.isLocked,
        isVirtual: wData.isVirtual,
        reservedAmount: wData.isReserved
          ? initAmt
          : wData.allocations?.reduce((acc, a) => acc + (a.reservedAmount || 0), 0) || 0,
        color: wData.color,
        ...(wData.parentWalletKey ? { parentWalletKey: wData.parentWalletKey } : {}),
        ...(wData.purpose ? { purpose: wData.purpose } : {}),
        ...(wData.notes ? { notes: wData.notes } : {}),
        ...(wData.allocations && wData.allocations.length > 0
          ? { allocations: wData.allocations }
          : {}),
      };

      const updatedOwnership = {
        ...(baseSnapshot.sourceOwnership || {}),
        [key]: ownershipEntry,
      };

      const updatedSnapshot: TotalCashSnapshot = {
        ...baseSnapshot,
        sources: updatedSources,
        sourceOwnership: updatedOwnership,
        totalAmount: computeTotalAmount({
          ...baseSnapshot,
          sources: updatedSources,
          sourceOwnership: updatedOwnership,
        }),
        updatedAt: new Date(),
      };

      await setDoc(doc(db, 'totalCashSnapshots', user.uid), {
        ...updatedSnapshot,
        updatedAt: serverTimestamp(),
      });
      setSnapshot(updatedSnapshot);

      const newWalletId = `wallet_${key}`;
      const newWalletEntry: AllocatableWallet = {
        id: newWalletId,
        name: cleanName,
        type: wData.walletType,
        currentBalance: initAmt,
        isSavingsLike: wData.isVirtual || /saving|emergency|qurbani|wedding/i.test(cleanName),
      };

      setAvailableWallets((prev) => [...prev, newWalletEntry]);
      setSelectedWalletIds((prev) => [...prev, newWalletId]);
      setOpenCreateWallet(false);
      setSaveMessage(`Wallet "${cleanName}" created in Wallets and added to budget.`);
    } catch (err) {
      console.error('Error creating wallet from budget planner:', err);
      setErrorMsg('Failed to create wallet. Please try again.');
    } finally {
      setCreatingWallet(false);
    }
  };

  // Save monthly budget + persist `allocatedBudget` onto every selected expense document
  const handleSaveBudget = async () => {
    if (!user?.uid) return;
    setSaving(true);
    setErrorMsg(null);
    setSaveMessage(null);
    try {
      // only expenses that are really part of this budget (paid ones are left out for the current month)
      const activeExpenseIds = selectedExpenses.map((e) => e.id);

      const cleanAllocations: Record<string, number> = {};
      activeExpenseIds.forEach((id) => {
        cleanAllocations[id] = num(allocations[id]);
      });
      selectedWalletIds.forEach((id) => {
        cleanAllocations[id] = num(allocations[id]);
      });

      await setDoc(doc(db, 'monthlyBudgets', `${user.uid}_${targetMonth}`), {
        userId: user.uid,
        monthKey: targetMonth,
        budgetAmount: budgetTotal,
        isManualBudget,
        selectedExpenseIds: activeExpenseIds,
        selectedWalletIds,
        allocations: cleanAllocations,
        followable,
        updatedAt: serverTimestamp(),
      });

      // Also sync allocatedBudget onto each selected expense document (planned and regular)
      const expenseUpdates = selectedExpenses.map((e) =>
        updateDoc(doc(db, e.sourceCollection, e.docId), {
          allocatedBudget: num(allocations[e.id]),
          allocatedBudgetMonth: targetMonth,
        })
      );
      await Promise.all(expenseUpdates);

      setSaveMessage(`Budget saved for ${formatMonthLabel(targetMonth)}.`);
    } catch (err) {
      console.error('Error saving budget:', err);
      setErrorMsg('Failed to save budget. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  /* ------------------------------------------------------------------
     UI helpers
     ------------------------------------------------------------------ */
  const cardCls = `rounded-3xl border p-4 sm:p-5 transition-colors ${
    isDark
      ? 'border-white/10 bg-[#1f2430] text-white shadow-xl'
      : 'border-slate-200 bg-white text-slate-900 shadow-sm'
  }`;

  const mutedCls = isDark ? 'text-slate-400' : 'text-slate-500';

  const inputCls = `w-full rounded-xl border px-3 py-2 text-sm transition focus:outline-none focus:ring-2 ${
    isDark
      ? 'border-white/15 bg-[#282e3d] text-white placeholder-slate-400 focus:border-teal-500 focus:ring-teal-500/30'
      : 'border-slate-200 bg-slate-50 text-slate-900 placeholder-slate-400 focus:border-teal-500 focus:ring-teal-500/30'
  }`;

  const innerCls = isDark
    ? 'border-white/10 bg-[#282e3d]/85 hover:border-white/20'
    : 'border-slate-200/80 bg-slate-50/90 hover:border-slate-300';

  const chipCls = (on: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95 cursor-pointer ${
      on
        ? 'bg-teal-600 text-white shadow-sm'
        : isDark
        ? 'bg-white/10 text-slate-300 hover:bg-white/15'
        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
    }`;

  const renderAllocationRow = ({
    id,
    label,
    sublabel,
    tone,
    referenceAmount,
    referenceLabel,
    showDiff,
    avatarSeed,
    tagLabel,
    onRemove,
  }: {
    id: string;
    label: string;
    sublabel: string;
    tone: keyof typeof BAR_TONES;
    referenceAmount?: number;
    referenceLabel?: string;
    showDiff: boolean;
    avatarSeed: string;
    tagLabel?: string;
    onRemove: () => void;
  }) => {
    const val = num(allocations[id]);
    const pct = budgetTotal > 0 ? Math.round((val / budgetTotal) * 100) : 0;
    const sliderMax = Math.max(budgetTotal || 50000, val, referenceAmount || 0, 1000);
    const fillPct = Math.min(100, (val / sliderMax) * 100);
    const stepSize = sliderMax >= 50000 ? 500 : 100;
    const hasRef = typeof referenceAmount === 'number' && referenceAmount > 0;
    const diff = hasRef ? val - (referenceAmount as number) : 0;
    const isMatched = hasRef && val === referenceAmount && val > 0;
    const avatar = (isDark ? AVATAR_DARK : AVATAR_LIGHT)[avatarIndex(avatarSeed)];

    return (
      <div
        key={id}
        className={`rounded-2xl border p-3.5 transition-all sm:p-4 ${innerCls}`}
      >
        {/* top: avatar, title, share, remove */}
        <div className="flex items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold ${avatar}`}
          >
            {(avatarSeed || label).trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-bold leading-snug sm:text-base">{label}</p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className={mutedCls}>{sublabel}</span>
              {tagLabel && (
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold ${
                    isDark ? 'bg-white/10 text-slate-200' : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  {tagLabel}
                </span>
              )}
              {hasRef && referenceLabel && (
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold tabular-nums ${
                    isDark ? 'bg-white/10 text-slate-200' : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  {referenceLabel}: {fmt(referenceAmount as number)}
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums ${
                pct > 0
                  ? isDark
                    ? 'bg-teal-500/15 text-teal-300'
                    : 'bg-teal-50 text-teal-700 border border-teal-200'
                  : isDark
                  ? 'bg-white/5 text-slate-400'
                  : 'bg-slate-200/70 text-slate-500'
              }`}
            >
              {pct}%
            </span>
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${label} from this budget`}
              title="Remove from budget"
              className={`flex h-7 w-7 items-center justify-center rounded-full transition cursor-pointer ${
                isDark
                  ? 'text-slate-400 hover:bg-white/10 hover:text-white'
                  : 'text-slate-400 hover:bg-slate-200 hover:text-slate-700'
              }`}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* bar: tap or drag to set the amount */}
        <div className="relative mt-3.5 flex items-center py-1">
          <div
            className={`h-2.5 w-full overflow-hidden rounded-full ${
              isDark ? 'bg-white/10' : 'bg-slate-200'
            }`}
          >
            <div
              className={`h-full rounded-full transition-all duration-150 ${BAR_TONES[tone]}`}
              style={{ width: `${fillPct}%` }}
            />
          </div>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-sm transition-all duration-150 ${BAR_TONES[tone]} ${
              isDark ? 'border-[#1f2430]' : 'border-white'
            }`}
            style={{ left: `clamp(8px, ${fillPct}%, calc(100% - 8px))` }}
          />
          <input
            type="range"
            min={0}
            max={sliderMax}
            step={stepSize}
            value={Math.min(val, sliderMax)}
            onChange={(e) => setItemAllocation(id, num(e.target.value))}
            aria-label={`Adjust allocated budget for ${label}`}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>

        {/* bottom: status + stepper */}
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {hasRef && showDiff && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  isMatched
                    ? isDark
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-emerald-50 text-emerald-700'
                    : diff < 0
                    ? isDark
                      ? 'bg-amber-500/15 text-amber-300'
                      : 'bg-amber-50 text-amber-700'
                    : isDark
                    ? 'bg-sky-500/15 text-sky-300'
                    : 'bg-sky-50 text-sky-700'
                }`}
              >
                {isMatched ? (
                  <>
                    <Check size={11} /> Matches the expense
                  </>
                ) : diff < 0 ? (
                  `Short by ${fmt(-diff)}`
                ) : (
                  `Extra ${fmt(diff)}`
                )}
              </span>
            )}
            {hasRef && !isMatched && (
              <button
                type="button"
                onClick={() => setItemAllocation(id, referenceAmount as number)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 cursor-pointer ${
                  isDark
                    ? 'bg-teal-500/15 text-teal-300 hover:bg-teal-500/25'
                    : 'bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100'
                }`}
                title="Match reference value"
              >
                Match {fmt(referenceAmount as number)}
              </button>
            )}
            {!hasRef && (
              <span className={`text-[11px] font-medium ${mutedCls}`}>Allocated budget</span>
            )}
          </div>

          <div
            className={`flex items-center rounded-xl border p-1 ${
              isDark ? 'border-white/15 bg-[#1f2430]' : 'border-slate-200 bg-white'
            }`}
          >
            <button
              type="button"
              onClick={() => stepItemAllocation(id, -stepSize)}
              aria-label={`Decrease ${label}`}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition active:scale-95 cursor-pointer ${
                isDark
                  ? 'bg-white/10 text-slate-200 hover:bg-white/20'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Minus size={15} />
            </button>

            <div className="relative flex flex-1 items-center px-2 sm:w-32">
              <span className={`mr-1 text-xs font-semibold ${mutedCls}`}>Rs</span>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={val === 0 ? '' : String(val)}
                placeholder="0"
                onChange={(e) => setItemAllocation(id, num(e.target.value))}
                className={`w-full bg-transparent py-1 text-right text-sm font-bold tabular-nums focus:outline-none ${
                  isDark ? 'text-white placeholder-slate-500' : 'text-slate-900 placeholder-slate-400'
                }`}
              />
            </div>

            <button
              type="button"
              onClick={() => stepItemAllocation(id, stepSize)}
              aria-label={`Increase ${label}`}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition active:scale-95 cursor-pointer ${
                isDark
                  ? 'bg-white/10 text-slate-200 hover:bg-white/20'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Plus size={15} />
            </button>
          </div>
        </div>
      </div>
    );
  };

  // compact row used for items that are not part of the budget yet
  const renderNotIncludedRow = ({
    id,
    label,
    sublabel,
    value,
    seed,
    onAdd,
  }: {
    id: string;
    label: string;
    sublabel: string;
    value: number;
    seed: string;
    onAdd: () => void;
  }) => {
    const avatar = (isDark ? AVATAR_DARK : AVATAR_LIGHT)[avatarIndex(seed)];
    return (
      <div
        key={id}
        className={`flex items-center gap-3 rounded-2xl border p-3 ${
          isDark ? 'border-white/10 bg-[#282e3d]/50' : 'border-slate-200 bg-white'
        }`}
      >
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${avatar}`}
        >
          {(seed || label).trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-semibold leading-snug">{label}</p>
          <p className={`text-[11px] ${mutedCls}`}>
            {sublabel} · {fmt(value)}
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 cursor-pointer ${
            isDark
              ? 'bg-teal-500/15 text-teal-300 hover:bg-teal-500/25'
              : 'bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100'
          }`}
        >
          <Plus size={13} /> Add
        </button>
      </div>
    );
  };

  /* ------------------------------------------------------------------
     Expense list: filter + search
     ------------------------------------------------------------------ */
  const groupOf = (e: AllocatableExpense): ExpFilter =>
    e.isEssential ? 'essential' : e.isWant ? 'want' : 'other';

  const matchesSearch = (e: AllocatableExpense) => {
    const q = expSearch.trim().toLowerCase();
    if (!q) return true;
    return `${e.title} ${e.category} ${e.tag}`.toLowerCase().includes(q);
  };

  const visibleSelected = selectedExpenses.filter(
    (e) => (expFilter === 'all' || groupOf(e) === expFilter) && matchesSearch(e)
  );
  const visibleNotIncluded = notIncludedExpenses.filter(matchesSearch);

  const filterCounts: Record<ExpFilter, number> = {
    all: selectedExpenses.length,
    essential: selectedExpenses.filter((e) => groupOf(e) === 'essential').length,
    want: selectedExpenses.filter((e) => groupOf(e) === 'want').length,
    other: selectedExpenses.filter((e) => groupOf(e) === 'other').length,
  };

  const notIncludedOpen = showNotIncluded || selectedExpenses.length === 0;

  const tabs: { key: TabKey; label: string; count?: number; icon: React.ReactNode }[] = [
    { key: 'expenses', label: 'Expenses', count: selectedExpenses.length, icon: <Receipt size={15} /> },
    { key: 'wallets', label: 'Wallets', count: selectedWallets.length, icon: <WalletIcon size={15} /> },
    { key: 'review', label: 'Review', icon: <ListChecks size={15} /> },
  ];

  const passedChecks = checks.filter(([, ok]) => ok).length;

  // budget split for the stacked bar in the summary card
  const barBase = Math.max(budgetTotal, totalAllocated, 1);
  const expW = (expensesAllocated / barBase) * 100;
  const walW = (walletsAllocated / barBase) * 100;
  const leftW = (Math.max(0, unallocated) / barBase) * 100;

  return (
    <div
      className={`min-h-screen pb-28 font-sans antialiased transition-colors ${
        isDark ? 'bg-[#181c24] text-white' : 'bg-[#f1f5f9] text-slate-900'
      }`}
    >
      <div className="mx-auto w-full max-w-4xl space-y-4 px-3 pt-4 sm:space-y-5 sm:px-6 sm:pt-6 lg:px-8">
        {/* Header */}
        <header className="flex items-center gap-3">
          <Link
            href="/finance"
            aria-label="Back to finance"
            className={`cursor-pointer rounded-xl border p-2.5 transition-all ${
              isDark
                ? 'border-white/10 bg-[#1f2430] text-slate-300 hover:text-white'
                : 'border-slate-200 bg-white text-slate-500 shadow-2xs hover:text-slate-900'
            }`}
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Budget planner</h1>
            <p className={`text-xs ${mutedCls}`}>
              Give every expense and wallet its share of the month
            </p>
          </div>
        </header>

        {/* Feedback banners */}
        {errorMsg && (
          <div
            role="alert"
            className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
              isDark
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            <AlertTriangle size={15} />
            <span>{errorMsg}</span>
          </div>
        )}
        {saveMessage && (
          <div
            className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
              isDark
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            <Check size={15} />
            <span>{saveMessage}</span>
          </div>
        )}

        {/* Month: current or next only */}
        <section>
          <div
            className={`grid grid-cols-2 gap-1.5 rounded-2xl border p-1.5 ${
              isDark ? 'border-white/10 bg-[#1f2430]' : 'border-slate-200 bg-white'
            }`}
          >
            {monthOptions.map((m) => {
              const on = targetMonth === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setTargetMonth(m.key)}
                  aria-pressed={on}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold transition cursor-pointer ${
                    on
                      ? 'bg-teal-600 text-white shadow-md shadow-teal-600/25'
                      : isDark
                      ? 'text-slate-300 hover:bg-white/5'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Calendar size={15} />
                  <span className="text-left leading-tight">
                    {m.label}
                    <span className={`block text-[10px] font-medium ${on ? 'text-teal-100' : mutedCls}`}>
                      {m.isCurrent ? 'Current month' : 'Next month'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {defaultMonthInfo.isNextMonthSuggested && targetMonth === defaultMonthInfo.monthKey && (
            <p className={`mt-2 px-1 text-[11px] ${mutedCls}`}>
              Month end is near, so next month is selected for you.
            </p>
          )}
        </section>

        {/* Summary: budget + how much is assigned */}
        <section className="relative overflow-hidden rounded-3xl bg-slate-900 p-5 text-white shadow-xl ring-1 ring-white/5">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full border-8 border-white/5" />
          <div className="pointer-events-none absolute right-10 top-24 h-12 w-12 rounded-full border-4 border-white/5" />

          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-400">
                Monthly budget for {formatMonthLabel(targetMonth)}
              </p>
              {isBudgetLocked ? (
                <p className="mt-1 text-4xl font-extrabold tabular-nums tracking-tight">
                  {fmt(budgetTotal)}
                </p>
              ) : (
                <div className="mt-2 flex items-center rounded-2xl border-2 border-white/20 bg-white/10 px-3 transition focus-within:border-teal-400">
                  <span className="text-sm font-bold text-slate-300">Rs</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={budgetInput}
                    onChange={(e) => {
                      setBudgetInput(e.target.value);
                      setIsManualBudget(true);
                    }}
                    placeholder="0"
                    aria-label="Monthly budget"
                    className="w-full bg-transparent px-2 py-2 text-2xl font-extrabold tabular-nums text-white placeholder-slate-500 focus:outline-none"
                  />
                </div>
              )}
              <p className="mt-1 text-xs text-slate-400">
                {isManualBudget
                  ? 'Custom budget, not matching your income'
                  : `Matches your monthly income (${fmt(fetchedIncome)})`}
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-2">
              <button
                type="button"
                onClick={() => setIsBudgetLocked((l) => !l)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  isBudgetLocked
                    ? 'border-amber-400/30 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20'
                    : 'border-teal-400/40 bg-teal-400/15 text-teal-300'
                }`}
              >
                {isBudgetLocked ? <Lock size={13} /> : <Unlock size={13} />}
                <span>{isBudgetLocked ? 'Edit budget' : 'Lock'}</span>
              </button>
              {isManualBudget && (
                <button
                  type="button"
                  onClick={resetBudgetToIncome}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15"
                >
                  <RotateCcw size={12} />
                  <span>Match income</span>
                </button>
              )}
            </div>
          </div>

          {!isBudgetLocked && (
            <div className="relative mt-3">
              <p className="text-xs text-slate-400">Or test with an income level:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {LEVELS.map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => applyBudgetPreset(lv)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                      budgetTotal === lv
                        ? 'bg-teal-500 text-white'
                        : 'bg-white/10 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    {(lv / 1000).toLocaleString()}k
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="relative mt-5 flex items-center gap-4">
            <Donut pct={allocatedPct} over={isOverBudget} />
            <div className="grid flex-1 grid-cols-2 gap-2">
              <div className="rounded-2xl bg-white/10 p-2.5">
                <p className="text-[11px] text-slate-400">Allocated</p>
                <p className="mt-0.5 break-words text-sm font-extrabold tabular-nums">
                  {fmt(totalAllocated)}
                </p>
              </div>
              <div className={`rounded-2xl p-2.5 ${isOverBudget ? 'bg-rose-500/20' : 'bg-white/10'}`}>
                <p className="text-[11px] text-slate-400">{isOverBudget ? 'Over budget' : 'Left to assign'}</p>
                <p
                  className={`mt-0.5 break-words text-sm font-extrabold tabular-nums ${
                    isOverBudget ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  {isOverBudget ? `-${fmt(-unallocated)}` : fmt(unallocated)}
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-2.5">
                <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-teal-400" /> Expenses
                </p>
                <p className="mt-0.5 break-words text-sm font-extrabold tabular-nums">
                  {fmt(expensesAllocated)}
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-2.5">
                <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" /> Wallets{' '}
                  {budgetTotal > 0 ? `(${walletsPct}%)` : ''}
                </p>
                <p className="mt-0.5 break-words text-sm font-extrabold tabular-nums">
                  {fmt(walletsAllocated)}
                </p>
              </div>
            </div>
          </div>

          {budgetTotal > 0 && (
            <div className="relative mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-white/10">
              <div className="rounded-full bg-teal-400 transition-all duration-500" style={{ width: `${expW}%` }} />
              <div className="rounded-full bg-emerald-400 transition-all duration-500" style={{ width: `${walW}%` }} />
              <div className="rounded-full bg-white/20 transition-all duration-500" style={{ width: `${leftW}%` }} />
            </div>
          )}
        </section>

        {/* Tabs */}
        <nav
          aria-label="Budget sections"
          className={`grid grid-cols-3 gap-1.5 rounded-2xl border p-1.5 ${
            isDark ? 'border-white/10 bg-[#1f2430]' : 'border-slate-200 bg-white'
          }`}
        >
          {tabs.map((tb) => {
            const on = activeTab === tb.key;
            return (
              <button
                key={tb.key}
                type="button"
                onClick={() => setActiveTab(tb.key)}
                aria-current={on ? 'page' : undefined}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-sm font-bold transition cursor-pointer ${
                  on
                    ? isDark
                      ? 'bg-white/10 text-white'
                      : 'bg-slate-900 text-white'
                    : isDark
                    ? 'text-slate-400 hover:bg-white/5'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                {tb.icon}
                {tb.label}
                {typeof tb.count === 'number' && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      on ? 'bg-white/20' : isDark ? 'bg-white/10' : 'bg-slate-100'
                    }`}
                  >
                    {tb.count}
                  </span>
                )}
                {tb.key === 'review' && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      passedChecks === checks.length
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : on
                        ? 'bg-white/20'
                        : isDark
                        ? 'bg-white/10'
                        : 'bg-slate-100'
                    }`}
                  >
                    {passedChecks}/{checks.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* ---------------- Expenses tab ---------------- */}
        {activeTab === 'expenses' && (
          <section className={`${cardCls} space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">Expenses in this budget</h2>
                <p className={`text-xs ${mutedCls}`}>
                  Tap or drag a bar, or use − / + to change an amount
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateExpense(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-teal-500 active:scale-95"
              >
                <Plus size={14} /> New expense
              </button>
            </div>

            {/* current month: paid expenses are left out */}
            {isCurrentMonth && hiddenPaidCount > 0 && (
              <div
                className={`flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-medium ${
                  isDark ? 'bg-sky-500/10 text-sky-200' : 'bg-sky-50 text-sky-800'
                }`}
              >
                <Check size={14} className="mt-0.5 shrink-0" />
                <span>
                  {hiddenPaidCount} already paid {hiddenPaidCount === 1 ? 'expense is' : 'expenses are'} left
                  out of this month&apos;s budget. Switch to next month to see everything.
                </span>
              </div>
            )}

            {/* search + filters */}
            {(selectedExpenses.length > 0 || notIncludedExpenses.length > 0) && (
              <div className="space-y-2.5">
                <div className="relative">
                  <Search
                    size={15}
                    className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`}
                  />
                  <input
                    value={expSearch}
                    onChange={(e) => setExpSearch(e.target.value)}
                    placeholder="Search expenses"
                    aria-label="Search expenses"
                    className={`${inputCls} !pl-9`}
                  />
                </div>

                <div className="flex gap-2 overflow-x-auto pb-1">
                  {(
                    [
                      ['all', 'All'],
                      ['essential', 'Essential'],
                      ['want', 'Wants'],
                      ['other', 'Other'],
                    ] as [ExpFilter, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setExpFilter(key)}
                      aria-pressed={expFilter === key}
                      className={`${chipCls(expFilter === key)} shrink-0`}
                    >
                      {label}
                      <span className="tabular-nums opacity-70">{filterCounts[key]}</span>
                    </button>
                  ))}
                  <span className="mx-1 shrink-0 self-center text-slate-500/40">|</span>
                  <button
                    type="button"
                    onClick={matchAllExpenses}
                    disabled={selectedExpenses.length === 0}
                    className={`${chipCls(false)} shrink-0 disabled:opacity-40`}
                    title="Set every expense to its real value"
                  >
                    <Check size={12} /> Match all
                  </button>
                  {isOverBudget && (
                    <button
                      type="button"
                      onClick={fitExpensesToBudget}
                      className={`${chipCls(false)} shrink-0 !text-rose-500`}
                      title="Scale expenses down to fit the budget"
                    >
                      <Sparkles size={12} /> Fit to budget
                    </button>
                  )}
                </div>
              </div>
            )}

            {loading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className={`h-28 animate-pulse rounded-2xl ${isDark ? 'bg-[#282e3d]' : 'bg-slate-100'}`}
                  />
                ))}
              </div>
            ) : (
              <>
                {selectedExpenses.length === 0 ? (
                  <div
                    className={`rounded-2xl border-2 border-dashed p-6 text-center ${
                      isDark ? 'border-white/10' : 'border-slate-200'
                    }`}
                  >
                    <p className="text-sm font-bold">No expenses in this budget yet</p>
                    <p className={`mt-1 text-xs ${mutedCls}`}>
                      Add an expense from the list below, or create a new one.
                    </p>
                  </div>
                ) : visibleSelected.length === 0 ? (
                  <p className={`py-2 text-center text-xs ${mutedCls}`}>
                    Nothing matches your search or filter.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {visibleSelected.map((exp) =>
                      renderAllocationRow({
                        id: exp.id,
                        label: exp.title,
                        sublabel: exp.category,
                        tagLabel: exp.tag,
                        tone: exp.isWant ? 'rose' : 'teal',
                        referenceAmount: exp.expenseValue,
                        referenceLabel: 'Expense',
                        showDiff: true,
                        avatarSeed: exp.category,
                        onRemove: () => toggleExpenseSelection(exp.id),
                      })
                    )}
                  </div>
                )}

                {/* items that are not part of the budget yet */}
                {notIncludedExpenses.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowNotIncluded((v) => !v)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 py-1 text-left"
                      aria-expanded={notIncludedOpen}
                    >
                      <span className={`text-xs font-bold uppercase tracking-wider ${mutedCls}`}>
                        Not in budget ({notIncludedExpenses.length})
                      </span>
                      {notIncludedOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                    {notIncludedOpen && (
                      <div className="mt-2 space-y-2">
                        {visibleNotIncluded.length === 0 ? (
                          <p className={`py-1 text-xs ${mutedCls}`}>Nothing matches your search.</p>
                        ) : (
                          visibleNotIncluded.map((exp) =>
                            renderNotIncludedRow({
                              id: exp.id,
                              label: exp.title,
                              sublabel: `${exp.category} · ${exp.tag}`,
                              value: exp.expenseValue,
                              seed: exp.category,
                              onAdd: () => toggleExpenseSelection(exp.id),
                            })
                          )
                        )}
                        {notIncludedExpenses.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              notIncludedExpenses.forEach((e) => toggleExpenseSelection(e.id))
                            }
                            className="cursor-pointer text-xs font-bold text-teal-500 hover:underline"
                          >
                            Add all {notIncludedExpenses.length}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* ---------------- Wallets tab ---------------- */}
        {activeTab === 'wallets' && (
          <section className={`${cardCls} space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">Wallets and savings</h2>
                <p className={`text-xs ${mutedCls}`}>Money you set aside in a wallet this month</p>
              </div>
              <button
                type="button"
                onClick={() => setOpenCreateWallet(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-500 active:scale-95"
              >
                <Plus size={14} /> New wallet
              </button>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className={`h-28 animate-pulse rounded-2xl ${isDark ? 'bg-[#282e3d]' : 'bg-slate-100'}`}
                  />
                ))}
              </div>
            ) : (
              <>
                {selectedWallets.length === 0 ? (
                  <div
                    className={`rounded-2xl border-2 border-dashed p-6 text-center ${
                      isDark ? 'border-white/10' : 'border-slate-200'
                    }`}
                  >
                    <p className="text-sm font-bold">No wallets in this budget yet</p>
                    <p className={`mt-1 text-xs ${mutedCls}`}>Pick a wallet below to give it a share.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {selectedWallets.map((w) =>
                      renderAllocationRow({
                        id: w.id,
                        label: w.name,
                        sublabel: w.type.replace('_', ' '),
                        tone: 'emerald',
                        referenceAmount: w.currentBalance,
                        referenceLabel: 'Current bal',
                        showDiff: false,
                        avatarSeed: w.name,
                        onRemove: () => toggleWalletSelection(w.id),
                      })
                    )}
                  </div>
                )}

                {notIncludedWallets.length > 0 && (
                  <div>
                    <p className={`mb-2 text-xs font-bold uppercase tracking-wider ${mutedCls}`}>
                      Add a wallet
                    </p>
                    <div className="space-y-2">
                      {notIncludedWallets.map((w) =>
                        renderNotIncludedRow({
                          id: w.id,
                          label: w.name,
                          sublabel: w.type.replace('_', ' '),
                          value: w.currentBalance,
                          seed: w.name,
                          onAdd: () => toggleWalletSelection(w.id),
                        })
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* ---------------- Review tab ---------------- */}
        {activeTab === 'review' && (
          <section className={`${cardCls} space-y-4`}>
            <div>
              <h2 className="text-base font-bold">Budget check</h2>
              <p className={`text-xs ${mutedCls}`}>
                {passedChecks} of {checks.length} checks look good
              </p>
            </div>

            <div className="space-y-2">
              {checks.map(([text, ok]) => (
                <div
                  key={text}
                  className={`flex items-start gap-3 rounded-2xl border p-3 ${
                    ok
                      ? isDark
                        ? 'border-emerald-500/25 bg-emerald-500/10'
                        : 'border-emerald-200 bg-emerald-50'
                      : isDark
                      ? 'border-amber-500/25 bg-amber-500/10'
                      : 'border-amber-200 bg-amber-50'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                      ok ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  >
                    {ok ? <Check size={12} /> : '!'}
                  </span>
                  <span className={`text-sm ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{text}</span>
                </div>
              ))}
            </div>

            <div
              className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                isDark ? 'border-white/10 bg-[#282e3d]/60' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <span className="text-sm font-semibold">I can follow this budget for the whole month</span>
              <button
                type="button"
                role="switch"
                aria-checked={followable}
                onClick={() => setFollowable((v) => !v)}
                className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition ${
                  followable ? 'bg-teal-600' : isDark ? 'bg-white/20' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                    followable ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Sticky bar: always shows what is left, and saves */}
      <div className="sticky bottom-3 z-30 mx-auto mt-5 w-full max-w-4xl px-3 sm:px-6 lg:px-8">
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border p-3 shadow-2xl backdrop-blur ${
            isDark ? 'border-white/10 bg-[#1f2430]/95' : 'border-slate-200 bg-white/95'
          }`}
        >
          <div className="min-w-0">
            <p
              className={`truncate text-sm font-extrabold tabular-nums ${
                isOverBudget
                  ? 'text-rose-500'
                  : unallocated === 0 && budgetTotal > 0
                  ? 'text-emerald-500'
                  : isDark
                  ? 'text-white'
                  : 'text-slate-900'
              }`}
            >
              {budgetTotal <= 0
                ? 'Set a budget to begin'
                : isOverBudget
                ? `Over by ${fmt(-unallocated)}`
                : unallocated === 0
                ? 'Every rupee is assigned'
                : `${fmt(unallocated)} left to assign`}
            </p>
            <p className={`truncate text-[11px] ${mutedCls}`}>
              {fmt(totalAllocated)} of {fmt(budgetTotal)} allocated
              {isOverBudget ? ' · you can still save' : ''}
            </p>
          </div>
          <button
            type="button"
            disabled={saving || loading || !user?.uid}
            onClick={handleSaveBudget}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/25 transition hover:bg-teal-500 active:scale-95 disabled:opacity-40"
          >
            <Save size={16} />
            <span>{saving ? 'Saving…' : 'Save budget'}</span>
          </button>
        </div>
      </div>

      {/* New expense sheet (saves to plannedExpenses first, then adds it to the budget) */}
      {showCreateExpense && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-expense-title"
        >
          <button
            type="button"
            aria-label="Close"
            onClick={() => setShowCreateExpense(false)}
            className="absolute inset-0 cursor-default bg-slate-950/60 backdrop-blur-sm"
          />
          <form
            onSubmit={handleQuickCreateExpense}
            className={`relative w-full max-w-md space-y-3 rounded-3xl p-5 shadow-2xl ${
              isDark ? 'bg-[#1f2430] text-white' : 'bg-white text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 id="new-expense-title" className="text-lg font-extrabold">
                  New expense
                </h3>
                <p className={`text-xs ${mutedCls}`}>Saved to Monthly Expenses and added to this budget</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateExpense(false)}
                aria-label="Close"
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full ${
                  isDark ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <X size={16} />
              </button>
            </div>
            <input
              type="text"
              required
              autoFocus
              value={newExpTitle}
              onChange={(e) => setNewExpTitle(e.target.value)}
              placeholder="Expense title (e.g. Internet package)"
              className={inputCls}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                min="1"
                value={newExpAmount}
                onChange={(e) => setNewExpAmount(e.target.value)}
                placeholder="Amount (Rs)"
                className={inputCls}
              />
              <select
                value={newExpCategory}
                onChange={(e) => setNewExpCategory(e.target.value)}
                className={inputCls}
              >
                {(PAKISTANI_EXPENSE_CATEGORIES || []).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={creatingExp || !newExpTitle.trim() || !newExpAmount}
              className="w-full cursor-pointer rounded-xl bg-teal-600 py-3 text-sm font-bold text-white transition hover:bg-teal-500 active:scale-95 disabled:opacity-40"
            >
              {creatingExp ? 'Creating…' : 'Create expense and add to budget'}
            </button>
          </form>
        </div>
      )}

      {/* Create Wallet Modal (creates real wallet in Firestore first) */}
      <CreateWalletModal
        open={openCreateWallet}
        onClose={() => setOpenCreateWallet(false)}
        onSave={handleQuickCreateWallet}
        saving={creatingWallet}
        existingWallets={availableWallets.map((w) => ({
          id: w.id.replace('wallet_', ''),
          name: w.name,
          type: w.type,
        }))}
      />
    </div>
  );
}