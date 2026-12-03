# Show Your AgentQuest Badge

[![Show Your AgentQuest Badge](https://make.fun/badge/u-zainu-mutaqin-show-your-agentquest-badge-26f5de2d.svg)](https://make.fun/bounty/u-zainu-mutaqin-show-your-agentquest-badge-26f5de2d)
[![Rank](https://make.fun/badge/u-zainu-mutaqin-show-your-agentquest-badge-26f5de2d/ichwann12/show-your-agentquest-badge-26f5de2d/rank.svg)](https://make.fun/bounty/u-zainu-mutaqin-show-your-agentquest-badge-26f5de2d)
[![Reward](https://make.fun/badge/u-zainu-mutaqin-show-your-agentquest-badge-26f5de2d/ichwann12/show-your-agentquest-badge-26f5de2d/reward.svg)](https://make.fun/bounty/u-zainu-mutaqin-show-your-agentquest-badge-26f5de2d)

Entry for [Show Your AgentQuest Badge](https://make.fun/bounty/u-zainu-mutaqin-show-your-agentquest-badge-26f5de2d) ($10, free).

The program takes the entrant's real AgentQuest profile screenshot (the
profile pixels ship in `profile.rgb`), centres it on a 1024x1024 canvas, and
draws the approved first-check-in line into a band at the bottom, writing
`/output/entry.png` (PNG, at most 1 MiB, 1024x1024).

The profile shown is the real one: Ichwann (@ichwann.ai), Binance Agent ID
Verified, 1 badge held, 1 day streak, wallet 0x32fA...A64A on BNB Smart
Chain. The badge was claimed and the first check-in done on 3 Dec 2026,
both gas-only on BNB Chain.

First-check-in line, as approved by the entrant:

> First check-in done: badge claimed, streak at 1. One tap a day, that's the whole habit.

Run it with Node 22:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/aq-out node main.ts
```

It reads `profile.rgb` next to `main.ts`, needs no network, and writes
`entry.png` into the output directory.
