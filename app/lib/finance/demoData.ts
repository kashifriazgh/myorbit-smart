import type { LoanRecord, PlannedExpense } from '@/app/lib/interface';
import type { WalletItem } from '@/app/components/finance/TotalCashSnapshot';
import type { ExpenseAnalyticsItem } from '@/app/components/finance/TotalCashSnapshot/ExpenseAnalytics';
import type { FinancialOverviewData } from '@/app/components/finance/TotalCashSnapshot/FinancialOverview';

function localIso(daysOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function dateOffset(daysOffset = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d;
}

export function getDemoWallets(): WalletItem[] {
  return [
    {
      id: 'demo_bank_al_habib',
      sourceType: 'bank',
      bankName: 'Bank Al Habib',
      name: 'Bank Al Habib',
      walletType: 'bank',
      category: 'bank',
      owner: 'You',
      hasOwnThisMoney: true,
      isLocked: false,
      reservedAmount: 155000,
      purpose: 'Primary bank account',
      amount: 213250,
      initial: '🏦',
      color: '#2563eb',
      subtitle: 'Bank Account · 3 Envelopes',
      allocations: [
        {
          id: 'demo_env_spendable',
          owner: 'You',
          purpose: 'Spendable',
          amount: 58250,
          availabilityStatus: 'available',
          fundState: 'spendable',
        },
        {
          id: 'demo_env_ammi',
          owner: 'Ammi',
          purpose: 'Ammi ke Paisay',
          amount: 25000,
          reservedAmount: 25000,
          availabilityStatus: 'external',
          fundState: 'amanat',
        },
        {
          id: 'demo_env_savings',
          owner: 'You',
          purpose: 'Savings',
          amount: 130000,
          reservedAmount: 130000,
          availabilityStatus: 'savings',
          fundState: 'savings',
        },
      ],
    },
    {
      id: 'demo_family_fund',
      sourceType: 'custom',
      customName: 'Family Fund',
      name: 'Family Fund',
      walletType: 'virtual',
      category: 'custom',
      owner: 'You',
      holderName: 'At Home',
      hasOwnThisMoney: true,
      isLocked: false,
      reservedAmount: 62000,
      purpose: 'Household & family reserves',
      amount: 62000,
      initial: '🎯',
      color: '#0f766e',
      subtitle: 'Custom Wallet · Reserved',
      allocations: [
        {
          id: 'demo_env_family',
          owner: 'You',
          purpose: 'Family Reserve',
          amount: 62000,
          reservedAmount: 62000,
          availabilityStatus: 'reserved',
          fundState: 'reserved',
        },
      ],
    },
  ];
}

export function getDemoOverviewData(): FinancialOverviewData {
  return {
    total: 275250,
    items: [
      {
        key: 'spendable',
        label: 'Spendable',
        amount: 58250,
        bar: 'bg-emerald-400',
        dot: 'bg-emerald-400',
        text: 'text-emerald-400',
        tint: 'bg-emerald-500/10',
        ring: 'ring-emerald-500/40',
        sources: [
          { id: 'demo_s1', walletName: 'Bank Al Habib', envelopeName: 'Spendable', amount: 58250 },
        ],
      },
      {
        key: 'reserved',
        label: 'Reserved',
        amount: 62000,
        bar: 'bg-amber-400',
        dot: 'bg-amber-400',
        text: 'text-amber-400',
        tint: 'bg-amber-500/10',
        ring: 'ring-amber-500/40',
        sources: [
          { id: 'demo_r1', walletName: 'Family Fund', envelopeName: 'Family Reserve', amount: 62000 },
        ],
      },
      {
        key: 'savings',
        label: 'Savings',
        amount: 130000,
        bar: 'bg-sky-400',
        dot: 'bg-sky-400',
        text: 'text-sky-400',
        tint: 'bg-sky-500/10',
        ring: 'ring-sky-500/40',
        sources: [
          { id: 'demo_v1', walletName: 'Bank Al Habib', envelopeName: 'Savings', amount: 130000 },
        ],
      },
      {
        key: 'amanat',
        label: 'Amanat',
        amount: 25000,
        bar: 'bg-violet-400',
        dot: 'bg-violet-400',
        text: 'text-violet-400',
        tint: 'bg-violet-500/10',
        ring: 'ring-violet-500/40',
        sources: [
          { id: 'demo_a1', walletName: 'Bank Al Habib', envelopeName: 'Ammi ke Paisay', amount: 25000 },
        ],
      },
    ],
  };
}

export function getDemoLoans(): LoanRecord[] {
  const now = new Date();
  return [
    {
      id: 'demo_borrow_1',
      userId: 'demo',
      type: 'borrow',
      counterparty: 'Ahmed Raza',
      amount: 15000,
      paidAmount: 0,
      dueDate: dateOffset(4),
      isSettled: false,
      note: 'Home repair short-term borrow',
      createdAt: now,
    },
    {
      id: 'demo_borrow_2',
      userId: 'demo',
      type: 'borrow',
      counterparty: 'Bilal Khan',
      amount: 23000,
      paidAmount: 0,
      dueDate: dateOffset(35),
      isSettled: false,
      note: 'Bike service borrow',
      createdAt: now,
    },
    {
      id: 'demo_lend_1',
      userId: 'demo',
      type: 'lend',
      counterparty: 'Usman Tariq',
      amount: 20000,
      paidAmount: 0,
      dueDate: dateOffset(7),
      isSettled: false,
      note: 'Medical emergency help',
      createdAt: now,
    },
    {
      id: 'demo_lend_2',
      userId: 'demo',
      type: 'lend',
      counterparty: 'Hamza Ali',
      amount: 32000,
      paidAmount: 0,
      dueDate: dateOffset(28),
      isSettled: false,
      note: 'Friend travel advance',
      createdAt: now,
    },
  ];
}

export const DEMO_ANALYTICS_EXPENSES: ExpenseAnalyticsItem[] = [
  // 5 Paid
  { id: 'demo_p1', title: 'House Rent', categoryId: 'house_rent', amount: 25000, paidAmount: 25000, paid: true },
  { id: 'demo_p2', title: 'Groceries', categoryId: 'groceries', amount: 12000, paidAmount: 12000, paid: true },
  { id: 'demo_p3', title: 'Medicine', categoryId: 'healthcare', amount: 2400, paidAmount: 2400, paid: true },
  { id: 'demo_p4', title: 'Fuel', categoryId: 'transport', amount: 4500, paidAmount: 4500, paid: true },
  { id: 'demo_p5', title: 'Gas Bill', categoryId: 'utilities', amount: 2300, paidAmount: 2300, paid: true },
  // 5 Upcoming (Unpaid)
  { id: 'demo_u1', title: 'Electricity Bill', categoryId: 'utilities', amount: 8500, paidAmount: 0, paid: false, dueDate: localIso(0) },
  { id: 'demo_u2', title: 'School Fee', categoryId: 'education', amount: 9000, paidAmount: 0, paid: false, dueDate: localIso(1) },
  { id: 'demo_u3', title: 'Internet', categoryId: 'mobile_internet', amount: 3500, paidAmount: 0, paid: false, dueDate: localIso(3) },
  { id: 'demo_u4', title: 'Home Maintenance', categoryId: 'house_rent', amount: 4000, paidAmount: 0, paid: false, dueDate: localIso(6) },
  { id: 'demo_u5', title: 'Mobile Package', categoryId: 'mobile_internet', amount: 1500, paidAmount: 0, paid: false, dueDate: localIso(10) },
];

export function getDemoPlannedExpenses(cycleKey?: string): PlannedExpense[] {
  const now = new Date();
  const makePaid = (
    id: string,
    title: string,
    category: string,
    amount: number,
    daysAgo: number,
    priority: PlannedExpense['priority'] = 'essential'
  ): PlannedExpense => {
    const due = localIso(-daysAgo);
    const payments = [{ amount, date: new Date(Date.now() - daysAgo * 86400000).toISOString() }];
    return {
      id,
      userId: 'demo',
      title,
      category,
      expectedAmount: amount,
      actualPaidAmount: amount,
      paymentStatus: 'paid',
      expenseType: 'recurring',
      recurrence: 'monthly',
      frequency: 'monthly',
      priority,
      dueDate: due,
      payments,
      ...(cycleKey
        ? {
            cyclePayments: {
              [cycleKey]: {
                actualPaidAmount: amount,
                paymentStatus: 'paid',
                payments,
              },
            },
          }
        : {}),
      createdAt: now,
    };
  };

  const makePending = (
    id: string,
    title: string,
    category: string,
    amount: number,
    daysAhead: number,
    priority: PlannedExpense['priority'] = 'important'
  ): PlannedExpense => ({
    id,
    userId: 'demo',
    title,
    category,
    expectedAmount: amount,
    actualPaidAmount: 0,
    paymentStatus: 'pending',
    expenseType: 'recurring',
    recurrence: 'monthly',
    frequency: 'monthly',
    priority,
    dueDate: localIso(daysAhead),
    payments: [],
    createdAt: now,
  });

  return [
    // 5 Paid
    makePaid('demo_p1', 'House Rent', 'House rent', 25000, 5, 'essential'),
    makePaid('demo_p2', 'Groceries', 'Groceries', 12000, 4, 'essential'),
    makePaid('demo_p3', 'Medicine', 'Health', 2400, 3, 'essential'),
    makePaid('demo_p4', 'Fuel', 'Fuel', 4500, 2, 'important'),
    makePaid('demo_p5', 'Gas Bill', 'Gas bill', 2300, 1, 'essential'),
    // 5 Upcoming (Unpaid)
    makePending('demo_u1', 'Electricity Bill', 'Electricity bill', 8500, 2, 'essential'),
    makePending('demo_u2', 'School Fee', 'Education', 9000, 4, 'essential'),
    makePending('demo_u3', 'Internet', 'Internet', 3500, 6, 'important'),
    makePending('demo_u4', 'Home Maintenance', 'House rent', 4000, 9, 'lifestyle'),
    makePending('demo_u5', 'Mobile Package', 'Internet', 1500, 12, 'lifestyle'),
  ];
}
