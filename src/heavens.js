// The sky: moons, a ringed world, drifting rocks, shooting stars, curtains of light, and the constellations you are given.
import * as THREE from 'three';
import { clamp, random, smooth, tangents } from './world.js';
import { nightAt } from './life.js';
import { LOOK } from './looks.js';
import { FAVORS, LANTERN } from './journey.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), FAR = 78, MAX = 260, WARM = new THREE.Color('#ffe9b0'), COOL = new THREE.Color('#dfe9ff');
/** Eight places in the sky: four over the camp, four over the mountain on the other side. */
const SEATS = [['lantern', 1, 1.12, 0.4], ['hazel', 1, 0.8, 2.0], ['luma', 1, 0.78, 3.6], ['marigold', 1, 0.82, 5.2], ['bo', -1, 1.1, 0.2], ['quill', -1, 0.8, 1.7], ['moss', -1, 0.8, 3.3], ['otto', -1, 0.82, 4.9]];
/** How each look draws a falling star: width, length, how long it lasts, and how many pictures a second. */
const FALL = { storybook: [0.5, 0.34, 1.1, 0], realistic: [0.22, 0.5, 0.6, 0], cartoon: [0.95, 0.3, 1, 0], clay: [0.9, 0.24, 1.3, 12], papercraft: [0.9, 0.26, 1.2, 0], pixel: [0.8, 0.3, 1, 10], engraving: [0.42, 0.46, 1, 0] };

export class Heavens {
  constructor(planet) {
    this.planet = planet; this.group = new THREE.Group(); planet.scene.add(this.group); this.falling = []; this.next = 5; this.shower = 70; this.passing = 30; this.lit = {}; this.show = 0; this.glow = 0; this.gazing = 0; this.t = 0;
    const g = (this.geo = new THREE.InstancedBufferGeometry()); g.index = planet.quad.index; g.setAttribute('position', planet.quad.attributes.position);
    for (const [k, n] of [['aFrom', 3], ['aTo', 3], ['aTone', 3], ['aInk', 4]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.Mesh(g); this.lines.renderOrder = 1; this.curtain = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 90, 6)); this.curtain.renderOrder = 1; for (const m of [this.lines, this.curtain]) { m.frustumCulled = false; planet.scene.add(m); }
  }

  build(look, shapes) {
    this.look = look; const p = this.planet, mat = p.material('heaven'), add = (geo, size) => { const m = new THREE.Mesh(geo, mat); m.scale.setScalar(size); m.frustumCulled = false; this.group.add(m); return m; }, real = look === 'realistic';
    this.group.traverse((o) => { if (o.isInstancedMesh) { o.dispose(); o.geometry.dispose(); } }); this.group.clear(); this.lines.material = p.material('streak'); this.curtain.material = p.material('aurora');
    this.moon = add(shapes.moon, real ? 5.2 : 6); this.moonlet = add(shapes.moonlet, real ? 1.1 : 1.7); this.world = add(shapes.ringed, real ? 5.4 : 4); this.rogue = add(shapes.rocks[0], real ? 1.1 : 1.6); this.rogue.visible = false;
    // a river of rocks across the sky
    const n = 90, r = random(33); this.belt = new THREE.Group(); this.belt.quaternion.setFromUnitVectors(V(0, 1, 0), V(0.62, 0.55, -0.56).normalize()); this.group.add(this.belt);
    shapes.rocks.forEach((geo, k) => { const own = geo.clone(), tint = new Float32Array(n / 2), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); const mesh = new THREE.InstancedMesh(own, mat, n / 2); for (let i = 0; i < n / 2; i++) { const a = r() * 6.283, wide = (r() + r() + r() - 1.5) * 9, size = (real ? 0.14 : 0.24) + r() ** 4 * (real ? 0.8 : 1); tint[i] = r(); mesh.setMatrixAt(i, m4.compose(V(Math.cos(a) * 88, wide, Math.sin(a) * 88), q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), V(size, size, size))); } own.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 1)); mesh.frustumCulled = false; this.belt.add(mesh); mesh.userData.k = k; });
    this.seats();
  }
  seats() { const w = this.planet.world, camp = w.sites.camp.dir, [t, b] = tangents(camp); this.at = Object.fromEntries(SEATS.map(([k, side, el, az]) => [k, V().addScaledVector(camp, side * Math.sin(el)).addScaledVector(t, Math.cos(az) * Math.cos(el)).addScaledVector(b, Math.sin(az) * Math.cos(el)).normalize()])); }

  /** Something falls across the part of the sky you are looking at. */
  fall(camera, { big = 1, slow = 1, spread = 1.1 } = {}) {
    const up = camera.position.clone().normalize(), ahead = camera.getWorldDirection(V()), out = ahead.addScaledVector(up, 0.45 - ahead.dot(up) * 0.4).normalize(), [t, b] = tangents(out), from = out.addScaledVector(t, (Math.random() - 0.5) * spread).addScaledVector(b, (Math.random() - 0.5) * spread).addScaledVector(up, 0.25).normalize();
    const side = V().crossVectors(from, up).normalize().multiplyScalar(Math.random() < 0.5 ? 1 : -1), way = side.addScaledVector(up, -0.35 - Math.random() * 0.5).addScaledVector(from, -side.dot(from)).normalize(); this.falling.push({ from, way, age: 0, life: FALL[this.look][2] * slow * (0.8 + Math.random() * 0.4), big, reach: 0.5 + Math.random() * 0.3 });
  }
  /** Which constellation the telescope is pointed at. */
  named(camera, done) { const d = camera.getWorldDirection(V()); let best = null, near = 0.3; for (const [k, c] of Object.entries(this.at)) { const a = d.angleTo(c); if (a < near) { near = a; best = k; } } return best && { key: best, name: best === 'lantern' ? LANTERN.sky : FAVORS[best].sky, done: done(best) }; }

  /** journey: what has been earned. on: { meteor(big), rogue() } so that the story can answer. */
  update(dt, { s, camera, hour, journey, gaze = 0, live, on }) {
    this.t += dt; const u = this.planet.u, sun = u.uSun.value, up = camera.position.clone().normalize(), R = u.uRadius.value, L = LOOK[this.look], far = smooth(R * 1.9, R * 3, camera.position.length()), night = Math.max(nightAt(up, sun) * (1 - u.uOvercast.value * 0.9), far * 0.85, gaze), t = L.frames ? Math.floor(this.t * L.frames) / L.frames : this.t, much = s.heavens;
    this.night = night; this.group.position.copy(camera.position); const face = (m, dir, d) => { m.position.copy(dir).multiplyScalar(d); m.up.copy(camera.up); m.lookAt(V()); m.updateMatrixWorld(); m.lookAt(camera.position); };
    face(this.moon, sun.clone().negate().add(V(0.12, 0.1, 0.05)).normalize(), 100);
    const a = t * 0.013 + 1; face(this.moonlet, V(Math.cos(a) * 0.9, Math.sin(a * 0.7) * 0.5, Math.sin(a) * 0.9).normalize(), 92); if (!['clay', 'papercraft'].includes(this.look)) this.moonlet.rotateY(t * 0.06); // on string it only sways
    face(this.world, V(0.44, 0.62, -0.65).normalize(), 98); this.world.rotateZ(0.42); this.world.rotateX(0.38);
    this.belt.visible = much > 0; this.belt.rotateY(dt * 0.006 * much); if (this.look === 'clay' || this.look === 'papercraft') { this.moon.rotateZ(Math.sin(t * 0.5) * 0.05); this.moonlet.rotateZ(Math.sin(t * 0.8 + 1) * 0.09); }

    // a rock that comes close enough to hear
    if (live && much > 0 && !this.rogue.visible && (this.passing -= dt * much) < 0) { const out = camera.getWorldDirection(V()).addScaledVector(up, 0.75).normalize(), side = V().crossVectors(out, up).normalize().multiplyScalar(Math.random() < 0.5 ? 1 : -1); this.path = { out, side, age: 0, life: 11 }; this.rogue.visible = true; this.passing = 60 + Math.random() * 50; on.rogue(); }
    if (this.rogue.visible) { const p = this.path, k = (p.age += dt) / p.life; this.rogue.position.copy(p.out).addScaledVector(p.side, (k - 0.5) * 3.2).addScaledVector(up, 0.25 - (k - 0.5) ** 2 * 0.5).normalize().multiplyScalar(58); this.rogue.rotation.set(t * 0.5, t * 0.37, t * 0.21); if (k > 1) this.rogue.visible = false; }

    // shooting stars, and now and then a whole shower of them
    if (live && night > 0.4 && much > 0) {
      if ((this.next -= dt * much) < 0) { this.next = 5 + Math.random() * 11; const big = Math.random() < 0.45; this.fall(camera, big ? { big: 1.7, slow: 1.5, spread: 0.7 } : {}); on.meteor(big); }
      if ((this.shower -= dt * much) < 0) { this.shower = 100 + Math.random() * 70; this.left = s.calm ? 6 : 26; on.shower(); }
    }
    if (this.left > 0 && (this.drip = (this.drip ?? 0) - dt) < 0) { this.drip = 0.12 + Math.random() * 0.34; this.left--; this.fall(camera, { big: 0.7 + Math.random() * 0.8, spread: 2 }); }

    // everything drawn with light
    let n = 0; const { aFrom, aTo, aTone, aInk } = this.geo.attributes, put = (from, to, w0, w1, ink, kind, tone) => { if (n >= MAX || ink < 0.01) return; aFrom.setXYZ(n, from.x, from.y, from.z); aTo.setXYZ(n, to.x, to.y, to.z); aTone.setXYZ(n, tone.r, tone.g, tone.b); aInk.setXYZW(n, w0, w1, ink, kind); n++; };
    const [wide, long, , frames] = FALL[this.look], p0 = V(), p1 = V();
    this.falling = this.falling.filter((m) => { m.age += dt; const k = frames ? Math.floor((m.age / m.life) * frames) / frames : m.age / m.life; if (m.age > m.life) return false; const head = k * m.reach, tail = Math.max(0, head - long * m.big * 0.6 * Math.min(1, k * 3)); p0.copy(m.from).addScaledVector(m.way, head).normalize().multiplyScalar(FAR); p1.copy(m.from).addScaledVector(m.way, tail).normalize().multiplyScalar(FAR); const ink = Math.min(1, k * 8 + 0.2) * smooth(1, 0.6, k) * night; put(p0, p1, wide * m.big, wide * 0.15, ink, 0, COOL); put(p0, p0, wide * 2.4 * m.big, 0, ink, 2, WARM); return true; });
    const lead = camera.up.clone(), x = V(), y = V(), sky = V(), size = 0.3;
    for (const [k, c] of Object.entries(this.at)) {
      const lamp = k === 'lantern', q = lamp ? LANTERN : FAVORS[k], earned = lamp ? journey.stars.size === 12 : journey.done(k); this.lit[k] ??= earned ? 1 : 0; this.lit[k] += ((earned ? 1 : 0) - this.lit[k]) * (1 - Math.exp(-dt * 0.8)); const on1 = this.lit[k];
      y.copy(lead).addScaledVector(c, -lead.dot(c)); if (y.lengthSq() < 0.02) y.copy(camera.getWorldDirection(sky)).negate().addScaledVector(c, sky.dot(c)); y.normalize(); x.crossVectors(y, c).negate(); const at = ([sx, sy], o) => o.copy(c).addScaledVector(x, sx * size).addScaledVector(y, sy * size).normalize().multiplyScalar(FAR);
      const turn = k === 'moss' ? t * 0.05 : 0, pt = (i, o) => { const [sx, sy] = q.stars[i]; return turn && i < 5 && i > 0 ? at([sx * Math.cos(turn) - (sy - 0.25) * Math.sin(turn), 0.25 + sx * Math.sin(turn) + (sy - 0.25) * Math.cos(turn)], o) : at([sx, sy], o); };
      q.stars.forEach((_, i) => { const up1 = lamp ? journey.stars.has([...Array(12).keys()][i]) : on1 > 0.5; put(pt(i, p0), p0, (up1 ? 2.5 : 1.3) * (0.9 + 0.12 * Math.sin(t * 2 + i * 2.1)) * (this.look === 'realistic' ? 0.8 : 1), 0, night * (up1 ? 1 : 0.32 + 0.3 * gaze), 2, i % 3 ? WARM : COOL); });
      q.lines.forEach(([i, j], z) => { const grow = clamp(on1 * (q.lines.length + 2) * 1.05 - z); if (grow <= 0.02) return; pt(i, p0); pt(j, p1); p1.sub(p0).multiplyScalar(0.06 + grow * 0.88).add(p0); p0.lerp(p1, 0.06); put(p0, p1, 0.2, 0.2, night * 0.75, 1, COOL); });
    }
    this.geo.instanceCount = n; this.lines.visible = n > 0; for (const k of [aFrom, aTo, aTone, aInk]) k.needsUpdate = true;
    // curtains of light: after Quill's song, on some nights, and when wished for
    const natural = journey.done('quill') ? 0.55 + 0.45 * Math.sin(this.t * 0.05) : 0.5 * smooth(0.55, 0.95, Math.sin(this.t * 0.021 + 4)); this.show += (Math.max(natural, this.wished > 0 ? 1 : 0) - this.show) * (1 - Math.exp(-dt * 0.6)); this.wished = Math.max(0, (this.wished ?? 0) - dt);
    u.uAurora.value = this.show * night * Math.min(1.3, much) * (1 - far); this.curtain.visible = u.uAurora.value > 0.01; const [e] = tangents(this.at.lantern), N = V().copy(e).addScaledVector(up, -e.dot(up)).normalize(), E = V().crossVectors(up, N); this.curtain.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(E, up, N));
  }
}
