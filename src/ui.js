// The interface: seven little planets to choose a look, one settings panel, and hints that leave once they are learned.
import '@fontsource/averia-serif-libre/400.css'; import '@fontsource/averia-serif-libre/700.css'; import '@fontsource-variable/hanken-grotesk'; import '@fontsource-variable/baloo-2'; import '@fontsource-variable/fredoka'; import '@fontsource/londrina-solid/400.css'; import '@fontsource/overlock/400.css'; import '@fontsource/overlock/700.css'; import '@fontsource-variable/pixelify-sans'; import '@fontsource/im-fell-english/400.css';
import { SECTIONS, ITEMS, LOOKS } from './settings.js';
import { touchJump } from './main.js';
import { FAVORS, LANTERN } from './journey.js';

const el = (tag, props = {}, ...kids) => { const [t, ...c] = tag.split('.'), e = document.createElement(t); if (c.length) e.className = c.join(' '); for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); e.append(...kids.flat().filter((k) => k != null)); return e; };
const svg = (d) => { const s = el('span.icon', { 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`; return s; };
const ICON = { settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>', on: '<path d="M4 9.500v5h3.200L12 18.500v-13L7.200 9.500z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>', off: '<path d="M4 9.500v5h3.200L12 18.500v-13L7.200 9.500zM16 9.500l5 5M21 9.500l-5 5"/>', hide: '<path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.600"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', reset: '<path d="M4 5v5h5"/><path d="M4.600 10A8 8 0 1 1 4 13.500"/>', jump: '<path d="M6 13l6-7 6 7M12 6.500V19"/>', book: '<path d="M12 6.500C10 4.800 7 4.500 4 5v13.500c3-.5 6-.2 8 1.500 2-1.700 5-2 8-1.500V5c-3-.5-6-.2-8 1.500zM12 6.500V20"/>', star: '<path d="M12 3.500l2.600 5.500 6 .8-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6L3.400 9.800l6-.8z" fill="currentColor"/>' };
const base = import.meta.env.BASE_URL, name = (k) => ITEMS.look.options[k];

export class UI {
  constructor(app) {
    this.app = app; const { s } = app, root = (this.root = document.getElementById('ui')); document.body.dataset.look = s.look; this.fields = {}; this.learned = new Set();
    this.picker = this.makePicker(); this.count = el('button.stars', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'journal', title: 'Journal (J)', onclick: () => this.journal() }); this.doing = el('p.doing', { role: 'status', hidden: true }); this.book = this.makeJournal();
    this.talk = el('button.talk', { type: 'button', hidden: true, onclick: () => app.act() }); this.heard = el('div.heard', { 'aria-live': 'polite' }); this.sign = el('p.caption', { role: 'status', hidden: true });
    this.soundBtn = el('button.tool', { type: 'button', onclick: () => this.sound(), title: 'Sound (M)' }); this.gear = el('button.tool.gear', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'panel', onclick: () => this.toggle(), title: 'Settings (Esc)' }, svg(ICON.settings), el('span', {}, 'Settings'));
    this.tools = el('div.tools', {}, el('button.tool', { type: 'button', 'aria-label': 'Hide the controls', title: 'Hide the controls (H)', onclick: () => this.hide() }, svg(ICON.hide)), this.soundBtn, this.gear);
    this.ask = el('button.ask', { type: 'button', hidden: true, onclick: () => app.act() }); this.note = el('div.note', { role: 'status' }); this.hints = el('ul.hints'); this.jump = el('button.jump', { type: 'button', 'aria-label': 'Jump. Hold to float.' }, svg(ICON.jump));
    this.jump.addEventListener('pointerdown', (e) => { e.preventDefault(); this.jump.setPointerCapture(e.pointerId); touchJump(true); }); for (const k of ['pointerup', 'pointercancel']) this.jump.addEventListener(k, () => touchJump(false));
    this.knob = el('div.stick', { hidden: true, 'aria-hidden': 'true' }, el('i')); this.panel = this.makePanel();
    this.wait = el('p.wait', { role: 'status' }, 'Shaping the planet'); this.gate = el('div.gate', {}, el('h1', {}, 'Walk the Planet'), this.wait);
    this.bar = el('div.bar', {}, this.picker); root.append(this.count, this.doing, this.tools, this.book, this.talk, this.heard, this.sign, this.panel, this.bar, this.ask, this.hints, this.note, this.jump, this.knob, this.gate); this.icon(); this.refresh();
    root.addEventListener('click', (e) => { if (e.detail && e.target.closest('button') && !e.target.closest('.panel, .gate, .journal, .stars')) document.getElementById('view').focus({ preventScroll: true }); });
    addEventListener('pointermove', () => this.wake(), { passive: true }); addEventListener('keydown', () => this.hidden && this.hide(false));
  }

  makePicker(big) { return el('div.picker', { role: 'radiogroup', 'aria-label': 'Art style' }, LOOKS.map((k, i) => el('button.look', { type: 'button', role: 'radio', 'data-k': k, 'aria-checked': 'false', title: big ? null : `${name(k)} (${i + 1})`, onclick: () => this.app.set('look', k), onkeydown: (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const n = LOOKS[(i + d + LOOKS.length) % LOOKS.length]; this.app.set('look', n); e.currentTarget.parentNode.querySelector(`[data-k=${n}]`).focus(); } }, el('img', { src: `${base}looks/${k}.webp`, alt: '', width: 96, height: 96, draggable: 'false' }), el('span', {}, name(k))))); }

  makePanel() {
    const tabs = el('div.tabs', { role: 'tablist', 'aria-label': 'Settings sections' }), body = el('div.body'); this.tabs = {}; this.pages = {};
    SECTIONS.forEach((sec, i) => {
      const step = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const n = SECTIONS[(i + d + SECTIONS.length) % SECTIONS.length].id; this.show(n); this.tabs[n].focus(); } };
      tabs.append((this.tabs[sec.id] = el('button', { type: 'button', role: 'tab', id: `tab-${sec.id}`, 'aria-controls': `page-${sec.id}`, onclick: () => this.show(sec.id), onkeydown: step }, sec.name)));
      body.append((this.pages[sec.id] = el('section', { role: 'tabpanel', id: `page-${sec.id}`, 'aria-labelledby': `tab-${sec.id}` }, sec.items.map((i) => this.field(i)))));
    });
    this.resetBtn = el('button.reset', { type: 'button', onclick: () => this.reset() }, svg(ICON.reset), 'Reset everything to default');
    const p = el('aside.panel', { id: 'panel', 'aria-label': 'Settings', inert: true }, el('header', {}, el('h2', {}, 'Settings'), el('button.x', { type: 'button', 'aria-label': 'Close settings', onclick: () => this.toggle(false) }, svg(ICON.close))), tabs, body, el('footer', {}, this.resetBtn)); this.body = body; queueMicrotask(() => this.show('look')); return p;
  }

  field(i) {
    const { app } = this, id = `f-${i.key}`; let input, out;
    if (i.key === 'look') { const p = this.makePicker(true); this.fields.look = { sync: () => {} }; return el('div.field.looks', {}, p); }
    if (i.type === 'range') {
      input = el('input', { type: 'range', id, min: i.min, max: i.max, step: i.step }); out = el('output', { for: id }); const heavy = ['size', 'sea', 'trees', 'grass', 'flowers'].includes(i.key);
      const paint = (v) => { out.textContent = i.show(v); input.setAttribute('aria-valuetext', i.show(v)); input.style.setProperty('--p', (v - i.min) / (i.max - i.min)); };
      input.addEventListener('input', () => { const v = +input.value; paint(v); if (!heavy) app.set(i.key, v, false); app.sound.play('tick', { at: (v - i.min) / (i.max - i.min) }); }); input.addEventListener('change', () => { if (heavy && +input.value !== app.s[i.key]) app.set(i.key, +input.value); });
      this.fields[i.key] = { sync: (v) => { if (document.activeElement === input && input.matches(':active')) return; input.value = v; paint(v); } }; return el('div.field.range', {}, el('label', { for: id }, i.name), out, input);
    }
    if (i.type === 'pick') { input = el('select', { id, onchange: () => { app.set(i.key, input.value); app.sound.play('tap'); } }, Object.entries(i.options).map(([v, n]) => el('option', { value: v }, n))); this.fields[i.key] = { sync: (v) => { input.value = v; } }; return el('div.field.pick', {}, el('label', { for: id }, i.name), input); }
    if (i.type === 'toggle') { input = el('input', { type: 'checkbox', role: 'switch', id, onchange: () => { app.set(i.key, input.checked); app.sound.play('tap'); } }); this.fields[i.key] = { sync: (v) => { input.checked = v; } }; return el('div.field.toggle', {}, el('label', { for: id }, i.name), input); }
    if (i.type === 'color') { input = el('input', { type: 'color', id, oninput: () => app.set(i.key, input.value, false) }); const row = el('div.swatches', { role: 'group', 'aria-label': `${i.name} colors` }, { coat: ['#e8b23a', '#3f8f86', '#7a5fa8', '#e07a8b', '#f2ede2'], scarf: ['#d1493f', '#2f6fae', '#f0c23f', '#3f9a5f', '#33303f'] }[i.key].map((c) => el('button', { type: 'button', 'aria-label': `${i.name} ${c}`, style: `--c:${c}`, 'data-c': c, onclick: () => { app.set(i.key, c); app.sound.play('tap'); } }))); this.fields[i.key] = { sync: (v) => { input.value = v; for (const b of row.children) b.setAttribute('aria-pressed', b.dataset.c === v); } }; return el('div.field.color', {}, el('label', { for: id }, i.name), row, input); }
    out = el('output'); this.fields.seed = { sync: (v) => { out.textContent = `No. ${v}`; } }; return el('div.field.seed', {}, el('span', {}, i.name), out, el('button.plain', { type: 'button', onclick: () => app.set('seed', 1 + Math.floor(Math.random() * 9998)) }, 'Make a new planet'));
  }

  show(id) { for (const k in this.pages) { const on = k === id; this.pages[k].hidden = !on; this.tabs[k].setAttribute('aria-selected', on); this.tabs[k].tabIndex = on ? 0 : -1; } this.body.scrollTop = 0; this.tabs[id].scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
  toggle(open = !this.open) { if (!this.alive || open === this.open) return; if (open) this.journal(false); this.open = open; this.panel.inert = !open; document.body.classList.toggle('open', open); this.gear.setAttribute('aria-expanded', open); this.app.sound.play('tap'); if (open) this.panel.querySelector('[role=tab][aria-selected=true]').focus({ preventScroll: true }); else document.getElementById('view').focus({ preventScroll: true }); }
  reset() { const old = this.app.reset(); this.app.sound.play('reset'); this.say('Everything is back to default.', 8000, ['Undo', () => { this.app.reset(old); this.say('Your settings are back.'); }]); }

  refresh() {
    const { s } = this.app; document.body.dataset.look = s.look; for (const k in this.fields) this.fields[k].sync(s[k]);
    for (const b of this.root.querySelectorAll('.look')) { const on = b.dataset.k === s.look; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; } this.hints.hidden = !s.hints;
  }
  clock(h) { if (this.open && this.tabs.planet.getAttribute('aria-selected') === 'true') this.fields.hour.sync(Math.min(24, Math.round(h * 4) / 4)); }

  ready() {
    this.wait.remove(); const go = (label, on, c) => el('button' + c, { type: 'button', onclick: () => this.app.start(on) }, label), b = go('Start walking', true, '.go');
    this.gate.append(el('p', {}, 'It takes about a minute to walk all the way around. Twelve fallen stars are hidden along the way, and somebody lives behind nearly every hill.'), el('div.ways', {}, b, go('Start without sound', false, '.quiet'))); document.body.classList.add('ready'); b.focus({ preventScroll: true, focusVisible: false });
  }
  live(on) {
    this.alive = true; document.body.classList.add('live'); this.gate.inert = true; setTimeout(() => this.gate.remove(), 1200); this.icon(); const touch = matchMedia('(pointer: coarse)').matches;
    const list = touch ? [['walk', 'Drag on the left', 'to walk, or tap a spot'], ['look', 'Drag on the right', 'to look, pinch to zoom'], ['jump', 'Arrow button', 'jumps. Hold it to float']] : [['walk', 'W A S D', 'to walk, or click where to go. Shift or a double-click runs'], ['look', 'Drag', 'to look around, scroll to zoom'], ['jump', 'Space', 'jumps. Hold it to float']];
    setTimeout(() => { this.hints.append(...list.filter(([k]) => !this.learned.has(k)).map(([k, a, b]) => el('li', { 'data-k': k }, el('b', {}, a), ' ' + b))); }, 2000); this.wake();
  }
  used(k) { if (this.learned.has(k)) return; this.learned.add(k); const li = this.hints.querySelector(`[data-k=${k}]`); if (li) { li.classList.add('done'); setTimeout(() => li.remove(), 900); } }
  stars(list, just) { const n = list.filter((s) => s.found).length; this.count.replaceChildren(svg(ICON.star), el('b', {}, String(n)), ` of ${list.length} stars`, svg(ICON.book)); this.count.setAttribute('aria-label', `${n} of ${list.length} stars found. Open the journal`); if (just !== undefined) { this.count.classList.remove('pop'); void this.count.offsetWidth; this.count.classList.add('pop'); } }
  // ---------- friends ----------
  makeJournal() { this.pages2 = el('div.body'); return el('aside.journal', { id: 'journal', 'aria-label': 'Journal', inert: true }, el('header', {}, el('h2', {}, 'Journal'), el('button.x', { type: 'button', 'aria-label': 'Close the journal', onclick: () => this.journal(false) }, svg(ICON.close))), this.pages2, el('footer', {}, el('button.plain', { type: 'button', onclick: () => { const undo = this.app.restart(); this.journal(false); this.say('This planet is new to you again.', 8000, ['Undo', () => { undo(); this.say('Your story is back.'); }]); } }, 'Start this planet over'))); }
  journal(open = !this.reading) { if (!this.alive || open === !!this.reading) return; if (open) this.toggle(false); this.reading = open; this.book.inert = !open; document.body.classList.toggle('reading', open); this.count.setAttribute('aria-expanded', open); this.app.sound.play('tap'); if (open) { this.fill(); this.book.querySelector('.x').focus({ preventScroll: true }); } else document.getElementById('view').focus({ preventScroll: true }); }
  /** A constellation as a small drawing: dots until it is earned, then joined up. */
  figure(c, lit) { const s = el('span.figure' + (lit ? '.lit' : ''), { 'aria-hidden': 'true' }), at = ([x, y]) => [(32 + x * 25).toFixed(1), (32 - y * 25).toFixed(1)]; s.innerHTML = `<svg viewBox="0 0 64 64">${lit === true ? c.lines.map(([a, b]) => { const [p, q] = [at(c.stars[a]), at(c.stars[b])]; return `<path d="M${p}L${q}"/>`; }).join('') : ''}${c.stars.map((p, i) => { const [x, y] = at(p); return `<circle cx="${x}" cy="${y}" r="${lit === true || lit?.has?.(i) ? 2.6 : 1.5}"/>`; }).join('')}</svg>`; return s; }
  fill() {
    const j = this.story; if (!j) return; const row = (fig, title, text) => el('li', {}, fig, el('div', {}, el('b', {}, title), el('p', {}, text))), n = j.stars.size;
    this.pages2.replaceChildren(el('ul', {}, row(this.figure(LANTERN, n === 12 ? true : j.stars), `${n} of 12 fallen stars`, n === 12 ? `${LANTERN.sky} is shining again.` : 'There is one at every landmark. Others float high above the mushrooms.'),
      Object.entries(FAVORS).map(([k, F]) => row(this.figure(F, j.done(k)), j.met.has(k) ? `${F.name}, ${F.job}` : 'Somebody you have not met', j.done(k) ? `Helped. ${F.sky} is in the sky.` : j.ready(k) ? `Go back to ${F.name}, ${F.where}.` : j.active(k) ? (F.need > 1 ? `${j.count(k)} of ${F.need} ${F.goal}.` : `Find ${F.goal}.`) : `Look ${F.where}.`))));
  }
  quest(text, journey) { this.story = journey; if (this.doing.textContent !== (text ?? '')) { this.doing.textContent = text ?? ''; this.doing.classList.remove('pop'); void this.doing.offsetWidth; this.doing.classList.add('pop'); } this.doing.hidden = !text; if (this.reading) this.fill(); }
  /** One line of a conversation. The whole line takes its space at once, so the card does not grow while it is spoken. */
  speech(l) { document.body.classList.toggle('talking', !!l); this.talk.hidden = !l; if (!l) { this.heard.textContent = ''; return; } this.said = l.text; this.now = el('span'); this.later = el('span.later', {}, l.text); this.talk.setAttribute('aria-label', `${l.name}: ${l.text} ${l.more ? 'Next' : 'Goodbye'}`); this.talk.replaceChildren(el('span.who', {}, el('b', {}, l.name), ` ${l.job}`), el('span.line', {}, this.now, this.later), el('span.go-on', {}, el('kbd', {}, 'E'), l.more ? 'Next' : 'Goodbye')); this.heard.textContent = `${l.name}: ${l.text}`; }
  typed(n) { this.now.textContent = this.said.slice(0, n); this.later.textContent = this.said.slice(n); }
  caption(c) { this.sign.hidden = !c; if (c) this.sign.textContent = c; }

  prompt(text) { this.ask.hidden = !text; if (text) this.ask.replaceChildren(el('kbd', {}, 'E'), text); }
  say(text, ms = 4000, action) { clearTimeout(this.sayT); this.note.replaceChildren(el('span', {}, text), ...(action ? [el('button', { type: 'button', onclick: () => { this.note.classList.remove('on'); action[1](); } }, action[0])] : [])); this.note.classList.add('on'); this.note.inert = false; this.sayT = setTimeout(() => { this.note.classList.remove('on'); this.note.inert = true; }, ms); }
  icon() { const on = this.app.sound.on; this.soundBtn.replaceChildren(svg(on ? ICON.on : ICON.off)); this.soundBtn.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on'); }
  sound() { const { sound } = this.app; if (sound.on) sound.mute(true); else sound.start(); this.icon(); sound.play('tap'); }
  hide(to = !this.hidden) { if (!this.alive) return; if (to) { this.toggle(false); this.say('Press any key or tap to bring the controls back.', 2500); } setTimeout(() => { this.hidden = to; }, 60); if (to) this.journal(false); document.body.classList.toggle('hidden', to); this.hiddenAt = performance.now(); }
  wake() { clearTimeout(this.idle); document.body.classList.remove('idle'); if (this.hidden && matchMedia('(pointer: coarse)').matches && performance.now() - this.hiddenAt > 500) this.hide(false); this.idle = setTimeout(() => this.alive && !this.open && !this.reading && document.body.classList.add('idle'), 3500); }
  stick(x, y, dx, dy) { this.knob.hidden = x == null; if (x != null) { this.knob.style.translate = `${x}px ${y}px`; this.knob.firstChild.style.translate = `${dx * 44}px ${dy * 44}px`; } }
  fail(text) { if (!this.gate.isConnected) return this.say(text, 1e6); this.wait.remove(); this.gate.querySelector('.ways')?.remove(); this.gate.append(el('p', { role: 'alert' }, text)); document.body.classList.add('ready'); }
}
