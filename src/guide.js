// The first few minutes: what Fern teaches, one thing at a time, and what she says. Plain data and rules, no rendering here.
// She explains how to be on the planet, never what is on it.

/** `need` is how much of something counts as learned: radians turned, seconds, or jumps in a row. */
export const LESSONS = [
  { id: 'walk', keys: ['W', 'A', 'S', 'D'], title: 'Walk over to the fox', more: 'Or click where you want to go.', touch: { keys: ['Left side'], title: 'Drag here to reach the fox', more: 'Or tap where you want to go.' } },
  { id: 'talk', keys: ['E'], title: 'Say hello to Fern', more: 'E talks to people and uses things. Clicking them works too.', touch: { keys: ['Tap'], title: 'Say hello to Fern', more: 'Tap people and things to use them.' } },
  { id: 'look', keys: ['Drag'], title: 'Look around', more: 'Scroll to move closer or farther away.', touch: { keys: ['Right side'], title: 'Drag here to look around', more: 'Pinch to move closer or farther away.' }, need: 1.3, cheer: 'Big, isn’t it? And also quite small.' },
  { id: 'sky', keys: ['R'], title: 'Hold to look up at the sky', more: 'Or drag upward.', touch: { keys: ['Right side'], title: 'Drag up to see the sky', more: 'Things go by up there.' }, need: 0.5, cheer: 'Do that often. The sky gets lonely.' },
  { id: 'run', keys: ['Shift'], title: 'Hold it while walking to run', more: 'A double-click runs there, too.', touch: { keys: ['Left side'], title: 'Drag farther to run', more: 'All the way to the edge of the circle.' }, need: 1, cheer: 'Look at those legs go!' },
  { id: 'jump', keys: ['Space'], title: 'Jump, and keep holding', more: 'You packed an umbrella. Good thinking.', touch: { keys: ['Arrow'], title: 'Jump, and keep holding', more: 'You packed an umbrella. Good thinking.' }, cheer: 'You float like a dandelion.' },
  { id: 'flip', keys: ['Space', 'Space', 'Space'], title: 'Three jumps in a row', more: 'Press again just as you land.', touch: { keys: ['Arrow', 'Arrow', 'Arrow'], title: 'Three jumps in a row', more: 'Press again just as you land.' }, need: 3, cheer: 'A somersault! I always land on my nose.' },
  { id: 'roll', keys: ['Q'], title: 'Roll', more: 'It works in the air, too. Try jumping out of one.', touch: { keys: ['Roll'], title: 'Roll', more: 'It works in the air, too. Try jumping out of one.' }, cheer: 'Whoosh! You have grass in your hat.' },
  { id: 'journal', keys: ['J'], title: 'Open your journal', more: 'It remembers who you met and what they need.', touch: { keys: ['Journal'], title: 'Open your journal', more: 'It remembers who you met and what they need.' }, cheer: 'It writes itself. I have never asked how.' },
  { id: 'back', keys: ['E'], title: 'Go back to Fern', more: 'She is waiting near the campfire.', touch: { keys: ['Tap'], title: 'Go back to Fern', more: 'She is waiting near the campfire.' } },
];
const at = (id) => LESSONS.findIndex((l) => l.id === id);

export const FERN = {
  name: 'Fern', job: 'trail guide',
  hello: ['There you are! You landed on your feet. Most people bounce.', 'I am Fern. I show new travelers how to be here.', 'It is a small planet. If you walk straight ahead, you end up where you started, only with more stories.', 'And nothing here can hurt you. So poke at everything. Let me show you how.'],
  wait: ['No hurry. The little card shows you what to try next.', 'Take your time. I once needed a week to learn sitting.'],
  bye: ['That is all of it. You move like you were born round.', 'Now, the important thing. Last night twelve stars fell out of the sky, and they landed all over.', 'If you find one, just touch it. It knows the way home from there.', 'Everybody here has something on their mind, too. If somebody has a ! above their head, they are hoping you will stop.', 'The rest I will not tell you. It would be like reading the last page first. Off you go!'],
  after: ['If you forget a button, press the question mark. I do it all the time.', 'When you hear a hum, or a giggle, or a peep: follow it.', 'My favorite thing here is the... no. No! You nearly got me.', 'Not every surprise is on the ground. Some of them are up, and some are down.', 'If you are not sure where to go, pick something on the horizon and walk until it is not.'],
};

export class Guide {
  /** `saved` is the number of the lesson, or 'done'. Anything else starts at the beginning. */
  constructor(saved) { this.turn = 0; this.i = saved === 'done' ? LESSONS.length : Number.isInteger(saved) && saved > 1 && saved < LESSONS.length ? saved : 0; this.have = 0; }
  get now() { return LESSONS[this.i] ?? null; }
  get over() { return !this.now; }
  /** True while Fern is hoping you come over. */
  get waiting() { return ['walk', 'talk', 'back'].includes(this.now?.id); }
  get saved() { return this.over ? 'done' : this.i; }
  go(id) { this.i = at(id); this.have = 0; }
  next() { if (!this.over) { this.i++; this.have = 0; } }
  stop() { this.i = LESSONS.length; }
  /** Something was tried. True when that finishes the lesson. */
  did(id, much = Infinity) { if (this.now?.id !== id) return false; this.have += much; if (this.have < (this.now.need ?? 0)) return false; this.next(); return true; }
  /** Jumps in a row are counted from the start each time the rhythm breaks. */
  chain(n) { if (this.now?.id !== 'flip') return false; this.have = 0; return this.did('flip', n); }
  /** What Fern says now, and what it leads to. */
  talk() {
    const id = this.now?.id; if (id === 'walk' || id === 'talk') { this.go('talk'); return { lines: FERN.hello, then: 'talk' }; } if (id === 'back') return { lines: FERN.bye, then: 'back' };
    const list = id ? FERN.wait : FERN.after; return { lines: [list[this.turn++ % list.length]] };
  }
}

const KEY = 'walk-the-planet-guide';
export function loadGuide() { try { return new Guide(JSON.parse(localStorage.getItem(KEY))); } catch { return new Guide(); } }
export function saveGuide(guide) { try { localStorage.setItem(KEY, JSON.stringify(guide.saved)); } catch { /* private window: nothing to keep */ } }
