const express = require('express');
const { client, initDb, isRemoteTurso } = require('../db/client');
const { requireAuth, signToken } = require('../middleware/auth');
const store = require('../store/tursoStore');

const router = express.Router();

const VALID_TXN_TYPES = new Set(['expense', 'income', 'transfer']);
const VALID_ACC_TYPES = new Set(['bank', 'cash', 'wallet', 'card']);

// Lightweight in-memory auth rate limiter (20 requests / 15 min per IP)
const authAttempts = new Map();
function authRateLimit(req, res, next) {
  const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const entry = authAttempts.get(ip);

  if (!entry || now > entry.resetAt) {
    authAttempts.set(ip, { count: 1, resetAt: now + windowMs });
    return next();
  }
  if (entry.count >= 20) {
    return res.status(429).json({ error: 'Too many authentication attempts. Please try again later.' });
  }
  entry.count += 1;
  return next();
}

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// Public health check
router.get(
  '/health',
  asyncHandler(async (req, res) => {
    await initDb();
    await client.execute('SELECT 1');
    res.json({
      ok: true,
      database: isRemoteTurso ? 'turso' : 'local-libsql',
      timestamp: new Date().toISOString(),
    });
  })
);

// Public: Register new user & issue JWT
router.post(
  '/auth/register',
  authRateLimit,
  asyncHandler(async (req, res) => {
    if (String(process.env.DISABLE_SIGNUP || '').toLowerCase() === 'true') {
      return res.status(403).json({ error: 'New registrations are disabled on this server.' });
    }
    const { name, email, password } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Full name is required.' });
    }
    if (!email || !String(email).includes('@')) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const user = await store.registerUser({ name, email, password });
    const token = signToken(user);
    return res.status(201).json({ token, user });
  })
);

// Public: Login & issue JWT
router.post(
  '/auth/login',
  authRateLimit,
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await store.authenticateUser({ email, password });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.json({ token, user });
  })
);

// All routes below require a valid JWT Bearer token
router.use(requireAuth);

router.get(
  '/auth/me',
  asyncHandler(async (req, res) => {
    const user = await store.getUserById(req.user.id);
    if (!user) {
      return res.status(401).json({ error: 'User account not found.' });
    }
    return res.json({ user });
  })
);

router.get(
  '/db',
  asyncHandler(async (req, res) => {
    const db = await store.getFullDb(req.user.id);
    if (!db.user) {
      return res.status(401).json({ error: 'User session invalid.' });
    }
    return res.json(db);
  })
);

router.post(
  '/clear',
  asyncHandler(async (req, res) => {
    const clean = await store.clearAll(req.user.id);
    res.json(clean);
  })
);

router.post(
  '/reset',
  asyncHandler(async (req, res) => {
    const fresh = await store.resetAll(req.user.id);
    res.json(fresh);
  })
);

router.get(
  '/user',
  asyncHandler(async (req, res) => {
    const user = await store.getUserById(req.user.id);
    res.json(user);
  })
);

router.patch(
  '/user',
  asyncHandler(async (req, res) => {
    const user = await store.updateUser(req.user.id, req.body || {});
    res.json(user);
  })
);

// Accounts (Sources)
router.get(
  '/accounts',
  asyncHandler(async (req, res) => {
    await initDb();
    const accounts = await store.listAccounts(req.user.id);
    res.json(accounts);
  })
);

router.post(
  '/accounts',
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    if (!body.name || !VALID_ACC_TYPES.has(body.type)) {
      return res.status(400).json({ error: 'Valid account name and type are required.' });
    }
    const created = await store.createAccount(req.user.id, body);
    return res.status(201).json(created);
  })
);

router.patch(
  '/accounts/:id',
  asyncHandler(async (req, res) => {
    const updated = await store.updateAccount(req.user.id, req.params.id, req.body || {});
    if (!updated) {
      return res.status(404).json({ error: 'Account source not found.' });
    }
    return res.json(updated);
  })
);

router.delete(
  '/accounts/:id',
  asyncHandler(async (req, res) => {
    const deleted = await store.deleteAccount(req.user.id, req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Account source not found.' });
    }
    return res.json({ deletedId: req.params.id });
  })
);

// Transactions
router.get(
  '/transactions',
  asyncHandler(async (req, res) => {
    const { month, type, accountId } = req.query;
    const list = await store.listTransactions(req.user.id, { month, type, accountId });
    res.json(list);
  })
);

router.post(
  '/transactions',
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const amount = Number(body.amount);
    if (!VALID_TXN_TYPES.has(body.type) || !Number.isFinite(amount) || amount <= 0 || !body.accountId) {
      return res.status(400).json({ error: 'Valid type, positive amount, and accountId are required.' });
    }
    if (body.type === 'transfer' && (!body.toAccountId || body.toAccountId === body.accountId)) {
      return res.status(400).json({ error: 'Transfers require a distinct toAccountId.' });
    }

    const result = await store.createTransaction(req.user.id, body);
    return res.status(201).json(result);
  })
);

router.put(
  '/transactions/:id',
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const amount = Number(body.amount);
    if (!VALID_TXN_TYPES.has(body.type) || !Number.isFinite(amount) || amount <= 0 || !body.accountId) {
      return res.status(400).json({ error: 'Valid type, positive amount, and accountId are required.' });
    }

    const result = await store.updateTransaction(req.user.id, req.params.id, body);
    if (!result) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }
    return res.json(result);
  })
);

router.delete(
  '/transactions/:id',
  asyncHandler(async (req, res) => {
    const result = await store.deleteTransaction(req.user.id, req.params.id);
    if (!result) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }
    return res.json(result);
  })
);

// Categories
router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    const categories = await store.listCategories(req.user.id);
    res.json(categories);
  })
);

router.post(
  '/categories',
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    if (!body.name || (body.type !== 'expense' && body.type !== 'income')) {
      return res.status(400).json({ error: 'Category name and type (expense|income) are required.' });
    }
    const created = await store.createCategory(req.user.id, body);
    return res.status(201).json(created);
  })
);

// Budgets
router.get(
  '/budgets',
  asyncHandler(async (req, res) => {
    const budgets = await store.listBudgets(req.user.id);
    res.json(budgets);
  })
);

router.put(
  '/budgets',
  asyncHandler(async (req, res) => {
    const { categoryId, limit } = req.body || {};
    const numericLimit = Number(limit);
    if (!categoryId || !Number.isFinite(numericLimit) || numericLimit <= 0) {
      return res.status(400).json({ error: 'Valid categoryId and positive limit are required.' });
    }
    const result = await store.upsertBudget(req.user.id, categoryId, numericLimit);
    return res.status(result.created ? 201 : 200).json(result.budget);
  })
);

router.delete(
  '/budgets/:id',
  asyncHandler(async (req, res) => {
    await store.deleteBudget(req.user.id, req.params.id);
    res.json({ deletedId: req.params.id });
  })
);

// Splits
router.get(
  '/splits',
  asyncHandler(async (req, res) => {
    const splits = await store.listSplits(req.user.id);
    res.json(splits);
  })
);

router.post(
  '/splits',
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const amount = Number(body.amount);
    if (!body.name || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Valid name and positive amount are required.' });
    }
    const created = await store.createSplit(req.user.id, body);
    return res.status(201).json(created);
  })
);

router.post(
  '/splits/:id/settle',
  asyncHandler(async (req, res) => {
    const { accountId } = req.body || {};
    const result = await store.settleSplit(req.user.id, req.params.id, accountId);
    if (!result) {
      return res.status(404).json({ error: 'Split item not found.' });
    }
    return res.json(result);
  })
);

router.delete(
  '/splits/:id',
  asyncHandler(async (req, res) => {
    await store.deleteSplit(req.user.id, req.params.id);
    res.json({ deletedId: req.params.id });
  })
);

// Notifications
router.patch(
  '/notifications/:id/read',
  asyncHandler(async (req, res) => {
    await store.markNotificationRead(req.user.id, req.params.id);
    res.json({ ok: true });
  })
);

router.post(
  '/notifications/read-all',
  asyncHandler(async (req, res) => {
    await store.markAllNotificationsRead(req.user.id);
    res.json({ ok: true });
  })
);

module.exports = router;
