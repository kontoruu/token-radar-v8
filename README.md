# Token Radar v8

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/kontoruu/token-radar-v8/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/kontoruu/token-radar-v8/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token launch radar: fitted launch values × fitted launch odds, with costed
farm verdicts, over 758 protocols. Built for make.fun's
[Build the best token launch radar](https://make.fun/bounty/token-radar-01)
bounty ($1,325 in USDC).

## What it does

- **Value (N4):** a fitted log-log curve of launch market cap on TVL and chain
  count, calibrated on 95 dated, traded launches (LOO ×2.73).
- **Odds:** two fitted logistic models — headline odds of launching at all
  (age, log TVL, winsorised growth; Brier 0.197 vs 0.250 base) and odds of
  having a market cap — combined into implied and expected launch value.
- **Farm:** each protocol's airdrop-farming plan is costed (drop pool 7% of
  implied value, per-chain fees, 12-week horizon) and given a verdict:
  FARM / MARGINAL / THIN / SKIP.
- **Output:** a 198-row board, a watchlist, an interactive dashboard and a
  dossier, all reproducible byte-for-byte from the snapshot.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=<out-dir> node main.ts --input <snapshot.json>
```

Node 24+. The program writes `board.json`, `data.js`, `dashboard/`,
`screenshots/` and `dossier.json` under `$MAKEFUN_OUTPUT_DIR`. The dashboard
is a static page: open `dashboard/index.html` with `data.js` beside it.
