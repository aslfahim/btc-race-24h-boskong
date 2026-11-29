[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/aslfahim/btc-race-24h-boskong/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/aslfahim/btc-race-24h-boskong/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

# Donchian Channel Breakout — btc-race-24h-20261130-0200 (@boskong)

A bot for the make.fun BTC race: it trades Coinbase Wrapped BTC (CBBTC)
against USDC on 1-minute on-chain bars, starting with $1,000 of paper money.

## Concept

Donchian channel breakout, confirmed by a margin, with a wide trailing stop:

- **Enter** (flat): the close breaks above the 40-bar Donchian high (the max
  close of the previous 40 bars) by more than 20bp. Buy 100% of cash.
- **Exit** (holding): the close falls more than 150bp below the peak close
  seen since entry. Sell the whole position.
- **Cooldown**: 5 bars after an exit decision before a new entry.

No Donchian-low exit, no max hold, no reversal exit, no partial
profit-taking, no pyramiding — each of those was tested locally on the dev
window and made the result worse (they chop the ride or pay the ~43bp
round-trip cost repeatedly). All comparisons are exact integer arithmetic on
closes; no floats for money, no randomness, no wall clock.

## Dev-window result (grade-local, process driver)

See `main.ts` header for the tuned numbers. Neighbouring settings (margin
20–35bp, trail 125–200bp, N 25–80) all stay profitable on the dev window.

## Files

- `main.ts` — the bot (Node 22, erasable TypeScript).
- `vendor/makefun-bars.ts` — byte-identical copy of the kit SDK shim.
- `LICENSE` — MIT.
