// From the raw scene to the finished picture: shading of corners, glow, grading, then the last step that makes each look itself.
import * as THREE from 'three';
import { post } from './shaders.js';
import { LOOK } from './looks.js';

export class Pipeline {
  constructor(renderer, noise) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.quad.frustumCulled = false;
    this.u = Object.fromEntries(['tMap', 'tAO', 'tBloom', 'tDepth', 'tInfo', 'tOld', 'tAdd'].map((k) => [k, { value: null }]));
    Object.assign(this.u, { uNoise: { value: noise }, uTexel: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() }, uProj: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() }, uAO: { value: 0 }, uBloom: { value: 0 }, uBright: { value: 1 }, uVivid: { value: 1 }, uNear: { value: 0.1 }, uFar: { value: 200 }, uFocus: { value: 8 }, uBlur: { value: 0 }, uFirst: { value: 0 }, uTime: { value: 0 }, uStrength: { value: 1 }, uVignette: { value: 0 }, uWipe: { value: 1 }, uScale: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) } });
    const make = (frag, look) => new THREE.ShaderMaterial({ vertexShader: post.vertex, fragmentShader: frag, uniforms: this.u, defines: look === undefined ? {} : { LOOK: look }, depthTest: false, depthWrite: false });
    this.m = { ao: make(post.ao), down: make(post.down), up: make(post.up), looks: {} }; this.make = make;
    const target = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type: THREE.HalfFloatType, ...o });
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, count: 2, samples: 4 }); this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.scene.textures[1].minFilter = this.scene.textures[1].magFilter = THREE.NearestFilter;
    this.ao = target({ type: THREE.UnsignedByteType }); this.flat = target(); this.old = target({ type: THREE.UnsignedByteType }); this.mips = Array.from({ length: 5 }, () => [target(), target()]);
  }
  warm(id) { const own = this.look(id), all = [[own.grade, this.flat], [own.final, null]].map(([m, to]) => { this.r.setRenderTarget(to); return this.r.compileAsync(new THREE.Mesh(this.quad.geometry, m), this.cam); }); this.r.setRenderTarget(null); return Promise.all(all).then(() => [() => this.pass(own.grade, this.flat, this.scene.texture), () => this.pass(own.final, null, this.flat.texture)]); }
  look(id) { return (this.m.looks[id] ??= { grade: this.make(post.grade, id), final: this.make(post.final, id) }); }
  /** True when the picture size really changed (and the kept last picture is gone). */
  size(w, h, samples) {
    if (this.w === w && this.h === h && this.scene.samples === samples) return false; this.w = w; this.h = h; if (this.scene.samples !== samples) { this.scene.dispose(); this.scene.samples = samples; }
    this.scene.setSize(w, h); this.flat.setSize(w, h); this.old.setSize(w, h); this.ao.setSize(w >> 1, h >> 1); this.mips.forEach((p, i) => p.forEach((t) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))))); return true;
  }
  pass(mat, to, tex) { this.quad.material = mat; if (tex) this.u.tMap.value = tex; this.r.setRenderTarget(to); this.r.render(this.quad, this.cam); }

  /** Draw a frame. With `to`, it goes into that target instead of the screen. */
  draw(scene, camera, s, { focus, time, wipe, to = null }) {
    const { u, r } = this, look = LOOK[s.look], p = look.post, own = this.look(look.id);
    r.setRenderTarget(this.scene); r.clear(); r.render(scene, camera);
    u.tDepth.value = this.scene.depthTexture; u.tInfo.value = this.scene.textures[1]; u.uProj.value.copy(camera.projectionMatrix); u.uProjInv.value.copy(camera.projectionMatrixInverse); u.uNear.value = camera.near; u.uFar.value = camera.far;
    u.uAO.value = p.ao * Math.min(1.1, s.strength); u.uBloom.value = p.bloom * s.glow; u.uBright.value = s.bright; u.uVivid.value = s.vivid; u.uFocus.value = focus; u.uBlur.value = Math.min(1, p.blur * s.blur * 0.5); u.uTime.value = time; u.uStrength.value = s.strength; u.uVignette.value = p.vignette; u.uWipe.value = wipe;
    if (p.ao) { u.uTexel.value.set(1 / this.w, 1 / this.h); this.pass(this.m.ao, this.ao); }
    if (u.uBloom.value > 0) {
      let from = this.scene; this.mips.forEach(([a], i) => { u.uFirst.value = i ? 0 : look.film ? 1.1 : 0.95; u.uTexel.value.set(0.5 / from.width, 0.5 / from.height); this.pass(this.m.down, a, from.texture); from = a; });
      for (let i = 3; i >= 0; i--) { u.tAdd.value = this.mips[i][0].texture; u.uTexel.value.set(1 / from.width, 1 / from.height); this.pass(this.m.up, this.mips[i][1], from.texture); from = this.mips[i][1]; }
      u.tBloom.value = from.texture;
    }
    u.tAO.value = this.ao.texture; u.uTexel.value.set(1 / this.w, 1 / this.h); this.pass(own.grade, this.flat, this.scene.texture);
    u.tOld.value = to === this.old ? null : this.old.texture; u.uSize.value.set(this.w, this.h); this.pass(own.final, to, this.flat.texture); r.setRenderTarget(null);
  }
}
