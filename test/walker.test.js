import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { World, random } from '../src/world.js';
import { Walker } from '../src/walker.js';

const seeds = [1, 2, 3, 4, 5, 6, 7, 8], still = { x: 0, y: 0 };
const run = (w, seconds, input, opts) => { const seen = []; for (let t = 0; t < seconds; t += 1 / 60) seen.push(...w.step(1 / 60, typeof input === 'function' ? input(t) : input, opts)); return seen; };

test('walking anywhere for a long time stays on the planet with sound directions', () => {
  for (const seed of seeds) {
    const world = new World({ seed }), w = new Walker(world, world.sites.camp.dir), rnd = random(seed);
    let input = { x: 0, y: 1, run: true };
    run(w, 60, (t) => { if (rnd() < 0.03) input = { x: rnd() * 2 - 1, y: rnd() * 2 - 1, run: rnd() < 0.5, hold: rnd() < 0.5 }; w.turn(rnd() * 0.02); return { ...input, jump: rnd() < 0.02 }; });
    assert.ok(Math.abs(w.dir.length() - 1) < 1e-6 && Math.abs(w.look.length() - 1) < 1e-6);
    assert.ok(Math.abs(w.look.dot(w.dir)) < 1e-6 && Math.abs(w.face.dot(w.dir)) < 1e-6);
    assert.ok(w.alt >= w.floor() - 0.05 && w.alt < 12);
  }
});

test('nothing solid can be walked into', () => {
  const world = new World({ seed: 3 });
  for (const s of world.solids.filter((s) => s.top > 1)) { const w = new Walker(world, s.dir.clone().add(new Vector3(0.001, 0.002, 0.001))); run(w, 1, still); assert.ok(w.near(s) > s.r, s.kind); }
});

test('a held jump goes higher than a tap, and the umbrella slows the fall', () => {
  const world = new World({ seed: 1 }), at = world.sites.stones.dir;
  const peak = (hold) => { const w = new Walker(world, at); let top = 0, n = 0, opened = false; const base = w.alt; do { for (const e of w.step(1 / 60, { ...still, jump: n === 0, hold }, {})) opened ||= e.type === 'open'; top = Math.max(top, w.alt - base); } while (++n < 400 && !w.grounded); return { top, n, opened }; };
  const tap = peak(false), held = peak(true);
  assert.ok(held.top > tap.top * 1.3, `${held.top} vs ${tap.top}`); assert.ok(held.n > tap.n * 1.5); assert.ok(held.opened && !tap.opened);
});

test('landing on a mushroom launches you high enough for its star', () => {
  const world = new World({ seed: 1 }), star = world.stars.find((s) => s.up > 1), w = new Walker(world, star.dir);
  w.alt += 2; w.grounded = false; let top = 0, boing = false;
  for (let i = 0; i < 240; i++) { boing = w.step(1 / 60, still).some((e) => e.type === 'boing') || boing; if (boing) top = Math.max(top, w.alt); }
  assert.ok(boing); assert.ok(top + 0.6 > star.h - 0.7, `${top} reaches ${star.h}`);
});
