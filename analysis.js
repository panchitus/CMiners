const PRICE = 0.01;
const FEE_SELL = 0.05;
const TREASURY = 0.80;

const ENV = { bronze: 2000, silver: 10000, gold: 50000 };
const MINING = { bronze: 1.0615, silver: 5.7453, gold: 29.844 };
const FUEL = { bronze: 85.5, silver: 477.5, gold: 1480 };
const REPAIR = { bronze: 200, silver: 1000, gold: 5000 };

function sim(label, players, dist, sellRate) {
  const t = dist.reduce((a,b)=>a+b,0);
  const nB = Math.round(players * dist[0] / t);
  const nS = Math.round(players * dist[1] / t);
  const nG = players - nB - nS;

  const usdcIn = (nB*ENV.bronze + nS*ENV.silver + nG*ENV.gold) * PRICE;
  const treasuryIn = usdcIn * (1 - 0.05) * TREASURY;

  const mineM = (nB*MINING.bronze + nS*MINING.silver + nG*MINING.gold) * 24 * 30;
  const fuelM = nB*FUEL.bronze + nS*FUEL.silver + nG*FUEL.gold;
  const repairM = nB*REPAIR.bronze + nS*REPAIR.silver + nG*REPAIR.gold;
  const netM = mineM - fuelM - repairM;

  const soldM = netM * sellRate;
  const treasuryOut = soldM * PRICE * (1 - FEE_SELL);
  const months = treasuryIn / treasuryOut;

  const circ = nB*ENV.bronze + nS*ENV.silver + nG*ENV.gold;

  console.log(`=== ${label} ===`);
  console.log(`Jugadores: ${nB}B + ${nS}S + ${nG}G`);
  console.log(`Inflow inicial: $${usdcIn.toFixed(0)}`);
  console.log(`  Treasury: $${treasuryIn.toFixed(0)}`);
  console.log(`  Team+Marketing: $${(usdcIn*0.95*0.20).toFixed(0)}`);
  console.log(`  Fees (5%): $${(usdcIn*0.05).toFixed(0)}`);
  console.log('');
  console.log(`Minado mensual: ${mineM.toFixed(0)} $COSMIC`);
  console.log(`  Combustible: -${fuelM.toFixed(0)}`);
  console.log(`  Reparacion: -${repairM.toFixed(0)}`);
  console.log(`  Neto: ${netM.toFixed(0)} $COSMIC`);
  console.log('');
  console.log(`Ventas (${(sellRate*100).toFixed(0)}% del neto):`);
  console.log(`  Vendido: ${soldM.toFixed(0)} $COSMIC/mes`);
  console.log(`  Pago treasury: $${treasuryOut.toFixed(0)}/mes`);
  console.log(`  Runway: ${months.toFixed(1)} meses`);
  console.log(`  $COSMIC circulante: ${circ.toFixed(0)}`);
  console.log(`  % de 1B supply: ${(circ/1e7).toFixed(2)}%`);
  console.log('');
  console.log(`Si el 40% del neto se gasta en SOBRES (${(netM*0.40).toFixed(0)} $COSMIC):`);
  const newEnvelopes = (netM * 0.40) / ENV.bronze;
  console.log(`  Eso son ~${newEnvelopes.toFixed(0)} sobres Bronce nuevos`);
  console.log(`  Esos sobres generan nuevas naves -> +minado`);
  console.log(`  El treasury no paga nada por esas transacciones`);
  console.log('');
}

console.log('='.repeat(50));
console.log('ANALISIS ECONOMICO COSMICMINERS');
console.log('Precio $COSMIC: $' + PRICE + ' USDC (stablecoin)');
console.log('='.repeat(50));
console.log('');

sim('100 JUGADORES (70% B / 20% S / 10% G)', 100, [70, 20, 10], 0.30);
sim('1,000 JUGADORES (60% B / 30% S / 10% G)', 1000, [60, 30, 10], 0.35);
sim('10,000 JUGADORES (50% B / 30% S / 20% G)', 10000, [50, 30, 20], 0.25);
