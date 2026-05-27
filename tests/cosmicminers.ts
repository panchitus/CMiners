import * as anchor from "@project-serum/anchor";
import { Program, BN } from "@project-serum/anchor";
import { PublicKey, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { expect } from "chai";

describe("cosmicminers", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  let program: Program;
  let gameKeypair: Keypair;
  let shipTypeKeypair: Keypair;
  let playerKeypair: Keypair;
  let cosmicMint: PublicKey;
  let solVault: Keypair;

  before(async () => {
    gameKeypair = Keypair.generate();
    shipTypeKeypair = Keypair.generate();
    playerKeypair = Keypair.generate();
    solVault = Keypair.generate();
  });

  it("Initializes the game", async () => {
    const tx = await program.methods
      .initializeGame()
      .accounts({
        game: gameKeypair.publicKey,
        cosmicMint,
        solVault: solVault.publicKey,
        authority: provider.wallet.publicKey,
      })
      .signers([gameKeypair])
      .rpc();

    const game = await program.account.game.fetch(gameKeypair.publicKey);
    expect(game.authority.toString()).to.equal(provider.wallet.publicKey.toString());
    expect(game.cosmicPrice.toNumber()).to.equal(1_000_000_000);
  });

  it("Registers a ship type", async () => {
    const tx = await program.methods
      .registerShipType("Scout", { common: {} }, new BN(10), new BN(100))
      .accounts({
        game: gameKeypair.publicKey,
        shipType: shipTypeKeypair.publicKey,
        authority: provider.wallet.publicKey,
      })
      .signers([shipTypeKeypair])
      .rpc();

    const shipType = await program.account.shipType.fetch(shipTypeKeypair.publicKey);
    expect(shipType.name).to.equal("Scout");
    expect(shipType.miningPower.toNumber()).to.equal(10);
  });

  it("Mints a ship for a player", async () => {
    const tx = await program.methods
      .mintShip()
      .accounts({
        game: gameKeypair.publicKey,
        shipType: shipTypeKeypair.publicKey,
        player: playerKeypair.publicKey,
        authority: provider.wallet.publicKey,
      })
      .signers([playerKeypair])
      .rpc();

    const player = await program.account.player.fetch(playerKeypair.publicKey);
    expect(player.shipName).to.equal("Ship #0");
    expect(player.cosmicBalance.toNumber()).to.equal(0);
    expect(player.isInitialized).to.be.true;
  });

  it("Mines cosmic tokens", async () => {
    const tx = await program.methods
      .mineCosmic()
      .accounts({
        player: playerKeypair.publicKey,
      })
      .rpc();

    const player = await program.account.player.fetch(playerKeypair.publicKey);
    expect(player.cosmicBalance.toNumber()).to.be.greaterThan(0);
  });
});
