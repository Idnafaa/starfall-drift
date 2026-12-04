// Boot, screens and the frame loop. The chart itself is turn based, so
// the loop only drains actions and repaints; a soft twinkle keeps the
// starfield alive between moves.
// ?seed=N fixes the galaxy. ?shot=start|play|end stages a screenshot
// scene, paints twice and raises window.__shotReady.
import { BEST_HAUL_KEY } from './tuning.js';
import { makeSeeded } from './seed.js';
import { buildGalaxy } from './galaxy.js';
import { ACTION, bindControls } from './keys.js';
import { createPainter, VIEW } from './paint.js';
import { stageScene } from './scenes.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('stage');
const announcer = document.getElementById('announcer');
let world = buildGalaxy(makeSeeded(seed));
const painter = createPainter(canvas, makeSeeded(seed ^ 0x51ed27a3));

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
    chart: () => world.chart(),
    land: (i) => world.land(i),
    dock: () => world.dock(),
    travel: (id) => world.jump(id),
    scan: () => world.chart(),
    survey: (i) => world.land(i),
    refuel: () => world.dock(),
    select: (id) => { world.game.cursor = id; },
  };
}
publishWorld();

function say(message) { announcer.textContent = message; }

if (shot) {
  const scene = stageScene(shot, world);
  let painted = 0;
  const paint = () => {
    painter.draw(world.game, scene.view, scene.best, 1200);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  let view = VIEW.title;
  let best = readBest();

  function noteFinish() {
    if (world.game.finished && view === VIEW.play) {
      view = VIEW.over;
      if (world.game.relics > best) { best = world.game.relics; storeBest(best); }
      say(world.game.victory ? 'Victory. All relics recovered.' : 'Game over. The ship is adrift.');
    }
  }
  function newGalaxy() {
    world = buildGalaxy(makeSeeded(Math.floor(Math.random() * 4294967296)));
    publishWorld();
    view = VIEW.play;
    say('A new galaxy charted.');
  }
  function stepCursor(dx, dy) {
    const { game } = world;
    const cur = game.systems[game.cursor];
    let pickId = game.cursor;
    let pickScore = Infinity;
    game.systems.forEach((s) => {
      if (s.id === game.cursor) return;
      const vx = s.x - cur.x;
      const vy = s.y - cur.y;
      if (dx !== 0 && Math.sign(vx) !== dx) return;
      if (dy !== 0 && Math.sign(vy) !== dy) return;
      const score = Math.hypot(vx, vy) + Math.abs(dx !== 0 ? vy : vx) * 1.5;
      if (score < pickScore) { pickScore = score; pickId = s.id; }
    });
    game.cursor = pickId;
  }
  function handleTap(cssX, cssY) {
    const p = painter.locate(cssX, cssY);
    if (view === VIEW.title) { view = VIEW.play; say('Launched.'); return; }
    if (view === VIEW.over) { newGalaxy(); return; }
    if (view === VIEW.paused) return;
    if (view !== VIEW.play) return;
    let hitId = -1;
    let hitDist = 34;
    world.game.systems.forEach((s) => {
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < hitDist) { hitDist = d; hitId = s.id; }
    });
    if (hitId >= 0) {
      if (hitId === world.game.cursor && hitId !== world.game.at) { world.jump(hitId); noteFinish(); }
      else world.game.cursor = hitId;
    }
  }

  const controls = bindControls(canvas, handleTap);

  function apply(action) {
    const { game } = world;
    if (view === VIEW.title) {
      if (action === ACTION.confirm) { view = VIEW.play; say('Launched. Choose a system and press Enter to jump.'); }
      return;
    }
    if (view === VIEW.over) {
      if (action === ACTION.restart || action === ACTION.confirm) newGalaxy();
      return;
    }
    if (action === ACTION.pause) {
      view = view === VIEW.paused ? VIEW.play : VIEW.paused;
      return;
    }
    if (view !== VIEW.play) return;
    if (action === ACTION.up) stepCursor(0, -1);
    else if (action === ACTION.down) stepCursor(0, 1);
    else if (action === ACTION.left) stepCursor(-1, 0);
    else if (action === ACTION.right) stepCursor(1, 0);
    else if (action === ACTION.confirm) { world.jump(game.cursor); noteFinish(); }
    else if (action === ACTION.chart) { world.chart(); noteFinish(); }
    else if (action === ACTION.dock) world.dock();
    else if (action === ACTION.land1) { world.land(0); noteFinish(); }
    else if (action === ACTION.land2) { world.land(1); noteFinish(); }
    else if (action === ACTION.land3) { world.land(2); noteFinish(); }
    else if (action === ACTION.restart) newGalaxy();
  }

  function tick(now) {
    requestAnimationFrame(tick);
    for (const action of controls.drain()) apply(action);
    painter.draw(world.game, view, best, now);
  }
  say('Starfall Drift. Press Enter to launch.');
  requestAnimationFrame(tick);
}
