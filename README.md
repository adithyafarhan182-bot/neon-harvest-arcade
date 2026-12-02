# NEON HARVEST

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/adithyafarhan182-bot/neon-harvest-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/adithyafarhan182-bot/neon-harvest-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A twin-stick arcade harvester: fly the ship, shatter the neon rocks, and collect the shards before they fade. Every shard feeds a chain multiplier — a hit or a faded shard breaks it. Shards grabbed beside a hazard pay double, and five shards in three seconds pays a GREED RUSH bonus. Waves escalate with chaser drones (wave 3+) and spinner mines (wave 5+); rare drops grant shield, magnet, or rapid fire. Three ships, instant restart, synthesized WebAudio sound, no network, no build step.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080 in desktop Chrome
```

Controls: WASD / arrows to fly, mouse to aim, hold click to fire, Space to dash, P to pause, M to mute, R to restart after game over.

## Files

- `game/index.html` — the page; `game/src/main.js` boots the loop
- `game/src/config.js` — all tuning in one place
- `game/src/world.js` — rules: waves, collisions, scoring, the chain
- `game/src/entities.js` — factories for ship, rocks, shards, drones, mines
- `game/src/render.js` — canvas drawing, HUD, title / pause / game-over screens
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesized sound effects and bass pulse
- `game/src/shots.js` — staged screenshot scenes (`?shot=cover|chaos|rush|over`)
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`

---

<sub>Entered on [make.fun](https://make.fun/?ref=mgwpv082&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
