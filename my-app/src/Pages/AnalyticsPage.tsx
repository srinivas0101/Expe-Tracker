import { useMemo, useState } from 'react';
import { IndianRupee, Plus, Tag, Trash2, X } from 'lucide-react';
import AppLayout from '../Components/AppLayout';
import { FieldGroup, SelectField, fieldInputCls } from '../Components/FormField';
import { useFinance } from '../context/useFinance';
import { CategoryIcon } from '../utils/categoryIcons';
import { formatINR, formatMonthLabel, getMonthKey } from '../utils/formatters';

export default function AnalyticsPage() {
  const { db, upsertBudget, deleteBudget } = useFinance();

  const availableMonths = useMemo(() => {
    const set = new Set<string>(['2026-12', '2026-11']);
    for (const t of db.transactions) {
      set.add(getMonthKey(t.date));
    }
    return [...Array.from(set).sort((a, b) => b.localeCompare(a)), 'all'];
  }, [db.transactions]);

  const [selectedMonth, setSelectedMonth] = useState<string>('2026-12');
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetCategoryId, setBudgetCategoryId] = useState(
    db.categories.find((c) => c.type === 'expense')?.id ?? ''
  );
  const [budgetLimit, setBudgetLimit] = useState('5000');

  const filteredTxns = useMemo(() => {
    if (selectedMonth === 'all') return db.transactions;
    return db.transactions.filter((t) => getMonthKey(t.date) === selectedMonth);
  }, [db.transactions, selectedMonth]);

  const kpis = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byCategory: Record<string, number> = {};

    for (const t of filteredTxns) {
      if (t.type === 'income') income += t.amount;
      if (t.type === 'expense') {
        expense += t.amount;
        byCategory[t.categoryId] = (byCategory[t.categoryId] ?? 0) + t.amount;
      }
    }

    const net = income - expense;
    const savingsRate = income > 0 ? Math.max(Math.round((net / income) * 100), 0) : 0;

    return { income, expense, net, savingsRate, byCategory };
  }, [filteredTxns]);

  const categoryBreakdown = useMemo(() => {
    return Object.entries(kpis.byCategory)
      .map(([catId, amount]) => {
        const cat = db.categories.find((c) => c.id === catId);
        return {
          id: catId,
          name: cat?.name ?? 'Other',
          color: cat?.color ?? '#64748b',
          icon: cat?.icon ?? 'circle-dot',
          amount,
          pct: kpis.expense > 0 ? (amount / kpis.expense) * 100 : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [kpis.byCategory, kpis.expense, db.categories]);

  // Monthly comparison (Oct/Nov/Dec)
  const monthlySeries = useMemo(() => {
    const map: Record<string, { income: number; expense: number }> = {};
    for (const t of db.transactions) {
      const mk = getMonthKey(t.date);
      if (!map[mk]) map[mk] = { income: 0, expense: 0 };
      if (t.type === 'income') map[mk].income += t.amount;
      if (t.type === 'expense') map[mk].expense += t.amount;
    }
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-4)
      .map(([month, data]) => ({ month, ...data }));
  }, [db.transactions]);

  const maxMonthlyVal = useMemo(() => {
    let max = 1;
    for (const m of monthlySeries) {
      max = Math.max(max, m.income, m.expense);
    }
    return max;
  }, [monthlySeries]);

  // SVG Donut ring geometry
  const donutSegments = useMemo(() => {
    const radius = 56;
    const circumference = 2 * Math.PI * radius;

    return categoryBreakdown.reduce<
      Array<(typeof categoryBreakdown)[number] & { circumference: number; length: number; offset: number }>
    >((acc, item) => {
      const length = (item.pct / 100) * circumference;
      const prev = acc[acc.length - 1];
      const offset = prev ? prev.offset + prev.length : 0;
      acc.push({ ...item, circumference, length, offset });
      return acc;
    }, []);
  }, [categoryBreakdown]);

  const currentMonthSpentForBudgets = useMemo(() => {
    const targetMonth = selectedMonth === 'all' ? '2026-12' : selectedMonth;
    const map: Record<string, number> = {};
    for (const t of db.transactions) {
      if (t.type === 'expense' && getMonthKey(t.date) === targetMonth) {
        map[t.categoryId] = (map[t.categoryId] ?? 0) + t.amount;
      }
    }
    return map;
  }, [db.transactions, selectedMonth]);

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const limitNum = Number(budgetLimit);
    if (!budgetCategoryId || limitNum <= 0) return;
    upsertBudget(budgetCategoryId, limitNum);
    setBudgetModalOpen(false);
  };

  return (
    <AppLayout
      title="Analytics & Budgets"
      subtitle="Understand where your money goes and keep category limits in check"
    >
      {/* MONTH SELECTOR PILLS */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-5 hide-scrollbar">
        {availableMonths.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setSelectedMonth(m)}
            className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold transition-all ${
              selectedMonth === m
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {formatMonthLabel(m)}
          </button>
        ))}
      </div>

      {/* KPI GRID */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
        <KpiCard label="Total Income" value={formatINR(kpis.income)} accent="text-emerald-600" />
        <KpiCard label="Total Expenses" value={formatINR(kpis.expense)} accent="text-rose-600" />
        <KpiCard label="Net Cashflow" value={formatINR(kpis.net, true)} accent="text-indigo-600" />
        <KpiCard label="Savings Rate" value={`${kpis.savingsRate}%`} accent="text-slate-900" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
        {/* SPENDING BY CATEGORY DONUT */}
        <section className="lg:col-span-7 bg-white rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-xs">
          <h3 className="text-base font-extrabold text-slate-900 mb-5">Spending by Category</h3>

          {categoryBreakdown.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No expense records for {formatMonthLabel(selectedMonth)}.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
                  <circle
                    cx="75"
                    cy="75"
                    r="56"
                    fill="none"
                    stroke="#f1f5f9"
                    strokeWidth="18"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.id}
                      cx="75"
                      cy="75"
                      r="56"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="18"
                      strokeDasharray={`${seg.length} ${seg.circumference - seg.length}`}
                      strokeDashoffset={-seg.offset}
                      strokeLinecap="butt"
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Spent
                  </span>
                  <span className="text-base font-extrabold text-slate-900 tabular-nums">
                    {formatINR(kpis.expense)}
                  </span>
                </div>
              </div>

              <div className="flex-1 w-full space-y-3">
                {categoryBreakdown.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${item.color}18`, color: item.color }}
                      >
                        <CategoryIcon name={item.icon} size={15} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-400 font-medium">
                          {item.pct.toFixed(1)}% of spend
                        </p>
                      </div>
                    </div>
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 tabular-nums shrink-0">
                      {formatINR(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* MONTHLY INCOME VS EXPENSE BAR COMPARISON */}
        <section className="lg:col-span-5 bg-white rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-base font-extrabold text-slate-900">Cashflow Trend</h3>
            <div className="flex items-center gap-3 text-[11px] font-bold text-slate-500">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Income
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Expense
              </span>
            </div>
          </div>

          <div className="flex-1 flex items-end justify-around gap-4 pt-4 min-h-[180px]">
            {monthlySeries.map((m) => (
              <div key={m.month} className="flex flex-col items-center gap-2 flex-1">
                <div className="w-full h-36 flex items-end justify-center gap-1.5">
                  <div
                    className="w-4 sm:w-5 rounded-t-lg bg-emerald-500 transition-all"
                    style={{ height: `${Math.max((m.income / maxMonthlyVal) * 100, 6)}%` }}
                    title={`Income: ${formatINR(m.income)}`}
                  />
                  <div
                    className="w-4 sm:w-5 rounded-t-lg bg-rose-500 transition-all"
                    style={{ height: `${Math.max((m.expense / maxMonthlyVal) * 100, 6)}%` }}
                    title={`Expense: ${formatINR(m.expense)}`}
                  />
                </div>
                <span className="text-[11px] font-bold text-slate-500">
                  {formatMonthLabel(m.month)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* MONTHLY BUDGETS MANAGER */}
      <section className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-xs">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Category Budgets</h3>
            <p className="text-xs text-slate-500">
              Tracking against {formatMonthLabel(selectedMonth === 'all' ? '2026-12' : selectedMonth)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBudgetModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus size={15} /> Set Budget
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {db.budgets.map((b) => {
            const cat = db.categories.find((c) => c.id === b.categoryId);
            const spent = currentMonthSpentForBudgets[b.categoryId] ?? 0;
            const pct = Math.min((spent / b.limit) * 100, 100);
            const barCls =
              pct >= 95 ? 'bg-rose-500' : pct >= 75 ? 'bg-amber-500' : 'bg-emerald-500';
            const remaining = b.limit - spent;

            return (
              <div
                key={b.id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center"
                      style={{
                        backgroundColor: cat ? `${cat.color}18` : '#e2e8f0',
                        color: cat?.color ?? '#475569',
                      }}
                    >
                      <CategoryIcon name={cat?.icon} size={15} />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-800">{cat?.name ?? 'Category'}</p>
                      <p className="text-[11px] text-slate-500">
                        {remaining >= 0
                          ? `${formatINR(remaining)} left`
                          : `Over by ${formatINR(Math.abs(remaining))}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                      {formatINR(spent)} / {formatINR(b.limit)}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteBudget(b.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors"
                      title="Remove budget"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${barCls}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SET BUDGET MODAL */}
      {budgetModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setBudgetModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold text-slate-900">Set Category Budget</h3>
              <button
                type="button"
                onClick={() => setBudgetModalOpen(false)}
                className="p-2 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveBudget} className="space-y-4">
              <SelectField
                label="Category"
                icon={<Tag size={15} />}
                value={budgetCategoryId}
                onChange={(e) => setBudgetCategoryId(e.target.value)}
              >
                {db.categories
                  .filter((c) => c.type === 'expense')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </SelectField>

              <FieldGroup label="Monthly Limit (INR)" icon={<IndianRupee size={15} />}>
                <input
                  type="number"
                  min="100"
                  value={budgetLimit}
                  onChange={(e) => setBudgetLimit(e.target.value)}
                  required
                  className={`${fieldInputCls} tabular-nums font-bold`}
                />
              </FieldGroup>

              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md shadow-indigo-600/20 transition-all"
              >
                Save Budget
              </button>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

function KpiCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-100 shadow-xs">
      <p className="text-xs font-bold text-slate-400">{label}</p>
      <p className={`text-xl sm:text-2xl font-extrabold mt-1 tabular-nums ${accent}`}>{value}</p>
    </div>
  );
}
