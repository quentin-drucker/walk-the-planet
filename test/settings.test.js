import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, defaults, ITEMS, LOOKS } from '../src/settings.js';

test('defaults are valid and survive a round trip', () => { const d = defaults(); assert.deepEqual(clean(JSON.parse(JSON.stringify(d))), d); assert.deepEqual(Object.keys(ITEMS.look.options), LOOKS); });
test('damaged settings fall back one by one', () => {
  const s = clean({ look: 'constructor', speed: 99, fov: 60, coat: 'red', invert: 'yes', music: NaN, extra: 1 }), d = defaults();
  assert.equal(s.look, d.look); assert.equal(s.speed, d.speed); assert.equal(s.fov, 60); assert.equal(s.coat, d.coat); assert.equal(s.invert, false); assert.equal(s.music, d.music); assert.ok(!('extra' in s));
  for (const bad of [null, undefined, 3, 'x', []]) assert.deepEqual(clean(bad), d);
});
