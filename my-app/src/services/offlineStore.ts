import { ApiError, financeApi } from './api';
import type {
  AccountSource,
  Category,
  MockDatabase,
  SplitItem,
  Transaction,
  UserProfile,
} from '../types/finance';

const OFFLINE_CACHE_KEY = 'fintrack_offline_cache_v1';
const SYNC_QUEUE_KEY = 'fintrack_sync_queue_v1';

export type SyncOperationInput =
  | { kind: 'createAccount'; tempId: string; payload: Omit<AccountSource, 'id'> }
  | { kind: 'updateAccount'; targetId: string; payload: Partial<AccountSource> }
  | { kind: 'deleteAccount'; targetId: string }
  | { kind: 'createTransaction'; tempId: string; payload: Omit<Transaction, 'id'> }
  | { kind: 'updateTransaction'; targetId: string; payload: Omit<Transaction, 'id'> }
  | { kind: 'deleteTransaction'; targetId: string }
  | { kind: 'upsertBudget'; categoryId: string; limit: number }
  | { kind: 'deleteBudget'; targetId: string }
  | { kind: 'createCategory'; tempId: string; payload: Omit<Category, 'id'> }
  | { kind: 'createSplit'; tempId: string; payload: Omit<SplitItem, 'id' | 'settled'> }
  | { kind: 'settleSplit'; targetId: string; accountId?: string }
  | { kind: 'deleteSplit'; targetId: string }
  | { kind: 'updateUser'; payload: Partial<UserProfile> }
  | { kind: 'markNotificationRead'; targetId: string }
  | { kind: 'markAllNotificationsRead' };

export type SyncOperation = SyncOperationInput & { id: string; userId: string };

export function parseJwtInfo(token: string | null): { userId: string; expired: boolean } | null {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    const payload = JSON.parse(json) as { sub?: string; exp?: number };
    if (!payload.sub) return null;
    const expired = typeof payload.exp === 'number' && payload.exp * 1000 < Date.now();
    return { userId: payload.sub, expired };
  } catch {
    return null;
  }
}

export function loadOfflineDb(userId: string): MockDatabase | null {
  try {
    const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { userId?: string; db?: MockDatabase };
    if (parsed.userId !== userId || !parsed.db) return null;
    return parsed.db;
  } catch {
    return null;
  }
}

export function saveOfflineDb(userId: string, db: MockDatabase): void {
  try {
    localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify({ userId, db }));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSyncQueue(userId: string): SyncOperation[] {
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SyncOperation[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((op) => op.userId === userId);
  } catch {
    return [];
  }
}

export function saveSyncQueue(queue: SyncOperation[]): void {
  try {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota errors
  }
}

export function enqueueSyncOp(op: SyncOperation): SyncOperation[] {
  const existing = loadSyncQueue(op.userId);
  const next = [...existing, op];
  saveSyncQueue(next);
  return next;
}

export function clearOfflineStorage(): void {
  localStorage.removeItem(OFFLINE_CACHE_KEY);
  localStorage.removeItem(SYNC_QUEUE_KEY);
}

/**
 * Replays queued offline mutations sequentially against the backend.
 * Throws 401 ApiError if token is unauthorized; leaves remaining queue intact on network failure.
 */
export async function flushSyncQueue(userId: string): Promise<{ syncedCount: number }> {
  const queue = loadSyncQueue(userId);
  if (queue.length === 0) return { syncedCount: 0 };

  const idMap = new Map<string, string>();
  const resolveId = (id?: string) => (id ? idMap.get(id) ?? id : id);
  let syncedCount = 0;

  for (let i = 0; i < queue.length; i += 1) {
    const op = queue[i];
    try {
      switch (op.kind) {
        case 'createAccount': {
          const saved = await financeApi.createAccount(op.payload);
          idMap.set(op.tempId, saved.id);
          break;
        }
        case 'updateAccount': {
          await financeApi.updateAccount(resolveId(op.targetId)!, op.payload);
          break;
        }
        case 'deleteAccount': {
          await financeApi.deleteAccount(resolveId(op.targetId)!);
          break;
        }
        case 'createTransaction': {
          const saved = await financeApi.createTransaction({
            ...op.payload,
            accountId: resolveId(op.payload.accountId)!,
            toAccountId: resolveId(op.payload.toAccountId),
            categoryId: resolveId(op.payload.categoryId)!,
          });
          idMap.set(op.tempId, saved.transaction.id);
          break;
        }
        case 'updateTransaction': {
          await financeApi.updateTransaction(resolveId(op.targetId)!, {
            ...op.payload,
            accountId: resolveId(op.payload.accountId)!,
            toAccountId: resolveId(op.payload.toAccountId),
            categoryId: resolveId(op.payload.categoryId)!,
          });
          break;
        }
        case 'deleteTransaction': {
          await financeApi.deleteTransaction(resolveId(op.targetId)!);
          break;
        }
        case 'upsertBudget': {
          await financeApi.upsertBudget(resolveId(op.categoryId)!, op.limit);
          break;
        }
        case 'deleteBudget': {
          await financeApi.deleteBudget(resolveId(op.targetId)!);
          break;
        }
        case 'createCategory': {
          const saved = await financeApi.createCategory(op.payload);
          idMap.set(op.tempId, saved.id);
          break;
        }
        case 'createSplit': {
          const saved = await financeApi.createSplit(op.payload);
          idMap.set(op.tempId, saved.id);
          break;
        }
        case 'settleSplit': {
          await financeApi.settleSplit(resolveId(op.targetId)!, resolveId(op.accountId));
          break;
        }
        case 'deleteSplit': {
          await financeApi.deleteSplit(resolveId(op.targetId)!);
          break;
        }
        case 'updateUser': {
          await financeApi.updateUser({
            ...op.payload,
            defaultAccountId:
              op.payload.defaultAccountId !== undefined
                ? resolveId(op.payload.defaultAccountId)
                : undefined,
          });
          break;
        }
        case 'markNotificationRead': {
          await financeApi.markNotificationRead(op.targetId);
          break;
        }
        case 'markAllNotificationsRead': {
          await financeApi.markAllNotificationsRead();
          break;
        }
      }
      syncedCount += 1;
      saveSyncQueue(queue.slice(i + 1));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        throw err;
      }
      // Network or transient error: keep remaining ops queued and stop replay
      saveSyncQueue(queue.slice(i));
      throw err;
    }
  }

  saveSyncQueue([]);
  return { syncedCount };
}
