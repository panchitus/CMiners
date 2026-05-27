"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useState, useEffect, useCallback } from "react";

const API = "/api";

type Tab = "overview" | "fleet" | "mine" | "shop" | "staking" | "marketplace" | "history";

const ENV_COSTS: Record<string, number> = {
  bronze: 2000, silver: 10000, gold: 50000,
};

interface UserData {
  id: number;
  wallet_address: string;
  cosmic_balance: number;
  cosmic_staked: number;
  total_mined: number;
  total_spent: number;
  is_admin: number;
  is_banned: number;
}

interface Ship {
  id: number;
  user_id: number;
  ship_type_id: number;
  name: string;
  mining_power: number;
  boost_multiplier: number;
  fuel_cost: number;
  is_alive: number;
  is_active: number;
  expires_at: string;
  last_fueled_at: string;
  last_repaired_at: string;
  rarity: string;
  color: string;
  envelope_source: string;
}

interface Envelope {
  id: number;
  user_id: number;
  envelope_type: string;
  is_opened: number;
  created_at: string;
}

interface Transaction {
  id: number;
  user_id: number;
  type: string;
  cosmic_amount: number;
  usdc_amount: number;
  status: string;
  description: string;
  created_at: string;
}

interface MarketListing {
  id: number;
  ship_id: number;
  seller_id: number;
  price_cosmic: number;
  is_active: number;
  ship_name: string;
  ship_rarity: string;
  ship_color: string;
  mining_power: number;
  expires_at: string;
  seller_wallet: string;
}

export default function DashboardPage() {
  const { publicKey, connected, signMessage } = useWallet();
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [user, setUser] = useState<UserData | null>(null);
  const [ships, setShips] = useState<Ship[]>([]);
  const [envelopes, setEnvelopes] = useState<Envelope[]>([]);
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [listings, setListings] = useState<MarketListing[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [minedAmount, setMinedAmount] = useState(0);
  const [envCosts, setEnvCosts] = useState<Record<string, number>>(ENV_COSTS);

  useEffect(() => {
    fetch(`${API}/game/config`)
      .then(r => r.json())
      .then((cfg: Record<string, string>) => {
        if (cfg.envelopeBronzeCost) {
          setEnvCosts({
            bronze: parseInt(cfg.envelopeBronzeCost) || 2000,
            silver: parseInt(cfg.envelopeSilverCost) || 10000,
            gold: parseInt(cfg.envelopeGoldCost) || 50000,
          });
        }
      })
      .catch(() => {});
  }, []);

  const headers = (): Record<string, string> => ({
    "Content-Type": "application/json",
    "x-user-id": String(user?.id || ""),
  });

  const login = useCallback(async () => {
    if (!publicKey) return;
    setLoading(true);
    try {
      const r = await fetch(`${API}/game/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress: publicKey.toBase58() }),
      });
      const data = await r.json();
      setUser(data);
      await refreshState(data.id);
    } catch (e: any) {
      setMessage("Login failed: " + e.message);
    }
    setLoading(false);
  }, [publicKey]);

  const refreshState = async (uid?: number) => {
    const id = uid || user?.id;
    if (!id) return;
    try {
      const r = await fetch(`${API}/simulate/state`, {
        headers: { "Content-Type": "application/json", "x-user-id": String(id) },
      });
      const data = await r.json();
      setUser(data.user);
      setShips(data.ships || []);
      setEnvelopes(data.envelopes || []);
      setTxs(data.transactions || []);
    } catch (e: any) {
      setMessage("Failed to load state");
    }
  };

  useEffect(() => {
    if (connected && publicKey && !user) login();
  }, [connected, publicKey, user, login]);

  const call = async (endpoint: string, body: any, successMsg: string) => {
    setLoading(true);
    setMessage("");
    try {
      const r = await fetch(`${API}${endpoint}`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (data.error) { setMessage(`❌ ${data.error}`); setLoading(false); return; }
      setMessage(`✅ ${successMsg}`);
      await refreshState();
    } catch (e: any) {
      setMessage(`❌ ${e.message}`);
    }
    setLoading(false);
  };

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: "overview", label: "Overview", icon: "📊" },
    { id: "fleet", label: "Fleet", icon: "🚀" },
    { id: "mine", label: "Mine", icon: "⛏️" },
    { id: "shop", label: "Shop", icon: "🏪" },
    { id: "staking", label: "Staking", icon: "⛓️" },
    { id: "marketplace", label: "Market", icon: "🏛️" },
    { id: "history", label: "History", icon: "📋" },
  ];

  const cosmicDisplay = (n: number) => (n || 0).toLocaleString();

  if (!connected) {
    return (
      <div className="min-h-screen stars-bg flex items-center justify-center p-8">
        <div className="text-center">
          <h1 className="text-4xl font-bold glow-text mb-4">Dashboard</h1>
          <p className="text-gray-400 mb-6">Connect your wallet to access your mining dashboard</p>
          <WalletMultiButton className="btn-primary text-lg!" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen stars-bg flex items-center justify-center p-8">
        <div className="text-center">
          <p className="text-gray-400 mb-4">Loading your dashboard...</p>
          <div className="animate-spin w-8 h-8 border-2 border-[#6c5ce7] border-t-transparent rounded-full mx-auto" />
        </div>
      </div>
    );
  }

  const aliveShips = ships.filter((s) => s.is_alive);
  const deadShips = ships.filter((s) => !s.is_alive);
  const unopenedEnvs = envelopes.filter((e) => !e.is_opened);
  const boostPercent = Math.min(Math.floor((user.cosmic_staked / 2000) * 3), 30);

  const rarityColors: Record<string, string> = {
    Common: "text-gray-400", Uncommon: "text-green-400", Rare: "text-[#00cec9]",
    Ultrarare: "text-[#6c5ce7]", Epic: "text-purple-400", Legendary: "text-[#fdcb6e]",
  };
  const rarityBgs: Record<string, string> = {
    Common: "bg-gray-500", Uncommon: "bg-green-500", Rare: "bg-[#00cec9]",
    Ultrarare: "bg-[#6c5ce7]", Epic: "bg-purple-500", Legendary: "bg-[#fdcb6e]",
  };

  return (
    <div className="min-h-screen stars-bg">
      {/* Header */}
      <header className="bg-[#1a1a3e]/80 backdrop-blur-sm border-b border-gray-800 px-4 md:px-8">
        <div className="max-w-7xl mx-auto flex items-center justify-between py-3">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold glow-text">CosmicMiners</h1>
            <span className="text-xs text-gray-500 hidden sm:inline">Dashboard</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-xs text-gray-400">Balance</p>
              <p className="text-sm font-bold text-[#fdcb6e]">{cosmicDisplay(user.cosmic_balance)} $COSMIC</p>
            </div>
            <WalletMultiButton className="!bg-[#6c5ce7] !rounded-xl !px-3 !py-1.5 !text-xs !min-w-0" />
          </div>
        </div>
      </header>

      {/* Mobile Balance Bar */}
      <div className="sm:hidden bg-[#0a0a1a] px-4 py-2 border-b border-gray-800 flex items-center gap-4 text-sm">
        <span className="text-gray-400">💰</span>
        <span className="font-bold text-[#fdcb6e]">{cosmicDisplay(user.cosmic_balance)} $COSMIC</span>
        <span className="text-gray-500">|</span>
        <span className="text-gray-400">⛓️</span>
        <span className="font-bold text-[#a29bfe]">{cosmicDisplay(user.cosmic_staked)}</span>
      </div>

      {/* Message Toast */}
      {message && (
        <div className="fixed top-4 right-4 z-50 bg-[#1a1a3e] border border-gray-700 rounded-xl px-4 py-3 text-sm shadow-xl animate-fade-in">
          {message}
          <button onClick={() => setMessage("")} className="ml-3 text-gray-500 hover:text-white">✕</button>
        </div>
      )}

      {/* Tab Nav */}
      <nav className="max-w-7xl mx-auto px-4 md:px-8 pt-4 pb-2 flex gap-1 overflow-x-auto">
        {tabs.map((tab) => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold whitespace-nowrap transition-all ${
              activeTab === tab.id ? "bg-[#6c5ce7] text-white" : "text-gray-400 hover:text-white hover:bg-[#1a1a3e]"
            }`}
          >
            <span>{tab.icon}</span>
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 md:px-8 py-6">
        {activeTab === "overview" && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold glow-text">📊 Overview</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
                <p className="text-xs text-gray-400">$COSMIC Balance</p>
                <p className="text-2xl font-bold text-[#fdcb6e]">{cosmicDisplay(user.cosmic_balance)}</p>
              </div>
              <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
                <p className="text-xs text-gray-400">Staked</p>
                <p className="text-2xl font-bold text-[#a29bfe]">{cosmicDisplay(user.cosmic_staked)}</p>
              </div>
              <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
                <p className="text-xs text-gray-400">Total Mined</p>
                <p className="text-2xl font-bold text-[#00cec9]">{cosmicDisplay(user.total_mined)}</p>
              </div>
              <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
                <p className="text-xs text-gray-400">Active Ships</p>
                <p className="text-2xl font-bold">{aliveShips.length}/{ships.length}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
                <h3 className="font-bold mb-3">🎲 Envelopes</h3>
                <p className="text-gray-400 text-sm">Unopened: <span className="text-white font-bold">{unopenedEnvs.length}</span></p>
                <p className="text-gray-400 text-sm">Opened: <span className="text-white font-bold">{envelopes.length - unopenedEnvs.length}</span></p>
              </div>
              <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
                <h3 className="font-bold mb-3">⛓️ Staking Boost</h3>
                <p className="text-gray-400 text-sm">Current: <span className="text-[#a29bfe] font-bold">{boostPercent}%</span></p>
                <p className="text-gray-400 text-sm">Max: <span className="text-[#fdcb6e] font-bold">30%</span></p>
                <p className="text-gray-500 text-xs mt-2">{Math.floor((user.cosmic_staked || 0) / 2000)} units staked</p>
              </div>
            </div>
            {ships.length === 0 && (
              <div className="bg-[#1a1a3e] rounded-xl p-8 text-center border border-gray-700">
                <p className="text-4xl mb-4">🚀</p>
                <p className="text-gray-400 mb-4">You don&apos;t have any ships yet!</p>
                <button onClick={() => setActiveTab("shop")} className="btn-primary text-sm">Buy an Envelope</button>
              </div>
            )}
            <div className="flex gap-3">
              <button onClick={() => setActiveTab("mine")} className="btn-primary text-sm">⛏️ Mine Now</button>
              <button onClick={() => setActiveTab("shop")} className="btn-secondary text-sm">🏪 Shop</button>
            </div>
          </div>
        )}

        {activeTab === "fleet" && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold glow-text">🚀 Fleet</h2>
            {ships.length === 0 ? (
              <div className="bg-[#1a1a3e] rounded-xl p-8 text-center border border-gray-700">
                <p className="text-gray-400">No ships yet. Buy an envelope from the Shop!</p>
              </div>
            ) : (
              <>
                {aliveShips.length > 0 && (
                  <div>
                    <h3 className="text-lg font-bold text-[#00cec9] mb-3">🟢 Active ({aliveShips.length})</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {aliveShips.map((ship) => (
                        <div key={ship.id} className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700 hover:border-[#6c5ce7]/50 transition-all">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-sm">{ship.name}</span>
                            <span className={`text-xs px-2 py-0.5 rounded font-bold text-black ${rarityBgs[ship.rarity] || "bg-gray-500"}`}>{ship.rarity}</span>
                          </div>
                          <div className="space-y-1 text-sm text-gray-400">
                            <p>⛏️ {ship.mining_power}/h × {ship.boost_multiplier}x</p>
                            <p>⛽ Fuel: {ship.fuel_cost}/period</p>
                            <p>📅 Exp: {ship.expires_at?.slice(0, 10)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {deadShips.length > 0 && (
                  <div>
                    <h3 className="text-lg font-bold text-red-400 mb-3">💀 Expired ({deadShips.length})</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {deadShips.map((ship) => (
                        <div key={ship.id} className="bg-[#1a1a1a] rounded-xl p-4 border border-red-900 opacity-70">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-sm text-gray-500">{ship.name}</span>
                            <span className="text-xs px-2 py-0.5 rounded font-bold text-black bg-gray-600">{ship.rarity}</span>
                          </div>
                          <div className="space-y-1 text-sm text-gray-600">
                            <p>⛏️ Was: {ship.mining_power}/h</p>
                            <p>💀 Expired: {ship.expires_at?.slice(0, 10)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === "mine" && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold glow-text">⛏️ Mining Console</h2>
            {aliveShips.length === 0 ? (
              <div className="bg-[#1a1a3e] rounded-xl p-8 text-center border border-gray-700">
                <p className="text-gray-400">No active ships to mine with. Buy an envelope!</p>
                <button onClick={() => setActiveTab("shop")} className="btn-primary text-sm mt-4">Go to Shop</button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  {aliveShips.map((ship) => (
                    <div key={ship.id} className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-sm">{ship.name}</span>
                        <span className={`text-xs px-2 py-0.5 rounded font-bold text-black ${rarityBgs[ship.rarity] || "bg-gray-500"}`}>{ship.rarity}</span>
                      </div>
                      <p className="text-sm text-gray-400">
                        ⛏️ <span className="text-[#fdcb6e]">{ship.mining_power}</span>/h × {ship.boost_multiplier}x
                      </p>
                      <p className="text-xs text-gray-500">⛽ {ship.fuel_cost} fuel per period</p>
                    </div>
                  ))}
                </div>
                <div className="bg-[#1a1a3e] rounded-xl p-6 border border-gray-700">
                  <h3 className="font-bold mb-3">Claim Rewards</h3>
                  <p className="text-gray-400 text-sm mb-4">Your ships are mining automatically. Claim your accumulated $COSMIC.</p>
                  <button
                    onClick={() => call("/game/claim", {}, `Claimed mining rewards! +${minedAmount} $COSMIC`)}
                    disabled={loading}
                    className="btn-primary text-sm disabled:opacity-50"
                  >
                    {loading ? "Claiming..." : "⛏️ Claim All"}
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
                    <h4 className="font-bold text-sm mb-2">⛽ Fuel</h4>
                    <p className="text-xs text-gray-400">Deducted every 3 days. Ships stop if balance is too low.</p>
                  </div>
                  <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
                    <h4 className="font-bold text-sm mb-2">🔧 Repair</h4>
                    <p className="text-xs text-gray-400">Deducted every 30 days. Ships die if not repaired.</p>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === "shop" && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold glow-text">🏪 Shop</h2>
            {/* Buy $COSMIC */}
            <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
              <h3 className="font-bold mb-3">💰 Buy / Sell $COSMIC</h3>
              <div className="flex flex-wrap gap-3">
                <button onClick={() => call("/simulate/buy-cosmic", { usdcAmount: 10 }, "Bought $COSMIC!")} disabled={loading} className="btn-primary text-sm disabled:opacity-50">Buy $10</button>
                <button onClick={() => call("/simulate/buy-cosmic", { usdcAmount: 50 }, "Bought $COSMIC!")} disabled={loading} className="btn-primary text-sm disabled:opacity-50">Buy $50</button>
                <button onClick={() => call("/simulate/buy-cosmic", { usdcAmount: 100 }, "Bought $COSMIC!")} disabled={loading} className="btn-primary text-sm disabled:opacity-50">Buy $100</button>
                <button onClick={() => call("/simulate/sell-cosmic", { cosmicAmount: Math.min(5000, user.cosmic_balance) }, "Sold $COSMIC!")} disabled={loading || user.cosmic_balance < 100} className="btn-secondary text-sm disabled:opacity-50">Sell 5,000</button>
              </div>
              <p className="text-xs text-gray-500 mt-2">Price: 1 $COSMIC = $0.01 USDC • 5% fee</p>
            </div>
            {/* Envelopes */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { type: "bronze", ships: "Common to Rare", color: "border-[#b2bec3]", btnColor: "bg-[#b2bec3] text-black" },
                { type: "silver", ships: "Rare to Epic", color: "border-[#00cec9]", btnColor: "bg-[#00cec9] text-black" },
                { type: "gold", ships: "Epic to Legendary", color: "border-[#fdcb6e]", btnColor: "bg-[#fdcb6e] text-black" },
              ].map((env) => {
                const cost = envCosts[env.type] || ENV_COSTS[env.type];
                return (
                <div key={env.type} className={`bg-[#1a1a3e] rounded-xl p-4 border-2 ${env.color}`}>
                  <h3 className="font-bold text-lg capitalize mb-1">{env.type}</h3>
                  <p className="text-sm text-gray-400 mb-1">{cost.toLocaleString()} $COSMIC</p>
                  <p className="text-xs text-gray-500 mb-4">{env.ships}</p>
                  <button
                    onClick={() => call("/game/buy-envelope", { type: env.type }, `Bought ${env.type} envelope!`)}
                    disabled={loading || user.cosmic_balance < cost}
                    className={`w-full py-2 rounded-xl font-bold text-sm disabled:opacity-30 ${env.btnColor}`}
                  >
                    {loading ? "..." : `Buy ${env.type}`}
                  </button>
                </div>
                );
              })}
            </div>
            {/* Open Envelopes */}
            {unopenedEnvs.length > 0 && (
              <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
                <h3 className="font-bold mb-3">📦 Unopened Envelopes ({unopenedEnvs.length})</h3>
                <div className="flex flex-wrap gap-2 mb-4">
                  {unopenedEnvs.map((env) => (
                    <span key={env.id} className={`text-xs px-2 py-1 rounded font-bold ${
                      env.envelope_type === "gold" ? "bg-[#fdcb6e] text-black" :
                      env.envelope_type === "silver" ? "bg-[#00cec9] text-black" :
                      "bg-gray-500 text-white"
                    }`}>
                      {env.envelope_type} #{env.id}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => call("/game/open-envelope", { envelopeId: unopenedEnvs[0].id }, "Envelope opened!")}
                  disabled={loading}
                  className="btn-primary text-sm disabled:opacity-50"
                >
                  🎲 Open Next
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === "staking" && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold glow-text">⛓️ Staking</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
                <p className="text-xs text-gray-400">Staked $COSMIC</p>
                <p className="text-2xl font-bold text-[#a29bfe]">{cosmicDisplay(user.cosmic_staked)}</p>
              </div>
              <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
                <p className="text-xs text-gray-400">Current Boost</p>
                <p className="text-2xl font-bold text-[#fdcb6e]">{boostPercent}%</p>
              </div>
              <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
                <p className="text-xs text-gray-400">Units Staked</p>
                <p className="text-2xl font-bold">{Math.floor((user.cosmic_staked || 0) / 2000)}</p>
              </div>
            </div>
            <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
              <h3 className="font-bold mb-3">Stake $COSMIC</h3>
              <p className="text-xs text-gray-400 mb-3">Lock 2,000 $COSMIC per unit for +3% mining boost (max 30%)</p>
              <div className="flex gap-2">
                <button onClick={() => call("/game/stake", { amount: 2000 }, "Staked 2,000 $COSMIC!")} disabled={loading || user.cosmic_balance < 2000}
                  className="btn-primary text-sm disabled:opacity-50">Stake 2,000</button>
                <button onClick={() => call("/game/stake", { amount: 10000 }, "Staked 10,000 $COSMIC!")} disabled={loading || user.cosmic_balance < 10000 || boostPercent >= 30}
                  className="btn-primary text-sm disabled:opacity-50">Stake 10,000</button>
              </div>
            </div>
            <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
              <h3 className="font-bold mb-3">Staking on Ships</h3>
              {aliveShips.length === 0 ? (
                <p className="text-gray-500 text-sm">No active ships to stake on.</p>
              ) : (
                <div className="space-y-2">
                  {aliveShips.slice(0, 3).map((ship) => (
                    <div key={ship.id} className="flex items-center justify-between text-sm p-2 bg-[#0a0a1a] rounded-lg">
                      <span>{ship.name}</span>
                      <span className="text-[#a29bfe]">{ship.boost_multiplier}x</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "marketplace" && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold glow-text">🏛️ Marketplace</h2>
            <div className="bg-[#1a1a3e] rounded-xl p-4 border border-gray-700">
              <h3 className="font-bold mb-3">Listings</h3>
              {listings.length === 0 ? (
                <p className="text-gray-500 text-sm">No active listings. Marketplace coming soon!</p>
              ) : (
                <div className="space-y-2">
                  {listings.map((l) => (
                    <div key={l.id} className="flex items-center justify-between text-sm p-3 bg-[#0a0a1a] rounded-lg">
                      <div>
                        <span className="font-bold">{l.ship_name}</span>
                        <span className={`ml-2 text-xs ${rarityColors[l.ship_rarity] || "text-gray-400"}`}>{l.ship_rarity}</span>
                      </div>
                      <span className="text-[#fdcb6e]">{l.price_cosmic.toLocaleString()} $COSMIC</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "history" && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold glow-text">📋 Transaction History</h2>
            {txs.length === 0 ? (
              <div className="bg-[#1a1a3e] rounded-xl p-8 text-center border border-gray-700">
                <p className="text-gray-400">No transactions yet.</p>
              </div>
            ) : (
              <div className="bg-[#1a1a3e] rounded-xl border border-gray-700 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-gray-400 border-b border-gray-700">
                      <th className="p-3 text-left">Type</th>
                      <th className="p-3 text-left">$COSMIC</th>
                      <th className="p-3 text-left">USDC</th>
                      <th className="p-3 text-left">Status</th>
                      <th className="p-3 text-left hidden md:table-cell">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {txs.map((tx) => (
                      <tr key={tx.id} className="border-b border-gray-800 hover:bg-[#0a0a1a]/50">
                        <td className="p-3">
                          <span className={`text-xs px-2 py-0.5 rounded ${
                            tx.type === "mining" ? "bg-green-800 text-green-300" :
                            tx.type === "buy" ? "bg-blue-800 text-blue-300" :
                            tx.type === "sell" ? "bg-red-800 text-red-300" :
                            "bg-yellow-800 text-yellow-300"
                          }`}>{tx.type}</span>
                        </td>
                        <td className="p-3 text-[#fdcb6e]">{tx.cosmic_amount?.toLocaleString() || 0}</td>
                        <td className="p-3">${tx.usdc_amount || 0}</td>
                        <td className="p-3">{tx.status}</td>
                        <td className="p-3 text-gray-500 hidden md:table-cell">{tx.created_at?.slice(0, 10)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
