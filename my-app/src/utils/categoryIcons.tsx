import {
  Utensils,
  ShoppingBag,
  Car,
  Shirt,
  Zap,
  HeartPulse,
  Film,
  Home,
  CircleDot,
  Briefcase,
  Laptop,
  TrendingUp,
  RotateCcw,
  ArrowLeftRight,
  Landmark,
  Banknote,
  Smartphone,
  CreditCard,
  LineChart,
  Send,
} from 'lucide-react';
import type { AccountType } from '../types/finance';

export function CategoryIcon({ name, size = 20 }: { name?: string; size?: number }) {
  switch (name) {
    case 'utensils':
      return <Utensils size={size} />;
    case 'shopping-bag':
      return <ShoppingBag size={size} />;
    case 'car':
      return <Car size={size} />;
    case 'shirt':
      return <Shirt size={size} />;
    case 'zap':
      return <Zap size={size} />;
    case 'heart-pulse':
      return <HeartPulse size={size} />;
    case 'film':
      return <Film size={size} />;
    case 'home':
      return <Home size={size} />;
    case 'briefcase':
      return <Briefcase size={size} />;
    case 'laptop':
      return <Laptop size={size} />;
    case 'trending-up':
      return <TrendingUp size={size} />;
    case 'rotate-ccw':
      return <RotateCcw size={size} />;
    case 'line-chart':
      return <LineChart size={size} />;
    case 'send':
      return <Send size={size} />;
    case 'transfer':
      return <ArrowLeftRight size={size} />;
    default:
      return <CircleDot size={size} />;
  }
}

export function AccountTypeIcon({ type, size = 20 }: { type: AccountType; size?: number }) {
  switch (type) {
    case 'bank':
      return <Landmark size={size} />;
    case 'cash':
      return <Banknote size={size} />;
    case 'wallet':
      return <Smartphone size={size} />;
    case 'card':
      return <CreditCard size={size} />;
  }
}
