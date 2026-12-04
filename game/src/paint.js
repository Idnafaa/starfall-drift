// Painting only: game state in, pixels out. The stage is 1280x720 and is
// letterboxed into the window. Everything is canvas shapes — a twinkling
// backdrop with a few cross-sparkle stars and an occasional shooting
// star, diamond markers for systems with violet halos around nebulae,
// ringed planets in the survey panel, segmented bars for fuel and hull —
// plus the ship's log the bounty asks every exploration game to show.
import { CANVAS, CHART, PALETTE, SHIP_STATS, TYPEFACE } from './tuning.js';
import { travelCost } from './galaxy.js';

export const VIEW = { title: 'title', play: 'play', paused: 'paused', over: 'over' };

const TOP_H = 58;
const SIDE_X = 948;
const SIDE_W = 308;
const SIDE_Y = 74;
const SIDE_H = 396;
const LOG_X = 20;
const LOG_Y = 556;
const LOG_W = 912;
const LOG_H = 148;

export function createPainter(canvas, rng) {
  const ctx = canvas.getContext('2d');
  const frame = { scale: 1, x: 0, y: 0 };
  const dust = [];
  for (let i = 0; i < 260; i += 1) {
    dust.push({
      x: rng() * CANVAS.w,
      y: rng() * CANVAS.h,
      r: rng() * 1.6 + 0.4,
      phase: rng() * Math.PI * 2,
      speed: 0.0006 + rng() * 0.0012,
      cross: rng() < 0.07,
    });
  }
  const clouds = [
    { x: 180, y: 420, r: 300, c: PALETTE.cloudA },
    { x: 760, y: 150, r: 240, c: PALETTE.cloudB },
    { x: 540, y: 480, r: 260, c: PALETTE.cloudC },
    { x: 880, y: 380, r: 170, c: PALETTE.cloudA },
    { x: 420, y: 130, r: 150, c: PALETTE.cloudB },
  ];

  function fit() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    frame.scale = Math.min(canvas.width / CANVAS.w, canvas.height / CANVAS.h);
    frame.x = (canvas.width - CANVAS.w * frame.scale) / 2;
    frame.y = (canvas.height - CANVAS.h * frame.scale) / 2;
  }
  window.addEventListener('resize', fit);
  fit();

  function locate(cssX, cssY) {
    const ratio = window.devicePixelRatio || 1;
    return { x: (cssX * ratio - frame.x) / frame.scale, y: (cssY * ratio - frame.y) / frame.scale };
  }

  function label(value, x, y, size, color, align = 'left', weight = '') {
    ctx.font = `${weight} ${size}px ${TYPEFACE}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }

  function meter(x, y, w, value, max, color) {
    ctx.fillStyle = '#141a38';
    ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, w * (value / max)), 10);
    ctx.strokeStyle = PALETTE.edge;
    ctx.strokeRect(x, y, w, 10);
    ctx.strokeStyle = 'rgba(238, 241, 251, 0.25)';
    for (let q = 1; q < 4; q += 1) {
      ctx.beginPath();
      ctx.moveTo(x + (w * q) / 4, y);
      ctx.lineTo(x + (w * q) / 4, y + 10);
      ctx.stroke();
    }
  }

  function paintVoid(t) {
    ctx.fillStyle = PALETTE.void;
    ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
    for (const c of clouds) {
      const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
      g.addColorStop(0, c.c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
    }
    for (const s of dust) {
      ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(t * s.speed + s.phase));
      ctx.fillStyle = '#d5dcff';
      if (s.cross) {
        ctx.fillRect(s.x - s.r * 2.4, s.y - 0.6, s.r * 4.8, 1.2);
        ctx.fillRect(s.x - 0.6, s.y - s.r * 2.4, 1.2, s.r * 4.8);
      } else {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // A shooting star crosses every nine seconds or so.
    const streak = t % 9000;
    if (streak < 800) {
      const sx = 180 + streak * 0.9;
      const sy = 90 + streak * 0.32;
      const grad = ctx.createLinearGradient(sx, sy, sx - 90, sy - 32);
      grad.addColorStop(0, 'rgba(238, 241, 251, 0.9)');
      grad.addColorStop(1, 'rgba(238, 241, 251, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 90, sy - 32);
      ctx.stroke();
    }
    // Faint chart grid, so the star map reads like a map.
    ctx.strokeStyle = 'rgba(120, 140, 220, 0.07)';
    ctx.lineWidth = 1;
    for (let gx = CHART.left; gx < CHART.right; gx += 90) {
      ctx.beginPath(); ctx.moveTo(gx, TOP_H); ctx.lineTo(gx, LOG_Y); ctx.stroke();
    }
    for (let gy = CHART.top; gy < LOG_Y; gy += 70) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(CHART.right, gy); ctx.stroke();
    }
  }

  function diamond(x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
  }

  function paintChart(game, t) {
    const here = game.systems[game.at];
    const target = game.systems[game.cursor];
    // Nebula halos sit behind everything else on the chart.
    for (const s of game.systems) {
      if (!s.nebula) continue;
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 52);
      g.addColorStop(0, 'rgba(183, 140, 255, 0.28)');
      g.addColorStop(1, 'rgba(183, 140, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(s.x - 52, s.y - 52, 104, 104);
      ctx.save();
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = 'rgba(183, 140, 255, 0.5)';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (game.cursor !== game.at) {
      const price = travelCost(here, target);
      const mx = (here.x + target.x) / 2;
      const my = (here.y + target.y) / 2;
      ctx.save();
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = PALETTE.route;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(here.x, here.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.restore();
      // Arrowhead at the target end of the route.
      const ang = Math.atan2(target.y - here.y, target.x - here.x);
      ctx.fillStyle = PALETTE.route;
      ctx.save();
      ctx.translate(target.x - Math.cos(ang) * 18, target.y - Math.sin(ang) * 18);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-6, -5);
      ctx.lineTo(-6, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      const costText = `${price} fuel${target.nebula ? ' (+1 nebula)' : ''}`;
      label(costText, mx, my - 12, 14, price <= game.fuel ? PALETTE.accent : PALETTE.hurt, 'center', 'bold');
    }
    for (const s of game.systems) {
      const throb = 1 + 0.08 * Math.sin(t * 0.002 + s.id * 1.7);
      if (s.depot) {
        ctx.strokeStyle = 'rgba(127, 212, 255, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 17 * throb, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (s.home) {
        ctx.strokeStyle = 'rgba(93, 240, 200, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 13, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = s.depot ? PALETTE.depot : PALETTE.starlight;
      diamond(s.x, s.y, (s.id === game.cursor ? 9 : 7) * throb);
      ctx.fill();
      if (s.depot) label('DEPOT', s.x, s.y - 26, 10, PALETTE.depot, 'center', 'bold');
      if (s.home) label('HOME', s.x, s.y - 26, 10, PALETTE.accent, 'center', 'bold');
      if (s.relicGone) label('◆', s.x + 17, s.y - 12, 13, PALETTE.relic, 'center');
      label(s.seen || s.charted ? s.name : '· · ·', s.x, s.y + 30, 12, s.id === game.cursor ? PALETTE.ink : PALETTE.faint, 'center');
      let extra = 44;
      if (s.nebula) {
        label('NEBULA', s.x, s.y + extra, 9, PALETTE.nebula, 'center', 'bold');
        extra += 12;
      }
      if (s.probed && s.planets.some((p) => p.relic && !p.claimed)) {
        label('echo ◆', s.x, s.y + extra, 10, PALETTE.relic, 'center', 'bold');
      }
      if (s.id === game.cursor) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = PALETTE.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    // The ship: a sleek dart parked off its home star, twin engines
    // flickering, nose tipped toward the next hop.
    ctx.save();
    const bob = Math.sin(t * 0.0026) * 2;
    ctx.translate(here.x - 36, here.y + 22 + bob);
    ctx.rotate(-0.6);
    const flame = 5 + Math.sin(t * 0.02) * 2.5;
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.moveTo(-3, 8);
    ctx.lineTo(0, 8 + flame);
    ctx.lineTo(3, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(6, 6);
    ctx.lineTo(2, 9);
    ctx.lineTo(-2, 9);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5df0c8';
    ctx.beginPath();
    ctx.arc(0, -3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function paintTop(game) {
    ctx.fillStyle = PALETTE.glass;
    ctx.fillRect(0, 0, CANVAS.w, TOP_H);
    ctx.strokeStyle = PALETTE.edge;
    ctx.beginPath(); ctx.moveTo(0, TOP_H); ctx.lineTo(CANVAS.w, TOP_H); ctx.stroke();
    label('STARFALL DRIFT', 18, 37, 20, PALETTE.ink, 'left', 'bold');
    label('Fuel', 272, 24, 12, PALETTE.faint);
    meter(272, 30, 140, game.fuel, SHIP_STATS.fuelCapacity, game.fuel < 30 ? PALETTE.hurt : PALETTE.accent);
    label(String(Math.max(0, Math.round(game.fuel))), 420, 41, 15, PALETTE.ink);
    label('Hull', 478, 24, 12, PALETTE.faint);
    meter(478, 30, 140, game.hull, SHIP_STATS.hullCapacity, game.hull < 30 ? PALETTE.hurt : PALETTE.depot);
    label(String(Math.max(0, Math.round(game.hull))), 626, 41, 15, PALETTE.ink);
    label(`Relics ◆ ${game.relics} / ${CHART.relicsToWin}`, 706, 38, 18, PALETTE.relic, 'left', 'bold');
    label(`Data ${game.data}`, 972, 38, 18, PALETTE.ink);
    label(`Hops ${game.hops}`, 1118, 38, 18, PALETTE.faint);
  }

  function paintSide(game) {
    const x = SIDE_X;
    const y = SIDE_Y;
    const w = SIDE_W;
    const h = SIDE_H;
    ctx.fillStyle = PALETTE.glass;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.edge;
    ctx.strokeRect(x, y, w, h);
    const chosen = game.systems[game.cursor];
    const here = game.systems[game.at];
    label(chosen.name, x + 16, y + 32, 20, PALETTE.ink, 'left', 'bold');
    label(chosen.id === game.at ? 'You are here' : `${travelCost(here, chosen)} fuel away`, x + 16, y + 54, 13, PALETTE.faint);
    let row = 78;
    if (chosen.depot) {
      label('Fuel depot — press F here to refuel', x + 16, y + row, 13, PALETTE.depot);
      row += 20;
    }
    if (chosen.nebula) {
      label('Nebula drift — entry costs +1 fuel', x + 16, y + row, 13, PALETTE.nebula);
      row += 20;
    }
    if (chosen.probed) {
      // The scan reports what it found when it ran, even after the relic
      // itself has been hauled aboard.
      const echo = chosen.planets.some((p) => p.relic);
      label(echo ? 'Deep scan: relic echo ◆' : 'Deep scan: no echo', x + 16, y + row, 13, echo ? PALETTE.relic : PALETTE.faint);
      row += 20;
    }
    if (!chosen.charted) {
      label('Uncharted. Fly here, then press C', x + 16, y + row + 34, 13, PALETTE.faint);
      label('to chart its planets.', x + 16, y + row + 52, 13, PALETTE.faint);
      if (chosen.id === game.at && !chosen.probed) {
        label('Or press X for a deep scan (4 fuel).', x + 16, y + row + 74, 13, PALETTE.nebula);
      }
    } else {
      chosen.planets.forEach((p, i) => {
        const cy = y + row + 44 + i * 62;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(x + 34, cy, p.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(x + 34, cy, p.size * 0.85 + 5, 0, Math.PI * 2);
        ctx.stroke();
        // A little moon for the bigger worlds.
        if (p.size > 17) {
          ctx.fillStyle = '#dfe6ff';
          ctx.beginPath();
          ctx.arc(x + 34 + p.size, cy - p.size * 0.7, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        label(`${i + 1}. ${p.name}`, x + 66, cy - 2, 14, PALETTE.ink, 'left', 'bold');
        label(p.claimed ? 'Relic recovered ◆' : p.landed ? `${p.label} — surveyed` : `${p.label} — press ${i + 1} to land`, x + 66, cy + 16, 11, p.claimed ? PALETTE.relic : PALETTE.faint);
      });
    }
    label('Arrows / click: pick a system', x + 16, y + h - 62, 12, PALETTE.faint);
    label('Enter: jump · C: scan · X: deep scan', x + 16, y + h - 42, 12, PALETTE.faint);
    label('1-3: land · F: refuel · P: pause', x + 16, y + h - 22, 12, PALETTE.faint);
  }

  function paintLog(game) {
    const y = LOG_Y;
    ctx.fillStyle = PALETTE.glass;
    ctx.fillRect(LOG_X, y, LOG_W, LOG_H);
    ctx.strokeStyle = PALETTE.edge;
    ctx.strokeRect(LOG_X, y, LOG_W, LOG_H);
    label("SHIP'S LOG — WHAT WAS FOUND", LOG_X + 18, y + 26, 13, PALETTE.accent, 'left', 'bold');
    game.log.forEach((line, i) => {
      // Keep long survey lines inside the panel instead of spilling over.
      const shown = line.length > 100 ? line.slice(0, 97) + '…' : line;
      label(shown, LOG_X + 18, y + 50 + i * 17, 13, i === game.log.length - 1 ? PALETTE.ink : PALETTE.faint);
    });
  }

  function paintVeil(title, lines, prompt) {
    ctx.fillStyle = 'rgba(2, 4, 12, 0.68)';
    ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
    ctx.fillStyle = PALETTE.glass;
    ctx.fillRect(300, 168, 680, 344);
    ctx.strokeStyle = PALETTE.edge;
    ctx.strokeRect(300, 168, 680, 344);
    label(title, CANVAS.w / 2, 258, 38, PALETTE.ink, 'center', 'bold');
    lines.forEach((line, i) => label(line, CANVAS.w / 2, 306 + i * 26, 16, PALETTE.faint, 'center'));
    label(prompt, CANVAS.w / 2, 452, 17, PALETTE.relic, 'center', 'bold');
  }

  function draw(game, view, best, t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(frame.scale, 0, 0, frame.scale, frame.x, frame.y);
    paintVoid(t);
    paintChart(game, t);
    paintTop(game);
    paintSide(game);
    paintLog(game);
    if (view === VIEW.title) {
      paintVeil('STARFALL DRIFT', ['Cross a seeded star chart in a thirsty little ship.', 'Scan planets, probe the dark, recover 5 lost relics.', `Best haul so far: ${best} relic(s)`], 'Press Enter or click to launch');
    } else if (view === VIEW.paused) {
      paintVeil('Paused', ['The stars will wait.'], 'Press P to fly on');
    } else if (view === VIEW.over) {
      if (game.victory) paintVeil('THE SET IS COMPLETE', [`All ${CHART.relicsToWin} relics recovered in ${game.hops} hops.`, `Data banked: ${game.data}. Hull at ${Math.max(0, Math.round(game.hull))}%.`], 'Press R to chart a new galaxy');
      else paintVeil('ADRIFT', ['The expedition ends here.', `Relics found: ${game.relics} of ${CHART.relicsToWin}. Data banked: ${game.data}.`], 'Press R to try another galaxy');
    }
  }

  return { draw, locate };
}
