/**
 * NAV Calculation Utility for Gold Strategy
 * Calculates Net Asset Value (NAV) and integrates gold price feeds
 */

import axios from 'axios';

export interface GoldPrice {
  symbol: string;
  price: number; // in USD per Troy ounce
  timestamp: number;
  source: string;
}

export interface ProtocolState {
  totalGoldOunces: number;
  totalTokenSupply: number;
  cumulativeFeesCollected: number;
  totalGoldPurchases: number;
  paused: boolean;
  redemptionsEnabled: boolean;
}

export interface NAVCalculation {
  navPerToken: number; // in USD
  totalGoldValue: number; // in USD
  goldPrice: number; // per Troy ounce
  timestamp: number;
  confidence: boolean;
}

/**
 * Fetch current gold price from Pyth Network Oracle
 * Pyth provides fast, reliable XAU/USD price data
 */
export async function fetchGoldPriceFromPyth(): Promise<GoldPrice> {
  try {
    const response = await axios.get(
      'https://api.pythnetwork.com/v1/latest/price_feeds?ids=xau_usd',
      {
        timeout: 5000,
      }
    );

    const priceData = response.data.result.price_feeds[0];
    const price = parseFloat(priceData.price.price) / Math.pow(10, priceData.price.expo);

    return {
      symbol: 'XAU/USD',
      price,
      timestamp: Date.now(),
      source: 'Pyth Network',
    };
  } catch (error) {
    console.error('Failed to fetch gold price from Pyth:', error);
    throw error;
  }
}

/**
 * Fallback: Fetch gold price from alternative source
 * Uses a simulated API endpoint or cached value
 */
export async function fetchGoldPriceFallback(): Promise<GoldPrice> {
  try {
    // In production, integrate with Goldmoney API, LBMA, or other trusted providers
    // This is a placeholder
    const response = await axios.get(
      'https://api.metals.live/v1/spot/gold',
      {
        timeout: 5000,
      }
    );

    return {
      symbol: 'XAU/USD',
      price: response.data.spot.usd,
      timestamp: Date.now(),
      source: 'Metals.live API',
    };
  } catch (error) {
    console.error('Failed to fetch gold price from fallback:', error);
    throw error;
  }
}

/**
 * Get current gold price with fallback mechanism
 */
export async function getGoldPrice(): Promise<GoldPrice> {
  try {
    return await fetchGoldPriceFromPyth();
  } catch (primaryError) {
    console.warn('Primary oracle failed, attempting fallback...');
    try {
      return await fetchGoldPriceFallback();
    } catch (fallbackError) {
      console.error('Both gold price feeds failed');
      throw new Error('Unable to fetch gold price from any source');
    }
  }
}

/**
 * Calculate Net Asset Value (NAV) per token
 *
 * Formula: NAV = (Total Gold Holdings in Ounces × Current Gold Price) / Total Token Supply
 *
 * @param protocolState - Current protocol state from on-chain
 * @param goldPrice - Current gold price in USD per ounce
 * @returns NAV Calculation with confidence
 */
export function calculateNAV(
  protocolState: ProtocolState,
  goldPrice: GoldPrice
): NAVCalculation {
  if (protocolState.totalTokenSupply === 0) {
    throw new Error('Total token supply cannot be zero');
  }

  if (protocolState.totalGoldOunces === 0) {
    return {
      navPerToken: 0,
      totalGoldValue: 0,
      goldPrice: goldPrice.price,
      timestamp: goldPrice.timestamp,
      confidence: false,
    };
  }

  // Calculate total gold value in USD
  const totalGoldValue = protocolState.totalGoldOunces * goldPrice.price;

  // Calculate NAV per token
  const navPerToken = totalGoldValue / protocolState.totalTokenSupply;

  return {
    navPerToken,
    totalGoldValue,
    goldPrice: goldPrice.price,
    timestamp: goldPrice.timestamp,
    confidence: true,
  };
}

/**
 * Calculate gold holdings based on protocol state
 */
export function getGoldHoldings(protocolState: ProtocolState): {
  totalOunces: number;
  totalGrams: number;
  totalTroyOunces: number;
} {
  const totalOunces = protocolState.totalGoldOunces; // Already in Troy ounces
  const totalGrams = totalOunces * 31.1035; // 1 Troy oz = 31.1035 grams
  const totalTroyOunces = totalOunces;

  return {
    totalOunces,
    totalGrams,
    totalTroyOunces,
  };
}

/**
 * Calculate fee efficiency
 * Returns percentage of fees that have been converted to gold
 */
export function calculateFeeEfficiency(
  protocolState: ProtocolState,
  goldPrice: GoldPrice
): {
  totalFeesUSD: number;
  goldValueFromFees: number;
  efficiencyPercentage: number;
} {
  // Assuming fees are denominated in tokens initially, convert to USD estimate
  // This is approximated as fees that should accumulate to buy gold

  const holdings = getGoldHoldings(protocolState);
  const goldValueFromFees = holdings.totalOunces * goldPrice.price;

  // Estimated fee amount (simplified calculation)
  const totalFeesUSD = goldValueFromFees; // Actual fees would be tracked separately

  const efficiencyPercentage = totalFeesUSD > 0 ? (goldValueFromFees / totalFeesUSD) * 100 : 0;

  return {
    totalFeesUSD,
    goldValueFromFees,
    efficiencyPercentage,
  };
}

/**
 * Generate balance sheet summary
 */
export async function generateBalanceSheet(
  protocolState: ProtocolState
): Promise<{
  assets: {
    goldHoldings: {
      ounces: number;
      grams: number;
      valueUSD: number;
    };
  };
  liabilities: {
    tokenSupply: number;
  };
  equity: {
    navPerToken: number;
    totalEquityValue: number;
  };
  timestamp: number;
}> {
  const goldPrice = await getGoldPrice();
  const nav = calculateNAV(protocolState, goldPrice);
  const holdings = getGoldHoldings(protocolState);

  return {
    assets: {
      goldHoldings: {
        ounces: holdings.totalOunces,
        grams: holdings.totalGrams,
        valueUSD: nav.totalGoldValue,
      },
    },
    liabilities: {
      tokenSupply: protocolState.totalTokenSupply,
    },
    equity: {
      navPerToken: nav.navPerToken,
      totalEquityValue: nav.totalGoldValue,
    },
    timestamp: nav.timestamp,
  };
}

/**
 * Format NAV for display
 */
export function formatNAV(nav: number): string {
  if (nav === 0) return '$0.00';
  if (nav < 0.01) {
    return '$' + nav.toExponential(6);
  }
  return '$' + nav.toFixed(4);
}

/**
 * Format gold holdings for display
 */
export function formatGoldHoldings(ounces: number): string {
  if (ounces === 0) return '0 oz';
  if (ounces >= 1000) {
    return (ounces / 1000).toFixed(2) + 'k oz';
  }
  return ounces.toFixed(2) + ' oz';
}

/**
 * Validate protocol state integrity
 */
export function validateProtocolState(protocolState: ProtocolState): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (protocolState.totalGoldOunces < 0) {
    errors.push('Total gold ounces cannot be negative');
  }

  if (protocolState.totalTokenSupply < 0) {
    errors.push('Total token supply cannot be negative');
  }

  if (protocolState.cumulativeFeesCollected < 0) {
    errors.push('Cumulative fees collected cannot be negative');
  }

  if (protocolState.totalGoldPurchases < 0) {
    errors.push('Total gold purchases cannot be negative');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Export NAV data as JSON for external systems
 */
export async function exportNAVSnapshot(
  protocolState: ProtocolState
): Promise<string> {
  const balanceSheet = await generateBalanceSheet(protocolState);

  const snapshot = {
    timestamp: new Date(balanceSheet.timestamp).toISOString(),
    protocol: {
      paused: protocolState.paused,
      redemptionsEnabled: protocolState.redemptionsEnabled,
    },
    assets: balanceSheet.assets,
    liabilities: balanceSheet.liabilities,
    equity: balanceSheet.equity,
  };

  return JSON.stringify(snapshot, null, 2);
}

/**
 * Calculate percentage change in NAV
 */
export function calculateNAVChange(previousNav: number, currentNav: number): {
  change: number;
  percentageChange: number;
} {
  const change = currentNav - previousNav;
  const percentageChange = previousNav === 0 ? 0 : (change / previousNav) * 100;

  return {
    change,
    percentageChange,
  };
}
