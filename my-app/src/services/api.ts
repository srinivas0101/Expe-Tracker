import type {
  AccountSource,
  Budget,
  Category,
  MockDatabase,
  SplitItem,
  Transaction,
  UserProfile,
} from '../types/finance';

const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/+$/, '');
export const JWT_STORAGE_KEY = 'fintrack_jwt_token_v1';

export function getStoredToken(): string | null {
  return localStorage.getItem(JWT_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(JWT_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(JWT_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new ApiError(errBody.error || `Request failed (${res.status})`, res.status);
  }
  return res.json() as Promise<T>;
}

export const financeApi = {
  register: (name: string, email: string, password: string) =>
    request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),

  login: (email: string, password: string) =>
    request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getMe: () => request<{ user: UserProfile }>('/api/auth/me'),

  fetchDb: () => request<MockDatabase>('/api/db'),
  clearDb: () => request<MockDatabase>('/api/clear', { method: 'POST' }),
  resetDb: () => request<MockDatabase>('/api/reset', { method: 'POST' }),

  updateUser: (updates: Partial<UserProfile>) =>
    request<UserProfile>('/api/user', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  createAccount: (account: Omit<AccountSource, 'id'>) =>
    request<AccountSource>('/api/accounts', {
      method: 'POST',
      body: JSON.stringify(account),
    }),

  updateAccount: (id: string, updates: Partial<AccountSource>) =>
    request<AccountSource>(`/api/accounts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  deleteAccount: (id: string) =>
    request<{ deletedId: string }>(`/api/accounts/${id}`, {
      method: 'DELETE',
    }),

  createTransaction: (txn: Omit<Transaction, 'id'>) =>
    request<{ transaction: Transaction; accounts: AccountSource[] }>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(txn),
    }),

  updateTransaction: (id: string, updates: Omit<Transaction, 'id'>) =>
    request<{ transaction: Transaction; accounts: AccountSource[] }>(`/api/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    }),

  deleteTransaction: (id: string) =>
    request<{ deletedId: string; accounts: AccountSource[] }>(`/api/transactions/${id}`, {
      method: 'DELETE',
    }),

  createCategory: (cat: Omit<Category, 'id'>) =>
    request<Category>('/api/categories', {
      method: 'POST',
      body: JSON.stringify(cat),
    }),

  upsertBudget: (categoryId: string, limit: number) =>
    request<Budget>('/api/budgets', {
      method: 'PUT',
      body: JSON.stringify({ categoryId, limit }),
    }),

  deleteBudget: (id: string) =>
    request<{ deletedId: string }>(`/api/budgets/${id}`, {
      method: 'DELETE',
    }),

  createSplit: (split: Omit<SplitItem, 'id' | 'settled'>) =>
    request<SplitItem>('/api/splits', {
      method: 'POST',
      body: JSON.stringify(split),
    }),

  settleSplit: (id: string, accountId?: string) =>
    request<{ split: SplitItem; accounts: AccountSource[]; transactions: Transaction[] }>(
      `/api/splits/${id}/settle`,
      {
        method: 'POST',
        body: JSON.stringify({ accountId }),
      }
    ),

  deleteSplit: (id: string) =>
    request<{ deletedId: string }>(`/api/splits/${id}`, {
      method: 'DELETE',
    }),

  markNotificationRead: (id: string) =>
    request<{ ok: boolean }>(`/api/notifications/${id}/read`, {
      method: 'PATCH',
    }),

  markAllNotificationsRead: () =>
    request<{ ok: boolean }>('/api/notifications/read-all', {
      method: 'POST',
    }),
};
