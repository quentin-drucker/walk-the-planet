import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { World, random } from '../src/world.js';
import { Walker } from '../src/walker.js';
import { populate } from '../src/life.js';
import { onward, route } from '../src/path.js';

/** Walks the way the controls do: toward each turning point in turn. */
function go(w, from, to, reach = 0) {
  const p = new Walker(w, from), way = route(w, from, to, reach); let t = 0; for (; t < 60 && way.length; t += 1 / 60) { if (p.dir.angleTo(to) * w.radius < reach) break; onward(w, p.dir, way); const goal = way[0], d = goal.clone().addScaledVector(p.dir, -goal.dot(p.dir)), far = p.dir.angleTo(goal) * w.radius; if (way.length < 2 && far < 0.15) break; d.normalize(); p.step(1 / 60, { y: d.dot(p.look), x: d.dot(p.look.clone().cross(p.dir)), run: true }); } return { left: p.dir.angleTo(to) * w.radius, t };
}
test('a clicked spot is reached, whatever stands in the way', () => {
  let bad = 0, all = 0; for (const seed of [1, 2, 3]) { const w = new World({ seed, trees: 1.4 }); w.life = populate(w); const r = random(seed + 5), free = () => { for (;;) { const d = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); if (w.solids.every((s) => s.dir.angleTo(d) * w.radius > s.r + 0.3)) return d; } }; for (let i = 0; i < 25; i++) { all++; if (go(w, free(), free()).left > 0.3) bad++; } }
  assert.equal(bad, 0, `${bad} of ${all} trips failed`);
});
test('people and places can be reached from every side', () => {
  let bad = 0, all = 0; for (const seed of [1, 2, 3]) { const w = new World({ seed }); w.life = populate(w); const goals = [[w.sites.camp.dir, 1.05], [w.sites.mill.dir, 1.4], [w.sites.light.dir, 1.25], ...Object.values(w.life.folk).map((f) => [f.dir, f.solid.r + 0.7]), ...w.life.scopes.map((s) => [s.dir, 0.6])]; for (const [d, reach] of goals) for (let i = 0; i < 12; i++) { const t = new Vector3(0.3, 1, 0.2).cross(d).normalize().applyAxisAngle(d, i * 0.5236), from = d.clone().addScaledVector(t, 3 / w.radius).normalize(); if (w.solids.some((s) => s.dir.angleTo(from) * w.radius < s.r + 0.3)) continue; all++; if (go(w, from, d, reach).left > reach) bad++; } }
  assert.equal(bad, 0, `${bad} of ${all} trips failed`);
});
test('the way is found quickly and goes around a house', () => {
  const w = new World({ seed: 1 }), h = w.sites.house.dir, side = new Vector3(0, 1, 0).cross(h).normalize(), at = (m) => h.clone().addScaledVector(side, m / w.radius).normalize(); route(w, at(3), at(-3)); const t = performance.now(), way = route(w, at(3), at(-3)); assert.ok(way.length > 1); assert.ok(performance.now() - t < 60); assert.ok(go(w, at(3), at(-3)).left < 0.3);
});
