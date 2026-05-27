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
  cosmicBalance: number;
  onBuyCosmic: (amount: number) => void;
  ships: Ship[];
  playerShips: number[];
  onBuyShip: (shipId: number) => void;
}

const COSMIC_PACKS = [
  { sol: 0.1, cosmic: 100, label: "Starter Pack" },
  { sol: 0.5, cosmic: 500, label: "Miner Pack" },
  { sol: 1.0, cosmic: 1000, label: "Explorer Pack" },
  { sol: 5.0, cosmic: 5000, label: "Galaxy Pack" },
];

export const CosmicShop: FC<Props> = ({ cosmicBalance, onBuyCosmic, ships, playerShips, onBuyShip }) => {
  return (
    <div className="max-w-6xl mx-auto">
      <h2 className="text-3xl font-bold mb-6 glow-text">Cosmic Shop</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
            <span>⛽</span> Buy $COSMIC
          </h3>
          <div className="space-y-3">
            {COSMIC_PACKS.map((pack) => (
              <div key={pack.label} className="ship-card flex items-center justify-between">
                <div>
                  <p className="font-bold">{pack.label}</p>
                  <p className="text-sm text-gray-400">{pack.sol} SOL = {pack.cosmic} $COSMIC</p>
                </div>
                <button
                  onClick={() => onBuyCosmic(pack.cosmic)}
                  className="btn-secondary text-sm"
                >
                  Buy
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
            <span>🚀</span> Ships
          </h3>
          <div className="space-y-3">
            {ships
              .filter((s) => !playerShips.includes(s.id))
              .map((ship) => (
                <div key={ship.id} className="ship-card flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{ship.image}</span>
                    <div>
                      <p className="font-bold">{ship.name}</p>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full ${
                          ship.rarity === "Legendary"
                            ? "bg-[#fdcb6e] text-black"
                            : ship.rarity === "Rare"
                            ? "bg-[#00cec9] text-black"
                            : "bg-gray-500 text-white"
                        }`}
                      >
                        {ship.rarity}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[#fdcb6e] font-bold">{ship.price} $COSMIC</p>
                    <button
                      onClick={() => onBuyShip(ship.id)}
                      disabled={cosmicBalance < ship.price}
                      className="text-sm text-[#00cec9] hover:underline disabled:text-gray-600 disabled:no-underline"
                    >
                      {cosmicBalance < ship.price ? "Not enough" : "Buy"}
                    </button>
                  </div>
                </div>
              ))}
            {ships.filter((s) => !playerShips.includes(s.id)).length === 0 && (
              <p className="text-gray-500 text-center py-8">You have all ships! 🎉</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
