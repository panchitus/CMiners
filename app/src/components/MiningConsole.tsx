"use client";

import { FC, useState } from "react";

interface Ship {
  id: number;
  name: string;
  rarity: "Common" | "Rare" | "Legendary";
  miningPower: number;
  price: number;
  image: string;
  desc: string;
}

interface Props {
  ship: Ship;
  onMine: (amount: number) => void;
  cosmicBalance: number;
}

export const MiningConsole: FC<Props> = ({ ship, onMine, cosmicBalance }) => {
  const [mining, setMining] = useState(false);
  const [lastMined, setLastMined] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);

  const startMining = () => {
    setMining(true);
    setProgress(0);
    const interval = setInterval(() => {
      setProgress((p) => {
        const next = p + 10;
        if (next >= 100) {
          clearInterval(interval);
          const mined = ship.miningPower;
          setLastMined(mined);
          onMine(mined);
          setMining(false);
          return 100;
        }
        return next;
      });
    }, 500);
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="ship-card text-center mb-6">
        <div className="text-6xl mb-2">{ship.image}</div>
        <h3 className="text-2xl font-bold">{ship.name}</h3>
        <p className="text-gray-400">Mining Power: {ship.miningPower} $COSMIC/hour</p>
      </div>

      <div className="ship-card text-center">
        <h3 className="text-xl font-bold mb-6">Mining Console</h3>

        {mining ? (
          <div className="mb-6">
            <p className="text-[#00cec9] mb-2 animate-pulse">Mining in progress...</p>
            <div className="w-full bg-gray-700 rounded-full h-4 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${progress}%`, background: "linear-gradient(90deg, #6c5ce7, #00cec9)" }}
              />
            </div>
            <p className="text-sm text-gray-400 mt-2">{progress}%</p>
          </div>
        ) : lastMined !== null ? (
          <div className="mb-6">
            <p className="text-2xl text-[#fdcb6e] font-bold">+{lastMined} $COSMIC</p>
            <p className="text-gray-400 text-sm">Mined successfully!</p>
          </div>
        ) : (
          <p className="text-gray-400 mb-6">Ready to mine</p>
        )}

        <div className="flex items-center justify-center gap-4">
          <button onClick={startMining} disabled={mining} className="btn-primary disabled:opacity-50">
            {mining ? "⏳ Mining..." : "⛏️ Start Mining"}
          </button>
        </div>

        <div className="mt-6 pt-4 border-t border-gray-700">
          <p className="text-sm text-gray-400">
            Total Balance: <span className="text-[#fdcb6e] font-bold">{cosmicBalance} $COSMIC</span>
          </p>
        </div>
      </div>
    </div>
  );
};
