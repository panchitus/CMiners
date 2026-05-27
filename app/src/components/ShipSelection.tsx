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
  onBuy: (shipId: number) => void;
  cosmicBalance: number;
}

export const ShipSelection: FC<Props> = ({ ships, onBuy, cosmicBalance }) => {
  return (
    <div className="max-w-6xl mx-auto">
      <h2 className="text-3xl font-bold mb-2 glow-text">Choose Your Ship</h2>
      <p className="text-gray-400 mb-8">Select a starship to begin mining $COSMIC</p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {ships.map((ship) => (
          <div
            key={ship.id}
            className={`ship-card rarity-${ship.rarity.toLowerCase()} text-center`}
          >
            <div className="text-6xl mb-4">{ship.image}</div>
            <h3 className="text-2xl font-bold mb-1">{ship.name}</h3>
            <span
              className={`inline-block px-3 py-1 rounded-full text-xs font-bold mb-3 ${
                ship.rarity === "Legendary"
                  ? "bg-[#fdcb6e] text-black"
                  : ship.rarity === "Rare"
                  ? "bg-[#00cec9] text-black"
                  : "bg-gray-500 text-white"
              }`}
            >
              {ship.rarity}
            </span>
            <p className="text-gray-400 text-sm mb-4">{ship.desc}</p>
            <p className="text-sm text-gray-400">Mining Power: <span className="text-white font-bold">{ship.miningPower}</span></p>
            <p className="text-sm text-gray-400 mb-4">Price: <span className="text-[#fdcb6e] font-bold">{ship.price} $COSMIC</span></p>
            <button
              onClick={() => onBuy(ship.id)}
              disabled={cosmicBalance < ship.price}
              className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {cosmicBalance < ship.price ? `Need ${ship.price - cosmicBalance} more $COSMIC` : "Buy Ship"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
