// Everything the visitor can change. The panel, the saved visit and "reset to default" all come from this one list.
export const LOOKS = ['storybook', 'realistic', 'cartoon', 'clay', 'papercraft', 'pixel', 'engraving'];

const pct = (v) => Math.round(v * 100) + '%', times = (v) => v.toFixed(2).replace(/0$/, '') + '×';
const range = (key, name, min, max, step, value, show = pct) => ({ key, name, type: 'range', min, max, step, value, show });
const pick = (key, name, value, options) => ({ key, name, type: 'pick', value, options });
const toggle = (key, name, value) => ({ key, name, type: 'toggle', value });
const color = (key, name, value) => ({ key, name, type: 'color', value });

export const SECTIONS = [
  { id: 'look', name: 'Look', items: [
    pick('look', 'Art style', 'storybook', { storybook: 'Storybook', realistic: 'Realistic', cartoon: 'Cartoon', clay: 'Clay', papercraft: 'Papercraft', pixel: 'Pixel', engraving: 'Engraving' }),
    range('strength', 'Style strength', 0.3, 1.7, 0.05, 1),
    range('vivid', 'Color', 0, 1.6, 0.05, 1),
    range('bright', 'Brightness', 0.6, 1.5, 0.05, 1),
    range('glow', 'Glow', 0, 2, 0.05, 1),
    range('blur', 'Background blur', 0, 2, 0.05, 1),
  ] },
  { id: 'planet', name: 'Planet', items: [
    { key: 'seed', name: 'Planet', type: 'seed', min: 1, max: 9999, value: 1 },
    range('hour', 'Time of day', 0, 24, 0.25, 9.5, (v) => `${Math.floor(v) % 12 || 12}:${String(Math.round((v % 1) * 60)).padStart(2, '0')} ${v % 24 < 12 ? 'am' : 'pm'}`),
    range('pace', 'Speed of time', 0, 4, 0.1, 1, (v) => (v ? times(v) : 'Stopped')),
    pick('season', 'Season', 'summer', { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' }),
    pick('weather', 'Weather', 'clear', { clear: 'Clear', rain: 'Rain', snow: 'Snow' }),
    range('clouds', 'Clouds', 0, 2, 0.05, 1),
    range('wind', 'Wind', 0, 2.5, 0.05, 1),
    range('heavens', 'Shooting stars and asteroids', 0, 2, 0.05, 1),
    range('life', 'Animals and drifting things', 0, 2, 0.05, 1),
    range('size', 'Planet size', 9, 18, 1, 12, (v) => `${Math.round(v * 2 * Math.PI)} m around`),
    range('sea', 'Sea level', -0.6, 0.6, 0.05, 0, (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + ' m'),
    range('trees', 'Trees', 0, 2, 0.1, 1),
    range('grass', 'Grass', 0, 2, 0.1, 1),
    range('flowers', 'Flowers', 0, 2, 0.1, 1),
  ] },
  { id: 'traveler', name: 'Traveler', items: [
    color('coat', 'Coat', '#e8b23a'), color('scarf', 'Scarf', '#d1493f'),
    range('speed', 'Walking speed', 0.5, 2, 0.05, 1, times),
    range('leap', 'Jump strength', 0.6, 1.8, 0.05, 1, times),
    range('gravity', 'Gravity', 0.3, 1.8, 0.05, 1, times),
  ] },
  { id: 'camera', name: 'Camera', items: [
    range('distance', 'Distance', 4, 46, 0.5, 8.5, (v) => v.toFixed(1) + ' m'),
    range('fov', 'Field of view', 30, 75, 1, 46, (v) => v + '°'),
    range('idle', 'Show the whole planet when idle', 0, 60, 1, 10, (v) => (v ? `after ${v} s` : 'Never')),
    range('turning', 'Look sensitivity', 0.3, 2.5, 0.05, 1, times),
    range('follow', 'Swing behind when walking', 0, 2, 0.05, 1),
    toggle('invert', 'Invert up and down', false),
  ] },
  { id: 'sound', name: 'Sound', items: [
    range('master', 'Overall volume', 0, 1, 0.01, 0.8), range('music', 'Music', 0, 1, 0.01, 0.6),
    range('ambience', 'Ambience', 0, 1, 0.01, 0.7), range('effects', 'Effects', 0, 1, 0.01, 0.8),
    range('voices', 'Voices', 0, 1, 0.01, 0.8),
    pick('band', 'Instruments', 'auto', { auto: 'Match the look', piano: 'Felt piano', strings: 'Strings', marimba: 'Marimba', plucks: 'Plucked', musicbox: 'Music box', chip: 'Chiptune', harpsichord: 'Harpsichord' }),
  ] },
  { id: 'comfort', name: 'Comfort', items: [
    pick('quality', 'Picture quality', 'auto', { auto: 'Automatic', low: 'Low', medium: 'Medium', high: 'High' }),
    toggle('calm', 'Reduce motion', false),
    toggle('hints', 'Show Fern’s tips', true),
  ] },
];
export const ITEMS = Object.fromEntries(SECTIONS.flatMap((s) => s.items).map((i) => [i.key, i]));
export const defaults = () => Object.fromEntries(Object.values(ITEMS).map((i) => [i.key, i.value]));

/** A saved visit may be old or damaged: anything unknown or out of range falls back to its default. */
export function clean(raw) {
  const s = defaults();
  for (const [k, i] of Object.entries(ITEMS)) {
    const v = raw?.[k];
    if (i.type === 'seed' ? Number.isInteger(v) && v >= i.min && v <= i.max : i.type === 'range' ? Number.isFinite(v) && v >= i.min && v <= i.max : i.type === 'pick' ? typeof v === 'string' && Object.hasOwn(i.options, v) : i.type === 'color' ? /^#[0-9a-f]{6}$/i.test(v) : typeof v === 'boolean') s[k] = v;
  }
  return s;
}

const KEY = 'walk-the-planet';
export function load() { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return defaults(); } }
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window: nothing to keep */ } }
