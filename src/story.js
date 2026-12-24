// Brings the planet's life on stage: villagers, their favors, toys, animals and wishes. The rules live in journey.js, the places in life.js.
import * as THREE from 'three';
import { clamp, offset, random, smooth, tangents } from './world.js';
import { populate, snailAt, toward } from './life.js';
import { Ball, follow } from './toys.js';
import { company, bodies } from './folk.js';
import { Heavens } from './heavens.js';
import { FAVORS, Journey, JOBS, NAMES, clearJourneys, loadJourney, saveJourney } from './journey.js';
import { loadGuide, saveGuide } from './guide.js';
import { LOOK, slot } from './looks.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), ONE = V(1, 1, 1), pick = (a) => a[Math.floor(Math.random() * a.length)], ease = (rate, dt) => 1 - Math.exp(-rate * dt);
/** What hangs in the air of each look: shape (0 soft, 1 leaf, 2 drop, 3 spark), colors, size, how it falls, how much there is. */
const AIR = {
  storybook: { shape: 1, colors: ['petal', 'petal2', 'white'], size: 0.075, fall: 0.35, rate: 5 }, realistic: { shape: 0, colors: ['star', 'white'], size: 0.02, fall: -0.02, rate: 9 }, cartoon: { shape: 3, colors: ['white', 'star', 'petal3'], size: 0.09, fall: -0.25, rate: 5 },
  clay: { shape: 0, colors: ['petal', 'star', 'umbrella'], size: 0.035, fall: 0.3, rate: 3 }, papercraft: { shape: 1, colors: ['roof', 'star', 'umbrella', 'petal', 'white'], size: 0.075, fall: 0.6, rate: 6 }, pixel: { shape: 3, colors: ['star', 'white'], size: 0.07, fall: -0.15, rate: 4 }, engraving: { shape: 1, colors: ['dark'], size: 0.05, fall: 0.1, rate: 3 },
};
const WISHES = ['fireworks', 'petals', 'light', 'aurora', 'shower'];
const WISHED = { fireworks: 'Your wish went up with a bang.', petals: 'Your wish is falling all around you.', light: 'You wished to be light as a feather. Jump!', aurora: 'Your wish is hanging in the sky.', shower: 'You wished for more wishes. Look up!' };
const LABEL = { scope: 'Look through the telescope', wish: 'Make a wish' };

export class Story {
  /** app: { s, ui, sound, planet, camera, state, warp(dir, look), rebuild(), walker(), lookUp(dir) } */
  constructor(app) {
    Object.assign(this, app); this.sets = {}; this.skies = {}; this.group = new THREE.Group(); this.planet.scene.add(this.group); this.heavens = new Heavens(this.planet); this.t = 0; this.close = 0; this.gazing = false; this.gaze = 0; this.air = 0; this.wish = 0; this.light = 0; this.show = 0; this.rain = 0; this.party = 0; this.guide = loadGuide(); this.call = 1.5;
  }

  // ---------------------------------------------------------------- setting up
  enter(world) {
    const again = this.world?.seed === world.seed; this.world = world; const life = (world.life ??= populate(world)); if (!again) this.journey = loadJourney(world.seed); const j = this.journey; world.stars.forEach((s, i) => { s.found = j.stars.has(i); });
    this.end(); this.gazing = false; this.party = 0; this.song = null; this.missed = 0; this.pushes = 0; this.pushed = -9; this.snail = 0; this.tune = j.tune(random(world.seed * 77)); this.ball = new Ball(world, life.ball); this.said = new Set(); this.gather = null;
    this.cast = Object.values(life.folk).map((f, i) => ({ ...f, home: f.dir.clone(), dir: f.solid.dir = f.dir.clone(), face: f.face.clone(), rest: f.face.clone(), blink: 1 + i * 0.6, nod: 0, hop: 0, size: 1, turn: 0, phase: i * 1.7 }));
    this.who = Object.fromEntries(this.cast.map((c) => [c.name, c])); this.ducks = life.ducklings.map((d, i) => ({ dir: d.dir.clone(), lost: d.dir, face: tangents(d.dir)[0].clone(), state: j.done('marigold') || j.favors.marigold.have.has(i) ? 'home' : 'lost', i, hop: 0, step: i, peep: 2 + i }));
    for (const d of this.ducks) if (d.state === 'home') d.dir.copy(this.nest(d.i)); this.clocks = life.clocks.map(() => ({ grown: 1, wait: 0 })); this.birds = { state: 'sit', at: this.perch(), t: 0 }; this.leap = { wait: 3 }; this.flies = Array.from({ length: 28 }, (_, i) => ({ home: this.meadow(), a: i * 2.1, speed: 0.6 + Math.random() * 0.5 }));
    const r = random(world.seed * 53); this.whaleAxis = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); this.whaleDir = tangents(this.whaleAxis)[0].clone(); this.sing = 9; this.heavens.lit = {}; if (this.hiding()) { const c = this.who.luma; c.dir.copy(life.hides[j.count('luma')].dir); } this.track();
  }
  nest(i) { const m = this.world.life.folk.marigold.dir, [t, b] = tangents(m), a = i * 1.35 + 0.6; return offset(m, t.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)).normalize(), 0.55 + (i % 2) * 0.16, this.world.radius); }
  meadow() { const list = this.world.props.flower.length ? this.world.props.flower : this.world.life.clocks; return pick(list).dir; }
  perch() { const w = this.world; for (let i = 0; i < 60; i++) { const d = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), h = w.height(d) - w.sea; if (h > 0.2 && h < 1.4 && w.solids.every((s) => s.dir.angleTo(d) * w.radius > s.r + 0.9)) return d; } return w.life.clocks[0].dir; }

  /** Shapes for a look. Kept, because making them takes a moment; `prepare` in main asks for them early. */
  shapes(look) { const L = LOOK[look], k = L.family === 'facet' ? 'facet' : 'smooth'; return { ...(this.sets[k] ??= company(look, L)), ...(this.skies[look] ??= bodies(look, L)) }; }

  dress(look) {
    this.look = look; const G = this.shapes(look), P = this.planet, solid = P.material('solid'), prop = P.material('prop'), R = this.world.radius, life = this.world.life;
    this.group.traverse((o) => { if (o.isInstancedMesh) { o.dispose(); o.geometry.dispose(); } }); this.group.clear();
    const add = (geo, parent = this.group, mat = solid) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; }, many = (geo, n, mat = prop, tint = () => 0.5) => { const own = geo.clone(); own.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => tint(i)), 1)); const m = new THREE.InstancedMesh(own, mat, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.group.add(m); return m; };
    for (const c of this.cast) { const g = G[c.name]; c.root = new THREE.Group(); this.group.add(c.root); c.body = new THREE.Group(); c.root.add(c.body); add(g.body, c.body); c.head = new THREE.Group(); c.head.position.y = g.neck; c.body.add(c.head); add(g.head, c.head); c.eyes = add(g.eyes, c.head); c.eyes.castShadow = false; c.mark = add(G.mark, c.root); c.mark.position.y = g.tall + 0.2; c.mark.castShadow = false; c.tall = g.tall; }
    const lay = (geo, list, up = 0) => list.map((p, i) => { const m = add(geo); this.stand(m, p.dir, R + p.h + up, tangents(p.dir)[0].clone().applyAxisAngle(p.dir, i * 2.3)); return m; });
    this.berryM = lay(G.berry, life.berries); this.bottleM = lay(G.bottle, life.bottles); this.duckM = this.ducks.map(() => add(G.duckling)); this.ballM = add(G.ball); lay(G.pebbles, life.drafts, -0.01); lay(G.burrow, life.burrows, -0.02); this.scopeM = life.scopes.map((p) => { const m = add(G.scope); this.stand(m, p.dir, R + p.h - 0.02, toward(p.dir, this.world.sites.camp.dir).negate()); return m; });
    const n = life.clocks.length; this.stems = many(G.stem, n); this.puffM = many(G.puff, n); life.clocks.forEach((p, i) => { const [t] = tangents(p.dir); this.stems.setMatrixAt(i, this.pose(M, p.dir, R + p.h - 0.02, t, p.size)); });
    this.ring = add(G.ring); this.hover = add(G.hover); for (const m of [this.ring, this.hover]) { m.visible = m.castShadow = m.receiveShadow = false; }
    this.wingM = many(G.wing, 56, P.material('blade'), (i) => (Math.floor(i / 2) * 0.37) % 1); this.wingM.castShadow = false; this.birdM = many(G.bird, 7); this.birdWingM = many(G.birdWing, 14); this.fishM = add(G.fish); this.fishM.visible = false;
    this.whale = new THREE.Group(); this.group.add(this.whale); add(G.whale, this.whale); this.fins = [-1, 1].map((s) => { const f = add(G.fin, this.whale); f.position.set(s * 0.6, -0.28, 0.75); f.scale.x = s; return f; }); this.tail = add(G.tail, this.whale); this.tail.position.set(0, 0.18, -2.15);
    this.heavens.build(look, G);
  }

  pose(m, dir, r, face, size = 1) { const x = V().crossVectors(dir, face).normalize(), z = V().crossVectors(x, dir); return m.makeBasis(x, dir, z).scale(typeof size === 'number' ? V(size, size, size) : size).setPosition(dir.x * r, dir.y * r, dir.z * r); }
  stand(o, dir, r, face, size = 1) { this.pose(M, dir, r, face); o.quaternion.setFromRotationMatrix(M); o.position.copy(dir).multiplyScalar(r); o.scale.setScalar(size); return o; }
  floor(dir) { return Math.max(this.world.height(dir), this.world.sea - 0.05); }
  /** False when the planet itself is in the way. */
  seen(p) { const C = this.camera.position, D = C.length(), r = p.length(), R = this.world.radius * 0.97; return p.dot(C) / (D * r) > Math.cos(Math.acos(clamp(R / D)) + Math.acos(clamp(R / r)) + 0.05); }
  gap(dir) { return this.walker().dir.distanceTo(dir) * this.world.radius; }
  at(dir, up = 0) { return dir.clone().multiplyScalar(this.world.radius + this.floor(dir) + up); }
  pan(dir) { const w = this.walker(), x = w.look.clone().cross(w.dir); return clamp(dir.clone().sub(w.dir).multiplyScalar(this.world.radius * 0.18).dot(x), -0.8, 0.8); }
  near(dir, reach = 9) { return smooth(reach, 1, this.gap(dir)); }
  puffs(at, up, n, o = {}, out = 0.9, rise = 1.4) { const [t, b] = tangents(up); for (let i = 0; i < n; i++) this.planet.puff(at, V().addScaledVector(t, (Math.random() - 0.5) * out * 2).addScaledVector(b, (Math.random() - 0.5) * out * 2).addScaledVector(up, rise * (0.4 + Math.random() * 0.7)), { life: 0.9, size: 0.07, color: 'star', shape: 3, ...o }); }
  keep() { saveJourney(this.world.seed, this.journey); this.track(); }

  /** Lay a marker on the ground, around something or on a bare spot. */
  lay(m, dir, size, t) { this.stand(m, dir, this.world.radius + this.floor(dir) + 0.1, tangents(dir)[0].clone().applyAxisAngle(dir, t), size * (this.look === 'storybook' ? 1.4 : 1)); m.visible = true; } // the brush filter would paint over a thinner one
  /** Everything that can be clicked: where it is, how big it looks, how close to walk, and what to do there. */
  targets() {
    const W = this.world, L = W.life, S = W.sites, j = this.journey, out = [], put = (dir, up, size, reach, key) => out.push({ dir, up: this.floor(dir) + up, size, reach, key });
    for (const c of this.cast) if (c.name === 'luma' && this.hiding()) put(c.dir, 0.5, 0.45, 0.4); else put(c.dir, c.tall * 0.5, c.tall * 0.6, c.solid.r + 0.7, 'talk:' + c.name);
    L.scopes.forEach((p, i) => put(p.dir, 0.5, 0.45, 0.6, 'scope:' + i)); L.burrows.forEach((p, i) => put(p.dir, 0.1, 0.5, 0.45, 'burrow:' + i)); put(S.camp.dir, 0.3, 0.6, 1.05, 'camp'); put(S.mill.dir, 1.3, 1.1, 1.4, 'mill'); put(S.light.dir, 1.4, 1, 1.25, 'light');
    for (const c of W.chimes) put(c.dir, 0.5, 0.4, c.r + 0.26); for (const s of W.stars) if (!s.found) put(s.dir, s.h - this.floor(s.dir), 0.4, 0.15);
    if (!j.done('hazel')) L.berries.forEach((p, i) => j.favors.hazel.have.has(i) || put(p.dir, 0.12, 0.25, 0.25)); if (!j.done('otto')) L.bottles.forEach((p, i) => j.favors.otto.have.has(i) || put(p.dir, 0.12, 0.3, 0.3)); for (const d of this.ducks) if (d.state === 'lost') put(d.dir, 0.12, 0.25, 0.6); put(this.ball.dir, 0.27, 0.35, 0.1); L.clocks.forEach((p, i) => this.clocks[i].grown === 1 && put(p.dir, 0.42, 0.2, 0.2)); return out;
  }

  // ---------------------------------------------------------------- what E does
  /** The closest thing to use, as [key, how close from 0 to 1]. */
  close_to() {
    const w = this.walker(), L = this.world.life, out = []; if (this.gazing) return ['scope', 0]; if (!w.grounded && !w.swimming) return null;
    for (const c of this.cast) if (!(c.name === 'luma' && this.hiding()) && !(c.name === 'moss' && this.journey.active('moss') && !this.journey.ready('moss') && this.gap(this.world.sites.mill.dir) < 1.5)) out.push(['talk:' + c.name, this.gap(c.dir) / (c.solid.r + 1.05)]);
    L.scopes.forEach((p, i) => out.push(['scope:' + i, this.gap(p.dir) / 0.85])); L.burrows.forEach((p, i) => out.push(['burrow:' + i, this.gap(p.dir) / 0.75])); out.sort((a, b) => a[1] - b[1]); if (out[0][1] < 1) return out[0]; return this.wish > 0 ? ['wish', 0.999] : null;
  }
  label(key) { const [k, v] = key.split(':'); return k === 'talk' ? `Talk to ${NAMES[v]}` : k === 'burrow' ? (this.journey.done('moss') ? 'Hop into the burrow' : 'Look into the burrow') : this.gazing ? 'Look away' : LABEL[k]; }
  act(key) {
    if (this.talk) return this.next(); const [k, v] = key.split(':');
    if (k === 'talk') this.speak(v); else if (k === 'scope') { this.gazing = !this.gazing; this.sound.play('switch', { up: this.gazing }); if (this.gazing) this.ui.say('Drag to look around the sky.', 3500); this.named = null; this.ui.caption(null); }
    else if (k === 'wish') this.grant(); else if (k === 'burrow') this.dig(+v);
  }
  dig(i) {
    const L = this.world.life; if (!this.journey.done('moss')) { this.sound.play('knock'); this.ui.say(this.journey.active('moss') ? 'Too dark to go in yet. Moss will show you the way once the mill is turning.' : 'It goes a long way down. Somebody at the windmill must have dug it.', 4500); return; }
    const to = L.burrows[(i + 1) % L.burrows.length], w = this.walker(); this.puffs(this.at(w.dir, 0.1), w.dir, 14, { color: 'path', shape: 0, size: 0.14, grow: 1.5 }); this.sound.play('burrow'); this.warp(to.dir, toward(to.dir, this.world.sites[to.near].dir)); w.vy = 4.6; w.grounded = false; w.alt += 0.05; w.air = 0; this.puffs(this.at(to.dir, 0.1), to.dir, 18, { color: 'path', shape: 0, size: 0.14, grow: 1.5 }, 1.2, 2);
  }

  // ---------------------------------------------------------------- talking
  speak(name) {
    const c = this.who[name], w = this.walker(); if (name === 'fern') this.journey.met.add(name); const said = name === 'fern' ? this.guide.talk() : this.journey.talk(name, { look: this.look, hint: this.journey.hint(this.world, c.dir) }); this.open(c, said.lines, said.then); w.face.copy(toward(w.dir, c.dir)); this.keep();
  }
  open(c, lines, then) { this.talk = { c, lines, then, i: 0, shown: 0, held: 0 }; this.sound.play('hello', { who: c.name, pan: this.pan(c.dir) }); this.line(); }
  line() { const t = this.talk; t.shown = 0; t.wait = 0.12; this.ui.speech({ name: NAMES[t.c.name], job: JOBS[t.c.name], text: t.lines[t.i], more: t.i < t.lines.length - 1 }); }
  next() { const t = this.talk; if (t.shown < t.lines[t.i].length) { t.shown = 1e3; this.ui.typed(1e3); return; } this.sound.play('tap'); if (++t.i < t.lines.length) this.line(); else this.end(); }
  /** Closes the conversation. What it starts still happens when you walk off halfway. */
  end() {
    const w = this.walker(), t = this.talk; if (!t) return; this.talk = null; this.ui.speech(null); const name = t.c.name, F = FAVORS[name];
    if (t.then === 'start') { this.sound.play('quest'); this.latest = name; if (name === 'luma') this.hide(); if (name === 'quill') this.play(); }
    if (name === 'fern' && t.then) { this.learn(t.then); if (t.then === 'back') { this.sound.play('done'); t.c.hop = 2; this.ui.say('Every control is listed under the question mark.', 7000); } }
    if (t.then === 'again') { this.latest = name; if (name === 'quill') this.play(); }
    if (t.then === 'found') { if (this.journey.ready('luma')) this.appear(this.who.luma, this.who.luma.home); else this.hide(); }
    if (t.then === 'finish') {
      this.sound.play('done'); t.c.hop = 2.4; this.puffs(this.at(t.c.dir, 0.8), t.c.dir, 30, { life: 1.4, size: 0.1 }, 1.6, 2.2); const up = this.heavens.at[name]; this.ui.say(name === 'moss' ? `The burrows are open, and ${F.sky} is in the sky.` : `A new constellation: ${F.sky}.`, 8000, up.dot(w.dir) > 0.25 ? this.upward(up) : undefined); for (let i = 0; i < 3; i++) this.heavens.fall(this.camera, { big: 1.3 }); if (name === 'quill') this.heavens.wished = 40; if (name === 'marigold') for (const d of this.ducks) d.hop = 2;
      this.check();
    }
    this.track();
  }
  // ---------------------------------------------------------------- the guide
  /** Something Fern teaches was tried. `n` counts toward it; for jumps it is how many in a row. */
  learn(id, n) {
    const g = this.guide, was = g.now; if (was?.id !== id) return; const got = id === 'flip' ? g.chain(n) : g.did(id, n); if (!got) { if (id === 'flip') this.ui.lesson(g); return; }
    saveGuide(g); if (was.cheer) { this.sound.play('got', { n: 1 + (g.i % 5), of: 9 }); this.who.fern.hop = 0.9; for (let i = 0; i < 3; i++) setTimeout(() => this.sound.babble('aeo'[i], { who: 'fern', pan: this.pan(this.who.fern.dir), loud: i === 0 }), 180 + i * 90); } this.ui.lesson(g, was.cheer);
  }
  skip(all) { if (all) this.guide.stop(); else { if (this.guide.now?.id === 'walk') this.guide.next(); this.guide.next(); } saveGuide(this.guide); this.ui.lesson(this.guide); this.sound.play('tap'); }
  tour() { this.guide.go('look'); saveGuide(this.guide); this.ui.lesson(this.guide); }
  /** The button in a message that turns the view to something overhead. */
  upward(dir) { return ['Look up', () => this.lookUp(dir)]; }

  typing(dt) {
    const t = this.talk, text = t.lines[t.i]; if (this.gap(t.c.dir) > t.c.solid.r + 2.4) return this.end(); if (t.shown >= text.length || (t.wait -= dt) > 0) return;
    const before = Math.floor(t.shown); t.shown = Math.min(text.length, t.shown + dt * (t.c.name === 'gus' || t.c.name === 'quill' ? 24 : 34)); const now = Math.floor(t.shown); if (now === before) return; this.ui.typed(now); const ch = text[now - 1];
    if (/[.!?]/.test(ch) && now < text.length) t.wait = 0.26; else if (ch === ',') t.wait = 0.12; if (now % 2 === 0 && /[a-z]/i.test(ch)) { const loud = /[A-Z]/.test(ch) && /[A-Z]/.test(text[now] ?? ''); this.sound.babble(ch, { who: t.c.name, pan: this.pan(t.c.dir), loud, rise: /[?]/.test(text.slice(now, now + 6)) }); t.c.nod = loud ? 1.4 : 1; }
  }
  /** The one line under the star count: what you are doing for whom. */
  track() {
    const j = this.journey, open = Object.keys(FAVORS).filter((k) => j.active(k)), k = open.includes(this.latest) ? this.latest : open.find((k) => j.ready(k)) ?? open[0]; if (!k) return this.ui.quest(null, j); const F = FAVORS[k], many = F.need > 1;
    this.ui.quest(j.ready(k) ? `Go back to ${F.name}` : many ? `${j.count(k)} of ${F.need} ${F.goal}` : `Find ${F.goal}`, j);
  }
  /** Something for a favor was found. */
  got(name, i, at) { if (!this.journey.add(name, i)) return false; this.latest = name; this.sound.play('got', { n: this.journey.count(name), of: FAVORS[name].need }); if (at) this.puffs(at, at.clone().normalize(), 14); if (this.journey.ready(name) && name !== 'luma') this.ui.say(`That is everything. ${FAVORS[name].name} will be glad.`, 4500); this.keep(); return true; }
  lonely(key, text) { if (this.said.has(key) || this.talk) return; this.said.add(key); this.ui.say(text, 5000); }

  // ---------------------------------------------------------------- favors that need watching
  hiding() { return this.journey.active('luma') && !this.journey.ready('luma') && !(this.talk?.c.name === 'luma'); }
  appear(c, dir) { this.puffs(this.at(c.dir, 0.4), c.dir, 14, { color: 'light' }); c.dir.copy(dir); c.rest = toward(dir, this.world.sites.camp.dir); c.face.copy(c.rest); c.size = 0.2; this.puffs(this.at(dir, 0.4), dir, 14, { color: 'light' }); }
  hide() { const c = this.who.luma, n = this.journey.count('luma'); if (n > 2) return; this.appear(c, this.world.life.hides[n].dir); this.sound.play('giggle', { pan: this.pan(c.dir) }); this.giggle = 2.5; }
  play() { this.journey.clear('quill'); this.song = { i: -1, wait: 0.7 }; this.track(); }
  /** The traveler touched a standing stone. */
  rung(note) {
    if (!this.journey.active('quill') || this.journey.ready('quill') || this.song) return; const want = this.tune[this.journey.count('quill')];
    if (note === want) { this.got('quill', this.journey.count('quill')); this.missed = 0; } else { this.missed++; this.sound.play('wrong'); this.ui.say('Not quite. Listen once more.', 2800); this.song = { i: -1, wait: 1.5 }; this.journey.clear('quill'); this.keep(); }
  }
  /** The traveler pushed the sails. */
  push() { const j = this.journey; if (!j.active('moss') || j.ready('moss')) return; if (this.t - this.pushed > 2.2) j.clear('moss'); this.pushed = this.t; this.latest = 'moss'; this.got('moss'); if (j.ready('moss')) { this.state.spin = 16; const m = this.world.sites.mill.dir; this.puffs(this.at(m, 1.6), m, 40, { color: 'white', shape: 0, size: 0.16, grow: 2, life: 1.8, alpha: 0.6 }, 1.8, 1.4); } }
  star(i) { this.journey.stars.add(i); this.keep(); this.check(); }
  check() { if (this.journey.complete && this.journey.stars.size === 12 && !this.party) this.gather = 3.5; }
  celebrate() { this.party = 100; this.state.fire = true; for (const c of this.cast) { const p = this.world.life.party[c.name]; this.appear(c, p.dir); c.rest = p.face.clone(); c.hop = 3; } this.sound.play('finale'); this.show = 16; this.ui.say('Everyone has come to the campfire. They are waiting for you.', 9000); }
  goHome() { for (const c of this.cast) { this.appear(c, c.home); } }
  /** Forget this planet's story. Returns how to bring it back. */
  /** Forget everything on every planet, Fern's lessons too, and begin at the campfire. Returns the undo. */
  startOver() {
    const back = clearJourneys(), undo = this.restart(), g = this.guide, i = g.i, start = this.world.life.start, lesson = () => { saveGuide(g); this.ui.lesson(g); }; g.go('walk'); lesson(); this.warp(start.dir, start.look);
    return () => { back(); undo(); g.i = i; g.have = 0; lesson(); };
  }
  restart() { const old = this.journey.save(), begin = (data) => { this.journey = new Journey(data); this.enter(this.world); this.rebuild(); this.keep(); }; begin(null); return () => begin(old); }

  // ---------------------------------------------------------------- wishes
  grant() { this.wish = 0; const w = pick(WISHES.filter((k) => k !== this.last)); this.last = w; this.sound.play('wish'); this.ui.say(WISHED[w], 6000, ['fireworks', 'aurora', 'shower'].includes(w) ? this.upward() : undefined); const me = this.walker(); this.puffs(this.at(me.dir, 0.9), me.dir, 24, { life: 1.3 }, 1, 2.6); if (w === 'fireworks') this.show = 8; if (w === 'petals') this.rain = 14; if (w === 'light') this.light = 22; if (w === 'aurora') this.heavens.wished = 45; if (w === 'shower') this.heavens.left = 24; }
  firework() { const w = this.walker(), [t, b] = tangents(w.dir), a = Math.random() * 6.3, out = V().addScaledVector(w.look, 5 + Math.random() * 4).addScaledVector(t, Math.cos(a) * 3).addScaledVector(b, Math.sin(a) * 3), at = this.at(w.dir, 4 + Math.random() * 2).add(out), color = pick(['star', 'petal', 'umbrella', 'petal2', 'light', 'petal3']), n = this.s.calm ? 14 : 34; for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y), v = V(Math.cos(i * 2.4) * q, y, Math.sin(i * 2.4) * q).multiplyScalar(3.4 + Math.random() * 0.5); this.planet.puff(at, v, { life: 1.5, size: 0.17, color, shape: 3, drag: 1.7, fall: 0.9 }); } this.sound.play('firework', { pan: this.pan(at.clone().normalize()) }); }

  // ---------------------------------------------------------------- every frame
  update(dt, live, hour) {
    this.t += dt; const { s, planet: P, sound, world: W } = this, L = LOOK[this.look], R = W.radius, w = this.walker(), j = this.journey, t = L.frames ? Math.floor(this.t * L.frames) / L.frames : this.t, sun = P.u.uSun.value, me = this.at(w.dir, 0.4), day = smooth(-0.15, 0.2, w.dir.dot(sun)); this.step = L.frames ? Math.floor(this.t * L.frames) !== this.beat : true; this.beat = Math.floor(this.t * (L.frames ?? 0));
    this.close += ((this.talk ? 1 : 0) - this.close) * ease(5, dt); this.gaze += ((this.gazing ? 1 : 0) - this.gaze) * ease(4, dt); if (this.gaze < 0.01 && !this.gazing) this.gaze = 0; if (this.gazing && w.speed > 0.6) { this.gazing = false; this.ui.caption(null); }
    if (live && this.talk) this.typing(dt); if (live) { this.watch(dt, me); this.wish = Math.max(0, this.wish - dt); this.light = Math.max(0, this.light - dt); if (this.gather && !this.talk && (this.gather -= dt) <= 0) { this.gather = null; this.celebrate(); } if (this.party > 0 && (this.party -= dt) <= 0) { this.party = -1; this.goHome(); } }
    this.folk(dt, t, w, live, day); this.things(dt, t, w, live, me); this.animals(dt, t, w, live, day, me);
    if (this.show > 0) { this.show -= dt; if ((this.bang = (this.bang ?? 0) - dt) < 0) { this.bang = 0.35 + Math.random() * 0.6; this.firework(); } }
    if (this.rain > 0) this.rain -= dt; const A = AIR[this.look], rate = this.rain > 0 ? 60 : live ? A.rate * Math.min(1.5, s.life) * (s.weather === 'clear' ? 1 : 0.3) * (s.calm ? 0.4 : 1) : 0; this.air += rate * dt;
    while (this.air > 1) { this.air--; const [a, b] = tangents(w.dir), p = me.clone().addScaledVector(a, (Math.random() - 0.5) * 12).addScaledVector(b, (Math.random() - 0.5) * 12).addScaledVector(w.dir, (this.rain > 0 ? 2.5 : 0.2) + Math.random() * 3), v = a.clone().multiplyScalar(0.25 * s.wind).addScaledVector(b, (Math.random() - 0.5) * 0.4); P.puff(p, v, { life: 3.5 + Math.random() * 2, size: this.rain > 0 ? 0.11 : A.size * (0.7 + Math.random() * 0.6), color: pick(this.rain > 0 ? ['petal', 'petal2', 'petal3'] : A.colors), shape: this.rain > 0 ? 1 : A.shape, fall: this.rain > 0 ? 0.8 : A.fall, drag: 0.5, alpha: A.shape === 0 ? 0.6 : 0.85 }); }
    this.heavens.update(dt, { s, camera: this.camera, hour, journey: j, gaze: this.gaze, live, on: { meteor: (big) => { sound.play('meteor', { big }); if (big && !this.talk && !this.gazing) this.wish = 8; }, shower: () => { sound.play('meteor', { big: true }); this.ui.say('A meteor shower!', 7000, this.upward()); }, rogue: () => sound.play('rogue') } });
    if (this.gazing) { const n = this.heavens.named(this.camera, (k) => (k === 'lantern' ? j.stars.size === 12 : j.done(k))); if (n?.key !== this.named) { this.named = n?.key; if (n) sound.play('tick'); this.ui.caption(n && (n.done ? n.name : n.key === 'lantern' ? `Something with twelve stars in it. You have ${j.stars.size}.` : 'Some stars with nothing between them yet')); } }
  }

  watch(dt, me) { // what is close enough to touch
    const j = this.journey, L = this.world.life, w = this.walker(), R = this.world.radius;
    L.berries.forEach((p, i) => { if (j.done('hazel') || j.favors.hazel.have.has(i) || this.gap(p.dir) > 0.55 || w.alt > p.h + 1) return; if (!this.got('hazel', i, this.at(p.dir, 0.2))) this.lonely('berry', 'A glowberry, humming to itself. Somebody could bake with these.'); });
    L.bottles.forEach((p, i) => { if (j.done('otto') || j.favors.otto.have.has(i) || this.gap(p.dir) > 0.75) return; if (this.got('otto', i, this.at(p.dir, 0.2))) this.ui.say(FAVORS.otto.notes[i], 8000); else this.lonely('bottle', 'A bottle with a letter in it. It looks like somebody wants an answer.'); });
    if (this.hiding() && this.gap(this.who.luma.dir) < 1.15) { const n = j.count('luma'); this.got('luma', n, this.at(this.who.luma.dir, 0.5)); this.who.luma.hop = 1.2; this.open(this.who.luma, [FAVORS.luma.found[n]], 'found'); }
    if (this.hiding() && (this.giggle = (this.giggle ?? 2) - dt) < 0) { const c = this.who.luma; this.giggle = 3.2 + Math.random() * 2; this.sound.play('giggle', { pan: this.pan(c.dir), level: 0.35 + 0.65 * this.near(c.dir, 16) }); this.puffs(this.at(c.dir, 0.9), c.dir, 7, { color: 'light', life: 1.6, size: 0.1 }, 0.5, 1.8); c.hop = 0.5; }
    if (this.song) { const q = this.song; if ((q.wait -= dt) < 0) { q.i++; q.wait = 0.62; if (q.i >= 4) this.song = null; else this.shine(this.tune[q.i], true); } }
    else if (this.missed > 1 && j.active('quill') && !j.ready('quill') && (this.helpAt = (this.helpAt ?? 0) - dt) < 0) { this.helpAt = 0.5; this.shine(this.tune[j.count('quill')], false); } // after two misses the right stone shimmers
    for (const p of L.drafts) if (this.gap(p.dir) < 15 && Math.random() < dt * 16) { const [t, b] = tangents(p.dir), a = this.t * 1.7 + Math.random() * 6.3, r = 0.35 + Math.random() * 0.75, at = this.at(p.dir, Math.random() * 1.2).addScaledVector(t, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r); this.planet.puff(at, V().addScaledVector(t, -Math.sin(a) * 1.1).addScaledVector(b, Math.cos(a) * 1.1).addScaledVector(p.dir, 2.6), { life: 2.4, size: 0.1, color: pick(['white', 'leaf', 'petal2']), shape: Math.random() < 0.5 ? 1 : 0, drag: 0.15, alpha: 0.8 }); }
    for (let i = 0; i < this.clocks.length; i++) { const c = this.clocks[i], p = L.clocks[i]; if (c.wait > 0) { if ((c.wait -= dt) <= 0) c.grown = 0.01; continue; } c.grown = Math.min(1, c.grown + dt * 0.4); if (c.grown < 1 || this.gap(p.dir) > 0.42 || w.alt > p.h + 0.8) continue; c.wait = 25 + Math.random() * 25; c.grown = 0; const at = this.at(p.dir, 0.42 * p.size); this.sound.play('puff', { pan: this.pan(p.dir) }); for (let k = 0; k < 20; k++) this.planet.puff(at, V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.1).addScaledVector(p.dir, 0.7).addScaledVector(w.face, 0.8), { life: 3 + Math.random() * 2, size: 0.075, color: this.look === 'engraving' ? 'dark' : 'white', shape: 3, fall: -0.12, drag: 1.1 }); }
    for (const e of this.ball.step(Math.min(dt, 0.033), w)) { const pan = this.pan(this.ball.dir), k = this.near(this.ball.dir, 12); if (e.type === 'kick') { this.sound.play('kick', { hit: e.hit }); this.puffs(this.at(this.ball.dir), this.ball.dir, 6, { shape: 0, color: 'path' }); } else this.sound.play(e.type === 'plop' ? 'splash' : e.type === 'knock' ? 'knock' : 'bounce', { hit: Math.min(3, e.hit), pan, level: k * Math.min(1, e.hit / 4) }); if (e.type === 'knock' && e.at.kind === 'chime') { const c = this.world.chimes.find((c) => c.dir === e.at.dir); if (c) this.sound.play('chime', { note: c.note, pan, level: k }); } if (e.type === 'knock' && e.at.kind === 'folk') { const c = this.cast.find((c) => c.solid === e.at); if (c) { c.hop = 0.8; this.sound.play('hello', { who: c.name, pan }); } } }
    if (this.wish > 0 && Math.random() < dt * 6) this.puffs(me, w.dir, 1, { life: 1.2 }, 0.8, 1);
  }
  shine(note, loud) { const c = this.world.chimes[note], at = c.dir.clone().multiplyScalar(this.world.radius + c.h + c.top * 0.8); if (loud) { this.planet.chimes[note].userData.ring = 1; this.sound.play('chime', { note, pan: this.pan(c.dir) }); } this.puffs(at, c.dir, loud ? 22 : 3, { color: this.look === 'engraving' ? 'fire' : 'light', life: loud ? 1.1 : 0.8, size: loud ? 0.13 : 0.07 }, 0.9, 1.2); }

  folk(dt, t, w, live, day) {
    const R = this.world.radius, j = this.journey, dance = this.party > 0;
    if (live && this.guide.now && this.s.hints) { // as near as E needs, see close_to
      const f = this.who.fern, gap = this.gap(f.dir); if (gap < f.solid.r + 1.05) this.learn('walk'); else if (this.guide.now.id === 'walk' && (this.call -= dt) < 0) { this.call = 4.5; f.hop = 1.1; this.sound.play('hello', { who: 'fern', pan: this.pan(f.dir) }); } } // hello, over here
    for (const c of this.cast) {
      const talking = this.talk?.c === c, gap = this.gap(c.dir), hiding = c.name === 'luma' && this.hiding();
      if (c.name === 'gus' && !dance && !talking && gap > 1.6) { this.snail += dt; const p = snailAt(this.world, this.snail); c.dir.copy(p.dir); c.rest.copy(p.face); c.home.copy(p.dir); }
      const greet = live && gap < 3.2 && !hiding, to = greet ? toward(c.dir, w.dir) : c.rest; c.face.addScaledVector(c.dir, -c.face.dot(c.dir)).normalize(); const x = V().crossVectors(c.dir, c.face), full = Math.atan2(to.dot(x), to.dot(c.face)); if (Math.abs(full) > 0.6 || talking || !greet) c.face.applyAxisAngle(c.dir, full * ease(talking ? 7 : 3, dt)); const want = greet ? clamp(full, -0.9, 0.9) : Math.sin(this.t * 0.4 + c.phase) * 0.35; c.turn += (want - c.turn) * ease(6, dt);
      if (greet && !c.greeted) { c.greeted = true; c.hop = Math.max(c.hop, 0.55); } if (gap > 8) c.greeted = false;
      c.hop = Math.max(0, c.hop - dt); c.nod *= Math.exp(-dt * 13); c.size += (1 - c.size) * ease(7, dt); c.blink -= dt; if (c.blink < -0.13) c.blink = 1.5 + Math.random() * 4; const h = this.world.height(c.dir); c.h = h; c.solid.h = h; const p = c.dir.clone().multiplyScalar(R + h);
      c.root.visible = this.seen(p.clone().addScaledVector(c.dir, c.tall)); if (!c.root.visible || !this.step) continue;
      const slow = c.name === 'bo' ? 0.6 : c.name === 'gus' ? 0.5 : 1, jump = c.hop > 0 || dance ? Math.abs(Math.sin((dance ? t * 5.6 + c.phase : c.hop * 11) * slow)) * (c.name === 'gus' ? 0.05 : 0.17) * (this.s.calm ? 0.4 : 1) : 0, breathe = Math.sin(t * 2.1 * slow + c.phase) * 0.018, sq = 1 + breathe - c.nod * 0.045 + (jump ? 0.05 : 0) + (c.name === 'gus' && !talking && gap > 1.6 ? Math.sin(t * 2.4) * 0.05 : 0);
      this.stand(c.root, c.dir, R + h - 0.015, c.face, c.size); c.body.position.y = jump; c.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); c.body.rotation.z = Math.sin((dance ? t * 5.6 : t * 1.05) * slow + c.phase) * (dance ? 0.12 : 0.025); c.head.rotation.set((greet ? clamp((c.tall - 0.85) * 0.35, -0.25, 0.4) : 0) + c.nod * 0.12, c.name === 'gus' ? c.turn * 0.35 : c.turn, Math.sin(t * 1.3 + c.phase) * 0.05 + (talking ? Math.sin(t * 3) * 0.06 : 0)); c.eyes.scale.y = c.blink < 0 ? 0.1 : 1; const eh = c.eyes.geometry; if (!eh.boundingBox) eh.computeBoundingBox(); c.eyes.position.y = c.blink < 0 ? (eh.boundingBox.min.y + eh.boundingBox.max.y) * 0.45 : 0;
      const F = FAVORS[c.name], ready = F && j.active(c.name) && j.ready(c.name); c.mark.visible = live && !talking && !dance && !hiding && (F ? j.favors[c.name].state === 'new' || ready : c.name === 'fern' && this.guide.waiting); if (c.mark.visible) { c.mark.position.y = c.tall + 0.2 + Math.abs(Math.sin(t * (ready ? 4.2 : 2.3))) * 0.09; c.mark.rotation.y = t * 1.6; }
    }
  }

  things(dt, t, w, live) {
    const j = this.journey, L = this.world.life, R = this.world.radius, still = this.look === 'engraving';
    const orbit = (m, p, on, up) => { m.visible = on && this.seen(m.position); if (m.visible) { m.position.copy(p.dir).multiplyScalar(R + p.h + up); } };
    this.berryM.forEach((m, i) => { const p = L.berries[i]; orbit(m, p, !(j.done('hazel') || j.favors.hazel.have.has(i)), 0.03 + Math.abs(Math.sin(t * 1.6 + i)) * 0.05); }); this.bottleM.forEach((m, i) => { const p = L.bottles[i], bob = Math.sin(t * 1.5 + i * 2) * 0.05; orbit(m, p, !(j.done('otto') || j.favors.otto.have.has(i)), 0.06 + bob); if (m.visible) { const [a] = tangents(p.dir); this.pose(M, p.dir, 1, a.clone().applyAxisAngle(p.dir, t * 0.3 + i)); m.quaternion.setFromRotationMatrix(M).multiply(Q.setFromEuler(new THREE.Euler(Math.sin(t * 1.2 + i) * 0.2, 0, Math.cos(t * 1.4 + i) * 0.2))); } });
    const b = this.ball; this.ballM.position.copy(b.dir).multiplyScalar(R + b.alt + 0.25); this.ballM.quaternion.copy(b.spin); this.ballM.visible = this.seen(this.ballM.position);
    if (this.step) { L.clocks.forEach((p, i) => { const [a, c] = tangents(p.dir), sway = Math.sin(t * 1.8 + i) * 0.03 * this.s.wind; this.pose(M, p.dir, R + p.h + 0.42 * p.size - 0.02, a, Math.max(0.001, this.clocks[i].grown * p.size)); M.setPosition(p.dir.clone().multiplyScalar(R + p.h + 0.42 * p.size - 0.02).addScaledVector(c, sway * 0.3)); this.puffM.setMatrixAt(i, M); }); this.puffM.instanceMatrix.needsUpdate = true; }
    // ducklings: lost, following, or home
    const mother = this.who.marigold; let lead = w.dir, gap = 0.62;
    for (const d of this.ducks) {
      let goal = null, near = 0.02, top = 1.1; if (d.state === 'follow') { goal = lead; near = gap; lead = d.dir; gap = 0.36; top = 6.2 * Math.max(1, this.s.speed); } else if (d.state === 'home') { goal = this.nest(d.i).applyAxisAngle(mother.home, Math.sin(this.t * 0.25 + d.i) * 0.5); }
      const v = goal && live ? follow(d.dir, goal, near, top, dt, R) : 0; if (v > 0.05) d.face.lerp(toward(d.dir, goal), ease(9, dt)); else if (d.state !== 'home' && live && this.gap(d.dir) < 4) d.face.lerp(toward(d.dir, w.dir), ease(4, dt)); d.face.addScaledVector(d.dir, -d.face.dot(d.dir)).normalize(); d.step += v * dt * 5 + dt * 0.3; d.hop = Math.max(0, d.hop - dt);
      if (live && d.state === 'lost' && this.gap(d.dir) < 1) { d.state = 'follow'; d.hop = 0.8; this.sound.play('peep', { pan: this.pan(d.dir), n: 3 }); if (!j.active('marigold')) this.lonely('duck', 'A duckling. It has decided that you know the way.'); else { this.latest = 'marigold'; this.track(); } }
      if (d.state === 'follow' && j.active('marigold') && d.dir.distanceTo(mother.dir) * R < 1.9) { d.state = 'home'; d.hop = 1.2; mother.hop = 0.6; this.got('marigold', d.i, this.at(d.dir, 0.3)); this.sound.play('peep', { pan: this.pan(d.dir), n: 4 }); }
      if (live && (d.peep -= dt) < 0) { d.peep = (d.state === 'lost' ? 2.6 : 5) + Math.random() * 4; const k = this.near(d.dir, d.state === 'lost' ? 10 : 6); if (k > 0.03) this.sound.play('peep', { pan: this.pan(d.dir), n: 1 + (Math.random() < 0.4), level: k * 0.8 }); if (d.state === 'lost') d.hop = 0.4; }
      const m = this.duckM[d.i], h = this.floor(d.dir), waddle = Math.sin(d.step * 5); m.visible = this.seen(d.dir.clone().multiplyScalar(R + h + 0.3)); if (m.visible) { this.stand(m, d.dir, R + h + Math.abs(waddle) * 0.015 * Math.min(1, v) + (d.hop > 0 ? Math.abs(Math.sin(d.hop * 12)) * 0.12 : 0), d.face); m.rotateZ(waddle * 0.14 * Math.min(1, v)); }
    }
    for (const m of this.scopeM) m.visible = this.gaze < 0.4;
  }

  animals(dt, t, w, live, day, me) {
    const s = this.s, R = this.world.radius, P = this.planet, much = Math.min(2, s.life), wet = s.weather !== 'clear', scale = V();
    // the whale swims a slow ring around the planet
    this.whale.visible = much > 0; if (much > 0) { const lift = 2.4 * smooth(0.6, 0.2, this.whaleDir.angleTo(this.world.sites.peak.dir)); this.whaleDir.applyAxisAngle(this.whaleAxis, dt * 0.05).normalize(); const face = V().crossVectors(this.whaleAxis, this.whaleDir).normalize(), beat = Math.sin(t * 1.1); this.rise = (this.rise ?? 0) + (lift - (this.rise ?? 0)) * ease(0.5, dt); this.stand(this.whale, this.whaleDir, R + 6.4 + this.rise + beat * 0.18, face, 0.82); this.whale.rotateX(Math.cos(t * 1.1) * 0.06); this.whale.rotateZ(Math.sin(t * 0.4) * 0.08); this.tail.rotation.x = Math.sin(t * 1.1 - 0.8) * 0.42; this.fins.forEach((f, i) => { f.rotation.set(0, 0, (i ? -1 : 1) * (0.25 + Math.sin(t * 1.1 + 0.6) * 0.32)); });
      if (live && (this.sing -= dt) < 0) { this.sing = 18 + Math.random() * 16; const k = this.near(this.whaleDir, 24); if (k > 0.05) this.sound.play('whale', { pan: this.pan(this.whaleDir), level: k }); } if (Math.random() < dt * 5) P.puff(this.whale.localToWorld(V((Math.random() - 0.5) * 1.2, 0.4, -1.5 - Math.random())), V(), { life: 2.4, size: 0.09, color: this.look === 'engraving' ? 'dark' : 'light', shape: 3 }); }
    // butterflies by day
    const n = Math.round(14 * much); this.flies.forEach((f, i) => {
      if (this.step) { const on = i < n && !wet && day > 0.3 ? 1 : 0; f.show = (f.show ?? on) + (on - (f.show ?? on)) * ease(2, dt * (LOOK[this.look].frames ? 4 : 1)); const [a, b] = tangents(f.home), k = f.speed, x = Math.sin(this.t * 0.7 * k + f.a) * 0.9 + Math.sin(this.t * 0.31 + f.a * 2) * 0.6, z = Math.cos(this.t * 0.55 * k + f.a) * 0.9, d = offset(f.home, a.clone().multiplyScalar(x).addScaledVector(b, z).normalize(), Math.hypot(x, z), R), r = R + this.floor(d) + 0.5 + Math.sin(this.t * 1.9 * k + f.a) * 0.22, face = toward(d, offset(f.home, a.clone().multiplyScalar(x + 0.5 * Math.cos(this.t * 0.7 * k + f.a)).addScaledVector(b, z - 0.5 * Math.sin(this.t * 0.55 * k + f.a)).normalize(), 1.4, R)), flap = 0.25 + Math.abs(Math.sin(t * 13 + f.a)) * 1.15, size = Math.max(0.001, f.show); this.pose(M, d, r, face, size); for (const q of [0, 1]) this.wingM.setMatrixAt(i * 2 + q, M2.copy(M).multiply(new THREE.Matrix4().makeRotationZ(q ? Math.PI - flap : flap))); }
      if (live && this.gap(f.home) > 16 && Math.random() < dt * 0.3) f.home = this.meadow(); }); this.wingM.instanceMatrix.needsUpdate = true;
    // seven birds: pecking, until you come too close
    const B = this.birds; B.t += dt; this.birdM.visible = this.birdWingM.visible = much > 0; if (much > 0) {
      const [a, b] = tangents(B.at); if (B.state === 'sit' && live && this.gap(B.at) < 2.6) { B.state = 'fly'; B.t = 0; B.from = B.at; B.at = this.perch(); this.sound.play('flap', { pan: this.pan(B.from) }); } const long = 9, k = B.state === 'fly' ? clamp(B.t / long) : 0; if (k >= 1) B.state = 'sit';
      for (let i = 0; i < 7; i++) { let d, h, face, flap; const side = (i + 1 >> 1) * (i % 2 ? 1 : -1); if (B.state === 'fly') { const lag = clamp((B.t - Math.abs(side) * 0.13) / long), e = lag * lag * (3 - 2 * lag), A = V().crossVectors(B.from, B.at).normalize(), full = B.from.angleTo(B.at); d = B.from.clone().applyAxisAngle(A, full * e); face = V().crossVectors(A, d).normalize(); d = offset(d, A, side * 0.42 + 1e-4, R); h = this.floor(d) + Math.sin(Math.min(1, lag) * Math.PI) ** 0.6 * 3.6; flap = Math.sin(this.t * 17 + i) * 0.85; }
        else { const an = i * 2.4, rr = 0.25 + i * 0.12; d = offset(B.at, a.clone().multiplyScalar(Math.cos(an)).addScaledVector(b, Math.sin(an)).normalize(), rr, R); h = this.floor(d); face = tangents(d)[0].clone().applyAxisAngle(d, i * 1.9 + Math.floor(this.t * 0.5 + i * 0.37) * 1.1); flap = -1.35; }
        this.pose(M, d, R + h, face); if (B.state === 'sit') M.multiply(M2.makeRotationX(Math.max(0, Math.sin(t * 5 + i * 2)) * (Math.sin(this.t * 0.9 + i) > 0 ? 0.55 : 0))); this.birdM.setMatrixAt(i, M); for (const q of [0, 1]) this.birdWingM.setMatrixAt(i * 2 + q, M2.copy(M).multiply(new THREE.Matrix4().compose(V(q ? -0.035 : 0.035, 0.115, 0), Q.setFromEuler(new THREE.Euler(0, 0, q ? Math.PI - flap : flap)), ONE))); }
      this.birdM.instanceMatrix.needsUpdate = this.birdWingM.instanceMatrix.needsUpdate = true; }
    // now and then a fish
    const f = this.leap; if (live && !f.dir && much > 0 && (f.wait -= dt * much) < 0) { f.wait = 1; const [a, b] = tangents(w.dir), an = Math.random() * 6.3, d = offset(w.dir, a.clone().multiplyScalar(Math.cos(an)).addScaledVector(b, Math.sin(an)).normalize(), 2.5 + Math.random() * 6, R); if (this.world.height(d) < this.world.sea - 0.5) { f.dir = d; f.way = tangents(d)[0].clone().applyAxisAngle(d, Math.random() * 6.3); f.t = 0; this.splash(d); } }
    this.fishM.visible = !!f.dir; if (f.dir) { f.t += dt; const k = f.t / 0.95, d = offset(f.dir, f.way, k * 1.3, R); this.stand(this.fishM, d, R + this.world.sea - 0.1 + Math.sin(k * Math.PI) * 0.95, toward(d, offset(f.dir, f.way, 3, R))); this.fishM.rotateX((k - 0.5) * 2.3); if (k >= 1) { this.splash(d); f.dir = null; f.wait = 4 + Math.random() * 7; } }
  }
  splash(d) { this.sound.play('splash', { hit: 0.6, pan: this.pan(d), level: 0.5 * this.near(d, 11) }); this.puffs(this.at(d), d, 9, { color: 'white', shape: 2, fall: 7, drag: 0.6, life: 0.6, size: 0.05 }, 0.8, 2); }
}
