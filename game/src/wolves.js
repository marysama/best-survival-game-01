// Wolves: the night threat. They spawn after dark, stalk, chase and bite.
import { mulberry32 } from './random.js';
import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

export const WOLF_SPEED = 118;
export const WOLF_HP = 30;
export const WOLF_BITE = 7;

export function newWolf(x, y) {
  return { x, y, hp: WOLF_HP, maxHp: WOLF_HP, biteCooldown: 0, flash: 0, stalk: 0, phase: Math.random() * Math.PI * 2 };
}

/** Spawn wolves at night, a few at a time, just out of sight of the player. */
export function spawnNightWolves(state) {
  const want = Math.min(2 + state.day, 5);
  const rng = mulberry32(state.seed + state.day * 911 + state.wolvesSpawned);
  while (state.wolves.length < want) {
    const angle = rng() * Math.PI * 2;
    const dist = 420 + rng() * 160;
    const x = Math.min(WORLD_WIDTH - 40, Math.max(40, state.player.x + Math.cos(angle) * dist));
    const y = Math.min(WORLD_HEIGHT - 40, Math.max(40, state.player.y + Math.sin(angle) * dist));
    state.wolves.push(newWolf(x, y));
    state.wolvesSpawned += 1;
  }
}

/** Wolves stalk from a distance, then charge; a bite hurts and knocks the player back. */
export function updateWolves(state, dt) {
  const p = state.player;
  for (const wolf of state.wolves) {
    wolf.flash = Math.max(0, wolf.flash - dt);
    wolf.biteCooldown = Math.max(0, wolf.biteCooldown - dt);
    const d = Math.hypot(p.x - wolf.x, p.y - wolf.y);
    let speed = 0;
    if (d > 260) { speed = WOLF_SPEED * 0.45; wolf.stalk += dt; } // stalking, circling in
    else if (d > 34) speed = WOLF_SPEED; // charging
    if (speed > 0) {
      wolf.x += ((p.x - wolf.x) / d) * speed * dt;
      wolf.y += ((p.y - wolf.y) / d) * speed * dt;
    }
    if (d < 36 && wolf.biteCooldown <= 0) {
      p.health = Math.max(0, p.health - WOLF_BITE);
      wolf.biteCooldown = 1.4;
      p.x += ((p.x - wolf.x) / (d || 1)) * 14;
      p.y += ((p.y - wolf.y) / (d || 1)) * 14;
      state.audio?.('bite');
      if (p.health <= 0) state.screen = 'over';
    }
  }
  // Wolves melt away at dawn.
  if (state.isDay && state.wolves.length > 0) {
    state.wolves = state.wolves.filter((w) => Math.hypot(w.x - p.x, w.y - p.y) < 700);
    if (state.wolves.length > 0 && state.timeOfDay < 0.03) state.wolves = [];
  }
}
