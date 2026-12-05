import { useState } from 'react';
import { Building2, Check, Hash, IndianRupee, Tag, Trash2, X } from 'lucide-react';
import { FieldGroup, fieldInputCls, fieldLabelCls } from './FormField';
import { useFinance } from '../context/useFinance';
import type { AccountTheme, AccountType } from '../types/finance';
import { AccountTypeIcon } from '../utils/categoryIcons';
import { getAccountThemeGradient, getAccountTypeLabel } from '../utils/formatters';

const THEMES: AccountTheme[] = [
  'blue',
  'indigo',
  'emerald',
  'teal',
  'violet',
  'amber',
  'rose',
  'slate',
];

const ACCOUNT_TYPES: AccountType[] = ['bank', 'cash', 'wallet', 'card'];

export default function AccountModal() {
  const { accountModalOpen, editingAccount } = useFinance();
  if (!accountModalOpen) return null;

  return <AccountForm key={editingAccount?.id ?? 'new-account'} />;
}

function AccountForm() {
  const {
    editingAccount,
    closeAccountModal,
    addAccount,
    updateAccount,
    deleteAccount,
  } = useFinance();

  const [name, setName] = useState(editingAccount?.name ?? '');
  const [type, setType] = useState<AccountType>(editingAccount?.type ?? 'bank');
  const [institution, setInstitution] = useState(editingAccount?.institution ?? '');
  const [last4, setLast4] = useState(editingAccount?.last4 ?? '');
  const [balance, setBalance] = useState(editingAccount ? String(editingAccount.balance) : '0');
  const [creditLimit, setCreditLimit] = useState(
    editingAccount?.creditLimit ? String(editingAccount.creditLimit) : '100000'
  );
  const [theme, setTheme] = useState<AccountTheme>(editingAccount?.theme ?? 'blue');
  const [includeInTotal, setIncludeInTotal] = useState(editingAccount?.includeInTotal ?? true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const payload = {
      name: name.trim(),
      type,
      institution: institution.trim() || getAccountTypeLabel(type),
      last4: last4.trim() || type.toUpperCase(),
      balance: Number(balance) || 0,
      creditLimit: type === 'card' ? Number(creditLimit) || 100000 : undefined,
      theme,
      includeInTotal,
    };

    if (editingAccount) {
      updateAccount(editingAccount.id, payload);
    } else {
      addAccount(payload);
    }
    closeAccountModal();
  };

  const handleDelete = () => {
    if (!editingAccount) return;
    deleteAccount(editingAccount.id);
    closeAccountModal();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      onClick={closeAccountModal}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-slate-200" />
        </div>

        <div className="flex items-center justify-between px-6 pt-3 sm:pt-5 pb-3 border-b border-slate-100">
          <h2 className="text-lg font-extrabold text-slate-900">
            {editingAccount ? 'Edit Balance Source' : 'Add Balance Source'}
          </h2>
          <div className="flex items-center gap-2">
            {editingAccount && (
              <button
                type="button"
                onClick={handleDelete}
                className="p-2 rounded-full text-rose-500 hover:bg-rose-50 transition-colors"
                title="Remove source"
              >
                <Trash2 size={18} />
              </button>
            )}
            <button
              type="button"
              onClick={closeAccountModal}
              className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto bg-slate-50/50">
          {/* Source Type */}
          <div>
            <label className={fieldLabelCls}>Source Type</label>
            <div className="grid grid-cols-2 gap-2">
              {ACCOUNT_TYPES.map((t) => {
                const selected = type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border-[1.5px] text-left transition-all ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <AccountTypeIcon type={t} size={18} />
                    <span className="text-xs font-bold">{getAccountTypeLabel(t)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <FieldGroup label="Source Name" icon={<Tag size={15} />}>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                type === 'cash'
                  ? 'e.g., Pocket Cash Wallet'
                  : type === 'wallet'
                    ? 'e.g., Paytm / Amazon Pay'
                    : 'e.g., ICICI Savings'
              }
              required
              className={fieldInputCls}
            />
          </FieldGroup>

          <div className="grid grid-cols-2 gap-3">
            <FieldGroup
              label={type === 'card' ? 'Card Balance (₹)' : 'Available Balance'}
              icon={<IndianRupee size={15} />}
            >
              <input
                type="number"
                step="any"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                required
                className={`${fieldInputCls} tabular-nums font-bold`}
              />
            </FieldGroup>

            <FieldGroup label="Tag / Last 4" icon={<Hash size={15} />}>
              <input
                type="text"
                maxLength={8}
                value={last4}
                onChange={(e) => setLast4(e.target.value)}
                placeholder={type === 'cash' ? 'CASH' : '4821'}
                className={fieldInputCls}
              />
            </FieldGroup>
          </div>

          <div className={`grid grid-cols-1 ${type === 'card' ? 'sm:grid-cols-2' : ''} gap-3`}>
            <FieldGroup label="Bank / Location" icon={<Building2 size={15} />}>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder={type === 'cash' ? 'Home / Wallet' : 'HDFC Bank'}
                className={fieldInputCls}
              />
            </FieldGroup>

            {type === 'card' && (
              <FieldGroup label="Credit Limit (₹)" icon={<IndianRupee size={15} />}>
                <input
                  type="number"
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(e.target.value)}
                  className={`${fieldInputCls} tabular-nums font-bold`}
                />
              </FieldGroup>
            )}
          </div>

          {/* Card Theme Picker */}
          <div>
            <label className={fieldLabelCls}>Card Color</label>
            <div className="flex items-center gap-2.5 flex-wrap">
              {THEMES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={`w-8 h-8 rounded-full bg-gradient-to-br ${getAccountThemeGradient(t)} flex items-center justify-center transition-transform ${
                    theme === t ? 'ring-2 ring-offset-2 ring-indigo-600 scale-110' : ''
                  }`}
                >
                  {theme === t && <Check size={14} className="text-white" strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between px-3.5 py-3 rounded-xl bg-white border-[1.5px] border-slate-200 cursor-pointer">
            <span className="text-xs font-bold text-slate-700">
              Include in Total Net Worth
            </span>
            <input
              type="checkbox"
              checked={includeInTotal}
              onChange={(e) => setIncludeInTotal(e.target.checked)}
              className="w-4 h-4 accent-indigo-600 rounded"
            />
          </label>

          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
          >
            <Check size={17} strokeWidth={2.5} />
            {editingAccount ? 'Update Source' : 'Add Source'}
          </button>
        </form>
      </div>
    </div>
  );
}
