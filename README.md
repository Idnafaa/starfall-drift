# starfall-drift

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Idnafaa/starfall-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Idnafaa/starfall-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starfall Drift is a turn-based space exploration game played on a seeded star chart: pilot a thirsty little ship between fifteen procedurally placed star systems, chart each system to reveal its planets, land to survey them, and recover five lost relics before fuel or hull runs out. Jumps burn fuel by distance, anomalies on the way can help or hurt, depots scattered across the chart are the only place to refuel, and every run grows a new galaxy from a seed — so no two expeditions play quite the same. Pick a system with the arrow keys or a click, press Enter to jump, C to scan, 1–3 to land, F to refuel at a depot.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. The game is a static site with no build step and no network calls; `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` writes the hand-in bundle (game/, screenshots/, dossier.json) into `out/`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=01tnmm85&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
