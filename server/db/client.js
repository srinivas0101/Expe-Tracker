const fs = require('fs');
const os = require('os');
const path = require('path');
const bcrypt = require('bcryptjs');
const { createClient } = require('@libsql/client');

const DATA_DIR = path.join(__dirname, '..', 'data');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');
const SEED_PATH = path.join(DATA_DIR, 'seed.json');

const DEFAULT_LOCAL_DB = process.env.VERCEL
  ? `file:${path.join(os.tmpdir(), 'turso-local.db').replace(/\\/g, '/')}`
  : `file:${path.join(DATA_DIR, 'turso-local.db').replace(/\\/g, '/')}`;
const dbUrl = (process.env.TURSO_DATABASE_URL || '').trim() || DEFAULT_LOCAL_DB;
const authToken = (process.env.TURSO_AUTH_TOKEN || '').trim() || undefined;

if (process.env.VERCEL && !process.env.TURSO_DATABASE_URL) {
  console.warn('[FinTrack Server] WARNING: TURSO_DATABASE_URL is not set on Vercel. Using ephemeral /tmp SQLite.');
}

if (!process.env.VERCEL && !fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const client = createClient({
  url: dbUrl,
  authToken,
});

const isRemoteTurso = dbUrl.startsWith('libsql://') || dbUrl.startsWith('https://');

let initPromise = null;

function readSeedFile() {
  const raw = fs.readFileSync(SEED_PATH, 'utf8');
  return JSON.parse(raw);
}

async function seedBaseData(tx) {
  const seed = readSeedFile();
  const user = seed.user;
  const isProd = Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production');
  // In production/Vercel, never seed a default loginable password; user creates their own account.
  const initialPasswordHash = isProd ? null : bcrypt.hashSync('password123', 10);

  await tx.execute({
    sql: `INSERT INTO users (id, name, email, password_hash, initials, currency, plan, default_account_id)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      user.id,
      user.name,
      isProd ? 'system@fintrack.local' : user.email,
      initialPasswordHash,
      user.initials,
      user.currency || 'INR',
      user.plan || 'Personal Pro',
      null,
    ],
  });

  for (const cat of seed.categories || []) {
    await tx.execute({
      sql: `INSERT INTO categories (id, user_id, name, type, icon, color)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [cat.id, user.id, cat.name, cat.type, cat.icon || 'circle-dot', cat.color || '#64748b'],
    });
  }
}

async function seedDemoDataForUser(tx, userId) {
  const seed = readSeedFile();
  const isDefaultUser = userId === seed.user.id;
  const prefix = isDefaultUser ? '' : `${userId}_`;

  for (const acc of seed.accounts || []) {
    await tx.execute({
      sql: `INSERT OR IGNORE INTO accounts (id, user_id, name, type, institution, last4, balance, credit_limit, theme, include_in_total)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        prefix + acc.id,
        userId,
        acc.name,
        acc.type,
        acc.institution,
        acc.last4,
        acc.balance,
        acc.creditLimit ?? null,
        acc.theme || 'blue',
        acc.includeInTotal === false ? 0 : 1,
      ],
    });
  }

  for (const txn of seed.transactions || []) {
    await tx.execute({
      sql: `INSERT OR IGNORE INTO transactions
              (id, user_id, title, amount, paid_amount, split_count, type, category_id, account_id, to_account_id, date, time, repeat, note)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        prefix + txn.id,
        userId,
        txn.title,
        txn.amount,
        txn.paidAmount ?? null,
        txn.splitCount ?? null,
        txn.type,
        txn.categoryId,
        prefix + txn.accountId,
        txn.toAccountId ? prefix + txn.toAccountId : null,
        txn.date,
        txn.time || '00:00',
        txn.repeat ?? null,
        txn.note ?? null,
      ],
    });
  }

  for (const b of seed.budgets || []) {
    await tx.execute({
      sql: `INSERT OR IGNORE INTO budgets (id, user_id, category_id, limit_amount)
            VALUES (?, ?, ?, ?)`,
      args: [prefix + b.id, userId, b.categoryId, b.limit],
    });
  }

  for (const s of seed.splits || []) {
    await tx.execute({
      sql: `INSERT OR IGNORE INTO splits (id, user_id, name, amount, status, date, note, settled)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [prefix + s.id, userId, s.name, s.amount, s.status, s.date, s.note ?? null, s.settled ? 1 : 0],
    });
  }

  for (const n of seed.notifications || []) {
    await tx.execute({
      sql: `INSERT OR IGNORE INTO notifications (id, user_id, title, message, time, read, type)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [prefix + n.id, userId, n.title, n.message, n.time, n.read ? 1 : 0, n.type || 'info'],
    });
  }
}

async function initDb() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
    await client.execute('PRAGMA foreign_keys = ON');

    // Safe migration if users table already existed without password_hash
    try {
      await client.execute('ALTER TABLE users ADD COLUMN password_hash TEXT');
    } catch {
      // Column already exists or table not created yet
    }

    await client.executeMultiple(schemaSql);

    const userCountRes = await client.execute('SELECT COUNT(*) AS count FROM users');
    const userCount = Number(userCountRes.rows[0]?.count ?? 0);

    if (userCount === 0) {
      const tx = await client.transaction('write');
      try {
        await seedBaseData(tx);
        await tx.commit();
      } catch (err) {
        await tx.rollback();
        throw err;
      }
    } else if (!process.env.VERCEL && process.env.NODE_ENV !== 'production') {
      // Backfill password hash for local dev seeded user if missing
      const seedUser = await client.execute({
        sql: 'SELECT id, password_hash FROM users WHERE password_hash IS NULL LIMIT 1',
        args: [],
      });
      if (seedUser.rows.length > 0) {
        const hash = bcrypt.hashSync('password123', 10);
        await client.execute({
          sql: 'UPDATE users SET password_hash = ? WHERE password_hash IS NULL',
          args: [hash],
        });
      }
    }
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

async function clearAllDataForUser(userId) {
  await initDb();
  const tx = await client.transaction('write');
  try {
    await tx.execute({ sql: 'DELETE FROM notifications WHERE user_id = ?', args: [userId] });
    await tx.execute({ sql: 'DELETE FROM splits WHERE user_id = ?', args: [userId] });
    await tx.execute({ sql: 'DELETE FROM budgets WHERE user_id = ?', args: [userId] });
    await tx.execute({ sql: 'DELETE FROM transactions WHERE user_id = ?', args: [userId] });
    await tx.execute({ sql: 'DELETE FROM accounts WHERE user_id = ?', args: [userId] });
    await tx.execute({ sql: 'UPDATE users SET default_account_id = NULL WHERE id = ?', args: [userId] });
    await tx.commit();
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function resetDbToDemoForUser(userId) {
  await clearAllDataForUser(userId);
  const tx = await client.transaction('write');
  try {
    await seedDemoDataForUser(tx, userId);
    await tx.commit();
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

module.exports = {
  client,
  dbUrl,
  isRemoteTurso,
  initDb,
  clearAllDataForUser,
  resetDbToDemoForUser,
};
