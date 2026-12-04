// Boot, screens and the frame loop. The chart itself is turn based, so
// the loop only drains actions and repaints; a soft twinkle and the odd
// shooting star keep the starfield alive between moves.
// ?seed=N fixes the galaxy. ?shot=start|play|end stages a screenshot
// scene, paints twice and raises window.__shotReady.
import { BEST_HAUL_KEY } from './tuning.js';
import { makeSeeded } from './seed.js';
import { buildGalaxy } from './galaxy.js';
import { ACTION, bindControls } from './keys.js';
import { createPainter, VIEW } from './paint.js';
import { stageScene } from './scenes.js';

const query = new URLSearchParams(window.location.search);
const shotName = query.get('shot');
const seedRaw = Number.parseInt(query.get('seed') ?? '', 10);
const seed = Number.isInteger(seedRaw) ? seedRaw : Math.floor(Math.random() * 4294967296);

const stage = document.getElementById('stage');
const announcer = document.getElementById('announcer');
let world = buildGalaxy(makeSeeded(seed));
const painter = createPainter(stage, makeSeeded(seed ^ 0x2f6a1c9d));

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_HAUL_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function storeBest(value) {
  try { window.localStorage.setItem(BEST_HAUL_KEY, String(value)); } catch { /* private window: best lasts the visit */ }
}

// A small handle for tests and tooling: the live world and its verbs.
function publishWorld() {
  window.__starfall = {
    get state() { return world.game; },
    jump: (id) => world.jump(id),
    travel: (id) => world.jump(id),
    chart: () => world.chart(),
    scan: () => world.chart(),
    deepScan: () => world.deepScan(),
    probe: () => world.deepScan(),
    land: (i) => world.land(i),
    survey: (i) => world.land(i),
    dock: () => world.dock(),
    refuel: () => world.dock(),
    select: (id) => { world.game.cursor = id; },
  };
}
publishWorld();

function say(message) { announcer.textContent = message; }

if (shotName) {
  const scene = stageScene(shotName, world);
  let painted = 0;
  const paintOnce = () => {
    painter.draw(world.game, scene.view, scene.best, 1200);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintOnce);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paintOnce);
} else {
  let view = VIEW.title;
  let best = readBest();
  const controls = bindControls(stage, handleTap);

  function finishIfDone() {
    if (!world.game.finished || view !== VIEW.play) return;
    view = VIEW.over;
    if (world.game.relics > best) { best = world.game.relics; storeBest(best); }
    say(world.game.victory ? 'Victory. All relics recovered.' : 'Game over. The ship is adrift.');
  }

  function freshGalaxy() {
    world = buildGalaxy(makeSeeded(Math.floor(Math.random() * 4294967296)));
    publishWorld();
    view = VIEW.play;
    say('A new galaxy charted.');
  }

  function moveCursor(dx, dy) {
    const { game } = world;
    const cur = game.systems[game.cursor];
    let pickId = game.cursor;
    let pickScore = Infinity;
    for (const s of game.systems) {
      if (s.id === game.cursor) continue;
      const vx = s.x - cur.x;
      const vy = s.y - cur.y;
      if (dx !== 0 && Math.sign(vx) !== dx) continue;
      if (dy !== 0 && Math.sign(vy) !== dy) continue;
      const along = dx !== 0 ? Math.abs(vx) : Math.abs(vy);
      const across = dx !== 0 ? Math.abs(vy) : Math.abs(vx);
      const score = along + across * 2.2;
      if (score < pickScore) { pickScore = score; pickId = s.id; }
    }
    game.cursor = pickId;
  }

  function handleTap(cssX, cssY) {
    const p = painter.locate(cssX, cssY);
    if (view === VIEW.title) { view = VIEW.play; say('Launched.'); return; }
    if (view === VIEW.over) { freshGalaxy(); return; }
    if (view !== VIEW.play) return;
    let hitId = -1;
    let hitDist = 34;
    for (const s of world.game.systems) {
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < hitDist) { hitDist = d; hitId = s.id; }
    }
    if (hitId < 0) return;
    if (hitId === world.game.cursor && hitId !== world.game.at) {
      world.jump(hitId);
      finishIfDone();
    } else {
      world.game.cursor = hitId;
    }
  }

  function apply(action) {
    const { game } = world;
    if (view === VIEW.title) {
      if (action === ACTION.confirm) {
        view = VIEW.play;
        say('Launched. Choose a system and press Enter to jump.');
      }
      return;
    }
    if (view === VIEW.over) {
      if (action === ACTION.restart || action === ACTION.confirm) freshGalaxy();
      return;
    }
    if (action === ACTION.pause) {
      view = view === VIEW.paused ? VIEW.play : VIEW.paused;
      return;
    }
    if (view !== VIEW.play) return;
    switch (action) {
      case ACTION.up: moveCursor(0, -1); break;
      case ACTION.down: moveCursor(0, 1); break;
      case ACTION.left: moveCursor(-1, 0); break;
      case ACTION.right: moveCursor(1, 0); break;
      case ACTION.confirm: world.jump(game.cursor); finishIfDone(); break;
      case ACTION.chart: world.chart(); finishIfDone(); break;
      case ACTION.deepscan: world.deepScan(); finishIfDone(); break;
      case ACTION.dock: world.dock(); break;
      case ACTION.land1: world.land(0); finishIfDone(); break;
      case ACTION.land2: world.land(1); finishIfDone(); break;
      case ACTION.land3: world.land(2); finishIfDone(); break;
      case ACTION.restart: freshGalaxy(); break;
      default: break;
    }
  }

  function tick(now) {
    requestAnimationFrame(tick);
    for (const action of controls.drain()) apply(action);
    painter.draw(world.game, view, best, now);
  }
  say('Starfall Drift. Press Enter to launch.');
  requestAnimationFrame(tick);
}
