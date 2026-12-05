const bcrypt = require('bcryptjs');
const {
  client,
  initDb,
  clearAllDataForUser,
  resetDbToDemoForUser,
} = require('../db/client');

const DEFAULT_USER_ID = 'usr_1';

function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    initials: row.initials,
    currency: row.currency,
    plan: row.plan,
    defaultAccountId: row.default_account_id || '',
  };
}

function mapAccount(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    institution: row.institution,
    last4: row.last4,
    balance: Number(row.balance),
    creditLimit: row.credit_limit != null ? Number(row.credit_limit) : undefined,
    theme: row.theme,
    includeInTotal: Boolean(row.include_in_total),
  };
}

function mapCategory(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    icon: row.icon,
    color: row.color,
  };
}

function mapTransaction(row) {
  return {
    id: row.id,
    title: row.title,
    amount: Number(row.amount),
    paidAmount: row.paid_amount != null ? Number(row.paid_amount) : undefined,
    splitCount: row.split_count != null ? Number(row.split_count) : undefined,
    type: row.type,
    categoryId: row.category_id,
    accountId: row.account_id || '',
    toAccountId: row.to_account_id || undefined,
    date: row.date,
    time: row.time,
    repeat: row.repeat || undefined,
    note: row.note || undefined,
  };
}

function mapBudget(row) {
  return {
    id: row.id,
    categoryId: row.category_id,
    limit: Number(row.limit_amount),
  };
}

function mapSplit(row) {
  return {
    id: row.id,
    name: row.name,
    amount: Number(row.amount),
    status: row.status,
    date: row.date,
    note: row.note || undefined,
    settled: Boolean(row.settled),
  };
}

function mapNotification(row) {
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    time: row.time,
    read: Boolean(row.read),
    type: row.type,
  };
}

async function applyBalanceDeltaInTx(tx, userId, txn, direction) {
  const spendShare = Math.abs(Number(txn.amount) || 0) * direction;
  const bankDebit =
    Math.abs(Number(txn.paidAmount != null ? txn.paidAmount : txn.amount) || 0) * direction;

  if (txn.type === 'expense' && txn.accountId) {
    await tx.execute({
      sql: 'UPDATE accounts SET balance = balance - ? WHERE id = ? AND user_id = ?',
      args: [bankDebit, txn.accountId, userId],
    });
  } else if (txn.type === 'income' && txn.accountId) {
    await tx.execute({
      sql: 'UPDATE accounts SET balance = balance + ? WHERE id = ? AND user_id = ?',
      args: [spendShare, txn.accountId, userId],
    });
  } else if (txn.type === 'transfer') {
    if (txn.accountId) {
      await tx.execute({
        sql: 'UPDATE accounts SET balance = balance - ? WHERE id = ? AND user_id = ?',
        args: [spendShare, txn.accountId, userId],
      });
    }
    if (txn.toAccountId) {
      await tx.execute({
        sql: 'UPDATE accounts SET balance = balance + ? WHERE id = ? AND user_id = ?',
        args: [spendShare, txn.toAccountId, userId],
      });
    }
  }
}

async function listAccounts(userId, executor = client) {
  const res = await executor.execute({
    sql: 'SELECT * FROM accounts WHERE user_id = ? ORDER BY created_at ASC, rowid ASC',
    args: [userId],
  });
  return res.rows.map(mapAccount);
}

async function getUserById(userId) {
  await initDb();
  const res = await client.execute({
    sql: 'SELECT * FROM users WHERE id = ?',
    args: [userId],
  });
  return mapUser(res.rows[0]);
}

async function registerUser({ name, email, password }) {
  await initDb();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim();

  const existing = await client.execute({
    sql: 'SELECT id FROM users WHERE LOWER(email) = ?',
    args: [cleanEmail],
  });
  if (existing.rows.length > 0) {
    const err = new Error('An account with this email already exists.');
    err.status = 409;
    throw err;
  }

  const id = 'usr_' + Date.now();
  const passwordHash = await bcrypt.hash(String(password), 10);
  const initials = getInitials(cleanName);

  await client.execute({
    sql: `INSERT INTO users (id, name, email, password_hash, initials, currency, plan, default_account_id)
          VALUES (?, ?, ?, ?, ?, 'INR', 'Personal Pro', NULL)`,
    args: [id, cleanName, cleanEmail, passwordHash, initials],
  });

  return getUserById(id);
}

async function authenticateUser({ email, password }) {
  await initDb();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const res = await client.execute({
    sql: 'SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1',
    args: [cleanEmail],
  });

  if (res.rows.length === 0) {
    return null;
  }

  const row = res.rows[0];
  const valid = row.password_hash
    ? await bcrypt.compare(String(password || ''), String(row.password_hash))
    : false;

  if (!valid) return null;
  return mapUser(row);
}

async function getFullDb(userId) {
  await initDb();
  const [usersRes, accountsRes, catsRes, txnsRes, budgetsRes, splitsRes, notifsRes] =
    await Promise.all([
      client.execute({ sql: 'SELECT * FROM users WHERE id = ?', args: [userId] }),
      client.execute({
        sql: 'SELECT * FROM accounts WHERE user_id = ? ORDER BY created_at ASC, rowid ASC',
        args: [userId],
      }),
      client.execute({
        sql: 'SELECT * FROM categories WHERE user_id = ? OR user_id = ? ORDER BY rowid ASC',
        args: [DEFAULT_USER_ID, userId],
      }),
      client.execute({
        sql: 'SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC, time DESC, rowid DESC',
        args: [userId],
      }),
      client.execute({
        sql: 'SELECT * FROM budgets WHERE user_id = ? ORDER BY rowid ASC',
        args: [userId],
      }),
      client.execute({
        sql: 'SELECT * FROM splits WHERE user_id = ? ORDER BY date DESC, rowid DESC',
        args: [userId],
      }),
      client.execute({
        sql: 'SELECT * FROM notifications WHERE user_id = ? ORDER BY rowid ASC',
        args: [userId],
      }),
    ]);

  return {
    user: mapUser(usersRes.rows[0]),
    accounts: accountsRes.rows.map(mapAccount),
    categories: catsRes.rows.map(mapCategory),
    transactions: txnsRes.rows.map(mapTransaction),
    budgets: budgetsRes.rows.map(mapBudget),
    splits: splitsRes.rows.map(mapSplit),
    notifications: notifsRes.rows.map(mapNotification),
  };
}

async function updateUser(userId, updates) {
  await initDb();
  const res = await client.execute({ sql: 'SELECT * FROM users WHERE id = ?', args: [userId] });
  if (res.rows.length === 0) return null;
  const current = res.rows[0];

  const nextName =
    updates.name != null && String(updates.name).trim()
      ? String(updates.name).trim()
      : current.name;
  const nextEmail =
    updates.email != null && String(updates.email).trim()
      ? String(updates.email).trim().toLowerCase()
      : current.email;
  const nextDefaultAcc =
    updates.defaultAccountId !== undefined ? updates.defaultAccountId : current.default_account_id;
  const initials = getInitials(nextName);

  await client.execute({
    sql: 'UPDATE users SET name = ?, email = ?, initials = ?, default_account_id = ? WHERE id = ?',
    args: [nextName, nextEmail, initials, nextDefaultAcc || null, userId],
  });

  return getUserById(userId);
}

async function createAccount(userId, body) {
  await initDb();
  const id = 'acc_' + Date.now();
  const creditLimit = body.type === 'card' ? Number(body.creditLimit) || 100000 : null;
  const includeInTotal = body.includeInTotal === false ? 0 : 1;

  await client.execute({
    sql: `INSERT INTO accounts (id, user_id, name, type, institution, last4, balance, credit_limit, theme, include_in_total)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      userId,
      String(body.name).trim(),
      body.type,
      String(body.institution || body.type).trim(),
      String(body.last4 || body.type.toUpperCase()).trim(),
      Number(body.balance) || 0,
      creditLimit,
      body.theme || 'blue',
      includeInTotal,
    ],
  });

  const res = await client.execute({
    sql: 'SELECT * FROM accounts WHERE id = ? AND user_id = ?',
    args: [id, userId],
  });
  return mapAccount(res.rows[0]);
}

async function updateAccount(userId, id, updates) {
  await initDb();
  const existingRes = await client.execute({
    sql: 'SELECT * FROM accounts WHERE id = ? AND user_id = ?',
    args: [id, userId],
  });
  if (existingRes.rows.length === 0) return null;
  const current = existingRes.rows[0];

  await client.execute({
    sql: `UPDATE accounts
          SET name = ?, type = ?, institution = ?, last4 = ?, balance = ?, credit_limit = ?, theme = ?, include_in_total = ?
          WHERE id = ? AND user_id = ?`,
    args: [
      updates.name != null ? String(updates.name).trim() : current.name,
      updates.type || current.type,
      updates.institution != null ? String(updates.institution).trim() : current.institution,
      updates.last4 != null ? String(updates.last4).trim() : current.last4,
      updates.balance != null ? Number(updates.balance) : Number(current.balance),
      updates.creditLimit !== undefined
        ? updates.creditLimit != null
          ? Number(updates.creditLimit)
          : null
        : current.credit_limit,
      updates.theme || current.theme,
      updates.includeInTotal !== undefined
        ? updates.includeInTotal
          ? 1
          : 0
        : current.include_in_total,
      id,
      userId,
    ],
  });

  const updatedRes = await client.execute({
    sql: 'SELECT * FROM accounts WHERE id = ? AND user_id = ?',
    args: [id, userId],
  });
  return mapAccount(updatedRes.rows[0]);
}

async function deleteAccount(userId, id) {
  await initDb();
  const res = await client.execute({
    sql: 'DELETE FROM accounts WHERE id = ? AND user_id = ?',
    args: [id, userId],
  });
  return res.rowsAffected > 0;
}

async function listTransactions(userId, { month, type, accountId } = {}) {
  await initDb();
  const where = ['user_id = ?'];
  const args = [userId];

  if (month) {
    where.push('date LIKE ?');
    args.push(`${month}%`);
  }
  if (type) {
    where.push('type = ?');
    args.push(type);
  }
  if (accountId) {
    where.push('(account_id = ? OR to_account_id = ?)');
    args.push(accountId, accountId);
  }

  const sql = `SELECT * FROM transactions WHERE ${where.join(' AND ')} ORDER BY date DESC, time DESC, rowid DESC`;
  const res = await client.execute({ sql, args });
  return res.rows.map(mapTransaction);
}

async function createTransaction(userId, body) {
  await initDb();
  const id = 'txn_' + Date.now();
  const txnData = {
    id,
    title: String(body.title || 'Transaction').trim(),
    amount: Number(body.amount),
    paidAmount: body.paidAmount != null ? Number(body.paidAmount) : null,
    splitCount: body.splitCount != null ? Number(body.splitCount) : null,
    type: body.type,
    categoryId: body.categoryId || 'cat_other_exp',
    accountId: body.accountId,
    toAccountId: body.type === 'transfer' ? body.toAccountId : null,
    date: body.date || new Date().toISOString().slice(0, 10),
    time: body.time || new Date().toTimeString().slice(0, 5),
    repeat: body.repeat && body.repeat !== 'none' ? body.repeat : null,
    note: body.note ? String(body.note).trim() : null,
  };

  const tx = await client.transaction('write');
  try {
    await tx.execute({
      sql: `INSERT INTO transactions
              (id, user_id, title, amount, paid_amount, split_count, type, category_id, account_id, to_account_id, date, time, repeat, note)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        txnData.id,
        userId,
        txnData.title,
        txnData.amount,
        txnData.paidAmount,
        txnData.splitCount,
        txnData.type,
        txnData.categoryId,
        txnData.accountId,
        txnData.toAccountId,
        txnData.date,
        txnData.time,
        txnData.repeat,
        txnData.note,
      ],
    });
    await applyBalanceDeltaInTx(tx, userId, txnData, 1);
    const createdRes = await tx.execute({
      sql: 'SELECT * FROM transactions WHERE id = ? AND user_id = ?',
      args: [id, userId],
    });
    const accounts = await listAccounts(userId, tx);
    await tx.commit();

    return {
      transaction: mapTransaction(createdRes.rows[0]),
      accounts,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function updateTransaction(userId, id, body) {
  await initDb();
  const tx = await client.transaction('write');
  try {
    const existingRes = await tx.execute({
      sql: 'SELECT * FROM transactions WHERE id = ? AND user_id = ?',
      args: [id, userId],
    });
    if (existingRes.rows.length === 0) {
      await tx.rollback();
      return null;
    }

    const existing = mapTransaction(existingRes.rows[0]);
    await applyBalanceDeltaInTx(tx, userId, existing, -1);

    const updated = {
      id,
      title: String(body.title || existing.title).trim(),
      amount: Number(body.amount),
      paidAmount: body.paidAmount != null ? Number(body.paidAmount) : null,
      splitCount: body.splitCount != null ? Number(body.splitCount) : null,
      type: body.type,
      categoryId: body.categoryId || existing.categoryId,
      accountId: body.accountId,
      toAccountId: body.type === 'transfer' ? body.toAccountId : null,
      date: body.date || existing.date,
      time: body.time || existing.time,
      repeat: body.repeat && body.repeat !== 'none' ? body.repeat : null,
      note: body.note ? String(body.note).trim() : null,
    };

    await tx.execute({
      sql: `UPDATE transactions
            SET title = ?, amount = ?, paid_amount = ?, split_count = ?, type = ?, category_id = ?,
                account_id = ?, to_account_id = ?, date = ?, time = ?, repeat = ?, note = ?
            WHERE id = ? AND user_id = ?`,
      args: [
        updated.title,
        updated.amount,
        updated.paidAmount,
        updated.splitCount,
        updated.type,
        updated.categoryId,
        updated.accountId,
        updated.toAccountId,
        updated.date,
        updated.time,
        updated.repeat,
        updated.note,
        id,
        userId,
      ],
    });

    await applyBalanceDeltaInTx(tx, userId, updated, 1);
    const savedRes = await tx.execute({
      sql: 'SELECT * FROM transactions WHERE id = ? AND user_id = ?',
      args: [id, userId],
    });
    const accounts = await listAccounts(userId, tx);
    await tx.commit();

    return {
      transaction: mapTransaction(savedRes.rows[0]),
      accounts,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function deleteTransaction(userId, id) {
  await initDb();
  const tx = await client.transaction('write');
  try {
    const existingRes = await tx.execute({
      sql: 'SELECT * FROM transactions WHERE id = ? AND user_id = ?',
      args: [id, userId],
    });
    if (existingRes.rows.length === 0) {
      await tx.rollback();
      return null;
    }

    const existing = mapTransaction(existingRes.rows[0]);
    await applyBalanceDeltaInTx(tx, userId, existing, -1);
    await tx.execute({ sql: 'DELETE FROM transactions WHERE id = ? AND user_id = ?', args: [id, userId] });
    const accounts = await listAccounts(userId, tx);
    await tx.commit();

    return { deletedId: id, accounts };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function listCategories(userId) {
  await initDb();
  const res = await client.execute({
    sql: 'SELECT * FROM categories WHERE user_id = ? OR user_id = ? ORDER BY rowid ASC',
    args: [DEFAULT_USER_ID, userId],
  });
  return res.rows.map(mapCategory);
}

async function createCategory(userId, body) {
  await initDb();
  const id = 'cat_' + Date.now();
  await client.execute({
    sql: `INSERT INTO categories (id, user_id, name, type, icon, color)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      userId,
      String(body.name).trim(),
      body.type,
      body.icon || 'circle-dot',
      body.color || '#6366f1',
    ],
  });
  const res = await client.execute({ sql: 'SELECT * FROM categories WHERE id = ?', args: [id] });
  return mapCategory(res.rows[0]);
}

async function listBudgets(userId) {
  await initDb();
  const res = await client.execute({
    sql: 'SELECT * FROM budgets WHERE user_id = ? ORDER BY rowid ASC',
    args: [userId],
  });
  return res.rows.map(mapBudget);
}

async function upsertBudget(userId, categoryId, limit) {
  await initDb();
  const existing = await client.execute({
    sql: 'SELECT * FROM budgets WHERE user_id = ? AND category_id = ?',
    args: [userId, categoryId],
  });

  if (existing.rows.length > 0) {
    await client.execute({
      sql: 'UPDATE budgets SET limit_amount = ? WHERE user_id = ? AND category_id = ?',
      args: [limit, userId, categoryId],
    });
    const updated = await client.execute({
      sql: 'SELECT * FROM budgets WHERE user_id = ? AND category_id = ?',
      args: [userId, categoryId],
    });
    return { budget: mapBudget(updated.rows[0]), created: false };
  }

  const id = 'bdg_' + Date.now();
  await client.execute({
    sql: 'INSERT INTO budgets (id, user_id, category_id, limit_amount) VALUES (?, ?, ?, ?)',
    args: [id, userId, categoryId, limit],
  });
  const inserted = await client.execute({ sql: 'SELECT * FROM budgets WHERE id = ?', args: [id] });
  return { budget: mapBudget(inserted.rows[0]), created: true };
}

async function deleteBudget(userId, id) {
  await initDb();
  await client.execute({ sql: 'DELETE FROM budgets WHERE id = ? AND user_id = ?', args: [id, userId] });
}

async function listSplits(userId) {
  await initDb();
  const res = await client.execute({
    sql: 'SELECT * FROM splits WHERE user_id = ? ORDER BY date DESC, rowid DESC',
    args: [userId],
  });
  return res.rows.map(mapSplit);
}

async function createSplit(userId, body) {
  await initDb();
  const id = 'spl_' + Date.now();
  await client.execute({
    sql: `INSERT INTO splits (id, user_id, name, amount, status, date, note, settled)
          VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
    args: [
      id,
      userId,
      String(body.name).trim(),
      Number(body.amount),
      body.status === 'borrowed' ? 'borrowed' : 'lent',
      body.date || new Date().toISOString().slice(0, 10),
      body.note ? String(body.note).trim() : null,
    ],
  });
  const res = await client.execute({ sql: 'SELECT * FROM splits WHERE id = ?', args: [id] });
  return mapSplit(res.rows[0]);
}

async function settleSplit(userId, id, accountId) {
  await initDb();
  const tx = await client.transaction('write');
  try {
    const existingRes = await tx.execute({
      sql: 'SELECT * FROM splits WHERE id = ? AND user_id = ?',
      args: [id, userId],
    });
    if (existingRes.rows.length === 0) {
      await tx.rollback();
      return null;
    }

    const target = mapSplit(existingRes.rows[0]);
    if (!target.settled && accountId) {
      const txnType = target.status === 'lent' ? 'income' : 'expense';
      const settleTxn = {
        id: 'txn_' + Date.now(),
        title: 'Settled: ' + target.name,
        amount: target.amount,
        type: txnType,
        categoryId: txnType === 'income' ? 'cat_refund' : 'cat_other_exp',
        accountId,
        date: new Date().toISOString().slice(0, 10),
        time: new Date().toTimeString().slice(0, 5),
        note: target.note ? `Split settled (${target.note})` : 'Friend split settled',
      };

      await tx.execute({
        sql: `INSERT INTO transactions
                (id, user_id, title, amount, type, category_id, account_id, date, time, note)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          settleTxn.id,
          userId,
          settleTxn.title,
          settleTxn.amount,
          settleTxn.type,
          settleTxn.categoryId,
          settleTxn.accountId,
          settleTxn.date,
          settleTxn.time,
          settleTxn.note,
        ],
      });
      await applyBalanceDeltaInTx(tx, userId, settleTxn, 1);
    }

    await tx.execute({
      sql: 'UPDATE splits SET settled = 1 WHERE id = ? AND user_id = ?',
      args: [id, userId],
    });

    const [splitRes, accounts, txnsRes] = await Promise.all([
      tx.execute({ sql: 'SELECT * FROM splits WHERE id = ? AND user_id = ?', args: [id, userId] }),
      listAccounts(userId, tx),
      tx.execute({
        sql: 'SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC, time DESC, rowid DESC',
        args: [userId],
      }),
    ]);
    await tx.commit();

    return {
      split: mapSplit(splitRes.rows[0]),
      accounts,
      transactions: txnsRes.rows.map(mapTransaction),
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function deleteSplit(userId, id) {
  await initDb();
  await client.execute({ sql: 'DELETE FROM splits WHERE id = ? AND user_id = ?', args: [id, userId] });
}

async function markNotificationRead(userId, id) {
  await initDb();
  await client.execute({
    sql: 'UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?',
    args: [id, userId],
  });
}

async function markAllNotificationsRead(userId) {
  await initDb();
  await client.execute({ sql: 'UPDATE notifications SET read = 1 WHERE user_id = ?', args: [userId] });
}

async function clearAll(userId) {
  await clearAllDataForUser(userId);
  return getFullDb(userId);
}

async function resetAll(userId) {
  await resetDbToDemoForUser(userId);
  return getFullDb(userId);
}

module.exports = {
  getUserById,
  registerUser,
  authenticateUser,
  getFullDb,
  updateUser,
  listAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
  listTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  listCategories,
  createCategory,
  listBudgets,
  upsertBudget,
  deleteBudget,
  listSplits,
  createSplit,
  settleSplit,
  deleteSplit,
  markNotificationRead,
  markAllNotificationsRead,
  clearAll,
  resetAll,
};
