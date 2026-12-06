// The renderer: everything the player sees of space — the seeded starfield and nebulae, the
// sector grid, each body's own look (planet, moon, station, belt, storm, derelict, ruin,
// anomaly, cache, beacon), the ship with its engine flame and a visible drift trail, scan
// pings, gravity rings and the course line. The camera follows the ship.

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

  function paintBackdrop(state, camera, time) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const nebula of state.nebulae) {
      const nx = nebula.x - camera.x;
      const ny = nebula.y - camera.y;
      if (nx < -nebula.r || nx > VIEW.width + nebula.r || ny < -nebula.r || ny > VIEW.height + nebula.r) continue;
      const gradient = ctx.createRadialGradient(nx, ny, 0, nx, ny, nebula.r);
      gradient.addColorStop(0, nebula.colour);
      gradient.addColorStop(1, 'rgba(4, 6, 14, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(nx - nebula.r, ny - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of state.stars) {
      const sx = star.x - camera.x * 0.92;
      const sy = star.y - camera.y * 0.92;
      if (sx < 0 || sx > VIEW.width || sy < 0 || sy > VIEW.height) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.4 + star.twinkle);
      ctx.fillStyle = star.warm ? `rgba(255, 214, 160, ${twinkle})` : `rgba(220, 232, 255, ${twinkle})`;
      ctx.beginPath();
      ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(90, 110, 160, 0.16)';
    ctx.lineWidth = 1;
    for (const sector of SECTORS) {
      ctx.strokeRect(sector.x - camera.x, sector.y - camera.y, sector.width, sector.height);
      ctx.fillStyle = 'rgba(147, 163, 189, 0.5)';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(sector.name.toUpperCase(), sector.x - camera.x + 12, sector.y - camera.y + 22);
    }
  }

  function paintSurface(x, y, body) {
    if (body.pattern === 'bands') {
      ctx.fillStyle = 'rgba(10, 13, 24, 0.35)';
      for (let i = -2; i <= 2; i += 1) {
        ctx.fillRect(x - body.r, y + i * body.r * 0.34 - 4, body.r * 2, 8);
      }
    } else if (body.pattern === 'craters') {
      ctx.fillStyle = 'rgba(10, 13, 24, 0.4)';
      for (let i = 0; i < 5; i += 1) {
        const angle = (i * 1.9 + body.x * 0.01) % (Math.PI * 2);
        ctx.beginPath();
        ctx.arc(x + Math.cos(angle) * body.r * 0.45, y + Math.sin(angle) * body.r * 0.4, body.r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (body.pattern === 'swirls') {
      ctx.strokeStyle = 'rgba(232, 238, 247, 0.3)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(x, y + (i - 1) * body.r * 0.35, body.r * 0.55, 0.3, Math.PI - 0.3);
        ctx.stroke();
      }
    }
    if (body.pattern === 'rings') {
      ctx.strokeStyle = 'rgba(255, 179, 71, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y, body.r * 1.4, body.r * 0.3, -0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function paintBody(state, body, camera, time) {
    if (!body.revealed) return;
    const x = body.x - camera.x;
    const y = body.y - camera.y;
    if (x < -body.r - 160 || x > VIEW.width + body.r + 160 || y < -body.r - 160 || y > VIEW.height + body.r + 160) return;
    const label = body.visited ? body.name : `${body.name} ?`;
    // A label that would land on a HUD panel is skipped: the log sits top-left, the
    // objectives top-right, so a world near the screen's top corners stays quiet.
    const inHudPanel = (px, py) => (px > 0 && px < 360 && py > 44 && py < 240) || (px > 1020 && px < 1280 && py > 44 && py < 240);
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
      paintSurface(x, y, body);
      if (body.gravity) {
        ctx.strokeStyle = 'rgba(255, 179, 71, 0.28)';
        ctx.setLineDash([4, 10]);
        ctx.beginPath();
        ctx.arc(x, y, 420, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (body.yieldLeft > 0 && body.resource && onScreen && !inHudPanel(x, y + body.r + 28)) {
        ctx.fillStyle = '#ffd76a';
        ctx.font = '11px system-ui, sans-serif';
        ctx.fillText(`${Math.floor(body.yieldLeft)} left`, x, y + body.r + 28);
      }
    } else if (body.kind === 'station') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 0.22);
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
      if (body.yieldLeft > 0 && onScreen && !inHudPanel(x, y + body.r + 28)) {
        ctx.fillStyle = '#ffd76a';
        ctx.font = '11px system-ui, sans-serif';
        ctx.fillText(`${Math.floor(body.yieldLeft)} left`, x, y + body.r + 28);
      }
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
    } else if (body.kind === 'derelict') {
      const shimmer = 0.6 + 0.4 * Math.sin(time * 2 + body.x);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.5);
      ctx.globalAlpha = shimmer;
      ctx.strokeStyle = body.colour;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-body.r, -6);
      ctx.lineTo(body.r, -6);
      ctx.lineTo(body.r * 0.6, 8);
      ctx.lineTo(-body.r * 0.6, 8);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -body.r * 0.7);
      ctx.lineTo(0, body.r * 0.7);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
      ctx.fillStyle = body.colour;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.kind === 'ruin') {
      const shimmer = 0.6 + 0.4 * Math.sin(time * 2.4 + body.x);
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = shimmer;
      ctx.strokeStyle = body.colour;
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.arc(i * body.r * 0.55, body.r * 0.4, body.r * 0.45, Math.PI, 0);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(x - body.r, y + body.r * 0.4);
      ctx.lineTo(x + body.r, y + body.r * 0.4);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
      ctx.fillStyle = body.colour;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.kind === 'anomaly' || body.kind === 'cache') {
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
      ctx.fillText('FUEL · TRADE · REPAIR — press Q to dock', x, y + body.r + 16);
    }
    ctx.textAlign = 'left';
  }

  function paintShip(state, camera, time) {
    const ship = state.ship;
    const x = ship.x - camera.x;
    const y = ship.y - camera.y;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 40) {
      ctx.strokeStyle = 'rgba(127, 212, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - (ship.vx / speed) * 34, y - (ship.vy / speed) * 34);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flame = 16 + Math.sin(time * 30) * 6;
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
      if (target.resource === 'relic' || target.resource === 'artifact') {
        const progress = target.salvageProgress / 5;
        ctx.strokeStyle = '#ffd76a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, 26, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function paintPings(state, camera) {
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

  function paintCourse(state, camera) {
    if (!state.course) return;
    const ship = state.ship;
    const tx = state.course.x - camera.x;
    const ty = state.course.y - camera.y;
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.8)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ship.x - camera.x, ship.y - camera.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(tx, ty, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Paint the world for `screen`, at mission time `time` (seconds). */
  function draw(state, screen, time) {
    const camera = cameraFor(state, screen);
    paintBackdrop(state, camera, time);
    for (const body of state.bodies) paintBody(state, body, camera, time);
    paintPings(state, camera);
    paintCourse(state, camera);
    paintShip(state, camera, time);
  }

  return { draw, cameraFor };
}
