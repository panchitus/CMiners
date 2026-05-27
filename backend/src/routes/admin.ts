import { Router, Request, Response } from 'express';
import { getDb } from '../db';

const router = Router();

// Auth middleware
function requireAdmin(req: Request, res: Response, next: any) {
  const adminKey = req.headers['x-admin-key'];
  if (adminKey !== process.env.ADMIN_KEY && process.env.ADMIN_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// Get all config
router.get('/config', requireAdmin, (req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM game_config').all() as any[];
  const config: Record<string, string> = {};
  for (const r of rows) config[r.key] = r.value;
  res.json(config);
});

// Update a config key
router.put('/config', requireAdmin, (req, res) => {
  const db = getDb();
  const updates = req.body as Record<string, string>;
  const stmt = db.prepare('INSERT OR REPLACE INTO game_config (key, value) VALUES (?, ?)');
  const tx = db.transaction(() => {
    for (const [key, value] of Object.entries(updates)) {
      stmt.run(key, String(value));
    }
  });
  tx();
  res.json({ success: true });
});

// Get all ship types
router.get('/ships', requireAdmin, (req, res) => {
  const db = getDb();
  const ships = db.prepare('SELECT * FROM ship_types ORDER BY id').all();
  res.json(ships);
});

// Update a ship type
router.put('/ships/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const { id } = req.params;
  const fields = ['rarity', 'color', 'mining_power', 'envelope_source', 'probability', 'roi_days', 'lifespan_days', 'fuel_cost', 'is_active'];
  const updates: string[] = [];
  const values: any[] = [];

  for (const f of fields) {
    if (req.body[f] !== undefined) {
      updates.push(`${f} = ?`);
      values.push(req.body[f]);
    }
  }

  if (updates.length === 0) return res.status(400).json({ error: 'No fields to update' });

  values.push(id);
  db.prepare(`UPDATE ship_types SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  res.json({ success: true });
});

// Create a ship type
router.post('/ships', requireAdmin, (req, res) => {
  const db = getDb();
  const { rarity, color, mining_power, envelope_source, probability, roi_days, lifespan_days, fuel_cost } = req.body;
  const result = db.prepare(
    'INSERT INTO ship_types (rarity, color, mining_power, envelope_source, probability, roi_days, lifespan_days, fuel_cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(rarity, color, mining_power, envelope_source, probability, roi_days, lifespan_days, fuel_cost);
  res.json({ id: result.lastInsertRowid });
});

// Delete a ship type
router.delete('/ships/:id', requireAdmin, (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM ship_types WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Get all users
router.get('/users', requireAdmin, (req, res) => {
  const db = getDb();
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 50;
  const offset = (page - 1) * limit;

  const users = db.prepare('SELECT id, wallet_address, cosmic_balance, cosmic_staked, total_mined, total_spent, is_admin, is_banned, last_claim_at, last_withdraw_at, created_at FROM users ORDER BY id DESC LIMIT ? OFFSET ?').all(limit, offset);
  const total = (db.prepare('SELECT COUNT(*) as c FROM users').get() as any).c;

  res.json({ users, total, page, limit });
});

// Update user (ban, adjust balance)
router.put('/users/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const { id } = req.params;
  const allowed = ['is_banned', 'is_admin', 'cosmic_balance', 'cosmic_staked'];
  const updates: string[] = [];
  const values: any[] = [];

  for (const f of allowed) {
    if (req.body[f] !== undefined) {
      updates.push(`${f} = ?`);
      values.push(req.body[f]);
    }
  }

  if (updates.length === 0) return res.status(400).json({ error: 'No fields to update' });

  values.push(id);
  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  res.json({ success: true });
});

// Treasury status
router.get('/treasury', requireAdmin, (req, res) => {
  const db = getDb();
  const health = db.prepare('SELECT * FROM treasury_health ORDER BY id DESC LIMIT 1').get() || { usdc_balance: 0, cosmic_circulating: 0 };
  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as any).c;
  const activeShips = (db.prepare('SELECT COUNT(*) as c FROM ships WHERE is_alive = 1').get() as any).c;
  const totalMined = (db.prepare('SELECT COALESCE(SUM(total_mined), 0) as s FROM users').get() as any).s;
  const totalSpent = (db.prepare('SELECT COALESCE(SUM(total_spent), 0) as s FROM users').get() as any).s;

  const recentTx = db.prepare('SELECT * FROM transactions ORDER BY id DESC LIMIT 20').all();

  res.json({
    treasury: health,
    users: userCount,
    activeShips,
    totalMined,
    totalSpent,
    recentTransactions: recentTx,
  });
});

// Transactions list
router.get('/transactions', requireAdmin, (req, res) => {
  const db = getDb();
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 50;
  const offset = (page - 1) * limit;

  const txs = db.prepare(`
    SELECT t.*, u.wallet_address 
    FROM transactions t 
    LEFT JOIN users u ON t.user_id = u.id 
    ORDER BY t.id DESC LIMIT ? OFFSET ?
  `).all(limit, offset);

  const total = (db.prepare('SELECT COUNT(*) as c FROM transactions').get() as any).c;
  res.json({ transactions: txs, total, page, limit });
});

// Get all envelopes
router.get('/envelopes', requireAdmin, (req, res) => {
  const db = getDb();
  const envelopes = db.prepare(`
    SELECT e.*, u.wallet_address 
    FROM envelopes e 
    LEFT JOIN users u ON e.user_id = u.id 
    ORDER BY e.id DESC LIMIT 100
  `).all();
  res.json(envelopes);
});

// Get all market listings
router.get('/marketplace', requireAdmin, (req, res) => {
  const db = getDb();
  const listings = db.prepare(`
    SELECT ml.*, s.name as ship_name, u.wallet_address as seller
    FROM market_listings ml
    JOIN ships s ON ml.ship_id = s.id
    JOIN users u ON ml.seller_id = u.id
    WHERE ml.is_active = 1
    ORDER BY ml.id DESC
  `).all();
  res.json(listings);
});

export default router;
