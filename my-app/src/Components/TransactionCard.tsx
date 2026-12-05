import { ArrowLeftRight, Repeat } from 'lucide-react';
import { useFinance } from '../context/useFinance';
import type { Transaction } from '../types/finance';
import { CategoryIcon } from '../utils/categoryIcons';
import { formatDisplayDate, formatINR } from '../utils/formatters';

interface TransactionCardProps {
  transaction?: Transaction;
  title?: string;
  date?: string;
  amount?: number | string;
  type?: 'expense' | 'income' | 'transfer';
  hideDate?: boolean;
  onClick?: () => void;
}

export default function TransactionCard({
  transaction,
  title,
  date,
  amount,
  type,
  hideDate = false,
  onClick,
}: TransactionCardProps) {
  const { db } = useFinance();

  const resolvedType = transaction?.type ?? type ?? 'expense';
  const resolvedTitle = transaction?.title ?? title ?? 'Untitled';
  const resolvedAmount = Number(transaction?.amount ?? amount ?? 0) || 0;
  const resolvedPaid = transaction?.paidAmount;
  const isSplit =
    resolvedType === 'expense' &&
    typeof resolvedPaid === 'number' &&
    resolvedPaid > resolvedAmount;
  const resolvedDate = transaction ? formatDisplayDate(transaction.date) : date ?? 'No date';

  const category = transaction
    ? db.categories.find((c) => c.id === transaction.categoryId)
    : undefined;
  const fromAccount = transaction
    ? db.accounts.find((a) => a.id === transaction.accountId)
    : undefined;
  const toAccount =
    transaction?.toAccountId
      ? db.accounts.find((a) => a.id === transaction.toAccountId)
      : undefined;

  const isExpense = resolvedType === 'expense';
  const isIncome = resolvedType === 'income';
  const isTransfer = resolvedType === 'transfer';

  const sourceLabel = isTransfer
    ? `${fromAccount?.name ?? 'Source'} → ${toAccount?.name ?? 'Target'}`
    : fromAccount?.name ?? category?.name ?? '';

  const timeOrDate = hideDate
    ? transaction?.time || ''
    : `${resolvedDate}${transaction?.time ? ` • ${transaction.time}` : ''}`;

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl hover:bg-slate-50/90 active:scale-[0.99] transition-all group"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div
          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
          style={{
            backgroundColor: isTransfer
              ? '#eef2ff'
              : category?.color
                ? `${category.color}16`
                : isExpense
                  ? '#fff1f2'
                  : '#ecfdf5',
            color: isTransfer
              ? '#4f46e5'
              : category?.color ?? (isExpense ? '#f43f5e' : '#10b981'),
          }}
        >
          {isTransfer ? (
            <ArrowLeftRight size={19} strokeWidth={2.2} />
          ) : (
            <CategoryIcon name={category?.icon} size={19} />
          )}
        </div>

        <div className="min-w-0">
          <h4 className="text-slate-900 font-semibold text-sm sm:text-[15px] truncate leading-snug">
            {resolvedTitle}
          </h4>
          {transaction?.note && (
            <p className="text-[11px] text-slate-400 truncate mt-0.5">{transaction.note}</p>
          )}
          <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-500 flex-wrap">
            {sourceLabel && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 font-semibold text-[11px] truncate max-w-[165px]">
                {sourceLabel}
              </span>
            )}
            {isSplit && resolvedPaid && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 font-bold text-[10px]">
                Paid {formatINR(resolvedPaid)}
                {transaction?.splitCount ? ` (1/${transaction.splitCount})` : ' (Split)'}
              </span>
            )}
            {transaction?.repeat && transaction.repeat !== 'none' && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-600 font-bold text-[10px] capitalize">
                <Repeat size={10} /> {transaction.repeat}
              </span>
            )}
            {timeOrDate && <span className="text-[11px] text-slate-400 font-medium">{timeOrDate}</span>}
          </div>
        </div>
      </div>

      <div className="text-right shrink-0">
        <p
          className={`font-extrabold text-sm sm:text-[15px] tabular-nums ${
            isIncome
              ? 'text-emerald-600'
              : isTransfer
                ? 'text-indigo-600'
                : 'text-slate-900'
          }`}
        >
          {isIncome ? '+' : isTransfer ? '⇄ ' : '-'}
          {formatINR(Math.abs(resolvedAmount))}
        </p>
        <p className="text-[11px] text-slate-400 font-medium mt-0.5">
          {isTransfer ? 'Transfer' : category?.name ?? (isIncome ? 'Income' : 'Expense')}
        </p>
      </div>
    </button>
  );
}
