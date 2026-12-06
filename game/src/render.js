// render.js — all canvas drawing: the starfield and nebulae, every world
// by kind, the dart ship with its thrust flame, particles, the scan pulse
// and salvage ring, and the title / complete / failed screens.

import { VIEW, MAP, SECTORS, SECTOR_SIZE, PALETTE } from './config.js';
import { sectorAt } from './worldgen.js';

const FONT = '"Courier New", Courier, monospace';

/** Draw the whole play scene: space, worlds, ship, effects. HUD is hud.js. */
export function drawScene(ctx, state) {
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, VIEW.WIDTH, VIEW.HEIGHT);
  drawNebulae(ctx, state);
  drawStars(ctx, state);
  drawSectorLabels(ctx, state);
  drawGiantPullRing(ctx, state);
  for (const world of state.worlds) drawWorld(ctx, state, world);
  drawAutopilot(ctx, state);
  drawShip(ctx, state);
  drawParticles(ctx, state);
  drawScanPulse(ctx, state);
  drawFlareTint(ctx, state);
}

/** Soft nebula blobs, drawn in world space. */
function drawNebulae(ctx, state) {
  const cam = state.camera;
  for (const blob of state.nebulae) {
    const sx = blob.x - cam.x;
    const sy = blob.y - cam.y;
    if (sx < -blob.r || sx > VIEW.WIDTH + blob.r || sy < -blob.r || sy > VIEW.HEIGHT + blob.r) continue;
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, blob.r);
    grad.addColorStop(0, blob.color + '55');
    grad.addColorStop(1, blob.color + '00');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, blob.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Three parallax star layers, wrapping across the map. */
function drawStars(ctx, state) {
  const cam = state.camera;
  const t = state.visualTime;
  for (const star of state.stars) {
    const factor = [0.25, 0.5, 0.85][star.layer];
    let sx = (star.x - cam.x * factor) % MAP.WIDTH;
    let sy = (star.y - cam.y * factor) % MAP.HEIGHT;
    if (sx < 0) sx += MAP.WIDTH;
    if (sy < 0) sy += MAP.HEIGHT;
    if (sx > VIEW.WIDTH || sy > VIEW.HEIGHT) continue;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.4 + star.twinkle);
    ctx.globalAlpha = tw * (0.5 + star.layer * 0.25);
    ctx.fillStyle = star.warm ? '#ffd9a0' : '#dfe8ff';
    ctx.fillRect(sx, sy, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

/** Faint sector names at each sector's centre, when on screen. */
function drawSectorLabels(ctx, state) {
  const cam = state.camera;
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = 'center';
  for (const s of SECTORS) {
    const cx = s.col * SECTOR_SIZE + SECTOR_SIZE / 2 - cam.x;
    const cy = s.row * SECTOR_SIZE + SECTOR_SIZE / 2 - cam.y;
    if (cx < -260 || cx > VIEW.WIDTH + 260 || cy < -60 || cy > VIEW.HEIGHT + 60) continue;
    ctx.fillStyle = s.tint + '2e';
    ctx.fillText(s.name.toUpperCase(), cx, cy);
  }
  ctx.textAlign = 'left';
}

/** Dashed ring showing the Ember Giant's gravity well. */
function drawGiantPullRing(ctx, state) {
  const giant = state.worlds.find((w) => w.name === 'Ember Giant');
  if (!giant) return;
  const cam = state.camera;
  const sx = giant.x - cam.x;
  const sy = giant.y - cam.y;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 122, 60, 0.25)';
  ctx.setLineDash([10, 12]);
  ctx.lineDashOffset = -state.visualTime * 14;
  ctx.beginPath();
  ctx.arc(sx, sy, 540, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Dispatch to the per-kind world painter. */
function drawWorld(ctx, state, world) {
  if (world.hidden && !world.detected) return;
  const cam = state.camera;
  const sx = world.x - cam.x;
  const sy = world.y - cam.y;
  if (sx < -160 || sx > VIEW.WIDTH + 160 || sy < -160 || sy > VIEW.HEIGHT + 160) return;
  ctx.save();
  ctx.translate(sx, sy);
  if (world.kind === 'planet') drawPlanet(ctx, state, world);
  else if (world.kind === 'moon') drawMoon(ctx, world);
  else if (world.kind === 'station') drawStation(ctx, state, world);
  else if (world.kind === 'belt') drawBelt(ctx, state, world);
  else if (world.kind === 'storm') drawStorm(ctx, state, world);
  else if (world.kind === 'derelict') drawDerelict(ctx, world);
  else if (world.kind === 'ruin') drawRuin(ctx, world);
  else if (world.kind === 'anomaly') drawAnomaly(ctx, state, world);
  else if (world.kind === 'cache') drawCache(ctx, state, world);
  else if (world.kind === 'beacon') drawBeacon(ctx, state, world);
  ctx.restore();
  drawWorldLabel(ctx, state, world, sx, sy);
  if (world.salvage && !world.salvage.done && world.salvage.progress > 0) {
    drawSalvageRing(ctx, world, sx, sy);
  }
}

function drawPlanet(ctx, state, world) {
  const r = world.radius;
  const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  grad.addColorStop(0, lighten(world.color, 70));
  grad.addColorStop(0.55, world.color);
  grad.addColorStop(1, darken(world.color, 55));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  if (world.name === 'Ember Giant') {
    // Gas giant bands and a pull ring.
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 220, 160, 0.35)';
    for (let i = -2; i <= 2; i++) ctx.fillRect(-r, i * r * 0.36, r * 2, r * 0.13);
    ctx.fillStyle = 'rgba(255, 90, 40, 0.5)';
    ctx.beginPath();
    ctx.ellipse(r * 0.3, r * 0.25, r * 0.22, r * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255, 200, 120, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.5, r * 0.38, -0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.2, -r * 0.5, r * 0.7, r * 0.28, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.beginPath();
    ctx.ellipse(r * 0.3, r * 0.45, r * 0.8, r * 0.3, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (world.depleted) {
    ctx.strokeStyle = 'rgba(223, 232, 255, 0.5)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawMoon(ctx, world) {
  const r = world.radius;
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  grad.addColorStop(0, lighten(world.color, 60));
  grad.addColorStop(1, darken(world.color, 40));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  const craters = [[-0.3, 0.1, 0.22], [0.25, -0.3, 0.16], [0.1, 0.35, 0.2], [-0.45, -0.35, 0.12]];
  for (const [cx, cy, cr] of craters) {
    ctx.beginPath();
    ctx.arc(cx * r, cy * r, cr * r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStation(ctx, state, world) {
  const r = world.radius;
  const blink = 0.5 + 0.5 * Math.sin(state.visualTime * 3 + world.id);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 215, 106, 0.12)';
  ctx.fill();
  ctx.strokeStyle = '#8fa3c4';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = `rgba(125, 255, 154, ${0.4 + blink * 0.6})`;
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(0, -r - 12);
  ctx.moveTo(0, r);
  ctx.lineTo(0, r + 12);
  ctx.stroke();
}

function drawBelt(ctx, state, world) {
  ctx.strokeStyle = 'rgba(201, 143, 90, 0.25)';
  ctx.setLineDash([2, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, world.radius * 1.15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const rock of world.rocks) {
    const rx = rock.x - world.x;
    const ry = rock.y - world.y;
    ctx.fillStyle = `rgb(${rock.shade}, ${rock.shade - 12}, ${rock.shade - 28})`;
    ctx.beginPath();
    ctx.arc(rx, ry, rock.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStorm(ctx, state, world) {
  const r = world.radius;
  const pulse = 0.5 + 0.5 * Math.sin(state.visualTime * 2.2 + world.spin);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  grad.addColorStop(0, `rgba(182, 120, 255, ${0.28 + pulse * 0.14})`);
  grad.addColorStop(1, 'rgba(182, 120, 255, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 200, 255, 0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a0 = state.visualTime * (0.7 + i * 0.22) + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.4 + i * 0.22), a0, a0 + Math.PI * 0.9);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('⚡', 0, 5);
  ctx.textAlign = 'left';
}

function drawDerelict(ctx, world) {
  ctx.save();
  ctx.rotate(world.spin);
  ctx.fillStyle = '#5a6678';
  ctx.strokeStyle = '#9aa7bd';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-26, -9);
  ctx.lineTo(6, -9);
  ctx.lineTo(26, 0);
  ctx.lineTo(6, 9);
  ctx.lineTo(-26, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#3a4454';
  ctx.beginPath();
  ctx.moveTo(-8, -9);
  ctx.lineTo(-8, 9);
  ctx.moveTo(8, -7);
  ctx.lineTo(8, 7);
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(-20, -3, 4, 6);
  ctx.restore();
}

function drawRuin(ctx, world) {
  ctx.fillStyle = '#d8c9a3';
  const bars = [[-16, 26], [-5, 34], [7, 20], [16, 30]];
  for (const [bx, bh] of bars) {
    ctx.fillRect(bx - 3, -bh / 2, 6, bh);
  }
  ctx.strokeStyle = '#8a7a5a';
  ctx.lineWidth = 1;
  ctx.strokeRect(-22, -18, 44, 36);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(0, -22, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawAnomaly(ctx, state, world) {
  const pulse = 0.5 + 0.5 * Math.sin(state.visualTime * 2.6);
  ctx.save();
  ctx.rotate(state.visualTime * 0.5 + world.spin);
  ctx.strokeStyle = `rgba(232, 182, 255, ${0.55 + pulse * 0.4})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(15, 0);
  ctx.lineTo(0, 22);
  ctx.lineTo(-15, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(8, 0);
  ctx.lineTo(0, 12);
  ctx.lineTo(-8, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = `rgba(255, 255, 255, ${0.4 + pulse * 0.5})`;
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawCache(ctx, state, world) {
  const pulse = 0.5 + 0.5 * Math.sin(state.visualTime * 3.1);
  ctx.strokeStyle = `rgba(138, 255, 193, ${0.6 + pulse * 0.35})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(-10, -8, 20, 16);
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(10, 0);
  ctx.stroke();
  ctx.fillStyle = '#8affc1';
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawBeacon(ctx, state, world) {
  const pulse = 0.5 + 0.5 * Math.sin(state.visualTime * 2);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 90);
  grad.addColorStop(0, `rgba(255, 215, 106, ${0.35 + pulse * 0.2})`);
  grad.addColorStop(1, 'rgba(255, 215, 106, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.rotate(state.visualTime * 0.9);
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(120, 0);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(7, 0);
  ctx.lineTo(0, 26);
  ctx.lineTo(-7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fff2c0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
}

/** Name label under a world, with charted tick and mined-out note. */
function drawWorldLabel(ctx, state, world, sx, sy) {
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  const label = world.charted ? `✓ ${world.name}` : world.name;
  const w = ctx.measureText(label).width + 10;
  ctx.fillStyle = 'rgba(4, 6, 13, 0.62)';
  ctx.fillRect(sx - w / 2, sy + world.radius + 4, w, 16);
  ctx.fillStyle = world.charted ? PALETTE.gold : PALETTE.text;
  ctx.fillText(label, sx, sy + world.radius + 16);
  if (world.depleted) {
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `10px ${FONT}`;
    ctx.fillText('MINED OUT', sx, sy + world.radius + 30);
  } else if (world.resource) {
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `10px ${FONT}`;
    ctx.fillText(world.resource, sx, sy + world.radius + 30);
  }
  ctx.textAlign = 'left';
}

/** Progress ring around a world while a salvage hold runs. */
function drawSalvageRing(ctx, world, sx, sy) {
  const frac = world.salvage.progress;
  ctx.strokeStyle = 'rgba(223, 232, 255, 0.3)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sx, sy, world.radius + 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(sx, sy, world.radius + 16, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('SALVAGING…', sx, sy - world.radius - 22);
  ctx.textAlign = 'left';
}

/** Dashed autopilot course line and target crosshair. */
function drawAutopilot(ctx, state) {
  const target = state.ship.target;
  if (!target || state.ship.docked) return;
  const cam = state.camera;
  const sx = state.ship.x - cam.x;
  const sy = state.ship.y - cam.y;
  const tx = target.x - cam.x;
  const ty = target.y - cam.y;
  ctx.save();
  ctx.strokeStyle = 'rgba(143, 227, 255, 0.55)';
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.arc(tx, ty, 10, 0, Math.PI * 2);
  ctx.moveTo(tx - 15, ty);
  ctx.lineTo(tx + 15, ty);
  ctx.moveTo(tx, ty - 15);
  ctx.lineTo(tx, ty + 15);
  ctx.stroke();
  ctx.restore();
}

/** The dart ship, with a flickering thrust flame and impact shield. */
function drawShip(ctx, state) {
  const ship = state.ship;
  const cam = state.camera;
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 13 + Math.sin(state.visualTime * 31) * 5 + Math.random() * 3;
    const grad = ctx.createLinearGradient(-10, 0, -10 - flick, 0);
    grad.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    grad.addColorStop(0.5, 'rgba(255, 140, 50, 0.8)');
    grad.addColorStop(1, 'rgba(255, 60, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-9, -5);
    ctx.lineTo(-10 - flick, 0);
    ctx.lineTo(-9, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#eef3ff';
  ctx.strokeStyle = '#8fe3ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.arc(4, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (state.impactCooldown > 0) {
    ctx.strokeStyle = 'rgba(255, 107, 122, 0.6)';
    ctx.beginPath();
    ctx.arc(sx, sy, 24, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (state.giantPull > 0.25) {
    ctx.fillStyle = 'rgba(255, 154, 60, 0.9)';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('GRAVITY WELL — PULLING', sx, sy - 28);
    ctx.textAlign = 'left';
  }
}

/** Short-lived spark particles (harvest, impacts, salvage). */
function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - state.camera.x - 1.5, p.y - state.camera.y - 1.5, 3, 3);
  }
  ctx.globalAlpha = 1;
}

/** Expanding ring from the last scan. */
function drawScanPulse(ctx, state) {
  const pulse = state.scanPulse;
  if (!pulse) return;
  const cam = state.camera;
  const r = 40 + pulse.t * 520;
  ctx.strokeStyle = `rgba(143, 227, 255, ${Math.max(0, 0.7 - pulse.t)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(state.ship.x - cam.x, state.ship.y - cam.y, r, 0, Math.PI * 2);
  ctx.stroke();
}

/** Red wash while a flare burns in the ship's sector. */
function drawFlareTint(ctx, state) {
  const flare = state.flare;
  if (!flare || !flare.burning) return;
  if (sectorAt(state.ship.x, state.ship.y).name !== flare.sector) return;
  if (state.ship.docked) return;
  const grad = ctx.createRadialGradient(
    VIEW.WIDTH / 2, VIEW.HEIGHT / 2, 120,
    VIEW.WIDTH / 2, VIEW.HEIGHT / 2, 700,
  );
  grad.addColorStop(0, 'rgba(255, 80, 40, 0)');
  grad.addColorStop(1, 'rgba(255, 80, 40, 0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.WIDTH, VIEW.HEIGHT);
}

/** The title screen: chart, contents list, launch prompt. */
export function drawTitle(ctx, state) {
  drawScene(ctx, state);
  ctx.fillStyle = 'rgba(4, 6, 13, 0.55)';
  ctx.fillRect(0, 0, VIEW.WIDTH, VIEW.HEIGHT);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 54px ${FONT}`;
  ctx.fillText('STARFALL FRONTIER II', VIEW.WIDTH / 2, 108);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `17px ${FONT}`;
  ctx.fillText('One ship. Six sectors. Twenty-eight worlds. Chart them all — and reach the Far Beacon.', VIEW.WIDTH / 2, 142);

  // Left panel: the chart.
  panel(ctx, 150, 178, 470, 330);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 16px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('THE CHART — SIX SECTORS', 172, 208);
  ctx.font = `13px ${FONT}`;
  let y = 238;
  for (const s of SECTORS) {
    const count = state.worlds.filter((w) => w.sector === s.name).length;
    ctx.fillStyle = s.tint;
    ctx.fillRect(172, y - 10, 12, 12);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${s.name}  —  ${count} worlds`, 192, y);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(s.blurb, 192, y + 16);
    ctx.font = `13px ${FONT}`;
    y += 48;
  }

  // Right panel: contents list.
  panel(ctx, 660, 178, 470, 330);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText('WHAT IS IN THIS EXPEDITION', 682, 208);
  const contents = [
    '6 sectors, 28 worlds to chart — plus the Far Beacon',
    '7 resources: Ferrum, Helium-3, Star Crystal, Bio-gel,',
    '   Void Salt, Xenonite, Relic Fragments',
    'Hidden anomalies and caches — only the scanner finds them',
    'Station economy: sell ore, buy fuel, repair hull',
    'Gravity wells, ion storms, asteroid belts, solar flares',
    'Salvage 4 relics and 3 artifacts from wrecks and ruins',
    'Discovery log, objectives, live minimap, SOL mission clock',
  ];
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  y = 238;
  for (const line of contents) {
    ctx.fillText(line, 682, y);
    y += 26;
  }

  // Launch prompt, pulsing.
  const pulse = 0.6 + 0.4 * Math.sin(state.visualTime * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW.WIDTH / 2, 590);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `14px ${FONT}`;
  ctx.fillText('WASD / arrows thrust  ·  Click sets a course  ·  E scan  ·  H harvest  ·  Q dock  ·  F refine  ·  G patch  ·  P pause', VIEW.WIDTH / 2, 626);
  ctx.textAlign = 'left';
}

/** The expedition-complete screen with full stats. */
export function drawComplete(ctx, state) {
  drawScene(ctx, state);
  ctx.fillStyle = 'rgba(4, 6, 13, 0.72)';
  ctx.fillRect(0, 0, VIEW.WIDTH, VIEW.HEIGHT);
  panel(ctx, 340, 130, 600, 500);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText('EXPEDITION COMPLETE', VIEW.WIDTH / 2, 200);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `16px ${FONT}`;
  ctx.fillText('All 28 worlds charted. 4 relics and 3 artifacts recovered.', VIEW.WIDTH / 2, 234);
  ctx.fillText('The Far Beacon burns bright ahead — you made it.', VIEW.WIDTH / 2, 258);
  const s = state.endStats;
  const rows = [
    ['Worlds charted', `${s.charted} / 28`],
    ['Relics recovered', `${s.relics} / 4`],
    ['Artifacts recovered', `${s.artifacts} / 3`],
    ['Ore mined', `${s.oreMined} units`],
    ['Credits earned', `${s.creditsEarned}`],
    ['Scans run', `${s.scans}`],
    ['Hull damage taken', `${s.damageTaken}`],
    ['Mission time', s.missionTime],
  ];
  ctx.font = `15px ${FONT}`;
  let y = 308;
  for (const [label, value] of rows) {
    ctx.fillStyle = PALETTE.dim;
    ctx.textAlign = 'right';
    ctx.fillText(label, VIEW.WIDTH / 2 - 12, y);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.fillText(value, VIEW.WIDTH / 2 + 12, y);
    y += 30;
  }
  const pulse = 0.6 + 0.4 * Math.sin(state.visualTime * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW.WIDTH / 2, 592);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** The expedition-failed screen. */
export function drawFailed(ctx, state) {
  drawScene(ctx, state);
  ctx.fillStyle = 'rgba(20, 4, 8, 0.72)';
  ctx.fillRect(0, 0, VIEW.WIDTH, VIEW.HEIGHT);
  panel(ctx, 340, 220, 600, 320);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.red;
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText('EXPEDITION LOST', VIEW.WIDTH / 2, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `16px ${FONT}`;
  ctx.fillText(state.failReason || 'The hull gave out among the stars.', VIEW.WIDTH / 2, 338);
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(`${state.chartedCount} of 28 worlds charted before the end.`, VIEW.WIDTH / 2, 366);
  const pulse = 0.6 + 0.4 * Math.sin(state.visualTime * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW.WIDTH / 2, 452);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** Pause overlay. */
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4, 6, 13, 0.6)';
  ctx.fillRect(0, 0, VIEW.WIDTH, VIEW.HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 36px ${FONT}`;
  ctx.fillText('PAUSED', VIEW.WIDTH / 2, 380);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `16px ${FONT}`;
  ctx.fillText('Press P to resume the expedition', VIEW.WIDTH / 2, 414);
  ctx.textAlign = 'left';
}

/** A translucent framed panel. */
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

/** Lighten a #rrggbb colour by an amount 0..255. */
function lighten(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + amount);
  const g = Math.min(255, ((n >> 8) & 255) + amount);
  const b = Math.min(255, (n & 255) + amount);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Darken a #rrggbb colour by an amount 0..255. */
function darken(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - amount);
  const g = Math.max(0, ((n >> 8) & 255) - amount);
  const b = Math.max(0, (n & 255) - amount);
  return `rgb(${r}, ${g}, ${b})`;
}
