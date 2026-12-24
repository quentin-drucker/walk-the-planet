import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { World, STAR_COUNT } from '../src/world.js';

const seeds = [1, 2, 3, 4, 5, 6, 7, 8];

test('the same seed always makes the same planet', () => {
  const a = new World({ seed: 5 }), b = new World({ seed: 5 }), d = new Vector3(0.3, 0.5, -0.8).normalize();
  assert.equal(a.height(d), b.height(d)); assert.equal(a.solids.length, b.solids.length);
  assert.notEqual(a.height(d), new World({ seed: 6 }).height(d));
});

for (const radius of [9, 12, 18]) test(`planets of radius ${radius} are complete, with dry sites, trails and reachable stars`, () => {
  for (const seed of seeds) {
    const w = new World({ seed, radius });
    assert.equal(w.stars.length, STAR_COUNT);
    for (const s of Object.values(w.sites)) assert.ok(w.height(s.dir) > 0.3, `${s.name} is dry on seed ${seed}`);
    for (const t of w.trails) for (let i = 0; i <= 20; i++) { const d = t.a.clone().lerp(t.b, i / 20).normalize(); assert.ok(w.height(d) > 0, `trail is dry on seed ${seed}`); }
    for (const s of w.stars) { const g = w.height(s.dir); assert.ok(s.h - Math.max(g, w.sea) < 3.2 && Number.isFinite(s.h)); if (s.up > 1) assert.ok(w.props.shroom.some((p) => p.dir.angleTo(s.dir) < 1e-6)); }
    const land = Array.from({ length: 400 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 400, a = i * 2.4, q = Math.sqrt(1 - y * y); return w.height(new Vector3(Math.cos(a) * q, y, Math.sin(a) * q)) > 0; }).filter(Boolean).length / 400;
    assert.ok(land > 0.4 && land < 0.95, `land share ${land} on seed ${seed}`);
    assert.ok(w.props.shroom.length >= 2 && w.props.oak.length + w.props.pine.length > 20);
  }
});

test('extreme sea levels still build a world', () => { for (const sea of [-0.6, 0.6]) for (const seed of seeds) assert.equal(new World({ seed, sea, trees: 0, grass: 0, flowers: 0 }).stars.length, STAR_COUNT); });
