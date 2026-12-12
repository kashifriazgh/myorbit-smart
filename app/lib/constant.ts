import type { ComponentType } from 'react';
import {
  Home,
  ShoppingCart,
  Zap,
  GraduationCap,
  HeartPulse,
  Car,
  Wifi,
  ShoppingBag,
  Film,
  Landmark,
  HeartHandshake,
  User,
  Users,
  MoreHorizontal,
} from 'lucide-react';

export const IDEA_LEVELS = [
  {
    key: 'super',
    label: 'Super',
    description: 'A very ignited idea. Worth exploring immediately.',
  },
  {
    key: 'important',
    label: 'Important',
    description: 'Valuable idea that needs attention but not urgent.',
  },
  {
    key: 'general',
    label: 'General',
    description: 'Casual idea. Store for later review.',
  },
];

// todo priority

export const PRIORITY_OPTIONS = [
  {
    label: 'Routine',
    value: 'routine',
    description: 'Can be done anytime',
  },
  {
    label: 'Urgent',
    value: 'urgent',
    description: 'Should be done soon',
  },
  {
    label: 'Critical',
    value: 'critical',
    description: 'Needs immediate attention',
  },
];

export const STATUS_OPTIONS = [
  {
    label: 'In Progress',
    value: 'in_progress',
    description: 'Work is in progress',
  },
  {
    label: 'Hold',
    value: 'hold',
    description: 'Temporarily paused',
  },
  {
    label: 'Completed',
    value: 'completed',
    description: 'Task is finished',
  },
  {
    label: 'Left Over',
    value: 'left-over',
    description: 'Task was missed or delayed',
  },
];

// constants.ts
export const EXPENSE_CATEGORIES = [
  'Food',
  'Transport',
  'Rent',
  'Utilities',
  'Healthcare',
  'Education',
  'Entertainment',
  'Subscriptions',
  'Clothing',
  'Family',
  'Gifts',
  'Others',
];

// income categories
export const INCOME_CATEGORIES = [
  'Salary',
  'Freelancing',
  'Business',
  'Rent',
  'Shop Sales',
  'Investments',
  'Gifts & Donations',
  'Government Support',
  'Side Hustle',
  'Other',
];

// countries.ts

export const COUNTRIES = [
  { code: 'AF', name: 'Afghanistan', flag: '🇦🇫' },
  { code: 'AL', name: 'Albania', flag: '🇦🇱' },
  { code: 'DZ', name: 'Algeria', flag: '🇩🇿' },
  { code: 'AS', name: 'American Samoa', flag: '🇦🇸' },
  { code: 'AD', name: 'Andorra', flag: '🇦🇩' },
  { code: 'AO', name: 'Angola', flag: '🇦🇴' },
  { code: 'AR', name: 'Argentina', flag: '🇦🇷' },
  { code: 'AM', name: 'Armenia', flag: '🇦🇲' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'AT', name: 'Austria', flag: '🇦🇹' },
  { code: 'AZ', name: 'Azerbaijan', flag: '🇦🇿' },
  { code: 'BH', name: 'Bahrain', flag: '🇧🇭' },
  { code: 'BD', name: 'Bangladesh', flag: '🇧🇩' },
  { code: 'BY', name: 'Belarus', flag: '🇧🇾' },
  { code: 'BE', name: 'Belgium', flag: '🇧🇪' },
  { code: 'BT', name: 'Bhutan', flag: '🇧🇹' },
  { code: 'BO', name: 'Bolivia', flag: '🇧🇴' },
  { code: 'BA', name: 'Bosnia and Herzegovina', flag: '🇧🇦' },
  { code: 'BW', name: 'Botswana', flag: '🇧🇼' },
  { code: 'BR', name: 'Brazil', flag: '🇧🇷' },
  { code: 'BG', name: 'Bulgaria', flag: '🇧🇬' },
  { code: 'KH', name: 'Cambodia', flag: '🇰🇭' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'CN', name: 'China', flag: '🇨🇳' },
  { code: 'CO', name: 'Colombia', flag: '🇨🇴' },
  { code: 'HR', name: 'Croatia', flag: '🇭🇷' },
  { code: 'CZ', name: 'Czech Republic', flag: '🇨🇿' },
  { code: 'DK', name: 'Denmark', flag: '🇩🇰' },
  { code: 'EG', name: 'Egypt', flag: '🇪🇬' },
  { code: 'FI', name: 'Finland', flag: '🇫🇮' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'GH', name: 'Ghana', flag: '🇬🇭' },
  { code: 'GR', name: 'Greece', flag: '🇬🇷' },
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'ID', name: 'Indonesia', flag: '🇮🇩' },
  { code: 'IR', name: 'Iran', flag: '🇮🇷' },
  { code: 'IQ', name: 'Iraq', flag: '🇮🇶' },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪' },
  { code: 'IL', name: 'Israel', flag: '🇮🇱' },
  { code: 'IT', name: 'Italy', flag: '🇮🇹' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵' },
  { code: 'JO', name: 'Jordan', flag: '🇯🇴' },
  { code: 'KE', name: 'Kenya', flag: '🇰🇪' },
  { code: 'KW', name: 'Kuwait', flag: '🇰🇼' },
  { code: 'MY', name: 'Malaysia', flag: '🇲🇾' },
  { code: 'MV', name: 'Maldives', flag: '🇲🇻' },
  { code: 'MX', name: 'Mexico', flag: '🇲🇽' },
  { code: 'MA', name: 'Morocco', flag: '🇲🇦' },
  { code: 'NP', name: 'Nepal', flag: '🇳🇵' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'NZ', name: 'New Zealand', flag: '🇳🇿' },
  { code: 'NG', name: 'Nigeria', flag: '🇳🇬' },
  { code: 'NO', name: 'Norway', flag: '🇳🇴' },
  { code: 'OM', name: 'Oman', flag: '🇴🇲' },
  { code: 'PK', name: 'Pakistan', flag: '🇵🇰' },
  { code: 'PH', name: 'Philippines', flag: '🇵🇭' },
  { code: 'PL', name: 'Poland', flag: '🇵🇱' },
  { code: 'PT', name: 'Portugal', flag: '🇵🇹' },
  { code: 'QA', name: 'Qatar', flag: '🇶🇦' },
  { code: 'RO', name: 'Romania', flag: '🇷🇴' },
  { code: 'RU', name: 'Russia', flag: '🇷🇺' },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬' },
  { code: 'ZA', name: 'South Africa', flag: '🇿🇦' },
  { code: 'KR', name: 'South Korea', flag: '🇰🇷' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸' },
  { code: 'LK', name: 'Sri Lanka', flag: '🇱🇰' },
  { code: 'SE', name: 'Sweden', flag: '🇸🇪' },
  { code: 'CH', name: 'Switzerland', flag: '🇨🇭' },
  { code: 'SY', name: 'Syria', flag: '🇸🇾' },
  { code: 'TH', name: 'Thailand', flag: '🇹🇭' },
  { code: 'TR', name: 'Turkey', flag: '🇹🇷' },
  { code: 'UA', name: 'Ukraine', flag: '🇺🇦' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'VN', name: 'Vietnam', flag: '🇻🇳' },
  { code: 'YE', name: 'Yemen', flag: '🇾🇪' },
  // You can add more from a full list
];

export type ExpenseCategoryIcon = ComponentType<{ size?: number; className?: string }>;

export interface StandardExpenseCategory {
  name: string;
  icon: ExpenseCategoryIcon;
  darkColor: string;
  lightColor: string;
}

export const STANDARD_EXPENSE_CATEGORIES: readonly StandardExpenseCategory[] = [
  { name: 'House rent', icon: Home, darkColor: 'text-teal-400', lightColor: 'text-teal-600' },
  { name: 'Groceries and food', icon: ShoppingCart, darkColor: 'text-emerald-400', lightColor: 'text-emerald-600' },
  { name: 'Electricity, gas and water', icon: Zap, darkColor: 'text-amber-400', lightColor: 'text-amber-600' },
  { name: "Children's education", icon: GraduationCap, darkColor: 'text-blue-400', lightColor: 'text-blue-600' },
  { name: 'Healthcare and medicines', icon: HeartPulse, darkColor: 'text-rose-400', lightColor: 'text-rose-600' },
  { name: 'Transport and fuel', icon: Car, darkColor: 'text-indigo-400', lightColor: 'text-indigo-600' },
  { name: 'Mobile and internet', icon: Wifi, darkColor: 'text-sky-400', lightColor: 'text-sky-600' },
  { name: 'Clothing and shopping', icon: ShoppingBag, darkColor: 'text-fuchsia-400', lightColor: 'text-fuchsia-600' },
  { name: 'Entertainment', icon: Film, darkColor: 'text-purple-400', lightColor: 'text-purple-600' },
  { name: 'Loans and installments', icon: Landmark, darkColor: 'text-red-400', lightColor: 'text-red-600' },
  { name: 'Charity', icon: HeartHandshake, darkColor: 'text-green-400', lightColor: 'text-green-600' },
  { name: 'Family', icon: Users, darkColor: 'text-pink-400', lightColor: 'text-pink-600' },
  { name: 'Personal', icon: User, darkColor: 'text-orange-400', lightColor: 'text-orange-600' },
  { name: 'Other expenses', icon: MoreHorizontal, darkColor: 'text-slate-400', lightColor: 'text-slate-500' },
] as const;

export const EXPENSE_CATEGORY_META: Record<
  string,
  { icon: ExpenseCategoryIcon; darkColor: string; lightColor: string }
> = Object.fromEntries(
  STANDARD_EXPENSE_CATEGORIES.map((c) => [
    c.name,
    { icon: c.icon, darkColor: c.darkColor, lightColor: c.lightColor },
  ])
);

export const PAKISTANI_EXPENSE_CATEGORIES = STANDARD_EXPENSE_CATEGORIES.map((c) => c.name);

export interface AppDeploymentDomain {
  url: string;
  version?: 'latest' | string;
  maxUsers?: number;
}

export const MAX_USERS_PER_DOMAIN = 30;

export const APP_DEPLOYMENT_DOMAINS: readonly AppDeploymentDomain[] = [
  { url: 'https://www.myorbit-smart-1.netlify.app', maxUsers: MAX_USERS_PER_DOMAIN },
  { url: 'https://www.myorbit-smart-2.netlify.app', version: 'latest', maxUsers: MAX_USERS_PER_DOMAIN },
];

/**
 * Normalize a URL or hostname so variations like
 * "https://www.myorbit-smart-1.netlify.app", "https://myorbit-smart-1.netlify.app",
 * and "myorbit-smart-1.netlify.app" all match consistently.
 */
export function normalizeDomainHost(raw?: string | null): string {
  if (!raw) return '';
  let value = raw.trim().toLowerCase();
  value = value.replace(/^https?:\/\//, '');
  value = value.split('/')[0].split('?')[0].split('#')[0];
  value = value.replace(/:\d+$/, '');
  value = value.replace(/^www\./, '');
  return value;
}
