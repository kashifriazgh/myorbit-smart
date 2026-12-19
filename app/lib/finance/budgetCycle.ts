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

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export interface BudgetCycle {
  year: number;
  month: number; // 0-indexed (0 = Jan ... 11 = Dec)
  name: string;
  label: string; // e.g. "December 2026"
  startDate: Date;
  endDate: Date;
  rangeLabel: string; // e.g. "25 Nov – 24 Dec"
  startDay: number;
}

/**
 * Valid salary / budget month start days:
 * - 1..10: starts that calendar month when the day arrives (e.g. 5 Dec starts Dec)
 * - 21..31: starts the NEXT calendar month on that day (e.g. 25 Nov starts Dec)
 * - 11..20: NOT allowed
 */
export function isValidBudgetStartDay(day: number): boolean {
  if (!Number.isInteger(day)) return false;
  return (day >= 1 && day <= 10) || (day >= 21 && day <= 31);
}

export function normalizeBudgetStartDay(day?: number | null): number {
  const n = Math.round(Number(day));
  return isValidBudgetStartDay(n) ? n : 1;
}

function clampDay(year: number, month: number, day: number): number {
  const lastDay = new Date(year, month + 1, 0).getDate();
  return Math.min(Math.max(1, day), lastDay);
}

function formatShort(d: Date): string {
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

/**
 * Compute the active (offset = 0) or subsequent (offset = 1, ...) budget month cycle
 * for a given startDay and reference date.
 */
export function getBudgetCycle(
  rawStartDay = 1,
  now: Date = new Date(),
  offset = 0
): BudgetCycle {
  const startDay = normalizeBudgetStartDay(rawStartDay);
  const y = now.getFullYear();
  const m = now.getMonth();
  const todayDate = now.getDate();

  const baseYear = y;
  let baseMonth = m;

  if (startDay >= 21) {
    // 21..31: when this day arrives in month M, it starts budget month M+1
    const triggerDay = clampDay(y, m, startDay);
    if (todayDate >= triggerDay) {
      baseMonth = m + 1;
    }
  } else {
    // 1..10: before this day arrives in month M, we are still in budget month M-1
    const triggerDay = clampDay(y, m, startDay);
    if (todayDate < triggerDay) {
      baseMonth = m - 1;
    }
  }

  const target = new Date(baseYear, baseMonth + offset, 1);
  const year = target.getFullYear();
  const month = target.getMonth();

  let startDate: Date;
  let nextStart: Date;

  if (startDay >= 21) {
    const prevAnchor = new Date(year, month - 1, 1);
    const py = prevAnchor.getFullYear();
    const pm = prevAnchor.getMonth();
    startDate = new Date(py, pm, clampDay(py, pm, startDay), 0, 0, 0, 0);
    nextStart = new Date(year, month, clampDay(year, month, startDay), 0, 0, 0, 0);
  } else {
    startDate = new Date(year, month, clampDay(year, month, startDay), 0, 0, 0, 0);
    const nextAnchor = new Date(year, month + 1, 1);
    const ny = nextAnchor.getFullYear();
    const nm = nextAnchor.getMonth();
    nextStart = new Date(ny, nm, clampDay(ny, nm, startDay), 0, 0, 0, 0);
  }

  const endDate = new Date(
    nextStart.getFullYear(),
    nextStart.getMonth(),
    nextStart.getDate() - 1,
    23,
    59,
    59,
    999
  );

  return {
    year,
    month,
    name: MONTH_NAMES[month],
    label: `${MONTH_NAMES[month]} ${year}`,
    startDate,
    endDate,
    rangeLabel: `${formatShort(startDate)} – ${formatShort(endDate)}`,
    startDay,
  };
}

/**
 * Parse a due date (YYYY-MM-DD string, Date, or Firestore Timestamp-like) in local time.
 */
export function parseBudgetDueDate(
  val: string | Date | { toDate: () => Date } | undefined | null
): Date | null {
  if (!val) return null;
  if (typeof val === 'string') {
    // Only parse date-only strings directly to avoid UTC shift on YYYY-MM-DD.
    // Full ISO timestamps (e.g. "2026-11-24T20:00:00.000Z") must use new Date()
    // so they convert properly to the user's local timezone (e.g. PKT UTC+5).
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val.trim());
    if (m) {
      return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
    }
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  }
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }
  if (typeof val === 'object' && typeof val.toDate === 'function') {
    const d = val.toDate();
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/**
 * Check whether a due date falls within [cycleStart, cycleEnd] (inclusive by calendar day).
 */
export function isDateInBudgetCycle(
  val: string | Date | { toDate: () => Date } | undefined | null,
  cycleStart: Date,
  cycleEnd: Date
): boolean {
  const d = parseBudgetDueDate(val);
  if (!d) return false;
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0).getTime();
  const s = new Date(cycleStart.getFullYear(), cycleStart.getMonth(), cycleStart.getDate(), 0, 0, 0, 0).getTime();
  const e = new Date(cycleEnd.getFullYear(), cycleEnd.getMonth(), cycleEnd.getDate(), 23, 59, 59, 999).getTime();
  return t >= s && t <= e;
}

/**
 * Determine whether an expense (planned or one-time) belongs to the given budget cycle
 * [cycleStart, cycleEnd], respecting explicit monthlyDueDates, dueDates, dueDate, and
 * dated payment entries.
 */
export function doesExpenseMatchBudgetCycle(
  item: {
    expenseType?: string;
    priority?: string;
    isGlobal?: boolean;
    recurrence?: string;
    dueDate?: string | Date | { toDate: () => Date } | null;
    dueDates?: string[];
    monthlyDueDates?: Array<{ monthKey?: string; date?: string }>;
    payments?: Array<{ amount: number; date?: string }>;
    cyclePayments?: Record<
      string,
      { payments?: Array<{ amount: number; date?: string }> }
    >;
  },
  cycleKey: string,
  cycleStart: Date,
  cycleEnd: Date,
  isCurrentCycle: boolean
): boolean {
  const isGlobalWishList =
    item.expenseType === 'wish_list' || item.priority === 'wish_list' || item.isGlobal;
  if (isGlobalWishList) return true;

  const isOneTime =
    item.expenseType === 'one_time' ||
    item.expenseType === 'event_based' ||
    item.recurrence === 'one_time';
  if (!isOneTime) return true;

  // If the user actually made a payment during this budget cycle, always include it.
  const cyclePays = item.cyclePayments?.[cycleKey]?.payments;
  if (Array.isArray(cyclePays) && cyclePays.some((p) => p?.date && isDateInBudgetCycle(p.date, cycleStart, cycleEnd))) {
    return true;
  }
  if (Array.isArray(item.payments) && item.payments.some((p) => p?.date && isDateInBudgetCycle(p.date, cycleStart, cycleEnd))) {
    return true;
  }

  // Prefer explicit due date stored for this cycle, then dueDates array, then dueDate.
  const cycleDue = Array.isArray(item.monthlyDueDates)
    ? item.monthlyDueDates.find((m) => m.monthKey === cycleKey)?.date
    : undefined;
  if (cycleDue) {
    return isDateInBudgetCycle(cycleDue, cycleStart, cycleEnd);
  }

  if (Array.isArray(item.dueDates) && item.dueDates.length > 0) {
    return item.dueDates.some((d) => isDateInBudgetCycle(d, cycleStart, cycleEnd));
  }

  if (item.dueDate) {
    return isDateInBudgetCycle(item.dueDate, cycleStart, cycleEnd);
  }

  return isCurrentCycle;
}

/**
 * Sum payment entries whose paid date falls within [cycleStart, cycleEnd].
 */
export function sumPaymentsInCycle(
  payments:
    | Array<{ amount: number; date?: string | Date | { toDate: () => Date } | null }>
    | undefined
    | null,
  cycleStart: Date,
  cycleEnd: Date
): number {
  if (!Array.isArray(payments) || payments.length === 0) return 0;
  return payments.reduce((sum, p) => {
    if (!p?.date) return sum;
    return isDateInBudgetCycle(p.date, cycleStart, cycleEnd)
      ? sum + (Number(p.amount) || 0)
      : sum;
  }, 0);
}

/**
 * Calculate how much of an expense was paid during [cycleStart, cycleEnd]
 * based strictly on payment dates (with safe fallback for legacy records lacking payment dates).
 */
export function resolveExpensePaidInCycle(
  item: {
    paymentStatus?: string;
    actualPaidAmount?: number;
    payments?: Array<{ amount: number; date?: string }>;
    cyclePayments?: Record<
      string,
      {
        paymentStatus?: string;
        actualPaidAmount?: number;
        payments?: Array<{ amount: number; date?: string }>;
      }
    >;
    dueDate?: string | Date | { toDate: () => Date } | null;
    expenseType?: string;
    recurrence?: string;
  },
  monthAmt: number,
  cycleKey: string,
  cycleStart: Date,
  cycleEnd: Date,
  isCurrentCycle: boolean
): number {
  if (monthAmt <= 0) return 0;

  const cycleEntry = item.cyclePayments?.[cycleKey];
  if (cycleEntry && Array.isArray(cycleEntry.payments) && cycleEntry.payments.length > 0) {
    return Math.min(monthAmt, Math.max(0, sumPaymentsInCycle(cycleEntry.payments, cycleStart, cycleEnd)));
  }

  if (Array.isArray(item.payments) && item.payments.length > 0) {
    return Math.min(monthAmt, Math.max(0, sumPaymentsInCycle(item.payments, cycleStart, cycleEnd)));
  }

  // Legacy fallback: no dated payment entries recorded
  if (cycleEntry) {
    return cycleEntry.paymentStatus === 'paid'
      ? monthAmt
      : Math.min(monthAmt, Math.max(0, Number(cycleEntry.actualPaidAmount) || 0));
  }

  const isOneTime =
    item.expenseType === 'one_time' ||
    item.expenseType === 'event_based' ||
    item.recurrence === 'one_time';
  if (!isCurrentCycle && !isOneTime) return 0;

  const legacyPaid =
    item.paymentStatus === 'paid'
      ? monthAmt
      : Math.min(monthAmt, Math.max(0, Number(item.actualPaidAmount) || 0));
  if (legacyPaid <= 0) return 0;

  if (item.dueDate) {
    return isDateInBudgetCycle(item.dueDate, cycleStart, cycleEnd) ? legacyPaid : 0;
  }
  return isCurrentCycle ? legacyPaid : 0;
}
