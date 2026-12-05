export type AccountType = 'bank' | 'cash' | 'wallet' | 'card';

export type AccountTheme =
  | 'blue'
  | 'indigo'
  | 'emerald'
  | 'teal'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'slate';

export interface AccountSource {
  id: string;
  name: string;
  type: AccountType;
  institution: string;
  last4: string;
  balance: number;
  creditLimit?: number;
  theme: AccountTheme;
  includeInTotal: boolean;
}

export type TransactionType = 'expense' | 'income' | 'transfer';

export type RepeatFrequency = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface Category {
  id: string;
  name: string;
  type: 'expense' | 'income';
  icon: string;
  color: string;
}

export interface Transaction {
  id: string;
  title: string;
  amount: number; // Personal share / spend reflected in expense totals & analytics
  paidAmount?: number; // Full amount debited from source (differs from amount on split bills)
  splitCount?: number;
  type: TransactionType;
  categoryId: string;
  accountId: string;
  toAccountId?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  repeat?: RepeatFrequency;
  note?: string;
}

export interface Budget {
  id: string;
  categoryId: string;
  limit: number;
}

export interface SplitItem {
  id: string;
  name: string;
  amount: number;
  status: 'lent' | 'borrowed';
  date: string;
  note?: string;
  settled: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'info' | 'success' | 'warning';
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  initials: string;
  currency: string;
  plan: string;
  defaultAccountId: string;
}

export interface MockDatabase {
  user: UserProfile;
  accounts: AccountSource[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  splits: SplitItem[];
  notifications: AppNotification[];
}
