import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { World, random } from '../src/world.js';
import { over, Walker } from '../src/walker.js';

const seeds = [1, 2, 3, 4, 5, 6, 7, 8], still = { x: 0, y: 0 };
const run = (w, seconds, input, opts) => { const seen = []; for (let t = 0; t < seconds; t += 1 / 60) seen.push(...w.step(1 / 60, typeof input === 'function' ? input(t) : input, opts)); return seen; };

test('walking anywhere for a long time stays on the planet with sound directions', () => {
  for (const seed of seeds) {
    const world = new World({ seed }), w = new Walker(world, world.sites.camp.dir), rnd = random(seed);
    let input = { x: 0, y: 1, run: true };
    run(w, 60, (t) => { if (rnd() < 0.03) input = { x: rnd() * 2 - 1, y: rnd() * 2 - 1, run: rnd() < 0.5, hold: rnd() < 0.5 }; w.turn(rnd() * 0.02); return { ...input, jump: rnd() < 0.05, roll: rnd() < 0.03 }; });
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

/** Follow a script of key presses, [time, key], from a flat open spot, and note every jump, how high it went and what trick it was. */
function moves(keys, input = still, seconds = 6) {
  const world = new World({ seed: 1, trees: 0 }), w = new Walker(world, world.sites.stones.dir), out = [], left = keys.slice(); let now = null, base = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    const k = left[0]?.[0] === 'land' ? (w.grounded && now === null ? left.shift()[1] : null) : left[0]?.[0] <= t ? left.shift()[1] : null;
    for (const e of w.step(1 / 60, { ...(typeof input === 'function' ? input(t) : input), hold: k === 'jump', jump: k === 'jump', roll: k === 'roll' })) { if (e.type === 'jump') { base = w.alt; now = { ...e, top: 0, from: w.dir.clone() }; out.push(now); } else if (e.type === 'roll' || e.type === 'dash') out.push({ type: e.type, speed: w.speed }); if (now && ['land', 'splash'].includes(e.type)) { now.far = now.from.distanceTo(w.dir) * world.radius; now = null; } }
    if (now) now.top = Math.max(now.top, w.alt - base);
  }
  return out;
}
test('three jumps in rhythm end in a somersault, each higher than the last', () => {
  const j = moves([[0, 'jump'], ['land', 'jump'], ['land', 'jump'], ['land', 'jump']]); assert.deepEqual(j.map((e) => e.trick ?? null), [null, 'twirl', 'flip', null]);
  assert.ok(j[2].top > j[1].top * 1.2 && j[1].top > j[0].top, j.map((e) => e.top.toFixed(2)).join());
  assert.deepEqual(moves([[0, 'jump'], [2, 'jump'], [4, 'jump']]).map((e) => e.trick ?? null), [null, null, null], 'a pause breaks the rhythm');
});
test('a roll is quick, and a jump out of it goes far', () => {
  const ahead = { x: 0, y: 1, run: true }, far = moves([[1, 'roll'], [1.15, 'jump']], ahead, 3), plain = moves([[1, 'jump']], ahead, 3); assert.equal(far[0].type, 'roll'); assert.ok(far[0].speed > 7); assert.equal(far[1].trick, 'leap'); assert.ok(far[1].far > plain[0].far * 1.4, `${far[1].far} vs ${plain[0].far}`);
});
test('turning back sharply makes the next jump a backflip', () => { const [j] = moves([[1.05, 'jump']], (t) => ({ x: 0, y: t < 1 ? 1 : -1, run: true }), 3); assert.equal(j.trick, 'back'); });
test('there is one dash per flight', () => { assert.deepEqual(moves([[0, 'jump'], [0.15, 'roll'], [0.68, 'roll']], still, 1).map((e) => e.type).slice(0, 2), ['jump', 'dash']); const w = new Walker(new World({ seed: 1 }), new Vector3(0, 1, 0)); w.alt += 9; w.grounded = false; let n = 0; for (let i = 0; i < 70 && !w.grounded; i++) n += w.step(1 / 60, { ...still, roll: true }).filter((e) => e.type === 'dash').length; assert.equal(n, 1); });
test('a dive ends upright, and rolls on when the ground comes first', () => {
  for (const kind of ['dive', 'flip', 'roll']) { let last = 0; for (let t = 0; t <= 1.0001; t += 0.05) { const a = over(kind, Math.min(1, t)); assert.ok(a >= last - 1e-9); last = a; } assert.ok(Math.abs(last - 1) < 1e-9, kind); }
  const w = new Walker(new World({ seed: 1, trees: 0 }), new World({ seed: 1 }).sites.stones.dir); w.step(1 / 60, { ...still, jump: true, hold: true }); let turn = 0;
  for (let i = 0; i < 90; i++) { w.step(1 / 60, { ...still, roll: i === 20 }); const a = w.trick ? over(w.trick.kind, w.trick.t) : 1; if (i >= 20) { assert.ok(i === 20 || a - turn < 0.12 && a >= turn - 1e-9, `jumped from ${turn} to ${a}`); turn = a; } }
});
