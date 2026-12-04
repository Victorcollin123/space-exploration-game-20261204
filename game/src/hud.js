// The HUD and the screens: the top bar (mission clock, fuel, hull, cargo, credits), the
// discovery log panel, the objectives panel, the minimap on the title screen, and the title,
// pause, victory and game-over overlays. Everything here is drawn in code, over the canvas.

import { PALETTE, RESOURCES, SHIP, VIEW, WORLD } from './config.js';
import { CHARTABLE, RELIC_IDS, cargoUsed, missionClock } from './worldgen.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const CONTENTS = [
  '4 sectors · 15 worlds to chart — planets, moons, stations, a belt, a storm',
  '5 resources to mine — Ferrum, Helium-3, Star Crystal, Bio-gel, Relic Fragments',
  'Scanner (E) that reveals hidden sites · a discovery log that records every find',
  'Fuel that burns on thrust · hull damage from belts, storms and solar flares',
  'Trade at stations · recover 3 relics · reach the Far Beacon to complete the expedition',
];

function panel(ctx, x, y, width, height) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
}

function bar(ctx, x, y, width, label, value, max, colour) {
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 10);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(x, y + 14, width, 8);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y + 14, width * Math.max(0, Math.min(1, value / max)), 8);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(value)}`, x + width, y + 10);
  ctx.textAlign = 'left';
}

function drawTopBar(ctx, state) {
  const ship = state.ship;
  ctx.textAlign = 'left';
  panel(ctx, 0, 0, VIEW.width, 44);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('STARFALL FRONTIER', 12, 27);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(missionClock(state.elapsed), 240, 27);
  bar(ctx, 380, 8, 130, 'FUEL', ship.fuel, SHIP.fuelMax, PALETTE.fuel);
  bar(ctx, 540, 8, 130, 'HULL', ship.hull, SHIP.hullMax, PALETTE.hull);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`CARGO ${Math.floor(cargoUsed(ship))}/${SHIP.cargoMax}`, 700, 27);
  ctx.fillText(`CREDITS ${ship.credits}`, 820, 27);
  ctx.fillText(`CHARTED ${state.charted}/${CHARTABLE.length}`, 950, 27);
  ctx.fillText(`RELICS ${state.relics}/3`, 1090, 27);
  const shortName = { ferrum: 'Ferrum', helium: 'Helium-3', crystal: 'Crystal', bio: 'Bio-gel', relic: 'Relic' };
  const cargoBits = Object.entries(ship.cargo)
    .filter(([, n]) => n >= 1)
    .map(([key, n]) => `${shortName[key]} ${Math.floor(n)}`)
    .join(' · ');
  if (cargoBits) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(cargoBits, 700, 42);
  }
}

function drawLog(ctx, state) {
  ctx.textAlign = 'left';
  panel(ctx, 8, 52, 330, 150);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('DISCOVERY LOG', 18, 70);
  ctx.font = '12px system-ui, sans-serif';
  const entries = state.log.slice(-6);
  entries.forEach((entry, index) => {
    ctx.fillStyle = index === entries.length - 1 ? PALETTE.text : PALETTE.muted;
    ctx.fillText(truncateLine(ctx, `${entry.clock}  ${entry.text}`, 310), 18, 92 + index * 18);
  });
  if (state.log.length === 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('No discoveries yet. Fly to a world, or press E to scan.', 18, 92);
  }
}

/** Cut a line to `maxWidth` with an ellipsis, so log entries never overlap each other. */
function truncateLine(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 4 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut}…`;
}

function drawObjectives(ctx, state) {
  ctx.textAlign = 'left';
  panel(ctx, VIEW.width - 238, 52, 230, 150);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('EXPEDITION OBJECTIVES', VIEW.width - 228, 70);
  ctx.font = '12px system-ui, sans-serif';
  const relicsDone = RELIC_IDS.every((id) => state.bodies.find((b) => b.id === id).yieldLeft === 0);
  const beacon = state.bodies.find((b) => b.id === 'beacon');
  const rows = [
    [`Chart every world`, `${state.charted}/${CHARTABLE.length}`, state.charted >= CHARTABLE.length],
    [`Recover 3 relics`, `${state.relics}/3`, relicsDone],
    [`Reach the Far Beacon`, beacon.visited ? 'done' : '—', beacon.visited],
  ];
  rows.forEach(([label, value, done], index) => {
    const y = 92 + index * 22;
    ctx.fillStyle = done ? '#7fe08a' : PALETTE.text;
    ctx.fillText(`${done ? '✓' : '○'} ${label}`, VIEW.width - 228, y);
    ctx.textAlign = 'right';
    ctx.fillText(value, VIEW.width - 18, y);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('WASD / arrows thrust · click sets a course', VIEW.width - 228, 168);
  ctx.fillText('E scan · H hold to harvest · Q dock & trade', VIEW.width - 228, 184);
  ctx.fillText('P pause · fuel burns on thrust', VIEW.width - 228, 198);
}

function drawMinimap(ctx, state) {
  ctx.textAlign = 'left';
  const mapX = 470;
  const mapY = 100;
  const mapW = 340;
  const mapH = 200;
  const scaleX = mapW / WORLD.width;
  const scaleY = mapH / WORLD.height;
  panel(ctx, mapX, mapY, mapW, mapH);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('THE CHART — FOUR SECTORS', mapX + 10, mapY + 18);
  for (const body of state.bodies) {
    if (!body.revealed) continue;
    const bx = mapX + body.x * scaleX;
    const by = mapY + body.y * scaleY;
    ctx.fillStyle = body.colour ?? '#e8eef7';
    ctx.beginPath();
    ctx.arc(bx, by, body.kind === 'planet' ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const ship = state.ship;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mapX + ship.x * scaleX, mapY + ship.y * scaleY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.7)';
  ctx.strokeRect(mapX + 0.5, mapY + 0.5, mapW - 1, mapH - 1);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('You are the white dot, at Port Halcyon.', mapX + 10, mapY + mapH - 8);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(5, 7, 15, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 40px system-ui, sans-serif';
  ctx.fillText('STARFALL FRONTIER', VIEW.width / 2, 62);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('A solo expedition across four sectors of uncharted space.', VIEW.width / 2, 86);
  drawMinimap(ctx, state);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('WHAT IS IN THIS EXPEDITION', 470, 322);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '13px system-ui, sans-serif';
  CONTENTS.forEach((line, index) => {
    ctx.fillText(`•  ${line}`, 470, 344 + index * 17);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to launch', VIEW.width / 2, 442);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('WASD / arrows thrust · click to set a course · E scan · H hold to harvest · Q dock & trade · P pause', VIEW.width / 2, 464);
  ctx.textAlign = 'left';
}

function drawOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(5, 7, 15, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '700 36px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, 150);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '15px system-ui, sans-serif';
  lines.forEach((line, index) => {
    ctx.fillText(line, VIEW.width / 2, 196 + index * 26);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('Press ENTER to fly again', VIEW.width / 2, 196 + lines.length * 26 + 30);
  ctx.textAlign = 'left';
}

function expeditionStats(state) {
  return [
    `Worlds charted: ${state.charted} of ${CHARTABLE.length} · Relics recovered: ${state.relics} of 3`,
    `Ore mined: ${Math.floor(state.mined)} units · Credits earned: ${state.creditsEarned} · Scans: ${state.scans}`,
    `Mission time: ${missionClock(state.elapsed)} · Hull damage taken: ${Math.round(state.damageTaken)}`,
  ];
}

/** Paint the HUD and any screen overlay for `screen`. */
export function drawHud(ctx, state, screen, best) {
  if (screen === SCREEN_TITLE) {
    // The title keeps the live HUD around it — top bar, discovery log and objectives —
    // so the first frame already shows the game behind the title.
    drawTopBar(ctx, state);
    drawLog(ctx, state);
    drawObjectives(ctx, state);
    drawTitle(ctx, state);
    return;
  }
  drawTopBar(ctx, state);
  drawLog(ctx, state);
  drawObjectives(ctx, state);
  if (screen === SCREEN_PAUSED) {
    drawOverlay(ctx, 'PAUSED', ['The expedition waits. Fuel does not burn while paused.'], PALETTE.accent);
  } else if (screen === SCREEN_WIN) {
    drawOverlay(ctx, 'EXPEDITION COMPLETE', [
      'Every world charted. Every relic recovered. The Far Beacon reached.',
      ...expeditionStats(state),
    ], '#7fe08a');
  } else if (screen === SCREEN_OVER) {
    drawOverlay(ctx, 'EXPEDITION LOST', [
      state.loseReason || 'The expedition ends here.',
      ...expeditionStats(state),
    ], PALETTE.danger);
  }
}
