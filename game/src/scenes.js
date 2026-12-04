// Staged scenes for the screenshots (?shot=start|play|end&seed=N). Each
// scene drives the real verbs — jump, chart, land — so a capture is always
// the game as it truly plays, never a mock-up.
import { VIEW } from './paint.js';

function closestRelicSystem(world) {
  const { game } = world;
  let bestId = -1;
  let bestDist = Infinity;
  game.systems.forEach((s) => {
    if (!s.planets.some((p) => p.relic && !p.claimed)) return;
    const d = Math.hypot(s.x - game.systems[game.at].x, s.y - game.systems[game.at].y);
    if (d < bestDist) { bestDist = d; bestId = s.id; }
  });
  return bestId;
}

function hopToDepot(world) {
  const { game } = world;
  const depot = game.systems.findIndex((s) => s.depot && s.id !== game.at);
  if (depot < 0 || world.jump(depot) !== 'ok') return false;
  world.dock();
  return true;
}

export function stageScene(name, world) {
  const { game } = world;
  if (name === 'play') {
    // One honest expedition leg: hop toward the nearest relic system
    // (via a depot if the direct jump is out of reach), chart and land.
    for (let hop = 0; hop < 4; hop += 1) {
      const target = closestRelicSystem(world);
      if (target < 0 || target === game.at) break;
      if (world.jump(target) !== 'ok') {
        if (!hopToDepot(world)) {
          // Stranded where we are: chart the local system anyway, so the
          // mid-game shot still shows a surveyed panel and a live log.
          world.chart();
          break;
        }
        continue;
      }
      world.chart();
      const idx = game.systems[game.at].planets.findIndex((p) => p.relic);
      world.land(idx >= 0 ? idx : 0);
      break;
    }
    game.cursor = game.at;
    return { view: VIEW.play, best: 0 };
  }
  if (name === 'end') {
    // Play a full winning run with the real verbs, however many hops it
    // takes, then let the victory veil speak for itself.
    for (let hop = 0; hop < 40 && !game.finished; hop += 1) {
      const here = game.systems[game.at];
      const local = here.planets.findIndex((p) => p.relic && !p.claimed);
      if (local >= 0) {
        if (!here.charted) world.chart();
        world.land(local);
        continue;
      }
      const target = closestRelicSystem(world);
      if (target < 0) break;
      if (world.jump(target) !== 'ok' && !hopToDepot(world)) break;
    }
    return { view: VIEW.over, best: game.relics };
  }
  return { view: VIEW.title, best: 0 };
}
