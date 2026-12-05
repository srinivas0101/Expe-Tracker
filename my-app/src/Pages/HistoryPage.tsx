import { useMemo, useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Plus,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import AppLayout from '../Components/AppLayout';
import TransactionCard from '../Components/TransactionCard';
import { useFinance } from '../context/useFinance';
import type { Transaction, TransactionType } from '../types/finance';
import { AccountTypeIcon, CategoryIcon } from '../utils/categoryIcons';
import {
  formatCompactINR,
  formatDayHeading,
  formatINR,
  getMonthKey,
} from '../utils/formatters';

type ViewTab = 'daily' | 'calendar' | 'monthly' | 'total';

const CURRENT_MONTH = '2026-12';
const TODAY_STR = '2026-12-05';
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, m - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatNavMonth(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export default function HistoryPage() {
  const {
    db,
    openEditTransaction,
    openQuickAdd,
    unreadNotificationsCount,
    setNotificationsOpen,
  } = useFinance();

  const [activeTab, setActiveTab] = useState<ViewTab>('daily');
  const [monthKey, setMonthKey] = useState<string>(CURRENT_MONTH);
  const [yearNum, setYearNum] = useState<number>(2026);
  const [selectedCalDate, setSelectedCalDate] = useState<string>(TODAY_STR);

  const [filterOpen, setFilterOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');

  const isYearMode = activeTab === 'monthly' || activeTab === 'total';

  const stepPeriod = (delta: number) => {
    if (isYearMode) {
      setYearNum((y) => y + delta);
      return;
    }
    const next = shiftMonth(monthKey, delta);
    setMonthKey(next);
    setYearNum(Number(next.slice(0, 4)));
    setSelectedCalDate(`${next}-01`);
  };

  const resetToCurrent = () => {
    setMonthKey(CURRENT_MONTH);
    setYearNum(2026);
    setSelectedCalDate(TODAY_STR);
  };

  const baseFiltered = useMemo(() => {
    return db.transactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (
        accountFilter !== 'all' &&
        t.accountId !== accountFilter &&
        t.toAccountId !== accountFilter
      ) {
        return false;
      }
      return true;
    });
  }, [db.transactions, typeFilter, accountFilter]);

  const monthTransactions = useMemo(
    () =>
      baseFiltered
        .filter((t) => getMonthKey(t.date) === monthKey)
        .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)),
    [baseFiltered, monthKey]
  );

  const yearTransactions = useMemo(
    () => baseFiltered.filter((t) => t.date.startsWith(`${yearNum}-`)),
    [baseFiltered, yearNum]
  );

  const summaryTotals = useMemo(() => {
    const list = isYearMode ? yearTransactions : monthTransactions;
    let income = 0;
    let expense = 0;
    for (const t of list) {
      if (t.type === 'income') income += t.amount;
      if (t.type === 'expense') expense += t.amount;
    }
    const savingsRate = income > 0 ? Math.max(Math.round(((income - expense) / income) * 100), 0) : 0;
    return { income, expense, total: income - expense, savingsRate };
  }, [isYearMode, yearTransactions, monthTransactions]);

  const dayGroups = useMemo(() => {
    const map = new Map<
      string,
      { date: string; income: number; expense: number; items: Transaction[] }
    >();
    for (const t of monthTransactions) {
      let grp = map.get(t.date);
      if (!grp) {
        grp = { date: t.date, income: 0, expense: 0, items: [] };
        map.set(t.date, grp);
      }
      if (t.type === 'income') grp.income += t.amount;
      if (t.type === 'expense') grp.expense += t.amount;
      grp.items.push(t);
    }
    return Array.from(map.values());
  }, [monthTransactions]);

  const calendarCells = useMemo(() => {
    const [y, m] = monthKey.split('-').map(Number);
    const firstDayIndex = new Date(y, m - 1, 1).getDay();
    const daysInMonth = new Date(y, m, 0).getDate();

    const dayTotals = new Map<string, { income: number; expense: number }>();
    for (const t of monthTransactions) {
      const entry = dayTotals.get(t.date) ?? { income: 0, expense: 0 };
      if (t.type === 'income') entry.income += t.amount;
      if (t.type === 'expense') entry.expense += t.amount;
      dayTotals.set(t.date, entry);
    }

    const cells: Array<{ day: number | null; dateStr: string; income: number; expense: number }> = [];
    for (let i = 0; i < firstDayIndex; i += 1) {
      cells.push({ day: null, dateStr: `pad-${i}`, income: 0, expense: 0 });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateStr = `${monthKey}-${String(d).padStart(2, '0')}`;
      const totals = dayTotals.get(dateStr) ?? { income: 0, expense: 0 };
      cells.push({ day: d, dateStr, ...totals });
    }
    return cells;
  }, [monthKey, monthTransactions]);

  const selectedDayTransactions = useMemo(
    () => monthTransactions.filter((t) => t.date === selectedCalDate),
    [monthTransactions, selectedCalDate]
  );

  const monthlyBreakdown = useMemo(() => {
    return SHORT_MONTHS.map((label, idx) => {
      const mKey = `${yearNum}-${String(idx + 1).padStart(2, '0')}`;
      let income = 0;
      let expense = 0;
      let count = 0;
      for (const t of yearTransactions) {
        if (getMonthKey(t.date) === mKey) {
          if (t.type === 'income') income += t.amount;
          if (t.type === 'expense') expense += t.amount;
          count += 1;
        }
      }
      return { monthKey: mKey, label, income, expense, net: income - expense, count };
    }).reverse();
  }, [yearNum, yearTransactions]);

  const topCategoriesForYear = useMemo(() => {
    const map: Record<string, number> = {};
    let totalExp = 0;
    for (const t of yearTransactions) {
      if (t.type === 'expense') {
        map[t.categoryId] = (map[t.categoryId] ?? 0) + t.amount;
        totalExp += t.amount;
      }
    }
    return Object.entries(map)
      .map(([catId, amount]) => {
        const cat = db.categories.find((c) => c.id === catId);
        return {
          id: catId,
          name: cat?.name ?? 'Other',
          icon: cat?.icon ?? 'circle-dot',
          color: cat?.color ?? '#64748b',
          amount,
          pct: totalExp > 0 ? Math.round((amount / totalExp) * 100) : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  }, [yearTransactions, db.categories]);

  const sourceTotals = useMemo(() => {
    return db.accounts.map((acc) => {
      let inflow = 0;
      let outflow = 0;
      for (const t of yearTransactions) {
        if (t.type === 'income' && t.accountId === acc.id) inflow += t.amount;
        if (t.type === 'expense' && t.accountId === acc.id) outflow += t.amount;
      }
      return { acc, inflow, outflow };
    });
  }, [db.accounts, yearTransactions]);

  const activeFilterCount = (typeFilter !== 'all' ? 1 : 0) + (accountFilter !== 'all' ? 1 : 0);
  const isCurrentPeriod = isYearMode ? yearNum === 2026 : monthKey === CURRENT_MONTH;

  const topControlBar = (
    <div className="bg-white border-b border-slate-100 sticky top-0 z-30">
      {/* Compact Month / Year Stepper + Filter */}
      <div className="flex items-center justify-between px-3 sm:px-5 pt-2.5 pb-1.5">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => stepPeriod(-1)}
            className="p-2 rounded-full text-slate-700 hover:bg-slate-100 active:scale-95 transition-all"
            aria-label={isYearMode ? 'Previous year' : 'Previous month'}
          >
            <ChevronLeft size={19} />
          </button>

          <button
            type="button"
            onClick={resetToCurrent}
            className="px-1.5 py-1 rounded-lg hover:bg-slate-50 flex items-center gap-1.5 transition-colors"
          >
            <span className="text-[15px] sm:text-base font-extrabold text-slate-900">
              {isYearMode ? yearNum : formatNavMonth(monthKey)}
            </span>
            {!isCurrentPeriod && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600">
                Today
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => stepPeriod(1)}
            className="p-2 rounded-full text-slate-700 hover:bg-slate-100 active:scale-95 transition-all"
            aria-label={isYearMode ? 'Next year' : 'Next month'}
          >
            <ChevronRight size={19} />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            className="lg:hidden relative p-2 rounded-full text-slate-600 hover:bg-slate-100"
            aria-label="Notifications"
          >
            <Bell size={17} />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setFilterOpen((prev) => !prev)}
            className={`relative p-2 rounded-full transition-colors flex items-center gap-1 text-xs font-bold ${
              filterOpen || activeFilterCount > 0
                ? 'text-indigo-600 bg-indigo-50'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
            aria-label="Filter transactions"
          >
            <SlidersHorizontal size={17} />
            {activeFilterCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-indigo-600 text-white text-[10px] flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Filter Strip */}
      {filterOpen && (
        <div className="px-4 sm:px-5 pb-2.5 pt-1.5 space-y-2 border-t border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'expense', label: 'Expenses' },
                { key: 'income', label: 'Income' },
                { key: 'transfer', label: 'Transfers' },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTypeFilter(t.key)}
                className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold ${
                  typeFilter === t.key
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
            <button
              type="button"
              onClick={() => setAccountFilter('all')}
              className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold ${
                accountFilter === 'all'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              All Sources
            </button>
            {db.accounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => setAccountFilter(acc.id)}
                className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold ${
                  accountFilter === acc.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {acc.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compact Underlined Tabs */}
      <div className="grid grid-cols-4 border-b border-slate-100">
        {(
          [
            { key: 'daily', label: 'Daily' },
            { key: 'calendar', label: 'Calendar' },
            { key: 'monthly', label: 'Monthly' },
            { key: 'total', label: 'Total' },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`py-2 text-xs sm:text-sm font-bold relative transition-colors ${
                active ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-700'
              }`}
            >
              {tab.label}
              {active && (
                <span className="absolute bottom-0 left-4 right-4 h-[2.5px] rounded-t-full bg-indigo-600" />
              )}
            </button>
          );
        })}
      </div>

      {/* Compact 1-Row Income | Expenses | Total Bar */}
      <div className="grid grid-cols-3 divide-x divide-slate-100 py-2 px-2 text-center bg-white">
        <div>
          <p className="text-[10px] font-semibold text-slate-400">Income</p>
          <p className="text-xs sm:text-sm font-extrabold text-emerald-600 tabular-nums">
            {formatINR(summaryTotals.income)}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-semibold text-slate-400">Expenses</p>
          <p className="text-xs sm:text-sm font-extrabold text-rose-500 tabular-nums">
            {formatINR(summaryTotals.expense)}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-semibold text-slate-400">Total</p>
          <p className="text-xs sm:text-sm font-extrabold text-slate-900 tabular-nums">
            {formatINR(summaryTotals.total, summaryTotals.total < 0)}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <AppLayout
      title="Transactions"
      subtitle="Switch months or years cleanly with arrows"
      mobileHeader={topControlBar}
    >
      <div className="hidden lg:block mb-5 rounded-3xl overflow-hidden border border-slate-100 shadow-xs">
        {topControlBar}
      </div>

      {/* TAB 1: DAILY */}
      {activeTab === 'daily' && (
        <div className="space-y-3">
          {dayGroups.length === 0 ? (
            <EmptyPeriodState
              label={`No records for ${formatNavMonth(monthKey)}`}
              onAdd={() => openQuickAdd('expense')}
            />
          ) : (
            dayGroups.map((day) => (
              <div
                key={day.date}
                className="bg-white rounded-3xl border border-slate-100 shadow-xs overflow-hidden"
              >
                <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50/70 border-b border-slate-100">
                  <span className="text-xs font-extrabold text-slate-700">
                    {formatDayHeading(day.date)}
                  </span>
                  <div className="flex items-center gap-2.5 text-[11px] font-bold tabular-nums">
                    {day.income > 0 && (
                      <span className="text-emerald-600">+{formatINR(day.income)}</span>
                    )}
                    {day.expense > 0 && (
                      <span className="text-rose-500">-{formatINR(day.expense)}</span>
                    )}
                  </div>
                </div>
                <div className="p-1 divide-y divide-slate-50">
                  {day.items.map((txn) => (
                    <TransactionCard
                      key={txn.id}
                      transaction={txn}
                      hideDate
                      onClick={() => openEditTransaction(txn)}
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: CALENDAR */}
      {activeTab === 'calendar' && (
        <div className="space-y-3.5">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-xs p-3 sm:p-4">
            <div className="grid grid-cols-7 text-center mb-1.5">
              {WEEKDAYS.map((wd) => (
                <span key={wd} className="text-[11px] font-bold text-slate-400 py-1">
                  {wd}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell) => {
                if (!cell.day) return <div key={cell.dateStr} className="h-13 sm:h-15" />;
                const isSelected = cell.dateStr === selectedCalDate;
                const isToday = cell.dateStr === TODAY_STR;

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedCalDate(cell.dateStr)}
                    className={`h-13 sm:h-15 rounded-2xl p-1 flex flex-col items-center justify-between border transition-all ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/70'
                        : 'border-transparent hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center ${
                        isToday
                          ? 'bg-indigo-600 text-white'
                          : isSelected
                            ? 'text-indigo-700'
                            : 'text-slate-700'
                      }`}
                    >
                      {cell.day}
                    </span>
                    <div className="w-full text-center leading-tight">
                      {cell.income > 0 && (
                        <p className="text-[9px] font-bold text-emerald-600 truncate tabular-nums">
                          +{formatCompactINR(cell.income).replace('₹', '')}
                        </p>
                      )}
                      {cell.expense > 0 && (
                        <p className="text-[9px] font-bold text-rose-500 truncate tabular-nums">
                          -{formatCompactINR(cell.expense).replace('₹', '')}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-100 shadow-xs overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50/80 border-b border-slate-100">
              <span className="text-xs font-extrabold text-slate-800">
                {formatDayHeading(selectedCalDate)} ({selectedDayTransactions.length})
              </span>
              <button
                type="button"
                onClick={() => openQuickAdd('expense')}
                className="text-xs font-bold text-indigo-600 flex items-center gap-1"
              >
                <Plus size={14} /> Add
              </button>
            </div>
            {selectedDayTransactions.length === 0 ? (
              <p className="py-7 text-center text-xs text-slate-400 font-medium">
                No transactions on this date.
              </p>
            ) : (
              <div className="p-1 divide-y divide-slate-50">
                {selectedDayTransactions.map((txn) => (
                  <TransactionCard
                    key={txn.id}
                    transaction={txn}
                    hideDate
                    onClick={() => openEditTransaction(txn)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: MONTHLY (COMPACT 12-MONTH LIST) */}
      {activeTab === 'monthly' && (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-xs divide-y divide-slate-100 overflow-hidden">
          {monthlyBreakdown.map((m) => {
            const hasActivity = m.count > 0;
            return (
              <button
                key={m.monthKey}
                type="button"
                onClick={() => {
                  setMonthKey(m.monthKey);
                  setSelectedCalDate(`${m.monthKey}-01`);
                  setActiveTab('daily');
                }}
                className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-10 h-9 rounded-xl flex items-center justify-center text-xs font-extrabold ${
                      m.monthKey === CURRENT_MONTH
                        ? 'bg-indigo-600 text-white'
                        : hasActivity
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {m.label}
                  </span>
                  <div>
                    <p
                      className={`text-xs sm:text-sm font-bold ${
                        hasActivity ? 'text-slate-900' : 'text-slate-400'
                      }`}
                    >
                      {m.label} {yearNum}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {m.count} {m.count === 1 ? 'record' : 'records'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <div className="text-right text-xs font-bold">
                    <div className="flex items-center justify-end gap-2.5">
                      <span className={m.income > 0 ? 'text-emerald-600' : 'text-slate-300'}>
                        +{formatCompactINR(m.income)}
                      </span>
                      <span className={m.expense > 0 ? 'text-rose-500' : 'text-slate-300'}>
                        -{formatCompactINR(m.expense)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-semibold">
                      Net {formatINR(m.net, m.net < 0)}
                    </p>
                  </div>
                  <ChevronRight size={15} className="text-slate-300" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* TAB 4: TOTAL */}
      {activeTab === 'total' && (
        <div className="space-y-4">
          <div className="bg-slate-900 text-white rounded-3xl p-5 shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {yearNum} Net Savings
                </p>
                <h3 className="text-2xl font-extrabold mt-0.5 tabular-nums">
                  {formatINR(summaryTotals.total, summaryTotals.total < 0)}
                </h3>
              </div>
              <span className="px-3 py-1 rounded-full bg-white/10 text-xs font-extrabold text-emerald-300">
                {summaryTotals.savingsRate}% saved
              </span>
            </div>
          </div>

          {topCategoriesForYear.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-100 shadow-xs p-4 sm:p-5">
              <h3 className="text-sm font-extrabold text-slate-900 mb-3.5">
                Top Categories ({yearNum})
              </h3>
              <div className="space-y-3">
                {topCategoriesForYear.map((cat) => (
                  <div key={cat.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-7 h-7 rounded-xl flex items-center justify-center"
                          style={{ backgroundColor: `${cat.color}18`, color: cat.color }}
                        >
                          <CategoryIcon name={cat.icon} size={14} />
                        </span>
                        <span className="font-bold text-slate-800">{cat.name}</span>
                      </div>
                      <span className="font-extrabold text-slate-900 tabular-nums">
                        {formatINR(cat.amount)}{' '}
                        <span className="text-slate-400 font-semibold">({cat.pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${cat.pct}%`, backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-3xl border border-slate-100 shadow-xs p-4 sm:p-5">
            <h3 className="text-sm font-extrabold text-slate-900 mb-3 flex items-center gap-2">
              <Wallet size={15} className="text-indigo-600" />
              {yearNum} Source Cashflow
            </h3>
            <div className="space-y-2">
              {sourceTotals.map(({ acc, inflow, outflow }) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 text-indigo-600 flex items-center justify-center shrink-0">
                      <AccountTypeIcon type={acc.type} size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                        {acc.name}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {formatINR(acc.balance)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-xs font-extrabold tabular-nums shrink-0">
                    <p className="text-emerald-600">+{formatINR(inflow)}</p>
                    <p className="text-rose-500">-{formatINR(outflow)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

function EmptyPeriodState({ label, onAdd }: { label: string; onAdd: () => void }) {
  return (
    <div className="bg-white rounded-3xl py-12 px-6 text-center border border-slate-100 shadow-xs">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mb-3">
        <Wallet size={22} />
      </div>
      <p className="text-slate-600 font-semibold text-sm mb-4">{label}</p>
      <button
        type="button"
        onClick={onAdd}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
      >
        <Plus size={14} /> Add Record
      </button>
    </div>
  );
}
