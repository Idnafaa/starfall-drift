// Deterministic randomness for the galaxy: one seed always grows the
// same chart, which keeps screenshots, bug reports and replays stable.
// This is a mulberry32 generator — small, fast, and plenty random enough
// for placing stars and rolling anomalies.

export function makeSeeded(seed) {
  let a = (seed >>> 0) || 0x12345678;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function nextInt(rng, max) {
  return Math.floor(rng() * max);
}

export function pickOne(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function between(rng, low, high) {
  return low + rng() * (high - low);
}

export function shuffled(rng, list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
