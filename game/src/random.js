// Ridge Runner — deterministic randomness.
// Every random choice in the game comes from a seeded generator, so the
// terrain, trees and clouds are identical on every load.

// Mulberry32: small, fast, seedable PRNG.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Hash a pair of integer coordinates to a stable 0..1 value.
export function hash2(ix, iz, seed) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

// Smoothstep interpolation between 0 and 1.
export function smooth(t) {
  return t * t * (3 - 2 * t);
}

// Value noise: bilinear interpolation of hashed grid corners.
export function valueNoise(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  const u = smooth(fx);
  const v = smooth(fz);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// Fractal Brownian motion: layered value noise, 4 octaves.
export function fbm(x, z, seed) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    sum += amp * valueNoise(x * freq, z * freq, seed + i * 101);
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum; // roughly 0..1
}

// Pick a deterministic element from an array.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}
