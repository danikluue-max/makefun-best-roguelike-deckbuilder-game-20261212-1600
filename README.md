# BRASS & BRINE — a roguelike deckbuilder dive

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/danikluue-max/makefun-best-roguelike-deckbuilder-game-20261212-1600/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/danikluue-max/makefun-best-roguelike-deckbuilder-game-20261212-1600/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

Bounty: https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600

Captain Mara Voss dives twelve floors in a brass submarine. Draft a deck,
read every enemy's intent, and ride the boiler's **Pressure gauge**: every
card you play pumps it +1, and at 10 it **bursts** — 14 damage to ALL
enemies, 3 to you. Vent it for safety, cash it in with Pressure-scaling
attacks, or deliberately redline it into a crowd. Admiral Maw waits at the
bottom of the trench.

## How to play

- **Dive chart:** pick a glowing room — ⚔️ battles, 💀 elites (relic reward),
  🔥 rest sites (heal or upgrade a card), 🛒 shops, ❓ strange signals —
  every route ends at 🦑 Admiral Maw on floor 12. HP carries between rooms;
  death ends the run.
- **Combat:** 3 Energy, 5 cards a turn. Click a card (attack cards then ask
  for a target), watch the intent pill above each enemy (⚔️ attack, 🛡️
  block, ⬆️ buff, 🌀 debuff), then END TURN.
- **Deckbuilding:** draft 1 of 3 cards after every win (28 cards with draw,
  energy, exhaust, Brine poison, Vulnerable/Weak and Pressure synergies),
  collect 10 relics, spend gold, upgrade at rest sites.
- **Keys:** 1–9 play a card, E ends the turn, M mutes. `?seed=` in the
  address bar makes a run repeatable.

## Run it

Static files, no build, no network: open `game/index.html`, or
`node serve.ts` and visit the printed address. `node main.ts` with
`MAKEFUN_OUTPUT_DIR` set writes the entry dossier.

## Structure

- `game/src/cards.js` — card + relic catalogue and upgrade maths
- `game/src/enemies.js` — enemy roster, move patterns, intent labels
- `game/src/combat.js` — turn engine and the Pressure gauge
- `game/src/map.js` — branching dive-chart generation
- `game/src/render.js` — every screen as HTML
- `game/src/main.js` — run orchestration, input, screenshot scenes
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/styles.css` — the deep-sea brass look

MIT licensed (see LICENSE).
