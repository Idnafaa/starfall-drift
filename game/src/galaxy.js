// The galaxy and the ship: pure rules, no canvas, no browser. A seeded
// chart of sixteen systems is grown on a jittered grid; the player hops
// between them, charts them, probes them with deep scans, lands on their
// planets and hauls lost relics home. Some systems sit inside nebulae,
// and a nebula drags an extra fuel off any ship that flies into it. The
// game is turn based, so every verb returns a short result code and
// appends a line to the ship's log.
import { CHART, LOG_KEEP, SHIP_STATS } from './tuning.js';
import { between, nextInt, pickOne, shuffled } from './seed.js';

const OPENERS = ['Ash', 'Bel', 'Cor', 'Del', 'Esk', 'Fal', 'Gor', 'Hal', 'Isk', 'Jor', 'Kal', 'Lun', 'Mor', 'Nes', 'Obr', 'Pel'];
const ENDINGS = ['a', 'e', 'i', 'o', 'u', 'ar', 'en', 'is', 'or', 'um', 'ax', 'eth'];
const GREEK = ['Alpha', 'Beta', 'Gamma'];
const KINDS = [
  { type: 'ash', label: 'Ash world', color: '#d8c9a8', find: 'Grey dunes shift under a sky full of falling cinders.' },
  { type: 'coral', label: 'Coral world', color: '#ff7d9c', find: 'Reefs of living crystal sing when the wind crosses them.' },
  { type: 'storm', label: 'Storm world', color: '#8fb7ff', find: 'Lightning walks the cloud-tops in slow, bright rivers.' },
  { type: 'frost', label: 'Frost world', color: '#cfeeff', find: 'Frozen seas groan beneath a thin skin of blue ice.' },
  { type: 'ember', label: 'Ember world', color: '#ff9a4d', find: 'The ground glows faintly where old lava sleeps.' },
  { type: 'hollow', label: 'Hollow world', color: '#b9a7ff', find: 'Cave mouths breathe cold air from deep below.' },
  { type: 'mire', label: 'Mire world', color: '#7fc98a', find: 'Bioluminescent spores drift over black, still water.' },
  { type: 'crystal', label: 'Crystal world', color: '#ffe9a8', find: 'Shard forests chime softly in the thin wind.' },
];
const ODDITIES = [
  { line: 'A derelict freighter offers its manifest. +8 data.', data: 8, hull: 0, fuel: 0 },
  { line: 'Gravel storm peppers the hull plates.', data: 0, hull: -8, fuel: 0 },
  { line: 'You ride a solar gust and save fuel. +8 fuel.', data: 0, hull: 0, fuel: 8 },
  { line: 'A lone buoy broadcasts a star atlas. +12 data.', data: 12, hull: 0, fuel: 0 },
  { line: 'Radiation flares scorch the outer shielding.', data: 0, hull: -7, fuel: 0 },
  { line: 'A frozen comet yields drinkable ice. +5 fuel, +3 data.', data: 3, hull: 0, fuel: 5 },
  { line: 'Ghost signals play a lullaby on the comms. +4 data.', data: 4, hull: 0, fuel: 0 },
];

export const RESULT = {
  ok: 'ok',
  dry: 'no-fuel',
  samePlace: 'same',
  uncharted: 'uncharted',
  already: 'done',
  barren: 'nothing',
};

export function travelCost(from, to) {
  const dist = Math.hypot(from.x - to.x, from.y - to.y);
  let price = Math.max(2, Math.ceil(dist * SHIP_STATS.burnPerPixel));
  if (to.nebula) price += SHIP_STATS.nebulaSurcharge;
  return price;
}

export function buildGalaxy(rng) {
  const cols = 4;
  const rows = 4;
  const cellW = (CHART.right - CHART.left) / cols;
  const cellH = (CHART.bottom - CHART.top) / rows;
  const spots = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const cx = CHART.left + col * cellW + cellW / 2 + between(rng, -52, 52);
      const cy = CHART.top + row * cellH + cellH / 2 + between(rng, -26, 26);
      spots.push({ x: Math.round(cx), y: Math.round(cy) });
    }
  }
  // Home is the westernmost system; depots land on a fixed rhythm so a
  // limping ship is never far from fuel; nebulae drift in at random and
  // cost an extra fuel to enter.
  spots.sort((a, b) => a.x - b.x);
  const usedNames = new Set();
  spots.forEach((s, i) => {
    let name = pickOne(rng, OPENERS) + pickOne(rng, ENDINGS);
    while (usedNames.has(name)) name = pickOne(rng, OPENERS) + pickOne(rng, ENDINGS);
    usedNames.add(name);
    s.id = i;
    s.name = name;
    s.home = i === 0;
    s.depot = i % 5 === 3;
    s.nebula = !s.home && !s.depot && rng() < CHART.nebulaChance;
    s.charted = s.home;
    s.seen = s.home;
    s.probed = false;
    s.relicGone = false;
    const roll = rng();
    const count = roll < 0.35 ? 1 : roll < 0.7 ? 2 : 3;
    s.planets = [];
    for (let p = 0; p < count; p += 1) {
      const kind = pickOne(rng, KINDS);
      s.planets.push({
        ...kind,
        name: `${name} ${GREEK[p]}`,
        size: between(rng, 12, 24),
        landed: false,
        relic: false,
        claimed: false,
      });
    }
  });
  // Relics sleep on planets of the far half, shuffled so no two seeds
  // hide them in the same pattern; home and its nearest neighbours stay
  // clean, so the player has to cross the chart to find them.
  const far = shuffled(rng, spots.slice(4));
  for (let n = 0; n < CHART.relicSystems && n < far.length; n += 1) {
    const host = far[n];
    host.planets[Math.floor(rng() * host.planets.length)].relic = true;
  }

  const game = {
    systems: spots,
    at: 0,
    cursor: 0,
    fuel: SHIP_STATS.fuelAtLaunch,
    hull: SHIP_STATS.hullCapacity,
    data: 0,
    relics: 0,
    hops: 0,
    finished: false,
    victory: false,
    log: ['Chart plotted. Six relic echoes hide somewhere in the far systems.'],
  };

  function note(line) {
    game.log.push(line);
    if (game.log.length > LOG_KEEP) game.log.shift();
  }

  function settle() {
    if (game.relics >= CHART.relicsToWin) {
      game.finished = true;
      game.victory = true;
      note('The set is complete — five relics hum in the hold.');
    } else if (game.hull <= 0) {
      game.finished = true;
      note('Hull failure. The Drift keeps the ship now.');
    } else if (game.fuel <= 0 && !spots[game.at].depot) {
      game.finished = true;
      note('Tanks empty and no depot here. Adrift.');
    }
  }

  function jump(id) {
    if (game.finished || id === game.at) return RESULT.samePlace;
    const dest = spots[id];
    const price = travelCost(spots[game.at], dest);
    if (price > game.fuel) {
      note(`Not enough fuel for ${dest.name} (needs ${price}).`);
      return RESULT.dry;
    }
    game.fuel -= price;
    game.at = id;
    game.cursor = id;
    game.hops += 1;
    if (!dest.seen) {
      dest.seen = true;
      game.data += 2;
      note(`First arrival at ${dest.name}. +2 data.`);
    } else {
      note(`Jumped to ${dest.name}. -${price} fuel${dest.nebula ? ' (nebula drag +1)' : ''}.`);
    }
    if (rng() < CHART.anomalyChance) {
      const odd = pickOne(rng, ODDITIES);
      game.data = Math.max(0, game.data + odd.data);
      game.hull = Math.max(0, game.hull + odd.hull);
      game.fuel = Math.min(SHIP_STATS.fuelCapacity, game.fuel + odd.fuel);
      note(`Anomaly: ${odd.line}`);
    }
    settle();
    return RESULT.ok;
  }

  function chart() {
    if (game.finished) return RESULT.already;
    const here = spots[game.at];
    if (here.charted) return RESULT.already;
    if (game.fuel < SHIP_STATS.chartCost) {
      note('Charting needs 3 fuel.');
      return RESULT.dry;
    }
    game.fuel -= SHIP_STATS.chartCost;
    here.charted = true;
    const echo = here.planets.some((p) => p.relic && !p.claimed);
    note(echo
      ? `Chart of ${here.name}: a relic signature hums below.`
      : `Chart of ${here.name}: ${here.planets.length} planet(s), no relic.`);
    settle();
    return RESULT.ok;
  }

  function deepScan() {
    if (game.finished) return RESULT.already;
    const here = spots[game.at];
    if (here.charted || here.probed) return RESULT.already;
    if (game.fuel < SHIP_STATS.deepScanCost) {
      note('A deep scan needs 4 fuel.');
      return RESULT.dry;
    }
    game.fuel -= SHIP_STATS.deepScanCost;
    here.probed = true;
    const echo = here.planets.some((p) => p.relic && !p.claimed);
    note(echo
      ? `Deep scan of ${here.name}: a relic echo pulses below the clouds.`
      : `Deep scan of ${here.name}: quiet. No relic echo.`);
    settle();
    return RESULT.ok;
  }

  function land(planetIndex) {
    if (game.finished) return RESULT.already;
    const here = spots[game.at];
    if (!here.charted) return RESULT.uncharted;
    const planet = here.planets[planetIndex];
    if (!planet || planet.landed) return RESULT.already;
    planet.landed = true;
    game.hops += 1;
    if (planet.relic && !planet.claimed) {
      planet.claimed = true;
      here.relicGone = true;
      game.relics += 1;
      game.data += 5;
      note(`Relic recovered on ${planet.name}! (${game.relics}/${CHART.relicsToWin}) +5 data.`);
    } else {
      const gain = 2 + nextInt(rng, 4);
      game.data += gain;
      note(`Surveyed ${planet.name} — ${planet.find} +${gain} data.`);
    }
    settle();
    return RESULT.ok;
  }

  function dock() {
    if (game.finished) return RESULT.already;
    const here = spots[game.at];
    if (!here.depot) return RESULT.barren;
    if (game.fuel >= SHIP_STATS.fuelCapacity) return RESULT.already;
    game.fuel = SHIP_STATS.fuelCapacity;
    note(`Refuelled at the ${here.name} depot. Tanks full.`);
    return RESULT.ok;
  }

  return { game, jump, chart, deepScan, land, dock, note };
}
