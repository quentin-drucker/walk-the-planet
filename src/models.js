// Everything that stands on the planet, built from code in three families:
// "leaf" has real foliage, "blob" is soft and rounded, "facet" is folded from flat faces.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { slot } from './looks.js';
import { random } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

/** Collects painted parts and merges them into one geometry. */
export class Parts {
  constructor() { this.list = []; }
  /** at: [x,y,z], turn: [x,y,z], size: number or [x,y,z]; sway may be a function of the vertex. */
  add(geo, paint, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, sway = 0, glow = 0, gloss = 0, quat } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    M.compose(V(...at), quat ?? Q.setFromEuler(E.set(...turn)), Array.isArray(size) ? V(...size) : V(size, size, size));
    g.applyMatrix4(M);
    const n = g.attributes.position.count, pal = new Float32Array(n).fill(slot(paint)), fx = new Float32Array(n * 3), p = g.attributes.position, v = V();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); fx[i * 3] = typeof sway === 'function' ? sway(v) : sway; fx[i * 3 + 1] = glow; fx[i * 3 + 2] = gloss; }
    g.setAttribute('aPal', new THREE.BufferAttribute(pal, 1)); g.setAttribute('aFx', new THREE.BufferAttribute(fx, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'aPal', 'aFx'].includes(k)) g.deleteAttribute(k);
    this.list.push(g); return this;
  }
  done() { const g = mergeGeometries(this.list); this.list.forEach((x) => x.dispose()); g.computeBoundingSphere(); return g; }
}

const wobble = (geo, amount, seed, freq = 2.3) => { // soft lumps, the same for vertices that share a place
  const p = geo.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + amount * (Math.sin(v.x * freq + seed) * Math.sin(v.y * freq * 1.3 + seed * 2.1) + 0.6 * Math.sin(v.z * freq * 1.9 + seed * 3.7)); p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  return geo;
};
const smoothNormals = (geo) => { // average normals of vertices that share a place
  const p = geo.attributes.position, sums = new Map(), key = (i) => `${Math.round(p.getX(i) * 1e3)},${Math.round(p.getY(i) * 1e3)},${Math.round(p.getZ(i) * 1e3)}`;
  geo.computeVertexNormals(); const n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) { const k = key(i), s = sums.get(k) ?? sums.set(k, V()).get(k); s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i); }
  for (let i = 0; i < p.count; i++) { const s = V().copy(sums.get(key(i))).normalize(); n.setXYZ(i, s.x, s.y, s.z); }
  return geo;
};
export const lump = (family, seed, amount = 0.1) => (family === 'facet' ? wobble(new THREE.IcosahedronGeometry(1, 1), amount * 0.8, seed) : smoothNormals(wobble(new THREE.IcosahedronGeometry(1, 4), amount, seed)));
export const box = (family, w, h, d, r = 0.05) => (family === 'facet' ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)));
export const round = (family, many = 18, few = 6) => (family === 'facet' ? few : many);
export const lathe = (family, pts, many, few) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), round(family, many, few));

/** A cluster of leaves drawn once and used on every card: broad leaves on the left half, needles on the right. */
export function leafTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), rnd = random(4); g.fillStyle = '#fff';
  for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 92, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, s = 15 + rnd() * 12; g.save(); g.translate(x, y); g.rotate(a + (rnd() - 0.5) * 1.6); g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.72, s, 0); g.quadraticCurveTo(0, s * 0.72, -s, 0); g.fill(); g.restore(); }
  g.strokeStyle = '#fff'; g.lineCap = 'round';
  for (let k = 0; k < 5; k++) { const a = -1.571 + (k - 2) * 0.5, L = 190 - Math.abs(k - 2) * 22, bx = 384, by = 236; g.lineWidth = 5; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * L, by + Math.sin(a) * L); g.stroke(); g.lineWidth = 3.6; for (let i = 3; i < 26; i++) { const t = i / 26, x = bx + Math.cos(a) * L * t, y = by + Math.sin(a) * L * t, n = 30 * (1.1 - t); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a + s * 0.85) * n, y + Math.sin(a + s * 0.85) * n); g.stroke(); } } }
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
function card(needles) { const g = new THREE.PlaneGeometry(1, 1), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * 0.48 + (needles ? 0.51 : 0.01)); if (needles) g.translate(0, 0.42, 0); return g; }

function foliage(parts, rnd, { center, radius, count, size, paint, squash = 0.85, sway = 0.32 }) {
  const one = card(false), c = V(...center), n = V();
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count, a = i * 2.4 + rnd(), q = Math.sqrt(1 - y * y), r = radius * (0.72 + 0.3 * rnd());
    n.set(Math.cos(a) * q, y, Math.sin(a) * q); const at = n.clone().multiply(V(r, r * squash, r)).add(c);
    const quat = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n.clone().add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.1)).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), rnd() * 6.28));
    parts.add(one, paint, { at: at.toArray(), quat, size: size * (0.8 + rnd() * 0.5), gloss: 2, sway: sway * (0.6 + 0.4 * (at.y / 2)) });
    const g = parts.list.at(-1), nn = g.attributes.normal, p = g.attributes.position, v = V(); // light each card as part of the whole crown
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).sub(c); v.y = v.y / squash + radius * 0.12; v.normalize(); nn.setXYZ(k, v.x, v.y, v.z); }
  }
}

const trunk = (family, h, r, lean = 0.06) => { const g = new THREE.CylinderGeometry(r * 0.55, r, h, round(family, 10, 5), 5); g.translate(0, h / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h, flare = 1 + 0.7 * Math.max(0, 0.16 - y) / 0.16; p.setX(i, p.getX(i) * flare + Math.sin(y * 2.6) * lean); p.setZ(i, p.getZ(i) * flare); } if (family !== 'facet') g.computeVertexNormals(); return g; };

const KINDS = {
  oak(family, rnd, v) {
    const p = new Parts(), h = 0.95 + v * 0.15; p.add(trunk(family, h + 0.25, 0.11), 'trunk');
    const lobes = [[0.04, h + 0.42, 0, 0.62], [0.42, h + 0.16, 0.16, 0.42], [-0.36, h + 0.2, 0.22, 0.44], [0.02, h + 0.14, -0.42, 0.42]].slice(0, v === 2 ? 3 : 4);
    lobes.forEach(([x, y, z, r], i) => family === 'leaf' ? foliage(p, rnd, { center: [x, y, z], radius: r, count: Math.round(46 * r / 0.5), size: 0.5, paint: i % 2 ? 'leaf2' : 'leaf' }) : p.add(lump(family, i * 3 + v, 0.09), 'leaf', { at: [x, y, z], size: [r * 1.05, r * 0.92, r * 1.05], sway: (q) => 0.1 * Math.max(0, q.y - 0.7) }));
    return p.done();
  },
  pine(family, rnd, v) {
    const p = new Parts(), H = 2.05 + v * 0.22; p.add(trunk(family, 0.75, 0.095, 0), 'trunk');
    if (family === 'leaf') {
      const one = card(true);
      for (let k = 0; k < 9; k++) { const y = 0.42 + (k / 8) * (H - 0.6), r = 0.78 * (1 - k / 9.3), n = Math.round(13 - k); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + k * 1.3 + rnd() * 0.3, quat = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -a).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -1.95 - rnd() * 0.2)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), (i % 2 ? 1 : -1) * 0.55 + 1.57));
        p.add(one, 'pine', { at: [0, y, 0], quat, size: [r * 0.95 + 0.12, r + 0.12, 1], gloss: 2, sway: 0.06 + k * 0.022 }); const g = p.list.at(-1), nn = g.attributes.normal, q = g.attributes.position, w = V(); for (let j = 0; j < q.count; j++) { w.set(q.getX(j), 0.25 + (q.getY(j) - y) * 0.3, q.getZ(j)).normalize(); nn.setXYZ(j, w.x, w.y, w.z); } } }
      p.add(new THREE.ConeGeometry(0.4, H - 0.75, 7, 1, true), 'pine', { at: [0, 0.55 + (H - 0.75) / 2, 0], sway: 0.03 });
      p.add(one, 'pine', { at: [0, H - 0.42, 0], size: [0.3, 0.5, 1], gloss: 2, sway: 0.25 }); p.add(one, 'pine', { at: [0, H - 0.42, 0], turn: [0, 1.57, 0], size: [0.3, 0.5, 1], gloss: 2, sway: 0.25 });
    } else for (let k = 0; k < 4; k++) { const r = 0.66 - k * 0.135, y = 0.42 + k * 0.42, h = 0.72; p.add(family === 'facet' ? new THREE.ConeGeometry(r, h, 7) : lathe(family, [[0.01, h / 2], [r * 0.28, h * 0.27], [r * 0.72, -h * 0.2], [r, -h * 0.42], [r * 0.92, -h * 0.5], [r * 0.5, -h * 0.44], [0.01, -h * 0.4]], 16), 'pine', { at: [0, y + h / 2, 0], turn: [0, k * 0.5, 0], size: v === 1 ? [0.92, 1.05, 0.92] : 1, sway: 0.015 + k * 0.025 }); }
    return p.done();
  },
  palm(family, rnd, v) {
    const p = new Parts(), h = 1.75 + v * 0.2, g = new THREE.CylinderGeometry(0.06, 0.1, h, round(family, 9, 5), 8), q = g.attributes.position; g.translate(0, h / 2, 0);
    for (let i = 0; i < q.count; i++) { const y = q.getY(i) / h; q.setX(i, q.getX(i) * (1 + 0.12 * Math.abs(Math.sin(y * 25))) + y * y * 0.5); } if (family !== 'facet') g.computeVertexNormals(); p.add(g, 'trunk');
    const fronds = family === 'leaf' ? 11 : 8;
    for (let i = 0; i < fronds; i++) { const n = 6, L = 0.95 + rnd() * 0.2, f = new THREE.PlaneGeometry(0.34, L, 2, n), r = f.attributes.position; f.translate(0, L / 2, 0);
      for (let k = 0; k < r.count; k++) { const t = r.getY(k) / L, x = r.getX(k), w = Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * (family === 'blob' ? 1.1 : 1); r.setXYZ(k, x * w, 0.32 * Math.sin(t * 2.2) - t * t * 0.72 - Math.abs(x) * 0.55 * w, t * L * 0.92); }
      f.computeVertexNormals(); p.add(f, 'palm', { at: [0.5, h, 0], turn: [0, (i / fronds) * 6.283 + rnd() * 0.25, 0], sway: (w) => 0.28 * Math.hypot(w.x - 0.5, w.z) }); }
    for (let i = 0; i < 3; i++) p.add(new THREE.IcosahedronGeometry(0.075, family === 'facet' ? 0 : 2), 'trunk', { at: [0.5 + Math.cos(i * 2.1) * 0.1, h - 0.07, Math.sin(i * 2.1) * 0.1] });
    return p.done();
  },
  bush(family, rnd, v) { const p = new Parts(); [[0, 0.2, 0, 0.32], [0.25, 0.14, 0.08, 0.22], [-0.2, 0.15, 0.14, 0.24]].forEach(([x, y, z, r], i) => family === 'leaf' ? foliage(p, rnd, { center: [x, y, z], radius: r, count: Math.round(70 * r), size: 0.34, paint: i ? 'leaf' : 'leaf2', sway: 0.12 }) : p.add(lump(family, i + v * 4, 0.1), 'leaf2', { at: [x, y, z], size: [r, r * 0.9, r], sway: (q) => 0.12 * q.y })); return p.done(); },
  rock(family, rnd, v) { const p = new Parts(), make = (s) => { const g = new THREE.IcosahedronGeometry(1, family === 'facet' ? 1 : 5), q = g.attributes.position, w = V(), cuts = Array.from({ length: 9 }, () => V(rnd() - 0.5, rnd() - 0.35, rnd() - 0.5).normalize()); for (let i = 0; i < q.count; i++) { w.fromBufferAttribute(q, i); for (const c of cuts) { const over = w.dot(c) - 0.7; if (over > 0) w.addScaledVector(c, -over * (family === 'blob' ? 0.75 : 0.95)); } w.multiplyScalar(1 + 0.05 * Math.sin(w.x * 5 + s) * Math.sin(w.z * 4)); q.setXYZ(i, w.x, w.y, w.z); } return family === 'facet' ? g : smoothNormals(g); };
    p.add(make(1), 'rock', { at: [0, 0.16, 0], size: [0.5, 0.4 + v * 0.07, 0.42] }); p.add(make(2), 'rock', { at: [0.42, 0.06, 0.16], size: [0.2, 0.17, 0.2] }); return p.done(); },
  shroom(family) { const p = new Parts(); p.add(lathe(family, [[0.17, 0], [0.12, 0.2], [0.11, 0.42], [0.14, 0.55]], 14, 6), 'white');
    p.add(lathe(family, [[0.01, 0.76], [0.2, 0.735], [0.37, 0.66], [0.49, 0.54], [0.52, 0.47], [0.48, 0.43]], 24, 8), 'cap', { gloss: 0.7 }); p.add(lathe(family, [[0.49, 0.44], [0.3, 0.47], [0.11, 0.5]], 24, 8), 'white');
    for (const [a, r, s] of [[0.3, 0.2, 0.075], [1.7, 0.36, 0.06], [2.9, 0.24, 0.085], [4.1, 0.38, 0.065], [5.2, 0.27, 0.07], [0.9, 0.42, 0.045]]) p.add(new THREE.SphereGeometry(1, round(family, 12, 5), round(family, 8, 3)), 'white', { at: [Math.cos(a) * r, 0.765 - r * r * 1.02, Math.sin(a) * r], quat: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(Math.cos(a) * r * 1.9, 1, Math.sin(a) * r * 1.9).normalize()), size: [s, 0.018, s] });
    return p.done(); },
  flower(family) { const p = new Parts(), s = (v) => v.y * 0.6; p.add(new THREE.CylinderGeometry(0.007, 0.009, 0.2, 3), 'grassDeep', { at: [0, 0.1, 0], sway: s });
    for (let i = 0; i < 5; i++) { const g = new THREE.CircleGeometry(0.042, family === 'facet' ? 3 : 7); g.scale(1, 0.75, 1); g.translate(0.042, 0, 0); p.add(g, 'petal', { at: [0, 0.205, 0], turn: [-1.2, 0, 0], quat: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), i * 1.2566).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -1.57)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -0.3)), sway: s }); }
    p.add(new THREE.SphereGeometry(0.02, 6, 4), 'star', { at: [0, 0.21, 0], sway: s }); return p.done(); },
  grass(family, rnd, v, look) { const p = new Parts(), { blades, width, tall } = look.grass, seg = look.fine ? 2 : 1;
    for (let i = 0; i < blades; i++) { const h = tall * (0.65 + rnd() * 0.6), w = width * (0.8 + rnd() * 0.4), g = new THREE.PlaneGeometry(w, h, 1, seg + 1), q = g.attributes.position, bend = (0.25 + rnd() * 0.5) * tall; g.translate(0, h / 2, 0);
      for (let k = 0; k < q.count; k++) { const t = q.getY(k) / h; q.setXYZ(k, q.getX(k) * (1 - t * t * 0.96), q.getY(k) - t * t * bend * 0.35, bend * t * t); }
      const n = g.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0); // lit like the ground it grows from
      const a = rnd() * 6.283, r = rnd() * 0.13; p.add(g, 'grass', { at: [Math.cos(a) * r, 0, Math.sin(a) * r], turn: [0, rnd() * 6.283, 0], sway: (w2) => Math.max(0.001, w2.y) * 1.5 }); const m = p.list.at(-1).attributes.normal; for (let k = 0; k < m.count; k++) m.setXYZ(k, 0, 1, 0); }
    return p.done(); },
};
export const VARIANTS = { oak: 3, pine: 2, palm: 2, bush: 2, rock: 3, shroom: 1, flower: 1, grass: 3 };
export const model = (kind, variant, look) => KINDS[kind](look.family, random(variant * 31 + kind.length), variant, look);

export function buildings(family) {
  const out = {}, cyl = (a, b, h, many, few) => new THREE.CylinderGeometry(a, b, h, round(family, many ?? 20, few ?? 7)), B = (...a) => box(family, ...a);
  { // camp: a ring of stones, crossed logs, a tent and a log to sit on
    const p = new Parts(), r = random(3);
    for (let i = 0; i < 9; i++) p.add(lump(family, i, 0.12), 'stone', { at: [Math.cos(i * 0.698) * 0.33, 0.03, Math.sin(i * 0.698) * 0.33], size: [0.09 + r() * 0.03, 0.07, 0.085], turn: [0, i, 0] });
    for (let i = 0; i < 4; i++) p.add(cyl(0.035, 0.04, 0.46, 8, 5), 'trunk', { at: [Math.cos(i * 1.57) * 0.08, 0.11, Math.sin(i * 1.57) * 0.08], turn: [Math.sin(i * 1.57) * -1, 0, Math.cos(i * 1.57)] });
    const X = -1.55, Z = 0.2, w = 0.72, H = 1.05, L = 0.75, s = new THREE.BufferGeometry(); // tent: two slopes and a back wall
    s.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, -L, -w, 0, L, 0, H, L, -w, 0, -L, 0, H, L, 0, H, -L, w, 0, L, w, 0, -L, 0, H, -L, w, 0, L, 0, H, -L, 0, H, L, -w, 0, -L, 0, H, -L, w, 0, -L, -w, 0, L * 0.98, -w * 0.45, 0, L * 0.98, 0, H, L * 0.98, w * 0.45, 0, L * 0.98, w, 0, L * 0.98, 0, H, L * 0.98], 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(42), 2)); s.computeVertexNormals();
    p.add(s, 'canvas', { at: [X, 0, Z], turn: [0, 1.1, 0] }); p.add(cyl(0.022, 0.022, 1.75, 8, 5), 'wood', { at: [X, H, Z], turn: [1.5708, 0, -1.1 + 0], quat: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 1.1).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 1.5708)) });
    p.add(cyl(0.13, 0.13, 0.95, 14, 6), 'trunk', { at: [0.15, 0.1, -0.95], turn: [0, 0.2, 1.5708] }); for (const x of [-1, 1]) p.add(cyl(0.115, 0.115, 0.01, 14, 6), 'wood', { at: [0.15 + x * 0.47, 0.1, -0.95 - x * 0.095], turn: [0, 0.2, 1.5708] });
    out.camp = p.done();
  }
  { const p = new Parts(); for (const [i, s] of [[0, 1], [1, 0.7], [2, 0.45]]) p.add(family === 'facet' ? new THREE.ConeGeometry(0.15, 0.52, 5) : lathe(family, [[0.01, 0.27], [0.03, 0.15], [0.11, -0.05], [0.13, -0.16], [0.08, -0.25], [0.01, -0.27]], 12), i === 2 ? 'light' : i ? 'star' : 'fire', { at: [0, 0.27 * s + 0.06, 0], size: s, glow: 1.2, sway: (v) => v.y * 0.35 }); out.flame = p.done(); }
  { // house
    const p = new Parts(), g = new THREE.BufferGeometry(), w = 0.86, H = 0.62, L = 0.98;
    p.add(B(1.4, 0.95, 1.6, 0.06), 'wall', { at: [0, 0.42, 0] });
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.7, 0, 0.79, 0.7, 0, 0.79, 0, H * 0.86, 0.79, 0.7, 0, -0.79, -0.7, 0, -0.79, 0, H * 0.86, -0.79], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2)); g.computeVertexNormals(); p.add(g, 'wall', { at: [0, 0.88, 0] });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.add(B(0.34, 0.06, L * 2, 0.025), 'roof', { at: [s * (w - 0.12 - i * 0.235), 0.9 + i * 0.205, 0], turn: [0, 0, s * -0.68] });
    p.add(B(0.12, 0.08, L * 2, 0.03), 'roof', { at: [0, 1.6, 0] }); p.add(B(0.24, 0.62, 0.24, 0.03), 'stone', { at: [0.4, 1.5, -0.35] }); p.add(B(0.3, 0.07, 0.3, 0.02), 'stone', { at: [0.4, 1.82, -0.35] });
    p.add(B(0.4, 0.66, 0.06, 0.03), 'wood', { at: [0, 0.32, 0.81] }); p.add(new THREE.SphereGeometry(0.028, 8, 6), 'metal', { at: [0.13, 0.32, 0.85], gloss: 0.8 }); p.add(B(0.62, 0.09, 0.26, 0.03), 'stone', { at: [0, 0.0, 0.95] });
    const pane = (at, turn) => { const e = new THREE.Euler(...turn), o = (x, y, z) => V(x, y, z).applyEuler(e).add(V(...at)).toArray(); p.add(B(0.28, 0.3, 0.04, 0.01), 'light', { at, turn, glow: 1.3 }); for (const [x, y, a, b] of [[0, 0.17, 0.38, 0.05], [0, -0.17, 0.42, 0.06], [0.165, 0, 0.05, 0.36], [-0.165, 0, 0.05, 0.36], [0, 0, 0.025, 0.3], [0, 0, 0.3, 0.025]]) p.add(B(a, b, 0.07, 0.01), 'wood', { at: o(x, y, 0.015), turn }); };
    pane([-0.46, 0.5, 0.8], [0, 0, 0]); pane([0.46, 0.5, 0.8], [0, 0, 0]); pane([0.7, 0.5, 0.25], [0, 1.5708, 0]); pane([-0.7, 0.5, -0.2], [0, -1.5708, 0]); pane([0, 0.5, -0.8], [0, 3.1416, 0]); pane([0, 1.12, 0.79], [0, 0, 0]);
    for (let i = 0; i < 7; i++) p.add(B(0.05, 0.32, 0.05, 0.02), 'white', { at: [-1.05 + i * 0.16, 0.12, 1.35 + Math.sin(i) * 0.02] }); p.add(B(1.12, 0.045, 0.03, 0.01), 'white', { at: [-0.57, 0.17, 1.36] });
    out.house = p.done();
  }
  { const p = new Parts(); // windmill tower
    p.add(cyl(0.46, 0.7, 1.9, 24, 8), 'wall', { at: [0, 0.9, 0] }); p.add(cyl(0.72, 0.78, 0.22, 24, 8), 'stone', { at: [0, 0.06, 0] }); p.add(family === 'facet' ? new THREE.ConeGeometry(0.6, 0.62, 8) : lathe(family, [[0.01, 0.38], [0.2, 0.28], [0.44, 0.02], [0.58, -0.24], [0.5, -0.27], [0.01, -0.25]], 24), 'roof', { at: [0, 2.12, 0] });
    p.add(B(0.38, 0.66, 0.1, 0.04), 'wood', { at: [0, 0.38, 0.66], turn: [-0.12, 0, 0] }); for (const [y, z] of [[1.22, 0.55]]) p.add(B(0.2, 0.24, 0.08, 0.02), 'light', { at: [0, y, z], turn: [-0.12, 0, 0], glow: 1.2 }); p.add(cyl(0.05, 0.05, 0.4, 10, 5), 'wood', { at: [0, 1.88, 0.62], turn: [1.5708, 0, 0] }); out.mill = p.done(); }
  { const p = new Parts(); p.add(cyl(0.1, 0.1, 0.12, 14, 6), 'wood', { turn: [1.5708, 0, 0], gloss: 0.4 }); for (let i = 0; i < 4; i++) { const a = i * 1.5708, at = (r, s = 0) => [Math.cos(a) * r - Math.sin(a) * s, Math.sin(a) * r + Math.cos(a) * s, 0]; p.add(B(1.25, 0.045, 0.04, 0.01), 'wood', { at: at(0.65), turn: [0, 0, a] }); p.add(B(0.95, 0.26, 0.018, 0.005), 'canvas', { at: [...at(0.78, 0.13).slice(0, 2), -0.012], turn: [0, 0, a] }); for (let k = 0; k < 5; k++) p.add(B(0.02, 0.28, 0.035, 0.005), 'wood', { at: at(0.34 + k * 0.22, 0.13), turn: [0, 0, a] }); } out.sails = p.done(); }
  { const p = new Parts(); // lighthouse
    for (let i = 0; i < 5; i++) { const a = 0.52 - i * 0.05; p.add(cyl(a - 0.05, a, 0.52, 24, 8), i % 2 ? 'roof' : 'white', { at: [0, 0.24 + i * 0.52, 0] }); }
    p.add(cyl(0.46, 0.4, 0.1, 24, 8), 'dark', { at: [0, 2.65, 0] }); for (let i = 0; i < 10; i++) p.add(cyl(0.012, 0.012, 0.22, 5, 4), 'dark', { at: [Math.cos(i * 0.628) * 0.42, 2.8, Math.sin(i * 0.628) * 0.42] }); p.add(new THREE.TorusGeometry(0.42, 0.015, 5, round(family, 24, 8)), 'dark', { at: [0, 2.92, 0], turn: [1.5708, 0, 0] });
    p.add(cyl(0.2, 0.2, 0.44, 16, 6), 'light', { at: [0, 2.92, 0], glow: 1.6 }); for (let i = 0; i < 6; i++) p.add(cyl(0.016, 0.016, 0.46, 5, 4), 'dark', { at: [Math.cos(i * 1.047) * 0.25, 2.92, Math.sin(i * 1.047) * 0.25] });
    p.add(family === 'facet' ? new THREE.ConeGeometry(0.36, 0.36, 8) : lathe(family, [[0.01, 0.2], [0.08, 0.16], [0.24, 0.02], [0.35, -0.16], [0.01, -0.16]], 24), 'roof', { at: [0, 3.3, 0] }); p.add(new THREE.SphereGeometry(0.05, 10, 8), 'metal', { at: [0, 3.52, 0], gloss: 0.8 });
    p.add(B(0.34, 0.6, 0.12, 0.04), 'wood', { at: [0, 0.3, 0.5] }); p.add(cyl(0.62, 0.7, 0.16, 24, 8), 'stone', { at: [0, 0, 0] }); out.light = p.done(); }
  { const p = new Parts(); p.add(cyl(0.02, 0.028, 1.5, 8, 5), 'wood', { at: [0, 0.72, 0] }); p.add(new THREE.SphereGeometry(0.04, 8, 6), 'metal', { at: [0, 1.49, 0], gloss: 0.8 }); const f = new THREE.PlaneGeometry(0.72, 0.4, 10, 3); f.translate(0.37, 0, 0); p.add(f, 'scarf', { at: [0, 1.23, 0], sway: (v) => Math.max(0, v.x) * 0.55 }); out.flag = p.done(); }
  { const p = new Parts(), g = new THREE.IcosahedronGeometry(1, family === 'facet' ? 1 : 5), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), k = 1 - 0.28 * Math.max(0, y); q.setXYZ(i, Math.sign(q.getX(i)) * Math.abs(q.getX(i)) ** 0.72 * k, y, Math.sign(q.getZ(i)) * Math.abs(q.getZ(i)) ** 0.8 * k); } p.add(family === 'facet' ? g : smoothNormals(g), 'stone', { at: [0, 0.4, 0], size: [0.2, 0.52, 0.13] }); p.add(new THREE.TorusGeometry(0.062, 0.013, 6, 20), 'light', { at: [0, 0.58, 0.125], glow: 0.9 }); out.chime = p.done(); }
  { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.11 : 0.24, a = (i / 10) * 6.283 + 1.571; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.028, bevelThickness: 0.035, bevelSegments: family === 'facet' ? 1 : 4 }); g.translate(0, 0, -0.025); out.star = new Parts().add(g, 'star', { glow: 0.55, gloss: 0.9 }).done(); }
  { const p = new Parts(); [[0, 0, 0, 0.62], [0.62, -0.06, 0.1, 0.44], [-0.6, -0.08, -0.05, 0.47], [0.2, 0.2, -0.25, 0.42], [-0.2, 0.1, 0.32, 0.4], [1.02, -0.14, 0, 0.26]].forEach(([x, y, z, r], i) => p.add(lump(family, i, 0.05), 'cloud', { at: [x, y, z], size: [r, r * 0.72, r * 0.85] })); out.cloud = p.done(); }
  return out;
}
