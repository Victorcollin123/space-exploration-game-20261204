// The HUD and the screens: the top bar (mission clock, sector, speed, fuel, hull, cargo,
// credits, charted, relics, artifacts), the discovery log panel, the objectives panel, a
// live minimap during play, and the title, pause, victory and game-over overlays. Everything
// here is drawn in code, over the canvas.

import { ARTIFACT_IDS, CHARTABLE, RELIC_IDS, cargoUsed, cargoValue, missionClock, sectorAt } from './worldgen.js';
import { PALETTE, RESOURCES, SHIP, VIEW, WORLD } from './config.js';
import { cargoSummary } from './economy.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const CONTENTS = [
  '6 sectors · 28 worlds to chart — planets, moons, stations, belts, storms, derelicts, ruins',
  '7 resources to mine — Ferrum, Helium-3, Star Crystal, Bio-gel, Void Salt, Xenonite, Relics',
  'Hidden anomalies, caches and ruins only a scanner (E) can find · 4 relics + 3 artifacts to recover',
  'Fuel that burns on thrust · Helium-3 refines to fuel · Bio-gel patches hull · trade at 3 stations',
  'Gravity wells, asteroid belts, ion storms and solar flares · a discovery log that records every find',
  'Reach the Far Beacon with the expedition complete to win',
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
  panel(ctx, 0, 0, VIEW.width, 46);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('STARFALL FRONTIER II', 12, 19);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(sectorAt(ship.x, ship.y), 12, 36);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(missionClock(state.elapsed), 210, 27);
  const speed = Math.round(Math.hypot(ship.vx, ship.vy));
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(`SPEED ${speed}`, 210, 41);
  bar(ctx, 330, 8, 120, 'FUEL', ship.fuel, SHIP.fuelMax, PALETTE.fuel);
  bar(ctx, 470, 8, 120, 'HULL', ship.hull, SHIP.hullMax, PALETTE.hull);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`CARGO ${Math.floor(cargoUsed(ship))}/${SHIP.cargoMax}`, 620, 27);
  ctx.fillText(`CREDITS ${ship.credits}`, 760, 27);
  ctx.fillText(`CHARTED ${state.charted}/${CHARTABLE.length}`, 880, 27);
  ctx.fillText(`RELICS ${state.relics}/${RELIC_IDS.length}`, 1000, 27);
  ctx.fillText(`ARTIFACTS ${state.artifacts}/${ARTIFACT_IDS.length}`, 1110, 27);
  const bits = cargoSummary(ship);
  if (bits) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(truncateLine(ctx, `${bits}  ·  value ${cargoValue(ship)} cr`, 240), 620, 42);
  }
  ctx.fillStyle = state.scanCooldown > 0 ? PALETTE.muted : PALETTE.scan;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(state.scanCooldown > 0 ? `SCAN ${Math.ceil(state.scanCooldown)}s` : 'SCAN READY', 880, 42);
}

function drawLog(ctx, state) {
  ctx.textAlign = 'left';
  panel(ctx, 8, 54, 348, 186);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('DISCOVERY LOG', 18, 72);
  ctx.font = '12px system-ui, sans-serif';
  const entries = state.log.slice(-8);
  entries.forEach((entry, index) => {
    ctx.fillStyle = index === entries.length - 1 ? PALETTE.text : PALETTE.muted;
    ctx.fillText(truncateLine(ctx, `${entry.clock}  ${entry.text}`, 328), 18, 94 + index * 18);
  });
  if (state.log.length === 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('No discoveries yet. Fly to a world, or press E to scan.', 18, 94);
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
  panel(ctx, VIEW.width - 248, 54, 240, 186);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('EXPEDITION OBJECTIVES', VIEW.width - 238, 72);
  ctx.font = '12px system-ui, sans-serif';
  const relicsDone = RELIC_IDS.every((id) => state.bodies.find((b) => b.id === id).yieldLeft === 0);
  const artifactsDone = ARTIFACT_IDS.every((id) => state.bodies.find((b) => b.id === id).yieldLeft === 0);
  const beacon = state.bodies.find((b) => b.id === 'beacon');
  const rows = [
    ['Chart every world', `${state.charted}/${CHARTABLE.length}`, state.charted >= CHARTABLE.length],
    [`Recover ${RELIC_IDS.length} relics`, `${state.relics}/${RELIC_IDS.length}`, relicsDone],
    [`Recover ${ARTIFACT_IDS.length} artifacts`, `${state.artifacts}/${ARTIFACT_IDS.length}`, artifactsDone],
    ['Reach the Far Beacon', beacon.visited ? 'done' : '—', beacon.visited],
  ];
  rows.forEach(([label, value, done], index) => {
    const y = 94 + index * 22;
    ctx.fillStyle = done ? '#7fe08a' : PALETTE.text;
    ctx.fillText(`${done ? '✓' : '○'} ${label}`, VIEW.width - 238, y);
    ctx.textAlign = 'right';
    ctx.fillText(value, VIEW.width - 18, y);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('WASD / arrows thrust · click sets a course', VIEW.width - 238, 196);
  ctx.fillText('E scan · H hold to harvest · Q dock & trade', VIEW.width - 238, 212);
  ctx.fillText('F refine fuel · G patch hull · P pause', VIEW.width - 238, 228);
}

function drawMinimap(ctx, state, x, y, w, h, title) {
  ctx.textAlign = 'left';
  panel(ctx, x, y, w, h);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(title, x + 10, y + 18);
  const scaleX = w / WORLD.width;
  const scaleY = h / WORLD.height;
  for (const body of state.bodies) {
    if (!body.revealed) continue;
    const bx = x + body.x * scaleX;
    const by = y + body.y * scaleY;
    ctx.fillStyle = body.colour ?? '#e8eef7';
    ctx.beginPath();
    ctx.arc(bx, by, body.kind === 'planet' ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const ship = state.ship;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + ship.x * scaleX, y + ship.y * scaleY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.7)';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('You are the white dot.', x + 10, y + h - 8);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4, 6, 14, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 42px system-ui, sans-serif';
  ctx.fillText('STARFALL FRONTIER II', VIEW.width / 2, 66);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('A solo expedition across six sectors of uncharted space.', VIEW.width / 2, 92);
  drawMinimap(ctx, state, 470, 112, 340, 210, 'THE CHART — SIX SECTORS');
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('WHAT IS IN THIS EXPEDITION', 470, 348);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '13px system-ui, sans-serif';
  CONTENTS.forEach((line, index) => {
    ctx.fillText(`•  ${line}`, 470, 370 + index * 17);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to launch', VIEW.width / 2, 690);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('WASD / arrows thrust · click to set a course · E scan · H hold to harvest · Q dock & trade · F refine · G patch · P pause', VIEW.width / 2, 710);
  ctx.textAlign = 'left';
}

function drawOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(4, 6, 14, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '700 36px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, 190);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '15px system-ui, sans-serif';
  lines.forEach((line, index) => {
    ctx.fillText(line, VIEW.width / 2, 236 + index * 26);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('Press ENTER to fly again', VIEW.width / 2, 236 + lines.length * 26 + 30);
  ctx.textAlign = 'left';
}

function expeditionStats(state) {
  return [
    `Worlds charted: ${state.charted} of ${CHARTABLE.length} · Relics: ${state.relics} of ${RELIC_IDS.length} · Artifacts: ${state.artifacts} of ${ARTIFACT_IDS.length}`,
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
  drawMinimap(ctx, state, VIEW.width - 248, VIEW.height - 168, 240, 160, 'CHART');
  if (screen === SCREEN_PAUSED) {
    drawOverlay(ctx, 'PAUSED', ['The expedition waits. Fuel does not burn while paused.'], PALETTE.accent);
  } else if (screen === SCREEN_WIN) {
    drawOverlay(ctx, 'EXPEDITION COMPLETE', [
      'Every world charted. Every relic and artifact recovered. The Far Beacon reached.',
      ...expeditionStats(state),
    ], '#7fe08a');
  } else if (screen === SCREEN_OVER) {
    drawOverlay(ctx, 'EXPEDITION LOST', [
      state.loseReason || 'The expedition ends here.',
      ...expeditionStats(state),
    ], PALETTE.danger);
  }
}
