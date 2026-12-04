// The renderer: everything the player sees of space — the seeded starfield and nebulae, the
// sector grid, each body's own look (planet, moon, station, belt, storm, anomaly, beacon), the
// ship with its engine flame, scan pings and the course line. The camera follows the ship.

import { PALETTE, SECTORS, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_WIN = 4;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function cameraFor(state, screen) {
    if (screen === SCREEN_TITLE) return { x: WORLD.width / 2 - VIEW.width / 2, y: WORLD.height / 2 - VIEW.height / 2 };
    const ship = state.ship;
    return {
      x: Math.min(WORLD.width - VIEW.width, Math.max(0, ship.x - VIEW.width / 2)),
      y: Math.min(WORLD.height - VIEW.height, Math.max(0, ship.y - VIEW.height / 2)),
    };
  }

  function drawBackground(state, camera, time) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const nebula of state.nebulae) {
      const nx = nebula.x - camera.x;
      const ny = nebula.y - camera.y;
      if (nx < -nebula.r || nx > VIEW.width + nebula.r || ny < -nebula.r || ny > VIEW.height + nebula.r) continue;
      const gradient = ctx.createRadialGradient(nx, ny, 0, nx, ny, nebula.r);
      gradient.addColorStop(0, nebula.colour);
      gradient.addColorStop(1, 'rgba(5, 7, 15, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(nx - nebula.r, ny - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of state.stars) {
      const sx = star.x - camera.x * 0.9;
      const sy = star.y - camera.y * 0.9;
      if (sx < 0 || sx > VIEW.width || sy < 0 || sy > VIEW.height) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.4 + star.twinkle);
      ctx.fillStyle = star.warm ? `rgba(255, 214, 160, ${twinkle})` : `rgba(220, 232, 255, ${twinkle})`;
      ctx.beginPath();
      ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(90, 110, 160, 0.18)';
    ctx.lineWidth = 1;
    for (const sector of SECTORS) {
      ctx.strokeRect(sector.x - camera.x, sector.y - camera.y, sector.width, sector.height);
      ctx.fillStyle = 'rgba(147, 163, 189, 0.5)';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(sector.name.toUpperCase(), sector.x - camera.x + 12, sector.y - camera.y + 22);
    }
  }

  function drawBody(state, body, camera, time) {
    if (!body.revealed) return;
    const x = body.x - camera.x;
    const y = body.y - camera.y;
    if (x < -body.r - 140 || x > VIEW.width + body.r + 140 || y < -body.r - 140 || y > VIEW.height + body.r + 140) return;
    const label = body.visited ? body.name : `${body.name} ?`;
    // A label that would land on a HUD panel is skipped: the log sits top-left, the
    // objectives top-right, so a world near the screen's top corners stays quiet.
    const inHudPanel = (px, py) => (px > 0 && px < 346 && py > 44 && py < 210) || (px > 1034 && px < 1280 && py > 44 && py < 210);
    const onScreen = x > 0 && x < VIEW.width && y > 0 && y < VIEW.height;
    ctx.textAlign = 'center';
    if (body.kind === 'planet' || body.kind === 'moon') {
      const gradient = ctx.createRadialGradient(x - body.r * 0.35, y - body.r * 0.35, body.r * 0.1, x, y, body.r);
      gradient.addColorStop(0, body.colour);
      gradient.addColorStop(1, '#0a0d18');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, body.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(232, 238, 247, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(10, 13, 24, 0.35)';
      for (let i = 0; i < 4; i += 1) {
        const angle = (i * 1.7 + body.x) % (Math.PI * 2);
        ctx.beginPath();
        ctx.arc(x + Math.cos(angle) * body.r * 0.45, y + Math.sin(angle) * body.r * 0.4, body.r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      if (body.id === 'ember-giant') {
        ctx.strokeStyle = 'rgba(255, 179, 71, 0.5)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, y, body.r * 1.35, body.r * 0.28, -0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
    if (body.yieldLeft > 0 && body.resource && onScreen && !inHudPanel(x, y + body.r + 28)) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(`${Math.floor(body.yieldLeft)} left`, x, y + body.r + 28);
    }
    } else if (body.kind === 'station') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 0.25);
      ctx.strokeStyle = '#c8d6ea';
      ctx.lineWidth = 3;
      ctx.strokeRect(-body.r * 0.7, -10, body.r * 1.4, 20);
      ctx.beginPath();
      ctx.arc(0, 0, body.r * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#7fd4ff';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.kind === 'belt') {
      ctx.fillStyle = body.colour;
      for (const rock of body.rocks) {
        const angle = rock.angle + time * 0.02 * (0.5 + rock.dist);
        const rx = x + Math.cos(angle) * body.r * rock.dist;
        const ry = y + Math.sin(angle) * body.r * rock.dist * 0.7;
        ctx.beginPath();
        ctx.arc(rx, ry, rock.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(217, 123, 79, 0.35)';
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(x, y, body.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (body.kind === 'storm') {
      const pulse = 0.5 + 0.3 * Math.sin(time * 2.2);
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, body.r);
      gradient.addColorStop(0, `rgba(183, 140, 255, ${pulse * 0.5})`);
      gradient.addColorStop(1, 'rgba(183, 140, 255, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, body.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(183, 140, 255, ${pulse})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const angle = time * 0.8 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(x, y, body.r * (0.4 + i * 0.2), angle, angle + 1.4);
        ctx.stroke();
      }
    } else if (body.kind === 'relic' || body.kind === 'anomaly' || body.kind === 'cache') {
      const shimmer = 0.6 + 0.4 * Math.sin(time * 3 + body.x);
      ctx.strokeStyle = body.colour;
      ctx.globalAlpha = shimmer;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, body.r * (0.8 + 0.2 * Math.sin(time * 2)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - body.r - 8, y);
      ctx.lineTo(x + body.r + 8, y);
      ctx.moveTo(x, y - body.r - 8);
      ctx.lineTo(x, y + body.r + 8);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = body.colour;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.kind === 'beacon') {
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.5);
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, body.r * 2.2);
      gradient.addColorStop(0, `rgba(255, 215, 106, ${0.55 * pulse})`);
      gradient.addColorStop(1, 'rgba(255, 215, 106, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, body.r * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.moveTo(x, y - body.r);
      ctx.lineTo(x + body.r * 0.55, y + body.r * 0.7);
      ctx.lineTo(x - body.r * 0.55, y + body.r * 0.7);
      ctx.closePath();
      ctx.fill();
    }
    // Labels only when the body's centre is on screen, so a half-visible world at the edge
    // does not spray text across the HUD panels.
    if (onScreen && !inHudPanel(x, y - body.r - 12)) {
      ctx.fillStyle = body.visited ? PALETTE.text : PALETTE.muted;
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText(label, x, y - body.r - 12);
    }
    if (body.kind === 'station' && onScreen && !inHudPanel(x, y + body.r + 16)) {
      ctx.fillStyle = '#7fd4ff';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText('FUEL · TRADE — press Q to dock', x, y + body.r + 16);
    }
    ctx.textAlign = 'left';
  }

  function drawShip(state, camera, time) {
    const ship = state.ship;
    const x = ship.x - camera.x;
    const y = ship.y - camera.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flame = 14 + Math.sin(time * 30) * 5;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 12 + flame);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8eef7';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(11, 12);
    ctx.lineTo(0, 6);
    ctx.lineTo(-11, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a6ea8';
    ctx.beginPath();
    ctx.arc(0, -4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (ship.invulnerable > 0 && Math.floor(time * 8) % 2 === 0) {
      ctx.strokeStyle = 'rgba(127, 212, 255, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (ship.harvesting && ship.harvestTarget) {
      const target = ship.harvestTarget;
      ctx.strokeStyle = '#ffd76a';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(target.x - camera.x, target.y - camera.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawPings(state, camera) {
    for (const ping of state.pings) {
      const x = ping.x - camera.x;
      const y = ping.y - camera.y;
      const alpha = Math.max(0, 1 - ping.r / ping.max);
      ctx.strokeStyle = ping.flare ? `rgba(255, 93, 93, ${alpha})` : `rgba(127, 212, 255, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, ping.r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawCourse(state, camera) {
    if (!state.course) return;
    const ship = state.ship;
    const x = state.course.x + camera.x;
    const y = state.course.y + camera.y;
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.8)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ship.x - camera.x, ship.y - camera.y);
    ctx.lineTo(x - camera.x, y - camera.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(x - camera.x, y - camera.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Paint the world for `screen`, at mission time `time` (seconds). */
  function draw(state, screen, time) {
    const camera = cameraFor(state, screen);
    drawBackground(state, camera, time);
    for (const body of state.bodies) drawBody(state, body, camera, time);
    drawPings(state, camera);
    drawCourse(state, camera);
    if (screen !== SCREEN_TITLE) drawShip(state, camera, time);
    else {
      const ship = state.ship;
      ctx.save();
      ctx.translate(ship.x - camera.x, ship.y - camera.y);
      ctx.rotate(ship.angle + Math.PI / 2);
      ctx.fillStyle = '#e8eef7';
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(11, 12);
      ctx.lineTo(0, 6);
      ctx.lineTo(-11, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  return { draw, cameraFor };
}
