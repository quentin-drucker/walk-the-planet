// Every sound is made here, live. No recordings: noise, sine waves and a few springs and tubes worth of filters.
import { random } from './world.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// partials: [ratio, level, decay seconds]
const BANDS = {
  piano: { wave: 'sine', parts: [[1, 1, 2.6], [2, 0.34, 1.5], [3, 0.12, 0.8], [4.01, 0.05, 0.5]], attack: 0.012, cut: 1900, thump: 0.12, wet: 0.45, level: 0.3 },
  strings: { wave: 'sawtooth', parts: [[1, 0.42, 3], [1.004, 0.42, 3], [0.5, 0.2, 3]], attack: 0.32, cut: 1150, hold: 1, wet: 0.7, level: 0.24 },
  marimba: { wave: 'sine', parts: [[1, 1, 0.75], [3.93, 0.28, 0.16], [9.2, 0.08, 0.05]], attack: 0.003, cut: 6000, thump: 0.2, wet: 0.25, level: 0.36 },
  plucks: { wave: 'triangle', parts: [[1, 1, 0.9], [2, 0.42, 0.45], [3, 0.2, 0.25]], attack: 0.004, cut: 2300, thump: 0.25, wet: 0.3, level: 0.42 },
  musicbox: { wave: 'sine', parts: [[1, 0.8, 1.9], [2.76, 0.24, 0.7], [5.4, 0.1, 0.25]], attack: 0.002, cut: 9000, up: 12, wet: 0.55, level: 0.27 },
  chip: { wave: 'square', parts: [[1, 0.5, 0.5], [2, 0.14, 0.2]], attack: 0.002, cut: 5200, wet: 0.1, level: 0.16 },
  harpsichord: { wave: 'sawtooth', parts: [[1, 0.42, 1.1], [2, 0.34, 0.7], [4, 0.1, 0.3]], attack: 0.002, cut: 5200, low: 260, wet: 0.35, level: 0.24 },
};
// root, chord tones above it, and the melody notes that sit well on it
const DAY = [[50, [0, 7, 14, 16, 21]], [47, [0, 7, 10, 15, 19]], [43, [0, 7, 11, 16, 21]], [45, [0, 7, 14, 17, 21]], [50, [0, 7, 14, 16, 21]], [54, [0, 7, 10, 15, 19]], [43, [0, 7, 14, 16, 23]], [45, [0, 7, 12, 14, 16]]];
const NIGHT = [[47, [0, 7, 10, 14, 19]], [43, [0, 7, 11, 14, 19]], [40, [0, 7, 10, 14, 15]], [42, [0, 7, 10, 12, 15]], [47, [0, 7, 10, 14, 19]], [43, [0, 7, 11, 16, 18]], [50, [0, 7, 14, 16, 21]], [45, [0, 7, 14, 17, 21]]];
// how each villager sounds: pitch, how much it wanders, how long a syllable is, how bright
const VOICES = { hazel: [74, 4, 0.052, 1.15], moss: [55, 3, 0.07, 0.8], quill: [62, 2, 0.1, 0.9], otto: [52, 5, 0.068, 0.95], bo: [43, 3, 0.11, 0.7], marigold: [70, 6, 0.058, 1.1], luma: [82, 6, 0.05, 1.3], gus: [48, 2, 0.13, 0.75], fern: [67, 6, 0.056, 1.05] };
// two mouth shapes for each vowel, in hertz
const MOUTH = { a: [820, 1250], e: [520, 1900], i: [330, 2350], o: [480, 880], u: [350, 700] };
const SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86];

export class Sound {
  constructor() { this.on = false; this.levels = { master: 0.8, music: 0.6, ambience: 0.7, effects: 0.8, voices: 0.8 }; this.band = 'piano'; this.mood = { day: 1, pace: 0 }; this.beat = 0; this.rnd = random(12); }

  start() {
    if (this.ctx) { this.ctx.resume(); this.on = true; this.volumes(); return; }
    const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)()), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const limit = c.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 6; limit.attack.value = 0.004; limit.release.value = 0.22; limit.connect(c.destination);
    this.master = g(0, limit); this.music = g(0, this.master); this.ambience = g(0, this.master); this.effects = g(0, this.master); this.voices = g(0, this.master);
    const len = c.sampleRate * 2.6, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += (Math.random() * 2 - 1 - lp) * (0.7 - 0.55 * t); d[i] = lp * (1 - t) ** 3.2; } }
    const room = (to) => { const v = c.createConvolver(); v.buffer = ir; v.connect(g(0.8, to)); return v; }; this.hall = room(this.music); this.space = room(this.effects);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const nd = this.noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const bed = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), out = g(0, this.ambience); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(out); s.start(0, Math.random() * 2); return { gain: out.gain, f: b.frequency }; };
    this.beds = { wind: bed('bandpass', 420, 0.7), sea: bed('lowpass', 520, 0.3), wash: bed('bandpass', 1900, 0.5), rain: bed('highpass', 2600, 0.2), drip: bed('bandpass', 900, 0.5), fire: bed('lowpass', 260, 0.4), rush: bed('bandpass', 800, 0.9), beam: bed('bandpass', 90, 6) };
    this.on = true; this.volumes(); this.next = c.currentTime + 0.4; this.timer = setInterval(() => this.compose(), 70);
    document.addEventListener('visibilitychange', () => { if (document.hidden) c.suspend(); else if (this.on) { c.resume(); this.next = c.currentTime + 0.2; } });
  }
  mute(m) { this.on = !m; this.volumes(); }
  volumes(levels = this.levels) { this.levels = levels; if (!this.ctx) return; const t = this.ctx.currentTime, set = (n, v) => n.gain.setTargetAtTime(v, t, 0.06); set(this.master, this.on ? levels.master ** 1.5 * 1.3 : 0); set(this.music, levels.music ** 1.5 * 1.25); set(this.ambience, levels.ambience ** 1.5 * 2.4); set(this.effects, levels.effects ** 1.5 * 1.3); set(this.voices, levels.voices ** 1.5 * 1.3); }

  // ---------- instruments ----------
  voice(t, midi, vel = 1, dur = 0.5, band = this.band, to = this.music, hall = this.hall, pan = 0) {
    const c = this.ctx, b = BANDS[band], f = hz(midi + (b.up ?? 0)), out = c.createGain(), cut = c.createBiquadFilter(), side = c.createStereoPanner(); cut.type = 'lowpass'; cut.frequency.value = Math.min(12000, b.cut * (0.65 + vel * 0.6) + f * 0.7); side.pan.value = clamp(pan, -1, 1); out.gain.value = b.level * vel;
    let head = out; if (b.low) { const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = b.low; h.connect(out); head = h; } cut.connect(head); out.connect(side); side.connect(to); const wet = c.createGain(); wet.gain.value = b.wet; side.connect(wet).connect(hall);
    let last = 0; for (const [ratio, level, decay] of b.parts) { const o = c.createOscillator(), e = c.createGain(), hold = b.hold ? dur : 0; o.type = b.wave; o.frequency.value = f * ratio; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(level, t + b.attack); if (hold) e.gain.setValueAtTime(level, t + Math.max(b.attack, hold)); const fade = hold ? 0.35 : decay * clamp(1.35 - (midi - 50) / 60, 0.4, 1.3) * 0.36; e.gain.setTargetAtTime(0, t + Math.max(b.attack, hold), fade); const end = t + Math.max(b.attack, hold) + fade * 6; last = Math.max(last, end); o.connect(e).connect(cut); o.start(t); o.stop(end); }
    if (b.thump) this.hiss(t, { f: 700, q: 0.8, level: b.thump * vel * 0.22, decay: 0.018, to }); setTimeout(() => { side.disconnect(); wet.disconnect(); }, (last - c.currentTime + 0.3) * 1000);
  }
  pad(t, notes, dur, level) { const c = this.ctx; const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(380, t); f.frequency.linearRampToValueAtTime(760, t + dur * 0.5); f.frequency.linearRampToValueAtTime(380, t + dur * 1.3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + dur * 0.4); g.gain.setValueAtTime(level, t + dur * 0.8); g.gain.linearRampToValueAtTime(0, t + dur * 1.35); f.connect(g); g.connect(this.music); g.connect(this.hall); for (const n of notes) for (const d of [-5, 6]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(n); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur * 1.4); } setTimeout(() => g.disconnect(), (t - c.currentTime + dur * 1.5) * 1000); }
  hiss(t, { f = 1000, to2, q = 1, type = 'bandpass', level = 0.2, attack = 0.002, decay = 0.05, to = this.effects, pan = 0, wet = 0 }) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); if (to2) b.frequency.exponentialRampToValueAtTime(to2, t + attack + decay * 3); b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.setTargetAtTime(0, t + attack, decay); p.pan.value = clamp(pan, -1, 1); s.connect(b).connect(g).connect(p); p.connect(to); if (wet) { const w = c.createGain(); w.gain.value = wet; p.connect(w).connect(this.space); } s.start(t, Math.random() * 2.5); s.stop(t + attack + decay * 7); }
  tone(t, { f = 440, to2, glide = 0.1, type = 'sine', level = 0.2, attack = 0.003, decay = 0.1, pan = 0, wet = 0, to = this.effects }) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f, t); if (to2) o.frequency.exponentialRampToValueAtTime(to2, t + glide); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.setTargetAtTime(0, t + attack, decay); p.pan.value = clamp(pan, -1, 1); o.connect(g).connect(p); p.connect(to); if (wet) { const w = c.createGain(); w.gain.value = wet; p.connect(w).connect(this.space); } o.start(t); o.stop(t + attack + decay * 7); }

  // ---------- music that follows the walk ----------
  compose() {
    const c = this.ctx; if (!this.on || c.state !== 'running' || this.levels.music === 0) { this.next = c.currentTime + 0.15; return; } if (this.next < c.currentTime) this.next = c.currentTime + 0.1;
    while (this.next < c.currentTime + 0.25) {
      const night = this.mood.day < 0.4, step = 60 / (night ? 66 : 78) / 2, i = this.beat % 8, bar = Math.floor(this.beat / 8), [root, chord] = (night ? NIGHT : DAY)[bar % 8], t = this.next + this.rnd() * 0.012, r = this.rnd;
      if (i === 0) { this.pad(t, [root + 12, ...chord.slice(1, 4).map((n) => root + n)], step * 8, night ? 0.036 : 0.028); this.voice(t, root - 0, 0.5, step * 7); if (bar % 2 === 0) this.phrase = this.tune(chord, root, night); }
      const pattern = night ? [0, 0, 2, 0, 0, 3, 0, 0] : [0, 1, 2, 3, 4, 3, 2, 1]; if (pattern[i] && (night || r() > 0.14)) this.voice(t, root + 12 + chord[pattern[i]] - (chord[pattern[i]] > 16 ? 12 : 0), (night ? 0.24 : 0.27) + (i === 4 ? 0.07 : 0), step * 1.6, this.band, this.music, this.hall, -0.25 + 0.1 * pattern[i]);
      const m = this.phrase?.[(bar % 2) * 8 + i]; if (m) this.voice(t, m, night ? 0.36 : 0.52, step * 2, this.band, this.music, this.hall, 0.2);
      this.drive = (this.drive ?? 0) + (this.mood.pace - (this.drive ?? 0)) * 0.12; if (this.drive > 0.25 && !night) { this.hiss(t, { f: 6500, q: 0.7, level: 0.013 * this.drive * (i % 2 ? 1.5 : 0.8), decay: 0.022, to: this.music }); if (i % 4 === 0) this.tone(t, { f: hz(root - 12) * 1.6, to2: hz(root - 12), glide: 0.05, level: 0.13 * this.drive, decay: 0.09, to: this.music }); }
      this.beat++; this.next += step;
    }
  }
  tune(chord, root, night) { // two bars: a short idea, and room to breathe
    const r = this.rnd; if (r() < (night ? 0.45 : 0.26)) return null; const out = Array(16).fill(0); let at = 3 + Math.floor(r() * 4); const shape = r() < 0.5 ? this.shape ?? null : null, rhythm = shape?.rhythm ?? [0, 2, 3, 4, 6, 8, 10, 11, 12].filter(() => r() < (night ? 0.4 : 0.66)), moves = shape?.moves ?? rhythm.map(() => [-2, -1, -1, 1, 1, 2, 3][Math.floor(r() * 7)]); this.shape = { rhythm, moves };
    rhythm.forEach((k, i) => { at = clamp(at + moves[i], 0, SCALE.length - 1); let n = SCALE[at]; if (k % 4 === 0) { const good = chord.map((x) => (root + x) % 12); for (let d = 0; d < 4 && !good.includes(n % 12); d++) n = SCALE[(at = clamp(at + 1, 0, SCALE.length - 1))]; } out[k] = n; }); return out;
  }

  // ---------- the air around you ----------
  listen(dt, { shore = 0, height = 0, day = 1, wood = 0, fire = 0, rain = 0, snow = 0, speed = 0, glide = 0, wind = 1, far = 0, lamp = 0 }) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return; const t = this.ctx.currentTime, b = this.beds, set = (n, v) => n.gain.setTargetAtTime(v, t, 0.35); this.mood.day = day; this.clock = (this.clock ?? 0) + dt; const swell = 0.55 + 0.45 * Math.sin(this.clock * 0.75) * Math.sin(this.clock * 0.31 + 1), near = 1 - far * 0.8;
    set(b.wind, (0.07 + 0.09 * clamp(height / 3) + 0.05 * far) * wind * (0.7 + 0.3 * Math.sin(this.clock * 0.43)) + 0.015 * snow); b.wind.f.setTargetAtTime(330 + 240 * wind * (0.5 + 0.5 * Math.sin(this.clock * 0.27)) + height * 60, t, 0.8); set(b.sea, 0.27 * shore * swell * near); set(b.wash, 0.034 * shore * swell * swell * near); set(b.rain, 0.045 * rain * near); set(b.drip, 0.03 * rain * near); set(b.fire, 0.16 * fire * near); set(b.rush, glide * (0.03 + speed * 0.009)); b.rush.f.setTargetAtTime(500 + speed * 110, t, 0.2); set(b.beam, 0.5 * lamp * near);
    const chance = (rate) => Math.random() < rate * dt, to = this.ambience;
    if (chance(fire * 13)) this.hiss(t, { f: 1500 + Math.random() * 3800, q: 2.5, level: 0.05 + Math.random() * 0.13 * fire, decay: 0.006 + Math.random() * 0.012, to });
    if (chance(rain * 9)) this.tone(t, { f: 900 + Math.random() * 1500, to2: 500, glide: 0.03, level: 0.009, decay: 0.012, pan: Math.random() * 2 - 1, to });
    if (chance(day * (0.12 + wood * 0.42) * (1 - rain) * near * (1 - snow))) this.bird(t);
    if (chance((1 - day) * 1.5 * (1 - rain) * (1 - snow) * near)) { const f = 4100 + Math.floor(Math.random() * 3) * 260, p = Math.random() * 1.6 - 0.8; for (let i = 0; i < 4; i++) this.tone(t + i * 0.048, { f, level: 0.022, decay: 0.011, pan: p, to }); }
    if (chance((1 - day) * 0.05 * wood)) for (const [d, l] of [[0, 1], [0.42, 0.8], [0.6, 0.7]]) this.tone(t + d, { f: 392, to2: 360, glide: 0.2, level: 0.03 * l, attack: 0.05, decay: 0.08, pan: 0.5, wet: 0.6, to });
    if (chance(shore * day * 0.07)) for (let i = 0; i < 3; i++) this.tone(t + i * 0.24, { f: 1250, to2: 820, glide: 0.17, type: 'triangle', level: 0.018, attack: 0.03, decay: 0.05, pan: -0.5, wet: 0.5, to });
  }
  bird(t) { const p = Math.random() * 1.8 - 0.9, base = 2200 + Math.random() * 1900, n = 2 + Math.floor(Math.random() * 5), kind = Math.random(); for (let i = 0; i < n; i++) { const f = base * (kind < 0.4 ? 1 + 0.1 * i : kind < 0.7 ? (i % 2 ? 1.24 : 1) : 1 - 0.06 * i); this.tone(t + i * (0.09 + kind * 0.08), { f, to2: f * (kind < 0.5 ? 1.32 : 0.74), glide: 0.055, level: 0.045, attack: 0.008, decay: 0.022, pan: p, wet: 0.5, to: this.ambience }); } }

  // ---------- voices: every letter is a small sung syllable, on the look's own kind of wave ----------
  babble(ch, { who, pan = 0, loud = false, rise = false }) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running' || !this.levels.voices) return; const c = this.ctx, t = c.currentTime + 0.002, [pitch, wander, long, bright] = VOICES[who], code = ch.toLowerCase().charCodeAt(0) - 97, vowel = 'aeiou'[code % 5], [f1, f2] = MOUTH[MOUTH[ch.toLowerCase()] ? ch.toLowerCase() : vowel], wave = BANDS[this.band].wave === 'sine' ? 'triangle' : BANDS[this.band].wave;
    const f = hz(pitch + ((code * 7) % 5 - 2) * wander * 0.35 + (rise ? 4 : 0) + (loud ? 3 : 0) + Math.random() * 0.6), o = c.createOscillator(), out = c.createGain(), p = c.createStereoPanner(), level = (loud ? 0.42 : 0.3) * { triangle: 0.8, square: 0.55, sawtooth: 0.88 }[wave] * (pitch < 56 ? 1.35 : pitch > 78 ? 1.6 : 1) * (long > 0.09 ? 0.8 : 1); o.type = wave; o.frequency.setValueAtTime(f * 0.94, t); o.frequency.linearRampToValueAtTime(f * (rise ? 1.12 : 1.02), t + long * 0.6);
    for (const [freq, q, g] of [[f1 * bright, 3.2, 1], [f2 * bright, 5, 0.55]]) { const b = c.createBiquadFilter(), a = c.createGain(); b.type = 'bandpass'; b.frequency.value = freq; b.Q.value = q; a.gain.value = g; o.connect(b).connect(a).connect(out); } const body = c.createGain(); body.gain.value = 0.22; o.connect(body).connect(out);
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(level, t + 0.009); out.gain.setTargetAtTime(0, t + long * 0.7, long * 0.28); p.pan.value = clamp(pan * 0.6, -1, 1); out.connect(p).connect(this.voices); const wet = c.createGain(); wet.gain.value = 0.12; p.connect(wet).connect(this.space); if ('sktpfch'.includes(ch.toLowerCase())) this.hiss(t, { f: 3800 * bright, q: 0.8, level: 0.025, decay: 0.008, pan: pan * 0.6, to: this.voices }); o.start(t); o.stop(t + long * 2.6); o.onended = () => { p.disconnect(); wet.disconnect(); };
  }

  // ---------- things you do ----------
  play(name, o = {}) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return; const t = this.ctx.currentTime + 0.002, r = 0.88 + Math.random() * 0.24, v = o.level ?? 1, pan = o.pan ?? 0, H = (f, level, decay, x) => this.hiss(t, { f: f * r, level: level * v, decay, pan, ...x }), T = (f, level, decay, x) => this.tone(t, { f: f * r, level: level * v, decay, pan, ...x });
    switch (name) {
      case 'step': { const s = o.on; if (s === 'grass') { H(1500, 0.085, 0.024, { q: 0.6 }); H(4200, 0.028, 0.03, { q: 0.5 }); } else if (s === 'sand') H(850, 0.13, 0.04, { q: 0.5, attack: 0.012 }); else if (s === 'snow') { H(620, 0.15, 0.03, { q: 1.4, attack: 0.01 }); H(2700, 0.05, 0.03, { attack: 0.02 }); } else if (s === 'rock') { H(2300, 0.1, 0.008, { q: 1.6 }); T(330, 0.04, 0.012); } else if (s === 'water') { H(900, 0.13, 0.045, { q: 0.8, to2: 420 }); } else { H(700, 0.12, 0.018, { q: 0.8 }); H(3100, 0.03, 0.014); } T(95, 0.085, 0.02, { to2: 60 }); break; }
      case 'jump': { const k = [1, 1, 1.19, 1.5][o.chain ?? 0]; T(250 * k, 0.085, 0.045 * k, { to2: 520 * k, glide: 0.11 * k, type: 'triangle' }); H(900, 0.04, 0.04, { to2: 2200 }); if (['flip', 'back', 'leap'].includes(o.trick)) { H(600, 0.11, 0.16, { to2: 2600, q: 0.9, attack: 0.08 }); [74, 78, 81].forEach((n, i) => this.voice(t + 0.05 + i * 0.06, n - (BANDS[this.band].up ?? 0) / 2, 0.24, 0.22, this.band, this.effects, this.space)); } break; }
      case 'roll': H(380, 0.34, 0.12, { to2: 900, q: 0.7, attack: 0.03 }); for (let i = 0; i < 3; i++) this.tone(t + 0.03 + i * 0.09, { f: 130 - i * 12, to2: 80, glide: 0.04, level: 0.15 * v, decay: 0.025, pan }); break;
      case 'dash': H(700, 0.42, 0.11, { to2: 3200, q: 0.8, attack: 0.02 }); T(330, 0.09, 0.07, { to2: 760, glide: 0.12, type: 'triangle' }); break;
      case 'land': T(120, 0.12 + 0.03 * Math.min(6, o.hit), 0.05, { to2: 48, glide: 0.09 }); H(650, 0.05 + 0.02 * Math.min(6, o.hit), 0.04, { q: 0.6 }); break;
      case 'open': H(700, 0.18, 0.045, { to2: 2300, q: 0.8 }); T(180, 0.09, 0.03, { to2: 300 }); break;
      case 'close': H(1700, 0.07, 0.03, { to2: 600 }); break;
      case 'boing': T(150, 0.27, 0.16, { to2: 480, glide: 0.22 }); T(300, 0.07, 0.12, { to2: 980, glide: 0.24, type: 'triangle' }); for (let i = 0; i < 4; i++) this.tone(t + 0.1 + i * 0.07, { f: 420 - i * 45, to2: 470 - i * 45, glide: 0.04, level: 0.04 / (i + 1), decay: 0.03, pan }); break;
      case 'splash': H(650, 0.12 + 0.045 * Math.min(6, o.hit), 0.13, { to2: 240, q: 0.5, wet: 0.2 }); H(3200, 0.07, 0.17, { attack: 0.03, q: 0.4 }); for (let i = 0; i < 5; i++) this.tone(t + 0.06 + Math.random() * 0.3, { f: 380 + Math.random() * 700, to2: 1200, glide: 0.06, level: 0.03 * v, decay: 0.022, pan }); break;
      case 'stroke': H(480, 0.07, 0.1, { to2: 900, q: 0.7, attack: 0.05 }); break;
      case 'leaves': for (let i = 0; i < 7; i++) this.hiss(t + i * 0.045 * r, { f: 2600 + Math.random() * 3000, q: 0.7, level: 0.05 * v / (1 + i * 0.25), decay: 0.026, pan }); T(140, 0.1, 0.03, { to2: 85 }); break;
      case 'knock': T(210, 0.13, 0.022, { to2: 150 }); H(900, 0.07, 0.012); break;
      case 'chime': { const f = hz(62 + [0, 2, 4, 7, 9, 12, 14][o.note]); for (const [k, l, d] of [[1, 0.2, 0.85], [2.01, 0.07, 0.5], [2.98, 0.05, 0.3], [5.43, 0.02, 0.12]]) this.tone(t, { f: f * k, level: l * v, decay: d, pan, wet: 0.8 }); break; }
      case 'star': { const n = [62, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88, 90][o.count - 1] ?? 90; [0, 4, 7, 12].forEach((k, i) => this.tone(t + i * 0.065, { f: hz(n + (k === 4 && [1, 3, 6].includes(o.count) ? 3 : k)), level: 0.1, decay: 0.34, wet: 0.9, pan: -0.3 + i * 0.2 })); this.hiss(t, { f: 7000, q: 0.6, level: 0.025, attack: 0.04, decay: 0.16, wet: 0.5 }); break; }
      case 'finale': [62, 66, 69, 74, 78, 81, 86, 90].forEach((n, i) => this.voice(t + i * 0.11, n, 0.7, 1.4, this.band, this.effects, this.space, i / 4 - 1)); [50, 57, 62, 66, 69].forEach((n) => this.voice(t + 1, n, 0.55, 2.5, this.band, this.effects, this.space)); break;
      case 'fire': H(500, 0.22, 0.14, { to2: 1600, q: 0.5, attack: 0.05 }); break; case 'douse': H(3600, 0.12, 0.25, { to2: 1100, q: 0.5 }); break;
      case 'switch': T(120, 0.17, 0.03, { to2: 70 }); H(2100, 0.1, 0.007, { q: 2 }); if (o.up) T(110, 0.07, 0.4, { to2: 220, glide: 0.6, type: 'triangle', wet: 0.4 }); break;
      case 'push': H(320, 0.2, 0.2, { to2: 720, attack: 0.09 }); T(170, 0.05, 0.07, { type: 'triangle', to2: 145 }); break;
      case 'look': H(500, 0.1, 0.16, { to2: 4200, q: 0.7, attack: 0.1, wet: 0.4 }); [0, 7, 12].forEach((k, i) => this.voice(t + 0.12 + i * 0.09, 74 + k - (BANDS[this.band].up ?? 0) / 2, 0.55, 0.4, this.band, this.effects, this.space)); break;
      case 'hello': { const k = VOICES[o.who]; 'aio'.split('').slice(0, o.who === 'gus' || o.who === 'bo' ? 1 : 2).forEach((ch, i) => setTimeout(() => this.babble(ch, { who: o.who, pan, loud: true }), i * k[2] * 1300)); break; }
      case 'giggle': for (let i = 0; i < 5; i++) this.tone(t + i * 0.085, { f: hz(88 - i * 1.6 + (i % 2) * 3) * r, to2: hz(91 - i * 1.6) * r, glide: 0.05, type: 'triangle', level: 0.2 * v, attack: 0.006, decay: 0.026, pan, wet: 0.5, to: this.voices }); break;
      case 'peep': for (let i = 0; i < (o.n ?? 1); i++) this.tone(t + i * 0.13, { f: 2500 * r, to2: 3300 * r, glide: 0.045, level: 0.13 * v, attack: 0.006, decay: 0.022, pan, wet: 0.2, to: this.voices }); break;
      case 'got': { const n = 74 + [0, 2, 4, 7, 9][Math.min(4, o.n - 1)]; [0, 7].forEach((k, i) => this.voice(t + i * 0.07, n + k - (BANDS[this.band].up ?? 0) / 2, 0.36, 0.25, this.band, this.effects, this.space)); if (o.n >= o.of) [0, 4, 7, 12].forEach((k, i) => this.voice(t + 0.22 + i * 0.08, 74 + k - (BANDS[this.band].up ?? 0) / 2, 0.3, 0.3, this.band, this.effects, this.space)); break; }
      case 'quest': [69, 74, 78].forEach((n, i) => this.voice(t + i * 0.12, n, 0.34, 0.4, this.band, this.effects, this.space)); break;
      case 'done': [62, 66, 69, 74, 73, 74, 78, 81].forEach((n, i) => this.voice(t + [0, 0.1, 0.2, 0.3, 0.48, 0.58, 0.68, 0.84][i], n, 0.42, i > 6 ? 1.2 : 0.3, this.band, this.effects, this.space, i / 8 - 0.4)); [50, 57, 66].forEach((n) => this.voice(t + 0.84, n, 0.28, 1.6, this.band, this.effects, this.space)); break;
      case 'wrong': [62, 61].forEach((n, i) => this.voice(t + 0.35 + i * 0.16, n, 0.4, 0.25, this.band, this.effects, this.space)); break;
      case 'kick': T(170, 0.16, 0.035, { to2: 75, glide: 0.06 }); H(1100, 0.09, 0.012, { q: 0.8 }); break; case 'bounce': T(190, 0.13, 0.03, { to2: 105, glide: 0.05 }); H(700, 0.05, 0.012); break;
      case 'puff': H(2600, 0.15, 0.12, { attack: 0.05, q: 0.5, to2: 5200 }); [0, 4, 7, 11].forEach((k, i) => this.tone(t + 0.05 + i * 0.06, { f: hz(86 + k), level: 0.05, decay: 0.09, pan, wet: 0.8 })); break;
      case 'lift': H(420, 0.17, 0.35, { attack: 0.2, q: 0.6, to2: 1500 }); [62, 69, 74, 81].forEach((n, i) => this.voice(t + i * 0.13, n, 0.32, 0.5, this.band, this.effects, this.space)); break;
      case 'burrow': for (let i = 0; i < 6; i++) this.hiss(t + i * 0.055, { f: 500 + Math.random() * 500, q: 1, level: 0.12, decay: 0.022 }); T(320, 0.12, 0.09, { to2: 90, glide: 0.25 }); this.tone(t + 0.36, { f: 110, to2: 420, glide: 0.16, level: 0.13, decay: 0.05 }); break;
      case 'flap': for (let i = 0; i < 9; i++) this.hiss(t + i * 0.06 * r, { f: 1100 + Math.random() * 700, q: 0.8, level: 0.34 / (1 + i * 0.22), decay: 0.016, pan }); break;
      case 'whale': [[196, 294, 1.5, 0], [247, 165, 1.9, 1.3]].forEach(([a, b, d, w]) => { for (const [k, l] of [[1, 0.075], [2.01, 0.018], [3.02, 0.006]]) this.tone(t + w, { f: a * k * r, to2: b * k * r, glide: d, level: l * v, attack: 0.45, decay: 0.5, pan, wet: 1.6, to: this.ambience }); }); break;
      case 'meteor': this.hiss(t, { f: 6500, to2: 1500, q: 0.8, level: o.big ? 0.035 : 0.016, attack: 0.05, decay: o.big ? 0.3 : 0.16, wet: 0.7, to: this.ambience }); [93, 90, 86, 81].slice(0, o.big ? 4 : 2).forEach((n, i) => this.tone(t + i * 0.07, { f: hz(n), level: 0.02, decay: 0.16, wet: 1.2, to: this.ambience })); break;
      case 'rogue': this.hiss(t, { f: 90, to2: 210, q: 0.9, level: 0.55, attack: 4, decay: 1.4, to: this.ambience, wet: 0.5 }); break;
      case 'wish': [74, 78, 81, 86, 90, 93].forEach((n, i) => this.tone(t + i * 0.055, { f: hz(n), level: 0.055, decay: 0.3, wet: 1.2, pan: i / 5 - 0.5 })); break;
      case 'firework': T(110, 0.16, 0.09, { to2: 45, glide: 0.12, wet: 0.4 }); H(900, 0.1, 0.07, { q: 0.4, wet: 0.5 }); for (let i = 0; i < 12; i++) this.hiss(t + 0.14 + Math.random() * 0.75, { f: 3500 + Math.random() * 4000, q: 2, level: 0.022, decay: 0.008, pan: pan + Math.random() * 0.6 - 0.3 }); break;
      case 'tick': this.tone(t, { f: 1500 + (o.at ?? 0.5) * 900, level: 0.022, decay: 0.009 }); break; case 'tap': this.tone(t, { f: 620, to2: 880, glide: 0.04, level: 0.055, decay: 0.028 }); break;
      case 'reset': [81, 76, 74, 69].forEach((n, i) => this.voice(t + i * 0.07, n - (BANDS[this.band].up ?? 0) / 2, 0.45, 0.3, this.band, this.effects, this.space)); break;
    }
  }
}
export { BANDS };
