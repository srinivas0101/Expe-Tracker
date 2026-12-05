import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  PieChart,
  ShieldCheck,
  User,
  WalletCards,
} from 'lucide-react';
import { FieldGroup, fieldInputCls } from '../Components/FormField';
import { useFinance } from '../context/useFinance';

const PHRASES = [
  'Track bank, cash & UPI balances.',
  'Split bills without skewing spend.',
  'Month-wise ledger & clear insights.',
  'Synced securely with TursoDB.',
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { login, register } = useFinance();

  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [phraseIndex, setPhraseIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);

  useEffect(() => {
    const currentPhrase = PHRASES[phraseIndex];
    if (charIndex < currentPhrase.length) {
      const timer = setTimeout(() => setCharIndex((prev) => prev + 1), 50);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      setCharIndex(0);
      setPhraseIndex((prev) => (prev + 1) % PHRASES.length);
    }, 2200);
    return () => clearTimeout(timer);
  }, [charIndex, phraseIndex]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isLogin) {
      if (!name.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isLogin) {
        await login(email.trim(), password);
      } else {
        await register(name.trim(), email.trim(), password);
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row bg-slate-50 font-sans">
      {/* MOBILE-FIRST TOP HERO BANNER */}
      <section className="lg:w-1/2 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white px-5 pt-9 pb-14 sm:px-10 lg:p-16 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-20 -right-20 w-72 h-72 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-16 w-72 h-72 bg-blue-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-lg mx-auto lg:mx-0 w-full">
          <div className="flex items-center justify-between mb-6 lg:mb-10">
            <div className="inline-flex items-center gap-2.5">
              <img
                src="/icon-192.png"
                alt="FinTrack"
                className="w-10 h-10 rounded-xl shadow-lg shadow-indigo-600/30 ring-1 ring-white/15 object-cover"
              />
              <div>
                <span className="text-lg font-extrabold tracking-tight block leading-none">
                  FinTrack
                </span>
                <span className="text-[10px] font-semibold text-indigo-300 uppercase tracking-wider">
                  Personal Finance
                </span>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-emerald-300">
              <ShieldCheck size={12} /> JWT Secured
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
            Your cash, bank &amp; expenses in one mobile app.
          </h1>

          <div className="h-6 mt-2.5 text-sm sm:text-base text-indigo-200 font-medium">
            <span>{PHRASES[phraseIndex].substring(0, charIndex)}</span>
            <span className="animate-pulse">|</span>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/10 text-xs font-semibold text-slate-100">
              <WalletCards size={13} className="text-emerald-300" /> Bank &amp; Cash
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/10 text-xs font-semibold text-slate-100">
              <PieChart size={13} className="text-sky-300" /> Month Ledger
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/10 text-xs font-semibold text-slate-100">
              <Lock size={13} className="text-amber-300" /> Offline + Cloud
            </span>
          </div>
        </div>
      </section>

      {/* MOBILE OVERLAPPING AUTH SHEET / DESKTOP PANEL */}
      <section className="flex-1 -mt-6 lg:mt-0 bg-white lg:bg-slate-50 rounded-t-3xl lg:rounded-none px-5 pt-6 pb-8 sm:px-8 lg:p-12 flex items-start lg:items-center justify-center relative z-20">
        <div className="w-full max-w-md lg:bg-white lg:rounded-2xl lg:shadow-xl lg:border lg:border-slate-200/80 lg:p-8">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl mb-5">
            <button
              type="button"
              onClick={() => {
                setIsLogin(true);
                setError('');
              }}
              className={`py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                isLogin ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setIsLogin(false);
                setError('');
              }}
              className={`py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                !isLogin ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Create Account
            </button>
          </div>

          <div className="mb-5">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {isLogin ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="text-slate-500 text-xs sm:text-sm mt-1">
              {isLogin
                ? 'Sign in to access your dashboard and live balances.'
                : 'Register to start tracking your personal finances.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {!isLogin && (
              <FieldGroup label="Full Name" icon={<User size={16} />}>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  required={!isLogin}
                  className={fieldInputCls}
                />
              </FieldGroup>
            )}

            <FieldGroup label="Email Address" icon={<Mail size={16} />}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className={fieldInputCls}
              />
            </FieldGroup>

            <FieldGroup
              label="Password"
              icon={<Lock size={16} />}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              }
            >
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
                className={fieldInputCls}
              />
            </FieldGroup>

            {!isLogin && (
              <FieldGroup label="Confirm Password" icon={<Lock size={16} />}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required={!isLogin}
                  className={fieldInputCls}
                />
              </FieldGroup>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-bold shadow-md shadow-indigo-600/20 flex items-center justify-center gap-2 active:scale-[0.99] transition-all mt-2"
            >
              {submitting ? (
                <span>{isLogin ? 'Signing in...' : 'Creating account...'}</span>
              ) : (
                <>
                  <span>{isLogin ? 'Sign In' : 'Create Account'}</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          {isLogin && (
            <p className="mt-5 pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
              New to FinTrack?{' '}
              <button
                type="button"
                onClick={() => {
                  setIsLogin(false);
                  setError('');
                }}
                className="font-bold text-indigo-600 hover:text-indigo-700"
              >
                Create an account
              </button>
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
