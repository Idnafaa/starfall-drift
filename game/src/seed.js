// Deterministic randomness for the galaxy: one seed always grows the
// same chart, which keeps screenshots, bug reports and replays stable.
// This is an sfc32 generator — small, fast, and plenty random enough
// for placing stars and rolling anomalies.

export function makeSeeded(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  let b = (a ^ 0x85ebca6b) >>> 0;
  let c = (b ^ 0xc2b2ae35) >>> 0;
  let d = (c ^ 0x27d4eb2f) >>> 0;
  return function next() {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    const t = ((a + b) | 0) + d | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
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
  const pool = list.slice();
  const out = [];
  while (pool.length > 0) {
    out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  return out;
}
