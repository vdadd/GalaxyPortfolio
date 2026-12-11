/**
 * Seeded random numbers (the "mulberry32" algorithm). The same seed always gives
 * the same sequence, so layouts come out the same on every visit.
 * Each call returns a number from 0 up to (not including) 1, like Math.random().
 */
export function makeRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Noise3D = (x: number, y: number, z: number) => number;

/**
 * Ken Perlin's "improved noise" (2002): a smooth, endless 3D field of gentle bumps
 * that returns about -0.6 to 0.6 at any point. Space is cut into unit cubes; each cube
 * corner gets a pseudo-random slope (picked by shuffling 0-255 with our seeded
 * random), and points inside a cube blend their 8 corners' slopes smoothly.
 */
export function makeNoise3D(seed: number): Noise3D {
  const random = makeRandom(seed);
  const shuffled = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const p = new Uint8Array(512); // the shuffle twice in a row, so p[i + 1] never runs off the end
  for (let i = 0; i < 512; i++) p[i] = shuffled[i & 255];

  // Eases 0..1 so the blend has no visible seams at cube edges.
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const lerp = (a: number, b: number, t: number) => a + t * (b - a);
  // Turns a corner's hash into one of 12 slope directions, dotted with the offset (x, y, z).
  const grad = (hash: number, x: number, y: number, z: number) => {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  };

  return (x, y, z) => {
    // Which cube we're in, and where inside it (0..1 on each axis).
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const Z = Math.floor(z) & 255;
    x -= Math.floor(x);
    y -= Math.floor(y);
    z -= Math.floor(z);
    const u = fade(x);
    const v = fade(y);
    const w = fade(z);
    // Hash each of the cube's 8 corners.
    const A = p[X] + Y;
    const AA = p[A] + Z;
    const AB = p[A + 1] + Z;
    const B = p[X + 1] + Y;
    const BA = p[B] + Z;
    const BB = p[B + 1] + Z;
    // Blend the 8 corner values: first along x, then y, then z.
    return lerp(
      lerp(
        lerp(grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z), u),
        lerp(grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z), u),
        v,
      ),
      lerp(
        lerp(grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1), u),
        lerp(grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1), u),
        v,
      ),
      w,
    );
  };
}

/**
 * Fractal noise ("fBm", fractal Brownian motion): add up several layers ("octaves")
 * of the noise, each twice as detailed and half as strong as the one before. The
 * first octave makes the big shapes; later ones add smaller and smaller wiggles,
 * like real hills or the edge of a forest. Returns about -0.5 to 0.5, and half of
 * all points fall between -0.13 and 0.13.
 */
export function fbm(noise: Noise3D, x: number, y: number, z: number, octaves: number) {
  let total = 0;
  let strength = 1;
  let detail = 1;
  let maxTotal = 0;
  for (let o = 0; o < octaves; o++) {
    total += strength * noise(x * detail, y * detail, z * detail);
    maxTotal += strength;
    strength *= 0.5;
    detail *= 2;
  }
  return total / maxTotal;
}

// Building a noise field means shuffling a table, so each seed's field is built once.
const fields = new Map<number, Noise3D>();

/** The noise field for a seed, built the first time it's asked for. */
export function noiseField(seed: number) {
  let field = fields.get(seed);
  if (!field) {
    field = makeNoise3D(seed);
    fields.set(seed, field);
  }
  return field;
}
