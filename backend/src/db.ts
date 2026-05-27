import Database from 'better-sqlite3';
import path from 'path';

const DB_PATH = path.join(__dirname, '..', 'cosmicminers.db');

let db: Database.Database;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initSchema(db);
    seedDefaultData(db);
  }
  return db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS game_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ship_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rarity TEXT NOT NULL,
      color TEXT NOT NULL,
      mining_power REAL NOT NULL,
      envelope_source TEXT NOT NULL,
      probability REAL NOT NULL,
      roi_days INTEGER NOT NULL,
      lifespan_days INTEGER NOT NULL,
      fuel_cost INTEGER NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wallet_address TEXT UNIQUE NOT NULL,
      cosmic_balance INTEGER DEFAULT 0,
      cosmic_staked INTEGER DEFAULT 0,
      total_mined INTEGER DEFAULT 0,
      total_spent INTEGER DEFAULT 0,
      is_admin INTEGER DEFAULT 0,
      is_banned INTEGER DEFAULT 0,
      last_claim_at TEXT,
      last_withdraw_at TEXT,
      daily_withdrawn INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      ship_type_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      mining_power REAL NOT NULL,
      boost_multiplier REAL DEFAULT 1.0,
      cosmic_staked INTEGER DEFAULT 0,
      acquired_at TEXT DEFAULT (datetime('now')),
      last_fuel_at TEXT DEFAULT (datetime('now')),
      last_repair_at TEXT DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      is_alive INTEGER DEFAULT 1,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (ship_type_id) REFERENCES ship_types(id)
    );

    CREATE TABLE IF NOT EXISTS envelopes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      envelope_type TEXT NOT NULL,
      is_opened INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      type TEXT NOT NULL,
      usdc_amount REAL DEFAULT 0,
      cosmic_amount INTEGER DEFAULT 0,
      fee_usdc REAL DEFAULT 0,
      fee_cosmic INTEGER DEFAULT 0,
      tx_signature TEXT,
      status TEXT DEFAULT 'pending',
      description TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS market_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ship_id INTEGER NOT NULL,
      seller_id INTEGER NOT NULL,
      price_cosmic INTEGER NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (ship_id) REFERENCES ships(id),
      FOREIGN KEY (seller_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS treasury_health (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usdc_balance REAL DEFAULT 0,
      cosmic_circulating INTEGER DEFAULT 0,
      last_updated TEXT DEFAULT (datetime('now'))
    );
  `);
}

function seedDefaultData(db: Database.Database) {
  const count = db.prepare('SELECT COUNT(*) as c FROM game_config').get() as any;
  if (count.c > 0) return;

  const defaultConfig: Record<string, string> = {
    cosmicPriceUsdc: '0.01',
    feeBuy: '0.05',
    feeSell: '0.05',
    feeMarketplace: '0.02',
    treasurySplit: '0.80',
    teamSplit: '0.10',
    marketingSplit: '0.10',
    envelopeBronzeCost: '2000',
    envelopeSilverCost: '10000',
    envelopeGoldCost: '50000',
    minClaimsHours: '1',
    maxAccumulatedHours: '24',
    shipLifespanMultiplier: '1.5',
    fuelCommon: '5',
    fuelUncommon: '12',
    fuelRare: '25',
    fuelUltrarare: '50',
    fuelEpic: '100',
    fuelLegendary: '250',
    repairBronze: '200',
    repairSilver: '1000',
    repairGold: '5000',
    fullRepairPercent: '0.98',
    stakePerUnit: '2000',
    stakeBoostPercent: '0.03',
    stakeMaxBoost: '0.30',
    maxWithdrawDailyUsdc: '100',
    withdrawCooldownHours: '24',
    minWithdrawUsdc: '10',
  };

  const insert = db.prepare('INSERT INTO game_config (key, value) VALUES (?, ?)');
  for (const [key, value] of Object.entries(defaultConfig)) {
    insert.run(key, value);
  }

  // Seed ship types
  const shipInsert = db.prepare(
    'INSERT INTO ship_types (rarity, color, mining_power, envelope_source, probability, roi_days, lifespan_days, fuel_cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );

  const ships = [
    // Bronze envelope ships
    ['Common', 'Bronze', 0.93, 'bronze', 0.50, 90, 135, 5],
    ['Common', 'Silver', 1.02, 'bronze', 0.12, 82, 123, 5],
    ['Uncommon', 'Bronze', 1.02, 'bronze', 0.15, 82, 123, 12],
    ['Common', 'Gold', 1.24, 'bronze', 0.04, 67, 100, 5],
    ['Uncommon', 'Silver', 1.24, 'bronze', 0.08, 67, 100, 12],
    ['Uncommon', 'Gold', 1.46, 'bronze', 0.02, 57, 85, 12],
    ['Rare', 'Bronze', 1.46, 'bronze', 0.06, 57, 85, 25],
    ['Rare', 'Silver', 1.85, 'bronze', 0.02, 45, 67, 25],
    ['Rare', 'Gold', 1.85, 'bronze', 0.01, 45, 67, 25],
    // Silver envelope ships
    ['Rare', 'Bronze', 4.63, 'silver', 0.35, 90, 135, 25],
    ['Rare', 'Silver', 5.08, 'silver', 0.12, 82, 123, 25],
    ['Ultrarare', 'Bronze', 5.08, 'silver', 0.18, 82, 123, 50],
    ['Rare', 'Gold', 6.20, 'silver', 0.04, 67, 100, 25],
    ['Ultrarare', 'Silver', 6.20, 'silver', 0.08, 67, 100, 50],
    ['Ultrarare', 'Gold', 7.31, 'silver', 0.02, 57, 85, 50],
    ['Epic', 'Bronze', 7.31, 'silver', 0.12, 57, 85, 100],
    ['Epic', 'Silver', 9.26, 'silver', 0.06, 45, 67, 100],
    ['Epic', 'Gold', 9.26, 'silver', 0.03, 45, 67, 100],
    // Gold envelope ships
    ['Epic', 'Bronze', 23.15, 'gold', 0.42, 90, 135, 100],
    ['Epic', 'Silver', 25.40, 'gold', 0.18, 82, 123, 100],
    ['Epic', 'Gold', 31.10, 'gold', 0.08, 67, 100, 100],
    ['Legendary', 'Bronze', 36.55, 'gold', 0.18, 57, 85, 250],
    ['Legendary', 'Silver', 46.30, 'gold', 0.10, 45, 67, 250],
    ['Legendary', 'Gold', 46.30, 'gold', 0.04, 45, 67, 250],
  ];

  for (const s of ships) {
    shipInsert.run(...s);
  }
}
