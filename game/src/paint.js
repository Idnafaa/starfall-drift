// Painting only: game state in, pixels out. The stage is 1280x720 and is
// letterboxed into the window. Everything is canvas shapes — twinkling
// backdrop stars, glowing orbs with orbit rings for systems, ringed
// planets in the survey panel, bars for fuel and hull — plus the ship's
// log the bounty asks every exploration game to show.
import { CANVAS, CHART, PALETTE, SHIP_STATS, TYPEFACE } from './tuning.js';
import { jumpFuel } from './galaxy.js';

export const VIEW = { title: 'title', play: 'play', paused: 'paused', over: 'over' };

export function createPainter(canvas, rng) {
  const ctx = canvas.getContext('2d');
  const frame = { scale: 1, x: 0, y: 0 };
  const dust = [];
  for (let i = 0; i < 230; i += 1) {
    dust.push({ x: rng() * CANVAS.w, y: rng() * CANVAS.h, r: rng() * 1.7 + 0.4, phase: rng() * Math.PI * 2 });
  }
  const clouds = [
    { x: 250, y: 330, r: 280, c: PALETTE.cloudA },
    { x: 820, y: 180, r: 230, c: PALETTE.cloudB },
    { x: 620, y: 540, r: 310, c: PALETTE.cloudC },
    { x: 1080, y: 470, r: 180, c: PALETTE.cloudB },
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
    ctx.fillStyle = '#18204a';
    ctx.fillRect(x, y, w, 12);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, w * (value / max)), 12);
    ctx.strokeStyle = PALETTE.edge;
    ctx.strokeRect(x, y, w, 12);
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
      ctx.globalAlpha = 0.4 + 0.45 * Math.sin(t * 0.0012 + s.phase);
      ctx.fillStyle = '#d5dcff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Faint chart grid, so the star map reads like a map.
    ctx.strokeStyle = 'rgba(120, 140, 220, 0.07)';
    ctx.lineWidth = 1;
    for (let gx = 80; gx < CANVAS.w; gx += 80) {
      ctx.beginPath(); ctx.moveTo(gx, 70); ctx.lineTo(gx, 530); ctx.stroke();
    }
    for (let gy = 120; gy < 540; gy += 60) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(950, gy); ctx.stroke();
    }
  }

  function paintChart(game, t) {
    const here = game.systems[game.at];
    const target = game.systems[game.cursor];
    if (game.cursor !== game.at) {
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = PALETTE.route;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(here.x, here.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.restore();
      const price = jumpFuel(here, target);
      label(`${price} fuel`, (here.x + target.x) / 2, (here.y + target.y) / 2 - 12, 15, price <= game.fuel ? PALETTE.accent : PALETTE.hurt, 'center', 'bold');
    }
    for (const s of game.systems) {
      const throb = 1 + 0.1 * Math.sin(t * 0.0022 + s.id * 1.3);
      ctx.strokeStyle = s.depot ? 'rgba(143, 216, 255, 0.4)' : 'rgba(255, 209, 102, 0.35)';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 15 * throb, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = s.depot ? PALETTE.depot : PALETTE.starlight;
      ctx.beginPath();
      ctx.arc(s.x, s.y, (s.id === game.cursor ? 8 : 6) * throb, 0, Math.PI * 2);
      ctx.fill();
      if (s.depot) label('DEPOT', s.x, s.y - 24, 10, PALETTE.depot, 'center', 'bold');
      if (s.home) label('HOME', s.x, s.y - 24, 10, PALETTE.accent, 'center', 'bold');
      if (s.relicGone) label('◆', s.x + 15, s.y - 11, 13, PALETTE.relic, 'center');
      label(s.seen || s.charted ? s.name : '· · ·', s.x, s.y + 32, 13, s.id === game.cursor ? PALETTE.ink : PALETTE.faint, 'center');
      if (s.id === game.cursor) {
        ctx.strokeStyle = PALETTE.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 22, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // The ship: a little rocket hovering over its home star, flame flickering.
    ctx.save();
    const bob = Math.sin(t * 0.003) * 2;
    ctx.translate(here.x + 26, here.y - 14 + bob);
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.moveTo(-4, 8 + Math.sin(t * 0.02) * 3);
    ctx.lineTo(0, 14 + Math.sin(t * 0.02) * 3);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(5, 4);
    ctx.lineTo(0, 8);
    ctx.lineTo(-5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6ff2d8';
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function paintTop(game) {
    ctx.fillStyle = PALETTE.glass;
    ctx.fillRect(0, 0, CANVAS.w, 64);
    ctx.strokeStyle = PALETTE.edge;
    ctx.beginPath(); ctx.moveTo(0, 64); ctx.lineTo(CANVAS.w, 64); ctx.stroke();
    label('STARFALL DRIFT', 20, 41, 22, PALETTE.ink, 'left', 'bold');
    label('Fuel', 252, 30, 13, PALETTE.faint);
    meter(252, 36, 150, game.fuel, SHIP_STATS.fuelCapacity, game.fuel < 25 ? PALETTE.hurt : PALETTE.accent);
    label(String(Math.max(0, Math.round(game.fuel))), 410, 49, 15, PALETTE.ink);
    label('Hull', 472, 30, 13, PALETTE.faint);
    meter(472, 36, 150, game.hull, SHIP_STATS.hullCapacity, game.hull < 30 ? PALETTE.hurt : PALETTE.depot);
    label(String(Math.max(0, Math.round(game.hull))), 630, 49, 15, PALETTE.ink);
    label(`Relics ◆ ${game.relics} / ${CHART.relicsToWin}`, 762, 42, 19, PALETTE.relic, 'left', 'bold');
    label(`Data ${game.data}`, 1012, 42, 19, PALETTE.ink);
    label(`Hops ${game.hops}`, 1142, 42, 19, PALETTE.faint);
  }

  function paintSide(game) {
    const x = 942;
    const y = 84;
    const w = 314;
    const h = 380;
    ctx.fillStyle = PALETTE.glass;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.edge;
    ctx.strokeRect(x, y, w, h);
    const chosen = game.systems[game.cursor];
    const here = game.systems[game.at];
    label(chosen.name, x + 16, y + 34, 21, PALETTE.ink, 'left', 'bold');
    label(chosen.id === game.at ? 'You are here' : `${jumpFuel(here, chosen)} fuel away`, x + 16, y + 58, 14, PALETTE.faint);
    if (chosen.depot) label('Fuel depot — press F here to refuel', x + 16, y + 80, 13, PALETTE.depot);
    if (!chosen.charted) {
      label('Uncharted. Fly here, then press C', x + 16, y + 116, 14, PALETTE.faint);
      label('to chart its planets.', x + 16, y + 136, 14, PALETTE.faint);
    } else {
      chosen.planets.forEach((p, i) => {
        const cy = y + 118 + i * 66;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(x + 40, cy, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.arc(x + 40, cy, p.size + 5, 0, Math.PI * 2);
        ctx.stroke();
        label(`${i + 1}. ${p.name}`, x + 78, cy - 2, 15, PALETTE.ink, 'left', 'bold');
        label(p.claimed ? 'Relic recovered ◆' : p.landed ? `${p.label} — surveyed` : `${p.label} — press ${i + 1} to land`, x + 78, cy + 18, 12, p.claimed ? PALETTE.relic : PALETTE.faint);
      });
    }
    label('Arrows / click: pick a system', x + 16, y + h - 58, 13, PALETTE.faint);
    label('Enter: jump · C: scan · 1-3: land', x + 16, y + h - 38, 13, PALETTE.faint);
    label('F: refuel at depot · P: pause', x + 16, y + h - 18, 13, PALETTE.faint);
  }

  function paintLog(game) {
    const y = 548;
    ctx.fillStyle = PALETTE.glass;
    ctx.fillRect(24, y, 892, 148);
    ctx.strokeStyle = PALETTE.edge;
    ctx.strokeRect(24, y, 892, 148);
    label("SHIP'S LOG — WHAT WAS FOUND", 42, y + 28, 14, PALETTE.accent, 'left', 'bold');
    game.log.forEach((line, i) => {
      // Keep long anomaly lines inside the panel instead of spilling over.
      const shown = line.length > 96 ? line.slice(0, 93) + '…' : line;
      label(shown, 42, y + 54 + i * 18, 13, i === game.log.length - 1 ? PALETTE.ink : PALETTE.faint);
    });
  }

  function paintVeil(title, lines, prompt) {
    ctx.fillStyle = 'rgba(3, 5, 14, 0.66)';
    ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
    ctx.fillStyle = PALETTE.glass;
    ctx.fillRect(330, 190, 620, 310);
    ctx.strokeStyle = PALETTE.edge;
    ctx.strokeRect(330, 190, 620, 310);
    label(title, CANVAS.w / 2, 282, 40, PALETTE.ink, 'center', 'bold');
    lines.forEach((line, i) => label(line, CANVAS.w / 2, 334 + i * 28, 17, PALETTE.faint, 'center'));
    label(prompt, CANVAS.w / 2, 466, 18, PALETTE.relic, 'center', 'bold');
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
      paintVeil('STARFALL DRIFT', ['Cross a seeded star chart in a thirsty little ship.', 'Scan planets, land, and recover 5 lost relics.', `Best haul so far: ${best} relic(s)`], 'Press Enter or click to launch');
    } else if (view === VIEW.paused) {
      paintVeil('Paused', ['The stars will wait.'], 'Press P to fly on');
    } else if (view === VIEW.over) {
      if (game.victory) paintVeil('THE SET IS COMPLETE', [`All ${CHART.relicsToWin} relics recovered in ${game.hops} hops.`, `Data banked: ${game.data}. Hull at ${Math.max(0, Math.round(game.hull))}%.`], 'Press R to chart a new galaxy');
      else paintVeil('ADRIFT', ['The expedition ends here.', `Relics found: ${game.relics} of ${CHART.relicsToWin}. Data banked: ${game.data}.`], 'Press R to try another galaxy');
    }
  }

  return { draw, locate };
}
