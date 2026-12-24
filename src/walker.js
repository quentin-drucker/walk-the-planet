// Moving on a ball. The traveler is a direction from the center plus a height; "down" is always inward.
import { Quaternion, Vector3 } from 'three';
import { clamp } from './world.js';

const FLOAT = 0.42; // how deep a swimmer sits
const q = new Quaternion(), axis = new Vector3(), side = new Vector3(), want = new Vector3(), push = new Vector3();

export class Walker {
  constructor(world, dir, look) { this.place(world, dir, look); }

  place(world, dir, look) {
    this.world = world;
    this.dir = dir.clone().normalize();
    this.look = (look ?? new Vector3(0.3, 0.2, 1)).clone(); // which way the camera faces, along the ground
    this.level(this.look);
    this.face = this.look.clone(); // which way the body faces
    this.vel = new Vector3(); this.vy = 0; this.speed = 0; this.stride = 0; this.lean = 0;
    this.alt = this.floor(); this.grounded = true; this.swimming = false; this.gliding = false;
    this.air = 0; this.buffer = 9; this.squash = 0; this.grade = 0;
  }

  level(v) { v.addScaledVector(this.dir, -v.dot(this.dir)); if (v.lengthSq() < 1e-8) v.set(this.dir.y, this.dir.z, this.dir.x).cross(this.dir); return v.normalize(); }
  floor() { const h = this.world.height(this.dir); this.depth = this.world.sea - h; return Math.max(h, this.world.sea - FLOAT); }
  turn(angle) { this.look.applyAxisAngle(this.dir, angle); }

  /** input: { x, y, run, jump (pressed this frame), hold }. Returns what happened, for sound and dust. */
  step(dt, input, { pace = 1, gravity = 1, leap = 1 } = {}) {
    const events = [], R = this.world.radius;
    side.crossVectors(this.look, this.dir);
    want.set(0, 0, 0).addScaledVector(this.look, input.y).addScaledVector(side, input.x);
    const push01 = Math.min(1, want.length());
    if (push01 > 0.01) want.normalize();
    let top = (input.run ? 5 : 2.9) * pace * push01;
    if (this.swimming) top *= 0.62;
    if (this.grounded) top *= clamp(1 - this.grade * 0.42, 0.45, 1.12);
    const grip = this.grounded ? (push01 > 0.01 ? 9 : 13) : this.swimming ? 4 : 3.2;
    this.vel.lerp(want.multiplyScalar(top), 1 - Math.exp(-grip * dt));
    this.speed = this.vel.length();

    // travel along the great circle, carrying every direction we hold with us
    if (this.speed > 0.005) {
      axis.crossVectors(this.dir, this.vel).normalize();
      this.carry(q.setFromAxisAngle(axis, (this.speed * dt) / (R + this.alt)));
      const before = this.face.dot(side.crossVectors(this.vel, this.dir));
      if (this.speed > 0.25) { want.copy(this.vel).normalize(); this.face.lerp(want, 1 - Math.exp(-11 * dt)); this.level(this.face); if (this.face.dot(want) < -0.98) this.face.addScaledVector(side, 0.1).normalize(); }
      this.lean += (clamp(before * -0.25, -0.35, 0.35) - this.lean) * (1 - Math.exp(-8 * dt));
    } else this.lean *= Math.exp(-8 * dt);

    this.collide(events);

    // up and down
    const old = this.ground ?? this.floor(), ground = (this.ground = this.floor());
    const wet = this.depth > FLOAT;
    if (this.speed > 0.2) this.grade += (clamp((ground - old) / Math.max(1e-4, this.speed * dt), -1.5, 1.5) - this.grade) * (1 - Math.exp(-10 * dt)); else this.grade *= Math.exp(-6 * dt);
    this.buffer = input.jump ? 0 : this.buffer + dt;
    const g = 15 * gravity, impulse = 5.7 * leap;
    if (this.grounded || this.swimming) {
      this.air = 0;
      const drop = this.alt - ground;
      if (drop > 0.3 && !this.swimming) this.grounded = false; // walked off an edge
      else this.alt = ground;
    }
    if (!this.grounded && !this.swimming) {
      this.air += dt;
      if (input.hold && this.vy < 0.4 && this.air > 0.22) { if (!this.gliding) { this.gliding = true; events.push({ type: 'open' }); } }
      else if (this.gliding && !input.hold) { this.gliding = false; events.push({ type: 'close' }); }
      this.vy -= g * (this.vy > 0 && !input.hold && !this.boosted ? 2.1 : this.vy < 0 ? 1.35 : 1) * dt;
      const draft = this.gliding && this.world.life?.drafts.find((d) => this.near(d) < d.r && this.alt < d.h + d.top);
      if (draft) { if (!this.lifted) { this.lifted = true; events.push({ type: 'lift' }); } this.vy += (3.6 - this.vy) * (1 - Math.exp(-6 * dt)) + g * 1.1 * dt; } // an open umbrella rides warm air
      else { this.lifted = false; if (this.gliding) this.vy += (Math.max(this.vy, -1.05) - this.vy) * (1 - Math.exp(-9 * dt)); }
      this.alt += this.vy * dt;
    }
    if (this.buffer < 0.13 && (this.grounded || this.swimming || (this.air < 0.12 && this.vy <= 0))) {
      this.vy = impulse * (this.swimming ? 0.86 : 1); this.alt = Math.max(this.alt, ground) + 0.02;
      this.grounded = this.swimming = this.boosted = false; this.buffer = 9; this.air = 0.12; this.squash = -0.28;
      events.push({ type: 'jump', wet });
    } else if (!this.grounded && !this.swimming && this.vy <= 0) {
      const cap = this.world.solids.find((s) => s.kind === 'shroom' && this.alt < s.h + s.top + 0.12 && this.alt > s.h + s.top - 0.4 && this.near(s) < s.r + 0.12);
      if (cap) { this.vy = impulse * 1.62; this.boosted = true; this.shut(events); this.air = 0; this.squash = -0.45; events.push({ type: 'boing', at: cap }); }
      else if (this.alt <= ground) {
        const hit = -this.vy; this.alt = ground; this.vy = 0; this.shut(events); this.boosted = false;
        if (wet) { this.swimming = true; events.push({ type: 'splash', hit }); } else { this.grounded = true; this.squash = Math.min(0.42, hit * 0.05); events.push({ type: 'land', hit }); }
      }
    }
    if (this.grounded && wet) { this.grounded = false; this.swimming = true; events.push({ type: 'splash', hit: 1 }); }
    if (this.swimming && !wet) { this.swimming = false; this.grounded = true; }

    const s = this.stride; this.stride += this.speed * dt * (this.swimming ? 0.55 : input.run ? 0.62 : 0.8);
    if (Math.floor(s * 2) !== Math.floor(this.stride * 2) && this.speed > 0.4 && (this.grounded || this.swimming)) events.push({ type: this.swimming ? 'stroke' : 'step' });
    this.squash *= Math.exp(-9 * dt);
    return events;
  }

  shut(events) { if (this.gliding) { this.gliding = false; events.push({ type: 'close' }); } }
  carry(q) { this.dir.applyQuaternion(q).normalize(); for (const v of [this.look, this.face]) this.level(v.applyQuaternion(q)); this.vel.applyQuaternion(q); this.vel.addScaledVector(this.dir, -this.vel.dot(this.dir)); }
  near(s) { return this.dir.distanceTo(s.dir) * this.world.radius; }

  collide(events) {
    const R = this.world.radius;
    for (const s of this.world.solids) {
      const reach = s.r + 0.2, d = this.near(s);
      if (d >= reach || this.alt > s.h + s.top - (s.kind === 'shroom' ? 0.4 : 0.05)) continue;
      push.copy(this.dir).sub(s.dir); push.addScaledVector(this.dir, -push.dot(this.dir));
      if (push.lengthSq() < 1e-10) push.copy(this.look); push.normalize();
      this.dir.addScaledVector(push, (reach - d) / R).normalize();
      const into = -this.vel.dot(push);
      if (into > 0) this.vel.addScaledVector(push, into);
      for (const v of [this.look, this.face]) this.level(v);
      this.vel.addScaledVector(this.dir, -this.vel.dot(this.dir));
      if (into > 1.1) events.push({ type: 'bump', at: s, hit: into });
    }
  }
}

/** What is underfoot, for footsteps. */
export function surface(world, dir) {
  const h = world.height(dir), g = world.ground(dir, h);
  if (h < world.sea) return 'water';
  return g.snow > 0.5 ? 'snow' : g.rock > 0.5 ? 'rock' : g.sand > 0.5 ? 'sand' : g.path > 0.5 ? 'path' : 'grass';
}
