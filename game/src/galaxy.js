// The galaxy and the ship: pure rules, no canvas, no browser. A seeded
// chart of fifteen systems is grown once; the player hops between them,
// charts them, lands on their planets and hauls lost relics home. The
// game is turn based, so every verb just returns a short result code and
// appends a line to the ship's log.
import { CHART, LOG_KEEP, SHIP_STATS } from './tuning.js';
import { between, nextInt, pickOne } from './seed.js';

const FIRST = ['Dra', 'Kel', 'Thal', 'Osk', 'Vey', 'Ryn', 'Cael', 'Ily', 'Bex', 'Nor', 'Zha', 'Umb', 'Syl', 'Tor', 'Wen'];
const SECOND = ['ara', 'eth', 'on', 'ia', 'yx', 'or', 'en', 'iel', 'ath', 'ova', 'il', 'um'];
const ROMAN = ['I', 'II', 'III'];
const WORLDS = [
  { type: 'lava', label: 'Lava world', color: '#ff8a5c' },
  { type: 'tide', label: 'Tide world', color: '#4fa8ff' },
  { type: 'jungle', label: 'Jungle world', color: '#6fe08a' },
  { type: 'dust', label: 'Dust world', color: '#c9b48f' },
  { type: 'prism', label: 'Prism world', color: '#c99aff' },
  { type: 'glacier', label: 'Glacier world', color: '#bfe9ff' },
];
const HAZARDS = [
  { line: 'A drifting beacon hums an old survey song. +6 data.', data: 6, hull: 0, fuel: 0 },
  { line: 'Micrometeorites rake the bow on the way in.', data: 0, hull: -9, fuel: 0 },
  { line: 'You skim a comet tail and top up the tanks.', data: 0, hull: 0, fuel: 10 },
  { line: 'A silent wreck gives up its charts. +10 data.', data: 10, hull: 0, fuel: 0 },
  { line: 'Solar weather batters the shields.', data: 0, hull: -6, fuel: 0 },
  { line: 'An unlisted cache floats in the dark. +4 data, +6 fuel.', data: 4, hull: 0, fuel: 6 },
];

export const RESULT = {
  ok: 'ok',
  dry: 'no-fuel',
  samePlace: 'same',
  uncharted: 'uncharted',
  already: 'done',
  barren: 'nothing',
};

export function jumpFuel(from, to) {
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  return Math.max(2, Math.ceil(Math.hypot(dx, dy) * SHIP_STATS.burnPerPixel));
}

export function buildGalaxy(rng) {
  const spots = [];
  let tries = 0;
  while (spots.length < CHART.systemCount && tries < 5000) {
    tries += 1;
    const x = between(rng, CHART.edgeX, 1280 - CHART.edgeX - 330);
    const y = between(rng, CHART.topY, 720 - CHART.bottomY);
    if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < CHART.minSpacing)) continue;
    spots.push({ x, y });
  }
  // Home is the westernmost system; depots are spread by index so a
  // limping ship is never more than a couple of hops from fuel.
  spots.sort((a, b) => a.x - b.x);
  const taken = new Set();
  spots.forEach((s, i) => {
    let name = pickOne(rng, FIRST) + pickOne(rng, SECOND);
    while (taken.has(name)) name = pickOne(rng, FIRST) + pickOne(rng, SECOND);
    taken.add(name);
    s.id = i;
    s.name = name;
    s.depot = i % 4 === 2;
    s.home = i === 0;
    s.charted = s.home;
    s.seen = s.home;
    s.relicGone = false;
    const count = 1 + nextInt(rng, 3);
    s.planets = [];
    for (let p = 0; p < count; p += 1) {
      const base = pickOne(rng, WORLDS);
      s.planets.push({ ...base, name: `${name} ${ROMAN[p]}`, size: between(rng, 13, 26), landed: false, relic: false, claimed: false });
    }
  });
  // Relics hide on planets of the far systems, so the player has to cross
  // the chart; home and its neighbour stay clean.
  const far = spots.slice(3);
  for (let n = 0; n < CHART.relicSystems && n < far.length; n += 1) {
    const host = far[Math.floor((n * far.length) / CHART.relicSystems)];
    const planet = host.planets[Math.floor(rng() * host.planets.length)];
    planet.relic = true;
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
    log: ['Chart plotted. Five lost relics wait in the far systems.'],
  };

  function note(line) {
    game.log.push(line);
    if (game.log.length > LOG_KEEP) game.log.shift();
  }

  function settle() {
    if (game.relics >= CHART.relicsToWin) {
      game.finished = true;
      game.victory = true;
      note('The set is complete. The Drift remembers your name.');
    } else if (game.hull <= 0) {
      game.finished = true;
      note('Hull breached. The ship goes dark among the stars.');
    } else if (game.fuel <= 0 && !spots[game.at].depot) {
      game.finished = true;
      note('Tanks dry with no depot in reach. Adrift.');
    }
  }

  function jump(id) {
    if (game.finished || id === game.at) return RESULT.samePlace;
    const dest = spots[id];
    const price = jumpFuel(spots[game.at], dest);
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
      note(`Jumped to ${dest.name}. -${price} fuel.`);
    }
    if (rng() < CHART.anomalyChance) {
      const h = pickOne(rng, HAZARDS);
      game.data = Math.max(0, game.data + h.data);
      game.hull = Math.max(0, game.hull + h.hull);
      game.fuel = Math.min(SHIP_STATS.fuelCapacity, game.fuel + h.fuel);
      note(`Anomaly: ${h.line}`);
    }
    settle();
    return RESULT.ok;
  }

  function chart() {
    if (game.finished) return RESULT.already;
    const here = spots[game.at];
    if (here.charted) return RESULT.already;
    if (game.fuel < SHIP_STATS.chartCost) {
      note('Charting needs 2 fuel.');
      return RESULT.dry;
    }
    game.fuel -= SHIP_STATS.chartCost;
    here.charted = true;
    const relicHere = here.planets.some((p) => p.relic && !p.claimed);
    note(relicHere
      ? `Scan of ${here.name}: a relic signature hums below.`
      : `Scan of ${here.name}: ${here.planets.length} planet(s), no relic.`);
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
      note(`Surveyed ${planet.name}, a ${planet.label.toLowerCase()}. +${gain} data.`);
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
    note(`Docked at ${here.name} depot. Tanks full.`);
    return RESULT.ok;
  }

  return { game, jump, chart, land, dock, note };
}
