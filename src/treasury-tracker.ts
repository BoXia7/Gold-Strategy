/**
 * Treasury Tracker for Gold Strategy
 * Real-time monitoring of gold holdings and balance sheet
 * Publishes data for the treasury dashboard
 */

import { Connection, PublicKey } from '@solana/web3.js';
import * as fs from 'fs';
import * as path from 'path';
import {
  ProtocolState,
  NAVCalculation,
  getGoldPrice,
  calculateNAV,
  getGoldHoldings,
  generateBalanceSheet,
  formatNAV,
  formatGoldHoldings,
  validateProtocolState,
} from './nav-calculator';

// Configuration
const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
const PROTOCOL_STATE_PUBKEY = process.env.PROTOCOL_STATE_PUBKEY || 'GoldStrategySolanaProgram111111111111111111111';
const UPDATE_INTERVAL = parseInt(process.env.UPDATE_INTERVAL || '30000', 10); // 30 seconds default
const OUTPUT_DIR = process.env.OUTPUT_DIR || './treasury-data';

interface TreasurySnapshot {
  timestamp: string;
  unixTimestamp: number;
  goldHoldings: {
    ounces: number;
    grams: number;
    displayFormat: string;
  };
  goldPrice: {
    perOunce: number;
    source: string;
    timestamp: number;
  };
  nav: {
    navPerToken: number;
    formatted: string;
    totalValue: number;
  };
  protocol: {
    totalTokenSupply: number;
    cumulativeFeesCollected: number;
    totalGoldPurchases: number;
    paused: boolean;
    redemptionsEnabled: boolean;
  };
  balanceSheet: {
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
  };
  validation: {
    valid: boolean;
    errors: string[];
  };
}

interface HistoricalData {
  snapshots: TreasurySnapshot[];
  statistics: {
    avgNavPerToken: number;
    maxNavPerToken: number;
    minNavPerToken: number;
    totalGoldAccumulated: number;
    timeRange: {
      start: string;
      end: string;
    };
  };
}

/**
 * Create output directory if it doesn't exist
 */
function ensureOutputDirectory(): void {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    console.log(`Created output directory: ${OUTPUT_DIR}`);
  }
}

/**
 * Fetch protocol state from blockchain
 * In production, this would read from the actual on-chain account
 */
async function fetchProtocolState(): Promise<ProtocolState> {
  try {
    // Placeholder: In production, use Anchor client to fetch account
    // const connection = new Connection(SOLANA_RPC_URL);
    // const programId = new PublicKey(PROTOCOL_STATE_PUBKEY);
    // const account = await connection.getAccountInfo(...);
    // Parse account data...

    // For now, return mock data for demonstration
    return {
      totalGoldOunces: 500,
      totalTokenSupply: 1000000000,
      cumulativeFeesCollected: 5000000,
      totalGoldPurchases: 12,
      paused: false,
      redemptionsEnabled: false,
    };
  } catch (error) {
    console.error('Failed to fetch protocol state:', error);
    throw error;
  }
}

/**
 * Create a treasury snapshot
 */
async function createTreasurySnapshot(): Promise<TreasurySnapshot> {
  const protocolState = await fetchProtocolState();
  const goldPrice = await getGoldPrice();
  const nav = calculateNAV(protocolState, goldPrice);
  const holdings = getGoldHoldings(protocolState);
  const balanceSheet = await generateBalanceSheet(protocolState);
  const validation = validateProtocolState(protocolState);

  const snapshot: TreasurySnapshot = {
    timestamp: new Date().toISOString(),
    unixTimestamp: Date.now(),
    goldHoldings: {
      ounces: holdings.totalOunces,
      grams: holdings.totalGrams,
      displayFormat: formatGoldHoldings(holdings.totalOunces),
    },
    goldPrice: {
      perOunce: goldPrice.price,
      source: goldPrice.source,
      timestamp: goldPrice.timestamp,
    },
    nav: {
      navPerToken: nav.navPerToken,
      formatted: formatNAV(nav.navPerToken),
      totalValue: nav.totalGoldValue,
    },
    protocol: {
      totalTokenSupply: protocolState.totalTokenSupply,
      cumulativeFeesCollected: protocolState.cumulativeFeesCollected,
      totalGoldPurchases: protocolState.totalGoldPurchases,
      paused: protocolState.paused,
      redemptionsEnabled: protocolState.redemptionsEnabled,
    },
    balanceSheet: balanceSheet,
    validation,
  };

  return snapshot;
}

/**
 * Save snapshot to file
 */
function saveSnapshot(snapshot: TreasurySnapshot): void {
  ensureOutputDirectory();

  const filename = path.join(OUTPUT_DIR, `snapshot-${Date.now()}.json`);
  fs.writeFileSync(filename, JSON.stringify(snapshot, null, 2));
  console.log(`✓ Snapshot saved: ${filename}`);

  // Also save as latest
  const latestPath = path.join(OUTPUT_DIR, 'latest-snapshot.json');
  fs.writeFileSync(latestPath, JSON.stringify(snapshot, null, 2));
}

/**
 * Load historical snapshots
 */
function loadHistoricalSnapshots(): TreasurySnapshot[] {
  ensureOutputDirectory();

  const files = fs
    .readdirSync(OUTPUT_DIR)
    .filter((f) => f.startsWith('snapshot-') && f.endsWith('.json'))
    .sort()
    .reverse()
    .slice(0, 1000); // Load last 1000 snapshots

  return files
    .map((file) => {
      try {
        const data = fs.readFileSync(path.join(OUTPUT_DIR, file), 'utf-8');
        return JSON.parse(data) as TreasurySnapshot;
      } catch (error) {
        console.error(`Failed to load snapshot ${file}:`, error);
        return null;
      }
    })
    .filter((snap) => snap !== null) as TreasurySnapshot[];
}

/**
 * Calculate statistics from historical data
 */
function calculateStatistics(snapshots: TreasurySnapshot[]): HistoricalData['statistics'] {
  if (snapshots.length === 0) {
    return {
      avgNavPerToken: 0,
      maxNavPerToken: 0,
      minNavPerToken: 0,
      totalGoldAccumulated: 0,
      timeRange: {
        start: '',
        end: '',
      },
    };
  }

  const navValues = snapshots.map((s) => s.nav.navPerToken);
  const avgNav = navValues.reduce((a, b) => a + b, 0) / navValues.length;
  const maxNav = Math.max(...navValues);
  const minNav = Math.min(...navValues);

  const lastSnapshot = snapshots[snapshots.length - 1];
  const goldAccumulated = lastSnapshot.goldHoldings.ounces;

  return {
    avgNavPerToken: avgNav,
    maxNavPerToken: maxNav,
    minNavPerToken: minNav,
    totalGoldAccumulated: goldAccumulated,
    timeRange: {
      start: lastSnapshot.timestamp,
      end: snapshots[0].timestamp,
    },
  };
}

/**
 * Generate historical report
 */
function generateHistoricalReport(): HistoricalData {
  const snapshots = loadHistoricalSnapshots();
  const statistics = calculateStatistics(snapshots);

  return {
    snapshots,
    statistics,
  };
}

/**
 * Publish snapshot to API (webhook or REST endpoint)
 */
async function publishSnapshot(snapshot: TreasurySnapshot): Promise<void> {
  const webhookUrl = process.env.WEBHOOK_URL;

  if (!webhookUrl) {
    console.log('No webhook URL configured. Skipping publish.');
    return;
  }

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(snapshot),
    });

    if (response.ok) {
      console.log('✓ Snapshot published to webhook');
    } else {
      console.error('Failed to publish snapshot:', response.statusText);
    }
  } catch (error) {
    console.error('Error publishing snapshot:', error);
  }
}

/**
 * Display snapshot in console
 */
function displaySnapshot(snapshot: TreasurySnapshot): void {
  console.clear();
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║         GOLD STRATEGY TREASURY TRACKER                      ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`⏱️  Last Updated: ${snapshot.timestamp}`);
  console.log('');

  console.log('📊 HOLDINGS');
  console.log(`   Total Gold: ${snapshot.goldHoldings.displayFormat}`);
  console.log(`   In Grams: ${snapshot.goldHoldings.grams.toFixed(2)}g`);
  console.log(`   Gold Price: ${formatNAV(snapshot.goldPrice.perOunce)}/oz (${snapshot.goldPrice.source})`);
  console.log('');

  console.log('💰 NET ASSET VALUE');
  console.log(`   NAV per Token: ${snapshot.nav.formatted}`);
  console.log(`   Total Value: ${formatNAV(snapshot.nav.totalValue)}`);
  console.log('');

  console.log('📈 PROTOCOL STATUS');
  console.log(`   Token Supply: ${(snapshot.protocol.totalTokenSupply / 1e9).toFixed(2)}B`);
  console.log(`   Cumulative Fees: ${(snapshot.protocol.cumulativeFeesCollected / 1e6).toFixed(2)}M`);
  console.log(`   Gold Purchases: ${snapshot.protocol.totalGoldPurchases}`);
  console.log(`   Paused: ${snapshot.protocol.paused ? '🔴 YES' : '🟢 NO'}`);
  console.log(`   Redemptions: ${snapshot.protocol.redemptionsEnabled ? '🟢 ENABLED' : '🔴 DISABLED'}`);
  console.log('');

  console.log('✅ PROTOCOL VALIDATION');
  console.log(`   Valid: ${snapshot.validation.valid ? '✓' : '✗'}`);
  if (snapshot.validation.errors.length > 0) {
    snapshot.validation.errors.forEach((err) => {
      console.log(`   - ${err}`);
    });
  }
  console.log('');

  console.log('📋 BALANCE SHEET');
  console.log(`   Assets (Gold): ${formatNAV(snapshot.balanceSheet.assets.goldHoldings.valueUSD)}`);
  console.log(`   Liabilities (Tokens): ${snapshot.balanceSheet.liabilities.tokenSupply}`);
  console.log(`   Equity: ${formatNAV(snapshot.balanceSheet.equity.totalEquityValue)}`);
  console.log('');
}

/**
 * Main loop: Continuously monitor and update
 */
async function startMonitoring(): Promise<void> {
  console.log('🚀 Starting Gold Strategy Treasury Tracker...');
  console.log(`📍 Output Directory: ${OUTPUT_DIR}`);
  console.log(`⏱️  Update Interval: ${UPDATE_INTERVAL}ms`);
  console.log('');

  // Initial update
  try {
    const snapshot = await createTreasurySnapshot();
    saveSnapshot(snapshot);
    displaySnapshot(snapshot);
    await publishSnapshot(snapshot);
  } catch (error) {
    console.error('Error during initial update:', error);
  }

  // Set up recurring updates
  setInterval(async () => {
    try {
      const snapshot = await createTreasurySnapshot();
      saveSnapshot(snapshot);
      displaySnapshot(snapshot);
      await publishSnapshot(snapshot);
    } catch (error) {
      console.error('Error during update:', error);
    }
  }, UPDATE_INTERVAL);
}

/**
 * CLI command handler
 */
async function handleCliCommand(command: string): Promise<void> {
  switch (command) {
    case 'snapshot':
      try {
        const snapshot = await createTreasurySnapshot();
        displaySnapshot(snapshot);
      } catch (error) {
        console.error('Error creating snapshot:', error);
      }
      break;

    case 'history':
      try {
        const history = generateHistoricalReport();
        console.log(JSON.stringify(history, null, 2));
      } catch (error) {
        console.error('Error generating historical report:', error);
      }
      break;

    case 'monitor':
      await startMonitoring();
      break;

    default:
      console.log('Usage:');
      console.log('  npm run start:treasurydash         - Start continuous monitoring');
      console.log('  ts-node src/treasury-tracker.ts snapshot    - Get single snapshot');
      console.log('  ts-node src/treasury-tracker.ts history     - View historical data');
  }
}

// Entry point
const command = process.argv[2] || 'monitor';
handleCliCommand(command).catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
