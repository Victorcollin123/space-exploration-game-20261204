// hud.js — every overlay drawn on top of the play scene: the top bar with
// ship systems, the discovery log, the objectives panel, the cargo
// manifest, the live minimap, the control hints, and the docked trade
// panel. All canvas, so the screenshots carry the whole interface.

import { VIEW, MAP, SHIP, RULES, RESOURCES, PALETTE } from './config.js';
import { sectorAt } from './worldgen.js';
import { cargoValue } from './economy.js';

const FONT = '"Courier New", Courier, monospace';

/** Draw all HUD overlays for the playing / paused states. */
export function drawHud(ctx, state) {
  drawTopBar(ctx, state);
  drawDiscoveryLog(ctx, state);
  drawObjectives(ctx, state);
  drawMinimap(ctx, state);
  drawHints(ctx, state);
  if (state.ship.docked) drawTradePanel(ctx, state);
  if (state.flare && state.flare.warning) drawFlareWarning(ctx, state);
  if (state.scanMessage) drawScanMessage(ctx, state);
}

/** Two-row top bar: identity, sector, clock, speed, scan — then the systems. */
function drawTopBar(ctx, state) {
  const ship = state.ship;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, VIEW.WIDTH, 56);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 56, VIEW.WIDTH, 1);

  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('STARFALL FRONTIER II', 12, 20);
  const sector = sectorAt(ship.x, ship.y);
  ctx.fillStyle = sector.tint;
  ctx.fillText(`◆ ${sector.name.toUpperCase()}`, 232, 20);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`SOL ${state.sol}  ${state.solClock}`, 420, 20);
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(`SPD ${Math.round(ship.speed)}`, 560, 20);
  ctx.fillStyle = state.scan.cooldown > 0 ? PALETTE.dim : PALETTE.cyan;
  const scanText = state.scan.cooldown > 0
    ? `SCAN … ${state.scan.cooldown.toFixed(0)}s`
    : 'SCAN READY [E]';
  ctx.fillText(scanText, 660, 20);
  if (ship.docked) {
    ctx.fillStyle = PALETTE.green;
    ctx.fillText('◈ DOCKED — TRADE OPEN', 800, 20);
  } else if (ship.fuel <= 0) {
    ctx.fillStyle = PALETTE.red;
    ctx.fillText('⚠ FUEL EMPTY — DRIFTING', 800, 20);
  }

  // Row two: the ship's systems.
  const y = 44;
  drawBar(ctx, 12, y - 10, 150, 'FUEL', ship.fuel, SHIP.FUEL_MAX, '#ff9a3c');
  drawBar(ctx, 218, y - 10, 150, 'HULL', ship.hull, SHIP.HULL_MAX, '#7dff9a');
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  const cargoText = `CARGO ${ship.cargoUsed}/${SHIP.CARGO_MAX}  (${cargoValue(ship)} cr)`;
  ctx.fillText(cargoText, 420, y);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`CREDITS ${ship.credits}`, 640, y);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`CHARTED ${state.chartedCount}/${RULES.CHART_TARGET}`, 790, y);
  ctx.fillText(`RELICS ${state.relics.length}/${RULES.RELIC_TARGET}`, 940, y);
  ctx.fillText(`ARTIFACTS ${state.artifacts.length}/${RULES.ARTIFACT_TARGET}`, 1060, y);
}

/** A labelled horizontal bar with a number. */
function drawBar(ctx, x, y, w, label, value, max, color) {
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(label, x, y + 10);
  const bx = x + 44;
  const bw = w - 44;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(bx, y + 1, bw, 9);
  const frac = Math.max(0, Math.min(1, value / max));
  ctx.fillStyle = frac < 0.25 ? PALETTE.red : color;
  ctx.fillRect(bx, y + 1, bw * frac, 9);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `12px ${FONT}`;
  ctx.fillText(`${Math.ceil(value)}`, bx + bw + 5, y + 10);
}

/** Left panel: timestamped discovery log, newest at the bottom. */
function drawDiscoveryLog(ctx, state) {
  const x = 8;
  const y = 64;
  const w = 268;
  const h = 300;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('DISCOVERY LOG', x + 10, y + 18);
  ctx.font = `11.5px ${FONT}`;
  const entries = state.log.slice(-13);
  let ly = y + 38;
  for (const entry of entries) {
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(entry.stamp, x + 10, ly);
    ctx.fillStyle = PALETTE.text;
    const wrapped = wrapText(ctx, entry.text, w - 96);
    ctx.fillText(wrapped[0], x + 86, ly);
    ly += 15;
    for (let i = 1; i < wrapped.length; i++) {
      ctx.fillText(wrapped[i], x + 86, ly);
      ly += 15;
    }
    if (ly > y + h - 8) break;
  }
}

/** Right panel: expedition objectives with checkmarks, then the cargo manifest. */
function drawObjectives(ctx, state) {
  const x = VIEW.WIDTH - 276;
  const y = 64;
  const w = 268;
  const h = 236;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('EXPEDITION OBJECTIVES', x + 10, y + 18);
  const goals = [
    [`Chart every world`, state.chartedCount, RULES.CHART_TARGET],
    [`Recover relics`, state.relics.length, RULES.RELIC_TARGET],
    [`Recover artifacts`, state.artifacts.length, RULES.ARTIFACT_TARGET],
    [`Reach the Far Beacon`, state.beaconReached ? 1 : 0, 1],
  ];
  ctx.font = `13px ${FONT}`;
  let gy = y + 42;
  for (const [label, have, need] of goals) {
    const done = have >= need;
    ctx.fillStyle = done ? PALETTE.green : PALETTE.text;
    ctx.fillText(done ? '☑' : '☐', x + 10, gy);
    ctx.fillStyle = done ? PALETTE.dim : PALETTE.text;
    ctx.fillText(`${label}  ${have}/${need}`, x + 30, gy);
    gy += 24;
  }
  // Cargo manifest.
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('CARGO MANIFEST', x + 10, gy + 10);
  ctx.font = `12px ${FONT}`;
  let my = gy + 32;
  const entries = Object.entries(state.ship.cargo);
  if (entries.length === 0) {
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('Hold empty — mine a world with H.', x + 10, my);
  }
  for (const [name, qty] of entries) {
    ctx.fillStyle = RESOURCES[name]?.color || PALETTE.text;
    ctx.fillText(`● ${name}`, x + 10, my);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${qty} × ${RESOURCES[name]?.price || 0} cr`, x + 170, my);
    my += 18;
  }
}

/** Bottom-right live minimap: dots for worlds, white dot for the ship. */
function drawMinimap(ctx, state) {
  const w = 196;
  const h = 132;
  const x = VIEW.WIDTH - w - 8;
  const y = VIEW.HEIGHT - h - 8;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillText('CHART MAP', x + 8, y + 14);
  const sx = (wx) => x + 8 + (wx / MAP.WIDTH) * (w - 16);
  const sy = (wy) => y + 20 + (wy / MAP.HEIGHT) * (h - 28);
  ctx.strokeStyle = 'rgba(143, 163, 196, 0.25)';
  for (let c = 1; c < 3; c++) {
    ctx.beginPath();
    ctx.moveTo(x + 8 + (c * (w - 16)) / 3, y + 20);
    ctx.lineTo(x + 8 + (c * (w - 16)) / 3, y + h - 8);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 20 + (h - 28) / 2);
  ctx.lineTo(x + w - 8, y + 20 + (h - 28) / 2);
  ctx.stroke();
  for (const world of state.worlds) {
    if (world.hidden && !world.detected) continue;
    ctx.fillStyle = world.kind === 'station' ? PALETTE.gold
      : world.kind === 'beacon' ? '#fff2c0'
      : world.kind === 'storm' ? '#b678ff'
      : world.charted ? PALETTE.green : world.color;
    const r = world.kind === 'beacon' ? 3.5 : world.kind === 'station' ? 3 : 2;
    ctx.beginPath();
    ctx.arc(sx(world.x), sy(world.y), r, 0, Math.PI * 2);
    ctx.fill();
  }
  // The ship, white, on top.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(state.ship.x), sy(state.ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(state.ship.x), sy(state.ship.y), 6, 0, Math.PI * 2);
  ctx.stroke();
}

/** Bottom control hints, centred. */
function drawHints(ctx, state) {
  const near = state.nearHint;
  ctx.font = `12.5px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4, 6, 13, 0.6)';
  const line = near
    ? near
    : 'WASD / arrows thrust  ·  Click sets a course  ·  E scan  ·  H harvest  ·  Q dock  ·  F refine  ·  G patch  ·  P pause';
  const w = ctx.measureText(line).width + 24;
  ctx.fillRect((VIEW.WIDTH - w) / 2, VIEW.HEIGHT - 26, w, 20);
  ctx.fillStyle = near ? PALETTE.gold : PALETTE.dim;
  ctx.fillText(line, VIEW.WIDTH / 2, VIEW.HEIGHT - 12);
  ctx.textAlign = 'left';
}

/** Centre panel shown while docked at a station. */
function drawTradePanel(ctx, state) {
  const station = state.worlds.find((w) => w.id === state.ship.docked);
  const w = 460;
  const h = 210;
  const x = (VIEW.WIDTH - w) / 2;
  const y = 220;
  ctx.fillStyle = 'rgba(8, 14, 28, 0.94)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.lineWidth = 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(`◈ ${station ? station.name.toUpperCase() : 'STATION'} — DOCKED`, VIEW.WIDTH / 2, y + 30);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `14px ${FONT}`;
  const rows = [
    `S — Sell all cargo (${state.ship.cargoUsed} units, ${cargoValue(state.ship)} credits)`,
    `F — Buy fuel to full (${Math.ceil(SHIP.FUEL_MAX - state.ship.fuel)} units, 1 credit each)`,
    `R — Repair hull to full (${Math.ceil(SHIP.HULL_MAX - state.ship.hull)} points, 1 credit each)`,
  ];
  let ry = y + 62;
  for (const row of rows) {
    ctx.fillText(row, VIEW.WIDTH / 2, ry);
    ry += 26;
  }
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `13px ${FONT}`;
  ctx.fillText(`Credits: ${state.ship.credits}    —    Q — Undock and fly on`, VIEW.WIDTH / 2, y + 178);
  ctx.textAlign = 'left';
}

/** Flare warning banner while a flare is counting down. */
function drawFlareWarning(ctx, state) {
  const flare = state.flare;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(60, 10, 5, 0.85)';
  const w = 560;
  ctx.fillRect((VIEW.WIDTH - w) / 2, 64, w, 30);
  ctx.strokeStyle = PALETTE.red;
  ctx.strokeRect((VIEW.WIDTH - w) / 2 + 0.5, 64.5, w, 30);
  ctx.fillStyle = '#ffb3ba';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(`⚠ SOLAR FLARE INBOUND — ${flare.sector} — ${Math.ceil(flare.warnT)}s — dock or leave the sector`, VIEW.WIDTH / 2, 84);
  ctx.textAlign = 'left';
}

/** The scan result line under the top bar. */
function drawScanMessage(ctx, state) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8, 20, 34, 0.85)';
  const w = Math.min(720, ctx.measureText(state.scanMessage).width + 30);
  ctx.fillRect((VIEW.WIDTH - w) / 2, 100, w, 26);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = `13px ${FONT}`;
  ctx.fillText(state.scanMessage, VIEW.WIDTH / 2, 118);
  ctx.textAlign = 'left';
}

/** Wrap a log line to a pixel width; returns an array of lines. */
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}
