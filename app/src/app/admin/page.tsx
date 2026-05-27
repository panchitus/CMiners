"use client";

import { useState, useEffect } from "react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

type Tab = "config" | "ships" | "users" | "treasury" | "transactions" | "envelopes";

interface ShipForm {
  rarity: string;
  color: string;
  miningPower: string;
  envelopeSource: string;
  probability: string;
  roiDays: string;
  lifespanDays: string;
  fuelCost: string;
}

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<Tab>("config");
  const [adminKey, setAdminKey] = useState("");
  const [authenticated, setAuthenticated] = useState(false);

  if (!authenticated) {
    return (
      <div className="min-h-screen stars-bg flex items-center justify-center p-8">
        <div className="bg-[#1a1a3e] rounded-xl p-8 max-w-md w-full">
          <h1 className="text-2xl font-bold mb-4 glow-text">Admin Panel</h1>
          <input
            type="password"
            placeholder="Admin Key"
            value={adminKey}
            onChange={(e) => setAdminKey(e.target.value)}
            className="w-full p-3 rounded-lg bg-[#0a0a1a] text-white border border-gray-700 mb-4"
          />
          <button onClick={() => setAuthenticated(true)} className="btn-primary w-full">
            Login
          </button>
        </div>
      </div>
    );
  }

  const headers = { "Content-Type": "application/json", "x-admin-key": adminKey };

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: "config", label: "Config", icon: "⚙️" },
    { id: "ships", label: "Ships", icon: "🚀" },
    { id: "users", label: "Users", icon: "👥" },
    { id: "treasury", label: "Treasury", icon: "💰" },
    { id: "transactions", label: "Transactions", icon: "📋" },
    { id: "envelopes", label: "Envelopes", icon: "📦" },
  ];

  return (
    <div className="min-h-screen stars-bg p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold mb-6 glow-text">⚙️ Admin Panel</h1>

        <nav className="flex flex-wrap gap-2 mb-8">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all text-sm ${
                activeTab === tab.id
                  ? "bg-[#6c5ce7] text-white"
                  : "bg-[#1a1a3e] text-gray-400 hover:bg-[#2a2a5e]"
              }`}
            >
              <span>{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </nav>

        {activeTab === "config" && <ConfigPanel headers={headers} />}
        {activeTab === "ships" && <ShipsPanel headers={headers} />}
        {activeTab === "users" && <UsersPanel headers={headers} />}
        {activeTab === "treasury" && <TreasuryPanel headers={headers} />}
        {activeTab === "transactions" && <TransactionsPanel headers={headers} />}
        {activeTab === "envelopes" && <EnvelopesPanel headers={headers} />}
      </div>
    </div>
  );
}

function ConfigPanel({ headers }: { headers: Record<string, string> }) {
  const [config, setConfig] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`${API}/admin/config`, { headers })
      .then((r) => r.json())
      .then(setConfig);
  }, []);

  const save = async () => {
    setSaving(true);
    await fetch(`${API}/admin/config`, {
      method: "PUT", headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify(config),
    });
    setSaving(false);
  };

  const groups = [
    { label: "💰 Pricing", keys: ["cosmicPriceUsdc", "feeBuy", "feeSell", "feeMarketplace"] },
    { label: "🏛️ Treasury Split", keys: ["treasurySplit", "teamSplit", "marketingSplit"] },
    { label: "📦 Envelopes", keys: ["envelopeBronzeCost", "envelopeSilverCost", "envelopeGoldCost"] },
    { label: "⛏️ Mining", keys: ["minClaimsHours", "maxAccumulatedHours", "shipLifespanMultiplier"] },
    { label: "⛽ Fuel Costs", keys: ["fuelCommon", "fuelUncommon", "fuelRare", "fuelUltrarare", "fuelEpic", "fuelLegendary"] },
    { label: "🔧 Repair", keys: ["repairBronze", "repairSilver", "repairGold", "fullRepairPercent"] },
    { label: "📈 Staking", keys: ["stakePerUnit", "stakeBoostPercent", "stakeMaxBoost"] },
    { label: "🛡️ Limits", keys: ["maxWithdrawDailyUsdc", "withdrawCooldownHours", "minWithdrawUsdc"] },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold">Game Configuration</h2>
        <button onClick={save} disabled={saving} className="btn-primary text-sm">
          {saving ? "Saving..." : "💾 Save All"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {groups.map((group) => (
          <div key={group.label} className="bg-[#1a1a3e] rounded-xl p-4">
            <h3 className="font-bold text-[#00cec9] mb-3">{group.label}</h3>
            <div className="space-y-3">
              {group.keys.map((key) => (
                <div key={key}>
                  <label className="text-xs text-gray-400 block mb-1">{key}</label>
                  <input
                    type="text"
                    value={config[key] || ""}
                    onChange={(e) => setConfig({ ...config, [key]: e.target.value })}
                    className="w-full p-2 rounded-lg bg-[#0a0a1a] text-white border border-gray-700 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ShipsPanel({ headers }: { headers: Record<string, string> }) {
  const [ships, setShips] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<any>({});
  const [newShip, setNewShip] = useState<ShipForm>({
    rarity: "", color: "", miningPower: "", envelopeSource: "bronze",
    probability: "", roiDays: "", lifespanDays: "", fuelCost: ""
  });

  useEffect(() => {
    fetch(`${API}/admin/ships`, { headers }).then((r) => r.json()).then(setShips);
  }, []);

  const updateShip = async (id: number) => {
    await fetch(`${API}/admin/ships/${id}`, {
      method: "PUT", headers,
      body: JSON.stringify(editForm),
    });
    setEditingId(null);
    const updated = await fetch(`${API}/admin/ships`, { headers }).then((r) => r.json());
    setShips(updated);
  };

  const deleteShip = async (id: number) => {
    if (!confirm("Delete this ship type?")) return;
    await fetch(`${API}/admin/ships/${id}`, { method: "DELETE", headers });
    setShips(ships.filter((s) => s.id !== id));
  };

  const addShip = async () => {
    await fetch(`${API}/admin/ships`, {
      method: "POST", headers,
      body: JSON.stringify({
        rarity: newShip.rarity,
        color: newShip.color,
        mining_power: parseFloat(newShip.miningPower),
        envelope_source: newShip.envelopeSource,
        probability: parseFloat(newShip.probability),
        roi_days: parseInt(newShip.roiDays),
        lifespan_days: parseInt(newShip.lifespanDays),
        fuel_cost: parseInt(newShip.fuelCost),
      }),
    });
    setNewShip({ rarity: "", color: "", miningPower: "", envelopeSource: "bronze", probability: "", roiDays: "", lifespanDays: "", fuelCost: "" });
    const updated = await fetch(`${API}/admin/ships`, { headers }).then((r) => r.json());
    setShips(updated);
  };

  const colorMap: Record<string, string> = { Bronze: "#b2bec3", Silver: "#00cec9", Gold: "#fdcb6e" };

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">🚀 Ship Types</h2>

      {/* Add new */}
      <div className="bg-[#1a1a3e] rounded-xl p-4 mb-6">
        <h3 className="font-bold text-[#00cec9] mb-3">Add New Ship</h3>
        <div className="grid grid-cols-4 gap-3 text-sm">
          {(["rarity", "color", "miningPower", "envelopeSource", "probability", "roiDays", "lifespanDays", "fuelCost"] as const).map((f) => (
            <div key={f}>
              <label className="text-xs text-gray-400">{f}</label>
              {f === "envelopeSource" ? (
                <select value={newShip[f]} onChange={(e) => setNewShip({ ...newShip, [f]: e.target.value })}
                  className="w-full p-2 rounded bg-[#0a0a1a] text-white border border-gray-700">
                  <option value="bronze">Bronze</option>
                  <option value="silver">Silver</option>
                  <option value="gold">Gold</option>
                </select>
              ) : (
                <input type="text" value={newShip[f]} onChange={(e) => setNewShip({ ...newShip, [f]: e.target.value })}
                  className="w-full p-2 rounded bg-[#0a0a1a] text-white border border-gray-700" />
              )}
            </div>
          ))}
        </div>
        <button onClick={addShip} className="btn-primary text-sm mt-3">+ Add Ship</button>
      </div>

      {/* Ships table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-400 border-b border-gray-700">
              <th className="p-2 text-left">ID</th>
              <th className="p-2 text-left">Rarity</th>
              <th className="p-2 text-left">Color</th>
              <th className="p-2 text-left">Power</th>
              <th className="p-2 text-left">Source</th>
              <th className="p-2 text-left">Prob</th>
              <th className="p-2 text-left">ROI</th>
              <th className="p-2 text-left">Lifespan</th>
              <th className="p-2 text-left">Fuel</th>
              <th className="p-2 text-left">Active</th>
              <th className="p-2 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {ships.map((ship: any) => (
              <tr key={ship.id} className="border-b border-gray-800 hover:bg-[#1a1a3e]">
                {editingId === ship.id ? (
                  <>
                    <td className="p-2">{ship.id}</td>
                    {["rarity", "color", "mining_power", "envelope_source", "probability", "roi_days", "lifespan_days", "fuel_cost"].map((f) => (
                      <td key={f} className="p-2">
                        <input type="text" defaultValue={ship[f]}
                          onChange={(e) => setEditForm({ ...editForm, [f]: isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value) })}
                          className="w-20 p-1 rounded bg-[#0a0a1a] text-white border border-gray-700 text-xs" />
                      </td>
                    ))}
                    <td className="p-2">
                      <input type="checkbox" defaultChecked={ship.is_active === 1}
                        onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked ? 1 : 0 })} />
                    </td>
                    <td className="p-2 flex gap-1">
                      <button onClick={() => updateShip(ship.id)} className="text-green-400 text-xs">Save</button>
                      <button onClick={() => setEditingId(null)} className="text-gray-400 text-xs">Cancel</button>
                    </td>
                  </>
                ) : (
                  <>
                    <td className="p-2">{ship.id}</td>
                    <td className="p-2">{ship.rarity}</td>
                    <td className="p-2">
                      <span style={{ color: colorMap[ship.color] || "white" }}>●</span> {ship.color}
                    </td>
                    <td className="p-2">{ship.mining_power}</td>
                    <td className="p-2">
                      <span className={`text-xs px-2 py-0.5 rounded ${
                        ship.envelope_source === "bronze" ? "bg-[#b2bec3] text-black" :
                        ship.envelope_source === "silver" ? "bg-[#00cec9] text-black" :
                        "bg-[#fdcb6e] text-black"
                      }`}>{ship.envelope_source}</span>
                    </td>
                    <td className="p-2">{(ship.probability * 100).toFixed(1)}%</td>
                    <td className="p-2">{ship.roi_days}d</td>
                    <td className="p-2">{ship.lifespan_days}d</td>
                    <td className="p-2">{ship.fuel_cost}</td>
                    <td className="p-2">{ship.is_active ? "✅" : "❌"}</td>
                    <td className="p-2 flex gap-1">
                      <button onClick={() => { setEditingId(ship.id); setEditForm({}); }} className="text-[#00cec9] text-xs">Edit</button>
                      <button onClick={() => deleteShip(ship.id)} className="text-red-400 text-xs">Del</button>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function UsersPanel({ headers }: { headers: Record<string, string> }) {
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetch(`${API}/admin/users?page=${page}&limit=50`, { headers })
      .then((r) => r.json())
      .then((d) => { setUsers(d.users); setTotal(d.total); });
  }, [page]);

  const banUser = async (id: number, ban: boolean) => {
    await fetch(`${API}/admin/users/${id}`, {
      method: "PUT", headers,
      body: JSON.stringify({ is_banned: ban ? 1 : 0 }),
    });
    setUsers(users.map((u) => (u.id === id ? { ...u, is_banned: ban ? 1 : 0 } : u)));
  };

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">👥 Users ({total})</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-400 border-b border-gray-700">
              <th className="p-2">ID</th>
              <th className="p-2">Wallet</th>
              <th className="p-2">$COSMIC</th>
              <th className="p-2">Staked</th>
              <th className="p-2">Mined</th>
              <th className="p-2">Spent</th>
              <th className="p-2">Admin</th>
              <th className="p-2">Status</th>
              <th className="p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u: any) => (
              <tr key={u.id} className="border-b border-gray-800 hover:bg-[#1a1a3e]">
                <td className="p-2">{u.id}</td>
                <td className="p-2 font-mono text-xs">{u.wallet_address?.slice(0, 12)}...</td>
                <td className="p-2 text-[#fdcb6e]">{u.cosmic_balance}</td>
                <td className="p-2">{u.cosmic_staked}</td>
                <td className="p-2">{u.total_mined}</td>
                <td className="p-2">{u.total_spent}</td>
                <td className="p-2">{u.is_admin ? "👑" : "-"}</td>
                <td className="p-2">{u.is_banned ? "🔴 Banned" : "🟢 Active"}</td>
                <td className="p-2">
                  {u.is_banned ? (
                    <button onClick={() => banUser(u.id, false)} className="text-green-400 text-xs">Unban</button>
                  ) : (
                    <button onClick={() => banUser(u.id, true)} className="text-red-400 text-xs">Ban</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2 mt-4">
        <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-primary text-sm disabled:opacity-50">← Prev</button>
        <span className="px-4 py-2 text-gray-400">Page {page}</span>
        <button disabled={page * 50 >= total} onClick={() => setPage(page + 1)} className="btn-primary text-sm disabled:opacity-50">Next →</button>
      </div>
    </div>
  );
}

function TreasuryPanel({ headers }: { headers: Record<string, string> }) {
  const [data, setData] = useState<any>({});

  useEffect(() => {
    fetch(`${API}/admin/treasury`, { headers }).then((r) => r.json()).then(setData);
  }, []);

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">💰 Treasury Dashboard</h2>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <div className="bg-[#1a1a3e] rounded-xl p-4">
          <p className="text-gray-400 text-sm">USDC Balance</p>
          <p className="text-2xl font-bold text-[#00cec9]">${data.treasury?.usdc_balance || 0}</p>
        </div>
        <div className="bg-[#1a1a3e] rounded-xl p-4">
          <p className="text-gray-400 text-sm">$COSMIC Circ.</p>
          <p className="text-2xl font-bold text-[#fdcb6e]">{(data.treasury?.cosmic_circulating || 0).toLocaleString()}</p>
        </div>
        <div className="bg-[#1a1a3e] rounded-xl p-4">
          <p className="text-gray-400 text-sm">Users</p>
          <p className="text-2xl font-bold">{data.users || 0}</p>
        </div>
        <div className="bg-[#1a1a3e] rounded-xl p-4">
          <p className="text-gray-400 text-sm">Active Ships</p>
          <p className="text-2xl font-bold">{data.activeShips || 0}</p>
        </div>
        <div className="bg-[#1a1a3e] rounded-xl p-4">
          <p className="text-gray-400 text-sm">Total Mined</p>
          <p className="text-2xl font-bold text-[#a29bfe]">{(data.totalMined || 0).toLocaleString()}</p>
        </div>
      </div>

      <h3 className="font-bold mb-3">Recent Transactions</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-400 border-b border-gray-700">
              <th className="p-2">ID</th>
              <th className="p-2">Type</th>
              <th className="p-2">$COSMIC</th>
              <th className="p-2">USDC</th>
              <th className="p-2">Status</th>
              <th className="p-2">Description</th>
              <th className="p-2">Date</th>
            </tr>
          </thead>
          <tbody>
            {(data.recentTransactions || []).map((tx: any) => (
              <tr key={tx.id} className="border-b border-gray-800 text-xs">
                <td className="p-2">{tx.id}</td>
                <td className="p-2">
                  <span className={`px-2 py-0.5 rounded ${
                    tx.type === "mining" ? "bg-green-800 text-green-300" :
                    tx.type === "buy" ? "bg-blue-800 text-blue-300" :
                    tx.type === "sell" ? "bg-red-800 text-red-300" :
                    tx.type === "fuel" || tx.type === "repair" || tx.type === "stake" ? "bg-yellow-800 text-yellow-300" :
                    "bg-gray-800 text-gray-300"
                  }`}>{tx.type}</span>
                </td>
                <td className="p-2">{(tx.cosmic_amount || 0).toLocaleString()}</td>
                <td className="p-2">${tx.usdc_amount || 0}</td>
                <td className="p-2">{tx.status}</td>
                <td className="p-2 text-gray-400">{tx.description || "-"}</td>
                <td className="p-2 text-gray-500">{tx.created_at?.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TransactionsPanel({ headers }: { headers: Record<string, string> }) {
  const [txs, setTxs] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetch(`${API}/admin/transactions?page=${page}&limit=50`, { headers })
      .then((r) => r.json())
      .then((d) => { setTxs(d.transactions); setTotal(d.total); });
  }, [page]);

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">📋 All Transactions ({total})</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-400 border-b border-gray-700">
              <th className="p-2">ID</th>
              <th className="p-2">User</th>
              <th className="p-2">Type</th>
              <th className="p-2">$COSMIC</th>
              <th className="p-2">USDC</th>
              <th className="p-2">Fee</th>
              <th className="p-2">Status</th>
              <th className="p-2">Desc</th>
              <th className="p-2">Date</th>
            </tr>
          </thead>
          <tbody>
            {txs.map((tx: any) => (
              <tr key={tx.id} className="border-b border-gray-800 text-xs">
                <td className="p-2">{tx.id}</td>
                <td className="p-2 font-mono text-gray-400">{tx.wallet_address?.slice(0, 8)}...</td>
                <td className="p-2">{tx.type}</td>
                <td className="p-2">{tx.cosmic_amount?.toLocaleString() || 0}</td>
                <td className="p-2">${tx.usdc_amount || 0}</td>
                <td className="p-2">${tx.fee_usdc || 0}</td>
                <td className="p-2">{tx.status}</td>
                <td className="p-2 text-gray-500">{tx.description || "-"}</td>
                <td className="p-2 text-gray-500">{tx.created_at?.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2 mt-4">
        <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-primary text-sm disabled:opacity-50">←</button>
        <span className="px-4 py-2 text-gray-400">Page {page}</span>
        <button disabled={page * 50 >= total} onClick={() => setPage(page + 1)} className="btn-primary text-sm disabled:opacity-50">→</button>
      </div>
    </div>
  );
}

function EnvelopesPanel({ headers }: { headers: Record<string, string> }) {
  const [envelopes, setEnvelopes] = useState<any[]>([]);

  useEffect(() => {
    fetch(`${API}/admin/envelopes`, { headers }).then((r) => r.json()).then(setEnvelopes);
  }, []);

  const opened = envelopes.filter((e) => e.is_opened).length;
  const unopened = envelopes.filter((e) => !e.is_opened).length;

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">📦 Envelopes</h2>
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-[#1a1a3e] rounded-xl p-4">
          <p className="text-gray-400 text-sm">Total</p>
          <p className="text-2xl font-bold">{envelopes.length}</p>
        </div>
        <div className="bg-[#1a1a3e] rounded-xl p-4">
          <p className="text-gray-400 text-sm">Opened</p>
          <p className="text-2xl font-bold text-[#00cec9]">{opened}</p>
        </div>
        <div className="bg-[#1a1a3e] rounded-xl p-4">
          <p className="text-gray-400 text-sm">Unopened</p>
          <p className="text-2xl font-bold text-[#fdcb6e]">{unopened}</p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-400 border-b border-gray-700">
              <th className="p-2">ID</th>
              <th className="p-2">User</th>
              <th className="p-2">Type</th>
              <th className="p-2">Status</th>
              <th className="p-2">Date</th>
            </tr>
          </thead>
          <tbody>
            {envelopes.map((e: any) => (
              <tr key={e.id} className="border-b border-gray-800 text-xs">
                <td className="p-2">{e.id}</td>
                <td className="p-2 font-mono text-gray-400">{e.wallet_address?.slice(0, 12)}...</td>
                <td className="p-2">
                  <span className={`px-2 py-0.5 rounded ${
                    e.envelope_type === "bronze" ? "bg-[#b2bec3] text-black" :
                    e.envelope_type === "silver" ? "bg-[#00cec9] text-black" :
                    "bg-[#fdcb6e] text-black"
                  }`}>{e.envelope_type}</span>
                </td>
                <td className="p-2">{e.is_opened ? "✅ Opened" : "📦 Sealed"}</td>
                <td className="p-2 text-gray-500">{e.created_at?.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
