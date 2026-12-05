import type { AccountTheme, AccountType } from '../types/finance';

export function formatINR(amount: number, showSign = false): string {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(abs);

  if (!showSign) {
    return amount < 0 ? `-${formatted}` : formatted;
  }
  if (amount > 0) return `+${formatted}`;
  if (amount < 0) return `-${formatted}`;
  return formatted;
}

export function formatCompactINR(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2)}L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1)}K`;
  return `${sign}₹${abs}`;
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return 'No date';
  const today = new Date('2026-12-05T00:00:00');
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return dateStr;

  const diffDays = Math.round((today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';

  return target.toLocaleDateString('en-IN', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '';
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return dateStr;
  return target.toLocaleDateString('en-IN', {
    month: 'short',
    day: '2-digit',
  });
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7); // YYYY-MM
}

export function formatMonthLabel(monthKey: string): string {
  if (monthKey === 'all') return 'All Months';
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export function formatFullMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function formatDayHeading(dateStr: string): string {
  if (!dateStr) return 'No date';
  const today = new Date('2026-12-05T00:00:00');
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return dateStr;

  const shortDay = target.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  const diffDays = Math.round((today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return `Today, ${shortDay}`;
  if (diffDays === 1) return `Yesterday, ${shortDay}`;

  const weekday = target.toLocaleDateString('en-IN', { weekday: 'short' });
  return `${weekday}, ${shortDay}`;
}

export function getAccountTypeLabel(type: AccountType): string {
  switch (type) {
    case 'bank':
      return 'Bank Account';
    case 'cash':
      return 'Cash in Hand';
    case 'wallet':
      return 'UPI / Wallet';
    case 'card':
      return 'Credit Card';
  }
}

export function getAccountThemeGradient(theme: AccountTheme): string {
  switch (theme) {
    case 'blue':
      return 'from-blue-600 via-blue-700 to-indigo-800';
    case 'indigo':
      return 'from-indigo-600 via-indigo-700 to-violet-800';
    case 'emerald':
      return 'from-emerald-500 via-emerald-600 to-teal-700';
    case 'teal':
      return 'from-teal-500 via-teal-600 to-cyan-700';
    case 'violet':
      return 'from-violet-600 via-purple-600 to-fuchsia-700';
    case 'amber':
      return 'from-amber-500 via-orange-500 to-rose-600';
    case 'rose':
      return 'from-rose-500 via-rose-600 to-pink-700';
    case 'slate':
      return 'from-slate-800 via-slate-900 to-zinc-900';
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
