import test from 'node:test';
import assert from 'node:assert/strict';
import { Guide, LESSONS, FERN } from '../src/guide.js';
import { World } from '../src/world.js';
import { populate } from '../src/life.js';
import { FAVORS } from '../src/journey.js';

test('the tour can be finished in order, and only by doing each thing', () => {
  const g = new Guide(); g.talk(); assert.equal(g.now.id, 'talk'); assert.equal(g.did('roll'), false); g.did('talk');
  while (g.now.id !== 'back') { const id = g.now.id; assert.equal(id === 'flip' ? g.chain(2) : g.did('nothing'), false); assert.ok(id === 'flip' ? g.chain(3) : g.did(id)); }
  assert.equal(g.talk().then, 'back'); g.did('back'); assert.ok(g.over); assert.equal(g.saved, 'done'); assert.ok(FERN.after.includes(g.talk().lines[0]));
});
test('looking and running count up, and jumps start over when the rhythm breaks', () => { const g = new Guide(); g.go('look'); assert.equal(g.did('look', 0.7), false); assert.ok(g.did('look', 0.7)); g.go('flip'); g.chain(2); g.chain(1); assert.equal(g.have, 1); });
test('a damaged save starts the tour again', () => { for (const bad of [null, undefined, 'x', -3, 2.5, 99, {}, []]) assert.equal(new Guide(bad).i, 0); assert.equal(new Guide(4).i, 4); assert.ok(new Guide('done').over); });
test('Fern gives nothing away', () => { const all = JSON.stringify([FERN, LESSONS]).toLowerCase(); for (const word of ['whale', 'lighthouse', 'burrow', 'aurora', 'mill', 'constellation', 'party', ...Object.values(FAVORS).map((f) => `${f.name.toLowerCase()}\\b`)]) assert.ok(!new RegExp(`\\b${word}`).test(all), word); });
test('Fern waits in view of where the walk begins, a few steps away', () => {
  for (let seed = 1; seed <= 24; seed++) { const w = new World({ seed }), { start, folk } = populate(w), d = folk.fern.dir.clone().sub(start.dir), side = Math.abs(d.dot(start.look.clone().cross(start.dir))) * w.radius; assert.ok(d.dot(start.look) > 0 && side < 1.6 && d.length() * w.radius > 1.95, `seed ${seed}: ${side}`); assert.ok(w.height(folk.fern.dir) > w.sea); }
});
