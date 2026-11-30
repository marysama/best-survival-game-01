// The survivor: movement, hunger, health, gathering, building, crafting and combat.
import { NODE_YIELD, TILE, tileAt, tileWalkable, nodeAt, structureAt, BUILD } from './world.js';

export const PLAYER_SPEED = 170;
export const GATHER_RANGE = 64;
export const ATTACK_RANGE = 58;
export const AXE_DAMAGE = 12;

export const ITEM_LABELS = {
  wood: 'Wood', stone: 'Stone', berry: 'Berries', cooked: 'Cooked Berries',
  meat: 'Raw Meat', fibre: 'Fibre', bandage: 'Bandage', torch: 'Torch',
};
export const HOTBAR = ['wood', 'stone', 'berry', 'cooked', 'meat', 'fibre', 'bandage', 'torch'];

export function newPlayer() {
  return {
    x: 25 * TILE + 16, y: 19 * TILE + 16, radius: 13,
    facing: 1, moving: false, swing: 0,
    health: 100, maxHealth: 100,
    hunger: 100, maxHunger: 100,
    stamina: 100, maxStamina: 100,
    inventory: { wood: 0, stone: 0, berry: 0, cooked: 0, meat: 0, fibre: 0, bandage: 0, torch: 0 },
    selected: 0,
  };
}

/** Move the player with WASD/arrows, blocked by water and walls. Returns true while moving. */
export function movePlayer(state, keys, dt) {
  const p = state.player;
  let dx = 0;
  let dy = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
  if (dx === 0 && dy === 0) { p.moving = false; return false; }
  const len = Math.hypot(dx, dy);
  dx /= len; dy /= len;
  const speed = PLAYER_SPEED * (p.stamina > 0 ? 1 : 0.6);
  const nx = p.x + dx * speed * dt;
  const ny = p.y + dy * speed * dt;
  const t = tileAt(nx, ny);
  if (tileWalkable(state.tiles, state.structures, t.col, t.row)) { p.x = nx; p.y = ny; }
  p.facing = dx !== 0 ? Math.sign(dx) : p.facing;
  p.moving = true;
  p.stamina = Math.max(0, p.stamina - 6 * dt);
  return true;
}

/** Drain hunger over time; starvation drains health. Resting near a shelter heals slowly. */
export function drainNeeds(state, dt) {
  const p = state.player;
  p.hunger = Math.max(0, p.hunger - dt * 0.55);
  if (p.hunger <= 0) p.health = Math.max(0, p.health - dt * 2.2);
  if (!p.moving) p.stamina = Math.min(p.maxStamina, p.stamina + 9 * dt);
  const nearShelter = state.structures.some((s) => s.kind === 'shelter' && Math.hypot(s.x - p.x, s.y - p.y) < 90);
  if (nearShelter && p.hunger > 20) p.health = Math.min(p.maxHealth, p.health + dt * 1.5);
  if (p.health <= 0) state.screen = 'over';
}

/** Chop, mine or pick the node under the mouse. Returns a message for the floating text. */
export function gatherAt(state, worldX, worldY) {
  const p = state.player;
  const t = tileAt(worldX, worldY);
  const node = nodeAt(state.nodes, t.col, t.row);
  if (!node) return null;
  const c = { x: t.col * TILE + TILE / 2, y: t.row * TILE + TILE / 2 };
  if (Math.hypot(c.x - p.x, c.y - p.y) > GATHER_RANGE + 26) {
    addFloat(state, p.x, p.y - 24, 'Too far away', '#ffd27a');
    return 'far';
  }
  node.hitsLeft -= 1;
  p.swing = 0.25;
  const item = NODE_YIELD[node.kind];
  p.inventory[item] += 1;
  state.gathered += 1;
  addFloat(state, c.x, c.y - 18, `+1 ${ITEM_LABELS[item]}`, '#ffe9a8');
  state.audio?.('chop');
  if (node.hitsLeft <= 0) addFloat(state, c.x, c.y - 36, node.kind === 'tree' ? 'Tree felled!' : 'Depleted', '#cfe8b0');
  return item;
}

/** Swing the axe at a wolf near the clicked point. Returns the wolf hit, or null. */
export function attackAt(state, worldX, worldY) {
  const p = state.player;
  p.swing = 0.3;
  let best = null;
  let bestDist = ATTACK_RANGE + 30;
  for (const wolf of state.wolves) {
    const d = Math.hypot(wolf.x - p.x, wolf.y - p.y);
    const clickD = Math.hypot(wolf.x - worldX, wolf.y - worldY);
    if (d < bestDist && clickD < 70) { best = wolf; bestDist = d; }
  }
  if (!best) return null;
  best.hp -= AXE_DAMAGE;
  best.flash = 0.2;
  best.x += Math.sign(best.x - p.x || 1) * 10;
  addFloat(state, best.x, best.y - 22, `-${AXE_DAMAGE}`, '#ff9a8a');
  state.audio?.('hit');
  if (best.hp <= 0) {
    state.wolves = state.wolves.filter((w) => w !== best);
    p.inventory.meat += 1;
    p.inventory.fibre += 1;
    state.wolvesDefeated += 1;
    state.score += 50;
    addFloat(state, best.x, best.y - 40, 'Wolf down! +1 Meat +1 Fibre', '#ffd27a');
    state.audio?.('howl');
  }
  return best;
}

/** Can the player afford this build? */
export function canAfford(state, kind) {
  const cost = BUILD[kind].cost;
  return Object.entries(cost).every(([item, n]) => state.player.inventory[item] >= n);
}

export function payCost(state, kind) {
  for (const [item, n] of Object.entries(BUILD[kind].cost)) state.player.inventory[item] -= n;
}

/** Place a structure on a free grass tile near the player. Returns true when placed. */
export function placeStructure(state, kind, col, row) {
  const p = state.player;
  if (!tileWalkable(state.tiles, state.structures, col, row)) return false;
  if (nodeAt(state.nodes, col, row)) return false;
  const c = { x: col * TILE + TILE / 2, y: row * TILE + TILE / 2 };
  if (Math.hypot(c.x - p.x, c.y - p.y) > 130) {
    addFloat(state, p.x, p.y - 24, 'Too far to build', '#ffd27a');
    return false;
  }
  if (!canAfford(state, kind)) {
    addFloat(state, p.x, p.y - 24, `Need ${Object.entries(BUILD[kind].cost).map(([i, n]) => `${n} ${ITEM_LABELS[i]}`).join(' + ')}`, '#ff9a8a');
    return false;
  }
  payCost(state, kind);
  state.structures.push({ kind, col, row, x: c.x, y: c.y, lit: kind === 'campfire' || kind === 'torch' });
  state.built += 1;
  state.score += 25;
  addFloat(state, c.x, c.y - 24, `${BUILD[kind].name} built!`, '#ffe9a8');
  state.audio?.('build');
  return true;
}

/** Eat or use the selected hotbar item. */
export function useSelected(state) {
  const p = state.player;
  const item = HOTBAR[p.selected];
  if (item === 'berry' && p.inventory.berry > 0) {
    p.inventory.berry -= 1;
    p.hunger = Math.min(p.maxHunger, p.hunger + 18);
    addFloat(state, p.x, p.y - 24, 'Ate berries +18 hunger', '#cfe8b0');
    state.audio?.('eat');
  } else if (item === 'cooked' && p.inventory.cooked > 0) {
    p.inventory.cooked -= 1;
    p.hunger = Math.min(p.maxHunger, p.hunger + 38);
    p.health = Math.min(p.maxHealth, p.health + 6);
    addFloat(state, p.x, p.y - 24, 'Cooked meal +38 hunger', '#cfe8b0');
    state.audio?.('eat');
  } else if (item === 'meat' && p.inventory.meat > 0) {
    p.inventory.meat -= 1;
    p.hunger = Math.min(p.maxHunger, p.hunger + 12);
    p.health = Math.max(0, p.health - 4);
    addFloat(state, p.x, p.y - 24, 'Raw meat… risky!', '#ff9a8a');
    state.audio?.('eat');
  } else if (item === 'bandage' && p.inventory.bandage > 0) {
    p.inventory.bandage -= 1;
    p.health = Math.min(p.maxHealth, p.health + 30);
    addFloat(state, p.x, p.y - 24, 'Bandage +30 health', '#cfe8b0');
    state.audio?.('heal');
  } else if (item === 'torch' && p.inventory.torch > 0) {
    // Torches are placed from the build menu; using one lights the player's own lamp.
    p.inventory.torch -= 1;
    state.playerLamp = 45;
    addFloat(state, p.x, p.y - 24, 'Torch lit — you glow in the dark', '#ffe9a8');
    state.audio?.('build');
  }
}

/** Craft at a campfire: cook berries, or weave a bandage from fibre. */
export function craftAtCampfire(state, recipe) {
  const p = state.player;
  const nearFire = state.structures.some((s) => s.kind === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) < 110);
  if (!nearFire) { addFloat(state, p.x, p.y - 24, 'Stand by a campfire to craft', '#ffd27a'); return false; }
  if (recipe === 'cook' && p.inventory.berry >= 1) {
    p.inventory.berry -= 1; p.inventory.cooked += 1; state.crafted += 1; state.score += 5;
    addFloat(state, p.x, p.y - 24, 'Cooked berries!', '#ffe9a8');
    state.audio?.('cook');
    return true;
  }
  if (recipe === 'bandage' && p.inventory.fibre >= 2) {
    p.inventory.fibre -= 2; p.inventory.bandage += 1; state.crafted += 1; state.score += 5;
    addFloat(state, p.x, p.y - 24, 'Bandage woven!', '#cfe8b0');
    state.audio?.('heal');
    return true;
  }
  addFloat(state, p.x, p.y - 24, 'Missing ingredients', '#ff9a8a');
  return false;
}

export function addFloat(state, x, y, text, colour) {
  state.floats.push({ x, y, text, colour, life: 1.4 });
}

export function updateFloats(state, dt) {
  for (const f of state.floats) { f.y -= 22 * dt; f.life -= dt; }
  state.floats = state.floats.filter((f) => f.life > 0);
}
