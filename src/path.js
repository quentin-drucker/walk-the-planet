// Finding the way to a spot that was clicked: around trees, rocks and houses instead of into them.
import { Vector3 } from 'three';

const CELL = 0.55, BODY = 0.26, v = new Vector3();

/** Places to step on, spread evenly over the planet, each knowing its neighbors. Made once per world, on the first click. */
function net(world) {
  const R = world.radius, n = Math.round((4 * Math.PI * R * R) / (CELL * CELL)), dirs = [], cost = new Float32Array(n), cells = new Map(), size = (CELL * 1.7) / R, key = (x, y, z) => `${Math.floor(x / size)},${Math.floor(y / size)},${Math.floor(z / size)}`;
  for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; const d = new Vector3(Math.cos(a) * r, y, Math.sin(a) * r); dirs.push(d); cost[i] = world.height(d) < world.sea - 0.42 ? 1.7 : 1; const k = key(d.x, d.y, d.z); (cells.get(k) ?? cells.set(k, []).get(k)).push(i); }
  const around = (d, reach) => { const out = [], m = Math.ceil(reach / R / size), [x, y, z] = [d.x, d.y, d.z].map((c) => Math.floor(c / size)); for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) for (let k = -m; k <= m; k++) for (const p of cells.get(`${x + i},${y + j},${z + k}`) ?? []) if (dirs[p].distanceTo(d) * R < reach) out.push(p); return out; };
  return { dirs, cost, around, next: dirs.map((d, i) => around(d, CELL * 1.7).filter((p) => p !== i)) };
}

/** True when nothing solid stands between two places. */
export function clear(world, a, b, solids = world.solids) {
  const R = world.radius, far = a.distanceTo(b), steps = Math.max(1, Math.ceil((far * R) / 0.2)), near = solids.filter((s) => s.dir.distanceTo(a) < far + (s.r + 0.5) / R);
  for (let i = 0; i <= steps; i++) { v.copy(a).lerp(b, i / steps).normalize(); for (const s of near) if (s.dir.distanceTo(v) * R < s.r + BODY) return false; } return true;
}

/** Drop the turning points that are behind us. A corner is only cut when the way past it is clear. */
export function onward(world, dir, way) { while (way.length > 1) { const far = dir.distanceTo(way[0]) * world.radius; if (far < 0.1 || (far < 0.7 && clear(world, dir, way[1], solidsBut(world, dir, way.at(-1))))) way.shift(); else break; } return way; }
/** Everything solid except what we are heading for. Something we already lean on counts as no wider than that. */
const solidsBut = (world, from, to) => world.solids.filter((s) => s.dir.distanceTo(to) * world.radius > s.r + BODY).map((s) => ({ dir: s.dir, r: Math.min(s.r, s.dir.distanceTo(from) * world.radius - BODY - 0.01) }));

/** The turning points from one place to another, ending at `to`. With a `reach`, anywhere that close to it will do. Falls back to the straight line when there is no way through. */
export function route(world, from, to, reach = 0) {
  const R = world.radius, solids = solidsBut(world, from, to); if (from.distanceTo(to) < 1.2 && clear(world, from, to, solids)) return [to];
  const g = (world.net ??= net(world)), blocked = new Uint8Array(g.dirs.length), tight = new Uint8Array(g.dirs.length); for (const s of solids) { for (const p of g.around(s.dir, s.r + BODY)) blocked[p] = 1; for (const p of g.around(s.dir, s.r + BODY + CELL)) tight[p] = 1; }
  const nearest = (d) => { for (const reach of [0.8, 1.6, 3]) { const c = g.around(d, reach).filter((p) => !blocked[p]).sort((a, b) => g.dirs[a].distanceTo(d) - g.dirs[b].distanceTo(d)); if (c.length) return c[0]; } return -1; }, start = nearest(from), goal = nearest(to), close = new Set(reach > 0.4 ? g.around(to, reach * 0.95).filter((p) => !blocked[p]) : []); if (!close.size) close.add(goal); let end = -1; if (start < 0 || goal < 0) return [to];
  const best = new Float32Array(g.dirs.length).fill(Infinity), came = new Int32Array(g.dirs.length).fill(-1), heap = [], left = (p) => g.dirs[p].angleTo(g.dirs[goal]) * R; best[start] = 0;
  const push = (p, f) => { let i = heap.push([f, p]) - 1; while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } }, pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
  push(start, left(start)); while (heap.length) { const p = pop(); if (close.has(p)) { end = p; break; } for (const q of g.next[p]) { if (blocked[q]) continue; if (tight[p] && tight[q] && !clear(world, g.dirs[p], g.dirs[q], solids)) continue; /* a step can be longer than a log is wide */ const c = best[p] + g.dirs[p].distanceTo(g.dirs[q]) * R * g.cost[q]; if (c < best[q] - 1e-6) { best[q] = c; came[q] = p; push(q, c + left(q)); } } }
  if (end < 0) return [to]; const way = [to]; for (let p = end; p !== start; p = came[p]) way.unshift(g.dirs[p]);
  const out = []; let at = from; for (let i = 0; i < way.length;) { let j = i; for (let k = Math.min(way.length - 1, i + 14); k > i; k--) if (clear(world, at, way[k], solids)) { j = k; break; } out.push(way[j]); at = way[j]; i = j + 1; } return out; // pull the string tight
}
