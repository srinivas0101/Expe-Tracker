import { useMemo, useState } from 'react';
import {
  AlignLeft,
  ArrowLeft,
  ArrowLeftRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  PenLine,
  Repeat,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { FieldGroup, fieldBoxCls, fieldInputCls, fieldLabelCls } from './FormField';
import { useFinance } from '../context/useFinance';
import type { RepeatFrequency, TransactionType } from '../types/finance';
import { AccountTypeIcon, CategoryIcon } from '../utils/categoryIcons';
import { detectCategoryFromTitle } from '../utils/categoryMatcher';
import { formatDisplayDate, formatINR } from '../utils/formatters';

const TODAY_STR = '2026-12-05';
const YESTERDAY_STR = '2026-12-04';
const CAL_DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const REPEAT_OPTIONS: Array<{ key: RepeatFrequency; label: string }> = [
  { key: 'none', label: 'Once' },
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
];

export default function QuickAddModal() {
  const { quickAdd } = useFinance();
  if (!quickAdd.open) return null;

  const modalKey = `${quickAdd.editingTransaction?.id ?? 'new'}-${quickAdd.type}-${quickAdd.accountId ?? 'default'}-${quickAdd.categoryId ?? 'auto'}`;
  return <QuickAddForm key={modalKey} />;
}

function QuickAddForm() {
  const {
    db,
    quickAdd,
    closeQuickAdd,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addSplit,
  } = useFinance();

  const editing = quickAdd.editingTransaction;
  const initialType: TransactionType = editing?.type ?? quickAdd.type ?? 'expense';
  const initialAccountId =
    editing?.accountId ?? quickAdd.accountId ?? db.user.defaultAccountId ?? db.accounts[0]?.id ?? '';
  const initialToAccountId =
    editing?.toAccountId ?? (db.accounts.find((a) => a.id !== initialAccountId)?.id ?? '');
  const initialCategoryId =
    editing?.categoryId ??
    quickAdd.categoryId ??
    (db.categories.find((c) => c.type === (initialType === 'income' ? 'income' : 'expense'))?.id ??
      '');

  const initiallySplit =
    Boolean(editing && editing.paidAmount && editing.paidAmount > editing.amount);

  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState(
    editing ? String(editing.paidAmount ?? editing.amount) : ''
  );
  const [title, setTitle] = useState(editing?.title ?? '');
  const [note, setNote] = useState(editing?.note ?? '');
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [manualCategory, setManualCategory] = useState(Boolean(editing || quickAdd.categoryId));
  const [autoDetected, setAutoDetected] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Split Bill state
  const [isSplitBill, setIsSplitBill] = useState(initiallySplit);
  const [splitMode, setSplitMode] = useState<'equal' | 'custom'>(
    editing?.splitCount ? 'equal' : initiallySplit ? 'custom' : 'equal'
  );
  const [splitPeople, setSplitPeople] = useState<number>(editing?.splitCount ?? 2);
  const [customShare, setCustomShare] = useState<string>(
    initiallySplit && editing ? String(editing.amount) : ''
  );
  const [trackInSplits, setTrackInSplits] = useState(!editing);

  const [accountId, setAccountId] = useState(initialAccountId);
  const [toAccountId, setToAccountId] = useState(initialToAccountId);
  const [date, setDate] = useState(editing?.date ?? TODAY_STR);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calMonth, setCalMonth] = useState(() => (editing?.date ?? TODAY_STR).slice(0, 7));
  const [repeat, setRepeat] = useState<RepeatFrequency>(editing?.repeat ?? 'none');

  const availableCategories = useMemo(
    () => db.categories.filter((c) => c.type === (type === 'income' ? 'income' : 'expense')),
    [db.categories, type]
  );

  const selectedCategory = useMemo(
    () => availableCategories.find((c) => c.id === categoryId) ?? availableCategories[0],
    [availableCategories, categoryId]
  );

  const calendarDays = useMemo(() => {
    const [y, m] = calMonth.split('-').map(Number);
    const firstDay = new Date(y, m - 1, 1).getDay();
    const totalDays = new Date(y, m, 0).getDate();
    const cells: Array<{ day: number | null; dateStr: string }> = [];
    for (let i = 0; i < firstDay; i += 1) {
      cells.push({ day: null, dateStr: `pad-${i}` });
    }
    for (let d = 1; d <= totalDays; d += 1) {
      cells.push({ day: d, dateStr: `${calMonth}-${String(d).padStart(2, '0')}` });
    }
    return cells;
  }, [calMonth]);

  const calMonthTitle = useMemo(() => {
    const [y, m] = calMonth.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  }, [calMonth]);

  const shiftCalMonth = (delta: number) => {
    const [y, m] = calMonth.split('-').map(Number);
    const next = new Date(y, m - 1 + delta, 1);
    setCalMonth(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`);
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setPickerOpen(false);
    if (nextType !== 'expense') {
      setIsSplitBill(false);
    }
    if (nextType !== 'transfer') {
      const detected = detectCategoryFromTitle(title, nextType, db.categories);
      if (detected) {
        setCategoryId(detected.id);
        setAutoDetected(true);
        setManualCategory(false);
      } else {
        const nextCats = db.categories.filter((c) => c.type === nextType);
        if (nextCats[0]) setCategoryId(nextCats[0].id);
        setAutoDetected(false);
      }
    }
  };

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    if (type === 'transfer' || manualCategory) return;

    const detected = detectCategoryFromTitle(nextTitle, type, db.categories);
    if (detected) {
      setCategoryId(detected.id);
      setAutoDetected(true);
    } else {
      setAutoDetected(false);
    }
  };

  const totalPaid = Number(amount) || 0;
  const safePeople = Math.max(splitPeople, 2);

  const yourShare = useMemo(() => {
    if (type !== 'expense' || !isSplitBill) return totalPaid;
    if (splitMode === 'equal') {
      return Math.round((totalPaid / safePeople) * 100) / 100;
    }
    const parsed = Number(customShare);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.min(parsed, totalPaid);
  }, [type, isSplitBill, splitMode, totalPaid, safePeople, customShare]);

  const owedByOthers = Math.max(Math.round((totalPaid - yourShare) * 100) / 100, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (totalPaid <= 0 || !accountId) return;
    if (type === 'transfer' && (!toAccountId || toAccountId === accountId)) return;

    const resolvedTitle =
      title.trim() ||
      (type === 'transfer' ? 'Source Transfer' : selectedCategory?.name || 'Transaction');

    const usingSplit = type === 'expense' && isSplitBill && yourShare < totalPaid;

    const payload = {
      title: resolvedTitle,
      amount: usingSplit ? yourShare : totalPaid,
      paidAmount: usingSplit ? totalPaid : undefined,
      splitCount: usingSplit && splitMode === 'equal' ? safePeople : undefined,
      type,
      categoryId: type === 'transfer' ? 'cat_other_exp' : (selectedCategory?.id ?? categoryId),
      accountId,
      toAccountId: type === 'transfer' ? toAccountId : undefined,
      date,
      time: editing?.time ?? new Date().toTimeString().slice(0, 5),
      repeat: repeat === 'none' ? undefined : repeat,
      note: note.trim() || undefined,
    };

    if (editing) {
      updateTransaction(editing.id, payload);
    } else {
      addTransaction(payload);
      if (usingSplit && trackInSplits && owedByOthers > 0) {
        addSplit({
          name: `${resolvedTitle} (${splitMode === 'equal' ? `${safePeople - 1} others` : 'Split'})`,
          amount: owedByOthers,
          status: 'lent',
          date,
          note: note.trim() || `Paid ${formatINR(totalPaid)} • Your share ${formatINR(yourShare)}`,
        });
      }
    }
    closeQuickAdd();
  };

  const handleDelete = () => {
    if (!editing) return;
    deleteTransaction(editing.id);
    closeQuickAdd();
  };

  const accentBtnCls =
    type === 'income'
      ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
      : type === 'transfer'
        ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20'
        : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20';

  const modeLabel =
    type === 'income' ? 'Income' : type === 'transfer' ? 'Transfer' : 'Expense';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-50 sm:bg-slate-900/50 sm:backdrop-blur-xs flex sm:items-center sm:justify-center sm:p-4 animate-fade-in"
      onClick={closeQuickAdd}
    >
      <div
        className="w-full h-[100dvh] sm:h-auto sm:max-h-[92vh] sm:max-w-md bg-slate-50 sm:rounded-xl sm:shadow-2xl sm:border sm:border-slate-200/80 flex flex-col overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* CRISP HEADER */}
        <header className="shrink-0 bg-white flex items-center justify-between px-4 py-2.5 border-b border-slate-200/70">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closeQuickAdd}
              className="sm:hidden p-1.5 -ml-1 rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Go back"
            >
              <ArrowLeft size={19} />
            </button>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              {editing ? `Edit ${modeLabel}` : `New ${modeLabel}`}
            </h2>
          </div>

          <div className="flex items-center gap-1">
            {editing && (
              <button
                type="button"
                onClick={handleDelete}
                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                title="Delete transaction"
              >
                <Trash2 size={17} />
              </button>
            )}
            <button
              type="button"
              onClick={closeQuickAdd}
              className="hidden sm:flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* FORM BODY */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3.5 space-y-2.5">
            {/* Segmented Type Switcher */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-lg">
              {(
                [
                  { key: 'expense', label: 'Expense', activeCls: 'bg-white text-rose-600 shadow-xs' },
                  { key: 'income', label: 'Income', activeCls: 'bg-white text-emerald-600 shadow-xs' },
                  { key: 'transfer', label: 'Transfer', activeCls: 'bg-white text-indigo-600 shadow-xs' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleTypeChange(tab.key)}
                  className={`py-1.5 rounded-md text-xs font-bold transition-all ${
                    type === tab.key ? tab.activeCls : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* 1. TRANSACTION DATE BOX (FIRST) */}
            <div className="space-y-1.5">
              <label className={fieldLabelCls}>Date</label>
              <div className={`${fieldBoxCls} justify-between`}>
                <button
                  type="button"
                  onClick={() => setCalendarOpen((prev) => !prev)}
                  className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 min-w-0"
                >
                  <CalendarDays size={16} className="text-slate-400 shrink-0" />
                  <span className="truncate">{formatDisplayDate(date)}</span>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setDate(TODAY_STR);
                      setCalMonth(TODAY_STR.slice(0, 7));
                      setCalendarOpen(false);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                      date === TODAY_STR && !calendarOpen
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDate(YESTERDAY_STR);
                      setCalMonth(YESTERDAY_STR.slice(0, 7));
                      setCalendarOpen(false);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                      date === YESTERDAY_STR && !calendarOpen
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    Yest.
                  </button>
                </div>
              </div>

              {calendarOpen && (
                <div className="p-3 rounded-xl bg-white border-[1.5px] border-slate-200 shadow-sm space-y-2 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => shiftCalMonth(-1)}
                      className="p-1 rounded-lg hover:bg-slate-100 text-slate-600"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span className="text-xs font-extrabold text-slate-800">{calMonthTitle}</span>
                    <button
                      type="button"
                      onClick={() => shiftCalMonth(1)}
                      className="p-1 rounded-lg hover:bg-slate-100 text-slate-600"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                  <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-400">
                    {CAL_DAYS.map((d) => (
                      <span key={d}>{d}</span>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {calendarDays.map((cell) => {
                      if (!cell.day) return <div key={cell.dateStr} className="h-7" />;
                      const selected = cell.dateStr === date;
                      return (
                        <button
                          key={cell.dateStr}
                          type="button"
                          onClick={() => {
                            setDate(cell.dateStr);
                            setCalendarOpen(false);
                          }}
                          className={`h-7 rounded-lg text-[11px] font-bold transition-colors ${
                            selected
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 2. AMOUNT BOX */}
            <FieldGroup
              label={type === 'expense' && isSplitBill ? 'Total Paid (INR)' : 'Amount (INR)'}
              icon={<span className="text-sm font-extrabold">₹</span>}
              rightSlot={
                type === 'expense' && isSplitBill ? (
                  <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md shrink-0">
                    Total Paid
                  </span>
                ) : undefined
              }
            >
              <input
                type="number"
                inputMode="decimal"
                min="1"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                autoFocus
                required
                className={`${fieldInputCls} text-base font-extrabold tabular-nums`}
              />
            </FieldGroup>

            {/* 3. NAME BOX */}
            <FieldGroup
              label={type === 'transfer' ? 'Transfer Name' : 'Name / Merchant'}
              icon={
                type === 'transfer' ? <ArrowLeftRight size={16} /> : <PenLine size={16} />
              }
            >
              <input
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder={
                  type === 'transfer'
                    ? 'e.g., ATM Cash'
                    : type === 'income'
                      ? 'e.g., Salary, Freelance'
                      : 'e.g., Swiggy, SIP, Rahul'
                }
                className={fieldInputCls}
              />
            </FieldGroup>

            {/* 4. CATEGORY BOX + COMPACT COLLAPSIBLE GRID */}
            {type !== 'transfer' && selectedCategory && (
              <div className="space-y-1.5">
                <label className={fieldLabelCls}>Category</label>
                <button
                  type="button"
                  onClick={() => setPickerOpen((prev) => !prev)}
                  className={`w-full h-11 px-3.5 rounded-xl border-[1.5px] shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex items-center justify-between transition-all ${
                    pickerOpen
                      ? 'bg-white border-indigo-600 ring-4 ring-indigo-600/10'
                      : 'bg-white border-slate-200/90 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span style={{ color: selectedCategory.color }} className="shrink-0">
                      <CategoryIcon name={selectedCategory.icon} size={16} />
                    </span>
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {selectedCategory.name}
                    </span>
                    {autoDetected && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-600 text-[10px] font-bold">
                        <Sparkles size={10} /> Auto
                      </span>
                    )}
                  </div>
                  <ChevronDown
                    size={16}
                    className={`text-slate-400 transition-transform shrink-0 ${
                      pickerOpen ? 'rotate-180 text-indigo-600' : ''
                    }`}
                  />
                </button>

                {pickerOpen && (
                  <div className="p-2 rounded-xl bg-white border-[1.5px] border-slate-200 shadow-sm grid grid-cols-4 gap-1.5 animate-fade-in">
                    {availableCategories.map((cat) => {
                      const active = cat.id === selectedCategory.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setCategoryId(cat.id);
                            setManualCategory(true);
                            setAutoDetected(false);
                            setPickerOpen(false);
                          }}
                          className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-lg border text-center transition-all ${
                            active
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                              : 'border-slate-100 bg-slate-50/70 text-slate-700 hover:bg-slate-100/70'
                          }`}
                        >
                          <span style={{ color: cat.color }}>
                            <CategoryIcon name={cat.icon} size={15} />
                          </span>
                          <span className="text-[10px] font-bold leading-tight line-clamp-1">
                            {cat.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 5. DESCRIPTION BOX */}
            <FieldGroup label="Description (Optional)" icon={<AlignLeft size={15} />}>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add a short note..."
                className={fieldInputCls}
              />
            </FieldGroup>

            {/* 6. SOURCE PICKER */}
            <div className="pt-0.5">
              <label className={fieldLabelCls}>
                {type === 'transfer'
                  ? 'From Source'
                  : type === 'income'
                    ? 'Deposit Into'
                    : 'Pay From'}
              </label>
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 hide-scrollbar">
                {db.accounts.map((acc) => {
                  const selected = acc.id === accountId;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setAccountId(acc.id);
                        if (toAccountId === acc.id) {
                          const fallback = db.accounts.find((a) => a.id !== acc.id)?.id ?? '';
                          setToAccountId(fallback);
                        }
                      }}
                      className={`shrink-0 h-11 flex items-center gap-2 px-3 rounded-xl border-[1.5px] text-left transition-all ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900'
                          : 'border-slate-200/90 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className={selected ? 'text-indigo-600' : 'text-slate-400'}>
                        <AccountTypeIcon type={acc.type} size={14} />
                      </span>
                      <div>
                        <p className="text-[11px] font-bold leading-tight">{acc.name}</p>
                        <p className="text-[10px] text-slate-500 tabular-nums">
                          {formatINR(acc.balance)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Transfer Target Source */}
            {type === 'transfer' && (
              <div>
                <label className={`${fieldLabelCls} flex items-center gap-1`}>
                  <ArrowLeftRight size={12} className="text-indigo-600" /> To Source
                </label>
                <div className="flex gap-1.5 overflow-x-auto pb-0.5 hide-scrollbar">
                  {db.accounts
                    .filter((a) => a.id !== accountId)
                    .map((acc) => {
                      const selected = acc.id === toAccountId;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setToAccountId(acc.id)}
                          className={`shrink-0 h-11 flex items-center gap-2 px-3 rounded-xl border-[1.5px] text-left transition-all ${
                            selected
                              ? 'border-emerald-600 bg-emerald-50/70 text-emerald-900'
                              : 'border-slate-200/90 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <span className={selected ? 'text-emerald-600' : 'text-slate-400'}>
                            <AccountTypeIcon type={acc.type} size={14} />
                          </span>
                          <div>
                            <p className="text-[11px] font-bold leading-tight">{acc.name}</p>
                            <p className="text-[10px] text-slate-500 tabular-nums">
                              {formatINR(acc.balance)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {/* 7. UNIFIED OPTIONS CARD (Split Bill + Repetitive) */}
            <div className="rounded-xl bg-white border-[1.5px] border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] divide-y divide-slate-100">
              {type === 'expense' && (
                <div className="px-3 py-2.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-2">
                      <Users size={15} className="text-slate-400" /> Split Bill
                    </span>
                    <div className="flex gap-1 bg-slate-100 p-0.5 rounded-md">
                      <button
                        type="button"
                        onClick={() => setIsSplitBill(false)}
                        className={`px-2.5 py-0.5 rounded text-[11px] font-bold transition-all ${
                          !isSplitBill ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                        }`}
                      >
                        No
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsSplitBill(true)}
                        className={`px-2.5 py-0.5 rounded text-[11px] font-bold transition-all ${
                          isSplitBill ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-500'
                        }`}
                      >
                        Yes
                      </button>
                    </div>
                  </div>

                  {isSplitBill && (
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-100 rounded-md">
                        <button
                          type="button"
                          onClick={() => setSplitMode('equal')}
                          className={`py-1 rounded text-[11px] font-bold ${
                            splitMode === 'equal'
                              ? 'bg-white text-slate-900 shadow-2xs'
                              : 'text-slate-600'
                          }`}
                        >
                          Split Equally
                        </button>
                        <button
                          type="button"
                          onClick={() => setSplitMode('custom')}
                          className={`py-1 rounded text-[11px] font-bold ${
                            splitMode === 'custom'
                              ? 'bg-white text-slate-900 shadow-2xs'
                              : 'text-slate-600'
                          }`}
                        >
                          My Exact Share
                        </button>
                      </div>

                      {splitMode === 'equal' ? (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            {[2, 3, 4, 5, 6].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setSplitPeople(n)}
                                className={`w-7 h-7 rounded-md text-xs font-extrabold transition-all ${
                                  safePeople === n
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-50 border border-slate-200 text-slate-600'
                                }`}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-md px-1.5 py-0.5">
                            <button
                              type="button"
                              onClick={() => setSplitPeople((p) => Math.max(2, p - 1))}
                              className="w-5 h-5 text-xs font-bold text-slate-600"
                            >
                              -
                            </button>
                            <span className="text-xs font-extrabold text-slate-900 min-w-[1.2rem] text-center">
                              {safePeople}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSplitPeople((p) => p + 1)}
                              className="w-5 h-5 text-xs font-bold text-slate-600"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between h-11 px-3.5 rounded-xl bg-slate-50 border-[1.5px] border-slate-200 focus-within:bg-white focus-within:border-indigo-600">
                          <span className="text-xs font-bold text-slate-500">
                            Your Share (₹)
                          </span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            max={totalPaid || undefined}
                            step="any"
                            value={customShare}
                            onChange={(e) => setCustomShare(e.target.value)}
                            placeholder="0"
                            className="w-28 text-right text-sm font-extrabold text-slate-900 bg-transparent outline-none tabular-nums"
                          />
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-600">
                          Your spend:{' '}
                          <strong className="text-slate-900">{formatINR(yourShare)}</strong>
                        </span>
                        <span className="text-slate-600">
                          Bank cut:{' '}
                          <strong className="text-rose-600">{formatINR(totalPaid)}</strong>
                        </span>
                      </div>

                      {!editing && owedByOthers > 0 && (
                        <label className="flex items-center justify-between text-[11px] text-indigo-700 font-semibold cursor-pointer">
                          <span>Track {formatINR(owedByOthers)} in Split & Share</span>
                          <input
                            type="checkbox"
                            checked={trackInSplits}
                            onChange={(e) => setTrackInSplits(e.target.checked)}
                            className="w-3.5 h-3.5 accent-indigo-600 rounded"
                          />
                        </label>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="h-11 px-3 flex items-center gap-2 overflow-x-auto hide-scrollbar">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-2 shrink-0">
                  <Repeat size={15} className="text-slate-400" /> Repeat
                </span>
                <div className="flex items-center gap-1 ml-auto">
                  {REPEAT_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setRepeat(opt.key)}
                      className={`shrink-0 px-2 py-1 rounded-md text-[11px] font-bold transition-colors ${
                        repeat === opt.key
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* STICKY FOOTER */}
          <div className="shrink-0 px-4 sm:px-5 py-3 pb-safe border-t border-slate-200/70 bg-white">
            <button
              type="submit"
              disabled={
                totalPaid <= 0 ||
                !accountId ||
                (type === 'transfer' && (!toAccountId || toAccountId === accountId))
              }
              className={`w-full h-11 rounded-xl disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none text-white text-sm font-bold shadow-md flex items-center justify-center gap-2 active:scale-[0.99] transition-all ${accentBtnCls}`}
            >
              <Check size={17} strokeWidth={2.5} />
              {editing ? `Save ${modeLabel}` : `Save ${modeLabel}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
