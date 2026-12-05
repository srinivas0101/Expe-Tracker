import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  Eye,
  EyeOff,
  LineChart,
  Plus,
  Send,
  Wallet,
} from 'lucide-react';
import AppLayout from '../Components/AppLayout';
import TransactionCard from '../Components/TransactionCard';
import { useFinance } from '../context/useFinance';
import { AccountTypeIcon } from '../utils/categoryIcons';
import {
  formatCompactINR,
  formatDisplayDate,
  formatINR,
  getAccountThemeGradient,
  getAccountTypeLabel,
} from '../utils/formatters';

export default function Dashboard() {
  const navigate = useNavigate();
  const {
    db,
    totalBalance,
    bankTotal,
    cashTotal,
    walletTotal,
    unreadNotificationsCount,
    setNotificationsOpen,
    openQuickAdd,
    openEditTransaction,
    openAddAccount,
    openEditAccount,
  } = useFinance();

  const [hideBalances, setHideBalances] = useState(false);
  const [trackerTab, setTrackerTab] = useState<'investments' | 'friends'>('investments');

  const currentMonthKey = '2026-12';

  const monthlyStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    const categorySpent: Record<string, number> = {};

    for (const txn of db.transactions) {
      if (!txn.date.startsWith(currentMonthKey)) continue;
      if (txn.type === 'income') income += txn.amount;
      if (txn.type === 'expense') {
        expense += txn.amount;
        categorySpent[txn.categoryId] = (categorySpent[txn.categoryId] ?? 0) + txn.amount;
      }
    }

    return { income, expense, net: income - expense, categorySpent };
  }, [db.transactions]);

  const sortedTransactions = useMemo(
    () =>
      [...db.transactions]
        .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`))
        .slice(0, 6),
    [db.transactions]
  );

  const investmentNotes = useMemo(() => {
    const items = db.transactions
      .filter((t) => t.type === 'expense' && t.categoryId === 'cat_investment')
      .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
    const total = items.reduce((sum, t) => sum + t.amount, 0);
    return { items, total };
  }, [db.transactions]);

  const friendTransferNotes = useMemo(() => {
    const items = db.transactions
      .filter((t) => t.type === 'expense' && t.categoryId === 'cat_friend')
      .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
    const total = items.reduce((sum, t) => sum + t.amount, 0);
    return { items, total };
  }, [db.transactions]);

  const maskValue = (val: string) => (hideBalances ? '••••••' : val);

  const mobileHeroHeader = (
    <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white px-5 pt-7 pb-6 rounded-b-[2rem] shadow-lg">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="w-10 h-10 rounded-full bg-indigo-500/30 border border-white/20 flex items-center justify-center font-bold text-sm text-white"
          >
            {db.user.initials}
          </button>
          <div>
            <p className="text-xs text-slate-300 font-medium">Good morning,</p>
            <h1 className="text-base font-extrabold leading-tight">{db.user.name}</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setHideBalances((prev) => !prev)}
            className="w-9 h-9 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-slate-200"
            aria-label="Toggle balance visibility"
          >
            {hideBalances ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            className="w-9 h-9 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-slate-200 relative"
            aria-label="Notifications"
          >
            <Bell size={17} />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-rose-400" />
            )}
          </button>
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
          Total Available Balance
        </p>
        <h2 className="text-3xl font-extrabold tracking-tight mt-1 tabular-nums">
          {maskValue(formatINR(totalBalance))}
        </h2>

        <div className="flex items-center gap-2 mt-4 overflow-x-auto hide-scrollbar">
          <span className="shrink-0 px-3 py-1.5 rounded-full bg-white/10 border border-white/10 text-xs font-semibold text-slate-100 tabular-nums">
            Bank: {maskValue(formatCompactINR(bankTotal))}
          </span>
          <span className="shrink-0 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/25 text-xs font-semibold text-emerald-200 tabular-nums">
            Cash: {maskValue(formatCompactINR(cashTotal))}
          </span>
          <span className="shrink-0 px-3 py-1.5 rounded-full bg-violet-500/20 border border-violet-400/25 text-xs font-semibold text-violet-200 tabular-nums">
            UPI/Wallets: {maskValue(formatCompactINR(walletTotal))}
          </span>
        </div>
      </div>
    </div>
  );

  const activeTrackerList =
    trackerTab === 'investments' ? investmentNotes.items : friendTransferNotes.items;

  return (
    <AppLayout
      title="Dashboard"
      subtitle={`Welcome back, ${db.user.name.split(' ')[0]}! Here's your live balance overview.`}
      mobileHeader={mobileHeroHeader}
    >
      {/* QUICK ACTION ROW */}
      <div className="grid grid-cols-4 gap-2.5 sm:gap-4 mb-6">
        <QuickActionBtn
          icon={<ArrowUpRight size={19} />}
          label="Expense"
          color="bg-rose-50 text-rose-600 border-rose-100"
          onClick={() => openQuickAdd('expense')}
        />
        <QuickActionBtn
          icon={<ArrowDownLeft size={19} />}
          label="Income"
          color="bg-emerald-50 text-emerald-600 border-emerald-100"
          onClick={() => openQuickAdd('income')}
        />
        <QuickActionBtn
          icon={<ArrowLeftRight size={19} />}
          label="Transfer"
          color="bg-indigo-50 text-indigo-600 border-indigo-100"
          onClick={() => openQuickAdd('transfer')}
        />
        <QuickActionBtn
          icon={<Wallet size={19} />}
          label="Add Source"
          color="bg-amber-50 text-amber-600 border-amber-100"
          onClick={openAddAccount}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 lg:gap-8">
        {/* LEFT COLUMN */}
        <div className="xl:col-span-8 space-y-6 lg:space-y-8">
          {/* BALANCE SOURCES */}
          <section>
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Balance Sources
                </h3>
                <p className="text-xs text-slate-500">
                  Bank accounts, physical cash, UPI & cards
                </p>
              </div>
              <Link
                to="/sources"
                className="text-indigo-600 text-xs sm:text-sm font-bold hover:text-indigo-700"
              >
                Manage All
              </Link>
            </div>

            <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 hide-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-3 lg:overflow-visible">
              {db.accounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => openEditAccount(acc)}
                  className={`text-left snap-center shrink-0 w-60 lg:w-auto rounded-3xl p-5 text-white bg-gradient-to-br ${getAccountThemeGradient(
                    acc.theme
                  )} shadow-lg relative overflow-hidden transition-transform hover:-translate-y-0.5 active:scale-[0.98]`}
                >
                  <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/4 blur-xl" />
                  <div className="flex justify-between items-center mb-5 relative z-10">
                    <div className="p-2 bg-white/20 rounded-xl backdrop-blur-md">
                      <AccountTypeIcon type={acc.type} size={18} />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-black/20 text-white/90">
                      {getAccountTypeLabel(acc.type)}
                    </span>
                  </div>
                  <div className="relative z-10">
                    <p className="text-white/80 text-xs font-semibold truncate">{acc.name}</p>
                    <h4 className="text-xl sm:text-2xl font-extrabold mt-1 tabular-nums">
                      {maskValue(formatINR(acc.balance))}
                    </h4>
                    <p className="text-[11px] text-white/70 mt-1.5 font-medium">
                      {acc.institution} • {acc.last4}
                    </p>
                  </div>
                </button>
              ))}

              <button
                type="button"
                onClick={openAddAccount}
                className="snap-center shrink-0 w-44 lg:w-auto rounded-3xl p-5 border-2 border-dashed border-slate-200 bg-white/70 hover:bg-white hover:border-indigo-300 text-slate-500 hover:text-indigo-600 flex flex-col items-center justify-center gap-2 transition-all min-h-[154px]"
              >
                <div className="w-10 h-10 rounded-2xl bg-slate-100 flex items-center justify-center">
                  <Plus size={20} />
                </div>
                <span className="text-xs font-bold">Add Source / Cash</span>
              </button>
            </div>
          </section>

          {/* DECEMBER CASHFLOW SUMMARY */}
          <section className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-100 shadow-xs">
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  December 2026 Cashflow
                </h3>
                <p className="text-[11px] text-slate-400 font-medium">
                  Monthly inflow vs. personal spend
                </p>
              </div>
              <Link
                to="/stats"
                className="text-xs font-bold text-indigo-600 hover:text-indigo-700 px-2.5 py-1 rounded-full bg-indigo-50 shrink-0"
              >
                Analytics
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-emerald-50/75 border border-emerald-100/90 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                  <span className="w-5 h-5 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
                    <ArrowDownLeft size={12} />
                  </span>
                  <span>Income</span>
                </div>
                <p className="text-lg sm:text-xl font-extrabold text-emerald-700 mt-1.5 tabular-nums truncate">
                  {maskValue(formatINR(monthlyStats.income))}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-rose-50/75 border border-rose-100/90 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-600">
                  <span className="w-5 h-5 rounded-lg bg-rose-100 flex items-center justify-center shrink-0">
                    <ArrowUpRight size={12} />
                  </span>
                  <span>Expenses</span>
                </div>
                <p className="text-lg sm:text-xl font-extrabold text-rose-600 mt-1.5 tabular-nums truncate">
                  {maskValue(formatINR(monthlyStats.expense))}
                </p>
              </div>
            </div>

            {/* Cashflow Ratio Bar */}
            {(monthlyStats.income > 0 || monthlyStats.expense > 0) && (
              <div className="mt-3.5 w-full h-2 rounded-full bg-rose-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{
                    width: `${Math.round(
                      (monthlyStats.income /
                        Math.max(monthlyStats.income + monthlyStats.expense, 1)) *
                        100
                    )}%`,
                  }}
                />
              </div>
            )}

            {/* Net Saved Footer Row */}
            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-500">Net Cashflow</span>
              <div className="flex items-center gap-2">
                {monthlyStats.income > 0 && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                    {Math.max(Math.round((monthlyStats.net / monthlyStats.income) * 100), 0)}% saved
                  </span>
                )}
                <span
                  className={`text-sm sm:text-base font-extrabold tabular-nums ${
                    monthlyStats.net >= 0 ? 'text-indigo-700' : 'text-rose-600'
                  }`}
                >
                  {maskValue(formatINR(monthlyStats.net, true))}
                </span>
              </div>
            </div>
          </section>

          {/* RECENT ACTIVITY */}
          <section>
            <div className="flex justify-between items-end mb-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Recent Activity
                </h3>
                <p className="text-xs text-slate-500">Tap any entry to edit or delete</p>
              </div>
              <Link
                to="/history"
                className="text-indigo-600 text-xs sm:text-sm font-bold hover:text-indigo-700"
              >
                View All ({db.transactions.length})
              </Link>
            </div>
            <div className="bg-white rounded-3xl p-2 shadow-xs border border-slate-100 divide-y divide-slate-50">
              {sortedTransactions.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  No transactions yet. Tap + to add your first expense!
                </div>
              ) : (
                sortedTransactions.map((txn) => (
                  <TransactionCard
                    key={txn.id}
                    transaction={txn}
                    onClick={() => openEditTransaction(txn)}
                  />
                ))
              )}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="xl:col-span-4 space-y-6">
          {/* DESKTOP TOTAL NET WORTH */}
          <div className="hidden lg:block bg-slate-900 rounded-3xl p-6 text-white shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-36 h-36 bg-indigo-500/20 rounded-full -translate-y-1/2 translate-x-1/3 blur-2xl" />
            <div className="relative z-10">
              <div className="flex items-center justify-between">
                <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">
                  Total Net Balance
                </p>
                <button
                  type="button"
                  onClick={() => setHideBalances((prev) => !prev)}
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  {hideBalances ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              <h2 className="text-3xl font-extrabold mt-1.5 tabular-nums">
                {maskValue(formatINR(totalBalance))}
              </h2>
              <div className="mt-4 pt-4 border-t border-white/10 space-y-2 text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>Bank Accounts</span>
                  <span className="font-bold text-white tabular-nums">
                    {maskValue(formatINR(bankTotal))}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Cash in Hand & Safe</span>
                  <span className="font-bold text-emerald-400 tabular-nums">
                    {maskValue(formatINR(cashTotal))}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>UPI / Digital Wallets</span>
                  <span className="font-bold text-violet-300 tabular-nums">
                    {maskValue(formatINR(walletTotal))}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* INVESTMENTS & FRIEND TRANSFERS NOTE TRACKER */}
          <section className="bg-white rounded-3xl p-5 sm:p-6 shadow-xs border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-slate-900">Notes & Transfers</h3>
              <button
                type="button"
                onClick={() =>
                  openQuickAdd(
                    'expense',
                    undefined,
                    trackerTab === 'investments' ? 'cat_investment' : 'cat_friend'
                  )
                }
                className="text-indigo-600 text-xs font-bold hover:text-indigo-700 flex items-center gap-1"
              >
                <Plus size={14} />{' '}
                {trackerTab === 'investments' ? 'Add Investment' : 'Log Transfer'}
              </button>
            </div>

            {/* Segmented Switch: Investments vs Friend Transfers */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-2xl mb-4">
              <button
                type="button"
                onClick={() => setTrackerTab('investments')}
                className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  trackerTab === 'investments'
                    ? 'bg-white text-sky-700 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LineChart size={14} />
                <span>Investments</span>
              </button>
              <button
                type="button"
                onClick={() => setTrackerTab('friends')}
                className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  trackerTab === 'friends'
                    ? 'bg-white text-amber-700 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Send size={14} />
                <span>Friends</span>
              </button>
            </div>

            {/* Total Summary Pill */}
            <div
              className={`rounded-2xl p-3.5 mb-3.5 flex items-center justify-between border ${
                trackerTab === 'investments'
                  ? 'bg-sky-50/70 border-sky-100'
                  : 'bg-amber-50/70 border-amber-100'
              }`}
            >
              <span
                className={`text-xs font-bold ${
                  trackerTab === 'investments' ? 'text-sky-700' : 'text-amber-700'
                }`}
              >
                {trackerTab === 'investments' ? 'Total Invested' : 'Sent to Friends'}
              </span>
              <span
                className={`text-base font-extrabold tabular-nums ${
                  trackerTab === 'investments' ? 'text-sky-800' : 'text-amber-800'
                }`}
              >
                {maskValue(
                  formatINR(
                    trackerTab === 'investments'
                      ? investmentNotes.total
                      : friendTransferNotes.total
                  )
                )}
              </span>
            </div>

            {/* Items List */}
            {activeTrackerList.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-400">
                {trackerTab === 'investments'
                  ? 'No investments recorded yet.'
                  : 'No friend transfers noted yet.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {activeTrackerList.slice(0, 4).map((item) => {
                  const sourceAcc = db.accounts.find((a) => a.id === item.accountId);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openEditTransaction(item)}
                      className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            trackerTab === 'investments'
                              ? 'bg-sky-100 text-sky-600'
                              : 'bg-amber-100 text-amber-600'
                          }`}
                        >
                          {trackerTab === 'investments' ? (
                            <LineChart size={16} />
                          ) : (
                            <Send size={16} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {sourceAcc?.name ?? 'Source'} • {formatDisplayDate(item.date)}
                          </p>
                          {item.note && (
                            <p className="text-[11px] text-slate-400 truncate">{item.note}</p>
                          )}
                        </div>
                      </div>
                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 tabular-nums shrink-0">
                        {maskValue(formatINR(item.amount))}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* MONTHLY BUDGETS */}
          <section className="bg-white rounded-3xl p-5 sm:p-6 shadow-xs border border-slate-100">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-extrabold text-slate-900">Monthly Budgets</h3>
              <Link to="/stats" className="text-xs font-bold text-indigo-600 hover:text-indigo-700">
                Edit
              </Link>
            </div>
            <div className="space-y-4">
              {db.budgets.slice(0, 4).map((b) => {
                const cat = db.categories.find((c) => c.id === b.categoryId);
                const spent = monthlyStats.categorySpent[b.categoryId] ?? 0;
                const pct = Math.min((spent / b.limit) * 100, 100);
                const barColor =
                  pct >= 95 ? 'bg-rose-500' : pct >= 75 ? 'bg-amber-500' : 'bg-emerald-500';
                return (
                  <div key={b.id}>
                    <div className="flex justify-between text-xs font-bold mb-1.5">
                      <span className="text-slate-700">{cat?.name ?? 'Category'}</span>
                      <span className="text-slate-900 tabular-nums">
                        {formatINR(spent)}{' '}
                        <span className="text-slate-400 font-medium">/ {formatINR(b.limit)}</span>
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-2 rounded-full transition-all ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}

function QuickActionBtn({
  icon,
  label,
  color,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  color: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-white border border-slate-100 shadow-xs hover:shadow-md active:scale-95 transition-all"
    >
      <span className={`w-10 h-10 rounded-xl border flex items-center justify-center ${color}`}>
        {icon}
      </span>
      <span className="text-[11px] sm:text-xs font-bold text-slate-700">{label}</span>
    </button>
  );
}
