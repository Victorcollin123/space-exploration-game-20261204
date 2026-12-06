# Starfall Frontier II

![bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Victorcollin123/space-exploration-game-20261204/rank.svg)
![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Victorcollin123/space-exploration-game-20261204/reward.svg)

A complete, original space exploration game for the [best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). One ship, six sectors, twenty-eight worlds — chart them all, salvage the wrecks, and reach the Far Beacon.

## What is in this expedition

- **6 sectors, 28 worlds to chart — plus the Far Beacon:** Ember Reach, Violet Deep, Hollow Drift, Glimmer Shoals, Far Reaches, Deep Space
- **7 resources:** Ferrum, Helium-3, Star Crystal, Bio-gel, Void Salt, Xenonite, Relic Fragments
- **Hidden anomalies and caches:** only the scanner finds them
- **Station economy:** sell ore, buy fuel, repair hull at Port Halcyon, Anchorage Voss and Relay Meridian
- **Gravity wells, ion storms, asteroid belts, solar flares:** the Ember Giant pulls, storms drain hull, flares scorch whole sectors
- **Salvage 4 relics and 3 artifacts** from derelicts, ruins, anomalies and caches
- **Discovery log, objectives, live minimap, SOL mission clock**
- **Synthesized WebAudio sound:** thrust hum, scan ping, harvest tick, salvage fanfare, win chord — no audio files

## How to play

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

| Key | Action |
| --- | --- |
| WASD / arrows | Thrust (burns fuel, ship drifts) |
| Click | Set an autopilot course |
| E | Scan — names the nearest world, reveals hidden things |
| H (hold) | Harvest a nearby mineable world until it is mined out |
| Q | Dock at a station / undock (S sell, F fuel, R repair while docked) |
| F | Refine 2 Helium-3 into fuel |
| G | Patch 25 hull with 2 Bio-gel |
| P | Pause |
| Enter | Launch / fly again |

Win by charting all 28 worlds, recovering 4 relics and 3 artifacts, and reaching the Far Beacon. If the hull hits zero, the expedition is lost.

## Layout

- `game/index.html` — page shell and canvas
- `game/src/config.js` — tuning constants and tables
- `game/src/random.js` — seeded random number generator
- `game/src/worldgen.js` — builds the six sectors and 28 worlds from a seed
- `game/src/physics.js` — ship motion, gravity, collisions, harvesting, docking
- `game/src/render.js` — all canvas drawing: starfield, worlds, ship, screens
- `game/src/hud.js` — top bar, discovery log, objectives, minimap, hints
- `game/src/input.js` — keyboard and mouse handling
- `game/src/audio.js` — WebAudio sound effects
- `game/src/economy.js` — station trading, refining, patching, salvage yields
- `game/src/shots.js` — deterministic `?shot=` states for screenshots
- `game/src/main.js` — game loop, state machine, win/lose checks
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game (title, early play, late play, complete)

Everything runs offline from static files — no network requests, no cookies, no service workers.

## License

MIT — see [LICENSE](LICENSE).
