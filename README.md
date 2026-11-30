# Emberfall Isle

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/marysama/best-survival-game-01/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/marysama/best-survival-game-01/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

Shipwrecked on a wild island, you have one axe, an empty stomach, and a long
night ahead. **Emberfall Isle** is a complete 2D survival game that runs in a
desktop browser from static files — no network, no build step, no downloads.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with
`node serve.ts` and visit http://localhost:8080).

| Input | Action |
|---|---|
| WASD / arrow keys | Move |
| Mouse click | Chop trees, mine rocks, pick berries, gather fibre — or swing the axe at a wolf |
| Space | Attack in the direction you face |
| 1–8 | Select an inventory slot |
| F | Eat / use the selected item (berries, cooked food, bandage, torch) |
| B | Build menu (campfire, wooden wall, shelter, torch) — then click a tile to place it |
| E | Craft at a campfire (cook berries, weave bandages) |
| P | Pause |
| Enter / R | Start / restart |

## Features

- **A living island** — a tile world of grass, flower meadows, sand and sea,
  with trees, rocks, berry bushes and fibre plants that regrow each dawn.
- **Day and night** — the sun and moon cross the sky, the world darkens, and
  campfires and torches carve pools of light out of the dark. Wolves only hunt
  at night; dawn drives them off.
- **Health, hunger and stamina** — hunger drains over time, starvation hurts,
  and eating berries (or better, cooking them at a campfire) keeps you going.
- **Gathering and building** — chop wood, mine stone, pick berries, gather
  fibre, then spend them on a campfire, wooden walls, a shelter that heals you,
  and torches.
- **Crafting** — cook berries into filling meals and weave fibre into bandages
  at a campfire.
- **Wolves** — they stalk from the dark, circle in, then charge. Defeat one
  with the axe and it drops meat and fibre.
- **Score** — days survived, wolves defeated, things built and meals cooked.
- **Sound** — small WebAudio bleeps for chops, hits, eating and building; no
  audio files.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own
code, staged deterministically with `?shot=day|night|build|threat&seed=1`
(see `shots.json` and `game/src/shots.js`).

## Source layout

- `game/index.html` — the page and canvas
- `game/src/main.js` — bootstrap, input, game loop
- `game/src/state.js` — game state and the day/night clock
- `game/src/world.js` — island generation, terrain, nodes, structures
- `game/src/player.js` — movement, needs, gathering, building, crafting, combat
- `game/src/wolves.js` — wolf spawning and hunting behaviour
- `game/src/render.js` — all canvas drawing, light, HUD and menus
- `game/src/audio.js` — WebAudio sound effects (oscillators only)
- `game/src/random.js` — seeded random numbers
- `game/src/shots.js` — deterministic screenshot scenes
- `main.ts` — the make.fun hand-in program (Node 22, standard library only)

## Licence

MIT — see `LICENSE`.
