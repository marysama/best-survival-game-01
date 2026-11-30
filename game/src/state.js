// The whole game state: world, clock, score, screens and menus.
import { generateTerrain, scatterNodes, sproutDawnNodes } from './world.js';
import { newPlayer } from './player.js';

export const DAY_LENGTH = 150; // seconds per full day/night cycle

export function newGame(seed) {
  const tiles = generateTerrain(seed);
  return {
    seed,
    tiles,
    nodes: scatterNodes(seed, tiles),
    structures: [],
    wolves: [],
    floats: [],
    player: newPlayer(),
    day: 1,
    timeOfDay: 0.08, // morning
    isDay: true,
    screen: 'title',
    paused: false,
    frozen: false, // staged screenshot scenes hold still without a pause overlay
    buildOpen: false,
    buildChoice: 'campfire',
    craftOpen: false,
    score: 0,
    gathered: 0,
    built: 0,
    crafted: 0,
    wolvesDefeated: 0,
    wolvesSpawned: 0,
    playerLamp: 0,
    mouseWorld: null,
    camera: { x: 0, y: 0 },
    audio: null,
    elapsed: 0,
  };
}

/** Advance the clock; dawn brings a new day and fresh sprouts, dusk brings wolves. */
export function advanceClock(state, dt, onNightfall) {
  state.elapsed += dt;
  const before = state.timeOfDay;
  state.timeOfDay += dt / DAY_LENGTH;
  if (state.timeOfDay >= 1) {
    state.timeOfDay -= 1;
    state.day += 1;
    state.score += 100;
    sproutDawnNodes(state);
  }
  const wasDay = before < 0.55;
  state.isDay = state.timeOfDay < 0.55;
  if (wasDay && !state.isDay && onNightfall) onNightfall();
  if (state.playerLamp > 0) state.playerLamp = Math.max(0, state.playerLamp - dt);
}
