// Donchian Channel Breakout — btc-race-24h-20261130-0200 (@boskong)
//
// Mechanism (genuinely different from a momentum-return trigger): a price
// breakout above the recent range, confirmed by a margin, then a wide
// trailing stop that lets the trend run.
//
//   - Entry, flat: the close breaks above the N-bar Donchian high (the max
//     close of the previous N bars) by more than MARGIN_BP. Buy 100% of cash.
//   - Exit, holding: the close falls more than TRAIL_BP below the peak close
//     seen since entry. Sell the whole position. No other exit: no
//     Donchian-low exit, no max hold, no reversal exit — every one of those
//     was tested locally on the dev window and chopped the ride.
//   - Cooldown: COOLDOWN bars after an exit decision before a new entry, so
//     a whipsaw cannot re-enter on the same noise.
//
// All comparisons are exact integer (bigint) arithmetic on closes: no floats
// for money, no randomness, no wall clock. History only advances on bars the
// harness actually delivers, so missing minutes cannot desync the channel.
// A full-size round trip costs ~43bp at dev pool depth (4bp fee + 2bp slip +
// ~16bp impact each way), so the margin filter exists to keep the bot out
// of the chop: marginal breakouts lose money; only a confirmed breakout
// rides. Dev-window tuning (offline replay of the kit bars, confirmed by
// grade-local --driver process): N=40, margin 20bp, trail 150bp — one round
// trip (buy fill bar 793 ~$58.64, sell fill bar 1394 ~$59.84), dev net PnL
// +$16.158938, 2 trades, max drawdown 1.8654%, fees $0.806627, 0 rejected,
// deterministic (identical action_log_sha256 across runs). Neighbouring
// settings (margin 20-35bp, trail 125-200bp, N 25-80) all stay profitable
// on the dev window; the margin cliff is at 15bp (a false breakout enters
// and the window goes slightly negative), so 20bp is the low edge, not the
// middle — the trade-off is one discrete entry event on this window.

import { runBars, type BarsState, type OrderInput } from './vendor/makefun-bars.ts';

/** Donchian channel length, in bars. */
const N_BARS = 40;
/** Entry confirmation: close must exceed the N-bar high by more than this, in bps. */
const MARGIN_BP = 20;
/** Trailing stop: exit when the close is this far below the peak close, in bps. */
const TRAIL_BP = 150;
/** Bars to wait after an exit decision before a new entry. */
const COOLDOWN_BARS = 5;
/** Max slippage vs the latest close, in bps (fills move ~2bp slip + impact). */
const MAX_SLIPPAGE_BPS = 500;

const SYMBOL = 'CBBTC';

/** Closes of the bars actually received, in order (missing minutes add none). */
const closes: bigint[] = [];
/** Peak close seen while holding (null when flat). */
let peak: bigint | null = null;
/** Length of `closes` when the last exit was decided (-1 = never). */
let lastExitAt = -1;

/** Max of the N closes before the current one, or null without that history. */
function donchianHigh(): bigint | null {
  if (closes.length < N_BARS + 1) return null;
  let hi = closes[closes.length - N_BARS - 1]!;
  for (let i = closes.length - N_BARS; i < closes.length - 1; i++) {
    const c = closes[i]!;
    if (c > hi) hi = c;
  }
  return hi;
}

/** Entry predicate, exact: close exceeds the N-bar high by more than MARGIN_BP. */
function shouldEnter(close: bigint, hi: bigint): boolean {
  return close * 10000n > hi * BigInt(10000 + MARGIN_BP);
}

/** Exit predicate, exact: close is more than TRAIL_BP below the peak close. */
function shouldExit(close: bigint, peakClose: bigint): boolean {
  return close * 10000n <= peakClose * BigInt(10000 - TRAIL_BP);
}

await runBars({
  onBatch(state: BarsState, batch) {
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (bar === undefined) return [];
    closes.push(BigInt(bar.c));
    if (state.warmingUp) return [];

    const close = closes[closes.length - 1]!;
    const held = state.positions.get(SYMBOL);
    const orders: OrderInput[] = [];

    if (held === undefined || held.qty === 0n) {
      peak = null;
      if (closes.length - lastExitAt < COOLDOWN_BARS) return [];
      const hi = donchianHigh();
      if (hi === null) return [];
      if (shouldEnter(close, hi)) {
        const cash = state.cash;
        if (cash >= BigInt(state.hello.fees.min_notional_quote_units)) {
          orders.push({ side: 'buy', symbol: SYMBOL, notional_quote_units: cash, max_slippage_bps: MAX_SLIPPAGE_BPS });
        }
      }
      return orders;
    }

    if (peak === null || close > peak) peak = close;
    if (shouldExit(close, peak)) {
      orders.push({ side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS });
      lastExitAt = closes.length;
      peak = null;
    }
    return orders;
  },
});
