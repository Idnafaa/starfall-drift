// Staged scenes for the screenshots (?shot=start|play|end&seed=N). Each
// scene drives the real verbs — jump, deep scan, chart, land — so a
// capture is always the game as it truly plays, never a mock-up.
import { VIEW } from './paint.js';

function nearestRelic(world) {
  const { game } = world;
  const here = game.systems[game.at];
  let bestId = -1;
  let bestDist = Infinity;
  for (const s of game.systems) {
    if (!s.planets.some((p) => p.relic && !p.claimed)) continue;
    const d = Math.hypot(s.x - here.x, s.y - here.y);
    if (d < bestDist) { bestDist = d; bestId = s.id; }
  }
  return bestId;
}

function refuelStop(world) {
  const { game } = world;
  const depot = game.systems.findIndex((s) => s.depot && s.id !== game.at);
  if (depot < 0 || world.jump(depot) !== 'ok') return false;
  world.dock();
  return true;
}

function workSystem(world) {
  // Probe first when the tanks allow it, then chart, then land on the
  // relic world if there is one — otherwise survey the first planet.
  const { game } = world;
  const here = game.systems[game.at];
  if (!here.charted && game.fuel > 40) world.deepScan();
  if (!here.charted) world.chart();
  const relicIdx = here.planets.findIndex((p) => p.relic && !p.claimed);
  world.land(relicIdx >= 0 ? relicIdx : 0);
}

export function stageScene(name, world) {
  const { game } = world;
  if (name === 'play') {
    // One honest expedition leg: hop toward the nearest relic system
    // (via a depot if the direct jump is out of reach), probe, chart
    // and land.
    for (let leg = 0; leg < 5; leg += 1) {
      const target = nearestRelic(world);
      if (target < 0 || target === game.at) break;
      if (world.jump(target) !== 'ok') {
        if (!refuelStop(world)) {
          // Stranded where we are: chart the local system anyway, so the
          // mid-game shot still shows a surveyed panel and a live log.
          world.chart();
          break;
        }
        continue;
      }
      workSystem(world);
      break;
    }
    game.cursor = game.at;
    return { view: VIEW.play, best: 0 };
  }
  if (name === 'end') {
    // Play a full winning run with the real verbs, however many hops it
    // takes, then let the victory veil speak for itself.
    for (let leg = 0; leg < 48 && !game.finished; leg += 1) {
      const here = game.systems[game.at];
      const local = here.planets.findIndex((p) => p.relic && !p.claimed);
      if (local >= 0) {
        const before = game.relics;
        workSystem(world);
        if (game.relics === before && !refuelStop(world)) break;
        continue;
      }
      const target = nearestRelic(world);
      if (target < 0) break;
      if (world.jump(target) !== 'ok' && !refuelStop(world)) break;
    }
    return { view: VIEW.over, best: game.relics };
  }
  return { view: VIEW.title, best: 0 };
}
