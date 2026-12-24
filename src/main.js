// The loop: read the controls, move the traveler, move the camera, draw, listen.
import * as THREE from 'three';
import { World, clamp, smooth, tangents, offset } from './world.js';
import { Walker, surface } from './walker.js';
import { Planet, plant } from './planet.js';
import { Traveler } from './traveler.js';
import { Pipeline } from './pipeline.js';
import { Sound } from './audio.js';
import { LOOK } from './looks.js';
import { load, save, defaults, ITEMS } from './settings.js';
import { UI } from './ui.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), $view = document.getElementById('view');
export const s = load(); if (matchMedia('(prefers-reduced-motion: reduce)').matches && !localStorage.getItem('walk-the-planet')) s.calm = true;
export const sound = new Sound();
const ui = new UI({ s, set, reset, start, act, sound });
const REBUILD = ['seed', 'size', 'sea', 'trees', 'grass', 'flowers'];

let renderer, planet, pipe, traveler, world, walker, material;
const clock = { hour: s.hour }, camera = new THREE.PerspectiveCamera(s.fov, 1, 0.1, 260);
const cam = { dir: V(0, 1, 0), look: V(0, 0, 1), pitch: 0.42, dist: 44, alt: 0, rest: 9, focus: 8 }, input = { x: 0, y: 0, run: false, jump: false, hold: false };
const state = { live: false, fire: true, beam: true, spin: 0, wipe: 1, swoop: 0, scale: 1, near: null, target: null, rung: null, flying: [], shake: 0 };

function makeWorld() { world = new World({ seed: s.seed, radius: s.size, sea: s.sea, trees: s.trees, grass: s.grass * (s.quality === 'low' ? 0.5 : 1), flowers: s.flowers }); }
const toward = (from, to) => to.clone().addScaledVector(from, -to.dot(from)).normalize();
const goHome = () => { const { camp, house } = world.sites, dir = offset(camp.dir, toward(camp.dir, house.dir), 2.3, world.radius); walker.place(world, dir, toward(dir, camp.dir).applyAxisAngle(dir, 0.28)); };
function dress() { planet.build(world, s.look, s.quality === 'low'); planet.paint(s); material = planet.material('solid'); traveler.build(LOOK[s.look].family, material); planet.scene.add(traveler.root, traveler.scarf); }

/** Keep the last picture and sweep the new one in over it. */
function sweep(change) { if (state.live || state.wipe >= 1) { pipe.draw(planet.scene, camera, { ...s, look: planet.look }, { focus: cam.focus, time: planet.time, wipe: 1, to: pipe.old }); state.wipe = s.calm ? 1 : 0; } const seen = traveler.scarf; change(); if (seen !== traveler.scarf) planet.scene.remove(seen); last = performance.now(); }

export function set(key, value, settled = true) {
  if (s[key] === value && !settled) return; const before = s[key]; s[key] = value; save(s);
  if (key === 'hour') clock.hour = value;
  if (key === 'look') { if (before !== value) { sweep(dress); music(); sound.play('look'); } }
  else if (REBUILD.includes(key) || key === 'quality') { if (!settled) return; sweep(() => { makeWorld(); if (key === 'seed') goHome(); else walker.place(world, walker.dir, walker.look); dress(); }); ui.stars(world.stars); if (key === 'quality') fit(); if (key === 'seed') sound.play('look'); }
  else apply();
  ui.refresh();
}
function reset(to = defaults()) { const old = { ...s }; Object.assign(s, to); clock.hour = s.hour; save(s); sweep(() => { if (REBUILD.some((k) => old[k] !== s[k]) || old.quality !== s.quality) { makeWorld(); if (old.seed !== s.seed) goHome(); else walker.place(world, walker.dir, walker.look); } dress(); }); fit(); apply(); music(); ui.stars(world.stars); ui.refresh(); return old; }
function music() { sound.band = s.band === 'auto' ? LOOK[s.look].band : s.band; }
function apply() { planet.paint(s); camera.fov = s.fov; camera.updateProjectionMatrix(); sound.volumes({ master: s.master, music: s.music, ambience: s.ambience, effects: s.effects }); music(); }

function fit() {
  const w = innerWidth, h = innerHeight, most = { low: 0.8, medium: 1.25, high: 2, auto: 1.75 }[s.quality], ratio = Math.min(devicePixelRatio, most) * state.scale; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
  if (pipe.size(Math.max(2, Math.floor(w * ratio)), Math.max(2, Math.floor(h * ratio)), s.quality === 'low' ? 0 : 4)) state.wipe = 1; camera.aspect = w / h; camera.updateProjectionMatrix();
  const size = s.quality === 'low' ? 2048 : 4096, sh = planet.sun.shadow; if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); sh.map?.dispose(); sh.map = null; }
}

function start(withSound) { if (state.live) return; state.live = true; state.swoop = 0; if (withSound) { sound.start(); sound.play('look'); } $view.focus({ preventScroll: true }); cam.from = cam.dist; ui.live(withSound); }

// ---------------------------------------------------------------- controls
const keys = new Set(), KEY = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run', Space: 'jump' };
addEventListener('keydown', (e) => {
  if (!state.live || e.ctrlKey || e.metaKey || e.altKey) return; const typing = e.target.matches?.('input, select'), button = e.target.matches?.('button');
  if (e.code === 'Escape') { ui.toggle(); return; } if (typing || (button && (e.code === 'Space' || e.code === 'Enter'))) return;
  const k = KEY[e.code]; if (k) { e.preventDefault(); if (k === 'jump' && !e.repeat) input.jump = true; keys.add(k); if (k !== 'run') ui.used(k === 'jump' ? 'jump' : 'walk'); state.target = null; return; } if (e.repeat) return;
  if (e.code === 'KeyE' || e.code === 'Enter') act(); else if (e.code === 'KeyM') ui.sound(); else if (e.code === 'KeyH') ui.hide(); else if (/^Digit[1-7]$/.test(e.code)) set('look', Object.keys(LOOK)[e.code.at(-1) - 1]);
});
addEventListener('keyup', (e) => keys.delete(KEY[e.code])); addEventListener('blur', () => { keys.clear(); fingers.clear(); stick = null; ui.stick(null); });

const fingers = new Map(); let stick = null, pinch = 0;
$view.addEventListener('pointerdown', (e) => {
  if (!state.live) return; ui.wake(); $view.setPointerCapture(e.pointerId); const f = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), far: 0 }; fingers.set(e.pointerId, f);
  if (e.pointerType === 'touch' && !stick && e.clientX < innerWidth * 0.45) { stick = e.pointerId; }
});
$view.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; f.far = Math.max(f.far, Math.hypot(f.x - f.x0, f.y - f.y0)); if (f.far < 6) return;
  if (e.pointerId === stick) { const mx = f.x - f.x0, my = f.y - f.y0, m = Math.hypot(mx, my), k = Math.min(1, m / 52) / Math.max(m, 1); input.sx = mx * k; input.sy = -my * k; state.target = null; ui.stick(f.x0, f.y0, mx * k, my * k); ui.used('walk'); return; }
  const looking = [...fingers.keys()].filter((i) => i !== stick); if (looking.length === 2) { const [a, b] = looking.map((i) => fingers.get(i)), d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoom(pinch / d); pinch = d; return; }
  const k = (0.0052 * s.turning * 900) / Math.max(600, innerHeight); walker.turn(-dx * k); cam.pitch = clamp(cam.pitch + dy * k * 0.8 * (s.invert ? -1 : 1), -0.12, 1.45); cam.rest = 0; ui.used('look');
});
const lift = (e) => { const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); pinch = 0; if (e.pointerId === stick) { stick = null; input.sx = input.sy = 0; ui.stick(null); } if (e.type === 'pointerup' && f.far < 6 && performance.now() - f.t < 350) walkTo(e.clientX, e.clientY); };
$view.addEventListener('pointerup', lift); $view.addEventListener('pointercancel', lift);
$view.addEventListener('wheel', (e) => { e.preventDefault(); if (state.live) { zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0012)); ui.used('look'); } }, { passive: false });
$view.addEventListener('contextmenu', (e) => e.preventDefault());
function zoom(k) { s.distance = clamp(s.distance * k, ITEMS.distance.min, ITEMS.distance.max); state.saveAt = performance.now() + 500; ui.refresh(); }

const ray = new THREE.Raycaster(); // click the ground to walk there
function walkTo(x, y) {
  ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), camera); const o = ray.ray.origin, d = ray.ray.direction, p = V(); let t = 0; // march down onto the hills
  for (let i = 0; i < 160 && t < 120; i++) { p.copy(o).addScaledVector(d, t); const r = p.length(), over = r - world.radius - Math.max(world.sea, world.height(p.clone().divideScalar(r))); if (over < 0.03) { state.target = p.divideScalar(r).clone(); state.stuck = 0; ui.used('walk'); const [a, b] = tangents(state.target), at = state.target.clone().multiplyScalar(world.radius + Math.max(world.sea, world.height(state.target)) + 0.06); for (let j = 0; j < 14; j++) { const q = (j / 14) * 6.283; planet.puff(at, V().addScaledVector(a, Math.cos(q) * 1.3).addScaledVector(b, Math.sin(q) * 1.3), { life: 0.45, size: 0.07, color: 'light', shape: 3, drag: 4 }); } return; } t += Math.max(0.05, over * 0.6); }
}

function act() { // E, or the button on screen
  const n = state.near; if (!n) return; ui.used('act');
  if (n === 'camp') { state.fire = !state.fire; sound.play(state.fire ? 'fire' : 'douse'); const up = world.sites.camp.dir; for (let i = 0; i < 16; i++) planet.puff(planet.firePos, jitter(up, 0.9, 1.6), state.fire ? { life: 0.8, size: 0.06, color: 'fire', shape: 3 } : { life: 1.5, size: 0.2, grow: 2, alpha: 0.4 }); }
  if (n === 'light') { state.beam = !state.beam; sound.play('switch', { up: state.beam }); } if (n === 'mill') { state.spin = Math.min(9, state.spin + 5); sound.play('push'); } ui.prompt(label(n));
}
const label = (n) => ({ camp: state.fire ? 'Put out the fire' : 'Light the fire', light: state.beam ? 'Turn off the light' : 'Turn on the light', mill: 'Push the sails' })[n];
const jitter = (up, out, rise) => { const [t, b] = tangents(up); return V().addScaledVector(t, (Math.random() - 0.5) * out * 2).addScaledVector(b, (Math.random() - 0.5) * out * 2).addScaledVector(up, rise * (0.5 + Math.random() * 0.6)); };
const feet = () => walker.dir.clone().multiplyScalar(world.radius + walker.alt + 0.05);
const panOf = (dir) => { const [x] = [walker.look.clone().cross(walker.dir)]; return clamp(dir.clone().sub(walker.dir).multiplyScalar(world.radius * 0.18).dot(x), -0.8, 0.8); };
const COLORS = { grass: 'grass', sand: 'sand', snow: 'snow', rock: 'rock', path: 'path', water: 'white' };

function happen(events) {
  const up = walker.dir;
  for (const e of events) {
    const on = surface(world, up);
    if (e.type === 'step') { sound.play('step', { on, level: 0.75 + Math.min(1, walker.speed / 5) * 0.4, pan: 0 }); if (walker.speed > 3.6 || on === 'snow' || on === 'sand') for (let i = 0; i < 2; i++) planet.puff(feet(), jitter(up, 0.35, 0.5), { life: 0.5, size: 0.09, grow: 1.4, color: COLORS[on], alpha: 0.55, fall: 0.6 }); }
    else if (e.type === 'jump') { sound.play(e.wet ? 'splash' : 'jump', { hit: 1 }); burst(up, 6, COLORS[on], 0.9); ui.used('jump'); }
    else if (e.type === 'land') { sound.play('step', { on }); sound.play('land', { hit: e.hit }); burst(up, Math.min(14, 4 + e.hit * 2), COLORS[on], 0.7 + e.hit * 0.14); if (!s.calm) state.shake = Math.min(0.09, e.hit * 0.009); }
    else if (e.type === 'splash') { sound.play('splash', e); const p = feet(); for (let i = 0; i < 18; i++) planet.puff(p, jitter(up, 1.1, 2.2 + e.hit * 0.15), { life: 0.75, size: 0.06, color: 'white', shape: 2, fall: 7, drag: 0.6 }); }
    else if (e.type === 'stroke') { sound.play('stroke'); for (let i = 0; i < 4; i++) planet.puff(feet().addScaledVector(up, 0.38), jitter(up, 0.6, 0.35), { life: 0.6, size: 0.05, color: 'white', shape: 2, fall: 3 }); }
    else if (e.type === 'boing') { sound.play('boing'); burst(up, 12, 'cap', 1.6); if (!s.calm) state.shake = 0.05; }
    else if (e.type === 'bump') {
      const k = e.at.kind, pan = panOf(e.at.dir); if (['oak', 'pine', 'palm', 'bush'].includes(k)) { sound.play('leaves', { pan }); planet.u.uShake.value.set(...e.at.dir.clone().multiplyScalar(world.radius + e.at.h), 0.5); if (k !== 'palm') for (let i = 0; i < 9; i++) planet.puff(e.at.dir.clone().multiplyScalar(world.radius + e.at.h + (k === 'bush' ? 0.4 : 1.3) * e.at.size + Math.random() * 0.4).add(jitter(e.at.dir, 0.5, 0)), jitter(e.at.dir, 0.5, 0.2), { life: 2.2, size: 0.11, color: k === 'pine' ? 'pine' : i % 2 ? 'leaf' : 'leaf2', shape: 1, fall: 1.4, drag: 1.6, alpha: 1 }); } else if (k !== 'chime') sound.play('knock', { pan });
    } else sound.play(e.type);
  }
}
function burst(up, n, color, power) { const p = feet(), [t, b] = tangents(up); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + Math.random(); planet.puff(p, V().addScaledVector(t, Math.cos(a) * power).addScaledVector(b, Math.sin(a) * power).addScaledVector(up, 0.35), { life: 0.5, size: 0.1, grow: 1.6, color, alpha: 0.6, drag: 3.5 }); } }

// ---------------------------------------------------------------- every frame
let last = 0, slow = 0, seen = 0, smokeAt = 0, hud = 0;
function tick(now) {
  requestAnimationFrame(tick); const raw = Math.min(0.25, Math.max(0, (now - last) / 1000)); /* a slow change can leave `last` ahead of this frame's timestamp */ last = now; if (window.__hold) return; frame(Math.min(0.05, raw)); pace(raw);
}
function pace(raw) { // sharper when there is time to spare, softer when there is not
  if (s.quality !== 'auto' || document.hidden || raw <= 0 || !state.warm) return; slow += raw; seen++; if (slow < 1.5) return; const ms = (slow / seen) * 1000; slow = seen = 0; const was = state.scale; if (ms > 23 && was > 0.5) state.scale = Math.max(0.5, was - 0.12); else if (ms < 17.4 && was < 1 && (state.calmFor = (state.calmFor ?? 0) + 1) > 6) { state.scale = Math.min(1, was + 0.08); state.calmFor = 0; } if (state.scale !== was) fit();
}

export function frame(dt) {
  const time = planet.time; let x = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0) + (input.sx ?? 0), y = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0) + (input.sy ?? 0); let run = keys.has('run') || Math.hypot(input.sx ?? 0, input.sy ?? 0) > 0.94;
  if (state.target) { const to = state.target.clone().addScaledVector(walker.dir, -state.target.dot(walker.dir)), far = walker.dir.angleTo(state.target) * world.radius; state.stuck = walker.speed < 0.35 ? state.stuck + dt : 0; if (far < 0.15 || state.stuck > 0.8 || to.lengthSq() < 1e-8) state.target = null; else { to.normalize(); y = to.dot(walker.look); x = to.dot(walker.look.clone().cross(walker.dir)); run = far > 7; const ease = Math.min(1, 0.35 + far); x *= ease; y *= ease; } }
  if (!state.live) x = y = 0; input.hold = keys.has('jump') || !!input.touchJump; const parts = Math.ceil(dt / 0.0175), all = []; let jump = input.jump && state.live; input.jump = false;
  for (let i = 0; i < parts; i++) { all.push(...walker.step(dt / parts, { x, y, run, jump, hold: input.hold && state.live }, { pace: s.speed, gravity: s.gravity, leap: s.leap })); jump = false; }
  happen(all); cam.rest += dt; if (cam.rest > 1 && s.follow && !state.target) walker.turn(-x * s.follow * 0.95 * dt * Math.min(1, walker.speed)); else if (state.target && cam.rest > 1 && s.follow) walker.turn(-x * s.follow * 0.6 * dt);
  if (state.live) clock.hour = (clock.hour + (dt * 24 * s.pace) / 420) % 24;
  walker.lamp = traveler.lantern.getWorldPosition(V()); state.spin *= Math.exp(-dt * 0.55);

  traveler.update(dt, walker, { frames: LOOK[s.look].frames ?? 0, time, wind: s.wind, calm: s.calm });
  view(dt); planet.u.uPlayer.value.copy(feet()); planet.update(dt, s, { gate: state.live ? 1 - smooth(0, 0.8, state.swoop) : 1, hour: clock.hour, camera, walker, fire: state.fire, beamOn: state.beam, spin: state.spin }); if (state.live) world_(dt, time);
  state.wipe = Math.min(1, state.wipe + dt / 0.95); const w = state.wipe; pipe.draw(planet.scene, camera, s, { focus: cam.focus, time, wipe: w >= 1 ? 1 : w * w * (3 - 2 * w) });
  if (state.saveAt && performance.now() > state.saveAt) { state.saveAt = 0; save(s); }
}

function view(dt) {
  const k = (r) => 1 - Math.exp(-r * dt), R = world.radius; let far = s.distance, pitch = cam.pitch;
  if (!state.live) { far = R * 3.75 * Math.max(1, 0.92 / camera.aspect); pitch = 0.25; if (!s.calm) walker.turn(dt * 0.1); cam.dist = far; } else if (state.swoop < 1) { state.swoop = Math.min(1, state.swoop + dt / (s.calm ? 0.6 : 2.6)); const e = 1 - (1 - state.swoop) ** 3; cam.dist = cam.from + (far - cam.from) * e; pitch = 0.25 + (cam.pitch - 0.25) * e; } else cam.dist += (far - cam.dist) * k(8);
  cam.dir.lerp(walker.dir, k(13)).normalize(); cam.look.lerp(walker.look, k(16)); cam.look.addScaledVector(cam.dir, -cam.look.dot(cam.dir)).normalize(); cam.alt += (walker.alt - cam.alt) * k(walker.grounded ? 9 : 5);
  const out = smooth(R * 0.9, R * 2.6, cam.dist), target = cam.dir.clone().multiplyScalar((R + cam.alt + 0.72 + cam.dist * 0.035) * (1 - out)), up = cam.dir, eye = target.clone().addScaledVector(cam.look, -Math.cos(pitch) * cam.dist).addScaledVector(up, Math.sin(pitch) * cam.dist);
  const d = eye.clone().normalize(), least = R + Math.max(world.sea, world.height(d)) + 0.35; if (eye.length() < least) eye.setLength(least); state.shake *= Math.exp(-dt * 9); if (state.shake > 0.001) eye.addScaledVector(up, Math.sin(planet.time * 60) * state.shake);
  camera.position.copy(eye); camera.up.copy(up); camera.lookAt(target); camera.near = Math.max(0.08, cam.dist * 0.02); camera.far = cam.dist + R * 2.4 + 30; cam.focus = eye.distanceTo(cam.dir.clone().multiplyScalar(R + cam.alt + 0.5)); if (out > 0.5) cam.focus = eye.length() - R * 0.75;
  const side = state.live ? 1 - smooth(0, 1, state.swoop) : 1; if (side > 0.001) { const wide = innerWidth > innerHeight * 1.05; camera.setViewOffset(innerWidth, innerHeight, wide ? -innerWidth * 0.19 * side : 0, wide ? 0 : -innerHeight * 0.17 * side, innerWidth, innerHeight); } else if (camera.view) camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

function world_(dt, time) { // what the traveler is close to
  const S = world.sites, dist = (d) => walker.dir.distanceTo(d) * world.radius, R = world.radius, me = feet();
  const near = dist(S.camp.dir) < 1.15 ? 'camp' : dist(S.light.dir) < 1.35 ? 'light' : dist(S.mill.dir) < 1.5 ? 'mill' : null; if (near !== state.near) { state.near = near; ui.prompt(near && label(near)); }
  const c = world.chimes.find((c) => dist(c.dir) < c.r + 0.34 && walker.alt < c.h + 1.4); if (c && state.rung !== c) { planet.chimes[c.note].userData.ring = 1; sound.play('chime', { note: c.note, pan: panOf(c.dir) }); const at = c.dir.clone().multiplyScalar(R + c.h + 0.6); for (let i = 0; i < 8; i++) planet.puff(at, jitter(c.dir, 0.7, 0.9), { life: 0.9, size: 0.06, color: 'light', shape: 3 }); } state.rung = c ?? null;
  world.stars.forEach((st, i) => { if (st.found) return; const p = st.dir.clone().multiplyScalar(R + st.h); if (p.distanceTo(me.clone().addScaledVector(walker.dir, 0.4)) > 0.78) return; st.found = true; const count = world.stars.filter((q) => q.found).length; state.flying.push({ mesh: planet.stars[i], t: 0 }); sound.play('star', { count }); ui.stars(world.stars, i); for (let j = 0; j < 22; j++) planet.puff(p, jitter(st.dir, 1.5, 1.4).add(jitter(st.dir, 0.5, -1)), { life: 0.9, size: 0.09, color: 'star', shape: 3, drag: 2.4 }); if (count === world.stars.length) { setTimeout(() => sound.play('finale'), 700); ui.say('Every star is back in the sky. Make a new planet in Settings whenever you like.', 9000); } });
  state.flying = state.flying.filter((f) => { f.t += dt; const e = f.t / 1.5; f.mesh.position.y = 0.2 + 26 * e ** 3 + Math.sin(e * 3.1) * 0.6; f.mesh.rotation.y += dt * 14; f.mesh.scale.setScalar(Math.max(0.01, 1.25 * (1 - e * e))); if (Math.random() < 0.6) planet.puff(f.mesh.getWorldPosition(V()), V(), { life: 0.5, size: 0.1, color: 'star', shape: 3 }); if (e >= 1) f.mesh.visible = false; return e < 1; });
  if ((smokeAt -= dt) < 0) { smokeAt = 0.34; planet.puff(planet.chimney, S.house.dir.clone().multiplyScalar(0.55).add(jitter(S.house.dir, 0.1, 0)), { life: 3.4, size: 0.2, grow: 2.6, alpha: 0.42, drag: 0.35, color: 'cloud' }); if (state.fire) planet.puff(planet.firePos, jitter(S.camp.dir, 0.28, 1.1), { life: 1.1, size: 0.035, color: 'fire', shape: 3, drag: 0.6 }); }
  if ((hud -= dt) < 0) { hud = 0.2; const h = world.height(walker.dir), [t, b] = tangents(walker.dir); let wet = 0; for (let i = 0; i < 8; i++) if (world.height(offset(walker.dir, t.clone().multiplyScalar(Math.cos(i * 0.785)).addScaledVector(b, Math.sin(i * 0.785)).normalize(), 2.4, R)) < world.sea) wet += 0.125; let wood = 0; for (const p of world.solids) if (p.top > 5 && dist(p.dir) < 3.5) wood += 0.12; const e = walker.dir.dot(planet.u.uSun.value);
    sound.listen(hud, { shore: Math.max(wet, h < world.sea ? 1 : 0), height: Math.max(0, h), day: smooth(-0.15, 0.2, e), wood: Math.min(1, wood), fire: state.fire ? smooth(5.5, 0.8, dist(S.camp.dir)) : 0, rain: s.weather === 'rain' ? 1 : 0, snow: s.weather === 'snow' ? 1 : 0, speed: walker.speed, glide: walker.gliding ? 1 : 0, wind: s.wind, far: smooth(14, 44, cam.dist), lamp: state.beam ? smooth(4, 1, dist(S.light.dir)) * 0.2 : 0 }); sound.mood.pace = clamp((walker.speed - 2) / 3); ui.clock(clock.hour); }
}

/** Get the other looks ready while the title is up. First draws can hitch, so they stop once the walk begins. */
async function prepare() {
  const rest = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    for (const look of Object.keys(LOOK)) if (look !== s.look) {
      renderer.setRenderTarget(pipe.scene); const ready = planet.warm(look, camera); renderer.setRenderTarget(null); const draws = [...await ready, ...await pipe.warm(LOOK[look].id)];
      for (const draw of draws) { await rest(70); if (state.live) break; renderer.setRenderTarget(pipe.scene); draw(); renderer.setRenderTarget(null); }
    }
  } catch (e) { console.warn('Some looks could not be prepared ahead of time; they still work.', e); } finally { state.warm = true; }
}
export const touchJump = (down) => { input.touchJump = down; if (down) input.jump = true; ui.used('jump'); };

try {
  renderer = new THREE.WebGLRenderer({ canvas: $view, antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  planet = new Planet(renderer); pipe = new Pipeline(renderer, planet.u.uNoise.value); traveler = new Traveler(null); makeWorld(); walker = new Walker(world, world.sites.camp.dir); goHome(); dress();
  walker.lamp = V(); cam.dir.copy(walker.dir); cam.look.copy(walker.look); cam.alt = walker.alt; fit(); apply(); addEventListener('resize', fit); ui.stars(world.stars); ui.ready(); last = performance.now(); requestAnimationFrame(tick); prepare();
  $view.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ui.fail('The graphics card stopped responding. Reload the page to carry on.'); });
} catch (e) { console.error(e); ui.fail('The planet could not be drawn. Check that your browser supports WebGL 2 and that hardware acceleration is on, then reload.'); }
if (import.meta.env.DEV) window.toy = { s, set, reset, state, cam, clock, sound, frame, plant, V, get world() { return world; }, get walker() { return walker; }, get planet() { return planet; }, get traveler() { return traveler; }, renderer, camera, pipe };
