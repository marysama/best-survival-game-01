// Deterministic screenshot scenes: ?shot=day|night|build|threat&seed=1
// Each scene sets up the same world every time (fixed seed, fixed player spot,
// pre-filled inventory, pre-built structures, wolves placed, time of day set)
// and starts paused on that frame, so a screenshot captures exactly that scene.
import { TILE } from './world.js';
import { newGame } from './state.js';

function baseScene(seed) {
  const state = newGame(seed);
  state.screen = 'play';
  // Frozen, not paused: the frame holds still for the screenshot, and no
  // PAUSED overlay is drawn over the scene.
  state.frozen = true;
  return state;
}

function placeNearPlayer(state, kind, dCol, dRow) {
  const col = 25 + dCol;
  const row = 19 + dRow;
  state.structures.push({ kind, col, row, x: col * TILE + TILE / 2, y: row * TILE + TILE / 2, lit: kind === 'campfire' || kind === 'torch' });
}

function fillInventory(state, inv) {
  Object.assign(state.player.inventory, inv);
}

/** Build the named scene and return the state to render. Unknown names fall back to day. */
export function stageShot(name, seed) {
  if (name === 'night') {
    const state = baseScene(seed);
    state.timeOfDay = 0.78; // deep night
    state.isDay = false;
    state.day = 2;
    fillInventory(state, { wood: 9, stone: 6, berry: 5, cooked: 2, fibre: 4, torch: 2 });
    placeNearPlayer(state, 'campfire', -2, 1);
    placeNearPlayer(state, 'torch', 1, -2);
    placeNearPlayer(state, 'torch', -3, -2);
    placeNearPlayer(state, 'wall', 3, 1);
    state.wolves = [
      { x: state.player.x + 150, y: state.player.y + 60, hp: 30, maxHp: 30, biteCooldown: 0, flash: 0, stalk: 0, phase: 0 },
      { x: state.player.x - 190, y: state.player.y - 90, hp: 22, maxHp: 30, biteCooldown: 0, flash: 0.2, stalk: 0, phase: 1 },
    ];
    state.floats = [{ x: state.player.x + 40, y: state.player.y - 30, text: '+1 Wood', colour: '#ffe9a8', life: 1.4 }];
    return state;
  }
  if (name === 'build') {
    const state = baseScene(seed);
    state.timeOfDay = 0.3; // bright midday
    state.isDay = true;
    state.day = 3;
    fillInventory(state, { wood: 12, stone: 8, berry: 6, cooked: 3, fibre: 7, torch: 1, bandage: 1 });
    placeNearPlayer(state, 'campfire', -2, 1);
    placeNearPlayer(state, 'wall', 2, 1);
    placeNearPlayer(state, 'wall', 2, 0);
    placeNearPlayer(state, 'wall', 2, 2);
    placeNearPlayer(state, 'shelter', -3, -2);
    placeNearPlayer(state, 'torch', 0, -2);
    state.buildOpen = true;
    state.buildChoice = 'wall';
    state.built = 6;
    state.gathered = 24;
    state.crafted = 3;
    state.score = 410;
    return state;
  }
  if (name === 'threat') {
    const state = baseScene(seed);
    state.timeOfDay = 0.52; // dusk, wolves closing in
    state.isDay = false;
    state.day = 2;
    state.player.health = 62;
    state.player.hunger = 44;
    fillInventory(state, { wood: 7, stone: 4, berry: 3, cooked: 1, fibre: 3, torch: 1, bandage: 1 });
    placeNearPlayer(state, 'campfire', -2, 1);
    placeNearPlayer(state, 'torch', 1, -2);
    state.wolves = [
      { x: state.player.x + 62, y: state.player.y + 18, hp: 18, maxHp: 30, biteCooldown: 0, flash: 0.2, stalk: 0, phase: 0 },
      { x: state.player.x + 130, y: state.player.y - 70, hp: 30, maxHp: 30, biteCooldown: 0, flash: 0, stalk: 0, phase: 2 },
      { x: state.player.x - 170, y: state.player.y + 80, hp: 30, maxHp: 30, biteCooldown: 0, flash: 0, stalk: 0, phase: 1 },
    ];
    state.player.swing = 0.2;
    state.floats = [{ x: state.player.x + 62, y: state.player.y - 14, text: '-12', colour: '#ff9a8a', life: 1.4 }];
    state.wolvesDefeated = 2;
    state.score = 260;
    return state;
  }
  // day (default): bright morning, chopping a tree, wood already gathered.
  const state = baseScene(seed);
  state.timeOfDay = 0.28;
  state.isDay = true;
  state.day = 1;
  fillInventory(state, { wood: 6, stone: 2, berry: 4, fibre: 3, torch: 0 });
  const tree = state.nodes
    .filter((n) => n.kind === 'tree')
    .sort((a, b) => (Math.abs(a.col - 25) + Math.abs(a.row - 19)) - (Math.abs(b.col - 25) + Math.abs(b.row - 19)))[0];
  if (tree) {
    tree.hitsLeft = 1;
    state.player.x = tree.col * TILE + TILE / 2 - 44;
    state.player.y = tree.row * TILE + TILE / 2 + 8;
    state.player.facing = 1;
    state.player.swing = 0.2;
    state.floats = [{ x: tree.col * TILE + 16, y: tree.row * TILE - 10, text: '+1 Wood', colour: '#ffe9a8', life: 1.4 }];
  }
  state.gathered = 6;
  state.score = 35;
  return state;
}
