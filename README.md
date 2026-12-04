# space-exploration-game-20261204

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Victorcollin123/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Victorcollin123/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

**Starfall Frontier** — a solo space exploration game. You are the only ship of a small
expedition, charting four sectors of uncharted space: 15 worlds to visit, 5 resources to mine,
hidden sites only a scanner can find, 3 relics to recover, and the Far Beacon waiting at the
end of the chart.

## What is in the expedition

- **4 sectors, 15 worlds to chart** — planets, moons, two stations, an asteroid belt, an ion
  storm, a singing anomaly, a smuggler's cache and the Far Beacon, each with its own look and
  story in the discovery log.
- **5 resources to mine** — Ferrum Ore, Helium-3, Star Crystal, Bio-gel and Relic Fragments.
  Hold H near a body to harvest; sell at stations for credits.
- **A scanner that answers** — press E and a sonar ping reveals hidden sites within range, or
  points you at the nearest uncharted world.
- **Fuel and hull that make a route a decision** — thrust burns fuel, refuel costs credits at
  stations, and asteroid belts, ion storms and solar flares from Ember Giant eat your hull.
- **A discovery log** — every first visit and find is recorded against the mission clock
  (sols), alongside objectives, cargo and credits in the HUD.
- **Win and lose states** — complete the expedition by charting every world, recovering all
  3 relics and reaching the Far Beacon; lose it by destroying your hull or drifting out of
  fuel far from any station.
- **Feel** — thrust with drift and inertia, click to set a course, a ship you can pick out at
  a glance, and synthesised WebAudio sound only (thrust hum, scan ping, discovery chime,
  ambient pad) — no audio files, no external assets, no network at runtime.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. WASD or arrow keys thrust, click to set a
course, E scans, H (hold) harvests, Q docks and trades at a station, P pauses, Enter starts.

The game is static files under `game/` with no build step: `game/index.html` opens and plays
with no network request. `main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`.

Entered on [make.fun](https://make.fun/?ref=qp17c3xn&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards
