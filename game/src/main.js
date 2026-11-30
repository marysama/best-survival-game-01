// Emberfall Isle: bootstrap, input, and the game loop.
import { TILE, tileAt, nodeAt, structureAt, BUILD } from './world.js';
import { newGame, advanceClock } from './state.js';
import { movePlayer, drainNeeds, gatherAt, attackAt, placeStructure, useSelected, craftAtCampfire, updateFloats, HOTBAR } from './player.js';
import { spawnNightWolves, updateWolves } from './wolves.js';
import { render, VIEW_W, VIEW_H } from './render.js';
import { playSound, ensureAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

let state = shotName ? stageShot(shotName, seed) : newGame(seed);
state.audio = (name) => playSound(name);
// Exposed for play-testing and debugging only.
window.__emberfall = { get state() { return state; } };

const keys = new Set();
let lastTime = performance.now();

function announce(text) {
  status.textContent = text;
}

/** Convert a mouse event to world coordinates through the camera. */
function toWorld(event) {
  const rect = canvas.getBoundingClientRect();
  const sx = (event.clientX - rect.left) * (VIEW_W / rect.width);
  const sy = (event.clientY - rect.top) * (VIEW_H / rect.height);
  return { x: sx + state.camera.x, y: sy + state.camera.y, sx, sy };
}

function startGame() {
  if (state.screen === 'title' || state.screen === 'over') {
    state = newGame(state.seed);
    state.audio = (name) => playSound(name);
    state.screen = 'play';
    announce('Day 1. Gather wood, stone and berries before nightfall.');
  }
}

function onNightfall() {
  spawnNightWolves(state);
  announce('Night falls — wolves are hunting.');
}

canvas.addEventListener('mousedown', (event) => {
  ensureAudio();
  if (state.screen !== 'play') { startGame(); return; }
  if (state.paused) return;
  const w = toWorld(event);
  // Build menu clicks pick a recipe.
  if (state.buildOpen) {
    const kinds = Object.keys(BUILD);
    const menuX = (VIEW_W - 420) / 2;
    const menuY = 130;
    for (let i = 0; i < kinds.length; i += 1) {
      const by = menuY + 40 + i * 44;
      if (w.sx >= menuX + 8 && w.sx <= menuX + 412 && w.sy >= by && w.sy <= by + 38) {
        state.buildChoice = kinds[i];
        return;
      }
    }
    const t = tileAt(w.x, w.y);
    placeStructure(state, state.buildChoice, t.col, t.row);
    return;
  }
  if (state.craftOpen) return;
  // A wolf near the click gets the axe; otherwise gather the node under the click.
  const wolfNear = state.wolves.some((wolf) => Math.hypot(wolf.x - w.x, wolf.y - w.y) < 70);
  if (wolfNear) attackAt(state, w.x, w.y);
  else {
    const t = tileAt(w.x, w.y);
    const node = nodeAt(state.nodes, t.col, t.row);
    if (node) gatherAt(state, w.x, w.y);
    else attackAt(state, w.x, w.y);
  }
});

canvas.addEventListener('mousemove', (event) => {
  const w = toWorld(event);
  state.mouseWorld = { x: w.x, y: w.y };
});

window.addEventListener('keydown', (event) => {
  ensureAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  if (event.code === 'Enter' && state.screen !== 'play') { startGame(); return; }
  if (event.code === 'KeyR' && state.screen === 'over') { startGame(); return; }
  if (state.screen !== 'play') return;
  keys.add(event.code);
  if (event.code === 'KeyP') {
    state.paused = !state.paused;
    announce(state.paused ? 'Paused.' : 'Back to surviving.');
  }
  if (state.paused) return;
  if (event.code === 'KeyB') { state.buildOpen = !state.buildOpen; state.craftOpen = false; }
  if (event.code === 'Escape') { state.buildOpen = false; state.craftOpen = false; }
  if (event.code === 'KeyE') {
    const nearFire = state.structures.some((s) => s.kind === 'campfire' && Math.hypot(s.x - state.player.x, s.y - state.player.y) < 110);
    if (nearFire) { state.craftOpen = !state.craftOpen; state.buildOpen = false; }
    else announce('Find a campfire to cook and craft.');
  }
  if (event.code === 'KeyF') useSelected(state);
  if (event.code === 'KeyC' && state.craftOpen) craftAtCampfire(state, 'cook');
  if (event.code === 'KeyG' && state.craftOpen) craftAtCampfire(state, 'bandage');
  if (event.code.startsWith('Digit')) {
    const n = Number(event.code.slice(5));
    if (n >= 1 && n <= HOTBAR.length) state.player.selected = n - 1;
    if (state.buildOpen && n >= 1 && n <= Object.keys(BUILD).length) state.buildChoice = Object.keys(BUILD)[n - 1];
  }
  if (event.code === 'Space') {
    const w = { x: state.player.x + state.player.facing * 40, y: state.player.y };
    attackAt(state, w.x, w.y);
  }
});

window.addEventListener('keyup', (event) => keys.delete(event.code));

function step(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (state.screen === 'play' && !state.paused && !state.frozen) {
    movePlayer(state, keys, dt);
    advanceClock(state, dt, onNightfall);
    drainNeeds(state, dt);
    updateWolves(state, dt);
    updateFloats(state, dt);
    if (state.player.swing > 0) state.player.swing = Math.max(0, state.player.swing - dt);
  }
  render(ctx, state, now);
  requestAnimationFrame(step);
}

render(ctx, state, performance.now());
requestAnimationFrame(step);
