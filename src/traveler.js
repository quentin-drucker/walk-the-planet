// The traveler: a small person in a coat, with a scarf, a lantern and an umbrella. All movement is worked out, not recorded.
import { over } from './walker.js';
import * as THREE from 'three';
import { Parts } from './models.js';
import { slot } from './looks.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), SCARF = 9, basis = new THREE.Matrix4(), tmp = V(0, 0, 0), tmp2 = V(0, 0, 0), mid = V(0, 0, 0), bent = new THREE.Euler();
/** Each trick: turns about x, y and z, how far the body leans forward, and how small it curls up. */
const TRICK = { twirl: [0, 1, 0, 0, 0.08], flip: [1, 0, 0, 0, 0.24], back: [-1, 0, 0, 0, 0.2], roll: [1, 0, 0, 0, 0.4], dive: [1, 0, 0, 0, 0], leap: [0, 0, 0, 0.75, -0.06] };

export class Traveler {
  constructor(material) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.t = 0; this.blink = 2; this.pose = {}; this.open = 0; this.swim = 0; this.air = 0; this.pace = 0;
    this.scarfPts = Array.from({ length: SCARF }, () => V(0, 0, 0)); this.fresh = true; this.build('blob', material);
  }

  build(family, material) {
    this.root.traverse((o) => o.geometry?.dispose()); this.body.clear(); this.root.clear(); this.root.add(this.body); const f = family === 'facet', n = (a, b) => (f ? b : a), part = (fill, parent, at = [0, 0, 0]) => { const p = new Parts(); fill(p); const m = new THREE.Mesh(p.done(), material); m.castShadow = m.receiveShadow = true; m.position.set(...at); parent.add(m); return m; };
    const lathe = (pts, a = 20, b = 7) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n(a, b)), ball = (r, a = 18, b = 7) => new THREE.SphereGeometry(r, n(a, b), n(14, 5)), tube = (r1, r2, h) => f ? new THREE.CylinderGeometry(r1, r2, h, 6) : new THREE.CapsuleGeometry((r1 + r2) / 2, h - r1, 6, 12);
    this.leg = [-1, 1].map((s) => part((p) => { p.add(tube(0.048, 0.052, 0.2), 'dark', { at: [0, -0.09, 0] }); p.add(ball(0.075), 'dark', { at: [0, -0.2, 0.028], size: [0.86, 0.62, 1.25], gloss: 0.35 }); }, this.body, [s * 0.075, 0.25, 0]));
    this.torso = part((p) => { p.add(lathe([[0.01, 0.56], [0.1, 0.545], [0.135, 0.47], [0.16, 0.32], [0.215, 0.14], [0.205, 0.115], [0.01, 0.13]]), 'coat', { at: [0, 0.05, 0] }); for (const y of [0.42, 0.32]) p.add(ball(0.016, 8, 5), 'metal', { at: [0, y, 0.178 - (y - 0.32) * 0.17], gloss: 0.8 });
      p.add(f ? new THREE.BoxGeometry(0.21, 0.24, 0.12) : new THREE.CapsuleGeometry(0.095, 0.09, 6, 14), 'wood', { at: [0, 0.4, -0.175], size: f ? 1 : [1.15, 1, 0.72] }); p.add(tube(0.034, 0.034, 0.24), 'canvas', { at: [0, 0.535, -0.18], turn: [0, 0, 1.5708] }); }, this.body);
    this.arm = [-1, 1].map((s) => part((p) => { p.add(tube(0.044, 0.05, 0.22), 'coat', { at: [0, -0.1, 0] }); p.add(ball(0.043, 12, 6), 'skin', { at: [0, -0.225, 0] }); }, this.body, [s * 0.145, 0.535, 0]));
    this.lantern = part((p) => { p.add(new THREE.CylinderGeometry(0.034, 0.034, 0.065, n(12, 6)), 'light', { glow: 1.5 }); for (const y of [0.042, -0.042]) p.add(new THREE.CylinderGeometry(0.03, 0.043, 0.02, n(12, 6)), 'metal', { at: [0, y, 0], turn: y < 0 ? [3.14, 0, 0] : [0, 0, 0], gloss: 0.7 }); p.add(new THREE.TorusGeometry(0.03, 0.005, 5, 12, 3.14), 'metal', { at: [0, 0.052, 0] }); }, this.body, [0.17, 0.3, -0.15]);
    this.head = new THREE.Group(); this.head.position.set(0, 0.6, 0); this.body.add(this.head);
    part((p) => { p.add(ball(0.165, 26, 9), 'skin', { at: [0, 0.13, 0], size: [1, 0.94, 0.95] }); p.add(ball(0.02, 10, 5), 'skin', { at: [0, 0.112, 0.16] }); p.add(new THREE.TorusGeometry(0.026, 0.0055, 5, 12, 2.2), 'dark', { at: [0, 0.098, 0.1555], turn: [0.25, 0, 3.61] }); for (const s of [-1, 1]) p.add(ball(0.03, 10, 5), 'petal', { at: [s * 0.095, 0.092, 0.121], size: [1, 0.65, 0.35] });
      p.add(lathe(f ? [[0.01, 0.2], [0.08, 0.18], [0.14, 0.11], [0.172, -0.02], [0.01, -0.02]] : [...Array.from({ length: 12 }, (_, i) => { const a = (i / 11) * 1.5708; return [Math.max(0.004, Math.sin(a) * 0.174), Math.cos(a) * 0.205 - 0.005]; }), [0.172, -0.03], [0.01, -0.02]], 32, 9), 'scarf', { at: [0, 0.195, -0.012], turn: [-0.14, 0, 0] }); p.add(f ? new THREE.IcosahedronGeometry(0.05, 0) : ball(0.047, 14), 'white', { at: [0, 0.41, -0.045] }); p.add(new THREE.TorusGeometry(0.17, 0.024, n(8, 4), n(26, 9)), 'white', { at: [0, 0.187, -0.008], turn: [1.43, 0, 0], size: [1, 0.98, 1] });
      p.add(new THREE.TorusGeometry(0.098, 0.043, n(10, 5), n(22, 8)), 'scarf', { at: [0, -0.022, 0], turn: [1.5708, 0, 0] }); }, this.head);
    this.eyes = part((p) => { for (const s of [-1, 1]) p.add(ball(0.021, 12, 6), 'dark', { at: [s * 0.06, 0, 0], size: [0.85, 1.25, 0.6], gloss: 0.9 }); }, this.head, [0, 0.138, 0.146]);
    this.umbrella = part((p) => { const pts = []; for (let i = 0; i <= 6; i++) { const a = (i / 6) * 1.25; pts.push([Math.max(0.005, Math.sin(a) * 0.56), Math.cos(a) * 0.42 - 0.1]); } const g = lathe(pts, 32, 8), q = g.attributes.position; if (!f) { for (let i = 0; i < q.count; i++) { const r = Math.hypot(q.getX(i), q.getZ(i)), a = Math.atan2(q.getX(i), q.getZ(i)); q.setY(i, q.getY(i) + 0.075 * r * r * Math.abs(Math.sin(a * 4)) * 3); } g.computeVertexNormals(); } p.add(g, 'umbrella', { gloss: 0.3 }); p.add(new THREE.CylinderGeometry(0.009, 0.009, 0.72, 6), 'wood', { at: [0, -0.04, 0] }); p.add(ball(0.02, 8, 5), 'metal', { at: [0, 0.335, 0] }); }, this.body, [0.17, 1.12, 0.05]);
    // scarf tail: a ribbon that trails behind
    const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SCARF * 6), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(SCARF * 6), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(SCARF * 4), 2)); g.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(SCARF * 2).fill(slot('scarf')), 1)); g.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(SCARF * 6), 3));
    for (let i = 0; i < SCARF - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx); this.scarf?.geometry.dispose(); this.scarf = new THREE.Mesh(g, material); this.scarf.frustumCulled = false; this.scarf.castShadow = true; this.fresh = true;
  }

  /** Put the body where the walker is, then pose it. `frames` makes the pose move in steps, like stop motion. */
  update(dt, w, { frames = 0, time = 0, wind = 1, calm = false } = {}) {
    const up = w.dir, r = w.world.radius + w.alt; this.root.position.copy(up).multiplyScalar(r);
    tmp.crossVectors(up, w.face).normalize(); basis.makeBasis(tmp, up, tmp2.crossVectors(tmp, up)); this.root.quaternion.setFromRotationMatrix(basis);
    const ease = (k, to, rate) => { this[k] += (to - this[k]) * (1 - Math.exp(-rate * dt)); };
    ease('open', w.gliding ? 1 : 0, 14); ease('swim', w.swimming ? 1 : 0, 7); ease('air', w.grounded || w.swimming ? 0 : 1, 14); ease('pace', Math.min(1.6, w.speed / 2.9), 10);
    this.t += dt; this.blink -= dt; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 3.5;
    const tick = frames ? Math.floor(this.t * frames) : -1;
    if (!frames || tick !== this.last) { this.last = tick; const s = w.stride * Math.PI * 2, g = this.pace * (1 - this.air), idle = Math.sin(this.t * 1.9) * 0.012, run = Math.max(0, this.pace - 1);
      const T = w.trick, [tx, ty, tz, lean, curl] = TRICK[T?.kind] ?? [0, 0, 0, 0, 0], p = Math.min(1, T?.t ?? 0), e = T ? 6.2832 * over(T.kind, p) : 0, k = T ? Math.sin(Math.PI * p) ** 0.6 : 0, S = THREE.MathUtils.smoothstep, dive = T?.kind === 'dive', flat = dive ? S(p, 0, 0.14) * (1 - S(p, 0.32, 0.46)) : 0, ball = dive ? S(p, 0.34, 0.48) * (1 - S(p, 0.74, 0.92)) : 0, wide = dive ? S(p, 0.76, 0.9) * (1 - S(p, 0.92, 1)) : 0;
      const sq = (1 - w.squash) * (1 - curl * k + 0.16 * flat - 0.34 * ball) + idle * (1 - Math.min(1, g)), lift = Math.abs(Math.sin(s)) * 0.045 * Math.min(1, g) * (calm ? 0.5 : 1);
      this.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); this.body.position.y = lift + this.swim * (0.02 + Math.sin(this.t * 2.2) * 0.025);
      this.body.rotation.set(0.1 * g + run * 0.2 + this.swim * 0.35 * Math.min(1, this.pace + 0.3), Math.sin(s) * 0.07 * g, w.lean * 0.7 + Math.sin(s) * 0.035 * g + this.open * Math.sin(this.t * 2) * 0.06);
      this.body.position.x = this.body.position.z = 0; if (T) { const r = this.body.rotation; bent.copy(r); r.set(r.x + tx * e + lean * k, r.y + ty * e, r.z + tz * e); this.body.position.add(mid.set(0, sq * 0.5, 0).applyEuler(bent)).sub(mid.set(0, sq * 0.5, 0).applyEuler(r)); } // turn about the middle, not the feet
      const swing = Math.sin(s) * (0.62 + run * 0.5) * Math.min(1, g), kick = Math.sin(this.t * 9) * 0.45 * this.swim, tuck = this.air * (1 - this.open);
      this.leg[0].rotation.x = swing + kick - tuck * 0.5 + this.open * Math.sin(this.t * 3) * 0.18; this.leg[1].rotation.x = -swing - kick + tuck * 0.35 - this.open * Math.sin(this.t * 3 + 0.6) * 0.18;
      this.leg[0].position.y = 0.25 + Math.max(0, Math.cos(s)) * 0.045 * g; this.leg[1].position.y = 0.25 + Math.max(0, -Math.cos(s)) * 0.045 * g;
      const paddle = Math.sin(this.t * 5) * 0.6 * this.swim; this.arm[0].rotation.set(-swing * 0.85 + paddle - this.swim * 0.9, 0, -0.16 - tuck * 1.25 - this.open * 0.7 - run * 0.15); this.arm[1].rotation.set((swing * 0.85 - paddle - this.swim * 0.9) * (1 - this.open), 0, (0.16 + tuck * 1.25 + run * 0.15) * (1 - this.open) + this.open * 2.95);
      if (T) { const c = dive ? ball : curl > 0.15 ? k : 0, far = dive ? flat : lean ? k : 0; this.leg.forEach((l, i) => { l.rotation.x += (-1.5 - l.rotation.x) * c + (0.5 + (dive ? 0 : i * 0.25) - l.rotation.x) * (dive ? Math.max(far, wide) : far); }); this.arm.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.x += (-1.5 - a.rotation.x) * c + (-2.7 - a.rotation.x) * far; a.rotation.z += (s * 0.1 - a.rotation.z) * Math.max(c, far) + (T.kind === 'twirl' ? s * 1.3 * k : s * 1.5 * wide); }); }
      this.head.rotation.set(-0.08 * g - run * 0.14 - this.swim * 0.3 + tuck * -Math.sign(w.vy) * 0.16, Math.sin(this.t * 0.45) * 0.28 * (1 - Math.min(1, g)) * (1 - this.air), -Math.sin(s) * 0.03 * g);
      this.eyes.scale.y = this.blink < 0 ? 0.12 : 1; this.umbrella.visible = this.open > 0.03; this.umbrella.scale.set(0.2 + this.open * 0.8, 0.6 + this.open * 0.4, 0.2 + this.open * 0.8); this.lantern.rotation.set(Math.sin(s * 2) * 0.25 * g, 0, Math.sin(this.t * 1.3) * 0.08); }
    this.root.updateMatrixWorld(true); this.trail(dt, w, time, wind);
  }

  trail(dt, w, time, wind) {
    const p = this.scarfPts, up = w.dir, start = tmp.set(0.06, -0.03, -0.1).applyMatrix4(this.head.matrixWorld), back = tmp2.copy(w.face).negate(), link = 0.068;
    if (this.fresh || p[0].distanceTo(start) > 1) { p.forEach((q, i) => q.copy(start).addScaledVector(up, -i * link)); this.fresh = false; }
    p[0].copy(start); const side = V(0, 0, 0).crossVectors(up, back), blow = 0.35 * wind + w.speed * 0.42;
    for (let i = 1; i < SCARF; i++) { const q = p[i], f = Math.sin(time * 6 - i * 0.85) * 0.28 * Math.min(1.4, 0.3 + blow * 0.6); q.addScaledVector(up, (-1.5 + blow * 0.62 - w.vy * 0.24) * dt).addScaledVector(back, (0.22 + blow) * dt).addScaledVector(side, f * dt * 2.4); const d = q.distanceTo(p[i - 1]); q.sub(p[i - 1]).multiplyScalar(link / Math.max(d, 1e-5)).add(p[i - 1]);
      const inside = q.clone().sub(this.root.position), h = inside.dot(up); inside.addScaledVector(up, -h); const r = inside.length(); if (h < 0.6 && h > 0 && r < 0.19) q.addScaledVector(inside.divideScalar(Math.max(r, 1e-4)), 0.19 - r); if (h < 0.05) q.addScaledVector(up, 0.05 - h); }
    const pos = this.scarf.geometry.attributes.position, nor = this.scarf.geometry.attributes.normal, along = V(0, 0, 0), wide = V(0, 0, 0), n = V(0, 0, 0);
    for (let i = 0; i < SCARF; i++) { along.copy(p[Math.min(SCARF - 1, i + 1)]).sub(p[Math.max(0, i - 1)]); wide.copy(side).addScaledVector(up, 0.35).normalize().multiplyScalar(0.046 + 0.012 * (i / SCARF)); n.crossVectors(along, wide).normalize(); if (n.dot(up) < 0) n.negate(); for (const s of [0, 1]) { const k = i * 2 + s, m = s ? 1 : -1; pos.setXYZ(k, p[i].x + wide.x * m, p[i].y + wide.y * m, p[i].z + wide.z * m); nor.setXYZ(k, n.x, n.y, n.z); } }
    pos.needsUpdate = nor.needsUpdate = true;
  }
}
