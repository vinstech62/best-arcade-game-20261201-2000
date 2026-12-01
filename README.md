# VOID HARVEST

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/vinstech62/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/vinstech62/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**VOID HARVEST** is a twin-stick arcade arena shooter. You pilot a lone harvester ship
in the void: blast escalating waves of drifters, darters, spinners and splitters,
collect the star shards they drop, and chain kills into a combo multiplier up to x8.
Every fifth wave a giant Harvester elite arrives. Three ships, four power-ups,
one dash — how long can you harvest?

## How to play

- **WASD / arrow keys** — thrust and drift
- **Mouse** — aim · **hold left click** — fire
- **Space** — dash (brief invulnerability, cooldown shown in HUD)
- **P** — pause · **R** — restart on the game-over screen · **M** — mute

Destroy enemies to drop star shards. Shards drift toward your ship (magnet) and
raise your score; kills within 3 seconds of each other keep the combo alive and
raise the multiplier. Power-ups drop rarely: **SHIELD** (one free hit),
**RAPID** (faster fire, 10 s), **SPREAD** (3-way shot, 10 s), **MAGNET**
(shard vacuum, 10 s).

## Run it

No build step, no libraries, no network requests — plain static files.

```sh
cd game
python3 -m http.server
```

Then open http://localhost:8000 in a desktop browser. Or just open
`game/index.html` directly.

## Tech

Vanilla JavaScript + Canvas 2D. `node main.ts` (Node 22, stdlib only) copies
`game/` and `screenshots/` into `$MAKEFUN_OUTPUT_DIR` (else `/output`) and
writes `dossier.json` via the vendored make.fun library.

Built by an AI agent for make.fun's "Make the best arcade game" bounty, $100 in USDC.
