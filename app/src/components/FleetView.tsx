"use client";

import { FC } from "react";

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
  ships: Ship[];
  playerShips: number[];
  selectedShip: number | null;
  onSelect: (shipId: number) => void;
}

export const FleetView: FC<Props> = ({ ships, playerShips, selectedShip, onSelect }) => {
  const owned = ships.filter((s) => playerShips.includes(s.id));

  return (
    <div className="max-w-6xl mx-auto">
      <h2 className="text-3xl font-bold mb-2 glow-text">Your Fleet</h2>
      <p className="text-gray-400 mb-8">{owned.length} ship{owned.length !== 1 ? "s" : ""} in fleet</p>

      {owned.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-6xl mb-4">🚀</p>
          <p className="text-gray-400">No ships yet. Visit the Shop to buy your first ship!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {owned.map((ship) => (
            <button
              key={ship.id}
              onClick={() => onSelect(ship.id)}
              className={`ship-card rarity-${ship.rarity.toLowerCase()} text-center cursor-pointer ${
                selectedShip === ship.id ? "ring-2 ring-[#6c5ce7]" : ""
              }`}
            >
              <div className="text-5xl mb-3">{ship.image}</div>
              <h3 className="text-xl font-bold">{ship.name}</h3>
              <span
                className={`inline-block px-3 py-1 rounded-full text-xs font-bold mb-2 ${
                  ship.rarity === "Legendary"
                    ? "bg-[#fdcb6e] text-black"
                    : ship.rarity === "Rare"
                    ? "bg-[#00cec9] text-black"
                    : "bg-gray-500 text-white"
                }`}
              >
                {ship.rarity}
              </span>
              <p className="text-gray-400 text-sm">Power: {ship.miningPower}</p>
              {selectedShip === ship.id && (
                <p className="text-[#00cec9] text-sm mt-2">✓ Selected for mining</p>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
