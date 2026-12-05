import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  Database,
  Download,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Tag,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import AppLayout from '../Components/AppLayout';
import { FieldGroup, SelectField, fieldInputCls } from '../Components/FormField';
import { useFinance } from '../context/useFinance';
import { CategoryIcon } from '../utils/categoryIcons';
import { formatINR } from '../utils/formatters';

export default function ProfilePage() {
  const navigate = useNavigate();
  const {
    db,
    apiConnected,
    isOnline,
    pendingSyncCount,
    isLoading,
    refreshDb,
    totalBalance,
    updateUser,
    addCategory,
    clearAllData,
    resetToMockDb,
    exportDbJson,
    logout,
  } = useFinance();

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [name, setName] = useState(db.user.name);
  const [email, setEmail] = useState(db.user.email);
  const [defaultAccountId, setDefaultAccountId] = useState(db.user.defaultAccountId);

  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState<'expense' | 'income'>('expense');
  const [newCatColor, setNewCatColor] = useState('#6366f1');

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    updateUser({
      name: name.trim(),
      email: email.trim(),
      defaultAccountId,
    });
    setEditProfileOpen(false);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    addCategory({
      name: newCatName.trim(),
      type: newCatType,
      icon: newCatType === 'income' ? 'trending-up' : 'circle-dot',
      color: newCatColor,
    });
    setNewCatName('');
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <AppLayout title="Profile & Settings" subtitle="Manage your preferences and mock db.json data">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* USER PROFILE CARD */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xs border border-slate-100 text-center">
          <div className="w-20 h-20 mx-auto bg-gradient-to-tr from-indigo-600 to-blue-500 rounded-full flex items-center justify-center text-2xl text-white font-extrabold shadow-lg shadow-indigo-200 mb-4 border-4 border-white">
            {db.user.initials}
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">{db.user.name}</h2>
          <p className="text-slate-500 text-sm font-medium mt-0.5">{db.user.email}</p>
          <div className="mt-4 flex items-center justify-center gap-2 flex-wrap">
            <span className="bg-indigo-50 text-indigo-700 px-3.5 py-1 rounded-full text-xs font-bold border border-indigo-100">
              {db.user.plan}
            </span>
            <span className="bg-slate-100 text-slate-700 px-3.5 py-1 rounded-full text-xs font-bold tabular-nums">
              {db.accounts.length} Sources • {formatINR(totalBalance)}
            </span>
          </div>
        </div>

        {/* SETTINGS LIST */}
        <div className="bg-white rounded-3xl shadow-xs border border-slate-100 overflow-hidden divide-y divide-slate-100">
          <button
            type="button"
            onClick={() => {
              setName(db.user.name);
              setEmail(db.user.email);
              setDefaultAccountId(db.user.defaultAccountId);
              setEditProfileOpen(true);
            }}
            className="w-full flex items-center justify-between p-4 hover:bg-slate-50 transition-colors text-left"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-blue-600 bg-blue-50">
                <Settings size={19} />
              </div>
              <div>
                <p className="font-bold text-slate-800 text-sm">Account & Default Source</p>
                <p className="text-xs text-slate-400">
                  Default:{' '}
                  {db.accounts.find((a) => a.id === db.user.defaultAccountId)?.name ?? 'First source'}
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="text-slate-300" />
          </button>

          <button
            type="button"
            onClick={() => setCategoriesOpen(true)}
            className="w-full flex items-center justify-between p-4 hover:bg-slate-50 transition-colors text-left"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-violet-600 bg-violet-50">
                <Tag size={19} />
              </div>
              <div>
                <p className="font-bold text-slate-800 text-sm">Expense & Income Categories</p>
                <p className="text-xs text-slate-400">{db.categories.length} active categories</p>
              </div>
            </div>
            <ChevronRight size={18} className="text-slate-300" />
          </button>
        </div>

        {/* MOCK DB.JSON CONTROLS */}
        <div className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-emerald-600 bg-emerald-50">
                <Database size={19} />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">Database Sync (db.json)</h3>
                <p className="text-xs text-slate-500">
                  {apiConnected
                    ? 'Connected to TursoDB cloud & cached offline.'
                    : !isOnline
                      ? `Offline mode (${pendingSyncCount} pending sync).`
                      : 'Cached offline — tap sync when server is running.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void refreshDb()}
                disabled={isLoading}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                title="Sync from backend"
              >
                <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
              </button>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                  apiConnected
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}
              >
                {apiConnected ? 'API Live' : 'Local Only'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={exportDbJson}
              className="py-3 px-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Download size={14} /> Export JSON
            </button>
            <button
              type="button"
              onClick={clearAllData}
              className="py-3 px-3 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <RotateCcw size={14} /> Clear All Data
            </button>
            <button
              type="button"
              onClick={resetToMockDb}
              className="py-3 px-3 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Database size={14} /> Load Sample Data
            </button>
          </div>
        </div>

        {/* LOG OUT */}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full bg-white rounded-3xl p-4 shadow-xs border border-slate-100 flex items-center justify-center gap-2 text-rose-600 font-bold text-sm hover:bg-rose-50 transition-colors"
        >
          <LogOut size={18} />
          Log Out
        </button>
      </div>

      {/* EDIT PROFILE MODAL */}
      {editProfileOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditProfileOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold text-slate-900">Account Settings</h3>
              <button
                type="button"
                onClick={() => setEditProfileOpen(false)}
                className="p-2 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <FieldGroup label="Full Name" icon={<UserIcon size={15} />}>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className={fieldInputCls}
                />
              </FieldGroup>

              <FieldGroup label="Email Address" icon={<Mail size={15} />}>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className={fieldInputCls}
                />
              </FieldGroup>

              <SelectField
                label="Default Payment Source"
                icon={<Wallet size={15} />}
                value={defaultAccountId}
                onChange={(e) => setDefaultAccountId(e.target.value)}
              >
                {db.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatINR(a.balance)})
                  </option>
                ))}
              </SelectField>

              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md shadow-indigo-600/20 transition-all"
              >
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MANAGE CATEGORIES MODAL */}
      {categoriesOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setCategoriesOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl max-h-[85vh] flex flex-col animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-extrabold text-slate-900">Categories</h3>
              <button
                type="button"
                onClick={() => setCategoriesOpen(false)}
                className="p-2 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddCategory} className="py-4 space-y-2.5 border-b border-slate-100">
              <FieldGroup label="New Category" icon={<Tag size={15} />}>
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="e.g., Fitness, Pets, Travel"
                  className={fieldInputCls}
                />
              </FieldGroup>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <SelectField
                    label="Type"
                    value={newCatType}
                    onChange={(e) => setNewCatType(e.target.value as 'expense' | 'income')}
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </SelectField>
                </div>
                <input
                  type="color"
                  value={newCatColor}
                  onChange={(e) => setNewCatColor(e.target.value)}
                  className="w-11 h-11 rounded-xl border-[1.5px] border-slate-200 cursor-pointer bg-white p-1 shrink-0"
                  title="Pick category color"
                />
                <button
                  type="submit"
                  className="h-11 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                >
                  <Plus size={14} /> Add
                </button>
              </div>
            </form>

            <div className="flex-1 overflow-y-auto pt-4 grid grid-cols-2 gap-2.5">
              {db.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-slate-50 border border-slate-100"
                >
                  <span
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${cat.color}18`, color: cat.color }}
                  >
                    <CategoryIcon name={cat.icon} size={15} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">{cat.name}</p>
                    <p className="text-[10px] uppercase font-bold text-slate-400">{cat.type}</p>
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
