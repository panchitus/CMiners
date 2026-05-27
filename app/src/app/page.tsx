"use client";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useState } from "react";
import Link from "next/link";

export default function Home() {
  const { publicKey, connected } = useWallet();

  const features = [
    { icon: "🚀", title: "Fleet Management", desc: "Manage your mining fleet" },
    { icon: "⛏️", title: "Auto Mining", desc: "Ships mine 24/7 automatically" },
    { icon: "💰", title: "$COSMIC Economy", desc: "Buy/sell $COSMIC at $0.01" },
    { icon: "🎲", title: "Gacha Envelopes", desc: "Pull for rare ships" },
    { icon: "⛓️", title: "Staking", desc: "Boost mining up to 30%" },
    { icon: "🏪", title: "Marketplace", desc: "Trade ships with players" },
  ];

  const steps = [
    {
      icon: "🧾",
      title: "Buy an Envelope",
      desc: "Choose Bronze, Silver, or Gold tier",
    },
    {
      icon: "🎁",
      title: "Open & Reveal",
      desc: "Get a random rarity ship",
    },
    {
      icon: "⛏️",
      title: "Start Mining",
      desc: "Earn $COSMIC automatically",
    },
  ];

  const tiers = [
    {
      name: "Bronze",
      price: "2,000 $COSMIC",
      ships: "Common to Rare",
      color: "text-[#b2bec3]",
      border: "border-[#b2bec3]",
      glow: "shadow-[#b2bec3]/20",
      bg: "from-[#b2bec3]/10",
      rates: [
        { label: "Common", pct: "60%", color: "text-[#b2bec3]" },
        { label: "Uncommon", pct: "30%", color: "text-green-400" },
        { label: "Rare", pct: "10%", color: "text-[#00cec9]" },
      ],
    },
    {
      name: "Silver",
      price: "10,000 $COSMIC",
      ships: "Rare to Epic",
      color: "text-[#00cec9]",
      border: "border-[#00cec9]",
      glow: "shadow-[#00cec9]/20",
      bg: "from-[#00cec9]/10",
      rates: [
        { label: "Rare", pct: "55%", color: "text-[#00cec9]" },
        { label: "Epic", pct: "35%", color: "text-[#6c5ce7]" },
        { label: "Legendary", pct: "10%", color: "text-[#fdcb6e]" },
      ],
    },
    {
      name: "Gold",
      price: "50,000 $COSMIC",
      ships: "Epic to Legendary",
      color: "text-[#fdcb6e]",
      border: "border-[#fdcb6e]",
      glow: "shadow-[#fdcb6e]/20",
      bg: "from-[#fdcb6e]/10",
      rates: [
        { label: "Epic", pct: "50%", color: "text-[#6c5ce7]" },
        { label: "Legendary", pct: "40%", color: "text-[#fdcb6e]" },
        { label: "Mythic", pct: "10%", color: "text-red-400" },
      ],
    },
  ];

  return (
    <div className="min-h-screen stars-bg">
      <div className={`relative min-h-screen flex flex-col items-center justify-center px-4 ${connected ? "pb-16" : ""}`}>
        <nav className="absolute top-0 left-0 right-0 flex items-center justify-between p-4 md:p-6 max-w-7xl mx-auto w-full">
          <h1 className="text-xl font-bold glow-text">CosmicMiners</h1>
          {connected && (
            <div className="flex items-center gap-3">
              <span className="text-sm text-gray-400">{publicKey?.toBase58().slice(0, 6)}...</span>
              <WalletMultiButton className="!bg-[#6c5ce7] !rounded-xl !px-4 !py-2 !text-sm !min-w-0" />
            </div>
          )}
        </nav>

        <div className="text-center max-w-4xl mx-auto">
          <div className="flex items-center justify-center gap-3 mb-6">
            <span className="text-4xl md:text-5xl animate-bounce" style={{ animationDelay: "0s" }}>🚀</span>
            <span className="text-4xl md:text-5xl animate-bounce" style={{ animationDelay: "0.2s" }}>🛸</span>
            <span className="text-4xl md:text-5xl animate-bounce" style={{ animationDelay: "0.4s" }}>🚢</span>
          </div>

          <h1 className="text-6xl md:text-8xl font-bold mb-4 glow-text bg-gradient-to-r from-[#6c5ce7] via-[#00cec9] to-[#fdcb6e] bg-clip-text text-transparent">
            CosmicMiners
          </h1>

          <p className="text-lg md:text-xl text-gray-400 mb-2">Mine $COSMIC across the Solana galaxy</p>

          <div className="flex items-center justify-center gap-2 text-sm text-gray-500 mb-8">
            <span className="inline-block w-2 h-2 rounded-full bg-[#00cec9] animate-pulse" />
            <span>Solana Blockchain</span>
            <span className="mx-2">•</span>
            <span className="inline-block w-2 h-2 rounded-full bg-[#fdcb6e] animate-pulse" style={{ animationDelay: "0.5s" }} />
            <span>1B $COSMIC Supply</span>
          </div>

          {connected ? (
            <Link href="/dashboard" className="btn-primary inline-block text-lg px-8 py-4">
              Go to Dashboard
            </Link>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <WalletMultiButton className="btn-primary text-lg!" />
              <p className="text-gray-500 text-sm">Connect your Solana wallet to start mining</p>
            </div>
          )}
        </div>

        <div className="absolute bottom-8 left-0 right-0 flex justify-center">
          <div className="animate-bounce text-gray-500 text-2xl">↓</div>
        </div>
      </div>

      <section className="px-4 py-20 max-w-6xl mx-auto">
        <h2 className="text-3xl md:text-4xl font-bold glow-text text-center mb-16">
          How It <span className="text-[#00cec9]">Works</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((step, i) => (
            <div key={step.title} className="relative bg-[#1a1a3e] rounded-xl p-6 md:p-8 border border-gray-700 text-center group hover:border-[#6c5ce7]/50 transition-all duration-300">
              <div className="absolute -top-4 -left-4 w-10 h-10 rounded-full bg-[#6c5ce7] flex items-center justify-center font-bold text-lg shadow-lg shadow-[#6c5ce7]/30">
                {i + 1}
              </div>
              <div className="text-5xl mb-4">{step.icon}</div>
              <h3 className="text-xl font-bold mb-2">{step.title}</h3>
              <p className="text-gray-400">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-4 py-20 bg-[#0a0a1a]/80">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold glow-text text-center mb-4">
            Game <span className="text-[#fdcb6e]">Features</span>
          </h2>
          <p className="text-gray-500 text-center mb-16 max-w-xl mx-auto">
            Everything you need to build your cosmic mining empire
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => (
              <div key={f.title} className="bg-[#1a1a3e] rounded-xl p-6 border border-gray-700 hover:border-[#6c5ce7]/50 transition-all duration-300 group">
                <div className="text-4xl mb-4 group-hover:scale-110 transition-transform duration-300">{f.icon}</div>
                <h3 className="text-lg font-bold mb-2">{f.title}</h3>
                <p className="text-gray-400 text-sm">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-20 max-w-6xl mx-auto">
        <h2 className="text-3xl md:text-4xl font-bold glow-text text-center mb-4">
          Envelope <span className="text-[#6c5ce7]">Tiers</span>
        </h2>
        <p className="text-gray-500 text-center mb-16 max-w-xl mx-auto">
          Choose your tier and pull for rare ships
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={`bg-[#1a1a3e] rounded-xl p-6 md:p-8 border-2 ${tier.border} ${tier.glow} shadow-xl bg-gradient-to-b ${tier.bg} to-transparent text-center group hover:-translate-y-2 transition-all duration-300`}
            >
              <div className={`text-5xl mb-4 ${tier.color}`}>
                {tier.name === "Bronze" ? "🥉" : tier.name === "Silver" ? "🥈" : "🥇"}
              </div>
              <h3 className={`text-2xl font-bold mb-2 ${tier.color}`}>{tier.name}</h3>
              <p className="text-gray-400 text-sm mb-1">{tier.price}</p>
              <p className="text-gray-500 text-xs mb-6">{tier.ships}</p>

              <div className="space-y-3">
                {tier.rates.map((r) => (
                  <div key={r.label} className="flex items-center justify-between">
                    <span className={r.color}>{r.label}</span>
                    <span className="text-gray-400 font-bold">{r.pct}</span>
                  </div>
                ))}
              </div>

              <button
                className={`mt-6 w-full py-3 rounded-xl font-bold transition-all duration-300 border ${tier.border} ${tier.color} hover:bg-white/5`}
              >
                Buy {tier.name}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="px-4 py-12 bg-[#1a1a3e]/50 border-y border-gray-800">
        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
          <div>
            <p className="text-3xl md:text-4xl font-bold text-[#00cec9]">18</p>
            <p className="text-gray-400 mt-1">Ship Types</p>
          </div>
          <div>
            <p className="text-3xl md:text-4xl font-bold text-[#fdcb6e]">1B</p>
            <p className="text-gray-400 mt-1">$COSMIC Supply</p>
          </div>
          <div>
            <p className="text-3xl md:text-4xl font-bold text-[#6c5ce7]">Solana</p>
            <p className="text-gray-400 mt-1">Blockchain</p>
          </div>
        </div>
      </section>

      <footer className="px-4 py-8 max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-gray-500 text-sm">
        <p>© 2026 CosmicMiners. All rights reserved.</p>
        <div className="flex items-center gap-4">
          <Link href="/admin" className="hover:text-[#6c5ce7] transition-colors">Admin</Link>
          <Link href="/test" className="hover:text-[#6c5ce7] transition-colors">Test</Link>
        </div>
      </footer>
    </div>
  );
}
