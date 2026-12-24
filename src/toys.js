// Things that move because you do: a ball to kick, and ducklings that line up behind you. No rendering here.
import { Quaternion, Vector3 } from 'three';
import { tangents } from './world.js';

const q = new Quaternion(), axis = new Vector3(), away = new Vector3(), test = new Vector3();
export const BALL = 0.27;

export class Ball {
  constructor(world, spot) { this.world = world; this.dir = spot.dir.clone(); this.vel = new Vector3(); this.vy = 0; this.spin = new Quaternion(); this.alt = this.floor(this.dir); this.rest = true; }
  floor(d) { return Math.max(this.world.height(d), this.world.sea - 0.1); }

  step(dt, walker) {
    const R = this.world.radius, events = [], gap = this.dir.distanceTo(walker.dir) * R;
    if (gap < BALL + 0.24 && Math.abs(walker.alt - this.alt) < 0.75) {
      away.copy(this.dir).sub(walker.dir); away.addScaledVector(this.dir, -away.dot(this.dir)); if (away.lengthSq() < 1e-9) away.copy(walker.face); away.normalize();
      const hit = Math.min(8, 1.2 + walker.speed * 1.45);
      if (this.vel.dot(away) < hit * 0.8) { this.vel.copy(away).multiplyScalar(hit); this.vy = 1.1 + hit * 0.42; this.alt += 0.02; this.rest = false; events.push({ type: 'kick', hit }); }
    }
    if (this.rest) return events;
    const floor = this.floor(this.dir), wet = this.world.height(this.dir) < this.world.sea - 0.1, down = this.alt <= floor + 0.01;
    if (down) { // roll along the slope
      const [t, b] = tangents(this.dir), e = 0.12;
      for (const v of [t, b]) { const rise = (this.floor(test.copy(this.dir).addScaledVector(v, e / R).normalize()) - this.floor(test.copy(this.dir).addScaledVector(v, -e / R).normalize())) / (2 * e); this.vel.addScaledVector(v, -Math.max(-1.2, Math.min(1.2, rise)) * 7 * dt); }
      this.vel.multiplyScalar(Math.exp(-(wet ? 1.6 : 0.75) * dt));
    }
    const speed = Math.min(9, this.vel.length());
    if (speed > 1e-4) { axis.crossVectors(this.dir, this.vel).normalize(); this.dir.applyQuaternion(q.setFromAxisAngle(axis, (speed * dt) / R)).normalize(); this.vel.applyQuaternion(q).setLength(speed); this.spin.premultiply(q.setFromAxisAngle(axis, (speed * dt) / BALL)).normalize(); }
    this.vy -= 13 * dt; this.alt += this.vy * dt; const now = this.floor(this.dir);
    if (this.alt <= now) { this.alt = now; if (this.vy < -1.3) { events.push({ type: wet ? 'plop' : 'bounce', hit: -this.vy }); this.vy *= wet ? -0.25 : -0.58; } else this.vy = 0; }
    for (const s of this.world.solids) {
      const reach = s.r + BALL, d = this.dir.distanceTo(s.dir) * R; if (d >= reach || this.alt > s.h + s.top) continue;
      away.copy(this.dir).sub(s.dir); away.addScaledVector(this.dir, -away.dot(this.dir)); if (away.lengthSq() < 1e-9) away.copy(tangents(this.dir)[0]); away.normalize();
      this.dir.addScaledVector(away, (reach - d) / R).normalize(); const into = -this.vel.dot(away); if (into > 0) { this.vel.addScaledVector(away, into * 1.65); if (into > 0.8) events.push({ type: 'knock', at: s, hit: into }); }
    }
    this.vel.addScaledVector(this.dir, -this.vel.dot(this.dir)); if (down && this.vy === 0 && speed < 0.05) { this.vel.set(0, 0, 0); this.rest = true; }
    return events;
  }
}

/** Move `dir` toward `goal` until it is `gap` away. Returns the speed it moved at. */
export function follow(dir, goal, gap, top, dt, R) {
  const far = dir.distanceTo(goal) * R - gap; if (far <= 0.02) return 0;
  const speed = Math.min(top, far * 3.2); away.copy(goal).addScaledVector(dir, -goal.dot(dir)).normalize(); dir.addScaledVector(away, Math.min(far, speed * dt) / R).normalize(); return speed;
}
