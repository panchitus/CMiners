import { Router, Request, Response } from 'express';
import { getDb } from '../db';

const router = Router();

// Public game config
router.get('/config', (req, res) => {
  const db = getDb();
  const keys = ['cosmicPriceUsdc', 'feeBuy', 'feeSell', 'feeMarketplace',
    'envelopeBronzeCost', 'envelopeSilverCost', 'envelopeGoldCost',
    'stakePerUnit', 'stakeBoostPercent', 'stakeMaxBoost',
    'fuelCommon', 'fuelUncommon', 'fuelRare', 'fuelUltrarare', 'fuelEpic', 'fuelLegendary'];
  const config: Record<string, string> = {};
  for (const key of keys) {
    const row = db.prepare('SELECT value FROM game_config WHERE key = ?').get(key) as any;
    if (row) config[key] = row.value;
  }
  res.json(config);
});

// Login with wallet signature
router.post('/login', (req, res) => {
  const db = getDb();
  const { walletAddress, signature } = req.body;

  if (!walletAddress) return res.status(400).json({ error: 'Wallet address required' });

  let user = db.prepare('SELECT * FROM users WHERE wallet_address = ?').get(walletAddress) as any;

  if (!user) {
    const result = db.prepare('INSERT INTO users (wallet_address) VALUES (?)').run(walletAddress);
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  }

  if (user.is_banned) return res.status(403).json({ error: 'Account banned' });

  res.json({
    id: user.id,
    wallet: user.wallet_address,
    cosmicBalance: user.cosmic_balance,
    cosmicStaked: user.cosmic_staked,
    totalMined: user.total_mined,
    isAdmin: user.is_admin,
  });
});

// Get user profile
router.get('/me', (req, res) => {
  const db = getDb();
  const userId = parseInt(req.headers['x-user-id'] as string);

  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!user) return res.status(404).json({ error: 'User not found' });

  const ships = db.prepare(`
    SELECT s.id, s.name, s.mining_power, s.boost_multiplier, s.cosmic_staked, s.acquired_at, s.last_fuel_at, s.last_repair_at, s.expires_at, s.is_alive,
           st.rarity, st.color, st.envelope_source
    FROM ships s
    JOIN ship_types st ON s.ship_type_id = st.id
    WHERE s.user_id = ?
    ORDER BY s.id DESC
  `).all(userId);

  const pendingMining = calculatePendingMining(db, user.id, ships);

  res.json({
    id: user.id,
    wallet: user.wallet_address,
    cosmicBalance: user.cosmic_balance,
    cosmicStaked: user.cosmic_staked,
    totalMined: user.total_mined,
    totalSpent: user.total_spent,
    ships,
    pendingMining,
    lastClaimAt: user.last_claim_at,
    dailyWithdrawn: user.daily_withdrawn,
  });
});

// Claim mining rewards
router.post('/claim', (req, res) => {
  const db = getDb();
  const userId = parseInt(req.headers['x-user-id'] as string);
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!user) return res.status(404).json({ error: 'User not found' });

  const ships = db.prepare(`
    SELECT s.*, st.rarity, st.color, st.envelope_source
    FROM ships s
    JOIN ship_types st ON s.ship_type_id = st.id
    WHERE s.user_id = ? AND s.is_alive = 1
  `).all(userId);

  const now = new Date().toISOString();
  let totalReward = 0;

  const updateShip = db.prepare('UPDATE ships SET last_fuel_at = ? WHERE id = ?');

  const tx = db.transaction(() => {
    for (const ship of ships as any[]) {
      // Check fuel (every 3 days)
      const lastFuel = new Date(ship.last_fuel_at).getTime();
      const daysSinceFuel = (Date.now() - lastFuel) / (1000 * 60 * 60 * 24);
      if (daysSinceFuel >= 3) {
        // Deduct fuel
        const fuelCost = getFuelCost(db, ship.rarity);
        if (user.cosmic_balance >= fuelCost) {
          db.prepare('UPDATE users SET cosmic_balance = cosmic_balance - ? WHERE id = ?').run(fuelCost, userId);
          db.prepare('INSERT INTO transactions (user_id, type, cosmic_amount, description) VALUES (?, ?, ?, ?)').run(userId, 'fuel', -fuelCost, `Fuel for ${ship.name}`);
        } else {
          // Ship stops mining
          continue;
        }
        updateShip.run(now, ship.id);
      }

      // Check repair (every 30 days)
      const lastRepair = new Date(ship.last_repair_at).getTime();
      const daysSinceRepair = (Date.now() - lastRepair) / (1000 * 60 * 60 * 24);
      if (daysSinceRepair >= 30) {
        const repairCost = getRepairCost(db, ship.envelope_source);
        if (user.cosmic_balance >= repairCost) {
          db.prepare('UPDATE users SET cosmic_balance = cosmic_balance - ? WHERE id = ?').run(repairCost, userId);
          db.prepare('INSERT INTO transactions (user_id, type, cosmic_amount, description) VALUES (?, ?, ?, ?)').run(userId, 'repair', -repairCost, `Repair for ${ship.name}`);
          db.prepare('UPDATE ships SET last_repair_at = ? WHERE id = ?').run(now, ship.id);
        } else {
          // Ship dies
          db.prepare('UPDATE ships SET is_alive = 0 WHERE id = ?').run(ship.id);
          continue;
        }
      }

      // Check expiration
      const expiresAt = new Date(ship.expires_at).getTime();
      if (Date.now() >= expiresAt) {
        db.prepare('UPDATE ships SET is_alive = 0 WHERE id = ?').run(ship.id);
        continue;
      }

      // Calculate mining reward since last claim
      const lastClaim = user.last_claim_at ? new Date(user.last_claim_at).getTime() : Date.now() - 3600000;
      const elapsedHours = Math.min((Date.now() - lastClaim) / 3600000, 24);
      if (elapsedHours >= 1) {
        const reward = Math.floor(ship.mining_power * ship.boost_multiplier * elapsedHours);
        totalReward += reward;
      }
    }

    if (totalReward > 0) {
      db.prepare('UPDATE users SET cosmic_balance = cosmic_balance + ?, total_mined = total_mined + ?, last_claim_at = ? WHERE id = ?')
        .run(totalReward, totalReward, now, userId);
      db.prepare('INSERT INTO transactions (user_id, type, cosmic_amount, description) VALUES (?, ?, ?, ?)')
        .run(userId, 'mining', totalReward, `Mining reward`);
    }
  });

  tx();

  res.json({ reward: totalReward, message: totalReward > 0 ? `Mined ${totalReward} $COSMIC` : 'No reward yet' });
});

// Stake cosmic on a ship
router.post('/stake', (req, res) => {
  const db = getDb();
  const userId = parseInt(req.headers['x-user-id'] as string);
  const { shipId, amount } = req.body;

  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  const ship = db.prepare('SELECT * FROM ships WHERE id = ? AND user_id = ? AND is_alive = 1').get(shipId, userId) as any;

  if (!ship) return res.status(404).json({ error: 'Ship not found' });
  if (user.cosmic_balance < amount) return res.status(400).json({ error: 'Insufficient balance' });

  const stakePerUnit = (db.prepare("SELECT value FROM game_config WHERE key = 'stakePerUnit'").get() as any)?.value || 2000;
  const boostPercent = parseFloat((db.prepare("SELECT value FROM game_config WHERE key = 'stakeBoostPercent'").get() as any)?.value || '0.03');
  const maxBoost = parseFloat((db.prepare("SELECT value FROM game_config WHERE key = 'stakeMaxBoost'").get() as any)?.value || '0.30');

  const boostUnits = Math.floor(amount / parseInt(stakePerUnit));
  const boost = Math.min(boostUnits * boostPercent, maxBoost);
  const newBoost = 1.0 + boost;

  db.transaction(() => {
    db.prepare('UPDATE users SET cosmic_balance = cosmic_balance - ?, cosmic_staked = cosmic_staked + ? WHERE id = ?')
      .run(amount, amount, userId);
    db.prepare('UPDATE ships SET cosmic_staked = cosmic_staked + ?, boost_multiplier = ? WHERE id = ?')
      .run(amount, newBoost, shipId);
    db.prepare('INSERT INTO transactions (user_id, type, cosmic_amount, description) VALUES (?, ?, ?, ?)')
      .run(userId, 'stake', -amount, `Staked on ship #${shipId}`);
  })();

  res.json({ success: true, boostMultiplier: newBoost, staked: amount + ship.cosmic_staked });
});

// Buy envelope
router.post('/buy-envelope', (req, res) => {
  const db = getDb();
  const userId = parseInt(req.headers['x-user-id'] as string);
  const { type } = req.body; // 'bronze', 'silver', 'gold'

  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const costKey = `envelope${type.charAt(0).toUpperCase() + type.slice(1)}Cost`;
  const cost = parseInt((db.prepare("SELECT value FROM game_config WHERE key = ?").get(costKey) as any)?.value || '2000');

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!user || user.cosmic_balance < cost) return res.status(400).json({ error: 'Insufficient balance' });

  db.transaction(() => {
    db.prepare('UPDATE users SET cosmic_balance = cosmic_balance - ?, total_spent = total_spent + ? WHERE id = ?')
      .run(cost, cost, userId);
    db.prepare('INSERT INTO envelopes (user_id, envelope_type) VALUES (?, ?)').run(userId, type);
    db.prepare('INSERT INTO transactions (user_id, type, cosmic_amount, description) VALUES (?, ?, ?, ?)')
      .run(userId, 'envelope_buy', -cost, `Bought ${type} envelope`);
  })();

  res.json({ success: true });
});

// Open envelope
router.post('/open-envelope', (req, res) => {
  const db = getDb();
  const userId = parseInt(req.headers['x-user-id'] as string);
  const { envelopeId } = req.body;

  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const envelope = db.prepare('SELECT * FROM envelopes WHERE id = ? AND user_id = ? AND is_opened = 0').get(envelopeId, userId) as any;
  if (!envelope) return res.status(404).json({ error: 'Envelope not found or already opened' });

  // Get available ships for this envelope type
  const ships = db.prepare('SELECT * FROM ship_types WHERE envelope_source = ? AND is_active = 1').all(envelope.envelope_type) as any[];
  if (ships.length === 0) return res.status(500).json({ error: 'No ships configured' });

  // Weighted random selection
  const totalProb = ships.reduce((sum: number, s: any) => sum + s.probability, 0);
  let roll = Math.random() * totalProb;
  let selected: any = ships[0];

  for (const ship of ships) {
    roll -= ship.probability;
    if (roll <= 0) { selected = ship; break; }
  }

  const configGet = (key: string) => (db.prepare("SELECT value FROM game_config WHERE key = ?").get(key) as any)?.value;

  const lifespanMult = parseFloat(configGet('shipLifespanMultiplier') || '1.5');
  const lifespanDays = Math.round(selected.roi_days * lifespanMult);
  const expiresAt = new Date(Date.now() + lifespanDays * 86400000).toISOString();

  const poolKey = `poolCosmic${envelope.envelope_type.charAt(0).toUpperCase() + envelope.envelope_type.slice(1)}`;
  const poolCosmic = parseInt(configGet(poolKey) || '0');

  let result: any;

  db.transaction(() => {
    db.prepare('UPDATE envelopes SET is_opened = 1 WHERE id = ?').run(envelopeId);

    const shipResult = db.prepare(`
      INSERT INTO ships (user_id, ship_type_id, name, mining_power, expires_at, fuel_cost)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      userId, selected.id,
      `${selected.rarity} ${selected.color} #${Date.now() % 10000}`,
      selected.mining_power, expiresAt, selected.fuel_cost
    );

    result = {
      shipId: shipResult.lastInsertRowid,
      rarity: selected.rarity,
      color: selected.color,
      miningPower: selected.mining_power,
      roiDays: selected.roi_days,
      lifespanDays,
      expiresAt,
    };
  })();

  res.json(result);
});

function calculatePendingMining(db: any, userId: number, ships: any[]) {
  // Simplified - real calc in claim endpoint
  return 0;
}

function getFuelCost(db: any, rarity: string): number {
  const key = `fuel${rarity}`;
  const val = db.prepare("SELECT value FROM game_config WHERE key = ?").get(key) as any;
  return parseInt(val?.value || '5');
}

function getRepairCost(db: any, source: string): number {
  const key = `repair${source.charAt(0).toUpperCase() + source.slice(1)}`;
  const val = db.prepare("SELECT value FROM game_config WHERE key = ?").get(key) as any;
  return parseInt(val?.value || '200');
}

export default router;
