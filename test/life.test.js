import test from 'node:test';
import assert from 'node:assert/strict';
import { World, random } from '../src/world.js';
import { Walker } from '../src/walker.js';
import { populate, snailAt, FOLK } from '../src/life.js';
import { Ball, follow } from '../src/toys.js';
import { Journey, FAVORS, LANTERN, NAMES } from '../src/journey.js';

const make = (o) => { const w = new World(o); w.life = populate(w); return w; }, seeds = [1, 2, 3, 4, 5, 6, 7, 8];

for (const radius of [9, 12, 18]) test(`everyone has a place on planets of radius ${radius}`, () => {
  for (const seed of seeds) {
    const w = make({ seed, radius }), L = w.life, far = (a, b) => a.angleTo(b) * radius;
    assert.deepEqual(Object.keys(L.folk).sort(), [...FOLK].sort());
    for (const f of Object.values(L.folk)) assert.ok(w.height(f.dir) > w.sea - 0.01, `${f.name} is dry on seed ${seed}`);
    for (const [k, n] of [['berries', 5], ['ducklings', 4], ['hides', 3], ['bottles', 3], ['drafts', 3], ['burrows', 3], ['clocks', 18]]) { assert.equal(L[k].length, n); for (const p of L[k]) assert.ok(Number.isFinite(p.h) && Math.abs(p.dir.length() - 1) < 1e-6); }
    for (const p of [...L.berries, ...L.ducklings, ...L.burrows]) assert.ok(!w.solids.some((s) => far(s.dir, p.dir) < s.r + 0.2), `nothing is stuck inside a tree on seed ${seed}`);
    for (const p of L.bottles) assert.ok(w.height(p.dir) < w.sea, `bottles float on seed ${seed}`);
    for (let t = 0; t < 900; t += 60) assert.ok(w.height(snailAt(w, t).dir) > 0);
  }
});
test('life fits on very wet, very dry and bare planets, and is the same each time', () => {
  for (const sea of [-0.6, 0.6]) for (const seed of seeds) assert.equal(make({ seed, sea, trees: 0, grass: 0, flowers: 0 }).life.hides.length, 3);
  assert.deepEqual(make({ seed: 3 }).life.berries.map((b) => b.dir.toArray()), make({ seed: 3 }).life.berries.map((b) => b.dir.toArray()));
});

test('every favor can be asked for, done and thanked for', () => {
  const j = new Journey();
  for (const k of Object.keys(FAVORS).filter((k) => k !== 'bo')) {
    assert.equal(j.add(k, 0), false, 'nothing counts before it is asked for'); assert.equal(j.talk(k).then, 'start'); assert.equal(j.talk(k).then, 'again');
    for (let i = 0; i < FAVORS[k].need; i++) { assert.ok(!j.ready(k)); assert.ok(j.add(k, i)); assert.equal(j.add(k, i), false, 'nothing counts twice'); }
    assert.equal(j.talk(k).then, 'finish'); assert.equal(j.talk(k).then, undefined); assert.ok(j.done(k));
  }
  assert.ok(!j.complete); assert.equal(j.talk('bo').then, 'finish', 'arriving with pie settles it at once'); assert.ok(j.complete);
});
test('Bo waits for the pie when met first', () => { const j = new Journey(); assert.equal(j.talk('bo').then, 'start'); assert.ok(!j.ready('bo')); j.talk('hazel'); for (let i = 0; i < 5; i++) j.add('hazel', i); j.talk('hazel'); assert.ok(j.ready('bo')); });
test('a journey survives saving, and damage', () => {
  const j = new Journey(); j.stars.add(3); j.talk('hazel'); j.add('hazel', 2); j.talk('quill'); j.add('quill'); const k = new Journey(JSON.parse(JSON.stringify(j.save())));
  assert.ok(k.stars.has(3) && k.active('hazel') && k.count('hazel') === 1); assert.equal(k.count('quill'), 0, 'the song starts over');
  for (const bad of [null, 5, 'x', [], { stars: 'no', favors: 7 }, { favors: { hazel: { state: 'constructor' } }, stars: [99, -1, 1.5], met: ['__proto__'] }]) { const b = new Journey(bad); assert.equal(b.stars.size + b.met.size + b.helped, 0); }
});
test('constellations only join stars they have, and Gus always has something to say', () => {
  for (const c of [...Object.values(FAVORS), LANTERN]) for (const l of c.lines) for (const i of l) assert.ok(c.stars[i], c.sky);
  const w = make({ seed: 2 }), j = new Journey(); for (let i = 0; i < 12; i++) { assert.match(j.hint(w, w.sites.camp.dir), /shiny/); j.stars.add(i); } assert.match(j.hint(w, w.sites.camp.dir), /every star/);
  assert.equal(new Set(j.tune(random(4))).size, 4); assert.ok(NAMES.gus);
});

test('an open umbrella rides an updraft, a closed one does not', () => {
  const w = make({ seed: 1 }), d = w.life.drafts[0], fly = (hold) => { const p = new Walker(w, d.dir); let top = 0; for (let t = 0; t < 4; t += 1 / 60) { p.step(1 / 60, { x: 0, y: 0, jump: t === 0, hold }); top = Math.max(top, p.alt - d.h); } return top; };
  assert.ok(fly(true) > 6 && fly(true) < 11, `rose ${fly(true)}`); assert.ok(fly(false) < 2);
});
test('the ball rolls, bounces and always comes to rest on the planet', () => {
  for (const seed of seeds) {
    const w = make({ seed }), b = new Ball(w, w.life.ball), p = new Walker(w, w.life.ball.dir); p.speed = 4; const seen = b.step(1 / 60, p); assert.equal(seen[0]?.type, 'kick'); p.place(w, w.sites.peak.dir);
    let moved = 0, far = b.dir.clone(); for (let t = 0; t < 40; t += 1 / 60) { b.step(1 / 60, p); moved = Math.max(moved, far.angleTo(b.dir) * w.radius); assert.ok(Number.isFinite(b.alt) && b.alt > w.height(b.dir) - 0.05 && b.alt < 8); }
    assert.ok(moved > 0.8, `moved ${moved}`); assert.ok(b.vel.length() < 0.6, `still going ${b.vel.length()} on seed ${seed}`);
  }
});
test('ducklings keep up but never push in', () => { const w = make({ seed: 1 }), a = w.life.ducklings[0].dir.clone(), g = w.sites.camp.dir; for (let i = 0; i < 6000; i++) follow(a, g, 0.5, 4.5, 1 / 60, 12); assert.ok(Math.abs(a.distanceTo(g) * 12 - 0.5) < 0.06); });
