import { createContext, useContext } from 'react';
import type {
  AccountSource,
  Category,
  MockDatabase,
  SplitItem,
  Transaction,
  TransactionType,
  UserProfile,
} from '../types/finance';

export interface QuickAddConfig {
  open: boolean;
  type: TransactionType;
  accountId?: string;
  categoryId?: string;
  editingTransaction?: Transaction | null;
}

export interface ToastState {
  id: number;
  message: string;
  variant: 'success' | 'info' | 'error';
}

export interface FinanceContextValue {
  db: MockDatabase;
  apiConnected: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  isLoading: boolean;
  isAuthChecking: boolean;
  apiError: string | null;
  refreshDb: () => Promise<void>;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;

  totalBalance: number;
  bankTotal: number;
  cashTotal: number;
  walletTotal: number;
  cardBalanceTotal: number;

  addTransaction: (txn: Omit<Transaction, 'id'>) => void;
  updateTransaction: (id: string, updates: Omit<Transaction, 'id'>) => void;
  deleteTransaction: (id: string) => void;

  addAccount: (account: Omit<AccountSource, 'id'>) => void;
  updateAccount: (id: string, updates: Partial<AccountSource>) => void;
  deleteAccount: (id: string) => void;

  upsertBudget: (categoryId: string, limit: number) => void;
  deleteBudget: (id: string) => void;

  addSplit: (split: Omit<SplitItem, 'id' | 'settled'>) => void;
  settleSplit: (id: string, accountId?: string) => void;
  deleteSplit: (id: string) => void;

  addCategory: (cat: Omit<Category, 'id'>) => void;
  updateUser: (updates: Partial<UserProfile>) => void;

  unreadNotificationsCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  clearAllData: () => void;
  resetToMockDb: () => void;
  exportDbJson: () => void;

  quickAdd: QuickAddConfig;
  openQuickAdd: (type?: TransactionType, accountId?: string, categoryId?: string) => void;
  openEditTransaction: (txn: Transaction) => void;
  closeQuickAdd: () => void;

  accountModalOpen: boolean;
  editingAccount: AccountSource | null;
  openAddAccount: () => void;
  openEditAccount: (acc: AccountSource) => void;
  closeAccountModal: () => void;

  notificationsOpen: boolean;
  setNotificationsOpen: (open: boolean) => void;

  toast: ToastState | null;
  showToast: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

export const FinanceContext = createContext<FinanceContextValue | null>(null);

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
