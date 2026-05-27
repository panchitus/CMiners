"use client";

import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

export default function TestPage() {
  const { publicKey, connected, signMessage } = useWallet();
  const [userId, setUserId] = useState<number | null>(null);
  const [state, setState] = useState<any>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const addLog = (msg: string) => setLogs((l) => [msg, ...l].slice(0, 50));

  const headers = (): Record<string, string> => ({
    "Content-Type": "application/json",
    "x-user-id": String(userId || ""),
  });

  const login = async () => {
    setLoading(true);
    const wallet = publicKey!.toBase58();
    const r = await fetch(`${API}/game/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ walletAddress: wallet }),
    });
    const data = await r.json();
    setUserId(data.id);
    addLog(`✅ Logged in: ${wallet.slice(0, 8)}... (ID: ${data.id})`);
    await refreshState();
    setLoading(false);
  };

  const refreshState = async () => {
    if (!userId) return;
    const r = await fetch(`${API}/simulate/state`, { headers: headers() });
    const data = await r.json();
    setState(data);
  };

  const seed = async () => {
    setLoading(true);
    const r = await fetch(`${API}/simulate/seed`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ walletAddress: publicKey!.toBase58() }),
    });
    const data = await r.json();
    addLog(`🌱 ${data.message}`);
    await refreshState();
    setLoading(false);
  };

  const buyCosmic = async () => {
    setLoading(true);
    const r = await fetch(`${API}/simulate/buy-cosmic`, {
      method: "POST", headers: headers(),
      body: JSON.stringify({ usdcAmount: 100 }),
    });
    const data = await r.json();
    addLog(`💰 ${data.message}`);
    await refreshState();
    setLoading(false);
  };

  const sellCosmic = async () => {
    setLoading(true);
    const amount = state?.user?.cosmic_balance || 0;
    if (amount < 100) { addLog("⚠️ Need at least 100 $COSMIC to sell"); setLoading(false); return; }
    const sellAmount = Math.min(amount, 5000);
    const r = await fetch(`${API}/simulate/sell-cosmic`, {
      method: "POST", headers: headers(),
      body: JSON.stringify({ cosmicAmount: sellAmount }),
    });
    const data = await r.json();
    addLog(`💸 ${data.message}`);
    await refreshState();
    setLoading(false);
  };

  const buyEnvelope = async (type: string) => {
    setLoading(true);
    const cost = type === "bronze" ? 2000 : type === "silver" ? 10000 : 50000;
    if ((state?.user?.cosmic_balance || 0) < cost) {
      addLog(`⚠️ Need ${cost} $COSMIC for ${type} envelope`);
      setLoading(false);
      return;
    }
    const r = await fetch(`${API}/game/buy-envelope`, {
      method: "POST", headers: headers(),
      body: JSON.stringify({ type }),
    });
    const data = await r.json();
    addLog(`📦 Bought ${type} envelope`);
    await refreshState();
    setLoading(false);
  };

  const openEnvelope = async () => {
    setLoading(true);
    const envelope = state?.envelopes?.find((e: any) => !e.is_opened);
    if (!envelope) { addLog("⚠️ No unopened envelopes"); setLoading(false); return; }
    const r = await fetch(`${API}/game/open-envelope`, {
      method: "POST", headers: headers(),
      body: JSON.stringify({ envelopeId: envelope.id }),
    });
    const data = await r.json();
    addLog(`🎲 Opened → ${data.rarity} ${data.color} (${data.miningPower}/h, ${data.lifespanDays}d)`);
    await refreshState();
    setLoading(false);
  };

  const claimMining = async () => {
    setLoading(true);
    const r = await fetch(`${API}/game/claim`, {
      method: "POST", headers: headers(),
    });
    const data = await r.json();
    addLog(`⛏️ ${data.message}`);
    await refreshState();
    setLoading(false);
  };

  const stake = async () => {
    setLoading(true);
    const aliveShip = state?.ships?.find((s: any) => s.is_alive);
    if (!aliveShip) { addLog("⚠️ No alive ship to stake on"); setLoading(false); return; }
    const r = await fetch(`${API}/game/stake`, {
      method: "POST", headers: headers(),
      body: JSON.stringify({ shipId: aliveShip.id, amount: 2000 }),
    });
    const data = await r.json();
    addLog(`⛓️ Staked 2000 $COSMIC → boost ${data.boostMultiplier}x`);
    await refreshState();
    setLoading(false);
  };

  const fullCycle = async () => {
    setLoading(true);
    const r = await fetch(`${API}/simulate/full-cycle`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ walletAddress: publicKey!.toBase58() }),
    });
    const data = await r.json();
    for (const line of data.results) addLog(line);
    setState(data);
    setLoading(false);
  };

  const configs = [
    { label: "🌱 Seed", action: seed, color: "bg-green-600", desc: "+50,000 $COSMIC + envelope" },
    { label: "💰 Buy $COSMIC", action: buyCosmic, color: "bg-blue-600", desc: "$100 → $COSMIC" },
    { label: "💸 Sell $COSMIC", action: sellCosmic, color: "bg-red-600", desc: "Sell 5,000 $COSMIC" },
    { label: "📦 Buy Bronze", action: () => buyEnvelope("bronze"), color: "bg-gray-500", desc: "2,000 $COSMIC" },
    { label: "📦 Buy Silver", action: () => buyEnvelope("silver"), color: "bg-cyan-600", desc: "10,000 $COSMIC" },
    { label: "📦 Buy Gold", action: () => buyEnvelope("gold"), color: "bg-yellow-600", desc: "50,000 $COSMIC" },
    { label: "🎲 Open Envelope", action: openEnvelope, color: "bg-purple-600", desc: "Random ship" },
    { label: "⛏️ Claim Mining", action: claimMining, color: "bg-orange-600", desc: "Earn $COSMIC" },
    { label: "⛓️ Stake", action: stake, color: "bg-indigo-600", desc: "2,000 $COSMIC → +3%" },
    { label: "🔄 Full Cycle", action: fullCycle, color: "bg-pink-600", desc: "Buy→Open→Mine→Sell" },
  ];

  return (
    <div className="min-h-screen stars-bg p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-2 glow-text">🧪 Test Mode</h1>
        <p className="text-gray-400 mb-6">Simula el ciclo completo sin USDC real</p>

        {!connected ? (
          <div className="text-center py-16">
            <p className="text-gray-400 mb-4">Connect your wallet to start testing</p>
          </div>
        ) : !userId ? (
          <div className="text-center py-16">
            <button onClick={login} className="btn-primary text-lg">🔑 Login to Test</button>
          </div>
        ) : (
          <>
            {/* Balance Bar */}
            <div className="bg-[#1a1a3e] rounded-xl p-4 mb-6 flex items-center gap-6">
              <div>
                <p className="text-xs text-gray-400">$COSMIC Balance</p>
                <p className="text-2xl font-bold text-[#fdcb6e]">{state?.user?.cosmic_balance?.toLocaleString() || 0}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Staked</p>
                <p className="text-xl font-bold text-[#a29bfe]">{state?.user?.cosmic_staked?.toLocaleString() || 0}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Ships Alive</p>
                <p className="text-xl font-bold text-[#00cec9]">{state?.ships?.filter((s: any) => s.is_alive).length || 0}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Envelopes</p>
                <p className="text-xl font-bold">{state?.envelopes?.filter((e: any) => !e.is_opened).length || 0}</p>
              </div>
              <button onClick={refreshState} className="ml-auto text-[#6c5ce7] hover:underline text-sm">🔄 Refresh</button>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
              {configs.map((c) => (
                <button key={c.label} onClick={c.action} disabled={loading}
                  className={`${c.color} text-white p-3 rounded-xl font-bold text-sm hover:opacity-90 disabled:opacity-50 transition-all`}>
                  <div>{c.label}</div>
                  <div className="text-xs font-normal opacity-75 mt-1">{c.desc}</div>
                </button>
              ))}
            </div>

            {/* Ships */}
            {state?.ships?.length > 0 && (
              <div className="mb-6">
                <h2 className="text-xl font-bold mb-3">🚀 Your Ships</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {state.ships.map((ship: any) => (
                    <div key={ship.id} className={`rounded-xl p-3 border ${ship.is_alive ? "border-gray-600 bg-[#1a1a3e]" : "border-red-900 bg-[#1a1a1a] opacity-60"}`}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold">{ship.name}</span>
                        <span className={`text-xs px-2 py-0.5 rounded ${
                          ship.rarity === "Legendary" ? "bg-[#fdcb6e] text-black" :
                          ship.rarity === "Epic" ? "bg-purple-500 text-white" :
                          ship.rarity === "Rare" || ship.rarity === "Ultrarare" ? "bg-[#00cec9] text-black" :
                          "bg-gray-500 text-white"
                        }`}>{ship.rarity}</span>
                      </div>
                      <p className="text-xs text-gray-400">{ship.mining_power}/h × {ship.boost_multiplier}x boost</p>
                      <p className="text-xs text-gray-500">Exp: {ship.expires_at?.slice(0, 10)}</p>
                      {!ship.is_alive && <p className="text-xs text-red-400">💀 Expired</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Envelopes */}
            {state?.envelopes?.filter((e: any) => !e.is_opened).length > 0 && (
              <div className="mb-6">
                <h2 className="text-xl font-bold mb-3">📦 Unopened Envelopes</h2>
                <div className="flex gap-2">
                  {state.envelopes.filter((e: any) => !e.is_opened).map((e: any) => (
                    <span key={e.id} className={`px-3 py-1 rounded text-sm font-bold ${
                      e.envelope_type === "gold" ? "bg-[#fdcb6e] text-black" :
                      e.envelope_type === "silver" ? "bg-[#00cec9] text-black" :
                      "bg-gray-500 text-white"
                    }`}>{e.envelope_type} #{e.id}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Logs */}
            <div className="bg-black/50 rounded-xl p-4">
              <h2 className="font-bold mb-2 text-sm text-gray-400">📝 Activity Log</h2>
              <div className="max-h-60 overflow-y-auto space-y-1">
                {logs.map((log, i) => (
                  <p key={i} className="text-xs font-mono text-gray-300">{log}</p>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
