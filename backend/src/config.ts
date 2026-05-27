export interface GameConfig {
  // Pricing
  cosmicPriceUsdc: number;
  feeBuy: number;
  feeSell: number;
  feeMarketplace: number;

  // Treasury split
  treasurySplit: number;
  teamSplit: number;
  marketingSplit: number;

  // Envelope costs (in $COSMIC)
  envelopeBronzeCost: number;
  envelopeSilverCost: number;
  envelopeGoldCost: number;

  // Mining params
  minClaimsHours: number;
  maxAccumulatedHours: number;
  shipLifespanMultiplier: number;

  // Fuel costs per rarity (per 3 days in $COSMIC)
  fuelCommon: number;
  fuelUncommon: number;
  fuelRare: number;
  fuelUltrarare: number;
  fuelEpic: number;
  fuelLegendary: number;

  // Repair costs per envelope type (per 30 days in $COSMIC)
  repairBronze: number;
  repairSilver: number;
  repairGold: number;

  // Full repair cost (% of ship value)
  fullRepairPercent: number;

  // Staking
  stakePerUnit: number;
  stakeBoostPercent: number;
  stakeMaxBoost: number;

  // Limits
  maxWithdrawDailyUsdc: number;
  withdrawCooldownHours: number;
  minWithdrawUsdc: number;
}

export const DEFAULT_CONFIG: GameConfig = {
  cosmicPriceUsdc: 0.01,
  feeBuy: 0.05,
  feeSell: 0.05,
  feeMarketplace: 0.02,

  treasurySplit: 0.80,
  teamSplit: 0.10,
  marketingSplit: 0.10,

  envelopeBronzeCost: 2000,
  envelopeSilverCost: 10000,
  envelopeGoldCost: 50000,

  minClaimsHours: 1,
  maxAccumulatedHours: 24,
  shipLifespanMultiplier: 1.5,

  fuelCommon: 5,
  fuelUncommon: 12,
  fuelRare: 25,
  fuelUltrarare: 50,
  fuelEpic: 100,
  fuelLegendary: 250,

  repairBronze: 200,
  repairSilver: 1000,
  repairGold: 5000,

  fullRepairPercent: 0.98,

  stakePerUnit: 2000,
  stakeBoostPercent: 0.03,
  stakeMaxBoost: 0.30,

  maxWithdrawDailyUsdc: 100,
  withdrawCooldownHours: 24,
  minWithdrawUsdc: 10,
};
