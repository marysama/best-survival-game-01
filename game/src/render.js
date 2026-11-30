// All canvas drawing: the island, the survivor, wolves, structures, light and the HUD.
import { TILE, TERRAIN, WORLD_COLS, WORLD_ROWS, WORLD_WIDTH, WORLD_HEIGHT, BUILD } from './world.js';
import { HOTBAR, ITEM_LABELS } from './player.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

// One reusable offscreen layer for the night darkness, so light pools can be
// punched out of it without erasing the world underneath.
let darkLayer = null;
function getDarkLayer() {
  if (!darkLayer) {
    darkLayer = document.createElement('canvas');
    darkLayer.width = VIEW_W;
    darkLayer.height = VIEW_H;
  }
  return darkLayer;
}

// Short names that fit in the 52px inventory slots.
const SHORT_LABELS = { wood: 'Wood', stone: 'Stone', berry: 'Berry', cooked: 'Cooked', meat: 'Meat', fibre: 'Fibre', bandage: 'Bandage', torch: 'Torch' };

const GRASS = ['#5da24a', '#549647', '#67ab52'];
const SAND = '#e2cf9a';
const WATER = ['#3f7fb5', '#4a8cc2'];
const FLOWER = '#6fb356';

/** Sky colour and darkness for a time of day (0 = dawn, 0.25 = noon, 0.5 = dusk, 0.75 = deep night). */
export function skyFor(timeOfDay) {
  // Daylight strength: 1 at noon, 0 at midnight.
  const light = Math.max(0, Math.cos((timeOfDay - 0.25) * Math.PI * 2));
  if (light > 0.75) return { sky: '#8ec9e8', dark: 0 };
  if (light > 0.4) return { sky: '#f2b06a', dark: 0.12 };
  if (light > 0.05) return { sky: '#5a4a7a', dark: 0.42 };
  return { sky: '#101a33', dark: 0.62 };
}

function drawTile(ctx, kind, x, y, t) {
  if (kind === TERRAIN.WATER) {
    ctx.fillStyle = WATER[Math.floor(t / 500 + x / 97) % 2];
    ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 10 + Math.sin(t / 700 + x) * 2);
    ctx.lineTo(x + 20, y + 10 + Math.sin(t / 700 + x) * 2);
    ctx.stroke();
    return;
  }
  if (kind === TERRAIN.SAND) { ctx.fillStyle = SAND; ctx.fillRect(x, y, TILE, TILE); return; }
  ctx.fillStyle = kind === TERRAIN.FLOWER ? FLOWER : GRASS[(x / TILE + y / TILE) % 3];
  ctx.fillRect(x, y, TILE, TILE);
  if (kind === TERRAIN.FLOWER) {
    ctx.fillStyle = '#ff8fb0';
    ctx.beginPath(); ctx.arc(x + 10, y + 12, 3, 0, Math.PI * 2); ctx.arc(x + 22, y + 20, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(x + 16, y + 24, 2.5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(x + 6, y + 8, 2, 6);
    ctx.fillRect(x + 20, y + 18, 2, 6);
  }
}

function drawNode(ctx, node, t) {
  const x = node.col * TILE + TILE / 2;
  const y = node.row * TILE + TILE / 2;
  const sway = Math.sin(t / 900 + node.sway) * 2;
  const worn = 1 - node.hitsLeft / node.maxHits;
  if (node.kind === 'tree') {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(x - 4, y - 2, 8, 18);
    ctx.fillStyle = worn > 0.5 ? '#4e7a35' : '#2f7a2e';
    ctx.beginPath(); ctx.arc(x + sway, y - 14, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f9a3a';
    ctx.beginPath(); ctx.arc(x + sway - 8, y - 6, 10, 0, Math.PI * 2); ctx.arc(x + sway + 9, y - 8, 9, 0, Math.PI * 2); ctx.fill();
  } else if (node.kind === 'rock') {
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath(); ctx.ellipse(x, y + 4, 15 - worn * 4, 11 - worn * 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b9b9c0';
    ctx.beginPath(); ctx.ellipse(x - 4, y, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (node.kind === 'berry') {
    ctx.fillStyle = '#2e6b2a';
    ctx.beginPath(); ctx.arc(x, y + 2, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e14b6a';
    for (let i = 0; i < 5 - worn * 3; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 8, y + 2 + Math.sin(a) * 6, 3, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#7fae4e';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath(); ctx.moveTo(x + i * 5, y + 12); ctx.quadraticCurveTo(x + i * 6 + sway, y - 4, x + i * 7, y - 12); ctx.stroke();
    }
  }
  if (node.hitsLeft < node.maxHits) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 14, y - 26, 28, 5);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(x - 14, y - 26, 28 * (node.hitsLeft / node.maxHits), 5);
  }
}

function drawStructure(ctx, s, t) {
  const x = s.x;
  const y = s.y;
  if (s.kind === 'campfire') {
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath(); ctx.ellipse(x, y + 10, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - 12, y + 6); ctx.lineTo(x + 12, y + 12); ctx.moveTo(x + 12, y + 6); ctx.lineTo(x - 12, y + 12); ctx.stroke();
    const fl = 10 + Math.sin(t / 120) * 3;
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath(); ctx.moveTo(x, y - 6 - fl); ctx.quadraticCurveTo(x + 9, y + 2, x, y + 8); ctx.quadraticCurveTo(x - 9, y + 2, x, y - 6 - fl); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.moveTo(x, y - 2 - fl * 0.5); ctx.quadraticCurveTo(x + 5, y + 4, x, y + 7); ctx.quadraticCurveTo(x - 5, y + 4, x, y - 2 - fl * 0.5); ctx.fill();
  } else if (s.kind === 'wall') {
    ctx.fillStyle = '#8a6136';
    ctx.fillRect(x - 16, y - 14, 32, 26);
    ctx.fillStyle = '#a67c44';
    ctx.fillRect(x - 16, y - 14, 32, 6);
    ctx.strokeStyle = '#6b4a26';
    ctx.beginPath(); ctx.moveTo(x - 16, y - 2); ctx.lineTo(x + 16, y - 2); ctx.moveTo(x - 16, y + 8); ctx.lineTo(x + 16, y + 8); ctx.stroke();
  } else if (s.kind === 'shelter') {
    ctx.fillStyle = '#8a6136';
    ctx.fillRect(x - 20, y - 4, 40, 16);
    ctx.fillStyle = '#c98f4e';
    ctx.beginPath(); ctx.moveTo(x - 24, y - 4); ctx.lineTo(x, y - 24); ctx.lineTo(x + 24, y - 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5da24a';
    ctx.beginPath(); ctx.moveTo(x - 24, y - 4); ctx.lineTo(x, y - 24); ctx.lineTo(x + 12, y - 14); ctx.lineTo(x - 12, y - 4); ctx.closePath(); ctx.fill();
  } else if (s.kind === 'torch') {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(x, y - 6); ctx.stroke();
    const fl = 6 + Math.sin(t / 110 + x) * 2;
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath(); ctx.arc(x, y - 10, fl, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath(); ctx.arc(x, y - 10, fl * 0.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPlayer(ctx, p, t) {
  const bob = p.moving ? Math.sin(t / 90) * 2 : 0;
  const swingAngle = p.swing > 0 ? Math.sin((0.3 - p.swing) / 0.3 * Math.PI) * -0.9 * p.facing : 0;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 14 - bob, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Legs
  ctx.fillStyle = '#4a3b2e';
  ctx.fillRect(-7, 6, 5, 9);
  ctx.fillRect(2, 6, 5, 9);
  // Body: green tunic
  ctx.fillStyle = '#3f7a4a';
  ctx.fillRect(-10, -6, 20, 13);
  // Arm + axe, swinging
  ctx.save();
  ctx.translate(10 * p.facing, -2);
  ctx.rotate(swingAngle);
  ctx.fillStyle = '#e8b98a';
  ctx.fillRect(-2, -2, 12 * p.facing, 4);
  ctx.fillStyle = '#8d8d94';
  ctx.fillRect(8 * p.facing - 3, -8, 8, 10);
  ctx.restore();
  // Head
  ctx.fillStyle = '#f0c49a';
  ctx.beginPath(); ctx.arc(0, -13, 9, 0, Math.PI * 2); ctx.fill();
  // Hair / hood
  ctx.fillStyle = '#7a4a22';
  ctx.beginPath(); ctx.arc(0, -15, 9, Math.PI, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawWolf(ctx, w, t, playerX) {
  const flash = w.flash > 0;
  ctx.save();
  ctx.translate(w.x, w.y + Math.sin(t / 120 + w.phase) * 1.5);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 10, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
  const dir = w.x < playerX ? 1 : -1; // face the survivor
  ctx.fillStyle = flash ? '#ffffff' : '#5a5f6b';
  ctx.beginPath(); ctx.ellipse(0, 0, 18, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(16 * dir, -3, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Ears
  ctx.beginPath(); ctx.moveTo(10 * dir, -8); ctx.lineTo(13 * dir, -16); ctx.lineTo(16 * dir, -8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(18 * dir, -8); ctx.lineTo(21 * dir, -15); ctx.lineTo(24 * dir, -7); ctx.closePath(); ctx.fill();
  // Tail
  ctx.strokeStyle = flash ? '#ffffff' : '#4a4f5a';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-16, -2); ctx.quadraticCurveTo(-26, -8, -24, 2); ctx.stroke();
  // Eye
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath(); ctx.arc(18 * dir, -5, 2, 0, Math.PI * 2); ctx.fill();
  // Health bar
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(-16, -24, 32, 5);
  ctx.fillStyle = '#ff5a4d';
  ctx.fillRect(-16, -24, 32 * (w.hp / w.maxHp), 5);
  ctx.restore();
}

function drawBar(ctx, x, y, w, frac, fill, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, 18);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, frac)), 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${label} ${value}`, x + 6, y + 10);
}

function itemIcon(ctx, item, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'wood') { ctx.fillStyle = '#8a6136'; ctx.fillRect(-7, -3, 14, 6); ctx.fillStyle = '#a67c44'; ctx.fillRect(-7, -3, 14, 2); }
  else if (item === 'stone') { ctx.fillStyle = '#9a9aa2'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#c6c6cc'; ctx.beginPath(); ctx.arc(-2, -2, 3, 0, Math.PI * 2); ctx.fill(); }
  else if (item === 'berry') { ctx.fillStyle = '#e14b6a'; ctx.beginPath(); ctx.arc(-3, 1, 4, 0, Math.PI * 2); ctx.arc(4, 1, 4, 0, Math.PI * 2); ctx.fill(); }
  else if (item === 'cooked') { ctx.fillStyle = '#c96a3a'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(0, -2, 3, 0, Math.PI * 2); ctx.fill(); }
  else if (item === 'meat') { ctx.fillStyle = '#c95a5a'; ctx.beginPath(); ctx.ellipse(0, 0, 8, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f0e0d0'; ctx.beginPath(); ctx.arc(7, -2, 2, 0, Math.PI * 2); ctx.fill(); }
  else if (item === 'fibre') { ctx.strokeStyle = '#a8d06a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, 6); ctx.quadraticCurveTo(0, -8, 6, 6); ctx.moveTo(-2, 6); ctx.quadraticCurveTo(2, -6, 8, 2); ctx.stroke(); }
  else if (item === 'bandage') { ctx.fillStyle = '#f0ead8'; ctx.fillRect(-8, -4, 16, 8); ctx.fillStyle = '#d84a4a'; ctx.fillRect(-2, -4, 4, 8); }
  else if (item === 'torch') { ctx.fillStyle = '#7a5230'; ctx.fillRect(-2, -2, 4, 10); ctx.fillStyle = '#ff9a2a'; ctx.beginPath(); ctx.arc(0, -5, 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

function drawHud(ctx, state) {
  const p = state.player;
  ctx.save();
  // Top-left panel
  ctx.fillStyle = 'rgba(10,20,12,0.62)';
  ctx.fillRect(12, 12, 300, 96);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(12, 12, 300, 96);
  drawBar(ctx, 22, 22, 280, p.health / p.maxHealth, '#e14b4b', 'Health', `${Math.ceil(p.health)}`);
  drawBar(ctx, 22, 48, 280, p.hunger / p.maxHunger, '#e8a13a', 'Hunger', `${Math.ceil(p.hunger)}`);
  drawBar(ctx, 22, 74, 280, p.stamina / p.maxStamina, '#5aa8e0', 'Stamina', `${Math.ceil(p.stamina)}`);
  // Top-right: day, time, score
  ctx.fillStyle = 'rgba(10,20,12,0.62)';
  ctx.fillRect(VIEW_W - 272, 12, 260, 96);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(VIEW_W - 272, 12, 260, 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${state.day}`, VIEW_W - 258, 34);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(state.isDay ? 'Daytime — gather & build' : 'Night — wolves hunt!', VIEW_W - 258, 58);
  ctx.fillText(`Score ${state.score}   •   Wolves ${state.wolvesDefeated}   •   Built ${state.built}`, VIEW_W - 258, 82);
  // Sun / moon dial
  const cx = VIEW_W - 40;
  const cy = 140;
  ctx.fillStyle = 'rgba(10,20,12,0.62)';
  ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.stroke();
  const angle = -Math.PI / 2 + state.timeOfDay * Math.PI * 2;
  const sx = cx + Math.cos(angle) * 18;
  const sy = cy + Math.sin(angle) * 18;
  ctx.fillStyle = state.isDay ? '#ffd94d' : '#e8e8f0';
  ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.fill();
  // Inventory hotbar, bottom centre
  const slot = 52;
  const barW = HOTBAR.length * slot + 10;
  const bx = (VIEW_W - barW) / 2;
  const by = VIEW_H - 66;
  ctx.fillStyle = 'rgba(10,20,12,0.66)';
  ctx.fillRect(bx, by, barW, 56);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(bx, by, barW, 56);
  HOTBAR.forEach((item, i) => {
    const x = bx + 5 + i * slot;
    const y = by + 5;
    if (i === p.selected) { ctx.fillStyle = 'rgba(255,217,77,0.35)'; ctx.fillRect(x, y, 48, 46); }
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.strokeRect(x, y, 48, 46);
    itemIcon(ctx, item, x + 24, y + 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(p.inventory[item]), x + 44, y + 42);
    ctx.textAlign = 'left';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(`${i + 1}`, x + 3, y + 11);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(SHORT_LABELS[item], x + 24, y + 46);
  });
  // Controls hint
  ctx.fillStyle = 'rgba(10,20,12,0.6)';
  ctx.fillRect(12, VIEW_H - 66, 250, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move • Click gather / attack', 20, VIEW_H - 48);
  ctx.fillText('B build • E craft at campfire • F use', 20, VIEW_H - 30);
  ctx.fillText('1-8 select item • P pause', 20, VIEW_H - 14);
  ctx.restore();
}

function drawBuildMenu(ctx, state) {
  if (!state.buildOpen) return;
  const kinds = Object.keys(BUILD);
  const w = 420;
  const h = 40 + kinds.length * 44 + 26;
  const x = (VIEW_W - w) / 2;
  const y = 130;
  ctx.fillStyle = 'rgba(10,20,12,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffd94d';
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Build — click a recipe, then click a tile', x + 16, y + 26);
  kinds.forEach((kind, i) => {
    const by = y + 40 + i * 44;
    const afford = Object.entries(BUILD[kind].cost).every(([item, n]) => state.player.inventory[item] >= n);
    if (state.buildChoice === kind) { ctx.fillStyle = 'rgba(255,217,77,0.3)'; ctx.fillRect(x + 8, by, w - 16, 38); }
    ctx.fillStyle = afford ? '#ffffff' : '#ff9a8a';
    ctx.font = '14px system-ui, sans-serif';
    const cost = Object.entries(BUILD[kind].cost).map(([item, n]) => `${n} ${ITEM_LABELS[item]}`).join(' + ');
    ctx.fillText(`${i + 1}. ${BUILD[kind].name} — ${cost}`, x + 16, by + 23);
  });
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Press B or Esc to close', x + 16, y + 40 + kinds.length * 44 + 14);
}

function drawCraftMenu(ctx, state) {
  if (!state.craftOpen) return;
  const w = 380;
  const h = 150;
  const x = (VIEW_W - w) / 2;
  const y = 130;
  ctx.fillStyle = 'rgba(10,20,12,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ff9a2a';
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#ff9a2a';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Campfire cooking & crafting', x + 16, y + 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('C — Cook berries → Cooked Berries (1 berry)', x + 16, y + 58);
  ctx.fillText('G — Weave bandage → Bandage (2 fibre)', x + 16, y + 84);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Cooked food restores much more hunger. Bandages heal.', x + 16, y + 112);
  ctx.fillText('Press E or Esc to close', x + 16, y + 134);
}

function drawFloats(ctx, state) {
  // Called inside the camera-translated context, so world coordinates are used as-is.
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.colour;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(8,16,10,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  if (state.screen === 'title') {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('EMBERFALL ISLE', VIEW_W / 2, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Shipwrecked on a wild island. Gather, build, cook — and survive the night.', VIEW_W / 2, 240);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — move      Mouse click — chop, mine, pick, attack, build', VIEW_W / 2, 300);
    ctx.fillText('B — build menu      E — craft at campfire      F — eat / use item      1-8 — select item', VIEW_W / 2, 330);
    ctx.fillText('P — pause      Wolves come out at night. Keep your fire lit.', VIEW_W / 2, 360);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Click or press Enter to start', VIEW_W / 2, 440);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('An original game: no network, no downloads — everything runs from these files.', VIEW_W / 2, 500);
  } else if (state.screen === 'over') {
    ctx.fillStyle = '#ff6a5a';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('THE ISLE CLAIMS YOU', VIEW_W / 2, 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`You survived ${state.day} day${state.day === 1 ? '' : 's'} • Score ${state.score}`, VIEW_W / 2, 290);
    ctx.fillText(`Wolves defeated: ${state.wolvesDefeated} • Gathered: ${state.gathered} • Built: ${state.built} • Cooked: ${state.crafted}`, VIEW_W / 2, 330);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Click or press R to try again', VIEW_W / 2, 420);
  } else if (state.paused) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, 300);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to keep surviving', VIEW_W / 2, 350);
  }
  ctx.textAlign = 'left';
}

/** Draw one frame of the game. */
export function render(ctx, state, t) {
  const sky = skyFor(state.timeOfDay);
  ctx.fillStyle = sky.sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun or moon in the sky strip.
  const sunAngle = state.timeOfDay * Math.PI * 2 - Math.PI / 2;
  ctx.fillStyle = state.isDay ? '#ffd94d' : '#e8e8f0';
  ctx.beginPath();
  ctx.arc(120 + Math.cos(sunAngle) * 60, 60 + Math.sin(sunAngle) * 30 + 30, state.isDay ? 22 : 16, 0, Math.PI * 2);
  ctx.fill();

  const cam = {
    x: Math.max(0, Math.min(WORLD_WIDTH - VIEW_W, state.player.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(WORLD_HEIGHT - VIEW_H, state.player.y - VIEW_H / 2)),
  };
  state.camera = cam;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  const col0 = Math.max(0, Math.floor(cam.x / TILE));
  const col1 = Math.min(WORLD_COLS - 1, Math.ceil((cam.x + VIEW_W) / TILE));
  const row0 = Math.max(0, Math.floor(cam.y / TILE));
  const row1 = Math.min(WORLD_ROWS - 1, Math.ceil((cam.y + VIEW_H) / TILE));
  for (let row = row0; row <= row1; row += 1) {
    for (let col = col0; col <= col1; col += 1) {
      drawTile(ctx, state.tiles[row][col], col * TILE, row * TILE, t);
    }
  }
  // Build ghost preview
  if (state.buildOpen && state.buildChoice && state.mouseWorld) {
    const col = Math.floor(state.mouseWorld.x / TILE);
    const row = Math.floor(state.mouseWorld.y / TILE);
    if (col >= 0 && row >= 0 && col < WORLD_COLS && row < WORLD_ROWS) {
      ctx.fillStyle = 'rgba(255,217,77,0.4)';
      ctx.fillRect(col * TILE, row * TILE, TILE, TILE);
      ctx.strokeStyle = '#ffd94d';
      ctx.strokeRect(col * TILE, row * TILE, TILE, TILE);
    }
  }
  for (const node of state.nodes) {
    if (node.hitsLeft <= 0) continue;
    if (node.col < col0 - 1 || node.col > col1 + 1 || node.row < row0 - 1 || node.row > row1 + 1) continue;
    drawNode(ctx, node, t);
  }
  for (const s of state.structures) drawStructure(ctx, s, t);
  for (const wolf of state.wolves) drawWolf(ctx, wolf, t, state.player.x);
  drawPlayer(ctx, state.player, t);
  drawFloats(ctx, state);
  ctx.restore();

  // Night darkness: punch light pools out of a separate darkness layer, so
  // the holes reveal the world instead of erasing it.
  if (sky.dark > 0) {
    const dark = getDarkLayer();
    const dctx = dark.getContext('2d');
    dctx.clearRect(0, 0, VIEW_W, VIEW_H);
    dctx.globalCompositeOperation = 'source-over';
    dctx.fillStyle = `rgba(6,10,28,${sky.dark})`;
    dctx.fillRect(0, 0, VIEW_W, VIEW_H);
    dctx.globalCompositeOperation = 'destination-out';
    const lights = [];
    for (const s of state.structures) {
      if (s.kind === 'campfire') lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: 190 });
      if (s.kind === 'torch') lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: 110 });
    }
    lights.push({ x: state.player.x - cam.x, y: state.player.y - cam.y, r: state.playerLamp > 0 ? 150 : 70 });
    for (const l of lights) {
      const g = dctx.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.beginPath(); dctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); dctx.fill();
    }
    ctx.drawImage(dark, 0, 0);
  }

  drawHud(ctx, state);
  drawBuildMenu(ctx, state);
  drawCraftMenu(ctx, state);
  if (state.screen !== 'play' || (state.paused && !state.frozen)) drawOverlay(ctx, state);
}
