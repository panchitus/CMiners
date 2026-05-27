import { Router } from 'express';
import { getDb } from '../db';

const router = Router();

// Seed test data for a wallet
router.post('/seed', (req, res) => {
  const db = getDb();
  const { walletAddress } = req.body;

  if (!walletAddress) return res.status(400).json({ error: 'walletAddress required' });

  let user = db.prepare('SELECT * FROM users WHERE wallet_address = ?').get(walletAddress) as any;

  if (!user) {
    const r = db.prepare('INSERT INTO users (wallet_address) VALUES (?)').run(walletAddress);
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(r.lastInsertRowid);
  }

  // Give them $COSMIC
  db.prepare('UPDATE users SET cosmic_balance = cosmic_balance + 50000 WHERE id = ?').run(user.id);

  // Give them a bronze envelope
  db.prepare('INSERT INTO envelopes (user_id, envelope_type) VALUES (?, ?)').run(user.id, 'bronze');

  // Create transaction records
  db.prepare('INSERT INTO transactions (user_id, type, cosmic_amount, usdc_amount, fee_usdc, status, description) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(user.id, 'buy', 50000, 500, 25, 'completed', 'Simulated purchase: 50,000 $COSMIC');

  res.json({
    userId: user.id,
    wallet: user.wallet_address,
    cosmicBalance: 50000,
    message: '✅ Seeded! +50,000 $COSMIC and 1 Bronze envelope',
  });
});

// Simulate buying $COSMIC (bypasses real USDC)
router.post('/buy-cosmic', (req, res) => {
  const db = getDb();
  const userId = parseInt(req.headers['x-user-id'] as string);
  const { usdcAmount } = req.body;

  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const config = getConfigMap(db);
  const price = parseFloat(config.cosmicPriceUsdc || '0.01');
  const fee = parseFloat(config.feeBuy || '0.05');

  const grossCosmic = Math.floor(usdcAmount / price);
  const feeCosmic = Math.floor(grossCosmic * fee);
  const netCosmic = grossCosmic - feeCosmic;
  const feeUsdc = usdcAmount * fee;

  db.transaction(() => {
    db.prepare('UPDATE users SET cosmic_balance = cosmic_balance + ? WHERE id = ?').run(netCosmic, userId);
    db.prepare('INSERT INTO transactions (user_id, type, cosmic_amount, usdc_amount, fee_usdc, status, description) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(userId, 'buy', netCosmic, usdcAmount, feeUsdc, 'completed', `Simulated buy: $${usdcAmount} → ${netCosmic} $COSMIC`);
  })();

  res.json({
    usdcAmount,
    grossCosmic,
    feeCosmic,
    netCosmic,
    price,
    message: `Bought ${netCosmic} $COSMIC for $${usdcAmount} (simulated)`,
  });
});

// Simulate selling $COSMIC (bypasses real USDC)
router.post('/sell-cosmic', (req, res) => {
  const db = getDb();
  const userId = parseInt(req.headers['x-user-id'] as string);
  const { cosmicAmount } = req.body;

  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!user || user.cosmic_balance < cosmicAmount) return res.status(400).json({ error: 'Insufficient balance' });

  const config = getConfigMap(db);
  const price = parseFloat(config.cosmicPriceUsdc || '0.01');
  const fee = parseFloat(config.feeSell || '0.05');

  const grossUsdc = Math.floor(cosmicAmount * price * 100) / 100;
  const feeUsdc = Math.round(grossUsdc * fee * 100) / 100;
  const netUsdc = grossUsdc - feeUsdc;

  db.transaction(() => {
    db.prepare('UPDATE users SET cosmic_balance = cosmic_balance - ? WHERE id = ?').run(cosmicAmount, userId);
    db.prepare('INSERT INTO transactions (user_id, type, cosmic_amount, usdc_amount, fee_usdc, status, description) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(userId, 'sell', -cosmicAmount, netUsdc, feeUsdc, 'completed', `Simulated sell: ${cosmicAmount} $COSMIC → $${netUsdc}`);
  })();

  res.json({
    cosmicAmount,
    grossUsdc,
    feeUsdc,
    netUsdc,
    message: `Sold ${cosmicAmount} $COSMIC for $${netUsdc} (simulated)`,
  });
});

// Simulate buying an envelope (free for testing)
router.post('/give-envelope', (req, res) => {
  const db = getDb();
  const userId = parseInt(req.headers['x-user-id'] as string);
  const { type } = req.body; // bronze, silver, gold

  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  db.prepare('INSERT INTO envelopes (user_id, envelope_type) VALUES (?, ?)').run(userId, type || 'bronze');
  const count = db.prepare('SELECT COUNT(*) as c FROM envelopes WHERE user_id = ? AND is_opened = 0').get(userId) as any;

  res.json({ message: `1 ${type} envelope added!`, unopened: count.c });
});

// Full cycle test: buy cosmic → buy envelope → open → mine → sell
router.post('/full-cycle', (req, res) => {
  const db = getDb();
  const { walletAddress } = req.body;

  if (!walletAddress) return res.status(400).json({ error: 'walletAddress required' });

  let user = db.prepare('SELECT * FROM users WHERE wallet_address = ?').get(walletAddress) as any;
  if (!user) {
    const r = db.prepare('INSERT INTO users (wallet_address) VALUES (?)').run(walletAddress);
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(r.lastInsertRowid);
  }

  const results: string[] = [];
  db.transaction(() => {
    const config = getConfigMap(db);
    const price = parseFloat(config.cosmicPriceUsdc || '0.01');
    const feeBuy = parseFloat(config.feeBuy || '0.05');

    // 1. Buy $COSMIC
    const usdcAmount = 100;
    const grossCosmic = Math.floor(usdcAmount / price);
    const netCosmic = Math.floor(grossCosmic * (1 - feeBuy));
    db.prepare('UPDATE users SET cosmic_balance = cosmic_balance + ? WHERE id = ?').run(netCosmic, user.id);
    results.push(`1. Bought ${netCosmic} $COSMIC for $${usdcAmount}`);

    // 2. Buy a bronze envelope
    const cost = parseInt(config.envelopeBronzeCost || '2000');
    if (netCosmic >= cost) {
      db.prepare('UPDATE users SET cosmic_balance = cosmic_balance - ? WHERE id = ?').run(cost, user.id);
      const envResult = db.prepare('INSERT INTO envelopes (user_id, envelope_type) VALUES (?, ?)').run(user.id, 'bronze');
      results.push(`2. Bought Bronze envelope (${cost} $COSMIC)`);

      // 3. Open the envelope
      const envId = envResult.lastInsertRowid;
      const ships = db.prepare('SELECT * FROM ship_types WHERE envelope_source = ? AND is_active = 1').all('bronze') as any[];
      const totalProb = ships.reduce((s: number, sh: any) => s + sh.probability, 0);
      let roll = Math.random() * totalProb;
      let selected = ships[0];
      for (const ship of ships) { roll -= ship.probability; if (roll <= 0) { selected = ship; break; } }

      const lifespanDays = Math.round(selected.roi_days * 1.5);
      const expiresAt = new Date(Date.now() + lifespanDays * 86400000).toISOString();
      db.prepare('UPDATE envelopes SET is_opened = 1 WHERE id = ?').run(envId);
      db.prepare(`INSERT INTO ships (user_id, ship_type_id, name, mining_power, expires_at, fuel_cost) VALUES (?, ?, ?, ?, ?, ?)`)
        .run(user.id, selected.id, `${selected.rarity} ${selected.color}`, selected.mining_power, expiresAt, selected.fuel_cost);

      results.push(`3. Opened → ${selected.rarity} ${selected.color} (${selected.mining_power}/h, ${lifespanDays}d lifespan)`);

      // 4. Simulate mining (fast-forward 24h)
      const reward = Math.floor(selected.mining_power * 24);
      db.prepare('UPDATE users SET cosmic_balance = cosmic_balance + ?, total_mined = total_mined + ? WHERE id = ?').run(reward, reward, user.id);
      results.push(`4. Mined ${reward} $COSMIC in 24h`);

      // 5. Sell the mined $COSMIC
      const feeSell = parseFloat(config.feeSell || '0.05');
      const grossUsdc = Math.floor(reward * price * 100) / 100;
      const netUsdc = Math.round(grossUsdc * (1 - feeSell) * 100) / 100;
      db.prepare('UPDATE users SET cosmic_balance = cosmic_balance - ? WHERE id = ?').run(reward, user.id);
      db.prepare('INSERT INTO transactions (user_id, type, cosmic_amount, usdc_amount, fee_usdc, status, description) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(user.id, 'sell', -reward, netUsdc, grossUsdc - netUsdc, 'completed', `Test sell`);
      results.push(`5. Sold ${reward} $COSMIC for $${netUsdc} (fee: $${(grossUsdc - netUsdc).toFixed(2)})`);
    }
  })();

  res.json({ results, user: db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) });
});

// Get simulation state for a user
router.get('/state', (req, res) => {
  const db = getDb();
  const userId = parseInt(req.headers['x-user-id'] as string);
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  const ships = db.prepare(`
    SELECT s.*, st.rarity, st.color, st.envelope_source
    FROM ships s JOIN ship_types st ON s.ship_type_id = st.id
    WHERE s.user_id = ? ORDER BY s.id DESC
  `).all(userId);
  const envelopes = db.prepare('SELECT * FROM envelopes WHERE user_id = ? ORDER BY id DESC').all(userId);
  const txs = db.prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY id DESC LIMIT 10').all(userId);

  res.json({ user, ships, envelopes, transactions: txs });
});

function getConfigMap(db: any): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM game_config').all() as any[];
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;
  return map;
}

export default router;
