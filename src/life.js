// Who lives on the planet and what there is to play with: only places, worked out from the planet's number. No rendering here.
import { Vector3 } from 'three';
import { clamp, offset, random, smooth, tangents } from './world.js';

export const FOLK = ['hazel', 'moss', 'quill', 'otto', 'bo', 'marigold', 'luma', 'gus', 'fern'];

/** The direction along the ground from one place toward another. */
export const toward = (from, to) => { const v = to.clone().addScaledVector(from, -to.dot(from)); return v.lengthSq() < 1e-9 ? tangents(from)[0].clone() : v.normalize(); };

export function populate(w) {
  const rnd = random(w.seed * 15485863), R = w.radius, S = w.sites, taken = [], away = (a, b) => a.angleTo(b) * R;
  const lift = (d) => w.height(d) - w.sea, dry = (d) => { const h = lift(d); return h > 0.15 && h < 2.3; };
  const free = (d, pad) => w.solids.every((s) => away(s.dir, d) > s.r + pad) && w.stars.every((s) => away(s.dir, d) > 0.8) && taken.every((t) => away(t, d) > pad + 0.3);
  /** A clear spot between `lo` and `hi` from a place. Searches wider when the neighborhood is full or under water. */
  const spot = (from, lo, hi, { pad = 0.45, ok = dry } = {}) => {
    let spare = null;
    for (let i = 0; i < 500; i++) {
      const [t, b] = tangents(from), a = rnd() * 6.283, d = offset(from, t.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)).normalize(), lo + rnd() * (hi - lo) * (1 + i / 120), R);
      if (!ok(d)) continue; spare ??= d;
      if (free(d, pad)) { taken.push(d); return d; }
    }
    const d = spare ?? offset(from, tangents(from)[0], lo, R); taken.push(d); return d;
  };
  const at = (dir, more) => ({ dir, h: Math.max(w.height(dir), w.sea - 0.1), ...more });
  const beside = (site, to, m, any) => spot(offset(site.dir, toward(site.dir, to.dir), m, R), 0, 0.7, any ? { ok: () => true } : undefined);

  // the villagers, each near the place that is theirs
  const homes = {
    hazel: beside(S.house, S.camp, 2.1), moss: beside(S.mill, S.camp, 1.9), quill: beside(S.stones, S.camp, 2.7),
    otto: beside(S.light, S.house, 1.7), bo: beside(S.peak, S.stones, 1.7, true),
    marigold: spot(S.camp.dir, 4.5, 11, { pad: 0.7, ok: (d) => { const h = lift(d); return h > 0.12 && h < 0.5; } }),
    luma: spot(S.camp.dir, 3, 4.5),
  };
  const life = { folk: {} };
  for (const [name, dir] of Object.entries(homes)) life.folk[name] = at(dir, { name, face: toward(dir, name === 'marigold' ? S.camp.dir : name === 'bo' ? S.stones.dir : S.camp.dir) });
  const g = S.camp.dir.clone().lerp(S.house.dir, 0.5).normalize(); life.folk.gus = at(g, { name: 'gus', face: toward(g, S.house.dir) });
  for (const f of Object.values(life.folk)) { f.solid = { kind: 'folk', name: f.name, dir: f.dir, h: f.h, r: f.name === 'bo' ? 0.4 : f.name === 'gus' ? 0.34 : 0.24, top: 0.9 }; w.solids.push(f.solid); }

  // what the villagers are missing
  life.berries = Array.from({ length: 5 }, () => at(spot(S.house.dir, 3, 9)));
  life.ducklings = Array.from({ length: 4 }, () => at(spot(homes.marigold, 4, 10)));
  const hidden = [...w.props.oak, ...w.props.pine, ...w.props.rock, ...w.props.bush].filter((p) => { const d = away(p.dir, S.camp.dir); return d > 4 && d < 16; }).sort((a, b) => a.tint - b.tint), hides = [];
  for (const p of hidden) { if (hides.length === 3) break; const d = offset(p.dir, toward(p.dir, S.camp.dir).negate(), p.r + 0.42, R); if (dry(d) && free(d, 0.25) && hides.every((h) => away(h, d) > 4)) { hides.push(d); taken.push(d); } }
  while (hides.length < 3) hides.push(spot(S.camp.dir, 5, 12));
  life.hides = hides.map((d) => at(d));
  const wet = []; for (let i = 0; i < 900; i++) { const d = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); if (lift(d) < -0.55) wet.push({ d, k: away(d, S.light.dir) }); } wet.sort((a, b) => a.k - b.k);
  const sea = []; for (const { d } of wet) { if (sea.length === 3) break; if (sea.every((s) => away(s, d) > 4)) sea.push(d); }
  while (sea.length < 3) sea.push(spot(S.light.dir, 3, 9)); // a very dry planet: they washed up on land
  life.bottles = sea.map((dir) => ({ dir, h: Math.max(w.height(dir), w.sea - 0.06) }));

  // things to play with
  const open = (d) => dry(d) && w.ground(d).rock < 0.4;
  life.drafts = [S.camp, S.stones, S.light].map((s) => at(spot(s.dir, 4, 8, { pad: 1.1, ok: open }), { r: 1.25, top: 8 }));
  life.burrows = ['camp', 'mill', 'light'].map((k) => at(spot(S[k].dir, 2.8, 5, { pad: 0.7 }), { near: k }));
  life.scopes = [spot(S.camp.dir, 2.7, 4.2), spot(S.peak.dir, 1.2, 2.4, { ok: () => true })].map((d) => at(d)); for (const t of life.scopes) w.solids.push({ kind: 'scope', dir: t.dir, h: t.h, r: 0.16, top: 0.8 });
  life.ball = at(spot(S.camp.dir, 2.6, 4.5));
  life.clocks = Array.from({ length: 18 }, () => at(spot(new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), 0, 3, { pad: 0.35, ok: (d) => dry(d) && w.ground(d).path < 0.2 && w.ground(d).sand < 0.5 }), { size: 0.85 + rnd() * 0.4 }));
  // the walk begins by the fire, with the guide in view. Placed last, so older planets stay as they were
  const begin = offset(S.camp.dir, toward(S.camp.dir, S.house.dir), 2.3, R), ahead = toward(begin, S.camp.dir).applyAxisAngle(begin, 0.28); life.start = { dir: begin, look: ahead };
  let post = null; for (let i = 0; i < 84 && !post; i++) { const a = (0.26 + Math.floor(i / 12) * 0.07) * (i % 2 ? 1 : -1), d = offset(begin, ahead.clone().applyAxisAngle(begin, a), 2.2 + (Math.floor(i / 2) % 6) * 0.2, R); /* close to the middle, so a phone shows her too */ if (dry(d) && free(d, 0.32) && away(d, S.camp.dir) > 1.1) post = d; }
  post ??= spot(begin, 1.8, 3); life.folk.fern = at(post, { name: 'fern', face: toward(post, begin) }); life.folk.fern.solid = { kind: 'folk', name: 'fern', dir: post, h: life.folk.fern.h, r: 0.24, top: 0.9 }; w.solids.push(life.folk.fern.solid);
  // where everyone stands when they come to the fire together
  life.party = Object.fromEntries(FOLK.map((name, i) => { const [t, b] = tangents(S.camp.dir), a = 0.75 + (i / FOLK.length) * 6.283, d = offset(S.camp.dir, t.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)).normalize(), 1.75, R); return [name, at(d, { face: toward(d, S.camp.dir) })]; }));
  return life;
}

/** Where the snail is on its round: along each trail and back again, a hand's width at a time. */
export function snailAt(w, time) {
  const t = w.trails[0], span = Math.acos(clamp(t.a.dot(t.b), -1, 1)), lap = (time * 0.11) / (span * w.radius) + 0.35, k = lap % 2 < 1 ? lap % 1 : 1 - (lap % 1), f = 0.28 + k * 0.44, d = t.a.clone().multiplyScalar(Math.cos(f * span)).addScaledVector(t.ea, Math.sin(f * span)).normalize();
  return { dir: d, face: toward(d, lap % 2 < 1 ? t.b : t.a) };
}

/** Night is 1, day is 0, at a place under this sun. */
export const nightAt = (dir, sun) => smooth(0.16, -0.16, dir.dot(sun));
