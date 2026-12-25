'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Plus,
  Search,
  CalendarDays,
  X,
  AlertTriangle,
  RefreshCw,
  LayoutGrid,
  Lock,
  Sparkles,
  Settings2,
} from 'lucide-react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from '@mui/material';
import { useAuth } from '@/app/lib/context/userContext';
import { useCustomTheme } from '@/app/lib/context/themeContext';
import { ExpenseCategoryIconBadge } from '@/app/components/finance/ExpenseCategoryIcon';
import {
  ExpenseReceiptDialog,
  type ExpenseReceiptPatch,
} from '@/app/components/finance/ExpenseReceiptDialog';
import {
  ExpenseCreateDialog,
  toMonthlyDueDateEntry,
  type ExpenseCreatePayload,
} from '@/app/components/finance/ExpenseCreateDialog';
import { BudgetStartDayPickerBody } from '@/app/components/finance/BudgetStartDayPicker';
import { useBudgetStartDay } from '@/app/lib/finance/useBudgetStartDay';
import {
  doesExpenseMatchBudgetCycle,
  getBudgetCycle,
  isDateInBudgetCycle,
  resolveExpensePaidInCycle,
  sumPaymentsInCycle,
} from '@/app/lib/finance/budgetCycle';
import { getDemoPlannedExpenses } from '@/app/lib/finance/demoData';
import { db } from '@/app/lib/firebase';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import {
  PlannedExpense,
  Expenditure,
  LoanRecord,
  TotalCashSnapshot,
  TransactionSource,
} from '@/app/lib/interface';
import {
  PAKISTANI_EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_META,
} from '@/app/lib/constant';
import {
  applyWalletAllocationDelta,
  computeTotalAmount,
} from '@/app/components/finance/TotalCashSnapshot';

type ExpenseTypeOption = 'recurring' | 'one_time' | 'event_based' | 'wish_list';
type ExpensePriorityOption =
  | 'essential'
  | 'important'
  | 'wish_list'
  | 'lifestyle';
type ExpenseFrequencyOption =
  | 'one_time'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'custom';

const toLocalIsoDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatShortDate = (iso: string): string => {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/**
 * Calculate all dates in the target month for a given weekday (0=Sun..6=Sat),
 * starting from the immediate next occurrence on/after `fromDate` (in that month),
 * stepping by `intervalWeeks` weeks until month end (or `endDateIso` if earlier).
 */
function calculateWeeklyDatesInMonth(
  weekday: number,
  targetYear: number,
  targetMonth: number,
  fromDateIso?: string,
  intervalWeeks = 1,
  endDateIso?: string,
): string[] {
  const step = Math.max(1, Math.floor(intervalWeeks || 1));
  const now = new Date();
  const monthStart = new Date(targetYear, targetMonth, 1);
  const monthEnd = new Date(targetYear, targetMonth + 1, 0);

  let base =
    targetYear === now.getFullYear() && targetMonth === now.getMonth()
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
      : monthStart;

  if (fromDateIso) {
    const [fy, fm, fd] = fromDateIso.split('-').map(Number);
    if (fy && fm && fd) {
      const parsed = new Date(fy, fm - 1, fd);
      if (
        parsed.getFullYear() === targetYear &&
        parsed.getMonth() === targetMonth
      ) {
        base = parsed;
      }
    }
  }

  let effectiveEnd = monthEnd;
  if (endDateIso) {
    const [ey, em, ed] = endDateIso.split('-').map(Number);
    if (ey && em && ed) {
      const parsedEnd = new Date(ey, em - 1, ed);
      if (parsedEnd < effectiveEnd) effectiveEnd = parsedEnd;
    }
  }

  const diff = (weekday - base.getDay() + 7) % 7;
  const cursor = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + diff,
  );
  const dates: string[] = [];

  while (cursor <= effectiveEnd) {
    dates.push(toLocalIsoDate(cursor));
    cursor.setDate(cursor.getDate() + step * 7);
  }
  return dates;
}

const CATEGORY_META = EXPENSE_CATEGORY_META;

const FETCH_TIMEOUT_MS = 12000;

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  message: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

const formatRs = (n: number) =>
  `Rs. ${Math.round(Number(n || 0)).toLocaleString('en-US')}`;

const formatDueDate = (
  dueDate: string | Date | Timestamp | undefined,
): string => {
  if (!dueDate) return '';
  if (typeof dueDate === 'string') return dueDate;
  if (dueDate instanceof Timestamp)
    return dueDate.toDate().toISOString().split('T')[0];
  if (dueDate instanceof Date && !isNaN(dueDate.getTime())) {
    return dueDate.toISOString().split('T')[0];
  }
  return '';
};

export default function ExpensesPage() {
  const { user, isGuest, loading: authLoading } = useAuth();
  const { theme } = useCustomTheme();
  const isDark = theme?.mode === 'dark';

  const [selectedMonthOffset, setSelectedMonthOffset] = useState<0 | 1>(0);
  const [showCycleSettings, setShowCycleSettings] = useState(false);
  const {
    startDay: budgetStartDay,
    saving: savingBudgetStartDay,
    updateStartDay: updateBudgetStartDay,
  } = useBudgetStartDay(user?.uid);

  const monthOptions = useMemo(() => {
    const now = new Date();
    return ([0, 1] as const).map((offset) => {
      const cycle = getBudgetCycle(budgetStartDay, now, offset);
      return {
        offset,
        year: cycle.year,
        month: cycle.month,
        name: cycle.name,
        label: cycle.label,
        rangeLabel: cycle.rangeLabel,
        startDate: cycle.startDate,
        endDate: cycle.endDate,
        tag: offset === 0 ? 'Current Month' : 'Next Month',
      };
    });
  }, [budgetStartDay]);

  const activeMonth = monthOptions[selectedMonthOffset];
  const activeCycleKey = `${activeMonth.year}-${activeMonth.month}`;

  // Resolve payment state per budget cycle so recurring items paid in Current Month stay Pending in Next Month
  const getCyclePaymentState = useCallback(
    (
      item: PlannedExpense,
      cycleKey = activeCycleKey,
      isCurrentCycle = activeMonth.offset === 0,
    ) => {
      const entry = item.cyclePayments?.[cycleKey];
      if (entry) {
        return {
          actualPaidAmount: Number(entry.actualPaidAmount) || 0,
          paymentStatus: entry.paymentStatus || 'pending',
          payments: Array.isArray(entry.payments) ? entry.payments : [],
        };
      }
      const isOneTime =
        item.expenseType === 'one_time' ||
        item.expenseType === 'event_based' ||
        item.recurrence === 'one_time';
      if (!isCurrentCycle && !isOneTime) {
        return {
          actualPaidAmount: 0,
          paymentStatus: 'pending' as PlannedExpense['paymentStatus'],
          payments: [] as { amount: number; date: string }[],
        };
      }
      const paidAmt = Number(item.actualPaidAmount) || 0;
      return {
        actualPaidAmount: paidAmt,
        paymentStatus: item.paymentStatus || 'pending',
        payments: Array.isArray(item.payments)
          ? item.payments
          : paidAmt > 0
            ? [{ amount: paidAmt, date: new Date().toISOString() }]
            : [],
      };
    },
    [activeCycleKey, activeMonth.offset],
  );

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [plannedList, setPlannedList] = useState<PlannedExpense[]>([]);
  const [expendituresList, setExpendituresList] = useState<Expenditure[]>([]);
  const [loansList, setLoansList] = useState<LoanRecord[]>([]);
  const [includingLoanId, setIncludingLoanId] = useState<string | null>(null);
  const [shiftDatesPrompt, setShiftDatesPrompt] = useState<{
    oldDay: number;
    newDay: number;
    delta: number;
    count: number;
  } | null>(null);
  const [shiftingDates, setShiftingDates] = useState(false);
  const [snapshot, setSnapshot] = useState<TotalCashSnapshot | null>(null);
  const [snapshotDocId, setSnapshotDocId] = useState<string | null>(null);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'paid'>(
    'all',
  );
  const [priorityFilter, setPriorityFilter] = useState<
    'all' | 'essential' | 'important' | 'optional'
  >('all');
  const [showPaidGroup, setShowPaidGroup] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Detail Dialog
  const [detailItem, setDetailItem] = useState<PlannedExpense | null>(null);
  const [_detailEditingDue, setDetailEditingDue] = useState(false);
  const [_detailDueInput, setDetailDueInput] = useState('');

  // Add / Edit Expense Dialog (1. Title, 2. Amount, 3. Type, 4. Frequency, 5. Date, 6. Recurrence, Notes)
  const [openAddModal, setOpenAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<PlannedExpense | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [nextMonthDueDate, setNextMonthDueDate] = useState('');
  const [omitDate, setOmitDate] = useState(false);
  const [dueDates, setDueDates] = useState<string[]>([]);
  const [_customDateDraft, setCustomDateDraft] = useState('');
  const [weeklyDay, setWeeklyDay] = useState<number>(new Date().getDay());
  const [recurrenceInterval, setRecurrenceInterval] = useState<number>(1);
  const [recurrenceEndDate, setRecurrenceEndDate] = useState<string>('');
  const [category, setCategory] = useState<string>(
    PAKISTANI_EXPENSE_CATEGORIES?.[0] || 'House rent',
  );
  const [customCat, setCustomCat] = useState('');
  const [expenseType, setExpenseType] =
    useState<ExpenseTypeOption>('recurring');
  const [priority, setPriority] = useState<ExpensePriorityOption>('essential');
  const [frequency, setFrequency] = useState<ExpenseFrequencyOption>('monthly');
  const [notes, setNotes] = useState('');
  const [_showFrequencySection, setShowFrequencySection] = useState(false);
  const [_showRecurrenceSection, setShowRecurrenceSection] = useState(false);
  const [_showNotesSection, setShowNotesSection] = useState(false);
  const [_formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isWishList = expenseType === 'wish_list' || priority === 'wish_list';

  // Auto-calculate weekly dates in the active month when Weekly frequency/day/interval/endDate changes
  const _recomputeWeeklyDates = useCallback(
    (
      dayOfWeek: number,
      startIso: string,
      intervalVal: number,
      endIso: string,
    ) => {
      const generated = calculateWeeklyDatesInMonth(
        dayOfWeek,
        activeMonth.year,
        activeMonth.month,
        startIso || undefined,
        intervalVal,
        endIso || undefined,
      );
      setDueDates(generated);
      if (generated.length > 0) {
        setDueDate(generated[0]);
      }
    },
    [activeMonth.year, activeMonth.month],
  );

  // Pay Dialog
  const [payingItem, setPayingItem] = useState<PlannedExpense | null>(null);
  const [payWalletKey, setPayWalletKey] = useState<string>('in_hand');
  const [payEnvelopeId, setPayEnvelopeId] = useState<string>('');
  const [autoMatchedEnvelopeInfo, setAutoMatchedEnvelopeInfo] = useState<{
    walletKey: string;
    walletName: string;
    envelopeId: string;
    envelopeName: string;
  } | null>(null);
  const [payAmount, setPayAmount] = useState<string>('');
  const [payMode, setPayMode] = useState<'full' | 'partial'>('full');
  const [paying, setPaying] = useState(false);

  // Detail Dialog inline milestone payment & delete confirm state
  const [_detailAddingPay, setDetailAddingPay] = useState(false);
  const [_detailPayInput, setDetailPayInput] = useState('');
  const [_detailSelectedMilestone, setDetailSelectedMilestone] = useState<
    number | null
  >(null);
  const [_detailConfirmDel, setDetailConfirmDel] = useState(false);
  const [_detailPayError, setDetailPayError] = useState('');
  const [detailSavingPay, setDetailSavingPay] = useState(false);

  useEffect(() => {
    setDetailAddingPay(false);
    setDetailPayInput('');
    setDetailSelectedMilestone(null);
    setDetailConfirmDel(false);
    setDetailPayError('');
    setDetailEditingDue(false);
    setDetailDueInput('');
  }, [detailItem?.id]);

  const fetchAllData = useCallback(async () => {
    if (authLoading) return;
    if (!user?.uid) {
      setLoading(false);
      setFetchError('Please sign in to view and manage your monthly expenses.');
      return;
    }

    setLoading(true);
    setFetchError(null);
    try {
      const qPlanned = query(
        collection(db, 'plannedExpenses'),
        where('userId', '==', user.uid),
      );
      const qExp = query(
        collection(db, 'expenditures'),
        where('userId', '==', user.uid),
      );
      const qSnap = query(
        collection(db, 'totalCashSnapshots'),
        where('userId', '==', user.uid),
      );
      const qLoans = query(
        collection(db, 'loans'),
        where('userId', '==', user.uid),
      );

      const [snapPlanned, snapExp, docSnap, snapLoans] = await withTimeout(
        Promise.all([getDocs(qPlanned), getDocs(qExp), getDocs(qSnap), getDocs(qLoans)]),
        FETCH_TIMEOUT_MS,
        'The server is taking too long to respond. Please check your internet connection and try again.',
      );

      const pList: PlannedExpense[] = snapPlanned.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PlannedExpense, 'id'>),
      }));
      setPlannedList(pList);

      const eList: Expenditure[] = snapExp.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Expenditure, 'id'>),
      }));
      setExpendituresList(eList);

      const lList: LoanRecord[] = snapLoans.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<LoanRecord, 'id'>),
      }));
      setLoansList(lList);

      if (!docSnap.empty) {
        setSnapshot(docSnap.docs[0].data() as TotalCashSnapshot);
        setSnapshotDocId(docSnap.docs[0].id);
      }
    } catch (err) {
      console.error('Failed to fetch expenses:', err);
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to load your expenses right now. Please try again.';
      setFetchError(msg);
    } finally {
      setLoading(false);
    }
  }, [authLoading, user?.uid]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Wallets options for payment (with current balance)
  const walletOptions = useMemo(() => {
    const list: { key: string; name: string; balance: number }[] = [
      {
        key: 'in_hand',
        name: 'Cash in Hand',
        balance: Number(snapshot?.sources?.in_hand ?? 0),
      },
      {
        key: 'easypaisa',
        name: 'Easypaisa',
        balance: Number(snapshot?.sources?.easypaisa ?? 0),
      },
      {
        key: 'jazzcash',
        name: 'JazzCash',
        balance: Number(snapshot?.sources?.jazzcash ?? 0),
      },
      {
        key: 'other',
        name: 'Personal Spending',
        balance: Number(snapshot?.sources?.other ?? 0),
      },
    ];
    if (snapshot?.sources?.bank) {
      Object.entries(snapshot.sources.bank).forEach(([b, bal]) => {
        list.push({
          key: `bank:${b}`,
          name: `Bank: ${b}`,
          balance: Number(bal ?? 0),
        });
      });
    }
    if (snapshot?.sources?.custom) {
      Object.entries(snapshot.sources.custom).forEach(([c, bal]) => {
        list.push({ key: `custom:${c}`, name: c, balance: Number(bal ?? 0) });
      });
    }
    return list;
  }, [snapshot]);

  const getWalletBalanceByKey = useCallback(
    (walletKey: string): number => {
      if (!snapshot?.sources) return 0;
      if (walletKey.startsWith('bank:')) {
        const bName = walletKey.replace('bank:', '');
        return Number(snapshot.sources.bank?.[bName] ?? 0);
      }
      if (walletKey.startsWith('custom:')) {
        const cName = walletKey.replace('custom:', '');
        return Number(snapshot.sources.custom?.[cName] ?? 0);
      }
      const val =
        snapshot.sources[walletKey as keyof TotalCashSnapshot['sources']];
      return typeof val === 'number' ? val : 0;
    },
    [snapshot],
  );

  // Envelopes for the currently selected wallet in the Pay modal
  const payWalletEnvelopes = useMemo(() => {
    if (!payWalletKey || !snapshot?.sourceOwnership) return [];
    const ownership = snapshot.sourceOwnership[payWalletKey];
    const allocs = ownership?.allocations;
    if (!allocs || allocs.length === 0) return [];
    const hasCustomEnv =
      allocs.length > 1 || !allocs[0].id.startsWith('default_');
    if (!hasCustomEnv) return [];

    const walletBal = getWalletBalanceByKey(payWalletKey);
    const customSum = allocs.reduce(
      (s, a, idx) =>
        a.id.startsWith('default_') || idx === 0
          ? s
          : s + (Number(a.amount) || 0),
      0,
    );
    const defaultBalance = Math.max(0, walletBal - customSum);
    const targetTitle = (payingItem?.title || '').trim().toLowerCase();

    return allocs.map((a, idx) => {
      const isDefault = a.id.startsWith('default_') || idx === 0;
      const baseAmt = Number(a.amount) || 0;
      const effectiveAmt = isDefault ? defaultBalance : baseAmt;
      const ownerLower = (a.owner || '').trim().toLowerCase();
      const isReserved =
        a.fundState === 'reserved' ||
        a.fundState === 'savings' ||
        a.fundState === 'amanat' ||
        a.availabilityStatus === 'reserved' ||
        a.availabilityStatus === 'savings' ||
        a.availabilityStatus === 'external' ||
        ownerLower === 'reserved' ||
        ownerLower === 'savings' ||
        (a.reservedAmount !== undefined &&
          a.reservedAmount >= baseAmt &&
          baseAmt > 0);
      const isSpendable =
        !Boolean(a.isLocked) &&
        !isReserved &&
        (a.fundState === 'spendable' ||
          ownerLower === 'you' ||
          ownerLower === 'self' ||
          ownerLower === '');
      const envName =
        a.purpose || (isDefault ? 'Main Envelope' : `Envelope ${idx + 1}`);
      const isMatchedExpense =
        Boolean(targetTitle) &&
        !isDefault &&
        envName.trim().toLowerCase() === targetTitle;
      return {
        id: a.id,
        name: envName,
        owner: isReserved
          ? a.fundState === 'savings'
            ? 'Savings'
            : a.fundState === 'amanat'
              ? a.owner || 'Amanat'
              : 'Reserved'
          : a.owner || 'You',
        isReserved,
        isSpendable,
        isLocked: Boolean(a.isLocked),
        amount: effectiveAmt,
        isMatchedExpense,
      };
    });
  }, [payWalletKey, snapshot, getWalletBalanceByKey, payingItem?.title]);

  const selectedPayEnvelope = useMemo(
    () => payWalletEnvelopes.find((e) => e.id === payEnvelopeId) ?? null,
    [payWalletEnvelopes, payEnvelopeId],
  );

  const isPayWalletLocked = useMemo(() => {
    if (!payWalletKey || !snapshot?.sourceOwnership) return false;
    return Boolean(snapshot.sourceOwnership[payWalletKey]?.isLocked);
  }, [payWalletKey, snapshot]);

  // Helper: find a wallet + envelope matching an expense title (from imported expense envelopes)
  const findMatchingEnvelopeForExpense = useCallback(
    (expenseTitle: string) => {
      const target = expenseTitle.trim().toLowerCase();
      if (!target || !snapshot?.sourceOwnership) return null;

      let bestMatch: {
        walletKey: string;
        walletName: string;
        envelopeId: string;
        envelopeName: string;
        amount: number;
      } | null = null;

      for (const [wKey, ownership] of Object.entries(
        snapshot.sourceOwnership,
      )) {
        const allocs = ownership?.allocations;
        if (!allocs || allocs.length === 0) continue;
        for (const a of allocs) {
          if (a.id.startsWith('default_')) continue;
          const purposeClean = (a.purpose || '').trim().toLowerCase();
          if (purposeClean && purposeClean === target) {
            const amt = Number(a.amount) || 0;
            const wName =
              walletOptions.find((w) => w.key === wKey)?.name ||
              (wKey.startsWith('bank:')
                ? `Bank: ${wKey.replace('bank:', '')}`
                : wKey.startsWith('custom:')
                  ? wKey.replace('custom:', '')
                  : wKey);
            if (!bestMatch || amt > bestMatch.amount) {
              bestMatch = {
                walletKey: wKey,
                walletName: wName,
                envelopeId: a.id,
                envelopeName: a.purpose || expenseTitle,
                amount: amt,
              };
            }
          }
        }
      }
      return bestMatch;
    },
    [snapshot, walletOptions],
  );

  const getWalletSpendableBalance = useCallback(
    (walletKey: string): number => {
      const gross = getWalletBalanceByKey(walletKey);
      if (gross <= 0) return 0;
      const o = snapshot?.sourceOwnership?.[walletKey];
      if (!o) return walletKey.startsWith('custom:') ? 0 : gross;
      if (o.isLocked) return 0;

      const allocs = o.allocations;
      if (allocs && allocs.length > 0) {
        const defaultIdx = allocs.findIndex(
          (a, idx) => a.id.startsWith('default_') || idx === 0,
        );
        const customSum = allocs.reduce(
          (s, a, idx) => (idx === defaultIdx ? s : s + (Number(a.amount) || 0)),
          0,
        );
        const defaultBal = Math.max(0, gross - customSum);
        return allocs.reduce((sum, a, idx) => {
          if (a.isLocked) return sum;
          const ownerLower = (a.owner || '').trim().toLowerCase();
          const isNonSpendable =
            a.fundState === 'reserved' ||
            a.fundState === 'savings' ||
            a.fundState === 'amanat' ||
            a.availabilityStatus === 'reserved' ||
            a.availabilityStatus === 'savings' ||
            a.availabilityStatus === 'external' ||
            ownerLower === 'reserved' ||
            ownerLower === 'savings';
          if (isNonSpendable) return sum;
          if (
            a.fundState === 'spendable' ||
            ownerLower === 'you' ||
            ownerLower === 'self' ||
            ownerLower === ''
          ) {
            const amt = idx === defaultIdx ? defaultBal : Number(a.amount) || 0;
            return sum + Math.max(0, amt - (Number(a.reservedAmount) || 0));
          }
          return sum;
        }, 0);
      }

      if (typeof o.hasOwnThisMoney === 'boolean' && !o.hasOwnThisMoney)
        return 0;
      if (
        o.fundState === 'reserved' ||
        o.fundState === 'savings' ||
        o.fundState === 'amanat'
      )
        return 0;
      return Math.max(0, gross - (Number(o.reservedAmount) || 0));
    },
    [getWalletBalanceByKey, snapshot],
  );

  // Open Pay modal for an expense, auto-selecting matching wallet & envelope if imported,
  // otherwise preferring spendable funds with Cash in Hand (`in_hand`) as top priority
  const openPayModalForExpense = useCallback(
    (target: PlannedExpense, customAmount?: number) => {
      const cycleState = getCyclePaymentState(
        target,
        activeCycleKey,
        activeMonth.offset === 0,
      );
      const remaining = Math.max(
        1,
        target.expectedAmount - cycleState.actualPaidAmount,
      );
      const isPartialCustom =
        typeof customAmount === 'number' &&
        customAmount > 0 &&
        customAmount < remaining;
      const initialAmt = isPartialCustom ? Math.round(customAmount) : remaining;

      setPayingItem(target);
      setPayMode(isPartialCustom ? 'partial' : 'full');
      setPayAmount(String(initialAmt));

      const matched = findMatchingEnvelopeForExpense(target.title);
      if (matched) {
        setPayWalletKey(matched.walletKey);
        setPayEnvelopeId(matched.envelopeId);
        setAutoMatchedEnvelopeInfo({
          walletKey: matched.walletKey,
          walletName: matched.walletName,
          envelopeId: matched.envelopeId,
          envelopeName: matched.envelopeName,
        });
      } else {
        setAutoMatchedEnvelopeInfo(null);
        const inHandOption = walletOptions.find((w) => w.key === 'in_hand');
        const inHandSpendable = inHandOption
          ? getWalletSpendableBalance('in_hand')
          : 0;

        const preferredWallet =
          (inHandOption && inHandSpendable >= initialAmt
            ? inHandOption
            : null) ||
          walletOptions.find(
            (w) => getWalletSpendableBalance(w.key) >= initialAmt,
          ) ||
          (inHandOption && inHandSpendable > 0 ? inHandOption : null) ||
          walletOptions.find((w) => getWalletSpendableBalance(w.key) > 0) ||
          walletOptions.find((w) => w.balance >= initialAmt) ||
          walletOptions[0];

        setPayWalletKey(preferredWallet?.key || 'in_hand');
        setPayEnvelopeId('');
      }
    },
    [
      findMatchingEnvelopeForExpense,
      walletOptions,
      getWalletSpendableBalance,
      getCyclePaymentState,
      activeCycleKey,
      activeMonth.offset,
    ],
  );

  // Keep payEnvelopeId synced whenever the selected wallet changes in the Pay modal
  useEffect(() => {
    if (!payingItem) return;
    if (payWalletEnvelopes.length === 0) {
      if (payEnvelopeId !== '') setPayEnvelopeId('');
      return;
    }
    const stillValid = payWalletEnvelopes.some((e) => e.id === payEnvelopeId);
    if (!stillValid) {
      const targetAmt = Number(payAmount) || 0;
      const matched = payWalletEnvelopes.find(
        (e) => e.isMatchedExpense && !e.isLocked,
      );
      const preferred =
        matched ||
        payWalletEnvelopes.find(
          (e) => e.isSpendable && e.amount >= targetAmt,
        ) ||
        payWalletEnvelopes.find((e) => e.isSpendable && e.amount > 0) ||
        payWalletEnvelopes.find(
          (e) => !e.isLocked && !e.isReserved && e.amount > 0,
        ) ||
        payWalletEnvelopes.find((e) => !e.isLocked && e.amount > 0) ||
        payWalletEnvelopes[0];
      setPayEnvelopeId(preferred?.id || '');
    }
  }, [payingItem, payWalletEnvelopes, payEnvelopeId, payAmount]);

  // Helper: determine whether a plannedExpense belongs to the selected budget cycle
  const itemMatchesMonth = useCallback(
    (
      p: PlannedExpense,
      cycleStart: Date,
      cycleEnd: Date,
      isCurrentMonth: boolean,
    ): boolean => {
      return doesExpenseMatchBudgetCycle(
        p,
        activeCycleKey,
        cycleStart,
        cycleEnd,
        isCurrentMonth,
      );
    },
    [activeCycleKey],
  );

  const useDemoExpenses =
    (!user || isGuest) &&
    (!user || !loading) &&
    plannedList.length === 0 &&
    expendituresList.length === 0;

  const activePlannedList = useMemo(
    () =>
      useDemoExpenses ? getDemoPlannedExpenses(activeCycleKey) : plannedList,
    [useDemoExpenses, activeCycleKey, plannedList],
  );

  // Calculate selected month's totals
  const monthlyMetrics = useMemo(() => {
    let monthlyRecurring = 0;
    let oneTimeCurrentMonth = 0;
    let paidTotal = 0;

    const cycleStart = activeMonth.startDate;
    const cycleEnd = activeMonth.endDate;
    const isCurrentMonth = activeMonth.offset === 0;

    // From plannedExpenses
    activePlannedList.forEach((p) => {
      if (!itemMatchesMonth(p, cycleStart, cycleEnd, isCurrentMonth)) return;

      const amt = p.expectedAmount || 0;
      const isGlobalWishList =
        p.expenseType === 'wish_list' ||
        p.priority === 'wish_list' ||
        p.isGlobal;
      const effectiveFreq =
        p.frequency || (p.recurrence !== 'one_time' ? p.recurrence : undefined);
      const isOneTime =
        p.expenseType === 'one_time' ||
        p.expenseType === 'event_based' ||
        p.recurrence === 'one_time';

      let monthAmt = 0;
      if (isGlobalWishList) {
        monthAmt = amt;
        oneTimeCurrentMonth += amt;
      } else if (!isOneTime && effectiveFreq === 'monthly') {
        monthAmt = amt;
        monthlyRecurring += amt;
      } else if (!isOneTime && effectiveFreq === 'weekly') {
        monthAmt = amt * 4.33;
        monthlyRecurring += monthAmt;
      } else if (!isOneTime && effectiveFreq === 'daily') {
        monthAmt = amt * 30;
        monthlyRecurring += monthAmt;
      } else if (!isOneTime && effectiveFreq === 'yearly') {
        monthAmt = amt / 12;
        monthlyRecurring += monthAmt;
      } else {
        monthAmt = amt;
        oneTimeCurrentMonth += amt;
      }

      if (monthAmt > 0) {
        // Match exact getCyclePaymentState logic used by Homepage ExpenseAnalytics
        const cycleState = getCyclePaymentState(p, activeCycleKey, isCurrentMonth);
        if (cycleState.paymentStatus === 'paid') {
          paidTotal += monthAmt;
        } else {
          const rawCyclePaid = resolveExpensePaidInCycle(
            p,
            monthAmt,
            activeCycleKey,
            cycleStart,
            cycleEnd,
            isCurrentMonth,
          );
          paidTotal += Math.min(
            monthAmt,
            Math.max(rawCyclePaid, Number(cycleState.actualPaidAmount) || 0),
          );
        }
      }
    });

    // From expenditures
    expendituresList.forEach((e) => {
      const amt = e.amount || 0;
      let monthAmt = 0;
      if (e.type === 'recurring') {
        if (e.frequency === 'monthly') monthAmt = amt;
        else if (e.frequency === 'weekly') monthAmt = amt * 4.33;
        else if (e.frequency === 'daily') monthAmt = amt * 30;
        monthlyRecurring += monthAmt;
      } else if (e.dueDate) {
        if (isDateInBudgetCycle(e.dueDate, cycleStart, cycleEnd)) {
          monthAmt = amt;
          oneTimeCurrentMonth += amt;
        }
      }
      if (monthAmt > 0 && e.isPaid) {
        paidTotal += monthAmt;
      }
    });

    const totalThisMonth = Math.round(monthlyRecurring + oneTimeCurrentMonth);
    const paidThisMonth = Math.round(paidTotal);
    const pendingThisMonth = Math.max(0, totalThisMonth - paidThisMonth);

    return {
      monthlyRecurring: Math.round(monthlyRecurring),
      oneTimeCurrentMonth: Math.round(oneTimeCurrentMonth),
      totalThisMonth,
      paidThisMonth,
      pendingThisMonth,
    };
  }, [
    activePlannedList,
    expendituresList,
    activeMonth,
    activeCycleKey,
    itemMatchesMonth,
    getCyclePaymentState,
  ]);

  // Loans due in the currently viewed budget cycle that aren't yet added as an expense
  const dueLoansInMonth = useMemo(() => {
    const linkedIds = new Set(
      plannedList
        .map((p) => (p as PlannedExpense & { linkedLoanId?: string }).linkedLoanId)
        .filter((id): id is string => Boolean(id)),
    );
    return loansList
      .filter((l) => {
        if (l.isSettled || l.type !== 'borrow' || !l.id) return false;
        if (linkedIds.has(l.id)) return false;
        const rem = Math.max(0, (Number(l.amount) || 0) - (Number(l.paidAmount) || 0));
        if (rem <= 0) return false;
        if (!l.dueDate) return false;
        return isDateInBudgetCycle(l.dueDate, activeMonth.startDate, activeMonth.endDate);
      })
      .map((l) => ({
        loan: l,
        remaining: Math.max(0, (Number(l.amount) || 0) - (Number(l.paidAmount) || 0)),
        dueIso: (() => {
          const dt =
            l.dueDate instanceof Timestamp
              ? l.dueDate.toDate()
              : new Date(l.dueDate as Date);
          return toLocalIsoDate(dt);
        })(),
      }));
  }, [loansList, plannedList, activeMonth.startDate, activeMonth.endDate]);

  // One-tap include a due loan into the expense list for the active month
  const handleIncludeLoanAsExpense = async (entry: {
    loan: LoanRecord;
    remaining: number;
    dueIso: string;
  }) => {
    if (!user?.uid || !entry.loan.id || includingLoanId) return;
    setIncludingLoanId(entry.loan.id);
    try {
      const payload: Omit<PlannedExpense, 'id'> & {
        linkedLoanId: string;
        linkedLoanReturnKey?: string;
        linkedLoanReturnEnvelopeId?: string;
        linkedLoanCounterparty?: string;
      } = {
        userId: user.uid,
        title: `Loan: ${entry.loan.counterparty || 'Repayment'}`,
        category: 'Loans',
        expectedAmount: entry.remaining,
        actualPaidAmount: 0,
        paymentStatus: 'pending',
        expenseType: 'one_time',
        priority: 'essential',
        recurrence: 'one_time',
        frequency: 'one_time',
        dueDate: entry.dueIso,
        dueDates: [entry.dueIso],
        monthlyDueDates: [toMonthlyDueDateEntry(activeCycleKey, entry.dueIso)],
        payments: [],
        notes: entry.loan.note || `Linked to loan from ${entry.loan.counterparty}`,
        createdAt: new Date(),
        linkedLoanId: entry.loan.id,
        linkedLoanCounterparty: entry.loan.counterparty,
        ...(entry.loan.fromSource &&
        entry.loan.fromSource !== 'outside' &&
        entry.loan.fromSourceKey
          ? {
              linkedLoanReturnKey: entry.loan.fromSourceKey,
              ...(entry.loan.fromEnvelopeId
                ? { linkedLoanReturnEnvelopeId: entry.loan.fromEnvelopeId }
                : {}),
            }
          : {}),
      };
      const ref = await addDoc(collection(db, 'plannedExpenses'), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      setPlannedList((prev) => [{ id: ref.id, ...payload }, ...prev]);
    } catch (err) {
      console.error('Failed to include loan as expense:', err);
      setActionError('Could not add loan as expense. Please try again.');
    } finally {
      setIncludingLoanId(null);
    }
  };

  // Wrapper around updateBudgetStartDay that prompts to shift existing expense due dates
  const handleBudgetStartDayChange = async (newDay: number): Promise<boolean> => {
    const oldDay = budgetStartDay;
    const ok = await updateBudgetStartDay(newDay);
    if (!ok || newDay === oldDay) return ok;

    const datedCount = plannedList.filter((p) => Boolean(p.dueDate)).length;
    if (datedCount > 0) {
      const delta = newDay - oldDay;
      setShiftDatesPrompt({ oldDay, newDay, delta, count: datedCount });
    }
    return true;
  };

  const handleConfirmShiftExpenseDates = async () => {
    if (!shiftDatesPrompt || shiftingDates) return;
    setShiftingDates(true);
    try {
      const shiftIso = (iso: string, delta: number): string => {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
        if (!m) return iso;
        const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + delta);
        return toLocalIsoDate(dt);
      };

      const { delta } = shiftDatesPrompt;
      const updates: PlannedExpense[] = [];

      for (const p of plannedList) {
        if (!p.id || !p.dueDate) {
          updates.push(p);
          continue;
        }
        const baseIso =
          typeof p.dueDate === 'string'
            ? p.dueDate.slice(0, 10)
            : toLocalIsoDate(
                p.dueDate instanceof Timestamp
                  ? p.dueDate.toDate()
                  : new Date(p.dueDate),
              );
        const nextDue = shiftIso(baseIso, delta);
        const nextDueDates = Array.isArray(p.dueDates)
          ? p.dueDates.map((d) => shiftIso(d, delta))
          : undefined;
        const nextMonthly = Array.isArray(p.monthlyDueDates)
          ? p.monthlyDueDates.map((entry) => ({
              ...entry,
              ...toMonthlyDueDateEntry(entry.monthKey, shiftIso(entry.date, delta)),
            }))
          : undefined;

        const patch: Record<string, unknown> = { dueDate: nextDue };
        if (nextDueDates) patch.dueDates = nextDueDates;
        if (nextMonthly) patch.monthlyDueDates = nextMonthly;

        await updateDoc(doc(db, 'plannedExpenses', p.id), patch);
        updates.push({
          ...p,
          dueDate: nextDue,
          ...(nextDueDates ? { dueDates: nextDueDates } : {}),
          ...(nextMonthly ? { monthlyDueDates: nextMonthly } : {}),
        });
      }

      setPlannedList(updates);
      setShiftDatesPrompt(null);
    } catch (err) {
      console.error('Failed to shift expense due dates:', err);
      setActionError('Failed to shift expense dates. Please try again.');
    } finally {
      setShiftingDates(false);
    }
  };

  // Filtered List (scoped to selected month; expenses without a date appear at the end)
  const filteredList = useMemo(() => {
    const matched = activePlannedList.filter((item) => {
      if (
        !itemMatchesMonth(
          item,
          activeMonth.startDate,
          activeMonth.endDate,
          activeMonth.offset === 0,
        )
      ) {
        return false;
      }
      if (selectedCategory !== 'all' && item.category !== selectedCategory)
        return false;
      const cycleState = getCyclePaymentState(
        item,
        activeCycleKey,
        activeMonth.offset === 0,
      );
      if (statusFilter === 'pending' && cycleState.paymentStatus === 'paid')
        return false;
      if (statusFilter === 'paid' && cycleState.paymentStatus !== 'paid')
        return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.notes || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    const hasDate = (item: PlannedExpense) => {
      const single = formatDueDate(item.dueDate);
      const multi =
        Array.isArray(item.dueDates) &&
        item.dueDates.filter(Boolean).length > 0;
      const isWeekly =
        (item.frequency === 'weekly' || item.recurrence === 'weekly') &&
        typeof item.weeklyDay === 'number';
      return Boolean(single || multi || isWeekly);
    };

    return [...matched].sort((a, b) => {
      const aHas = hasDate(a);
      const bHas = hasDate(b);
      if (aHas && !bHas) return -1;
      if (!aHas && bHas) return 1;
      return 0;
    });
  }, [
    activePlannedList,
    selectedCategory,
    statusFilter,
    searchQuery,
    activeMonth,
    activeCycleKey,
    itemMatchesMonth,
    getCyclePaymentState,
  ]);

  const toLocalIso = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // Resolve the effective due date for a given cycle (uses monthlyDueDates first, then projects recurring day)
  const resolveCycleDueDate = useCallback(
    (item: PlannedExpense, cycle: (typeof monthOptions)[number]): string => {
      const cycleKey = `${cycle.year}-${cycle.month}`;
      const explicit = Array.isArray(item.monthlyDueDates)
        ? item.monthlyDueDates.find((m) => m.monthKey === cycleKey)?.date
        : undefined;
      if (explicit) return explicit;

      const baseIso =
        (Array.isArray(item.dueDates) && item.dueDates[0]) ||
        formatDueDate(item.dueDate);
      if (!baseIso) return '';

      const isOneTime =
        item.expenseType === 'one_time' ||
        item.expenseType === 'event_based' ||
        item.recurrence === 'one_time';
      if (
        isOneTime ||
        isDateInBudgetCycle(baseIso, cycle.startDate, cycle.endDate)
      ) {
        return baseIso;
      }

      // Project day-of-month from baseIso into target cycle for recurring expenses
      const parts = baseIso.split('-').map(Number);
      if (parts.length !== 3 || parts.some(Number.isNaN)) return baseIso;
      const targetDay = parts[2];

      const startDayOnly = new Date(
        cycle.startDate.getFullYear(),
        cycle.startDate.getMonth(),
        cycle.startDate.getDate(),
      );
      const endDayOnly = new Date(
        cycle.endDate.getFullYear(),
        cycle.endDate.getMonth(),
        cycle.endDate.getDate(),
      );

      // Try placing targetDay in endDate's calendar month or startDate's calendar month
      const candEndLast = new Date(
        endDayOnly.getFullYear(),
        endDayOnly.getMonth() + 1,
        0,
      ).getDate();
      const candEnd = new Date(
        endDayOnly.getFullYear(),
        endDayOnly.getMonth(),
        Math.min(targetDay, candEndLast),
      );
      if (candEnd >= startDayOnly && candEnd <= endDayOnly)
        return toLocalIso(candEnd);

      const candStartLast = new Date(
        startDayOnly.getFullYear(),
        startDayOnly.getMonth() + 1,
        0,
      ).getDate();
      const candStart = new Date(
        startDayOnly.getFullYear(),
        startDayOnly.getMonth(),
        Math.min(targetDay, candStartLast),
      );
      if (candStart >= startDayOnly && candStart <= endDayOnly)
        return toLocalIso(candStart);

      return toLocalIso(startDayOnly);
    },
    [],
  );

  const _handleSaveCycleDueDate = async (
    target: PlannedExpense,
    cycleKey: string,
    newDate: string,
  ) => {
    if (!target.id || !newDate) return;
    const existing = Array.isArray(target.monthlyDueDates)
      ? target.monthlyDueDates
      : [];
    const nextMonthlyDates = [
      ...existing.filter((m) => m.monthKey !== cycleKey),
      toMonthlyDueDateEntry(cycleKey, newDate),
    ];
    const firestoreUpdate: Record<string, unknown> = {
      monthlyDueDates: nextMonthlyDates,
    };
    if (activeMonth.offset === 0) {
      firestoreUpdate.dueDate = newDate;
    }
    await updateDoc(doc(db, 'plannedExpenses', target.id), firestoreUpdate);
    const updated: PlannedExpense = {
      ...target,
      monthlyDueDates: nextMonthlyDates,
      ...(activeMonth.offset === 0 ? { dueDate: newDate } : {}),
    };
    setPlannedList((prev) =>
      prev.map((it) => (it.id === target.id ? updated : it)),
    );
    setDetailItem(updated);
    setDetailEditingDue(false);
  };

  const resetForm = () => {
    setEditingItem(null);
    setTitle('');
    setAmount('');
    setDueDate('');
    setNextMonthDueDate('');
    setOmitDate(false);
    setDueDates([]);
    setCustomDateDraft('');
    setWeeklyDay(new Date().getDay());
    setRecurrenceInterval(1);
    setRecurrenceEndDate('');
    setCategory(PAKISTANI_EXPENSE_CATEGORIES?.[0] || 'House rent');
    setCustomCat('');
    setExpenseType('recurring');
    setPriority('essential');
    setFrequency('monthly');
    setNotes('');
    setShowFrequencySection(false);
    setShowRecurrenceSection(false);
    setShowNotesSection(false);
    setFormError(null);
  };

  const openCreateModal = () => {
    resetForm();
    // Default due date to the selected month cycle start if viewing next month
    if (activeMonth.offset === 1) {
      setDueDate(toLocalIso(activeMonth.startDate));
    }
    setOpenAddModal(true);
  };

  const openEditModal = (item: PlannedExpense) => {
    setDetailItem(null);
    setEditingItem(item);
    setTitle(item.title || '');
    setAmount(String(item.expectedAmount || ''));
    const isKnownCat = (
      (PAKISTANI_EXPENSE_CATEGORIES as readonly string[]) || []
    ).includes(item.category);
    if (isKnownCat) {
      setCategory(item.category);
      setCustomCat('');
    } else {
      setCategory('Other expenses');
      setCustomCat(item.category || '');
    }
    const resolvedType: ExpenseTypeOption =
      item.expenseType ||
      (item.isGlobal || item.priority === 'wish_list'
        ? 'wish_list'
        : item.recurrence === 'one_time'
          ? 'one_time'
          : 'recurring');
    setExpenseType(resolvedType);
    setPriority((item.priority as ExpensePriorityOption) || 'essential');
    const rawFreq = item.frequency || item.recurrence || 'monthly';
    const resolvedFreq: ExpenseFrequencyOption =
      rawFreq === 'one_time' ||
      rawFreq === 'daily' ||
      rawFreq === 'weekly' ||
      rawFreq === 'monthly' ||
      rawFreq === 'custom'
        ? rawFreq
        : 'monthly';
    setFrequency(resolvedFreq);
    const primaryDate =
      resolvedType === 'wish_list'
        ? ''
        : resolveCycleDueDate(item, monthOptions[0]) ||
          formatDueDate(item.dueDate);
    const nextDate =
      resolvedType === 'recurring'
        ? resolveCycleDueDate(item, monthOptions[1])
        : '';
    setDueDate(primaryDate);
    setNextMonthDueDate(nextDate);
    setOmitDate(
      !primaryDate && resolvedType !== 'wish_list' && resolvedFreq !== 'weekly',
    );
    setDueDates(
      Array.isArray(item.dueDates)
        ? item.dueDates
        : primaryDate
          ? [primaryDate]
          : [],
    );
    setWeeklyDay(
      typeof item.weeklyDay === 'number' ? item.weeklyDay : new Date().getDay(),
    );
    setRecurrenceInterval(item.recurrenceInterval || 1);
    setRecurrenceEndDate(item.recurrenceEndDate || '');
    setCustomDateDraft('');
    setNotes(item.notes || '');
    setFormError(null);
    setOpenAddModal(true);
  };

  const handleQuickCreateSubmit = async (payload: ExpenseCreatePayload) => {
    if (!user?.uid) return;
    setSaving(true);
    try {
      const mappedType: PlannedExpense['expenseType'] =
        payload.type === 'Recurring' ? 'recurring' : 'one_time';
      const mappedFreq: PlannedExpense['recurrence'] =
        payload.type === 'Recurring' ? 'monthly' : 'one_time';
      const mappedPriority: PlannedExpense['priority'] =
        payload.priority === 'Essential'
          ? 'essential'
          : payload.priority === 'Important'
            ? 'important'
            : 'lifestyle';

      const curCycleKey = `${monthOptions[0].year}-${monthOptions[0].month}`;
      const nextCycleKey = `${monthOptions[1].year}-${monthOptions[1].month}`;
      const existingMonthly = Array.isArray(editingItem?.monthlyDueDates)
        ? editingItem.monthlyDueDates.filter(
            (m) => m.monthKey !== payload.dueDateEntry.monthKey,
          )
        : [];
      const builtMonthlyDates = [...existingMonthly, payload.dueDateEntry];

      if (
        mappedType === 'recurring' &&
        payload.cycleOffset === 0 &&
        monthOptions[1]
      ) {
        const projectedNext = resolveCycleDueDate(
          {
            ...(editingItem || ({} as PlannedExpense)),
            dueDate: payload.dueOn,
            dueDates: [payload.dueOn],
            expenseType: mappedType,
            recurrence: mappedFreq,
          },
          monthOptions[1],
        );
        if (
          projectedNext &&
          !builtMonthlyDates.some((m) => m.monthKey === nextCycleKey)
        ) {
          builtMonthlyDates.push(
            toMonthlyDueDateEntry(nextCycleKey, projectedNext),
          );
        }
      } else if (
        mappedType === 'recurring' &&
        payload.cycleOffset === 1 &&
        !builtMonthlyDates.some((m) => m.monthKey === curCycleKey)
      ) {
        // Keep current cycle untouched if user intentionally added only starting next month
      }

      if (editingItem?.id) {
        const updatePayload: Record<string, unknown> = {
          title: payload.title,
          expectedAmount: payload.amount,
          expenseType: mappedType,
          frequency: mappedFreq,
          recurrence: mappedFreq,
          priority: mappedPriority,
          dueDate: payload.dueOn,
          dueDates: [payload.dueOn],
          monthlyDueDates: builtMonthlyDates,
        };
        await updateDoc(
          doc(db, 'plannedExpenses', editingItem.id),
          updatePayload,
        );
        setPlannedList((prev) =>
          prev.map((it) =>
            it.id === editingItem.id
              ? {
                  ...it,
                  title: payload.title,
                  expectedAmount: payload.amount,
                  expenseType: mappedType,
                  frequency: mappedFreq,
                  recurrence: mappedFreq,
                  priority: mappedPriority,
                  dueDate: payload.dueOn,
                  dueDates: [payload.dueOn],
                  monthlyDueDates: builtMonthlyDates,
                }
              : it,
          ),
        );
      } else {
        const newCat =
          category || PAKISTANI_EXPENSE_CATEGORIES?.[0] || 'Other expenses';
        const firestorePayload: Record<string, unknown> = {
          userId: user.uid,
          title: payload.title,
          category: newCat,
          expectedAmount: payload.amount,
          actualPaidAmount: 0,
          dueDate: payload.dueOn,
          dueDates: [payload.dueOn],
          monthlyDueDates: builtMonthlyDates,
          paymentStatus: 'pending',
          recurrence: mappedFreq,
          frequency: mappedFreq,
          expenseType: mappedType,
          priority: mappedPriority,
          isGlobal: false,
          recurrenceInterval: 1,
          createdAt: serverTimestamp(),
        };
        const ref = await addDoc(
          collection(db, 'plannedExpenses'),
          firestorePayload,
        );
        setPlannedList((prev) => [
          {
            id: ref.id,
            userId: user.uid,
            title: payload.title,
            category: newCat,
            expectedAmount: payload.amount,
            actualPaidAmount: 0,
            dueDate: payload.dueOn,
            dueDates: [payload.dueOn],
            monthlyDueDates: builtMonthlyDates,
            paymentStatus: 'pending',
            recurrence: mappedFreq,
            frequency: mappedFreq,
            expenseType: mappedType,
            priority: mappedPriority,
            isGlobal: false,
            recurrenceInterval: 1,
          },
          ...prev,
        ]);
      }

      resetForm();
      setOpenAddModal(false);
    } catch (err) {
      console.error('Failed to save expense:', err);
      setActionError('Failed to save expense. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const _handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!user?.uid) {
      setFormError('You must be signed in to save an expense.');
      return;
    }
    if (!title.trim()) {
      setFormError('Please enter an expense title.');
      return;
    }
    const numAmt = Number(amount);
    if (!amount || isNaN(numAmt) || numAmt <= 0) {
      setFormError('Please enter a valid amount greater than 0.');
      return;
    }
    const cleanedDates = Array.from(new Set(dueDates.filter(Boolean))).sort();
    const shouldOmitDate = isWishList || (omitDate && frequency !== 'weekly');
    const resolvedPrimaryDate = shouldOmitDate
      ? ''
      : cleanedDates[0] || dueDate;

    setSaving(true);
    try {
      const finalCat =
        category === 'Other expenses' && customCat.trim()
          ? customCat.trim()
          : category;
      const mappedRecurrence: PlannedExpense['recurrence'] = isWishList
        ? 'monthly'
        : frequency;
      const finalExpenseType: ExpenseTypeOption = isWishList
        ? 'wish_list'
        : frequency === 'one_time' && expenseType === 'recurring'
          ? 'one_time'
          : expenseType;
      const trimmedNotes = notes.trim();
      const finalDates = shouldOmitDate
        ? []
        : frequency === 'weekly' || frequency === 'custom'
          ? cleanedDates.length > 0
            ? cleanedDates
            : resolvedPrimaryDate
              ? [resolvedPrimaryDate]
              : []
          : resolvedPrimaryDate
            ? [resolvedPrimaryDate]
            : [];

      const curCycleKey = `${monthOptions[0].year}-${monthOptions[0].month}`;
      const nextCycleKey = `${monthOptions[1].year}-${monthOptions[1].month}`;
      const existingMonthly = Array.isArray(editingItem?.monthlyDueDates)
        ? editingItem.monthlyDueDates.filter(
            (m) => m.monthKey !== curCycleKey && m.monthKey !== nextCycleKey,
          )
        : [];
      const builtMonthlyDates = [...existingMonthly];
      if (!isWishList && resolvedPrimaryDate) {
        builtMonthlyDates.push(
          toMonthlyDueDateEntry(curCycleKey, resolvedPrimaryDate),
        );
      }
      if (!isWishList && finalExpenseType === 'recurring') {
        const resolvedNextDate =
          nextMonthDueDate ||
          (resolvedPrimaryDate
            ? resolveCycleDueDate(
                {
                  ...(editingItem || ({} as PlannedExpense)),
                  dueDate: resolvedPrimaryDate,
                  dueDates: finalDates,
                  expenseType: finalExpenseType,
                  recurrence: mappedRecurrence,
                },
                monthOptions[1],
              )
            : '');
        if (resolvedNextDate) {
          builtMonthlyDates.push(
            toMonthlyDueDateEntry(nextCycleKey, resolvedNextDate),
          );
        }
      }

      if (editingItem?.id) {
        const updatePayload: Record<string, unknown> = {
          title: title.trim(),
          category: finalCat,
          expectedAmount: numAmt,
          dueDate: resolvedPrimaryDate,
          dueDates: finalDates,
          monthlyDueDates: builtMonthlyDates,
          recurrence: mappedRecurrence,
          expenseType: finalExpenseType,
          priority,
          isGlobal: isWishList,
          notes: trimmedNotes || '',
          recurrenceInterval: recurrenceInterval || 1,
          recurrenceEndDate: recurrenceEndDate || '',
        };
        if (!isWishList) {
          updatePayload.frequency = frequency;
          if (frequency === 'weekly') {
            updatePayload.weeklyDay = weeklyDay;
          }
        }

        await updateDoc(
          doc(db, 'plannedExpenses', editingItem.id),
          updatePayload,
        );

        setPlannedList((prev) =>
          prev.map((item) =>
            item.id === editingItem.id
              ? {
                  ...item,
                  title: title.trim(),
                  category: finalCat,
                  expectedAmount: numAmt,
                  dueDate: resolvedPrimaryDate,
                  dueDates: finalDates,
                  monthlyDueDates: builtMonthlyDates,
                  recurrence: mappedRecurrence,
                  expenseType: finalExpenseType,
                  priority,
                  isGlobal: isWishList,
                  recurrenceInterval: recurrenceInterval || 1,
                  recurrenceEndDate: recurrenceEndDate || undefined,
                  ...(isWishList
                    ? { frequency: undefined, weeklyDay: undefined }
                    : {
                        frequency,
                        weeklyDay:
                          frequency === 'weekly' ? weeklyDay : undefined,
                      }),
                  notes: trimmedNotes || undefined,
                }
              : item,
          ),
        );
      } else {
        const newExpense: Omit<PlannedExpense, 'id'> = {
          userId: user.uid,
          title: title.trim(),
          category: finalCat,
          expectedAmount: numAmt,
          actualPaidAmount: 0,
          dueDate: resolvedPrimaryDate,
          dueDates: finalDates,
          monthlyDueDates: builtMonthlyDates,
          paymentStatus: 'pending',
          recurrence: mappedRecurrence,
          expenseType: finalExpenseType,
          priority,
          isGlobal: isWishList,
          recurrenceInterval: recurrenceInterval || 1,
          ...(recurrenceEndDate ? { recurrenceEndDate } : {}),
          ...(isWishList
            ? {}
            : {
                frequency,
                ...(frequency === 'weekly' ? { weeklyDay } : {}),
              }),
          ...(trimmedNotes ? { notes: trimmedNotes } : {}),
          createdAt: new Date(),
        };

        const firestorePayload: Record<string, unknown> = {
          userId: user.uid,
          title: newExpense.title,
          category: newExpense.category,
          expectedAmount: newExpense.expectedAmount,
          actualPaidAmount: 0,
          dueDate: newExpense.dueDate,
          dueDates: finalDates,
          paymentStatus: 'pending',
          recurrence: newExpense.recurrence,
          expenseType: newExpense.expenseType,
          priority: newExpense.priority,
          isGlobal: isWishList,
          recurrenceInterval: recurrenceInterval || 1,
          createdAt: serverTimestamp(),
        };
        if (recurrenceEndDate) {
          firestorePayload.recurrenceEndDate = recurrenceEndDate;
        }
        if (!isWishList) {
          firestorePayload.frequency = frequency;
          if (frequency === 'weekly') {
            firestorePayload.weeklyDay = weeklyDay;
          }
        }
        if (trimmedNotes) {
          firestorePayload.notes = trimmedNotes;
        }

        const docRef = await addDoc(
          collection(db, 'plannedExpenses'),
          firestorePayload,
        );
        setPlannedList((prev) => [{ id: docRef.id, ...newExpense }, ...prev]);
      }

      resetForm();
      setOpenAddModal(false);
    } catch (err) {
      console.error('Error saving expense:', err);
      const errMsg =
        err instanceof Error && err.message
          ? `Could not save expense: ${err.message}`
          : 'Failed to save expense. Please check your connection and try again.';
      setFormError(errMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleExecutePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingItem || !payAmount || !user?.uid) return;
    if (isPayWalletLocked || selectedPayEnvelope?.isLocked) return;
    if (payWalletEnvelopes.length > 0 && !selectedPayEnvelope) return;
    const requestedAmt = Number(payAmount) || 0;
    if (requestedAmt <= 0) return;
    if (requestedAmt > getWalletBalanceByKey(payWalletKey)) return;
    if (selectedPayEnvelope && requestedAmt > selectedPayEnvelope.amount)
      return;

    setPaying(true);
    try {
      const amt = Number(payAmount) || 0;

      // 1. Parse wallet source & update totalCashSnapshots (wallet + envelope allocation)
      let src: TransactionSource = 'in_hand';
      let bName: string | undefined = undefined;
      let cName: string | undefined = undefined;

      if (payWalletKey.startsWith('bank:')) {
        src = 'bank';
        bName = payWalletKey.replace('bank:', '');
      } else if (payWalletKey.startsWith('custom:')) {
        src = 'custom';
        cName = payWalletKey.replace('custom:', '');
      } else {
        src = payWalletKey as TransactionSource;
      }

      let newWalletBalance: number | null = null;
      let newTotalBalance: number | null = null;

      if (snapshot?.sources) {
        const updatedSources: TotalCashSnapshot['sources'] = {
          in_hand: snapshot.sources.in_hand ?? 0,
          bank: { ...(snapshot.sources.bank || {}) },
          easypaisa: snapshot.sources.easypaisa ?? 0,
          jazzcash: snapshot.sources.jazzcash ?? 0,
          other: snapshot.sources.other ?? 0,
          custom: { ...(snapshot.sources.custom || {}) },
        };

        if (src === 'bank' && bName) {
          newWalletBalance = Math.max(
            0,
            (updatedSources.bank[bName] ?? 0) - amt,
          );
          updatedSources.bank[bName] = newWalletBalance;
        } else if (src === 'custom' && cName) {
          newWalletBalance = Math.max(
            0,
            (updatedSources.custom[cName] ?? 0) - amt,
          );
          updatedSources.custom[cName] = newWalletBalance;
        } else if (src !== 'bank' && src !== 'custom') {
          newWalletBalance = Math.max(
            0,
            (Number(updatedSources[src]) || 0) - amt,
          );
          (updatedSources[src] as number) = newWalletBalance;
        }

        const updatedOwnership = applyWalletAllocationDelta(
          snapshot.sourceOwnership,
          payWalletKey,
          -amt,
          selectedPayEnvelope?.id,
          selectedPayEnvelope?.name,
        );

        newTotalBalance = computeTotalAmount({
          ...snapshot,
          sources: updatedSources,
          sourceOwnership: updatedOwnership,
        });

        const updatedSnapshot: TotalCashSnapshot = {
          ...snapshot,
          sources: updatedSources,
          sourceOwnership: updatedOwnership,
          totalAmount: newTotalBalance,
          updatedAt: new Date(),
        };

        await setDoc(
          doc(db, 'totalCashSnapshots', snapshotDocId || user.uid),
          { ...updatedSnapshot, updatedAt: serverTimestamp() },
          { merge: true },
        );
        setSnapshot(updatedSnapshot);
      }

      // 2. Record cash deduction transaction with current logged-in userId & envelope metadata
      await addDoc(collection(db, 'cashTransactions'), {
        userId: user.uid,
        amount: amt,
        type: 'deduct',
        source: src,
        category: 'expenditure',
        eventType: 'expense',
        expenseCategory: payingItem.category,
        walletName: bName || cName || src,
        envelopeId: selectedPayEnvelope?.id || null,
        envelopeName: selectedPayEnvelope?.name || null,
        balanceAfter: newWalletBalance,
        balanceSnapshot: newTotalBalance,
        note: selectedPayEnvelope
          ? `Paid expense: ${payingItem.title} (${selectedPayEnvelope.name})`
          : `Paid expense: ${payingItem.title}`,
        BankName: bName || null,
        customPaymentHeadName: cName || null,
        createdAt: serverTimestamp(),
      });

      // 3. Persist updated payment status to plannedExpenses in Firestore (including per-cycle state)
      if (payingItem.id) {
        const cycleState = getCyclePaymentState(
          payingItem,
          activeCycleKey,
          activeMonth.offset === 0,
        );
        const nextPayments = [
          ...cycleState.payments,
          { amount: amt, date: new Date().toISOString() },
        ];
        const newPaid = Math.round(
          nextPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0),
        );
        const newStatus: PlannedExpense['paymentStatus'] =
          newPaid >= payingItem.expectedAmount ? 'paid' : 'partially_paid';

        const nextCyclePayments = {
          ...(payingItem.cyclePayments || {}),
          [activeCycleKey]: {
            actualPaidAmount: newPaid,
            paymentStatus: newStatus,
            payments: nextPayments,
          },
        };

        const firestoreUpdate: Record<string, unknown> = {
          cyclePayments: nextCyclePayments,
        };
        if (activeMonth.offset === 0) {
          firestoreUpdate.actualPaidAmount = newPaid;
          firestoreUpdate.payments = nextPayments;
          firestoreUpdate.paymentStatus = newStatus;
        }

        await updateDoc(
          doc(db, 'plannedExpenses', payingItem.id),
          firestoreUpdate,
        );

        // Sync back to Loans collection if this expense was included from a due loan
        const linkedLoanId = (
          payingItem as PlannedExpense & { linkedLoanId?: string }
        ).linkedLoanId;
        if (linkedLoanId) {
          const linkedLoan = loansList.find((l) => l.id === linkedLoanId);
          if (linkedLoan) {
            const nextLoanPaid = Math.min(
              Number(linkedLoan.amount) || 0,
              (Number(linkedLoan.paidAmount) || 0) + amt,
            );
            const settled = nextLoanPaid >= (Number(linkedLoan.amount) || 0);
            await updateDoc(doc(db, 'loans', linkedLoanId), {
              paidAmount: nextLoanPaid,
              isSettled: settled,
              updatedAt: serverTimestamp(),
            });
            setLoansList((prev) =>
              prev.map((l) =>
                l.id === linkedLoanId
                  ? { ...l, paidAmount: nextLoanPaid, isSettled: settled }
                  : l,
              ),
            );
            // If loan originally came from an own wallet (not third-party), return money to that wallet
            const returnKey = (
              payingItem as PlannedExpense & { linkedLoanReturnKey?: string }
            ).linkedLoanReturnKey;
            const returnEnvId = (
              payingItem as PlannedExpense & { linkedLoanReturnEnvelopeId?: string }
            ).linkedLoanReturnEnvelopeId;
            if (returnKey && snapshot && snapshotDocId && returnKey !== payWalletKey) {
              const retSources: TotalCashSnapshot['sources'] = {
                in_hand: snapshot.sources.in_hand ?? 0,
                easypaisa: snapshot.sources.easypaisa ?? 0,
                jazzcash: snapshot.sources.jazzcash ?? 0,
                other: snapshot.sources.other ?? 0,
                bank: { ...(snapshot.sources.bank || {}) },
                custom: { ...(snapshot.sources.custom || {}) },
              };
              if (returnKey === 'in_hand') retSources.in_hand += amt;
              else if (returnKey === 'easypaisa') retSources.easypaisa += amt;
              else if (returnKey === 'jazzcash') retSources.jazzcash += amt;
              else if (returnKey === 'other') retSources.other += amt;
              else if (returnKey.startsWith('bank:')) {
                const rn = returnKey.slice(5);
                retSources.bank[rn] = (retSources.bank[rn] ?? 0) + amt;
              } else if (returnKey.startsWith('custom:')) {
                const rn = returnKey.slice(7);
                retSources.custom[rn] = (retSources.custom[rn] ?? 0) + amt;
              }
              const retOwnership = returnEnvId
                ? applyWalletAllocationDelta(
                    snapshot.sourceOwnership,
                    returnKey,
                    amt,
                    returnEnvId,
                  )
                : snapshot.sourceOwnership;
              await updateDoc(doc(db, 'totalCashSnapshots', snapshotDocId), {
                sources: retSources,
                sourceOwnership: retOwnership || {},
                totalAmount: computeTotalAmount({
                  ...snapshot,
                  sources: retSources,
                  sourceOwnership: retOwnership,
                }),
                updatedAt: serverTimestamp(),
              });
            }
          }
        }

        setPlannedList((prev) =>
          prev.map((item) =>
            item.id === payingItem.id
              ? {
                  ...item,
                  cyclePayments: nextCyclePayments,
                  ...(activeMonth.offset === 0
                    ? {
                        actualPaidAmount: newPaid,
                        payments: nextPayments,
                        paymentStatus: newStatus,
                      }
                    : {}),
                }
              : item,
          ),
        );
      }

      setPayingItem(null);
      setPayAmount('');
      setPayEnvelopeId('');
      setAutoMatchedEnvelopeInfo(null);
    } catch (err) {
      console.error('Failed to pay expense:', err);
      setActionError('Failed to record payment. Please try again.');
    } finally {
      setPaying(false);
    }
  };

  const handleUpdateDetailPayments = async (
    target: PlannedExpense,
    nextPayments: { amount: number; date: string }[],
  ) => {
    if (!target.id || detailSavingPay) return;
    setDetailSavingPay(true);
    try {
      const nextPaid = Math.round(
        nextPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0),
      );
      const total = Number(target.expectedAmount) || 0;
      const nextStatus: PlannedExpense['paymentStatus'] =
        nextPaid >= total && total > 0
          ? 'paid'
          : nextPaid > 0
            ? 'partially_paid'
            : 'pending';

      const nextCyclePayments = {
        ...(target.cyclePayments || {}),
        [activeCycleKey]: {
          actualPaidAmount: nextPaid,
          paymentStatus: nextStatus,
          payments: nextPayments,
        },
      };

      const firestoreUpdate: Record<string, unknown> = {
        cyclePayments: nextCyclePayments,
      };
      // Keep top-level fields synced when updating Current Month so homepage & affordability stay in sync
      if (activeMonth.offset === 0) {
        firestoreUpdate.payments = nextPayments;
        firestoreUpdate.actualPaidAmount = nextPaid;
        firestoreUpdate.paymentStatus = nextStatus;
      }

      await updateDoc(doc(db, 'plannedExpenses', target.id), firestoreUpdate);

      const updated: PlannedExpense = {
        ...target,
        cyclePayments: nextCyclePayments,
        ...(activeMonth.offset === 0
          ? {
              payments: nextPayments,
              actualPaidAmount: nextPaid,
              paymentStatus: nextStatus,
            }
          : {}),
      };
      setPlannedList((prev) =>
        prev.map((it) => (it.id === target.id ? updated : it)),
      );
      setDetailItem(updated);
    } catch (err) {
      console.error('Failed to update payments:', err);
      setDetailPayError('Could not save payment. Please try again.');
    } finally {
      setDetailSavingPay(false);
    }
  };

  const handleDeleteExpense = async (id?: string) => {
    if (!id) return;
    if (!confirm('Are you sure you want to delete this expense?')) return;
    try {
      await deleteDoc(doc(db, 'plannedExpenses', id));
      setPlannedList((prev) => prev.filter((p) => p.id !== id));
      setDetailItem((cur) => (cur?.id === id ? null : cur));
    } catch (err) {
      console.error('Error deleting expense:', err);
      setActionError('Failed to delete expense. Please try again.');
    }
  };

  const inputClass = `w-full px-3.5 py-2.5 rounded-xl text-sm border transition focus:outline-none focus:ring-2 ${
    isDark
      ? 'bg-slate-800/80 border-slate-700/80 text-white placeholder-slate-400 focus:border-blue-500 focus:ring-blue-500/20'
      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-blue-500/20'
  }`;

  const _labelClass = `block text-xs font-semibold mb-1.5 ${
    isDark ? 'text-slate-300' : 'text-slate-700'
  }`;

  return (
    <div
      className={`min-h-screen antialiased font-sans pb-16 transition-colors ${
        isDark ? 'bg-slate-950 text-white' : 'bg-[#f8fafc] text-slate-900'
      }`}
    >
      <div className="mx-auto flex min-h-screen w-full max-w-4xl flex-col px-4 pt-6 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="mb-6 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <Link
              href="/finance"
              className={`p-2.5 shrink-0 rounded-xl border transition-all cursor-pointer ${
                isDark
                  ? 'bg-slate-900 border-slate-700/70 text-slate-400 hover:text-white hover:border-slate-600'
                  : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900 shadow-xs'
              }`}
            >
              <ArrowLeft size={18} />
            </Link>
            <div className="min-w-0">
              <h1
                className={`text-xl sm:text-2xl font-bold tracking-tight truncate ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              >
                Monthly Expenses
              </h1>
              <p
                className={`text-xs truncate ${isDark ? 'text-neutral-400' : 'text-slate-500'}`}
              >
                Track recurring, one-time &amp; wish list expenses
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            aria-label="Add Expense"
            className="flex h-11 w-11 sm:h-auto sm:w-auto shrink-0 items-center justify-center gap-1.5 sm:px-4 sm:py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer active:scale-95"
          >
            <Plus className="size-6 sm:size-4" strokeWidth={2.5} />
            <span className="hidden sm:inline">Add Expense</span>
          </button>
        </header>

        {/* Month Switcher: Current Month (default) & Next Month */}
        <div className="mb-4 flex items-center justify-between gap-2 flex-wrap">
          <div
            className={`inline-flex rounded-2xl p-1 border ${
              isDark
                ? 'bg-slate-900 border-slate-700/70'
                : 'bg-white border-slate-200 shadow-2xs'
            }`}
          >
            {monthOptions.map((m) => {
              const active = selectedMonthOffset === m.offset;
              return (
                <button
                  key={m.offset}
                  type="button"
                  onClick={() => setSelectedMonthOffset(m.offset)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs'
                      : isDark
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CalendarDays size={13} />
                  <span>{m.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      active
                        ? 'bg-white/20 text-white'
                        : isDark
                          ? 'bg-white/5 text-slate-400'
                          : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {m.offset === 0 ? 'Current' : 'Next'}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowCycleSettings((prev) => !prev)}
            title="Change budget month start day"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
              showCycleSettings
                ? 'border-indigo-500 bg-indigo-600/15 text-indigo-400'
                : isDark
                  ? 'bg-slate-900 border-slate-700/70 text-slate-400 hover:text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            <Settings2 size={13} />
            <span>Starting day of the month: {budgetStartDay}</span>
          </button>
        </div>

        {/* Collapsible compact Month Start Day form (hidden by default) */}
        {showCycleSettings && (
          <div
            className={`mb-4 rounded-2xl border p-4 transition-colors ${
              isDark
                ? 'bg-slate-900 border-slate-700/70'
                : 'bg-white border-slate-200 shadow-xs'
            }`}
          >
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-bold">
                Salary / Month Start Date
              </span>
              <span
                className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
              >
                Active: {activeMonth.rangeLabel}
              </span>
            </div>
            <BudgetStartDayPickerBody
              currentDay={budgetStartDay}
              onSave={handleBudgetStartDayChange}
              saving={savingBudgetStartDay}
              isDark={isDark}
              compact
              onClose={() => setShowCycleSettings(false)}
            />
          </div>
        )}

        {/* One-tap include banner for loans due in the currently viewed month */}
        {dueLoansInMonth.length > 0 && (
          <div
            className={`mb-4 rounded-2xl border p-3.5 ${
              isDark
                ? 'border-amber-500/30 bg-amber-500/10'
                : 'border-amber-200 bg-amber-50/90'
            }`}
          >
            <p
              className={`mb-2 text-xs font-bold uppercase tracking-wider ${
                isDark ? 'text-amber-300' : 'text-amber-800'
              }`}
            >
              Loans due in {activeMonth.name} ({dueLoansInMonth.length})
            </p>
            <div className="space-y-2">
              {dueLoansInMonth.map((entry) => (
                <div
                  key={entry.loan.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${
                    isDark
                      ? 'border-white/10 bg-[#1f2430]'
                      : 'border-amber-200/70 bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">
                      {entry.loan.counterparty || 'Loan Repayment'}
                    </p>
                    <p
                      className={`text-xs tabular-nums ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      Rs {Math.round(entry.remaining).toLocaleString('en-PK')} • Due{' '}
                      {formatShortDate(entry.dueIso)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={includingLoanId === entry.loan.id}
                    onClick={() => handleIncludeLoanAsExpense(entry)}
                    className="shrink-0 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-amber-600 active:scale-95 disabled:opacity-50 cursor-pointer"
                  >
                    {includingLoanId === entry.loan.id ? 'Adding...' : '+ Include'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Error Banner (create / pay / delete failures) */}
        {actionError && (
          <div
            role="alert"
            className={`mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
              isDark
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="p-1 rounded-full hover:bg-black/10 cursor-pointer"
              aria-label="Dismiss error"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Current Month Expense Metrics */}
        <section
          className={`rounded-3xl border p-5 sm:p-6 mb-5 transition-colors ${
            isDark
              ? 'bg-slate-900 border-slate-700/70 shadow-xl'
              : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          {loading ? (
            <>
              <span
                className={`text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
              >
                Total Expenses for{' '}
                {selectedMonthOffset === 0 ? 'Current Month' : 'Next Month'}
              </span>
              <div
                className={`mt-2 h-10 w-48 rounded-xl animate-pulse ${
                  isDark ? 'bg-slate-800' : 'bg-slate-200'
                }`}
              />
              <div
                className={`mt-4 grid grid-cols-2 gap-3 border-t pt-4 ${
                  isDark ? 'border-slate-800' : 'border-slate-200'
                }`}
              >
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className={`rounded-2xl p-3 space-y-2 ${
                      isDark
                        ? 'bg-slate-800/80'
                        : 'bg-slate-50 border border-slate-200/70'
                    }`}
                  >
                    <div
                      className={`h-3 w-20 rounded animate-pulse ${
                        isDark ? 'bg-slate-700' : 'bg-slate-200'
                      }`}
                    />
                    <div
                      className={`h-5 w-24 rounded animate-pulse ${
                        isDark ? 'bg-slate-700' : 'bg-slate-200'
                      }`}
                    />
                  </div>
                ))}
              </div>
            </>
          ) : (
            (() => {
              const totalForRatio =
                monthlyMetrics.paidThisMonth + monthlyMetrics.pendingThisMonth;
              const paidPct =
                totalForRatio > 0
                  ? Math.round(
                      (monthlyMetrics.paidThisMonth / totalForRatio) * 100,
                    )
                  : 0;
              const pendingPct =
                totalForRatio > 0 ? Math.max(0, 100 - paidPct) : 0;
              const radius = 38;
              const circumference = 2 * Math.PI * radius;
              const paidLen = (paidPct / 100) * circumference;
              const pendingLen = (pendingPct / 100) * circumference;
              const gap = paidPct > 0 && pendingPct > 0 ? 2 : 0;

              return (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <span
                        className={`text-sm font-medium ${
                          isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        Total Expenses for{' '}
                        {selectedMonthOffset === 0
                          ? 'Current Month'
                          : 'Next Month'}
                      </span>
                      <p
                        className={`mt-1 text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight ${
                          isDark ? 'text-white' : 'text-slate-900'
                        }`}
                      >
                        {formatRs(monthlyMetrics.totalThisMonth)}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-medium">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-emerald-500" />
                          <span
                            className={
                              isDark ? 'text-slate-300' : 'text-slate-600'
                            }
                          >
                            Paid {paidPct}%
                          </span>
                        </span>
                        <span className="inline-flex itemscenter gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-amber-500" />
                          <span
                            className={
                              isDark ? 'text-slate-300' : 'text-slate-600'
                            }
                          >
                            Pending {pendingPct}%
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* Round Paid / Pending Donut Progress Chart */}
                    <div className="relative h-24 w-24 shrink-0">
                      <svg
                        viewBox="0 0 100 100"
                        className="h-full w-full -rotate-90"
                      >
                        <circle
                          cx="50"
                          cy="50"
                          r={radius}
                          fill="none"
                          stroke={isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0'}
                          strokeWidth="11"
                        />
                        {paidLen > 0 && (
                          <circle
                            cx="50"
                            cy="50"
                            r={radius}
                            fill="none"
                            stroke="#10B981"
                            strokeWidth="11"
                            strokeLinecap="round"
                            strokeDasharray={`${Math.max(0, paidLen - gap)} ${circumference}`}
                            strokeDashoffset={0}
                          />
                        )}
                        {pendingLen > 0 && (
                          <circle
                            cx="50"
                            cy="50"
                            r={radius}
                            fill="none"
                            stroke="#F59E0B"
                            strokeWidth="11"
                            strokeLinecap="round"
                            strokeDasharray={`${Math.max(0, pendingLen - gap)} ${circumference}`}
                            strokeDashoffset={-paidLen}
                          />
                        )}
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span
                          className={`text-base font-extrabold leading-none tabular-nums ${
                            isDark ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          {paidPct}%
                        </span>
                        <span
                          className={`mt-0.5 text-[10px] font-medium ${
                            isDark ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          Paid
                        </span>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`mt-4 grid grid-cols-2 gap-3 border-t pt-4 text-xs ${
                      isDark ? 'border-slate-800' : 'border-slate-200'
                    }`}
                  >
                    <div
                      className={`rounded-2xl p-3 ${
                        isDark
                          ? 'bg-green-500/10 ring-1 ring-green-500/30'
                          : 'bg-green-50 ring-1 ring-green-200'
                      }`}
                    >
                      <span
                        className={`block text-[11px] ${isDark ? 'text-neutral-400' : 'text-slate-500'}`}
                      >
                        Paid Off
                      </span>
                      <span
                        className={`mt-0.5 block font-bold text-base tabular-nums ${
                          isDark ? 'text-green-400' : 'text-green-700'
                        }`}
                      >
                        {formatRs(monthlyMetrics.paidThisMonth)}
                      </span>
                    </div>

                    <div
                      className={`rounded-2xl p-3 ${
                        isDark
                          ? 'bg-amber-500/10 ring-1 ring-amber-500/30'
                          : 'bg-amber-50 ring-1 ring-amber-200'
                      }`}
                    >
                      <span
                        className={`block text-[11px] ${isDark ? 'text-neutral-400' : 'text-slate-500'}`}
                      >
                        Pending
                      </span>
                      <span
                        className={`mt-0.5 block font-bold text-base tabular-nums ${
                          isDark ? 'text-amber-400' : 'text-amber-700'
                        }`}
                      >
                        {formatRs(monthlyMetrics.pendingThisMonth)}
                      </span>
                    </div>
                  </div>
                </>
              );
            })()
          )}
        </section>

        {/* Search, Status & Category Filters */}
        <div className="flex flex-col gap-3 mb-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                size={15}
                className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${
                  isDark ? 'text-neutral-400' : 'text-slate-400'
                }`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search expenses by title, category, or note…"
                className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl text-xs border focus:outline-none focus:border-blue-500 ${
                  isDark
                    ? 'bg-slate-900 border-slate-700/70 text-white placeholder-slate-400'
                    : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400'
                }`}
              />
            </div>

            {/* Status Filter Pills */}
            <div
              className={`inline-flex rounded-xl p-1 border self-start sm:self-auto ${
                isDark
                  ? 'bg-slate-900 border-slate-700/70'
                  : 'bg-white border-slate-200'
              }`}
            >
              {(['all', 'pending', 'paid'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition cursor-pointer ${
                    statusFilter === st
                      ? 'bg-blue-600 text-white shadow-xs'
                      : isDark
                        ? 'text-slate-400 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1.5 text-xs">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold transition-all whitespace-nowrap cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : isDark
                    ? 'bg-slate-900 text-slate-300 hover:text-white border border-slate-700/70 hover:border-slate-600'
                    : 'bg-white text-slate-700 hover:text-slate-900 border border-slate-200 hover:border-slate-300 shadow-2xs'
              }`}
            >
              <LayoutGrid
                size={13}
                className={
                  selectedCategory === 'all'
                    ? 'text-white'
                    : isDark
                      ? 'text-blue-400'
                      : 'text-blue-600'
                }
              />
              <span>All Categories</span>
            </button>
            {(PAKISTANI_EXPENSE_CATEGORIES || []).map((cat) => {
              const meta =
                CATEGORY_META[cat] ?? CATEGORY_META['Other expenses'];
              const CatIcon = meta.icon;
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-xs'
                      : isDark
                        ? 'bg-slate-900 text-slate-300 hover:text-white border border-slate-700/70 hover:border-slate-600'
                        : 'bg-white text-slate-700 hover:text-slate-900 border border-slate-200 hover:border-slate-300 shadow-2xs'
                  }`}
                >
                  <CatIcon
                    size={13}
                    className={
                      isSelected
                        ? 'text-white'
                        : isDark
                          ? meta.darkColor
                          : meta.lightColor
                    }
                  />
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Compact, Borderless ExpensesList Card */}
        <div
          className={`w-full rounded-2xl p-2 sm:p-3 transition-colors ${
            isDark
              ? 'bg-slate-900 text-white shadow-xs border border-slate-700/70'
              : 'bg-white text-slate-900 shadow-2xs border border-slate-200'
          }`}
        >
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <h2
              className={`text-sm font-bold tracking-tight ${
                isDark ? 'text-slate-200' : 'text-slate-800'
              }`}
            >
              Expenses {!loading && `(${filteredList.length})`}
            </h2>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition cursor-pointer active:scale-95"
            >
              <Plus size={14} />
              <span>Add Expense</span>
            </button>
          </div>
          {loading ? (
            <ul className="space-y-2.5" aria-label="Loading expenses">
              {[0, 1, 2, 3, 4].map((idx) => (
                <li
                  key={idx}
                  className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-3 ${
                    isDark ? 'bg-slate-800/80' : 'bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div
                      className={`h-4 w-44 max-w-[65%] rounded-md animate-pulse ${
                        isDark ? 'bg-slate-700' : 'bg-slate-200'
                      }`}
                    />
                    <div className="flex items-center gap-2">
                      <div
                        className={`h-4 w-20 rounded-full animate-pulse ${
                          isDark ? 'bg-slate-700' : 'bg-slate-200'
                        }`}
                      />
                      <div
                        className={`h-4 w-16 rounded-full animate-pulse ${
                          isDark ? 'bg-slate-700' : 'bg-slate-200'
                        }`}
                      />
                      <div
                        className={`h-4 w-14 rounded-full animate-pulse ${
                          isDark ? 'bg-slate-700' : 'bg-slate-200'
                        }`}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <div
                      className={`h-4 w-20 rounded-md animate-pulse ${
                        isDark ? 'bg-slate-700' : 'bg-slate-200'
                      }`}
                    />
                    <div
                      className={`h-5 w-16 rounded-full animate-pulse ${
                        isDark ? 'bg-slate-700' : 'bg-slate-200'
                      }`}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : fetchError ? (
            <div
              role="alert"
              className={`py-10 px-4 text-center rounded-2xl border flex flex-col items-center gap-3 ${
                isDark
                  ? 'bg-rose-500/5 border-rose-500/25 text-slate-300'
                  : 'bg-rose-50/60 border-rose-200 text-slate-700'
              }`}
            >
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                  isDark
                    ? 'bg-rose-500/15 text-rose-400'
                    : 'bg-rose-100 text-rose-600'
                }`}
              >
                <AlertTriangle size={22} />
              </div>
              <div className="max-w-sm">
                <p
                  className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}
                >
                  Couldn&apos;t load your expenses
                </p>
                <p
                  className={`mt-1 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                >
                  {fetchError}
                </p>
              </div>
              {user?.uid && (
                <button
                  type="button"
                  onClick={fetchAllData}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer active:scale-95"
                >
                  <RefreshCw size={14} />
                  <span>Try Again</span>
                </button>
              )}
            </div>
          ) : filteredList.length === 0 ? (
            <div
              className={`py-12 text-center text-xs rounded-2xl ${
                isDark
                  ? 'bg-slate-800/70 text-slate-400'
                  : 'bg-slate-50 text-slate-500'
              }`}
            >
              No expenses match your search or filter.
            </div>
          ) : (
            (() => {
              const fmtRow = (n: number) =>
                'Rs ' + Math.round(Number(n || 0)).toLocaleString('en-PK');
              const todayStart = new Date();
              todayStart.setHours(0, 0, 0, 0);

              type PriorityKey = 'essential' | 'important' | 'optional';
              const getPriorityKey = (item: PlannedExpense): PriorityKey => {
                if (item.priority === 'essential') return 'essential';
                if (item.priority === 'important') return 'important';
                return 'optional';
              };

              const PRIORITY_META: Record<
                PriorityKey,
                {
                  label: string;
                  badge: string;
                  text: string;
                  activePill: string;
                }
              > = {
                essential: {
                  label: 'Essential',
                  badge: 'bg-rose-500',
                  text: isDark ? 'text-rose-400' : 'text-rose-500',
                  activePill: isDark
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    : 'bg-rose-50 text-rose-700 border-rose-200',
                },
                important: {
                  label: 'Important',
                  badge: 'bg-amber-500',
                  text: isDark ? 'text-amber-400' : 'text-amber-500',
                  activePill: isDark
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-amber-50 text-amber-800 border-amber-200',
                },
                optional: {
                  label: 'Optional',
                  badge: 'bg-sky-500',
                  text: isDark ? 'text-sky-400' : 'text-sky-500',
                  activePill: isDark
                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                    : 'bg-sky-50 text-sky-700 border-sky-200',
                },
              };

              const PriorityGlyph = ({
                name,
                className = 'h-3 w-3',
              }: {
                name: PriorityKey;
                className?: string;
              }) => (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={className}
                  aria-hidden="true"
                >
                  {name === 'essential' ? (
                    <polygon points="13 2 4 14 11 14 10 22 20 9 13 9 13 2" />
                  ) : name === 'important' ? (
                    <polygon points="12 2 15 9 22 9.5 17 14.5 18.5 22 12 18 5.5 22 7 14.5 2 9.5 9 9" />
                  ) : (
                    <>
                      <path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14z" />
                      <path d="M5 19l7-7" />
                    </>
                  )}
                </svg>
              );

              const RepeatGlyph = ({
                className = 'h-3 w-3',
              }: {
                className?: string;
              }) => (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={className}
                  aria-hidden="true"
                >
                  <path d="M17 2l4 4-4 4" />
                  <path d="M3 11V9a3 3 0 013-3h15" />
                  <path d="M7 22l-4-4 4-4" />
                  <path d="M21 13v2a3 3 0 01-3 3H3" />
                </svg>
              );

              const resolveItemMeta = (item: PlannedExpense) => {
                const cycleState = getCyclePaymentState(
                  item,
                  activeCycleKey,
                  activeMonth.offset === 0,
                );
                const isPaid = cycleState.paymentStatus === 'paid';
                const isWish = Boolean(
                  item.expenseType === 'wish_list' ||
                  item.priority === 'wish_list' ||
                  item.isGlobal,
                );
                const isWeekly =
                  item.frequency === 'weekly' || item.recurrence === 'weekly';
                const isRecurring =
                  !isWish &&
                  item.expenseType !== 'event_based' &&
                  item.recurrence !== 'one_time';

                const resolvedDates: string[] = (() => {
                  if (isWish) return [];
                  if (isWeekly && typeof item.weeklyDay === 'number') {
                    const savedInMonth = (item.dueDates || []).filter(
                      (dStr) => {
                        const [yy, mm] = dStr.split('-').map(Number);
                        return (
                          yy === activeMonth.year &&
                          mm - 1 === activeMonth.month
                        );
                      },
                    );
                    if (savedInMonth.length > 0) return savedInMonth;
                    return calculateWeeklyDatesInMonth(
                      item.weeklyDay,
                      activeMonth.year,
                      activeMonth.month,
                      undefined,
                      item.recurrenceInterval || 1,
                      item.recurrenceEndDate,
                    );
                  }
                  if (
                    Array.isArray(item.dueDates) &&
                    item.dueDates.length > 0 &&
                    activeMonth.offset === 0
                  ) {
                    return item.dueDates;
                  }
                  const cycleDate = resolveCycleDueDate(item, activeMonth);
                  return cycleDate ? [cycleDate] : [];
                })();

                const count =
                  !isWish && resolvedDates.length > 1
                    ? resolvedDates.length
                    : 1;
                const monthlyTotal = (Number(item.expectedAmount) || 0) * count;

                // Calculate dueIn (days until next/first due date; negative = overdue only in Current Month)
                let dueIn: number | null = null;
                if (!isPaid && !isWish && resolvedDates.length > 0) {
                  const firstDate = resolvedDates[0];
                  const parts = firstDate.split('-').map(Number);
                  if (parts.length === 3 && !parts.some(Number.isNaN)) {
                    const dueObj = new Date(parts[0], parts[1] - 1, parts[2]);
                    dueObj.setHours(0, 0, 0, 0);
                    const diff = Math.round(
                      (dueObj.getTime() - todayStart.getTime()) / 86400000,
                    );
                    if (activeMonth.offset === 0 || diff >= 0) {
                      dueIn = diff;
                    }
                  }
                }

                const dateLabel = isWish
                  ? 'Every month'
                  : resolvedDates[0]
                    ? formatShortDate(resolvedDates[0])
                    : activeMonth.label;

                const paidSoFar = isPaid
                  ? monthlyTotal
                  : Math.min(
                      monthlyTotal,
                      Math.max(
                        0,
                        cycleState.payments.length > 0
                          ? sumPaymentsInCycle(
                              cycleState.payments,
                              activeMonth.startDate,
                              activeMonth.endDate,
                            )
                          : cycleState.actualPaidAmount,
                      ),
                    );
                const remaining = Math.max(0, monthlyTotal - paidSoFar);
                const isPartiallyPaid = !isPaid && paidSoFar > 0;
                const pKey = getPriorityKey(item);
                const freqRaw = item.frequency || item.recurrence || 'monthly';
                const freqLabel =
                  freqRaw === 'one_time'
                    ? 'Once'
                    : freqRaw.charAt(0).toUpperCase() +
                      freqRaw.slice(1).replace('_', ' ');

                return {
                  item,
                  isPaid,
                  isPartiallyPaid,
                  paidSoFar,
                  remaining,
                  isWish,
                  isRecurring,
                  freqLabel,
                  pKey,
                  count,
                  monthlyTotal,
                  dueIn,
                  dateLabel,
                };
              };

              const enrichedAll = filteredList.map(resolveItemMeta);
              const enriched =
                priorityFilter === 'all'
                  ? enrichedAll
                  : enrichedAll.filter((r) => r.pKey === priorityFilter);

              const sortByDue = (
                a: ReturnType<typeof resolveItemMeta>,
                b: ReturnType<typeof resolveItemMeta>,
              ) => {
                const aDue = a.dueIn ?? Number.POSITIVE_INFINITY;
                const bDue = b.dueIn ?? Number.POSITIVE_INFINITY;
                return aDue - bDue;
              };

              const overdueRows = enriched
                .filter(
                  (r) =>
                    !r.isPaid && !r.isWish && r.dueIn !== null && r.dueIn < 0,
                )
                .sort(sortByDue);
              const soonRows = enriched
                .filter(
                  (r) =>
                    !r.isPaid &&
                    !r.isWish &&
                    r.dueIn !== null &&
                    r.dueIn >= 0 &&
                    r.dueIn <= 7,
                )
                .sort(sortByDue);
              const laterRows = enriched
                .filter(
                  (r) =>
                    !r.isPaid && (r.isWish || r.dueIn === null || r.dueIn > 7),
                )
                .sort(sortByDue);
              const paidRows = enriched.filter((r) => r.isPaid);

              const getStatusMeta = (r: ReturnType<typeof resolveItemMeta>) => {
                if (r.isPaid) {
                  return {
                    label: 'Paid',
                    cls: isDark ? 'text-emerald-400' : 'text-emerald-600',
                  };
                }
                if (r.isWish) {
                  return {
                    label: 'Wish list',
                    cls: isDark ? 'text-violet-400' : 'text-violet-600',
                  };
                }
                if (r.dueIn === null) {
                  return {
                    label: 'Pending',
                    cls: isDark ? 'text-slate-400' : 'text-slate-500',
                  };
                }
                if (r.dueIn < 0) {
                  const days = Math.abs(r.dueIn);
                  return {
                    label: `Overdue by ${days} day${days === 1 ? '' : 's'}`,
                    cls: isDark ? 'text-rose-400' : 'text-rose-600',
                  };
                }
                if (r.dueIn === 0) {
                  return {
                    label: 'Due today',
                    cls: isDark ? 'text-rose-400' : 'text-rose-600',
                  };
                }
                if (r.dueIn === 1) {
                  return {
                    label: 'Due tomorrow',
                    cls: isDark ? 'text-amber-400' : 'text-amber-600',
                  };
                }
                if (r.dueIn <= 7) {
                  return {
                    label: `Due in ${r.dueIn} days`,
                    cls: isDark ? 'text-amber-400' : 'text-amber-600',
                  };
                }
                return {
                  label: `Due in ${r.dueIn} days`,
                  cls: isDark ? 'text-emerald-400' : 'text-emerald-600',
                };
              };

              const renderRow = (r: ReturnType<typeof resolveItemMeta>) => {
                const isOverdue =
                  !r.isPaid && !r.isWish && r.dueIn !== null && r.dueIn < 0;
                const pMeta = PRIORITY_META[r.pKey];
                const status = getStatusMeta(r);
                return (
                  <li key={r.item.id}>
                    <button
                      type="button"
                      onClick={() => setDetailItem(r.item)}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-all active:scale-[0.99] cursor-pointer ${
                        isOverdue
                          ? isDark
                            ? 'border-rose-500/30 bg-rose-950/30 hover:bg-rose-950/45'
                            : 'border-rose-200 bg-rose-50/70 hover:bg-rose-50'
                          : isDark
                            ? 'border-slate-800 bg-slate-900/70 hover:border-slate-700 hover:bg-slate-800/80'
                            : 'border-slate-100 bg-white shadow-sm hover:border-slate-200 hover:bg-slate-50/80'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <ExpenseCategoryIconBadge
                          title={r.item.title}
                          category={r.item.category}
                          isDark={isDark}
                        />
                        <span
                          title={pMeta.label}
                          className={`absolute -bottom-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full text-white ring-2 ${pMeta.badge} ${
                            isOverdue
                              ? isDark
                                ? 'ring-rose-950'
                                : 'ring-rose-50'
                              : isDark
                                ? 'ring-slate-900'
                                : 'ring-white'
                          }`}
                        >
                          <PriorityGlyph
                            name={r.pKey}
                            className="h-2.5 w-2.5"
                          />
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-sm sm:text-[15px] font-semibold ${
                            r.isPaid
                              ? isDark
                                ? 'line-through text-slate-500'
                                : 'line-through text-slate-400'
                              : isDark
                                ? 'text-slate-50'
                                : 'text-slate-900'
                          }`}
                        >
                          {r.item.title}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className={`font-medium ${status.cls}`}>
                            {status.label}
                          </span>
                          {r.isRecurring && (
                            <span
                              className={`inline-flex items-center gap-1 ${
                                isDark ? 'text-slate-400' : 'text-slate-500'
                              }`}
                            >
                              <RepeatGlyph className="h-3 w-3" />
                              {r.freqLabel}
                            </span>
                          )}
                          {r.count > 1 && (
                            <span
                              className={`${
                                isDark ? 'text-slate-500' : 'text-slate-400'
                              }`}
                            >
                              • {r.count} dates
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p
                          className={`text-sm sm:text-[15px] font-bold tabular-nums ${
                            r.isPaid
                              ? isDark
                                ? 'text-slate-400'
                                : 'text-slate-500'
                              : isDark
                                ? 'text-slate-50'
                                : 'text-slate-900'
                          }`}
                        >
                          {fmtRow(r.isPaid ? r.monthlyTotal : r.remaining)}
                        </p>
                        {r.isPartiallyPaid && (
                          <p
                            className={`text-[10px] font-medium tabular-nums ${
                              isDark ? 'text-sky-400' : 'text-sky-600'
                            }`}
                          >
                            {fmtRow(r.paidSoFar)} / {fmtRow(r.monthlyTotal)}{' '}
                            paid
                          </p>
                        )}
                        <p
                          className={`mt-0.5 text-[11px] font-medium ${
                            isDark ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          {r.dateLabel}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              };

              const renderGroup = (
                heading: string,
                rows: ReturnType<typeof resolveItemMeta>[],
                toneCls: string,
                collapsible?: { open: boolean; onToggle: () => void },
              ) => {
                if (!rows.length) return null;
                const groupTotal = rows.reduce(
                  (s, r) => s + (r.isPaid ? r.monthlyTotal : r.remaining),
                  0,
                );
                const HeaderTag = collapsible ? 'button' : 'div';
                return (
                  <section className="space-y-2">
                    <HeaderTag
                      {...(collapsible
                        ? {
                            type: 'button' as const,
                            onClick: collapsible.onToggle,
                          }
                        : {})}
                      className={`flex w-full items-center justify-between px-1 ${
                        collapsible ? 'cursor-pointer py-0.5' : ''
                      }`}
                    >
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${toneCls}`}
                      >
                        {heading}
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                            isDark
                              ? 'bg-white/10 text-slate-300'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {rows.length}
                        </span>
                        {collapsible && (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className={`h-3.5 w-3.5 transition-transform duration-200 ${
                              collapsible.open ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          >
                            <path d="M6 9l6 6 6-6" />
                          </svg>
                        )}
                      </span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {fmtRow(groupTotal)}
                      </span>
                    </HeaderTag>
                    {(!collapsible || collapsible.open) && (
                      <ul className="space-y-2">{rows.map(renderRow)}</ul>
                    )}
                  </section>
                );
              };

              const filterPills: {
                key: 'all' | PriorityKey;
                label: string;
                count: number;
              }[] = [
                { key: 'all', label: 'All', count: enrichedAll.length },
                {
                  key: 'essential',
                  label: 'Essential',
                  count: enrichedAll.filter((r) => r.pKey === 'essential')
                    .length,
                },
                {
                  key: 'important',
                  label: 'Important',
                  count: enrichedAll.filter((r) => r.pKey === 'important')
                    .length,
                },
                {
                  key: 'optional',
                  label: 'Optional',
                  count: enrichedAll.filter((r) => r.pKey === 'optional')
                    .length,
                },
              ];

              return (
                <div className="space-y-4 px-0.5">
                  {/* Priority filter pills */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {filterPills.map((pill) => {
                      const active = priorityFilter === pill.key;
                      const cls = active
                        ? pill.key === 'all'
                          ? isDark
                            ? 'bg-slate-100 text-slate-900 border-slate-100'
                            : 'bg-slate-900 text-white border-slate-900'
                          : PRIORITY_META[pill.key].activePill
                        : isDark
                          ? 'bg-slate-900/70 text-slate-300 border-slate-800 hover:border-slate-700'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50';
                      return (
                        <button
                          key={pill.key}
                          type="button"
                          onClick={() => setPriorityFilter(pill.key)}
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${cls}`}
                        >
                          {pill.key !== 'all' && (
                            <span
                              className={
                                active ? '' : PRIORITY_META[pill.key].text
                              }
                            >
                              <PriorityGlyph
                                name={pill.key}
                                className="h-3 w-3"
                              />
                            </span>
                          )}
                          {pill.label}
                          <span className="opacity-70 tabular-nums">
                            {pill.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {enriched.length === 0 ? (
                    <div
                      className={`rounded-2xl border p-6 text-center text-sm ${
                        isDark
                          ? 'border-slate-800 bg-slate-900/40 text-slate-400'
                          : 'border-slate-100 bg-slate-50 text-slate-500'
                      }`}
                    >
                      No expenses with this priority filter.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {renderGroup(
                        'Overdue',
                        overdueRows,
                        isDark ? 'text-rose-400' : 'text-rose-600',
                      )}
                      {renderGroup(
                        'Next 7 days',
                        soonRows,
                        isDark ? 'text-amber-400' : 'text-amber-600',
                      )}
                      {renderGroup(
                        'Later',
                        laterRows,
                        isDark ? 'text-slate-400' : 'text-slate-500',
                      )}
                      {renderGroup(
                        'Paid',
                        paidRows,
                        isDark ? 'text-emerald-400' : 'text-emerald-600',
                        {
                          open: showPaidGroup,
                          onToggle: () => setShowPaidGroup((prev) => !prev),
                        },
                      )}
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </div>
      </div>

      {/* ── Expense Detail Modal (Receipt Dialog) ──────────────── */}
      {detailItem &&
        (() => {
          const isGlobalWishList =
            detailItem.expenseType === 'wish_list' ||
            detailItem.priority === 'wish_list' ||
            detailItem.isGlobal;
          const dueStr = isGlobalWishList
            ? ''
            : resolveCycleDueDate(detailItem, activeMonth);
          const cycleState = getCyclePaymentState(
            detailItem,
            activeCycleKey,
            activeMonth.offset === 0,
          );

          const handleQuickReceiptChange = async (
            patch: ExpenseReceiptPatch,
          ) => {
            if (!detailItem.id) return;
            const firestorePatch: Record<string, unknown> = {};
            const localPatch: Partial<PlannedExpense> = {};

            if (patch.title !== undefined) {
              firestorePatch.title = patch.title;
              localPatch.title = patch.title;
            }

            if (patch.dueOn !== undefined) {
              const existingMonthly = Array.isArray(detailItem.monthlyDueDates)
                ? detailItem.monthlyDueDates
                : [];
              const nextMonthlyDates = [
                ...existingMonthly.filter((m) => m.monthKey !== activeCycleKey),
                toMonthlyDueDateEntry(activeCycleKey, patch.dueOn),
              ];
              firestorePatch.monthlyDueDates = nextMonthlyDates;
              localPatch.monthlyDueDates = nextMonthlyDates;
              if (activeMonth.offset === 0) {
                firestorePatch.dueDate = patch.dueOn;
                localPatch.dueDate = patch.dueOn;
              }
            }

            if (patch.priority !== undefined) {
              const mappedPriority: PlannedExpense['priority'] =
                patch.priority === 'Essential'
                  ? 'essential'
                  : patch.priority === 'Important'
                    ? 'important'
                    : 'lifestyle';
              firestorePatch.priority = mappedPriority;
              localPatch.priority = mappedPriority;
            }

            if (patch.type !== undefined) {
              const nextType: PlannedExpense['expenseType'] =
                patch.type === 'One-Time' ? 'one_time' : 'recurring';
              firestorePatch.expenseType = nextType;
              localPatch.expenseType = nextType;
            }

            if (patch.frequency !== undefined) {
              const freqMap: Record<
                NonNullable<ExpenseReceiptPatch['frequency']>,
                PlannedExpense['recurrence']
              > = {
                Once: 'one_time',
                Daily: 'daily',
                Weekly: 'weekly',
                Monthly: 'monthly',
                Yearly: 'yearly',
              };
              const mappedFreq = freqMap[patch.frequency];
              const mappedType: PlannedExpense['expenseType'] =
                mappedFreq === 'one_time' ? 'one_time' : 'recurring';
              firestorePatch.frequency = mappedFreq;
              firestorePatch.recurrence = mappedFreq;
              firestorePatch.expenseType = mappedType;
              localPatch.frequency = mappedFreq;
              localPatch.recurrence = mappedFreq;
              localPatch.expenseType = mappedType;
            }

            const updated: PlannedExpense = { ...detailItem, ...localPatch };
            setDetailItem(updated);
            setPlannedList((prev) =>
              prev.map((it) => (it.id === detailItem.id ? updated : it)),
            );
            await updateDoc(
              doc(db, 'plannedExpenses', detailItem.id),
              firestorePatch,
            );
          };

          return (
            <ExpenseReceiptDialog
              open={Boolean(detailItem)}
              expense={detailItem}
              dueDateIso={dueStr}
              payments={cycleState.payments}
              isFutureCycle={activeMonth.offset > 0}
              isDark={isDark}
              onClose={() => setDetailItem(null)}
              onQuickChange={handleQuickReceiptChange}
              onMarkPaid={(customAmt) => {
                const target = detailItem;
                setDetailItem(null);
                openPayModalForExpense(target, customAmt);
              }}
              onRemoveMilestone={async (idx) => {
                const next = cycleState.payments.filter((_, i) => i !== idx);
                await handleUpdateDetailPayments(detailItem, next);
              }}
              onEdit={() => openEditModal(detailItem)}
              onDelete={() => handleDeleteExpense(detailItem.id)}
            />
          );
        })()}

      {/* ── Improved Create / Edit Expense Dialog ──────────────── */}
      <ExpenseCreateDialog
        open={openAddModal}
        onClose={() => {
          resetForm();
          setOpenAddModal(false);
        }}
        onSubmit={handleQuickCreateSubmit}
        monthOptions={monthOptions}
        initialCycleOffset={activeMonth.offset}
        saving={saving}
        currency="Rs"
        isDark={isDark}
        initialValues={
          editingItem
            ? {
                title: editingItem.title || '',
                amount: String(editingItem.expectedAmount || ''),
                type:
                  editingItem.expenseType === 'one_time' ||
                  editingItem.expenseType === 'event_based' ||
                  editingItem.recurrence === 'one_time'
                    ? 'One-Time'
                    : 'Recurring',
                priority:
                  editingItem.priority === 'important'
                    ? 'Important'
                    : editingItem.priority === 'lifestyle' ||
                        editingItem.priority === 'wish_list'
                      ? 'Optional'
                      : 'Essential',
                dueOn:
                  resolveCycleDueDate(editingItem, activeMonth) || undefined,
              }
            : null
        }
      />

      {/* ── Pay Expense Modal ──────────────────────────────────── */}
      {payingItem &&
        (() => {
          const numPayAmt = Number(payAmount) || 0;
          const selectedWalletBal = getWalletBalanceByKey(payWalletKey);
          const envelopeExceeds =
            Boolean(selectedPayEnvelope) &&
            numPayAmt > (selectedPayEnvelope?.amount ?? 0);
          const walletExceeds = numPayAmt > selectedWalletBal;
          const isLockedSelection =
            isPayWalletLocked || Boolean(selectedPayEnvelope?.isLocked);
          const cannotConfirm =
            paying ||
            !payAmount ||
            numPayAmt <= 0 ||
            isLockedSelection ||
            walletExceeds ||
            envelopeExceeds ||
            (payWalletEnvelopes.length > 0 && !selectedPayEnvelope);

          return (
            <Dialog
              open={Boolean(payingItem)}
              onClose={() => {
                setPayingItem(null);
                setPayEnvelopeId('');
                setAutoMatchedEnvelopeInfo(null);
              }}
              fullWidth
              maxWidth="xs"
              PaperProps={{
                sx: {
                  backgroundColor: isDark ? '#0f172a' : '#ffffff',
                  color: isDark ? '#f8fafc' : '#0f172a',
                  borderRadius: 4,
                  border: isDark
                    ? '1px solid rgba(148, 163, 184, 0.2)'
                    : '1px solid #e2e8f0',
                },
              }}
            >
              <form onSubmit={handleExecutePayment}>
                <DialogTitle
                  className={`flex items-center justify-between pb-3 border-b ${
                    isDark ? 'border-white/10' : 'border-slate-200'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <h2
                      className={`text-base font-bold break-words ${isDark ? 'text-white' : 'text-slate-900'}`}
                    >
                      Pay: {payingItem.title}
                    </h2>
                    <p
                      className={`text-xs ${isDark ? 'text-neutral-400' : 'text-slate-500'}`}
                    >
                      Deduct payment directly from your selected wallet
                      {payWalletEnvelopes.length > 0 ? ' & envelope' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPayingItem(null);
                      setPayEnvelopeId('');
                      setAutoMatchedEnvelopeInfo(null);
                    }}
                    className={`p-1 rounded-full transition cursor-pointer shrink-0 ${
                      isDark
                        ? 'text-neutral-400 hover:text-white'
                        : 'text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    <X size={18} />
                  </button>
                </DialogTitle>

                <DialogContent
                  sx={{ pt: '16px !important', pb: 2.5 }}
                  className="flex flex-col gap-3.5 text-sm"
                >
                  {(() => {
                    const totalExp = Number(payingItem.expectedAmount) || 0;
                    const cycleState = getCyclePaymentState(
                      payingItem,
                      activeCycleKey,
                      activeMonth.offset === 0,
                    );
                    const alreadyPaid = cycleState.actualPaidAmount;
                    const remBefore = Math.max(0, totalExp - alreadyPaid);
                    const remAfter = Math.max(0, remBefore - numPayAmt);

                    return (
                      <>
                        {/* Two Tabs: Full Pay / Partially Pay */}
                        <div
                          className={`grid grid-cols-2 gap-1.5 rounded-xl p-1 ${
                            isDark ? 'bg-slate-800/80' : 'bg-slate-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setPayMode('full');
                              setPayAmount(String(remBefore));
                            }}
                            className={`rounded-lg py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                              payMode === 'full'
                                ? isDark
                                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                                  : 'bg-white text-slate-900 shadow-xs'
                                : isDark
                                  ? 'text-slate-300 hover:text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Full Pay
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPayMode('partial');
                              if (
                                !payAmount ||
                                Number(payAmount) >= remBefore
                              ) {
                                const half = Math.max(
                                  1,
                                  Math.round(remBefore / 2),
                                );
                                setPayAmount(String(half));
                              }
                            }}
                            className={`rounded-lg py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                              payMode === 'partial'
                                ? isDark
                                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                                  : 'bg-white text-slate-900 shadow-xs'
                                : isDark
                                  ? 'text-slate-300 hover:text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Partially Pay
                          </button>
                        </div>

                        {payMode === 'full' ? (
                          /* Full Pay: clean, fixed large amount display */
                          <div
                            className={`rounded-2xl border px-4 py-3.5 text-center ${
                              isDark
                                ? 'bg-emerald-500/10 border-emerald-500/25'
                                : 'bg-emerald-50/80 border-emerald-200'
                            }`}
                          >
                            <p
                              className={`text-xs font-medium ${
                                isDark
                                  ? 'text-emerald-300/80'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {alreadyPaid > 0
                                ? 'Remaining Balance (Full Pay)'
                                : 'Amount to Pay'}
                            </p>
                            <p
                              className={`mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums ${
                                isDark ? 'text-white' : 'text-slate-900'
                              }`}
                            >
                              {formatRs(remBefore)}
                            </p>
                          </div>
                        ) : (
                          /* Partially Pay: compact split summary + custom input */
                          <div
                            className={`rounded-2xl border p-3.5 space-y-3 ${
                              isDark
                                ? 'bg-slate-900/70 border-white/10'
                                : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <div className="grid grid-cols-3 gap-2 text-center">
                              <div>
                                <p
                                  className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                                >
                                  Total
                                </p>
                                <p className="text-sm font-bold tabular-nums">
                                  {formatRs(totalExp)}
                                </p>
                              </div>
                              <div>
                                <p
                                  className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                                >
                                  Paid
                                </p>
                                <p className="text-sm font-bold tabular-nums text-emerald-500">
                                  {formatRs(alreadyPaid)}
                                </p>
                              </div>
                              <div>
                                <p
                                  className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                                >
                                  Left
                                </p>
                                <p className="text-sm font-bold tabular-nums text-amber-500">
                                  {formatRs(remBefore)}
                                </p>
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold mb-1">
                                Custom Amount (PKR)
                              </label>
                              <input
                                type="number"
                                required
                                min="1"
                                max={Math.max(1, remBefore)}
                                value={payAmount}
                                onChange={(e) => setPayAmount(e.target.value)}
                                className={`${inputClass} text-base font-extrabold`}
                              />
                            </div>

                            {remBefore > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {[
                                  { label: '¼', val: Math.round(totalExp / 4) },
                                  { label: '½', val: Math.round(totalExp / 2) },
                                ]
                                  .filter((q) => q.val > 0 && q.val < remBefore)
                                  .map((q) => (
                                    <button
                                      key={q.label}
                                      type="button"
                                      onClick={() =>
                                        setPayAmount(String(q.val))
                                      }
                                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                                        Number(payAmount) === q.val
                                          ? 'bg-amber-500 text-black'
                                          : isDark
                                            ? 'bg-white/10 text-slate-200 hover:bg-white/15'
                                            : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                                      }`}
                                    >
                                      {q.label} ({formatRs(q.val)})
                                    </button>
                                  ))}
                                {numPayAmt > 0 && (
                                  <span
                                    className={`ml-auto text-xs font-medium ${
                                      isDark
                                        ? 'text-slate-300'
                                        : 'text-slate-600'
                                    }`}
                                  >
                                    Left after:{' '}
                                    <strong
                                      className={
                                        remAfter === 0
                                          ? 'text-emerald-400'
                                          : 'text-amber-400'
                                      }
                                    >
                                      {formatRs(remAfter)}
                                    </strong>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    );
                  })()}

                  {/* Auto-matched Envelope Notice */}
                  {autoMatchedEnvelopeInfo &&
                    autoMatchedEnvelopeInfo.walletKey === payWalletKey &&
                    autoMatchedEnvelopeInfo.envelopeId === payEnvelopeId && (
                      <div
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                          isDark
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        }`}
                      >
                        <Sparkles size={14} className="shrink-0" />
                        <span>
                          Matched{' '}
                          <strong>
                            {autoMatchedEnvelopeInfo.envelopeName}
                          </strong>{' '}
                          in{' '}
                          <strong>{autoMatchedEnvelopeInfo.walletName}</strong>
                        </span>
                      </div>
                    )}

                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Deduct From Wallet *
                    </label>
                    <select
                      required
                      value={payWalletKey}
                      onChange={(e) => {
                        const nextKey = e.target.value;
                        setPayWalletKey(nextKey);
                        setPayEnvelopeId('');
                      }}
                      className={`${inputClass} text-sm font-semibold`}
                    >
                      {walletOptions.map((w) => (
                        <option key={w.key} value={w.key}>
                          {w.name} — {formatRs(w.balance)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Envelope Picker (shown whenever the selected wallet has envelopes) */}
                  {payWalletEnvelopes.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          className={`text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
                        >
                          Deduct From Envelope *
                        </label>
                        <span
                          className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                        >
                          {payWalletEnvelopes.length} envelopes
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-0.5">
                        {payWalletEnvelopes.map((env) => {
                          const isSelected = env.id === payEnvelopeId;
                          return (
                            <button
                              key={env.id}
                              type="button"
                              disabled={env.isLocked}
                              onClick={() => setPayEnvelopeId(env.id)}
                              className={`w-full text-left rounded-xl border px-3 py-2.5 transition flex items-center justify-between gap-2 ${
                                env.isLocked
                                  ? isDark
                                    ? 'border-slate-800 bg-slate-900/50 opacity-50 cursor-not-allowed'
                                    : 'border-slate-200 bg-slate-100 opacity-55 cursor-not-allowed'
                                  : isSelected
                                    ? isDark
                                      ? 'border-emerald-500 bg-emerald-500/15 ring-1 ring-emerald-500/40 cursor-pointer'
                                      : 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500/30 cursor-pointer'
                                    : isDark
                                      ? 'border-slate-700/80 bg-slate-800/60 hover:border-slate-600 cursor-pointer'
                                      : 'border-slate-200 bg-slate-50 hover:border-slate-300 cursor-pointer'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span
                                    className={`text-xs font-bold break-words ${
                                      isDark ? 'text-white' : 'text-slate-900'
                                    }`}
                                  >
                                    {env.name}
                                  </span>
                                  {env.isMatchedExpense && (
                                    <span
                                      className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                        isDark
                                          ? 'bg-emerald-500/20 text-emerald-300'
                                          : 'bg-emerald-100 text-emerald-700'
                                      }`}
                                    >
                                      Matched
                                    </span>
                                  )}
                                  {env.isLocked && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-500 font-semibold">
                                      <Lock size={10} /> Locked
                                    </span>
                                  )}
                                </div>
                                <span
                                  className={`text-[10px] font-medium ${
                                    env.isReserved
                                      ? isDark
                                        ? 'text-blue-300'
                                        : 'text-blue-600'
                                      : isDark
                                        ? 'text-slate-400'
                                        : 'text-slate-500'
                                  }`}
                                >
                                  {env.isReserved
                                    ? 'Reserved'
                                    : `Owner: ${env.owner}`}
                                </span>
                              </div>

                              <div className="shrink-0 text-right">
                                <span
                                  className={`text-xs font-extrabold tabular-nums ${
                                    env.amount > 0
                                      ? isDark
                                        ? 'text-white'
                                        : 'text-slate-900'
                                      : isDark
                                        ? 'text-slate-500'
                                        : 'text-slate-400'
                                  }`}
                                >
                                  {formatRs(env.amount)}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Lock / Balance Warnings */}
                  {isLockedSelection && (
                    <div
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-medium ${
                        isDark
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                          : 'bg-rose-50 border-rose-200 text-rose-700'
                      }`}
                    >
                      <Lock size={13} className="shrink-0" />
                      <span>
                        {isPayWalletLocked
                          ? 'This wallet is locked. Unlock it first or select another wallet.'
                          : 'This envelope is locked. Select another envelope.'}
                      </span>
                    </div>
                  )}

                  {!isLockedSelection &&
                    envelopeExceeds &&
                    selectedPayEnvelope && (
                      <div
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-medium ${
                          isDark
                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                            : 'bg-amber-50 border-amber-200 text-amber-700'
                        }`}
                      >
                        <AlertTriangle size={13} className="shrink-0" />
                        <span>
                          Amount exceeds{' '}
                          <strong>{selectedPayEnvelope.name}</strong> balance (
                          {formatRs(selectedPayEnvelope.amount)}). Envelope
                          balance will drop to Rs. 0.
                        </span>
                      </div>
                    )}

                  {!isLockedSelection && !envelopeExceeds && walletExceeds && (
                    <div
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-medium ${
                        isDark
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                          : 'bg-amber-50 border-amber-200 text-amber-700'
                      }`}
                    >
                      <AlertTriangle size={13} className="shrink-0" />
                      <span>
                        Amount exceeds selected wallet balance (
                        {formatRs(selectedWalletBal)}).
                      </span>
                    </div>
                  )}
                </DialogContent>

                <DialogActions
                  className={`border-t px-5 py-3 flex justify-end gap-2 ${
                    isDark ? 'border-white/10' : 'border-slate-200'
                  }`}
                >
                  <Button
                    onClick={() => {
                      setPayingItem(null);
                      setPayEnvelopeId('');
                      setAutoMatchedEnvelopeInfo(null);
                    }}
                    disabled={paying}
                    sx={{
                      color: isDark ? '#a3a3a3' : '#64748b',
                      textTransform: 'none',
                      fontWeight: 600,
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={cannotConfirm}
                    variant="contained"
                    sx={{
                      backgroundColor: '#10b981',
                      '&:hover': { backgroundColor: '#059669' },
                      textTransform: 'none',
                      fontWeight: 700,
                      borderRadius: 2.5,
                    }}
                  >
                    {paying ? 'Processing…' : 'Confirm Payment'}
                  </Button>
                </DialogActions>
              </form>
            </Dialog>
          );
        })()}

      {/* Shift Expense Due Dates Confirmation Modal */}
      {shiftDatesPrompt && (
        <Dialog
          open={Boolean(shiftDatesPrompt)}
          onClose={() => !shiftingDates && setShiftDatesPrompt(null)}
          PaperProps={{
            sx: {
              borderRadius: 4,
              backgroundColor: isDark ? '#1e293b' : '#ffffff',
              color: isDark ? '#f8fafc' : '#0f172a',
              maxWidth: 420,
              width: '100%',
            },
          }}
        >
          <DialogTitle sx={{ fontWeight: 800, fontSize: 17 }}>
            Shift existing expense dates?
          </DialogTitle>
          <DialogContent>
            <p className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              You changed the starting day of the month from{' '}
              <strong>{shiftDatesPrompt.oldDay}</strong> to{' '}
              <strong>{shiftDatesPrompt.newDay}</strong>. Do you want to shift your{' '}
              <strong>{shiftDatesPrompt.count}</strong> existing expense due date
              {shiftDatesPrompt.count === 1 ? '' : 's'} by{' '}
              <strong>
                {shiftDatesPrompt.delta > 0
                  ? `+${shiftDatesPrompt.delta}`
                  : shiftDatesPrompt.delta}{' '}
                day{Math.abs(shiftDatesPrompt.delta) === 1 ? '' : 's'}
              </strong>{' '}
              to keep the same offset from day {shiftDatesPrompt.newDay}?
            </p>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button
              onClick={() => setShiftDatesPrompt(null)}
              disabled={shiftingDates}
              sx={{ textTransform: 'none', color: isDark ? '#94a3b8' : '#64748b' }}
            >
              Keep as is
            </Button>
            <Button
              onClick={handleConfirmShiftExpenseDates}
              disabled={shiftingDates}
              variant="contained"
              sx={{
                backgroundColor: '#10b981',
                '&:hover': { backgroundColor: '#059669' },
                textTransform: 'none',
                fontWeight: 700,
                borderRadius: 2.5,
              }}
            >
              {shiftingDates ? 'Shifting…' : 'Shift dates'}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </div>
  );
}
