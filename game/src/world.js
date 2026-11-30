// The island: tile terrain, resource nodes, and built structures.
import { mulberry32, rangeInt } from './random.js';

export const TILE = 32;
export const WORLD_COLS = 50;
export const WORLD_ROWS = 38;
export const WORLD_WIDTH = WORLD_COLS * TILE;
export const WORLD_HEIGHT = WORLD_ROWS * TILE;

// Terrain kinds, one per tile.
export const TERRAIN = { GRASS: 0, SAND: 1, WATER: 2, FLOWER: 3 };

// Resource node kinds and what they give.
export const NODE = { TREE: 'tree', ROCK: 'rock', BERRY: 'berry', FIBRE: 'fibre' };
export const NODE_YIELD = { tree: 'wood', rock: 'stone', berry: 'berry', fibre: 'fibre' };
export const NODE_HITS = { tree: 3, rock: 3, berry: 2, fibre: 2 };

// Built structures and their costs.
export const BUILD = {
  campfire: { name: 'Campfire', cost: { wood: 5, stone: 3 }, label: 'Campfire — light, warmth, cooking' },
  wall: { name: 'Wooden Wall', cost: { wood: 4 }, label: 'Wooden Wall — blocks wolves' },
  shelter: { name: 'Shelter', cost: { wood: 8, fibre: 4 }, label: 'Shelter — rest, slow healing' },
  torch: { name: 'Torch', cost: { wood: 2, fibre: 1 }, label: 'Torch — light in the dark' },
};

/** Generate the island terrain: grass inside, a sand ring, water at the edges, flower meadows. */
export function generateTerrain(seed) {
  const rng = mulberry32(seed);
  const tiles = [];
  for (let row = 0; row < WORLD_ROWS; row += 1) {
    const line = [];
    for (let col = 0; col < WORLD_COLS; col += 1) {
      const edge = Math.min(col, row, WORLD_COLS - 1 - col, WORLD_ROWS - 1 - row);
      let kind = TERRAIN.GRASS;
      if (edge === 0) kind = TERRAIN.WATER;
      else if (edge === 1) kind = TERRAIN.SAND;
      else if (rng() < 0.06) kind = TERRAIN.FLOWER;
      line.push(kind);
    }
    tiles.push(line);
  }
  return tiles;
}

/** Scatter resource nodes on grass tiles, away from the spawn clearing. */
export function scatterNodes(seed, tiles) {
  const rng = mulberry32(seed + 77);
  const nodes = [];
  const spawnCol = 25;
  const spawnRow = 19;
  const kinds = [NODE.TREE, NODE.TREE, NODE.TREE, NODE.ROCK, NODE.ROCK, NODE.BERRY, NODE.BERRY, NODE.FIBRE];
  for (let i = 0; i < 90; i += 1) {
    const col = rangeInt(rng, 3, WORLD_COLS - 4);
    const row = rangeInt(rng, 3, WORLD_ROWS - 4);
    if (tiles[row][col] !== TERRAIN.GRASS) continue;
    if (Math.abs(col - spawnCol) + Math.abs(row - spawnRow) < 3) continue;
    if (nodes.some((n) => n.col === col && n.row === row)) continue;
    const kind = kinds[Math.floor(rng() * kinds.length)];
    nodes.push({ kind, col, row, hitsLeft: NODE_HITS[kind], maxHits: NODE_HITS[kind], sway: rng() * Math.PI * 2 });
  }
  return nodes;
}

export function tileCentre(col, row) {
  return { x: col * TILE + TILE / 2, y: row * TILE + TILE / 2 };
}

export function tileAt(x, y) {
  return { col: Math.floor(x / TILE), row: Math.floor(y / TILE) };
}

export function insideWorld(col, row) {
  return col >= 0 && row >= 0 && col < WORLD_COLS && row < WORLD_ROWS;
}

/** A tile is walkable when it is land and has no wall or shelter on it. */
export function tileWalkable(tiles, structures, col, row) {
  if (!insideWorld(col, row)) return false;
  if (tiles[row][col] === TERRAIN.WATER) return false;
  return !structures.some((s) => s.col === col && s.row === row && (s.kind === 'wall' || s.kind === 'shelter'));
}

export function structureAt(structures, col, row) {
  return structures.find((s) => s.col === col && s.row === row) ?? null;
}

export function nodeAt(nodes, col, row) {
  return nodes.find((n) => n.col === col && n.row === row && n.hitsLeft > 0) ?? null;
}

/** A few fresh nodes sprout each dawn so the island never runs dry. */
export function sproutDawnNodes(state) {
  const rng = mulberry32(state.seed + state.day * 131);
  for (let i = 0; i < 8; i += 1) {
    const col = rangeInt(rng, 3, WORLD_COLS - 4);
    const row = rangeInt(rng, 3, WORLD_ROWS - 4);
    if (state.tiles[row][col] !== TERRAIN.GRASS) continue;
    if (nodeAt(state.nodes, col, row)) continue;
    const kind = [NODE.TREE, NODE.BERRY, NODE.FIBRE, NODE.ROCK][Math.floor(rng() * 4)];
    state.nodes.push({ kind, col, row, hitsLeft: NODE_HITS[kind], maxHits: NODE_HITS[kind], sway: rng() * Math.PI * 2 });
  }
}
