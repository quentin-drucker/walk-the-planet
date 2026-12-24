// The story so far: who you have met, what they asked for and what they say. Plain data and rules, no rendering here.
import { FERN } from './guide.js';

/** One favor per friend. `stars` and `lines` draw the constellation you get for it, in -1..1. */
export const FAVORS = {
  hazel: {
    name: 'Hazel', job: 'baker', where: 'at the house with the red roof', need: 5, goal: 'glowberries for Hazel', sky: 'The Pie',
    ask: ['Oh! Feet! I heard feet! Hello, feet.', 'I am baking a pie, and it has a crust, and it has a hole where the berries go.', 'Glowberries grow around here. Could you find me five? They hum a little when you get close.'],
    wait: ['The oven is warm. The crust is patient. I am not.', 'Glowberries like the grass around my house. Listen for the hum.'],
    thanks: ['Five! You counted! Nobody ever counts.', 'In they go... there. That is a pie with a light on inside.', 'I put it in the sky for you. And this slice is for Bo, up on the mountain. He is always cold.'],
    after: ['I am inventing a soup made of fog. It keeps leaving.', 'If you hold a warm pie to your ear, you can hear summer.'],
    stars: [[-0.9, 0.05], [-0.45, 0.42], [0, 0.52], [0.45, 0.42], [0.9, 0.05], [0.6, -0.45], [-0.6, -0.45], [0, 0.95]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [0, 4], [2, 7]],
  },
  bo: {
    name: 'Bo', job: 'yeti', where: 'near the top of the mountain', need: 1, goal: 'something warm for Bo', sky: 'The Mountain',
    ask: ['Hhhhello. I am B-b-bo.', 'Everyone thinks yetis like the cold. We just live where the view is.', 'I would love something warm. Hazel bakes, down at the house with the red roof.'],
    wait: ['Is it soup? Is it a hat? Oh. It is just you. That is nice too.', 'Hazel has an oven. I think about that oven a lot.'],
    thanks: ['Is that... it is GLOWING. It is WARM.', 'Mmmf. Mmf mmf. Mmmmmf.', 'My toes are back! All eleven! Look up tonight. I moved some stars for you.'],
    after: ['From here you can see your own house. It is behind you. It is always a little behind you.', 'If you jump off here with your umbrella, you can go for ages.'],
    stars: [[-1, -0.6], [-0.45, 0.2], [-0.2, -0.05], [0.2, 0.8], [0.62, 0.05], [1, -0.6], [0.2, 0.3]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [6, 4]],
  },
  marigold: {
    name: 'Marigold', job: 'mother duck', where: 'by the water not far from camp', need: 4, goal: 'ducklings to bring home', sky: 'The Duckling',
    ask: ['One, two... no. That one is a pebble.', 'I had four ducklings this morning. They saw a butterfly and that was that.', 'If you walk up to one, it will follow you. They follow anybody. It is a real problem.'],
    wait: ['Count with me. One... and then it goes quiet.', 'They peep when they are lonely. Bring them right back here to me.'],
    thanks: ['One, two, three, FOUR! And one pebble. The pebble can stay.', 'You have a very good walk. Very easy to follow.', 'I hung a duckling in the sky, so there is always one I can find.'],
    after: ['They want to be astronauts now. Yesterday it was soup.', 'I am teaching them to swim. They are teaching me to nap.'],
    stars: [[-0.75, 0.35], [-0.45, 0.62], [-0.15, 0.35], [-0.2, -0.05], [0.55, 0.05], [0.95, 0.35], [0.6, -0.5], [-0.3, -0.5], [-1, 0.25]], lines: [[8, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 3]],
  },
  quill: {
    name: 'Quill', job: 'listener', where: 'by the ring of standing stones', need: 4, goal: 'notes of the stone song', sky: 'The Harp',
    ask: ['Shhh. The stones are about to be quiet.', 'Beautiful. Now. These seven stones know a song, but only four notes of it, and they have forgotten the order.', 'I will hum it. Watch which stones light up, then touch the same ones.'],
    wait: ['Once more, then. Watch the lights, and touch the stones in the same order.'],
    thanks: ['That was it. That was exactly it.', 'I have waited two hundred years to hear the end of that tune. It is shorter than I remember.', 'The sky heard it too. After dark, look for the lights that move like curtains.'],
    after: ['Everything hums, if you stand still enough. You hum in F.', 'The stones say hello. They will say it again in about a century.'],
    stars: [[-0.6, -0.8], [-0.75, 0.1], [-0.35, 0.8], [0.2, 0.55], [0.75, 0.75], [0.35, -0.75], [-0.1, -0.78], [-0.05, 0.62]], lines: [[0, 1], [1, 2], [2, 7], [7, 3], [3, 4], [4, 5], [5, 6], [6, 0], [7, 6], [3, 5]],
  },
  moss: {
    name: 'Moss', job: 'miller', where: 'at the windmill', need: 4, goal: 'quick pushes on the sails', sky: 'The Windmill',
    ask: ['Mind the hole. And that hole. Mostly it is holes.', 'My mill has gone sleepy. The wind tickles it, but it wants a proper push.', 'Give the sails four good pushes, quick, one after another, before they slow down.'],
    wait: ['Quicker! Four pushes, no dawdling in between. Go and stand right by the door.'],
    thanks: ['LOOK AT IT GO! Oh, I have flour in my everything.', 'You can use my tunnels whenever you like. In one hole, out another. Do not ask how. I am very fast at digging.', 'I put a windmill in the sky. It turns too. Very, very slowly.'],
    after: ['I dug all the way through once. Came out the other side. Same planet!', 'The burrows go from here to camp to the lighthouse, and around again.'],
    stars: [[0, 0.25], [-0.6, 0.85], [0.6, 0.85], [0.6, -0.35], [-0.6, -0.35], [-0.28, -1], [0.28, -1]], lines: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [5, 6]],
  },
  otto: {
    name: 'Otto', job: 'lighthouse keeper', where: 'at the lighthouse', need: 3, goal: 'bottles from the sea', sky: 'The Little Ship',
    ask: ['Ahoy! Or good day. Whichever you prefer.', 'I write letters and put them in bottles. Then the sea brings them all back. Three, this week.', 'Would you swim out and fetch them? I would go myself, but my coat has just dried.'],
    wait: ['Look for something green that bobs. The water is nice. I am told.', 'You float, you know. Just walk in. The planet does the rest.'],
    thanks: ['There they are! Not even damp on the inside.', 'I suppose I could give the letters to people. Hm. No, that would be strange.', 'Have a ship. It is made of stars, so do not lean on it.'],
    after: ['The light goes round so the dark does not feel left out.', 'I counted the sea today. One.'],
    notes: ['The first letter says: "Dear Sea, how deep are you? Asking for a friend."', 'The second letter says: "Dear Sea, thank you for the shell. It was somebody. I put him back."', 'The third letter says: "Dear Sea, if you find a small traveler, please be gentle. They look new."'],
    stars: [[-0.95, -0.25], [-0.6, -0.75], [0.6, -0.75], [0.95, -0.25], [0, -0.25], [0, 0.9], [0.65, 0], [-0.5, 0.05]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 4], [5, 7], [7, 4]],
  },
  luma: {
    name: 'Luma', job: 'moon rabbit', where: 'in the grass near camp', need: 3, goal: 'times finding Luma', sky: 'The Moon Rabbit',
    ask: ['You can see me? Oh good. I fell off the moon. I leaned.', 'I can go home whenever I like. But nobody up there will play hide-and-seek. It is all just... flat.', 'Close your eyes! Find me three times! I giggle when I hide. I cannot help it.'],
    wait: ['Hee hee!'],
    thanks: ['Three times! You are the best finder on this whole planet!', 'I think I will stay a while. The moon can see me from here.', 'Look, that one up there with the ears? That is me now.'],
    after: ['When you see a falling star, make a wish quickly. They are only passing through.', 'There are stories in all of the stars. Someone has to join them up.'],
    found: ['You found me! Again, again!', 'How did you... my ears! It is always the ears.', 'Three! Come back to camp, I have something for you!'],
    stars: [[-0.35, 0.95], [-0.2, 0.3], [0.05, 0.9], [0.15, 0.25], [0.5, 0], [0.7, -0.6], [-0.3, -0.7], [-0.45, 0], [0.95, -0.35]], lines: [[7, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [5, 8]],
  },
};
/** The twelve fallen stars go back up as a lantern. */
export const LANTERN = { sky: 'The Traveler’s Lantern', stars: [[-0.35, 0.55], [0.35, 0.55], [0.5, 0.2], [0.5, -0.35], [0.3, -0.7], [-0.3, -0.7], [-0.5, -0.35], [-0.5, 0.2], [-0.18, 0.95], [0.18, 0.95], [0, 0.1], [0, -0.35]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [0, 8], [8, 9], [9, 1], [10, 11]] };

const GUS = { name: 'Gus', job: 'snail, passing through', where: 'somewhere on the path' };
export const NAMES = Object.fromEntries([...Object.entries(FAVORS), ['gus', GUS], ['fern', FERN]].map(([k, v]) => [k, v.name]));
export const JOBS = Object.fromEntries([...Object.entries(FAVORS), ['gus', GUS], ['fern', FERN]].map(([k, v]) => [k, v.job]));
const GUS_LOOK = { // he has noticed what the world is made of
  storybook: 'Everything smells of wet paint today. I left a trail on page nine.',
  realistic: 'So much detail this morning. I counted one blade of grass. It took all day.',
  cartoon: 'Have you noticed we all have outlines? I find it very reassuring.',
  clay: 'Someone has left a thumbprint on my shell. A big one. I choose not to think about it.',
  papercraft: 'Careful near the fire. I am mostly folded.',
  pixel: 'I have fewer corners than usual, or many more. It is hard to say.',
  engraving: 'It has all gone very distinguished. I feel like I should be on a banknote.',
};
const GUS_PARTY = 'I set off for this party before it was invented. Right on time.';
const PLACES = { camp: 'near the campfire', house: 'by the house with the red roof', stones: 'at the standing stones', mill: 'by the windmill', light: 'by the lighthouse', peak: 'high on the mountain' };

export class Journey {
  constructor(saved) {
    this.stars = new Set(); this.met = new Set(); this.favors = {}; this.chat = {};
    for (const k in FAVORS) this.favors[k] = { state: 'new', have: new Set() };
    this.read(saved);
  }
  /** A saved journey may be old or damaged: keep only what makes sense. */
  read(raw) {
    const ints = (v, top) => (Array.isArray(v) ? v.filter((i) => Number.isInteger(i) && i >= 0 && i < top) : []);
    for (const i of ints(raw?.stars, 12)) this.stars.add(i);
    for (const k of Array.isArray(raw?.met) ? raw.met : []) if (Object.hasOwn(NAMES, k)) this.met.add(k);
    for (const k in FAVORS) { const f = raw?.favors?.[k], mine = this.favors[k]; if (!f || !['active', 'done'].includes(f.state)) continue; mine.state = f.state; this.met.add(k); for (const i of ints(f.have, FAVORS[k].need)) mine.have.add(i); }
    for (const k of ['quill', 'moss']) if (this.favors[k].state === 'active' && !this.ready(k)) this.favors[k].have.clear(); // these are done in one go
  }
  save() { return { stars: [...this.stars], met: [...this.met], favors: Object.fromEntries(Object.entries(this.favors).filter(([, f]) => f.state !== 'new').map(([k, f]) => [k, { state: f.state, have: [...f.have] }])) }; }

  count(k) { return k === 'bo' ? (this.favors.hazel.state === 'done' ? 1 : 0) : this.favors[k].have.size; }
  active(k) { return this.favors[k]?.state === 'active'; }
  done(k) { return this.favors[k]?.state === 'done'; }
  ready(k) { return this.favors[k].state === 'active' && this.count(k) >= FAVORS[k].need; }
  get helped() { return Object.keys(FAVORS).filter((k) => this.done(k)).length; }
  get complete() { return this.helped === Object.keys(FAVORS).length; }

  /** Something was found. True when it counted. */
  add(k, i = this.favors[k].have.size) { const f = this.favors[k]; if (f.state !== 'active' || f.have.has(i) || f.have.size >= FAVORS[k].need) return false; f.have.add(i); return true; }
  clear(k) { this.favors[k].have.clear(); }

  /** What a villager says now, and what it starts: 'start', 'again', 'finish' or nothing. */
  talk(k, { look = 'storybook', hint = '' } = {}) {
    this.met.add(k); const turn = (this.chat[k] = (this.chat[k] ?? -1) + 1);
    if (k === 'gus') return { lines: this.complete ? [GUS_PARTY] : ['Good day. I am Gus. I am going somewhere.', GUS_LOOK[look], hint].slice(turn ? 1 : 0).filter(Boolean) };
    const q = FAVORS[k], f = this.favors[k];
    if (f.state === 'done') return { lines: [q.after[turn % q.after.length]] };
    if (this.ready(k)) { f.state = 'done'; return { lines: q.thanks, then: 'finish' }; }
    if (f.state === 'active') return { lines: [q.wait[turn % q.wait.length]], then: 'again' };
    f.state = 'active'; if (this.ready(k)) { f.state = 'done'; return { lines: [q.ask[0], q.ask[1], ...q.thanks], then: 'finish' }; }
    return { lines: q.ask, then: 'start' };
  }

  /** The snail has seen the nearest star you have not found. */
  hint(world, from) {
    let best = null; world.stars.forEach((s, i) => { if (!this.stars.has(i) && (!best || s.dir.angleTo(from) < best.a)) best = { s, a: s.dir.angleTo(from) }; });
    if (!best) return 'You found every star. I only ever found a leaf. It was a good leaf.';
    const [site] = Object.values(world.sites).sort((a, b) => a.dir.angleTo(best.s.dir) - b.dir.angleTo(best.s.dir)), near = site.dir.angleTo(best.s.dir) * world.radius < 6 ? PLACES[site.name] : 'out in the open, away from everything';
    return best.s.up > 1 ? `I saw something shiny ${near}. High up, above a mushroom. You look bouncy.` : `I saw something shiny ${near}. I would show you, but it would take until Thursday.`;
  }

  /** Four different stones, the same every time on the same planet. */
  tune(rnd) { const left = [0, 1, 2, 3, 4, 5, 6], out = []; while (out.length < 4) out.push(left.splice(Math.floor(rnd() * left.length), 1)[0]); return out; }
}

const KEY = 'walk-the-planet-journeys';
const all = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
export const loadJourney = (seed) => new Journey(all()[seed]?.data);
/** Every planet keeps its own story. The oldest of more than twenty are let go. */
/** Forget every planet. Returns a way to bring them all back. */
export function clearJourneys() { const old = all(); try { localStorage.removeItem(KEY); } catch { /* private window */ } return () => { try { localStorage.setItem(KEY, JSON.stringify(old)); } catch { /* private window */ } }; }
export function saveJourney(seed, journey) {
  try { const map = all(); map[seed] = { at: Date.now(), data: journey.save() }; const old = Object.keys(map).sort((a, b) => (map[b]?.at ?? 0) - (map[a]?.at ?? 0)).slice(20); for (const k of old) delete map[k]; localStorage.setItem(KEY, JSON.stringify(map)); } catch { /* private window: nothing to keep */ }
}
