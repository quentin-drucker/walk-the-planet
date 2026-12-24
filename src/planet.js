// Puts a World on screen in the current look. Changing look swaps materials, and shapes when the new look needs other ones.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface, water, sky, mote, weather, fireflies, beam, streak, aurora, noiseTexture } from './shaders.js';
import { LOOK, SLOTS, palette } from './looks.js';
import { model, buildings, leafTexture, VARIANTS } from './models.js';
import { tangents, offset, random, smooth } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), basis = new THREE.Matrix4(), X = V(0, 0, 0), Z = V(0, 0, 0);
const balls = new Map();
const ball = (detail) => { if (!balls.has(detail)) { const g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); balls.set(detail, mergeVertices(g, 1e-5)); } return balls.get(detail).clone(); };

/** Stand an object on the ground at `dir`, turned by `yaw` about its own up. */
export function plant(o, dir, r, yaw = 0, size = 1) {
  const [t, b] = tangents(dir, X, Z), c = Math.cos(yaw), s = Math.sin(yaw), x = V(0, 0, 0).addScaledVector(t, c).addScaledVector(b, s), z = V(0, 0, 0).crossVectors(x, dir);
  basis.makeBasis(x, dir, z); const m = o.isMatrix4 ? o : null;
  if (m) return m.copy(basis).scale(V(size, size, size)).setPosition(dir.x * r, dir.y * r, dir.z * r);
  o.quaternion.setFromRotationMatrix(basis); o.position.copy(dir).multiplyScalar(r); o.scale.setScalar(size); return o;
}

export class Planet {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene(); this.group = new THREE.Group(); this.scene.add(this.group); this.materials = {}; this.shapes = {}; this.grounds = {};
    const c = () => ({ value: new THREE.Color() }), n = (v = 0) => ({ value: v }), v3 = () => ({ value: V(0, 0, 0) });
    const blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); blank.needsUpdate = true;
    this.u = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), uPal: { value: Array.from({ length: 32 }, () => new THREE.Color()) }, uLeaf: { value: leafTexture() }, uNoise: { value: noiseTexture() }, uSand: { value: blank }, uGravel: { value: blank }, uEdge: n(0.3), uTime: n(), uWind: n(1), uPlayer: v3(), uShake: { value: new THREE.Vector4() }, uSun: v3(), uSunColor: c(), uDayAmb: c(), uNightAmb: c(), uDusk: c(), uLampColor: { value: new THREE.Color('#ff9d4a') }, uLamps: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uPower: n(1), uStrength: n(1), uDeep: c(), uShallow: c(), uFoam: c(), uSkyTop: c(), uSkyLow: c(), uTop: c(), uLow: c(), uNight: c(), uNightLow: c(), uSpace: c(), uCam: v3(), uRadius: n(12), uOvercast: n(), uAt: v3(), uUp: v3(), uEast: v3(), uNorth: v3(), uSnow: n(), uAmount: n(), uAurora: n(), uGlowColor: { value: new THREE.Color('#ffd98a') } };
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096); this.scene.add(this.sun, this.sun.target);
    this.leafDepth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, map: this.u.uLeaf.value, alphaTest: 0.45 });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32)); this.sky.frustumCulled = false; this.sky.renderOrder = -1; this.scene.add(this.sky);
    this.makeMotes(); this.time = 0;
  }

  material(kind) {
    const id = LOOK[this.look].id, store = (this.materials[this.look] ??= {}); if (store[kind]) return store[kind];
    const make = (src, defines = {}, o = {}) => new THREE.ShaderMaterial({ vertexShader: src.vertex, fragmentShader: src.fragment, uniforms: this.u, defines: { LOOK: id, INKPX: '1.0', ...defines }, ...o });
    const flat = LOOK[this.look].flat ? { FLAT: 1 } : {}, glow = { transparent: true, depthWrite: false }, both = { side: THREE.DoubleSide, lights: true };
    return (store[kind] = kind === 'solid' ? make(surface, flat, both) : kind === 'prop' ? make(surface, { ...flat, FADE: 1 }, both) : kind === 'leaf' ? make(surface, { ...flat, LEAF: 1, FADE: 1 }, { ...both, alphaToCoverage: true }) : kind === 'blade' ? make(surface, { BEND: 1 }, both) : kind === 'ground' ? make(surface, { ...flat, TERRAIN: 1 }, { lights: true }) : kind === 'heaven' ? make(surface, { ...flat, HEAVEN: 1 }, both)
      : kind === 'water' ? make(water, {}, { transparent: true }) : kind === 'sky' ? make(sky, {}, { side: THREE.BackSide, depthWrite: false }) : kind === 'mote' ? make(mote, {}, glow) : kind === 'streak' ? make(streak, {}, glow) : kind === 'aurora' ? make(aurora, {}, { ...glow, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }) : kind === 'weather' ? make(weather, {}, glow) : kind === 'fireflies' ? make(fireflies, {}, { ...glow, blending: THREE.AdditiveBlending }) : make(beam, {}, { ...glow, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  }

  /** Rebuild for a new world, a new look, or both. */
  build(world, look, low = false) {
    const fresh = world !== this.world; if (fresh) { Object.values(this.grounds).flat().forEach((g) => g.dispose()); this.grounds = {}; }
    this.world = world; this.look = look; const L = LOOK[look], R = world.radius, solid = this.material('prop'); // houses fade too when they stand in front of the traveler
    this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.userData.own) o.geometry.dispose(); }); this.group.clear();
    if (L.film && !this.asked) { this.asked = true; const load = new THREE.TextureLoader(), put = (k, f) => load.load(`${import.meta.env.BASE_URL}ground/${f}.webp`, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.u[k].value = t; }, undefined, () => console.warn(`Ground texture ${f} did not load; the plain color is used.`)); put('uSand', 'coast_sand_05_diff'); put('uGravel', 'gravelly_sand_diff'); }
    const [land, sea] = (this.grounds[L.coarse ? 'coarse' : 'fine'] ??= this.terrain(L.coarse ? 26 : 74, L.coarse ? 22 : 56));
    const add = (geo, mat, cast = true, parent = this.group) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
    add(land, this.material('ground')).frustumCulled = false; this.water = add(sea, this.material('water'), false); this.water.renderOrder = 1; this.water.frustumCulled = false;

    const shapes = (this.shapes[L.family] ??= { buildings: buildings(L.family) }), m4 = new THREE.Matrix4();
    for (const [kind, list] of Object.entries(world.props)) {
      const leafy = L.family === 'leaf' && ['oak', 'pine', 'bush'].includes(kind), blade = kind === 'grass' || kind === 'flower';
      for (let v = 0; v < VARIANTS[kind]; v++) {
        const geo = kind === 'grass' ? ((shapes.grass ??= {})[look + v] ??= model(kind, v, L)) : (shapes[kind + v] ??= model(kind, v, L)), copies = kind === 'grass' ? Math.max(1, Math.round(L.grass.copies * (low ? 0.4 : 1))) : 1;
        const mine = list.filter((_, i) => i % VARIANTS[kind] === v), mesh = new THREE.InstancedMesh(geo, this.material(leafy ? 'leaf' : blade ? 'blade' : 'prop'), mine.length * copies), tint = new Float32Array(mine.length * copies), rnd = random(v + 9); if (!mine.length) continue;
        let i = 0; for (const p of mine) for (let c = 0; c < copies; c++) { let d = p.dir, h = p.h; if (c) { const [t, b] = tangents(p.dir), a = rnd() * 6.283; d = offset(p.dir, t.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)).normalize(), 0.12 + rnd() * 0.2, R); h = world.height(d) - 0.03; } mesh.setMatrixAt(i, plant(m4, d, R + h, p.yaw + c * 2, p.size)); tint[i++] = p.tint; }
        geo.deleteAttribute('aTint'); const own = geo.clone(); own.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 1)); mesh.geometry = own; mesh.userData.own = true;
        mesh.castShadow = !blade; mesh.receiveShadow = true; mesh.frustumCulled = false; if (leafy) mesh.customDepthMaterial = this.leafDepth; this.group.add(mesh);
      }
    }
    // the places
    const B = shapes.buildings, S = world.sites, at = (site, yaw = 0) => { const g = new THREE.Group(); plant(g, site.dir, R + world.height(site.dir) - 0.02, yaw); this.group.add(g); g.updateMatrixWorld(true); return g; };
    const camp = at(S.camp); add(B.camp, solid, true, camp); this.flame = add(B.flame, solid, false, camp); this.firePos = camp.localToWorld(V(0, 0.45, 0));
    const faceCamp = (site) => { const [t, b] = tangents(site.dir), to = S.camp.dir.clone().addScaledVector(site.dir, -S.camp.dir.dot(site.dir)).normalize(); return Math.atan2(to.dot(t), -to.dot(b)); };
    const house = at(S.house, faceCamp(S.house)); add(B.house, solid, true, house); this.porch = house.localToWorld(V(0, 0.75, 1.5)); this.chimney = house.localToWorld(V(0.4, 1.95, -0.35));
    const mill = at(S.mill, faceCamp(S.mill)); add(B.mill, solid, true, mill); this.sails = add(B.sails, solid, true, mill); this.sails.position.set(0, 1.88, 0.84);
    const light = at(S.light); add(B.light, solid, true, light); this.lampTop = light.localToWorld(V(0, 2.92, 0));
    const cone = new THREE.CylinderGeometry(1.5, 0.14, 9, 28, 1, true); cone.rotateX(Math.PI / 2); cone.translate(0, 0, 4.5); this.beam = new THREE.Group(); this.beam.position.set(0, 2.92, 0); light.add(this.beam); for (const s of [0, Math.PI]) { const m = add(cone, this.material('beam'), false, this.beam); m.rotation.y = s; m.userData.own = true; m.renderOrder = 3; m.receiveShadow = false; }
    const peak = new THREE.Group(); { let top = S.peak.dir, best = -9; const [t, b] = tangents(top); for (let i = 0; i < 60; i++) { const a = i * 2.4, d = offset(S.peak.dir, t.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)).normalize(), Math.sqrt(i / 60) * 1.4, R), h = world.height(d); if (h > best) { best = h; top = d; } } plant(peak, top, R + best - 0.05); this.group.add(peak); } add(B.flag, solid, true, peak);
    this.chimes = world.chimes.map((c) => { const g = plant(new THREE.Group(), c.dir, R + c.h - 0.04), [t, b] = tangents(c.dir), to = S.stones.dir.clone().addScaledVector(c.dir, -S.stones.dir.dot(c.dir)).normalize(); plant(g, c.dir, R + c.h - 0.04, Math.atan2(to.dot(t), -to.dot(b)), c.top / 0.95); const m = add(B.chime, solid, true, g); this.group.add(g); m.userData.ring = 0; return m; });
    this.stars = world.stars.map((s) => { const g = plant(new THREE.Group(), s.dir, R + s.h), m = add(B.star, solid, false, g); this.group.add(g); m.visible = !s.found; return m; });
    // clouds
    const r = random(world.seed * 31), n = 26, cm = new THREE.InstancedMesh(B.cloud, this.material('prop'), n); this.clouds = cm; this.cloudAt = Array.from({ length: n }, () => ({ dir: V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), h: R + 3.5 + r() * 1.7, size: 0.65 + r() * 0.75, yaw: r() * 6.3, speed: 0.7 + r() * 0.6 })); const cg = B.cloud.clone(); cg.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(n).fill(0.5), 1)); cm.geometry = cg; cm.userData.own = true; cm.castShadow = false; cm.frustumCulled = false; this.group.add(cm); this.cloudAxis = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
    this.puffs = null; if (L.film) this.softClouds(cm);
    // fireflies live where the trees are
    const homes = [...world.props.oak, ...world.props.bush, ...world.props.flower.filter((_, i) => i % 9 === 0)], fg = new THREE.InstancedBufferGeometry(); fg.index = this.quad.index; fg.setAttribute('position', this.quad.attributes.position); const fa = new Float32Array(170 * 4); for (let i = 0; i < 170 && homes.length; i++) { const p = homes[Math.floor(r() * homes.length)], q = p.dir.clone().multiplyScalar(R + p.h + 0.45 + r() * 0.5); fa.set([q.x, q.y, q.z, r()], i * 4); } fg.setAttribute('aAt', new THREE.InstancedBufferAttribute(fa, 4)); fg.instanceCount = homes.length ? 170 : 0; const fm = new THREE.Mesh(fg, this.material('fireflies')); fm.userData.own = true; fm.frustumCulled = false; fm.renderOrder = 4; this.group.add(fm);
    this.sky.material = this.material('sky'); this.motes.material = this.material('mote'); this.rain.material = this.material('weather');
    const c = this.sun.shadow.camera, e = R + 5.5; c.left = c.bottom = -e; c.right = c.top = e; c.near = 1; c.far = 90; c.updateProjectionMatrix();
  }

  /** Prepare another look's shaders in the background, so that switching to it does not stall. Returns the first draws still to do: the driver only finishes a shader when it is used. */
  async warm(look, camera) {
    const now = this.look, scene = new THREE.Scene(), seen = new Set(), store = this.materials[now], kinds = Object.keys(store); this.look = look;
    this.scene.traverse((o) => { const kind = o.isMesh && kinds.find((k) => store[k] === o.material); if (!kind || seen.has(kind + !!o.isInstancedMesh)) return; seen.add(kind + !!o.isInstancedMesh); const m = this.material(kind); scene.add(o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, m, 1) : new THREE.Mesh(o.geometry, m)); });
    scene.children.forEach((m) => { m.receiveShadow = true; m.frustumCulled = false; }); this.look = now; await this.renderer.compileAsync(scene, camera, this.scene);
    const eye = camera.clone(); eye.layers.set(5); this.sun.layers.enable(5); // a layer of their own, so that nothing else is drawn
    return [...scene.children].map((m) => () => { const shadows = this.renderer.shadowMap; m.layers.set(5); this.scene.add(m); shadows.autoUpdate = false; this.renderer.render(this.scene, eye); shadows.autoUpdate = true; this.scene.remove(m); if (m.isInstancedMesh) m.dispose(); });
  }

  softClouds(solid) { // film clouds: many soft sprites instead of a solid shape
    solid.visible = false; const n = this.cloudAt.length * 22, g = new THREE.InstancedBufferGeometry(); g.index = this.quad.index; g.setAttribute('position', this.quad.attributes.position); const r = random(5); this.puffs = { at: new Float32Array(n * 4), color: new Float32Array(n * 4), spin: new Float32Array(n * 2), off: Array.from({ length: n }, () => [(r() + r() - 1) * 1.5, r() * 0.42, (r() + r() - 1) * 0.8, 0.8 + r() * 0.9]) };
    for (let i = 0; i < n; i++) { const k = 0.82 + this.puffs.off[i][1] * 0.6; this.puffs.color.set([k * 0.62, k * 0.62, k * 0.64, 0.17], i * 4); this.puffs.spin.set([r() * 6, 0], i * 2); }
    this.puffs.attr = new THREE.InstancedBufferAttribute(this.puffs.at, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', this.puffs.attr); g.setAttribute('aColor', new THREE.InstancedBufferAttribute(this.puffs.color, 4)); g.setAttribute('aSpin', new THREE.InstancedBufferAttribute(this.puffs.spin, 2)); g.instanceCount = n; this.puffs.geo = g; const m = new THREE.Mesh(g, this.material('mote')); m.userData.own = true; m.frustumCulled = false; m.renderOrder = 5; this.group.add(m);
  }

  terrain(detail, seaDetail) {
    const w = this.world, R = w.radius, g = ball(detail), p = g.attributes.position, n = p.count, d = V(0, 0, 0), hs = new Float32Array(n), dirs = p.array.slice();
    for (let i = 0; i < n; i++) { d.fromBufferAttribute(p, i).normalize(); hs[i] = w.height(d); d.multiplyScalar(R + hs[i]); p.setXYZ(i, d.x, d.y, d.z); }
    g.computeVertexNormals(); const nor = g.attributes.normal, ground = new Float32Array(n * 4), damp = new Float32Array(n), up = V(0, 0, 0);
    for (let i = 0; i < n; i++) { up.fromArray(dirs, i * 3).normalize(); d.fromBufferAttribute(nor, i); const s = w.ground(up, hs[i], d.dot(up)); ground.set([s.sand, s.rock, s.snow, s.path], i * 4); damp[i] = s.damp; }
    g.setAttribute('aGround', new THREE.BufferAttribute(ground, 4)); g.setAttribute('aDamp', new THREE.BufferAttribute(damp, 1)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const s = ball(seaDetail), q = s.attributes.position, depth = new Float32Array(q.count); for (let i = 0; i < q.count; i++) { d.fromBufferAttribute(q, i).normalize(); depth[i] = w.sea - w.height(d); d.multiplyScalar(R + w.sea); q.setXYZ(i, d.x, d.y, d.z); }
    s.setAttribute('aDepth', new THREE.BufferAttribute(depth, 1)); s.setAttribute('normal', q.clone()); return [g, s];
  }

  makeMotes() {
    this.quad = new THREE.PlaneGeometry(1, 1); const N = (this.N = 420), g = new THREE.InstancedBufferGeometry(); g.index = this.quad.index; g.setAttribute('position', this.quad.attributes.position);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.color = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.spin = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); g.setAttribute('aAt', this.at); g.setAttribute('aColor', this.color); g.setAttribute('aSpin', this.spin);
    this.live = []; this.motes = new THREE.Mesh(g); this.motes.frustumCulled = false; this.motes.renderOrder = 6; this.scene.add(this.motes);
    const W = 1500, w = new THREE.InstancedBufferGeometry(), r = random(8); w.index = this.quad.index; w.setAttribute('position', this.quad.attributes.position); w.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(W * 3).map(() => r()), 3)); this.rain = new THREE.Mesh(w); this.rain.frustumCulled = false; this.rain.renderOrder = 7; this.rain.visible = false; this.scene.add(this.rain);
  }
  /** shape: 0 soft puff, 1 leaf, 2 drop, 3 spark */
  puff(pos, vel, { life = 0.7, size = 0.1, grow = 0, color = 'white', alpha = 0.8, shape = 0, fall = 0, drag = 2 } = {}) { if (this.live.length >= this.N) this.live.shift(); this.live.push({ pos: pos.clone(), vel: vel.clone(), life, age: 0, size, grow, color: typeof color === 'string' ? this.u.uPal.value[SLOTS.indexOf(color)] : color, alpha, shape, fall, drag, spin: Math.random() * 6, rate: (Math.random() - 0.5) * 8 }); }
  moveMotes(dt) {
    let i = 0; const up = V(0, 0, 0); this.live = this.live.filter((m) => (m.age += dt) < m.life);
    for (const m of this.live) { up.copy(m.pos).normalize(); m.vel.multiplyScalar(Math.exp(-m.drag * dt)).addScaledVector(up, -m.fall * dt); m.pos.addScaledVector(m.vel, dt); m.spin += m.rate * dt; const t = m.age / m.life; this.at.setXYZW(i, m.pos.x, m.pos.y, m.pos.z, m.size * (1 + m.grow * t)); this.color.setXYZW(i, m.color.r, m.color.g, m.color.b, m.alpha * Math.min(1, t * 8) * (1 - t * t)); this.spin.setXY(i, m.spin, m.shape); i++; }
    this.motes.geometry.instanceCount = i; this.motes.visible = i > 0; for (const a of [this.at, this.color, this.spin]) a.needsUpdate = true;
  }

  paint(s) {
    const L = LOOK[s.look], u = this.u, set = (k, v) => u[k].value.set(v); palette(s.look, s.season, s).forEach((c, i) => u.uPal.value[i].copy(c));
    set('uSunColor', L.light.sun); set('uDayAmb', L.light.day); set('uNightAmb', L.light.night); set('uDusk', L.light.dusk); set('uDeep', L.water[0]); set('uShallow', L.water[1]); set('uFoam', L.water[2]); set('uSkyTop', L.sky.top); set('uSkyLow', L.sky.low); set('uTop', L.sky.top); set('uLow', L.sky.low); set('uNight', L.sky.night); set('uNightLow', L.sky.nightLow); set('uSpace', L.sky.space);
    u.uEdge.value = [0.3, 0.32, 0.03, 0.1, 0.02, 0.02, 0.2][L.id]; u.uStrength.value = s.strength; this.power = L.light.power;
  }

  /** Everything that moves by itself. */
  update(dt, s, { hour, camera, walker, fire, beamOn, spin, gate = 0, gaze = 0 }) {
    const u = this.u, L = LOOK[s.look], R = this.world.radius, camp = this.world.sites.camp.dir; this.time += dt; const t = L.frames && !L.flat ? Math.floor(this.time * L.frames) / L.frames : this.time;
    const [, n] = tangents(camp), sun = u.uSun.value.copy(camp).applyAxisAngle(n, ((hour - 12) / 24) * Math.PI * 2).addScaledVector(n, 0.34).normalize();
    if (gate) { const side = V(1, 0, 0).applyQuaternion(camera.quaternion), from = camera.position.clone().normalize().addScaledVector(camera.up, 0.35).addScaledVector(side, 0.75).normalize(); sun.lerp(from, gate).normalize(); } // the title screen is always well lit
    if (gaze) sun.lerp(walker.dir.clone().negate().addScaledVector(n, 0.12), gaze).normalize(); // the telescope always shows the night
    const wet = s.weather !== 'clear', gloom = (this.gloom = (this.gloom ?? 0) + ((wet ? 1 : 0) - (this.gloom ?? 0)) * (1 - Math.exp(-dt * 1.2)));
    u.uTime.value = t; u.uWind.value = s.calm ? s.wind * 0.35 : s.wind; u.uPower.value = this.power * (1 - gloom * 0.55); u.uOvercast.value = gloom; u.uRadius.value = R; u.uCam.value.copy(camera.position); u.uShake.value.w *= Math.exp(-dt * 3.2);
    this.sun.position.copy(sun).multiplyScalar(45); this.sun.shadow.radius = L.film ? 1.6 : L.id === 2 || L.id === 5 ? 0.6 : L.id === 3 ? 3.2 : 2.2; this.sun.shadow.bias = -0.0002; this.sun.shadow.normalBias = 0.035;
    const flick = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 7.3), lamps = u.uLamps.value, dark = (p) => 1 - 0.85 * smooth(-0.12, 0.16, V(0, 0, 0).copy(p).normalize().dot(sun)), k = L.film ? 1.9 : 1;
    this.fire = (this.fire ?? 1) + ((fire ? 1 : 0) - (this.fire ?? 1)) * (1 - Math.exp(-dt * 5)); this.flame.scale.set(this.fire * (0.9 + 0.12 * Math.sin(t * 13)), this.fire * (0.92 + 0.16 * Math.sin(t * 9.1)), this.fire * (0.9 + 0.12 * Math.cos(t * 11))); this.flame.visible = this.fire > 0.02; this.flame.rotation.y = t * 1.3;
    lamps[0].set(...this.firePos, 1.7 * k * flick * this.fire * dark(this.firePos)); lamps[1].set(...walker.lamp, 0.62 * k * dark(walker.lamp)); lamps[2].set(...this.porch, 1.0 * k * dark(this.porch)); lamps[3].set(...this.lampTop, (beamOn ? 1.6 : 0.2) * k * dark(this.lampTop));
    this.sails.rotation.z -= dt * (0.35 + 0.5 * s.wind + spin); this.beam.rotation.y = t * 0.55; this.beam.visible = beamOn;
    this.beam.visible = beamOn && dark(this.lampTop) > 0.5;
    const quake = V(0, 0, 0); this.cloudAt.forEach((c, i) => { c.dir.applyAxisAngle(this.cloudAxis, dt * 0.012 * c.speed * (0.3 + s.wind)); const on = i / this.cloudAt.length < s.clouds * 0.5 + (wet ? 0.35 : 0) ? 1 : 0; c.show = (c.show ?? on) + (on - (c.show ?? on)) * (1 - Math.exp(-dt * 2)); const h = c.h + 2.6 * smooth(0.5, 0.2, c.dir.angleTo(this.world.sites.peak.dir)), z = c.size * c.show * (1 + 0.03 * Math.sin(t + i)); if (this.puffs) { const [a, b] = tangents(c.dir); for (let j = 0; j < 22; j++) { const o = this.puffs.off[i * 22 + j]; quake.copy(c.dir).multiplyScalar(h + o[1] * z).addScaledVector(a, o[0] * z).addScaledVector(b, o[2] * z); this.puffs.at.set([quake.x, quake.y, quake.z, o[3] * z * 1.25], (i * 22 + j) * 4); } } else this.clouds.setMatrixAt(i, plant(new THREE.Matrix4(), c.dir, h, c.yaw, Math.max(0.001, z))); });
    if (this.puffs) this.puffs.attr.needsUpdate = true; else this.clouds.instanceMatrix.needsUpdate = true;
    this.chimes.forEach((m) => { m.userData.ring *= Math.exp(-dt * 2.4); m.position.y = m.userData.ring * 0.13 * Math.abs(Math.sin(t * 9)); m.rotation.z = m.userData.ring * 0.06 * Math.sin(t * 31); });
    this.stars.forEach((m, i) => { m.rotation.y = t * 1.4 + i; m.position.y = Math.sin(t * 1.8 + i * 1.7) * 0.06; });
    u.uAt.value.copy(walker.dir).multiplyScalar(R + walker.alt); u.uUp.value.copy(walker.dir); tangents(walker.dir, u.uEast.value, u.uNorth.value); u.uSnow.value = s.weather === 'snow' ? 1 : 0; this.falling = (this.falling ?? 0) + ((wet ? 1 : 0) - (this.falling ?? 0)) * (1 - Math.exp(-dt * 1.5)); this.rain.visible = this.falling > 0.02; u.uAmount.value = Math.max(this.falling, 0.001);
    this.moveMotes(dt);
  }
}
