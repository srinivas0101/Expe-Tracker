import { useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Home,
  Info,
  PieChart,
  Plus,
  ReceiptText,
  RefreshCw,
  User,
  WalletCards,
  WifiOff,
  X,
} from 'lucide-react';
import { useFinance } from '../context/useFinance';
import { formatINR } from '../utils/formatters';
import AccountModal from './AccountModal';
import LoadingScreen from './LoadingScreen';
import QuickAddModal from './QuickAddModal';

interface AppLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  mobileHeader?: ReactNode;
}

const PULL_THRESHOLD = 64;

export default function AppLayout({ title, subtitle, children, mobileHeader }: AppLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    db,
    apiConnected,
    isOnline,
    pendingSyncCount,
    isLoading,
    refreshDb,
    totalBalance,
    unreadNotificationsCount,
    notificationsOpen,
    setNotificationsOpen,
    markNotificationRead,
    markAllNotificationsRead,
    openQuickAdd,
    toast,
    showToast,
  } = useFinance();

  // Pull-to-refresh state
  const mainRef = useRef<HTMLElement | null>(null);
  const touchStartY = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [pullRefreshing, setPullRefreshing] = useState(false);

  // Device notification permission state
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  const handleTouchStart = (e: React.TouchEvent) => {
    if (pullRefreshing) return;
    if (mainRef.current && mainRef.current.scrollTop <= 0) {
      touchStartY.current = e.touches[0].clientY;
    } else {
      touchStartY.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current == null || pullRefreshing) return;
    if (mainRef.current && mainRef.current.scrollTop > 0) {
      touchStartY.current = null;
      setPullDistance(0);
      return;
    }
    const delta = e.touches[0].clientY - touchStartY.current;
    if (delta > 0) {
      setPullDistance(Math.min(delta * 0.45, 88));
    } else {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = async () => {
    if (touchStartY.current == null) return;
    touchStartY.current = null;

    if (pullDistance >= PULL_THRESHOLD && !pullRefreshing) {
      setPullRefreshing(true);
      setPullDistance(52);
      await refreshDb();
      setPullRefreshing(false);
    }
    setPullDistance(0);
  };

  const handleEnableDeviceAlerts = async () => {
    if (!('Notification' in window)) {
      showToast('Device alerts not supported in this browser', 'info');
      return;
    }
    const result = await Notification.requestPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      showToast('Mobile alerts enabled');
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            await reg.showNotification('FinTrack Alerts Active', {
              body: 'You will receive balance & budget updates on this device.',
              icon: '/app-icon.svg',
            });
            return;
          }
        }
        new Notification('FinTrack Alerts Active', {
          body: 'You will receive balance & budget updates on this device.',
        });
      } catch {
        // Ignore if notification constructor restricted
      }
    } else if (result === 'denied') {
      showToast('Notifications blocked in browser settings', 'info');
    }
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: <Home size={22} /> },
    { to: '/sources', label: 'Sources & Cash', icon: <WalletCards size={22} /> },
    { to: '/history', label: 'Transactions', icon: <ReceiptText size={22} /> },
    { to: '/stats', label: 'Analytics', icon: <PieChart size={22} /> },
    { to: '/profile', label: 'Profile', icon: <User size={22} /> },
  ];

  if (isLoading && !apiConnected && db.accounts.length === 0 && db.transactions.length === 0) {
    return <LoadingScreen message="Loading your data from TursoDB..." />;
  }

  return (
    <div className="flex h-screen bg-slate-50 font-sans overflow-hidden">
      {/* DESKTOP LEFT SIDEBAR */}
      <aside className="hidden lg:flex flex-col w-64 bg-white border-r border-slate-100 px-5 py-7 shrink-0 z-20">
        <Link to="/dashboard" className="flex items-center gap-3 px-2 mb-8">
          <img
            src="/icon-192.png"
            alt="FinTrack"
            className="w-10 h-10 rounded-xl shadow-md shadow-indigo-600/20 object-cover"
          />
          <div>
            <span className="text-xl font-extrabold text-slate-900 tracking-tight block leading-none">
              FinTrack
            </span>
            <span className="text-[11px] font-semibold text-slate-400">Personal Finance</span>
          </div>
        </Link>

        <nav className="flex flex-col gap-1.5 flex-1">
          {navItems.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 px-4 py-3 rounded-2xl transition-all font-bold text-sm ${
                  active
                    ? 'bg-indigo-50 text-indigo-600'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 p-4 rounded-3xl bg-slate-900 text-white">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
            Total Balance
          </p>
          <p className="text-xl font-extrabold mt-1 tabular-nums">{formatINR(totalBalance)}</p>
          <button
            type="button"
            onClick={() => openQuickAdd('expense')}
            className="mt-4 w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus size={16} strokeWidth={2.5} /> Quick Record
          </button>
        </div>
      </aside>

      {/* MAIN SCROLLABLE AREA WITH PULL-TO-REFRESH */}
      <main
        ref={mainRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={() => void handleTouchEnd()}
        className="flex-1 overflow-y-auto pb-28 lg:pb-8 relative overscroll-y-contain"
      >
        {/* MOBILE PULL-TO-REFRESH INDICATOR */}
        {(pullDistance > 8 || pullRefreshing) && (
          <div
            className="lg:hidden flex items-center justify-center overflow-hidden transition-all duration-150 bg-slate-100/80"
            style={{ height: pullRefreshing ? 52 : pullDistance }}
          >
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 shadow-xs text-xs font-bold text-indigo-600">
              <RefreshCw
                size={14}
                className={pullRefreshing ? 'animate-spin' : ''}
                style={
                  !pullRefreshing
                    ? { transform: `rotate(${Math.round(pullDistance * 4)}deg)` }
                    : undefined
                }
              />
              <span>
                {pullRefreshing
                  ? 'Refreshing...'
                  : pullDistance >= PULL_THRESHOLD
                    ? 'Release to refresh'
                    : 'Pull to refresh'}
              </span>
            </div>
          </div>
        )}

        {/* DESKTOP TOP HEADER */}
        <header className="hidden lg:flex justify-between items-center px-10 py-5 bg-slate-50/85 backdrop-blur-md sticky top-0 z-30 border-b border-slate-100">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{title}</h1>
            {subtitle && <p className="text-slate-500 font-medium text-sm mt-0.5">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => void refreshDb()}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1.5 transition-colors ${
                apiConnected
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}
              title="Refresh data from backend"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  apiConnected ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {isLoading
                ? 'Syncing...'
                : !isOnline || !apiConnected
                  ? pendingSyncCount > 0
                    ? `Offline (${pendingSyncCount} pending)`
                    : 'Offline Mode'
                  : 'TursoDB Live'}
              <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={() => openQuickAdd('expense')}
              className="px-4 py-2.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center gap-2 shadow-md shadow-indigo-600/20 transition-all"
            >
              <Plus size={18} strokeWidth={2.5} /> Add Record
            </button>
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 relative transition-colors"
              aria-label="Notifications"
            >
              <Bell size={19} />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white" />
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-sm border-2 border-white shadow-sm hover:scale-105 transition-transform"
              title="Open Profile"
            >
              {db.user.initials}
            </button>
          </div>
        </header>

        {/* MOBILE TOP HEADER */}
        {mobileHeader ? (
          <div className="lg:hidden">{mobileHeader}</div>
        ) : (
          <header className="lg:hidden flex items-center justify-between px-5 pt-5 pb-3 bg-slate-50/90 backdrop-blur-md sticky top-0 z-30">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">{title}</h1>
              {subtitle && <p className="text-xs text-slate-500 font-medium">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void refreshDb()}
                className="w-9 h-9 rounded-full border border-slate-200 bg-white flex items-center justify-center text-slate-600 shadow-xs"
                aria-label="Refresh data"
              >
                <RefreshCw size={16} className={isLoading ? 'animate-spin text-indigo-600' : ''} />
              </button>
              <button
                type="button"
                onClick={() => setNotificationsOpen(true)}
                className="w-9 h-9 rounded-full border border-slate-200 bg-white flex items-center justify-center text-slate-600 shadow-xs relative"
                aria-label="Notifications"
              >
                <Bell size={17} />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-1.5 right-2 w-2 h-2 bg-rose-500 rounded-full" />
                )}
              </button>
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="w-9 h-9 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-sm"
                aria-label="Profile"
              >
                {db.user.initials}
              </button>
            </div>
          </header>
        )}

        {/* PAGE BODY */}
        <div className="px-4 sm:px-6 lg:px-10 py-3 lg:py-6 max-w-7xl mx-auto">
          {(!isOnline || !apiConnected) && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <WifiOff size={15} className="text-amber-700 shrink-0" />
                <p className="text-xs font-bold text-amber-800 truncate">
                  {pendingSyncCount > 0
                    ? `Offline mode • ${pendingSyncCount} ${pendingSyncCount === 1 ? 'change' : 'changes'} waiting to sync`
                    : 'Offline mode • changes saved locally and auto-sync when online'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void refreshDb()}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold flex items-center gap-1"
              >
                <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} /> Sync
              </button>
            </div>
          )}
          {children}
        </div>
      </main>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="lg:hidden fixed bottom-0 left-0 w-full bg-white/95 backdrop-blur-md border-t border-slate-100 px-3 pt-1.5 pb-safe flex justify-around items-center z-40 rounded-t-3xl shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.08)]">
        <MobileNavItem
          to="/dashboard"
          active={location.pathname === '/dashboard'}
          icon={<Home size={22} />}
          label="Home"
        />
        <MobileNavItem
          to="/sources"
          active={location.pathname === '/sources'}
          icon={<WalletCards size={22} />}
          label="Sources"
        />

        <div className="relative -top-5">
          <button
            type="button"
            onClick={() => openQuickAdd('expense')}
            aria-label="Add expense, income, or transfer"
            className="w-14 h-14 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-lg shadow-indigo-600/35 flex items-center justify-center active:scale-95 transition-transform border-[5px] border-slate-50"
          >
            <Plus size={26} strokeWidth={2.8} />
          </button>
        </div>

        <MobileNavItem
          to="/history"
          active={location.pathname === '/history'}
          icon={<ReceiptText size={22} />}
          label="History"
        />
        <MobileNavItem
          to="/stats"
          active={location.pathname === '/stats'}
          icon={<PieChart size={22} />}
          label="Stats"
        />
      </nav>

      {/* MOBILE-FIRST & DESKTOP NOTIFICATIONS CENTER */}
      {notificationsOpen && (
        <div
          className="fixed inset-0 z-50 bg-white sm:bg-slate-900/45 sm:backdrop-blur-xs flex justify-end animate-fade-in"
          onClick={() => setNotificationsOpen(false)}
        >
          <div
            className="w-full h-[100dvh] sm:h-full sm:max-w-sm bg-white sm:shadow-2xl flex flex-col animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  className="sm:hidden p-1.5 -ml-1 rounded-lg text-slate-700 hover:bg-slate-100"
                  aria-label="Back"
                >
                  <ArrowLeft size={20} />
                </button>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    Notifications
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {unreadNotificationsCount} unread alerts
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {unreadNotificationsCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50"
                  >
                    <CheckCheck size={14} /> Mark all
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  className="hidden sm:flex p-2 rounded-lg text-slate-400 hover:bg-slate-100"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Mobile Device Notification Permission Card */}
            <div className="px-4 sm:px-6 pt-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                    <BellRing size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800">Mobile Alerts</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {notifPermission === 'granted'
                        ? 'Enabled on this device'
                        : notifPermission === 'denied'
                          ? 'Blocked in browser settings'
                          : 'Get instant alerts on your phone'}
                    </p>
                  </div>
                </div>
                {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={() => void handleEnableDeviceAlerts()}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-bold"
                  >
                    Enable
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-2.5">
              {db.notifications.length === 0 ? (
                <div className="py-16 text-center">
                  <div className="w-12 h-12 mx-auto rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                    <Bell size={20} />
                  </div>
                  <p className="text-sm font-bold text-slate-700">All caught up</p>
                  <p className="text-xs text-slate-400 mt-1">No notifications yet.</p>
                </div>
              ) : (
                db.notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 ${
                      n.read
                        ? 'bg-slate-50/70 border-slate-100 text-slate-600'
                        : 'bg-indigo-50/50 border-indigo-200/70 text-slate-900'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        n.type === 'success'
                          ? 'bg-emerald-100 text-emerald-600'
                          : n.type === 'warning'
                            ? 'bg-amber-100 text-amber-600'
                            : 'bg-sky-100 text-sky-600'
                      }`}
                    >
                      {n.type === 'success' ? (
                        <CheckCircle2 size={16} />
                      ) : n.type === 'warning' ? (
                        <AlertTriangle size={16} />
                      ) : (
                        <Info size={16} />
                      )}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="text-xs sm:text-sm font-bold truncate">{n.title}</span>
                        {!n.read && (
                          <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500 leading-relaxed">{n.message}</p>
                      <p className="text-[11px] text-slate-400 font-medium mt-1.5">{n.time}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* GLOBAL MODALS */}
      <QuickAddModal />
      <AccountModal />

      {/* TOAST FEEDBACK */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-full bg-slate-900 text-white text-xs sm:text-sm font-bold shadow-xl flex items-center gap-2 animate-slide-up">
          <span
            className={`w-2 h-2 rounded-full ${
              toast.variant === 'error'
                ? 'bg-rose-400'
                : toast.variant === 'info'
                  ? 'bg-sky-400'
                  : 'bg-emerald-400'
            }`}
          />
          {toast.message}
        </div>
      )}
    </div>
  );
}

function MobileNavItem({
  active,
  icon,
  label,
  to,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  to: string;
}) {
  return (
    <Link
      to={to}
      className={`flex flex-col items-center gap-1 min-w-[3.4rem] py-1.5 transition-colors ${
        active ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'
      }`}
    >
      {icon}
      <span className="text-[10px] font-bold tracking-wide">{label}</span>
    </Link>
  );
}
