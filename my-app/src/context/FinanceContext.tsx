import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError, financeApi, getStoredToken, setStoredToken } from '../services/api';
import {
  clearOfflineStorage,
  enqueueSyncOp,
  flushSyncQueue,
  loadOfflineDb,
  loadSyncQueue,
  parseJwtInfo,
  saveOfflineDb,
  type SyncOperation,
  type SyncOperationInput,
} from '../services/offlineStore';
import type {
  AccountSource,
  Budget,
  Category,
  MockDatabase,
  SplitItem,
  Transaction,
  TransactionType,
  UserProfile,
} from '../types/finance';
import { getInitials } from '../utils/formatters';
import { FinanceContext, type QuickAddConfig, type ToastState } from './useFinance';

const EMPTY_DB: MockDatabase = {
  user: {
    id: 'usr_1',
    name: 'User',
    email: '',
    initials: 'U',
    currency: 'INR',
    plan: 'Personal Pro',
    defaultAccountId: '',
  },
  accounts: [],
  categories: [],
  transactions: [],
  budgets: [],
  splits: [],
  notifications: [],
};

function applyTransactionDelta(
  accounts: AccountSource[],
  txn: Pick<Transaction, 'type' | 'amount' | 'paidAmount' | 'accountId' | 'toAccountId'>,
  direction: 1 | -1
): AccountSource[] {
  const spendShare = Math.abs(txn.amount) * direction;
  const bankDebit = Math.abs(txn.paidAmount ?? txn.amount) * direction;
  return accounts.map((acc) => {
    if (txn.type === 'expense' && acc.id === txn.accountId) {
      return { ...acc, balance: acc.balance - bankDebit };
    }
    if (txn.type === 'income' && acc.id === txn.accountId) {
      return { ...acc, balance: acc.balance + spendShare };
    }
    if (txn.type === 'transfer') {
      if (acc.id === txn.accountId) {
        return { ...acc, balance: acc.balance - spendShare };
      }
      if (txn.toAccountId && acc.id === txn.toAccountId) {
        return { ...acc, balance: acc.balance + spendShare };
      }
    }
    return acc;
  });
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const initialJwt = parseJwtInfo(getStoredToken());
  const initialOfflineDb =
    initialJwt && !initialJwt.expired ? loadOfflineDb(initialJwt.userId) : null;

  const [db, setDb] = useState<MockDatabase>(() => initialOfflineDb ?? EMPTY_DB);
  const [apiConnected, setApiConnected] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() =>
    initialJwt ? loadSyncQueue(initialJwt.userId).length : 0
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => {
    if (!initialJwt || initialJwt.expired) return false;
    // If offline cache exists, user can enter immediately while background sync runs
    return !initialOfflineDb;
  });
  const [apiError, setApiError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    Boolean(initialJwt && !initialJwt.expired && initialOfflineDb)
  );

  const [quickAdd, setQuickAdd] = useState<QuickAddConfig>({
    open: false,
    type: 'expense',
    editingTransaction: null,
  });
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AccountSource | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const userIdRef = useRef<string>(initialOfflineDb?.user.id || initialJwt?.userId || 'usr_1');

  const showToast = useCallback(
    (message: string, variant: 'success' | 'info' | 'error' = 'success') => {
      setToast({ id: Date.now(), message, variant });
    },
    []
  );

  const updateDbAndCache = useCallback((updater: (prev: MockDatabase) => MockDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      const uid = next.user.id || userIdRef.current;
      if (uid) {
        userIdRef.current = uid;
        saveOfflineDb(uid, next);
      }
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    clearOfflineStorage();
    setIsAuthenticated(false);
    setApiConnected(false);
    setApiError(null);
    setPendingSyncCount(0);
    setDb(EMPTY_DB);
  }, []);

  const refreshDb = useCallback(async () => {
    const tokenInfo = parseJwtInfo(getStoredToken());
    if (!tokenInfo || tokenInfo.expired) {
      logout();
      return;
    }

    const uid = tokenInfo.userId;
    userIdRef.current = uid;
    setIsLoading(true);
    try {
      const { syncedCount } = await flushSyncQueue(uid);
      setPendingSyncCount(loadSyncQueue(uid).length);

      const serverDb = await financeApi.fetchDb();
      setDb(serverDb);
      saveOfflineDb(uid, serverDb);
      setApiConnected(true);
      setApiError(null);

      if (syncedCount > 0) {
        showToast(`Synced ${syncedCount} offline ${syncedCount === 1 ? 'change' : 'changes'}`);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        return;
      }
      setApiConnected(false);
      setPendingSyncCount(loadSyncQueue(uid).length);
      setApiError(err instanceof Error ? err.message : 'Offline mode active');
    } finally {
      setIsLoading(false);
    }
  }, [logout, showToast]);

  // Verify existing JWT token on startup & support offline boot if cached
  useEffect(() => {
    const tokenInfo = parseJwtInfo(getStoredToken());
    if (!tokenInfo || tokenInfo.expired) {
      if (tokenInfo?.expired) {
        setStoredToken(null);
        clearOfflineStorage();
      }
      return;
    }

    const uid = tokenInfo.userId;
    userIdRef.current = uid;
    let active = true;

    (async () => {
      try {
        await flushSyncQueue(uid);
        if (!active) return;
        setPendingSyncCount(loadSyncQueue(uid).length);

        const serverDb = await financeApi.fetchDb();
        if (!active) return;
        setDb(serverDb);
        saveOfflineDb(uid, serverDb);
        setIsAuthenticated(true);
        setApiConnected(true);
        setApiError(null);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          setStoredToken(null);
          clearOfflineStorage();
          setIsAuthenticated(false);
          setDb(EMPTY_DB);
        } else {
          // Offline / network error: use cached snapshot if available
          const cached = loadOfflineDb(uid);
          if (cached) {
            setDb(cached);
            setIsAuthenticated(true);
            setApiConnected(false);
            setApiError('Offline mode');
          } else {
            setIsAuthenticated(false);
            setApiError(err instanceof Error ? err.message : 'Unable to reach backend');
          }
        }
      } finally {
        if (active) setIsAuthChecking(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Listen to device online/offline status & auto-sync when reconnected
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (getStoredToken()) {
        void refreshDb();
      }
    };
    const onOffline = () => {
      setIsOnline(false);
      setApiConnected(false);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshDb]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  const queueOfflineOp = useCallback((op: SyncOperationInput) => {
    const uid = userIdRef.current;
    const nextQueue = enqueueSyncOp({
      ...op,
      id: `sync_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: uid,
    } as SyncOperation);
    setPendingSyncCount(nextQueue.length);
    setApiConnected(false);
  }, []);

  const handleApiErrorOrQueue = useCallback(
    (err: unknown, fallbackOp?: SyncOperationInput) => {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        showToast('Session expired. Please sign in again.', 'error');
        return;
      }
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        showToast(err.message, 'error');
        void refreshDb();
        return;
      }
      // Network/offline error: queue mutation locally so it syncs when back online
      if (fallbackOp) {
        queueOfflineOp(fallbackOp);
        showToast('Saved offline • will sync automatically', 'info');
      }
    },
    [logout, queueOfflineOp, refreshDb, showToast]
  );

  const completeAuthSession = async (token: string, userId: string) => {
    setStoredToken(token);
    userIdRef.current = userId;
    setIsAuthenticated(true);
    setIsLoading(true);
    try {
      const serverDb = await financeApi.fetchDb();
      setDb(serverDb);
      saveOfflineDb(userId, serverDb);
      setApiConnected(true);
      setApiError(null);
      setPendingSyncCount(0);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    const res = await financeApi.login(email, password);
    await completeAuthSession(res.token, res.user.id);
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await financeApi.register(name, email, password);
    await completeAuthSession(res.token, res.user.id);
  };

  const totals = useMemo(() => {
    let totalBalance = 0;
    let bankTotal = 0;
    let cashTotal = 0;
    let walletTotal = 0;
    let cardBalanceTotal = 0;

    for (const acc of db.accounts) {
      if (acc.includeInTotal) totalBalance += acc.balance;
      if (acc.type === 'bank') bankTotal += acc.balance;
      if (acc.type === 'cash') cashTotal += acc.balance;
      if (acc.type === 'wallet') walletTotal += acc.balance;
      if (acc.type === 'card') cardBalanceTotal += acc.balance;
    }

    return { totalBalance, bankTotal, cashTotal, walletTotal, cardBalanceTotal };
  }, [db.accounts]);

  const addTransaction = (txn: Omit<Transaction, 'id'>) => {
    const tempId = `txn_temp_${Date.now()}`;
    const optimistic: Transaction = { ...txn, id: tempId };

    updateDbAndCache((prev) => ({
      ...prev,
      accounts: applyTransactionDelta(prev.accounts, optimistic, 1),
      transactions: [optimistic, ...prev.transactions],
    }));

    const offlineOp: SyncOperationInput = {
      kind: 'createTransaction',
      tempId,
      payload: txn,
    };

    if (!isOnline) {
      queueOfflineOp(offlineOp);
      showToast('Saved offline • will sync online', 'info');
      return;
    }

    showToast(
      txn.type === 'transfer'
        ? 'Transfer recorded & balances updated'
        : `${txn.type === 'income' ? 'Income' : 'Expense'} added`
    );

    void financeApi
      .createTransaction(txn)
      .then((res) => {
        setApiConnected(true);
        setApiError(null);
        updateDbAndCache((prev) => ({
          ...prev,
          accounts: res.accounts,
          transactions: prev.transactions.map((t) => (t.id === tempId ? res.transaction : t)),
        }));
      })
      .catch((err) => handleApiErrorOrQueue(err, offlineOp));
  };

  const updateTransaction = (id: string, updates: Omit<Transaction, 'id'>) => {
    updateDbAndCache((prev) => {
      const existing = prev.transactions.find((t) => t.id === id);
      if (!existing) return prev;
      const revertedAccounts = applyTransactionDelta(prev.accounts, existing, -1);
      const updatedTxn: Transaction = { ...updates, id };
      const nextAccounts = applyTransactionDelta(revertedAccounts, updatedTxn, 1);
      return {
        ...prev,
        accounts: nextAccounts,
        transactions: prev.transactions.map((t) => (t.id === id ? updatedTxn : t)),
      };
    });

    const offlineOp: SyncOperationInput = {
      kind: 'updateTransaction',
      targetId: id,
      payload: updates,
    };

    if (!isOnline) {
      queueOfflineOp(offlineOp);
      showToast('Updated offline • will sync online', 'info');
      return;
    }

    showToast('Transaction updated');

    void financeApi
      .updateTransaction(id, updates)
      .then((res) => {
        setApiConnected(true);
        setApiError(null);
        updateDbAndCache((prev) => ({
          ...prev,
          accounts: res.accounts,
          transactions: prev.transactions.map((t) => (t.id === id ? res.transaction : t)),
        }));
      })
      .catch((err) => handleApiErrorOrQueue(err, offlineOp));
  };

  const deleteTransaction = (id: string) => {
    updateDbAndCache((prev) => {
      const existing = prev.transactions.find((t) => t.id === id);
      if (!existing) return prev;
      return {
        ...prev,
        accounts: applyTransactionDelta(prev.accounts, existing, -1),
        transactions: prev.transactions.filter((t) => t.id !== id),
      };
    });

    const offlineOp: SyncOperationInput = {
      kind: 'deleteTransaction',
      targetId: id,
    };

    if (!isOnline) {
      queueOfflineOp(offlineOp);
      showToast('Deleted offline • will sync online', 'info');
      return;
    }

    showToast('Transaction deleted & balance restored', 'info');

    void financeApi
      .deleteTransaction(id)
      .then((res) => {
        setApiConnected(true);
        setApiError(null);
        updateDbAndCache((prev) => ({ ...prev, accounts: res.accounts }));
      })
      .catch((err) => handleApiErrorOrQueue(err, offlineOp));
  };

  const addAccount = (account: Omit<AccountSource, 'id'>) => {
    const tempId = `acc_temp_${Date.now()}`;
    const created: AccountSource = { ...account, id: tempId };
    updateDbAndCache((prev) => ({
      ...prev,
      accounts: [...prev.accounts, created],
    }));

    const offlineOp: SyncOperationInput = {
      kind: 'createAccount',
      tempId,
      payload: account,
    };

    if (!isOnline) {
      queueOfflineOp(offlineOp);
      showToast(`${account.name} saved offline`, 'info');
      return;
    }

    showToast(`${account.name} added`);

    void financeApi
      .createAccount(account)
      .then((saved) => {
        setApiConnected(true);
        setApiError(null);
        updateDbAndCache((prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) => (a.id === tempId ? saved : a)),
        }));
      })
      .catch((err) => handleApiErrorOrQueue(err, offlineOp));
  };

  const updateAccount = (id: string, updates: Partial<AccountSource>) => {
    updateDbAndCache((prev) => ({
      ...prev,
      accounts: prev.accounts.map((acc) => (acc.id === id ? { ...acc, ...updates } : acc)),
    }));

    const offlineOp: SyncOperationInput = {
      kind: 'updateAccount',
      targetId: id,
      payload: updates,
    };

    if (!isOnline) {
      queueOfflineOp(offlineOp);
      showToast('Source saved offline', 'info');
      return;
    }

    showToast('Source updated');

    void financeApi
      .updateAccount(id, updates)
      .then(() => {
        setApiConnected(true);
        setApiError(null);
      })
      .catch((err) => handleApiErrorOrQueue(err, offlineOp));
  };

  const deleteAccount = (id: string) => {
    updateDbAndCache((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((acc) => acc.id !== id),
    }));

    const offlineOp: SyncOperationInput = {
      kind: 'deleteAccount',
      targetId: id,
    };

    if (!isOnline) {
      queueOfflineOp(offlineOp);
      showToast('Source removed offline', 'info');
      return;
    }

    showToast('Source removed', 'info');

    void financeApi
      .deleteAccount(id)
      .then(() => {
        setApiConnected(true);
        setApiError(null);
      })
      .catch((err) => handleApiErrorOrQueue(err, offlineOp));
  };

  const upsertBudget = (categoryId: string, limit: number) => {
    const tempId = `bdg_temp_${Date.now()}`;
    updateDbAndCache((prev) => {
      const existing = prev.budgets.find((b) => b.categoryId === categoryId);
      if (existing) {
        return {
          ...prev,
          budgets: prev.budgets.map((b) => (b.categoryId === categoryId ? { ...b, limit } : b)),
        };
      }
      const nextBudget: Budget = { id: tempId, categoryId, limit };
      return { ...prev, budgets: [...prev.budgets, nextBudget] };
    });

    const offlineOp: SyncOperationInput = {
      kind: 'upsertBudget',
      categoryId,
      limit,
    };

    if (!isOnline) {
      queueOfflineOp(offlineOp);
      showToast('Budget saved offline', 'info');
      return;
    }

    showToast('Budget saved');

    void financeApi
      .upsertBudget(categoryId, limit)
      .then((saved) => {
        setApiConnected(true);
        setApiError(null);
        updateDbAndCache((prev) => ({
          ...prev,
          budgets: prev.budgets.map((b) => (b.categoryId === categoryId ? saved : b)),
        }));
      })
      .catch((err) => handleApiErrorOrQueue(err, offlineOp));
  };

  const deleteBudget = (id: string) => {
    updateDbAndCache((prev) => ({
      ...prev,
      budgets: prev.budgets.filter((b) => b.id !== id),
    }));

    const offlineOp: SyncOperationInput = {
      kind: 'deleteBudget',
      targetId: id,
    };

    if (!isOnline) {
      queueOfflineOp(offlineOp);
      showToast('Budget removed offline', 'info');
      return;
    }

    showToast('Budget removed', 'info');

    void financeApi
      .deleteBudget(id)
      .then(() => {
        setApiConnected(true);
        setApiError(null);
      })
      .catch((err) => handleApiErrorOrQueue(err, offlineOp));
  };

  const addSplit = (split: Omit<SplitItem, 'id' | 'settled'>) => {
    const tempId = `spl_temp_${Date.now()}`;
    const newSplit: SplitItem = { ...split, id: tempId, settled: false };
    updateDbAndCache((prev) => ({
      ...prev,
      splits: [newSplit, ...prev.splits],
    }));

    const offlineOp: SyncOperationInput = {
      kind: 'createSplit',
      tempId,
      payload: split,
    };

    if (!isOnline) {
      queueOfflineOp(offlineOp);
      showToast('Split saved offline', 'info');
      return;
    }

    showToast('Split entry added');

    void financeApi
      .createSplit(split)
      .then((saved) => {
        setApiConnected(true);
        setApiError(null);
        updateDbAndCache((prev) => ({
          ...prev,
          splits: prev.splits.map((s) => (s.id === tempId ? saved : s)),
        }));
      })
      .catch((err) => handleApiErrorOrQueue(err, offlineOp));
  };

  const settleSplit = (id: string, accountId?: string) => {
    updateDbAndCache((prev) => {
      const target = prev.splits.find((s) => s.id === id);
      if (!target || target.settled) return prev;

      let nextAccounts = prev.accounts;
      let nextTransactions = prev.transactions;

      if (accountId) {
        const txnType: TransactionType = target.status === 'lent' ? 'income' : 'expense';
        const settleTxn: Transaction = {
          id: `txn_temp_${Date.now()}`,
          title: `Settled: ${target.name}`,
          amount: target.amount,
          type: txnType,
          categoryId: txnType === 'income' ? 'cat_refund' : 'cat_other_exp',
          accountId,
          date: new Date().toISOString().slice(0, 10),
          time: new Date().toTimeString().slice(0, 5),
          note: target.note ? `Split settled (${target.note})` : 'Friend split settled',
        };
        nextAccounts = applyTransactionDelta(prev.accounts, settleTxn, 1);
        nextTransactions = [settleTxn, ...prev.transactions];
      }

      return {
        ...prev,
        accounts: nextAccounts,
        transactions: nextTransactions,
        splits: prev.splits.map((s) => (s.id === id ? { ...s, settled: true } : s)),
      };
    });

    const offlineOp: SyncOperationInput = {
      kind: 'settleSplit',
      targetId: id,
      accountId,
    };

    if (!isOnline) {
      queueOfflineOp(offlineOp);
      showToast('Settled offline • will sync online', 'info');
      return;
    }

    showToast('Split marked as settled');

    void financeApi
      .settleSplit(id, accountId)
      .then((res) => {
        setApiConnected(true);
        setApiError(null);
        updateDbAndCache((prev) => ({
          ...prev,
          accounts: res.accounts,
          transactions: res.transactions,
          splits: prev.splits.map((s) => (s.id === id ? res.split : s)),
        }));
      })
      .catch((err) => handleApiErrorOrQueue(err, offlineOp));
  };

  const deleteSplit = (id: string) => {
    updateDbAndCache((prev) => ({
      ...prev,
      splits: prev.splits.filter((s) => s.id !== id),
    }));

    const offlineOp: SyncOperationInput = {
      kind: 'deleteSplit',
      targetId: id,
    };

    if (!isOnline) {
      queueOfflineOp(offlineOp);
      return;
    }

    showToast('Split entry removed', 'info');
    void financeApi
      .deleteSplit(id)
      .catch((err) => handleApiErrorOrQueue(err, offlineOp));
  };

  const addCategory = (cat: Omit<Category, 'id'>) => {
    const tempId = `cat_temp_${Date.now()}`;
    updateDbAndCache((prev) => ({
      ...prev,
      categories: [...prev.categories, { ...cat, id: tempId }],
    }));

    const offlineOp: SyncOperationInput = {
      kind: 'createCategory',
      tempId,
      payload: cat,
    };

    if (!isOnline) {
      queueOfflineOp(offlineOp);
      showToast('Category saved offline', 'info');
      return;
    }

    showToast('Category added');

    void financeApi
      .createCategory(cat)
      .then((saved) => {
        setApiConnected(true);
        setApiError(null);
        updateDbAndCache((prev) => ({
          ...prev,
          categories: prev.categories.map((c) => (c.id === tempId ? saved : c)),
        }));
      })
      .catch((err) => handleApiErrorOrQueue(err, offlineOp));
  };

  const updateUser = (updates: Partial<UserProfile>) => {
    updateDbAndCache((prev) => {
      const nextName = updates.name ?? prev.user.name;
      return {
        ...prev,
        user: {
          ...prev.user,
          ...updates,
          initials: updates.name ? getInitials(nextName) : prev.user.initials,
        },
      };
    });

    const offlineOp: SyncOperationInput = {
      kind: 'updateUser',
      payload: updates,
    };

    if (!isOnline) {
      queueOfflineOp(offlineOp);
      showToast('Profile saved offline', 'info');
      return;
    }

    showToast('Profile updated');

    void financeApi
      .updateUser(updates)
      .then(() => {
        setApiConnected(true);
        setApiError(null);
      })
      .catch((err) => handleApiErrorOrQueue(err, offlineOp));
  };

  const unreadNotificationsCount = useMemo(
    () => db.notifications.filter((n) => !n.read).length,
    [db.notifications]
  );

  const markNotificationRead = (id: string) => {
    updateDbAndCache((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    if (!isOnline) {
      queueOfflineOp({ kind: 'markNotificationRead', targetId: id });
      return;
    }
    void financeApi.markNotificationRead(id).catch(() => {
      queueOfflineOp({ kind: 'markNotificationRead', targetId: id });
    });
  };

  const markAllNotificationsRead = () => {
    updateDbAndCache((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    if (!isOnline) {
      queueOfflineOp({ kind: 'markAllNotificationsRead' });
      return;
    }
    void financeApi.markAllNotificationsRead().catch(() => {
      queueOfflineOp({ kind: 'markAllNotificationsRead' });
    });
  };

  const clearAllData = () => {
    if (!isOnline) {
      showToast('Connect to internet to clear cloud database', 'error');
      return;
    }
    void financeApi
      .clearDb()
      .then((cleanDb) => {
        setApiConnected(true);
        setApiError(null);
        setDb(cleanDb);
        saveOfflineDb(userIdRef.current, cleanDb);
        showToast('Cleared all accounts & transactions', 'info');
      })
      .catch((err) => handleApiErrorOrQueue(err));
  };

  const resetToMockDb = () => {
    if (!isOnline) {
      showToast('Connect to internet to load sample data', 'error');
      return;
    }
    void financeApi
      .resetDb()
      .then((serverDb) => {
        setApiConnected(true);
        setApiError(null);
        setDb(serverDb);
        saveOfflineDb(userIdRef.current, serverDb);
        showToast('Loaded sample demo data into TursoDB', 'info');
      })
      .catch((err) => handleApiErrorOrQueue(err));
  };

  const exportDbJson = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'db.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported db.json');
  };

  const openQuickAdd = (
    type: TransactionType = 'expense',
    accountId?: string,
    categoryId?: string
  ) => {
    setQuickAdd({ open: true, type, accountId, categoryId, editingTransaction: null });
  };

  const openEditTransaction = (txn: Transaction) => {
    setQuickAdd({
      open: true,
      type: txn.type,
      accountId: txn.accountId,
      categoryId: txn.categoryId,
      editingTransaction: txn,
    });
  };

  const closeQuickAdd = () => {
    setQuickAdd((prev) => ({ ...prev, open: false, editingTransaction: null }));
  };

  const openAddAccount = () => {
    setEditingAccount(null);
    setAccountModalOpen(true);
  };

  const openEditAccount = (acc: AccountSource) => {
    setEditingAccount(acc);
    setAccountModalOpen(true);
  };

  const closeAccountModal = () => {
    setAccountModalOpen(false);
    setEditingAccount(null);
  };

  return (
    <FinanceContext.Provider
      value={{
        db,
        apiConnected,
        isOnline,
        pendingSyncCount,
        isLoading,
        isAuthChecking,
        apiError,
        refreshDb,
        isAuthenticated,
        login,
        register,
        logout,
        ...totals,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        addAccount,
        updateAccount,
        deleteAccount,
        upsertBudget,
        deleteBudget,
        addSplit,
        settleSplit,
        deleteSplit,
        addCategory,
        updateUser,
        unreadNotificationsCount,
        markNotificationRead,
        markAllNotificationsRead,
        clearAllData,
        resetToMockDb,
        exportDbJson,
        quickAdd,
        openQuickAdd,
        openEditTransaction,
        closeQuickAdd,
        accountModalOpen,
        editingAccount,
        openAddAccount,
        openEditAccount,
        closeAccountModal,
        notificationsOpen,
        setNotificationsOpen,
        toast,
        showToast,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}
