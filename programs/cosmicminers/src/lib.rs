use anchor_lang::prelude::*;
use anchor_lang::system_program;
use anchor_spl::token::{self, Token};

declare_id!("Fake111111111111111111111111111111111111111");

#[program]
pub mod cosmicminers {
    use super::*;

    pub fn initialize_game(ctx: Context<InitializeGame>) -> Result<()> {
        let game = &mut ctx.accounts.game;
        game.authority = ctx.accounts.authority.key();
        game.cosmic_mint = ctx.accounts.cosmic_mint.key();
        game.sol_vault = ctx.accounts.sol_vault.key();
        game.cosmic_price = 1_000_000_000; // 1 SOL = 1000 $COSMIC (in lamports)
        game.total_ships_minted = 0;
        Ok(())
    }

    pub fn set_cosmic_price(ctx: Context<SetCosmicPrice>, price: u64) -> Result<()> {
        let game = &mut ctx.accounts.game;
        game.cosmic_price = price;
        Ok(())
    }

    pub fn register_ship_type(
        ctx: Context<RegisterShipType>,
        name: String,
        rarity: Rarity,
        mining_power: u64,
        price_cosmic: u64,
    ) -> Result<()> {
        require!(name.len() <= 32, ErrorCode::NameTooLong);

        let ship_type = &mut ctx.accounts.ship_type;
        let game = &mut ctx.accounts.game;

        ship_type.index = game.total_ship_types;
        ship_type.name = name;
        ship_type.rarity = rarity;
        ship_type.mining_power = mining_power;
        ship_type.price_cosmic = price_cosmic;
        ship_type.game = game.key();
        ship_type.authority = ctx.accounts.authority.key();
        ship_type.is_initialized = true;

        game.total_ship_types = game.total_ship_types
            .checked_add(1)
            .ok_or(ErrorCode::Overflow)?;

        Ok(())
    }

    pub fn mint_ship(ctx: Context<MintShip>) -> Result<()> {
        let game = &mut ctx.accounts.game;
        let ship_type = &ctx.accounts.ship_type;
        let player = &mut ctx.accounts.player;
        let authority = &ctx.accounts.authority;

        require!(!player.is_initialized, ErrorCode::PlayerAlreadyInitialized);

        player.authority = authority.key();
        player.game = game.key();
        player.ship_type = ship_type.key();
        player.ship_name = format!("Ship #{}", game.total_ships_minted);
        player.cosmic_balance = 0;
        player.last_mining_time = Clock::get()?.unix_timestamp;
        player.is_initialized = true;
        player.rarity = ship_type.rarity;
        player.mining_power = ship_type.mining_power;

        game.total_ships_minted = game.total_ships_minted
            .checked_add(1)
            .ok_or(ErrorCode::Overflow)?;

        Ok(())
    }

    pub fn mine_cosmic(ctx: Context<MineCosmic>) -> Result<()> {
        let player = &mut ctx.accounts.player;
        let clock = Clock::get()?;
        let now = clock.unix_timestamp;

        let elapsed = now.checked_sub(player.last_mining_time).ok_or(ErrorCode::Overflow)?;
        let hours_passed = elapsed / 3600;

        require!(hours_passed > 0, ErrorCode::MustWaitOneHour);
        require!(hours_passed <= 24, ErrorCode::MaxMiningWindow);

        let cosmic_mined = player.mining_power
            .checked_mul(hours_passed as u64)
            .ok_or(ErrorCode::Overflow)?;

        player.cosmic_balance = player.cosmic_balance
            .checked_add(cosmic_mined)
            .ok_or(ErrorCode::Overflow)?;

        player.last_mining_time = now;

        emit!(MiningEvent {
            player: player.authority,
            amount: cosmic_mined,
            timestamp: now,
        });

        Ok(())
    }

    pub fn buy_cosmic(ctx: Context<BuyCosmic>, sol_amount: u64) -> Result<()> {
        require!(sol_amount >= 100_000_000, ErrorCode::MinimumOneSOL); // min 0.1 SOL

        let cosmic_amount = sol_amount
            .checked_mul(1000)
            .ok_or(ErrorCode::Overflow)?;

        let player = &mut ctx.accounts.player;
        let authority = &ctx.accounts.authority;

        // Transfer SOL from user to vault
        let transfer_ix = system_program::Transfer {
            from: authority.to_account_info(),
            to: ctx.accounts.sol_vault.to_account_info(),
        };
        let cpi_ctx = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            transfer_ix,
        );
        system_program::transfer(cpi_ctx, sol_amount)?;

        // Mint $COSMIC tokens to player's token account
        let mint_ctx = CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            token::MintTo {
                mint: ctx.accounts.cosmic_mint.to_account_info(),
                to: ctx.accounts.player_cosmic_account.to_account_info(),
                authority: ctx.accounts.authority.to_account_info(),
            },
        );
        token::mint_to(mint_ctx, cosmic_amount)?;

        player.cosmic_balance = player.cosmic_balance
            .checked_add(cosmic_amount)
            .ok_or(ErrorCode::Overflow)?;

        emit!(PurchaseEvent {
            player: authority.key(),
            sol_amount,
            cosmic_amount,
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }

    pub fn withdraw_sol(ctx: Context<WithdrawSol>, amount: u64) -> Result<()> {
        let game = &ctx.accounts.game;
        require!(ctx.accounts.authority.key() == game.authority, ErrorCode::Unauthorized);

        let vault_balance = ctx.accounts.sol_vault.lamports();
        require!(vault_balance >= amount, ErrorCode::InsufficientBalance);

        **ctx.accounts.sol_vault.to_account_info().try_borrow_mut_lamports()? = vault_balance
            .checked_sub(amount)
            .ok_or(ErrorCode::Overflow)?;
        **ctx.accounts.authority.to_account_info().try_borrow_mut_lamports()? = ctx.accounts.authority.lamports()
            .checked_add(amount)
            .ok_or(ErrorCode::Overflow)?;

        Ok(())
    }
}

#[derive(Accounts)]
pub struct InitializeGame<'info> {
    #[account(init, payer = authority, space = 8 + Game::SIZE)]
    pub game: Account<'info, Game>,
    /// CHECK: Cosmic mint address
    pub cosmic_mint: AccountInfo<'info>,
    /// CHECK: SOL vault
    #[account(mut)]
    pub sol_vault: AccountInfo<'info>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SetCosmicPrice<'info> {
    #[account(mut, has_one = authority)]
    pub game: Account<'info, Game>,
    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct RegisterShipType<'info> {
    #[account(mut)]
    pub game: Account<'info, Game>,
    #[account(init, payer = authority, space = 8 + ShipType::SIZE)]
    pub ship_type: Account<'info, ShipType>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct MintShip<'info> {
    #[account(mut)]
    pub game: Account<'info, Game>,
    pub ship_type: Account<'info, ShipType>,
    #[account(init, payer = authority, space = 8 + Player::SIZE)]
    pub player: Account<'info, Player>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct MineCosmic<'info> {
    #[account(mut)]
    pub player: Account<'info, Player>,
}

#[derive(Accounts)]
pub struct BuyCosmic<'info> {
    #[account(mut)]
    pub game: Account<'info, Game>,
    #[account(mut)]
    pub player: Account<'info, Player>,
    /// CHECK: cosmic mint
    #[account(mut)]
    pub cosmic_mint: AccountInfo<'info>,
    /// CHECK: player's cosmic token account
    #[account(mut)]
    pub player_cosmic_account: AccountInfo<'info>,
    /// CHECK: SOL vault
    #[account(mut)]
    pub sol_vault: AccountInfo<'info>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct WithdrawSol<'info> {
    pub game: Account<'info, Game>,
    /// CHECK: SOL vault
    #[account(mut)]
    pub sol_vault: AccountInfo<'info>,
    #[account(mut)]
    pub authority: Signer<'info>,
}

#[account]
pub struct Game {
    pub authority: Pubkey,
    pub cosmic_mint: Pubkey,
    pub sol_vault: Pubkey,
    pub cosmic_price: u64,
    pub total_ships_minted: u64,
    pub total_ship_types: u64,
}

impl Game {
    pub const SIZE: usize = 32 + 32 + 32 + 8 + 8 + 8;
}

#[account]
pub struct ShipType {
    pub index: u64,
    pub name: String,
    pub rarity: Rarity,
    pub mining_power: u64,
    pub price_cosmic: u64,
    pub game: Pubkey,
    pub authority: Pubkey,
    pub is_initialized: bool,
}

impl ShipType {
    pub const SIZE: usize = 8 + 36 + 1 + 8 + 8 + 32 + 32 + 1;
}

#[account]
pub struct Player {
    pub authority: Pubkey,
    pub game: Pubkey,
    pub ship_type: Pubkey,
    pub ship_name: String,
    pub cosmic_balance: u64,
    pub last_mining_time: i64,
    pub is_initialized: bool,
    pub rarity: Rarity,
    pub mining_power: u64,
}

impl Player {
    pub const SIZE: usize = 32 + 32 + 32 + 36 + 8 + 8 + 1 + 1 + 8;
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum Rarity {
    Common,
    Rare,
    Legendary,
}

#[event]
pub struct MiningEvent {
    pub player: Pubkey,
    pub amount: u64,
    pub timestamp: i64,
}

#[event]
pub struct PurchaseEvent {
    pub player: Pubkey,
    pub sol_amount: u64,
    pub cosmic_amount: u64,
    pub timestamp: i64,
}

#[error_code]
pub enum ErrorCode {
    #[msg("Name is too long")]
    NameTooLong,
    #[msg("Overflow")]
    Overflow,
    #[msg("Player already initialized")]
    PlayerAlreadyInitialized,
    #[msg("Must wait at least one hour between mining")]
    MustWaitOneHour,
    #[msg("Maximum mining window is 24 hours")]
    MaxMiningWindow,
    #[msg("Minimum purchase is 0.1 SOL")]
    MinimumOneSOL,
    #[msg("Unauthorized")]
    Unauthorized,
    #[msg("Insufficient balance")]
    InsufficientBalance,
    #[msg("Ship type not initialized")]
    ShipTypeNotInitialized,
}
