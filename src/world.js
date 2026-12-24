// The planet itself: its hills, seas, paths and where everything stands. No rendering here.
// Positions are unit vectors ("dir") plus a height above the planet's radius.
import { Vector3 } from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;

export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Gradient noise in 3D, about -1..1
function makeNoise(rnd) {
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const P = new Uint8Array(512).map((_, i) => p[i & 255]);
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const g = (h, x, y, z) => {
    h &= 15;
    const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return (h & 1 ? -u : u) + (h & 2 ? -v : v);
  };
  const noise = (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X; y -= Y; z -= Z;
    const u = f(x), v = f(y), w = f(z), i = X & 255, j = Y & 255, k = Z & 255;
    const A = P[i] + j, AA = P[A] + k, AB = P[A + 1] + k, B = P[i + 1] + j, BA = P[B] + k, BB = P[B + 1] + k;
    return mix(
      mix(mix(g(P[AA], x, y, z), g(P[BA], x - 1, y, z), u), mix(g(P[AB], x, y - 1, z), g(P[BB], x - 1, y - 1, z), u), v),
      mix(mix(g(P[AA + 1], x, y, z - 1), g(P[BA + 1], x - 1, y, z - 1), u), mix(g(P[AB + 1], x, y - 1, z - 1), g(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  };
  return (d, s, oct = 4) => {
    let v = 0, a = 1, n = 0;
    for (let i = 0; i < oct; i++) { v += a * noise(d.x * s + 31.7, d.y * s + 11.3, d.z * s + 57.1); n += a; a *= 0.5; s *= 2.03; }
    return (v / n) * 1.5;
  };
}

/** Any two unit vectors at right angles to a direction. */
export function tangents(dir, t = new Vector3(), b = new Vector3()) {
  t.set(0, 1, 0);
  if (Math.abs(dir.y) > 0.9) t.set(1, 0, 0);
  t.addScaledVector(dir, -t.dot(dir)).normalize();
  b.crossVectors(dir, t);
  return [t, b];
}

/** Walk `dist` world units from `dir` toward tangent `t` on a sphere of radius r. */
export const offset = (dir, t, dist, r) => dir.clone().multiplyScalar(Math.cos(dist / r)).addScaledVector(t, Math.sin(dist / r)).normalize();

const SITES = [ // where, how high, how wide the level ground is
  ['camp', [0, 1, 0], 0.55, 2.3],
  ['house', [1, 0.12, 0.2], 0.7, 2.0],
  ['stones', [-0.2, 0.1, 1], 0.75, 2.1],
  ['mill', [-1, 0.05, -0.15], 1.1, 1.7],
  ['light', [0.25, -0.35, -1], 0.75, 1.3],
  ['peak', [-0.15, -1, 0.25], 0, 0],
];
const TRAILS = [['camp', 'house'], ['camp', 'stones'], ['camp', 'mill'], ['house', 'light'], ['stones', 'peak'], ['mill', 'peak']];
export const STAR_COUNT = 12;

export class World {
  constructor({ seed = 1, radius = 12, sea = 0, trees = 1, flowers = 1, grass = 1 } = {}) {
    this.seed = seed; this.radius = radius; this.sea = sea;
    const rnd = random(seed * 7919);
    this.noise = makeNoise(rnd);
    // turn the whole arrangement at random, then nudge each site
    const axis = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), turn = rnd() * 6.283;
    this.sites = {};
    for (const [name, at, h, flat] of SITES) {
      const dir = new Vector3(...at).normalize().add(new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.3)).normalize().applyAxisAngle(axis, turn);
      this.sites[name] = { name, dir, h, flat };
    }
    this.trails = TRAILS.map(([a, b]) => {
      const A = this.sites[a].dir, B = this.sites[b].dir, n = new Vector3().crossVectors(A, B).normalize();
      return { a: A, b: B, n, ea: new Vector3().crossVectors(n, A), eb: new Vector3().crossVectors(B, n) };
    });
    this.scatter(random(seed * 104729), { trees, flowers, grass });
    this.placeStars(random(seed * 1299709));
  }

  /** Distance in world units from the nearest trail. */
  trail(d) {
    let best = 9;
    for (const t of this.trails) if (d.dot(t.ea) > 0 && d.dot(t.eb) > 0) best = Math.min(best, Math.abs(Math.asin(clamp(d.dot(t.n), -1, 1))) * this.radius);
    return best;
  }

  height(d) {
    const R = this.radius, n = this.noise;
    let h = n(d, 1.5, 4) * 2.1 + 0.42 + n(d, 5.5, 2) * 0.16;
    if (h > 1) h = 1 + (h - 1) * 1.35; // hills grow, plains stay calm
    const peak = Math.acos(clamp(d.dot(this.sites.peak.dir), -1, 1)) * R;
    if (peak < 7) { const m = Math.exp(-((peak / 2.7) ** 2)); h = Math.max(h, 0.35 * smooth(7, 4, peak) + h * smooth(3, 7, peak)) + m * (3.5 + n(d, 6, 3) * 0.9); }
    const wander = this.trail(d) + n(d, 7, 1) * 0.35, bank = smooth(1.5, 0.55, wander);
    if (bank > 0) h = mix(h, Math.max(h, 0.34), bank);
    for (const k in this.sites) {
      const s = this.sites[k]; if (!s.flat) continue;
      const a = Math.acos(clamp(d.dot(s.dir), -1, 1)) * R;
      if (k === 'light' && a < 5.5) h = mix(h, Math.min(h, -0.75), smooth(5.5, 3.8, a) * (1 - bank)); // the lighthouse gets a headland
      if (a < s.flat + 1.6) h = mix(h, s.h, smooth(s.flat + 1.6, s.flat, a));
    }
    return h;
  }

  /** How the ground looks at a spot: weights 0..1. `slope` is 1 on the flat. */
  ground(d, h = this.height(d), slope = 1) {
    const lift = h - this.sea, damp = this.noise(d, 2.6, 2);
    const path = smooth(0.55, 0.3, this.trail(d) + this.noise(d, 7, 1) * 0.35) * smooth(3.4, 2.6, h);
    return {
      sand: smooth(0.34, 0.14, lift + this.noise(d, 6, 1) * 0.1),
      rock: Math.max(smooth(0.8, 0.62, slope), smooth(1.9, 2.5, h + damp * 0.4)),
      snow: smooth(2.75, 3.1, h + this.noise(d, 5, 2) * 0.35),
      path, damp,
    };
  }

  scatter(rnd, { trees, flowers, grass }) {
    const R = this.radius, area = 4 * Math.PI * R * R, out = this.props = { oak: [], pine: [], palm: [], bush: [], rock: [], shroom: [], flower: [], grass: [] };
    const clear = (d, pad) => Object.values(this.sites).every((s) => !s.flat || Math.acos(clamp(d.dot(s.dir), -1, 1)) * R > s.flat + pad);
    const spiral = (count, visit) => {
      for (let i = 0; i < count; i++) {
        const y = 1 - (2 * (i + 0.5)) / count, a = i * 2.399963, q = Math.sqrt(1 - y * y), j = 1.6 / Math.sqrt(count);
        visit(new Vector3(Math.cos(a) * q + (rnd() - 0.5) * j, y + (rnd() - 0.5) * j, Math.sin(a) * q + (rnd() - 0.5) * j).normalize());
      }
    };
    const put = (kind, dir, h, size, r = 0, top = 0) => out[kind].push({ kind, dir, h: h - 0.03, size, yaw: rnd() * 6.283, tint: rnd(), r: r * size, top: top * size });
    spiral(Math.round(area * 0.5), (d) => {
      const h = this.height(d), g = this.ground(d, h), lift = h - this.sea, chance = rnd(), size = 0.75 + rnd() * 0.5;
      if (lift < 0.12 || !clear(d, 0.7) || this.trail(d) < 0.95) return;
      if (g.sand > 0.55) { if (chance < 0.13 * trees) put('palm', d, h, size, 0.14, 9); return; }
      if (g.snow > 0.3) return;
      const wood = smooth(-0.25, 0.45, g.damp) * trees;
      if (h > 1.05 || g.rock > 0.3) { if (h < 2.5 && chance < 0.24 * trees + wood * 0.3) put('pine', d, h, size, 0.16, 9); else if (chance > 0.9) put('rock', d, h, size, 0.42, 0.45); }
      else if (chance < wood * 0.52) put(g.damp > 0.42 ? 'pine' : 'oak', d, h, size, 0.17, 9);
      else if (chance > 0.95) put('rock', d, h, size, 0.42, 0.45);
      else if (chance > 0.88) put('bush', d, h, size, 0.2, 0.5);
      else if (chance > 0.855) put('shroom', d, h, size, 0.5, 0.72);
    });
    // small planets still need a few mushrooms to bounce on
    for (let i = 0; out.shroom.length < 5 && i < 900; i++) {
      const d = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), h = this.height(d);
      if (h - this.sea > 0.2 && h < 1.8 && clear(d, 0.7) && this.trail(d) > 0.8 && out.shroom.every((p) => p.dir.angleTo(d) * R > 2)) put('shroom', d, h, 1, 0.5, 0.72);
    }
    const small = (kind, density, minimum, rule) => spiral(Math.round(area * density), (d) => {
      const h = this.height(d), g = this.ground(d, h);
      if (h - this.sea > minimum && h < 2.4 && g.sand < 0.4 && g.path < 0.2 && g.rock < 0.5 && clear(d, -0.9) && rule(g)) put(kind, d, h, 0.7 + rnd() * 0.6);
    });
    small('grass', 9 * grass, 0.2, (g) => rnd() < 0.55 + g.damp);
    small('flower', 1.5 * flowers, 0.25, (g) => rnd() < 0.35 - g.damp * 0.9);
    this.solids = [...out.oak, ...out.pine, ...out.palm, ...out.rock, ...out.shroom, ...out.bush].filter((p) => p.kind !== 'bush' || p.r);
    const solid = (name, r, top, x = 0, z = 0) => { const s = this.sites[name], [t, b] = tangents(s.dir); this.solids.push({ kind: name, dir: offset(offset(s.dir, t, x, R), b, z, R), h: s.h, r, top }); };
    solid('camp', 0.36, 0.3); solid('camp', 0.8, 1.2, -1.55, -0.2); for (const x of [-0.25, 0.15, 0.55]) solid('camp', 0.14, 0.22, x, 0.95);
    solid('house', 1.0, 9); solid('mill', 0.72, 9); solid('light', 0.6, 9);
    // seven standing stones, each with a note
    this.chimes = Array.from({ length: 7 }, (_, i) => {
      const s = this.sites.stones, [t, b] = tangents(s.dir), a = (i / 7) * Math.PI * 2;
      const dir = offset(s.dir, t.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)).normalize(), 1.7, R);
      const c = { kind: 'chime', note: i, dir, h: s.h, r: 0.2, top: 0.8 + (i % 3) * 0.18, yaw: a, size: 1 };
      this.solids.push(c); return c;
    });
  }

  placeStars(rnd) {
    const R = this.radius, near = (site, x, z) => { const [t, b] = tangents(site.dir); return offset(offset(site.dir, t, x, R), b, z, R); };
    const S = this.sites, stars = [near(S.camp, 1.5, 1.7), S.stones.dir.clone(), near(S.house, -1.6, 0.3), near(S.mill, 0.2, -1.3), near(S.light, 0.9, 0.6), S.peak.dir.clone()].map((dir) => ({ dir, up: 0.6 }));
    const shrooms = this.props.shroom.slice().sort((a, b) => a.tint - b.tint);
    for (const p of shrooms) { if (stars.length >= 9) break; if (stars.every((s) => s.dir.angleTo(p.dir) > 0.4)) stars.push({ dir: p.dir.clone(), up: 3.1 }); }
    for (let tries = 0; stars.length < STAR_COUNT; tries++) {
      const d = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), gap = 0.55 - tries * 0.002;
      if ((this.height(d) - this.sea > 0.25 || tries > 400) && stars.every((s) => s.dir.angleTo(d) > gap) && !this.solids.some((p) => p.dir.angleTo(d) * R < p.r + 0.4)) stars.push({ dir: d, up: 0.6 });
    }
    this.stars = stars.map((s, i) => ({ ...s, note: i, h: Math.max(this.height(s.dir), this.sea) + s.up }));
  }
}
