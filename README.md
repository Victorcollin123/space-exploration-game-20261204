# space-exploration-game-20261204

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Victorcollin123/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Victorcollin123/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

**Starfall Frontier II** — a solo space exploration game. You are the only ship of a small
expedition, charting six sectors of uncharted space: 28 worlds to visit, 7 resources to mine,
hidden sites only a scanner can find, 4 relics and 3 artifacts to recover, and the Far Beacon
waiting at the end of the chart.

## What is in the expedition

- **6 sectors, 28 worlds to chart** — planets, moons, three stations, two asteroid belts, two
  ion storms, three derelict ships, two ruins, hidden anomalies and smugglers' caches, and the
  Far Beacon, each with its own look and story in the discovery log.
- **7 resources to mine** — Ferrum Ore, Helium-3, Star Crystal, Bio-gel, Void Salt, Xenonite
  and Relic Fragments. Hold H near a body to harvest; sell at stations for credits.
- **A station economy with real choices** — refuel for credits, refine Helium-3 into fuel (F),
  patch hull with Bio-gel (G). Fuel and hull decide which route you can afford.
- **A scanner that answers** — press E and a sonar ping reveals hidden sites within range, or
  points you at the nearest uncharted world and names what it holds.
- **Salvage, not just mining** — derelicts, ruins and anomalies give up relics and artifacts
  only after a five-second salvage hold, while gravity wells, belts, storms and solar flares
  from Ember Giant eat your hull.
- **A discovery log** — every first visit and find is recorded against the mission clock
  (sols), alongside objectives, cargo, cargo value, credits and a live minimap in the HUD.
- **Win and lose states** — complete the expedition by charting every world, recovering all
  4 relics and all 3 artifacts, and reaching the Far Beacon; lose it by destroying your hull
  or drifting out of fuel far from any station.
- **Feel** — thrust with drift and inertia and a visible drift trail, click to set a course,
  a ship you can pick out at a glance, and synthesised WebAudio sound only (thrust hum, scan
  ping, discovery chime, salvage fanfare, ambient pad) — no audio files, no external assets,
  no network at runtime.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. WASD or arrow keys thrust, click to set a
course, E scans, H (hold) harvests and salvages, Q docks and trades at a station, F refines
Helium-3 to fuel, G patches hull with Bio-gel, P pauses, Enter starts.

The game is static files under `game/` with no build step: `game/index.html` opens and plays
with no network request. `main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`.

Entered on [make.fun](https://make.fun/?ref=qp17c3xn&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards
