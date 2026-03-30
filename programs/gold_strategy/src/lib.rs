use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

declare_id!("GoldStrategySolanaProgram111111111111111111111");

#[program]
pub mod gold_strategy {
    use super::*;

    /// Initialize the protocol with parameters
    pub fn initialize_protocol(
        ctx: Context<InitializeProtocol>,
        treasury_bump: u8,
        fee_percentage: u16, // 100 = 1%
    ) -> Result<()> {
        let protocol_state = &mut ctx.accounts.protocol_state;
        protocol_state.authority = ctx.accounts.authority.key();
        protocol_state.treasury = ctx.accounts.treasury.key();
        protocol_state.fee_percentage = fee_percentage;
        protocol_state.total_gold_ounces = 0;
        protocol_state.cumulative_fees_collected = 0;
        protocol_state.total_gold_purchases = 0;
        protocol_state.treasury_bump = treasury_bump;
        protocol_state.paused = false;

        emit!(ProtocolInitialized {
            authority: ctx.accounts.authority.key(),
            treasury: ctx.accounts.treasury.key(),
            fee_percentage,
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }

    /// Record a transaction and collect fees for gold purchases
    pub fn execute_transaction(
        ctx: Context<ExecuteTransaction>,
        transaction_amount: u64,
    ) -> Result<()> {
        require!(!ctx.accounts.protocol_state.paused, ProtocolPaused);
        require!(transaction_amount > 0, InvalidAmount);

        let protocol = &mut ctx.accounts.protocol_state;
        let fee_amount = (transaction_amount as u128 * protocol.fee_percentage as u128 / 10000) as u64;

        require!(fee_amount > 0, FeeTooSmall);

        // Transfer fee to treasury
        let transfer_instruction = Transfer {
            from: ctx.accounts.user_token_account.to_account_info(),
            to: ctx.accounts.treasury_token_account.to_account_info(),
            authority: ctx.accounts.user.to_account_info(),
        };

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                transfer_instruction,
            ),
            fee_amount,
        )?;

        // Update protocol state
        protocol.cumulative_fees_collected += fee_amount;

        emit!(TransactionExecuted {
            user: ctx.accounts.user.key(),
            transaction_amount,
            fee_amount,
            total_fees: protocol.cumulative_fees_collected,
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }

    /// Record a gold purchase
    /// Called by authorized oracle/keeper to update gold holdings
    pub fn record_gold_purchase(
        ctx: Context<RecordGoldPurchase>,
        gold_ounces: u64,
        purchase_price_usd: u64,
        transaction_hash: String,
    ) -> Result<()> {
        require!(!ctx.accounts.protocol_state.paused, ProtocolPaused);
        require!(
            ctx.accounts.protocol_state.authority == ctx.accounts.authority.key(),
            Unauthorized
        );
        require!(gold_ounces > 0, InvalidAmount);

        let protocol = &mut ctx.accounts.protocol_state;

        // Record purchase in state
        protocol.total_gold_ounces += gold_ounces;
        protocol.total_gold_purchases += 1;

        emit!(GoldPurchaseRecorded {
            gold_ounces,
            purchase_price_usd,
            total_gold_ounces: protocol.total_gold_ounces,
            transaction_hash,
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }

    /// Update the current gold price (from oracle)
    pub fn update_gold_price(
        ctx: Context<UpdateGoldPrice>,
        price_per_ounce: u64, // in cents (e.g., 210000 = $2100)
    ) -> Result<()> {
        require!(
            ctx.accounts.protocol_state.authority == ctx.accounts.authority.key(),
            Unauthorized
        );
        require!(price_per_ounce > 0, InvalidAmount);

        let oracle_state = &mut ctx.accounts.oracle_state;
        oracle_state.gold_price_per_ounce = price_per_ounce;
        oracle_state.last_update = Clock::get()?.unix_timestamp;

        emit!(GoldPriceUpdated {
            price_per_ounce,
            timestamp: oracle_state.last_update,
        });

        Ok(())
    }

    /// Calculate current NAV per token
    /// NAV = (total_gold_ounces * gold_price_per_ounce) / token_supply
    pub fn get_nav(
        ctx: Context<GetNav>,
        token_supply: u64,
    ) -> Result<u64> {
        let protocol = &ctx.accounts.protocol_state;
        let oracle = &ctx.accounts.oracle_state;

        require!(token_supply > 0, InvalidAmount);
        require!(protocol.total_gold_ounces > 0, NoGoldHoldings);

        let total_value_cents = protocol.total_gold_ounces as u128 * oracle.gold_price_per_ounce as u128;
        let nav_per_token_cents = total_value_cents / token_supply as u128;

        Ok(nav_per_token_cents as u64)
    }

    /// Initialize redemption (Phase 3)
    /// Only authority can enable redemptions
    pub fn enable_redemptions(
        ctx: Context<EnableRedemptions>,
        min_redemption_amount: u64,
    ) -> Result<()> {
        require!(
            ctx.accounts.protocol_state.authority == ctx.accounts.authority.key(),
            Unauthorized
        );

        let protocol = &mut ctx.accounts.protocol_state;
        protocol.redemptions_enabled = true;
        protocol.min_redemption_amount = min_redemption_amount;

        emit!(RedemptionsEnabled {
            min_redemption_amount,
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }

    /// Redeem tokens for proportional gold claim
    pub fn redeem_tokens(
        ctx: Context<RedeemTokens>,
        token_amount: u64,
        token_supply: u64,
    ) -> Result<()> {
        let protocol = &ctx.accounts.protocol_state;

        require!(protocol.redemptions_enabled, RedemptionsDisabled);
        require!(token_amount >= protocol.min_redemption_amount, BelowMinRedemption);
        require!(protocol.total_gold_ounces > 0, NoGoldHoldings);

        // Calculate gold amount user is entitled to
        let gold_ounces_entitled = (protocol.total_gold_ounces as u128 * token_amount as u128 / token_supply as u128) as u64;

        require!(gold_ounces_entitled > 0, InsufficientGoldClaim);

        // Burn user's tokens (transfer to burn address or dead account)
        let transfer_instruction = Transfer {
            from: ctx.accounts.user_token_account.to_account_info(),
            to: ctx.accounts.burn_account.to_account_info(),
            authority: ctx.accounts.user.to_account_info(),
        };

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                transfer_instruction,
            ),
            token_amount,
        )?;

        emit!(TokensRedeemed {
            user: ctx.accounts.user.key(),
            token_amount,
            gold_ounces_entitled,
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }

    /// Pause protocol (emergency)
    pub fn pause_protocol(ctx: Context<PauseProtocol>) -> Result<()> {
        require!(
            ctx.accounts.protocol_state.authority == ctx.accounts.authority.key(),
            Unauthorized
        );

        ctx.accounts.protocol_state.paused = true;

        emit!(ProtocolPaused {
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }

    /// Unpause protocol
    pub fn unpause_protocol(ctx: Context<PauseProtocol>) -> Result<()> {
        require!(
            ctx.accounts.protocol_state.authority == ctx.accounts.authority.key(),
            Unauthorized
        );

        ctx.accounts.protocol_state.paused = false;

        emit!(ProtocolUnpaused {
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }

    /// Update protocol authority
    pub fn update_authority(
        ctx: Context<UpdateAuthority>,
        new_authority: Pubkey,
    ) -> Result<()> {
        require!(
            ctx.accounts.protocol_state.authority == ctx.accounts.authority.key(),
            Unauthorized
        );

        let old_authority = ctx.accounts.protocol_state.authority;
        ctx.accounts.protocol_state.authority = new_authority;

        emit!(AuthorityUpdated {
            old_authority,
            new_authority,
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }
}

// ====== CONTEXTS ======

#[derive(Accounts)]
#[instruction(treasury_bump: u8)]
pub struct InitializeProtocol<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init,
        payer = authority,
        space = 8 + ProtocolState::INIT_SPACE,
    )]
    pub protocol_state: Account<'info, ProtocolState>,

    /// CHECK: Treasury is a PDA
    pub treasury: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ExecuteTransaction<'info> {
    #[account(mut)]
    pub user: Signer<'info>,

    #[account(mut)]
    pub user_token_account: Account<'info, TokenAccount>,

    #[account(mut)]
    pub treasury_token_account: Account<'info, TokenAccount>,

    #[account(mut)]
    pub protocol_state: Account<'info, ProtocolState>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct RecordGoldPurchase<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(mut)]
    pub protocol_state: Account<'info, ProtocolState>,
}

#[derive(Accounts)]
pub struct UpdateGoldPrice<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init_if_needed,
        payer = authority,
        space = 8 + OracleState::INIT_SPACE,
        seeds = [b"oracle"],
        bump,
    )]
    pub oracle_state: Account<'info, OracleState>,

    pub protocol_state: Account<'info, ProtocolState>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct GetNav<'info> {
    pub protocol_state: Account<'info, ProtocolState>,
    pub oracle_state: Account<'info, OracleState>,
}

#[derive(Accounts)]
pub struct EnableRedemptions<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(mut)]
    pub protocol_state: Account<'info, ProtocolState>,
}

#[derive(Accounts)]
pub struct RedeemTokens<'info> {
    #[account(mut)]
    pub user: Signer<'info>,

    #[account(mut)]
    pub user_token_account: Account<'info, TokenAccount>,

    #[account(mut)]
    pub burn_account: Account<'info, TokenAccount>,

    pub protocol_state: Account<'info, ProtocolState>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct PauseProtocol<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(mut)]
    pub protocol_state: Account<'info, ProtocolState>,
}

#[derive(Accounts)]
pub struct UpdateAuthority<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(mut)]
    pub protocol_state: Account<'info, ProtocolState>,
}

// ====== STATE ======

#[account]
#[derive(InitSpace)]
pub struct ProtocolState {
    pub authority: Pubkey,
    pub treasury: Pubkey,
    pub fee_percentage: u16,          // 100 = 1%
    pub total_gold_ounces: u64,       // Total gold held in ounces
    pub cumulative_fees_collected: u64, // Total fees collected
    pub total_gold_purchases: u64,    // Number of gold purchases
    pub treasury_bump: u8,
    pub paused: bool,
    pub redemptions_enabled: bool,
    pub min_redemption_amount: u64,
}

#[account]
#[derive(InitSpace)]
pub struct OracleState {
    pub gold_price_per_ounce: u64, // Price in cents
    pub last_update: i64,
}

// ====== EVENTS ======

#[event]
pub struct ProtocolInitialized {
    pub authority: Pubkey,
    pub treasury: Pubkey,
    pub fee_percentage: u16,
    pub timestamp: i64,
}

#[event]
pub struct TransactionExecuted {
    pub user: Pubkey,
    pub transaction_amount: u64,
    pub fee_amount: u64,
    pub total_fees: u64,
    pub timestamp: i64,
}

#[event]
pub struct GoldPurchaseRecorded {
    pub gold_ounces: u64,
    pub purchase_price_usd: u64,
    pub total_gold_ounces: u64,
    pub transaction_hash: String,
    pub timestamp: i64,
}

#[event]
pub struct GoldPriceUpdated {
    pub price_per_ounce: u64,
    pub timestamp: i64,
}

#[event]
pub struct RedemptionsEnabled {
    pub min_redemption_amount: u64,
    pub timestamp: i64,
}

#[event]
pub struct TokensRedeemed {
    pub user: Pubkey,
    pub token_amount: u64,
    pub gold_ounces_entitled: u64,
    pub timestamp: i64,
}

#[event]
pub struct ProtocolPaused {
    pub timestamp: i64,
}

#[event]
pub struct ProtocolUnpaused {
    pub timestamp: i64,
}

#[event]
pub struct AuthorityUpdated {
    pub old_authority: Pubkey,
    pub new_authority: Pubkey,
    pub timestamp: i64,
}

// ====== ERRORS ======

#[error_code]
pub enum GoldStrategyError {
    #[msg("Protocol is paused")]
    ProtocolPaused,

    #[msg("Invalid amount")]
    InvalidAmount,

    #[msg("Fee too small for gold purchase")]
    FeeTooSmall,

    #[msg("Unauthorized")]
    Unauthorized,

    #[msg("No gold holdings")]
    NoGoldHoldings,

    #[msg("Redemptions are disabled")]
    RedemptionsDisabled,

    #[msg("Redemption amount below minimum")]
    BelowMinRedemption,

    #[msg("Insufficient gold claim")]
    InsufficientGoldClaim,
}
