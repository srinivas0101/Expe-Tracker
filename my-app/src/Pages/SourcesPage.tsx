import { useMemo, useState } from 'react';
import { ArrowLeftRight, Edit3, Plus } from 'lucide-react';
import AppLayout from '../Components/AppLayout';
import { useFinance } from '../context/useFinance';
import type { AccountType } from '../types/finance';
import { AccountTypeIcon } from '../utils/categoryIcons';
import {
  formatINR,
  getAccountThemeGradient,
  getAccountTypeLabel,
} from '../utils/formatters';

type FilterTab = 'all' | AccountType;

export default function SourcesPage() {
  const {
    db,
    totalBalance,
    bankTotal,
    cashTotal,
    walletTotal,
    cardBalanceTotal,
    openAddAccount,
    openEditAccount,
    openQuickAdd,
  } = useFinance();

  const [filter, setFilter] = useState<FilterTab>('all');

  const filteredAccounts = useMemo(() => {
    if (filter === 'all') return db.accounts;
    return db.accounts.filter((a) => a.type === filter);
  }, [db.accounts, filter]);

  const txnCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of db.transactions) {
      map[t.accountId] = (map[t.accountId] ?? 0) + 1;
      if (t.toAccountId) {
        map[t.toAccountId] = (map[t.toAccountId] ?? 0) + 1;
      }
    }
    return map;
  }, [db.transactions]);

  const positiveLiquid = Math.max(bankTotal + cashTotal + walletTotal, 1);

  return (
    <AppLayout
      title="Sources & Cash"
      subtitle="Track money across bank accounts, cash in hand, UPI wallets & credit cards"
    >
      {/* DISTRIBUTION SUMMARY CARD */}
      <section className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-xs mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Combined Net Balance
            </p>
            <h2 className="text-3xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {formatINR(totalBalance)}
            </h2>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => openQuickAdd('transfer')}
              className="px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeftRight size={15} /> Transfer Funds
            </button>
            <button
              type="button"
              onClick={openAddAccount}
              className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-indigo-600/20 transition-colors"
            >
              <Plus size={15} strokeWidth={2.5} /> New Source
            </button>
          </div>
        </div>

        {/* Visual Distribution Bar */}
        <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex mb-4">
          <div
            className="bg-blue-600 h-full"
            style={{ width: `${Math.max((bankTotal / positiveLiquid) * 100, 0)}%` }}
            title="Bank Accounts"
          />
          <div
            className="bg-emerald-500 h-full"
            style={{ width: `${Math.max((cashTotal / positiveLiquid) * 100, 0)}%` }}
            title="Cash"
          />
          <div
            className="bg-violet-500 h-full"
            style={{ width: `${Math.max((walletTotal / positiveLiquid) * 100, 0)}%` }}
            title="UPI / Wallets"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatPill label="Bank Balance" value={formatINR(bankTotal)} dot="bg-blue-600" />
          <StatPill label="Cash in Hand" value={formatINR(cashTotal)} dot="bg-emerald-500" />
          <StatPill label="UPI / Wallets" value={formatINR(walletTotal)} dot="bg-violet-500" />
          <StatPill
            label="Credit Card Dues"
            value={formatINR(Math.abs(cardBalanceTotal))}
            dot="bg-slate-700"
          />
        </div>
      </section>

      {/* FILTER TABS */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-5 hide-scrollbar">
        {(
          [
            { key: 'all', label: `All (${db.accounts.length})` },
            { key: 'bank', label: 'Banks' },
            { key: 'cash', label: 'Cash' },
            { key: 'wallet', label: 'UPI / Wallets' },
            { key: 'card', label: 'Credit Cards' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold transition-all ${
              filter === tab.key
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SOURCES GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filteredAccounts.map((acc) => {
          const usedPct =
            acc.type === 'card' && acc.creditLimit
              ? Math.min((Math.abs(acc.balance) / acc.creditLimit) * 100, 100)
              : 0;

          return (
            <div
              key={acc.id}
              className="bg-white rounded-3xl border border-slate-100 shadow-xs overflow-hidden flex flex-col"
            >
              <div
                className={`p-5 text-white bg-gradient-to-br ${getAccountThemeGradient(
                  acc.theme
                )} relative overflow-hidden`}
              >
                <div className="flex items-start justify-between relative z-10">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-white/20 rounded-xl backdrop-blur-md">
                      <AccountTypeIcon type={acc.type} size={18} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white/80">
                        {getAccountTypeLabel(acc.type)}
                      </p>
                      <h3 className="text-base font-extrabold leading-tight">{acc.name}</h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditAccount(acc)}
                    className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors"
                    aria-label={`Edit ${acc.name}`}
                  >
                    <Edit3 size={15} />
                  </button>
                </div>

                <div className="mt-5 relative z-10">
                  <p className="text-[11px] uppercase tracking-wider text-white/75 font-semibold">
                    {acc.type === 'card' ? 'Outstanding Balance' : 'Available Balance'}
                  </p>
                  <p className="text-2xl font-extrabold tabular-nums mt-0.5">
                    {formatINR(acc.balance)}
                  </p>
                </div>

                {acc.type === 'card' && acc.creditLimit && (
                  <div className="mt-3 relative z-10">
                    <div className="flex justify-between text-[11px] text-white/80 mb-1">
                      <span>Limit used</span>
                      <span className="tabular-nums">
                        {formatINR(Math.abs(acc.balance))} / {formatINR(acc.creditLimit)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
                      <div className="h-full bg-white rounded-full" style={{ width: `${usedPct}%` }} />
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 flex items-center justify-between gap-2 bg-white">
                <div className="text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">{acc.institution}</span> •{' '}
                  {acc.last4}
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {txnCounts[acc.id] ?? 0} linked transactions
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openQuickAdd('expense', acc.id)}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold transition-colors"
                  >
                    - Spend
                  </button>
                  <button
                    type="button"
                    onClick={() => openQuickAdd('income', acc.id)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-100 text-xs font-bold transition-colors"
                  >
                    + Add
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </AppLayout>
  );
}

function StatPill({ label, value, dot }: { label: string; value: string; dot: string }) {
  return (
    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
        <span className={`w-2 h-2 rounded-full ${dot}`} />
        {label}
      </div>
      <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-1 tabular-nums">
        {value}
      </p>
    </div>
  );
}
