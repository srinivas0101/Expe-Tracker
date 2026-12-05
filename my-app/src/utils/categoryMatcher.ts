import type { Category, TransactionType } from '../types/finance';

const KEYWORD_RULES: Array<{ categoryId: string; keywords: string[] }> = [
  {
    categoryId: 'cat_food',
    keywords: [
      'coffee', 'tea', 'chai', 'cafe', 'starbucks', 'third wave', 'breakfast', 'lunch',
      'dinner', 'snack', 'swiggy', 'zomato', 'food', 'pizza', 'burger', 'biryani',
      'restaurant', 'hotel', 'bakery', 'ice cream', 'juice', 'meal', 'canteen', 'tiffin',
    ],
  },
  {
    categoryId: 'cat_groceries',
    keywords: [
      'grocery', 'groceries', 'dmart', 'd-mart', 'blinkit', 'zepto', 'instamart', 'bigbasket',
      'vegetable', 'veggies', 'fruit', 'fruits', 'milk', 'curd', 'bread', 'egg', 'eggs',
      'rice', 'mart', 'supermarket', 'kirana', 'ration', 'meat', 'fish', 'chicken',
    ],
  },
  {
    categoryId: 'cat_transport',
    keywords: [
      'uber', 'ola', 'rapido', 'auto', 'cab', 'taxi', 'metro', 'bus', 'train', 'irctc',
      'flight', 'indigo', 'petrol', 'diesel', 'fuel', 'shell', 'hp', 'bharat petroleum',
      'parking', 'toll', 'fastag', 'ticket', 'commute', 'bike', 'car', 'service',
    ],
  },
  {
    categoryId: 'cat_shopping',
    keywords: [
      'amazon', 'flipkart', 'myntra', 'ajio', 'nykaa', 'meesho', 'shopping', 'shirt',
      'jeans', 'shoes', 'sneakers', 'jacket', 'clothes', 'dress', 'watch', 'bag',
      'electronics', 'mobile', 'phone', 'laptop', 'gadget', 'gift', 'ikea', 'decathlon',
    ],
  },
  {
    categoryId: 'cat_bills',
    keywords: [
      'bill', 'bills', 'electricity', 'power', 'water', 'gas', 'cylinder', 'wifi',
      'broadband', 'internet', 'fiber', 'airtel', 'jio', 'vi', 'bsnl', 'recharge',
      'mobile bill', 'postpaid', 'dth', 'tata play', 'aws', 'cloud', 'subscription', 'emi',
    ],
  },
  {
    categoryId: 'cat_health',
    keywords: [
      'pharmacy', 'medical', 'medicine', 'apollo', 'medplus', 'pharmeasy', '1mg',
      'doctor', 'clinic', 'hospital', 'dentist', 'lab', 'test', 'checkup', 'health',
      'vitamin', 'tablet', 'gym', 'fitness', 'cult',
    ],
  },
  {
    categoryId: 'cat_entertainment',
    keywords: [
      'movie', 'pvr', 'inox', 'bookmyshow', 'imax', 'cinema', 'netflix', 'prime',
      'hotstar', 'spotify', 'youtube', 'game', 'gaming', 'steam', 'playstation',
      'concert', 'club', 'party', 'outing', 'trip', 'vacation',
    ],
  },
  {
    categoryId: 'cat_rent',
    keywords: [
      'rent', 'house', 'flat', 'apartment', 'pg', 'hostel', 'maintenance', 'society',
      'deposit', 'brokerage', 'maid', 'cook', 'plumber', 'electrician', 'repair',
    ],
  },
  {
    categoryId: 'cat_investment',
    keywords: [
      'sip', 'mutual fund', 'mf', 'zerodha', 'groww', 'upstox', 'kite', 'stock', 'stocks',
      'shares', 'nifty', 'etf', 'gold', 'ppf', 'nps', 'fd', 'rd', 'invest', 'investment',
      'crypto', 'lic', 'policy',
    ],
  },
  {
    categoryId: 'cat_friend',
    keywords: [
      'friend', 'sent to', 'gave to', 'rahul', 'amit', 'priya', 'brother', 'sister',
      'family', 'mom', 'dad', 'udhar', 'hand loan', 'friend transfer',
    ],
  },
  {
    categoryId: 'cat_salary',
    keywords: ['salary', 'payroll', 'stipend', 'paycheck', 'bonus', 'incentive', 'wages'],
  },
  {
    categoryId: 'cat_freelance',
    keywords: ['freelance', 'client', 'project', 'consulting', 'contract', 'invoice', 'gig'],
  },
  {
    categoryId: 'cat_dividend',
    keywords: ['interest', 'dividend', 'return', 'returns', 'mutual fund', 'fd', 'stock', 'profit'],
  },
  {
    categoryId: 'cat_refund',
    keywords: ['refund', 'cashback', 'reward', 'reimburse', 'reimbursement', 'settled', 'return'],
  },
];

export function detectCategoryFromTitle(
  title: string,
  type: TransactionType,
  categories: Category[]
): Category | undefined {
  if (type === 'transfer') return undefined;

  const clean = title.trim().toLowerCase();
  const validCategories = categories.filter((c) => c.type === type);
  if (validCategories.length === 0) return undefined;
  if (!clean) return undefined;

  // 1. Check direct match against user's category names (supports custom categories too)
  const nameMatch = validCategories.find((c) => clean.includes(c.name.toLowerCase()));
  if (nameMatch) return nameMatch;

  // 2. Check keyword rules
  for (const rule of KEYWORD_RULES) {
    const target = validCategories.find((c) => c.id === rule.categoryId);
    if (!target) continue;
    if (rule.keywords.some((kw) => clean.includes(kw))) {
      return target;
    }
  }

  return undefined;
}
