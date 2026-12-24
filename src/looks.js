// Seven looks. Each one is a way of making things (paint, clay, cut paper...), so each changes how light falls,
// what shapes the world is built from, what the lens does and what the music is played on. Never only color.
import { Color } from 'three';

// Paint slots shared by every model. The order is the index stored in each vertex.
export const SLOTS = ['grass', 'grassDry', 'grassDeep', 'sand', 'path', 'rock', 'snow', 'leaf', 'leaf2', 'pine', 'trunk', 'wood', 'wall', 'roof', 'stone', 'cap', 'white', 'petal', 'petal2', 'petal3', 'coat', 'scarf', 'skin', 'dark', 'metal', 'light', 'canvas', 'cloud', 'palm', 'umbrella', 'star', 'fire'];
export const slot = (name) => SLOTS.indexOf(name);

const paint = (s) => Object.fromEntries(s.trim().split(/\s+/).map((v, i) => [SLOTS[i], '#' + v]));

export const LOOK = {
  storybook: {
    id: 0, family: 'leaf', band: 'piano', grass: { blades: 5, width: 0.055, tall: 0.24, copies: 2 },
    paint: paint(`8fb45a b9bd62 5e9355 ecd3a0 cfa873 94909c f5f3f4 7fae52 a9bf5a 3f7d63 80604f a5754f f3e6cd c4604f a3a1a8 d9584c f7eddb f08a86 f6d169 a88bd0 e8b23a d1493f f2c9a4 3a3340 c9a45c ffdf94 e9d9b4 fff6ea 79ab57 4f8fa3 ffe08a ff9a4d`),
    water: ['#2f7f95', '#7cc9bd', '#f7fbf2'],
    sky: { top: '#4fa6d2', low: '#e6f0dc', dusk: '#f59a6c', night: '#232a56', nightLow: '#5a4f86', space: '#2c3158' },
    light: { sun: '#fff0d0', power: 0.92, day: '#8fa3cf', night: '#39427f', dusk: '#ff9c62' },
    post: { ao: 0.35, bloom: 0.35, blur: 0, vignette: 0.22 },
  },
  realistic: {
    id: 1, family: 'leaf', band: 'strings', grass: { blades: 9, width: 0.026, tall: 0.24, copies: 3 }, film: true, fine: true,
    paint: paint(`5b7a2c 8a8a42 3f6126 d3c09a 86735c 87827a eef2f7 68923a 86a546 45744a 5e4937 7a5a3e d8d0c0 8c4433 85827c a5281f e4dccb d4607a e6c04a 7d62b5 c98f1f b0302a d9a888 1d1a1c b08d4a ffca78 b8a98a ffffff 5a7a34 2d6276 ffd566 ff7a28`),
    water: ['#0b3344', '#2f8c8a', '#eef6f5'],
    sky: { top: '#2f6fb4', low: '#bcd6e6', dusk: '#ff8a4a', night: '#04060f', nightLow: '#101a33', space: '#010208' },
    light: { sun: '#fff1dc', power: 3.1, day: '#7d9bcb', night: '#26355f', dusk: '#ff7a36' },
    post: { ao: 0.95, bloom: 0.55, blur: 0.8, vignette: 0.3 },
  },
  cartoon: {
    id: 2, family: 'blob', band: 'marimba', grass: { blades: 3, width: 0.1, tall: 0.26, copies: 1 },
    paint: paint(`7ed348 b5e04c 43b45a ffe28a f0b566 9a9fc0 ffffff 3fc060 8fdc3f 1f9e76 9c5f3f c98448 fff3da ff5f4e b9bdd6 ff4a4a fff7e2 ff7ab8 ffd93b 9d7bff ffc21f ff4d5e ffcfa0 2d2540 ffcf4a fff0a0 ffb65c ffffff 4fcf62 2fa8ff ffe03d ff8a2a`),
    water: ['#1f8df0', '#4fd3ff', '#ffffff'],
    sky: { top: '#37b0ff', low: '#c8f3ff', dusk: '#ff9a5c', night: '#2a2470', nightLow: '#6a48b8', space: '#2b2474' },
    light: { sun: '#fffbe8', power: 0.72, day: '#aab4ea', night: '#5a58b8', dusk: '#ffb070' },
    post: { ao: 0, bloom: 0.2, blur: 0, vignette: 0 },
  },
  clay: {
    id: 3, family: 'blob', band: 'plucks', frames: 12, grass: { blades: 3, width: 0.13, tall: 0.15, copies: 1 },
    paint: paint(`8aa85a b8a85a 5f8a5c e2c391 b98659 8f8a8c f2ece2 6b9a58 93ab55 3f7667 7d5847 a8744f eedfc8 bf5748 a09a98 c94f43 f3e8d6 df8496 e8bd57 8f7bb5 dca03a b8443c eebd9c 332b30 c09a56 ffd98c e3c08e f4ede4 6fa05a 3f7f92 f3c94f f0843c`),
    water: ['#35708c', '#5fa6b0', '#eef0ea'],
    sky: { top: '#d9a98a', low: '#f3dcc0', dusk: '#e58a5f', night: '#3a3550', nightLow: '#5f5068', space: '#c99a80' },
    light: { sun: '#ffe6c4', power: 1.7, day: '#a79aa0', night: '#4a4766', dusk: '#ffa46a' },
    post: { ao: 0.9, bloom: 0.15, blur: 1.25, vignette: 0.35 },
  },
  papercraft: {
    id: 4, family: 'facet', band: 'musicbox', flat: true, coarse: true, grass: { blades: 2, width: 0.13, tall: 0.22, copies: 1 },
    paint: paint(`6fae7a a9bf6b 3f8a70 f1d9a8 d9a072 8d93a8 fbf8f1 4c9a78 86b86a 2f6f70 8a6350 b98058 f7eedd e0604f a7abba e2574c fbf5e8 f08fa0 f4c64f 8f86cf efb23f d84f4a f3cba8 33324a d2ac5c ffe3a0 ee9d5a ffffff 5fae7f 3c86a8 ffd75a f58a45`),
    water: ['#2f6f9c', '#5aa7c4', '#f4f8f5'],
    sky: { top: '#5cb2cf', low: '#e3f1ea', dusk: '#f3a27c', night: '#27305e', nightLow: '#54548f', space: '#27305e' },
    light: { sun: '#fff6e4', power: 1.0, day: '#9aa6cc', night: '#454c8a', dusk: '#ffa877' },
    post: { ao: 1, bloom: 0.1, blur: 0.25, vignette: 0.12 },
  },
  pixel: {
    id: 5, family: 'facet', band: 'chip', flat: true, coarse: true, frames: 15, grass: { blades: 2, width: 0.12, tall: 0.22, copies: 1 },
    paint: paint(`6abe30 99c93a 37946e eec39a d09a62 847e87 ffffff 4fa83a 99e550 306f4c 663931 8f563b eee0c8 d9434f 9badb7 d9434f ffffff d77bba fbf236 8d6fd1 df9a26 d9434f eec39a 222034 d9a066 fbf236 d9a066 ffffff 6abe30 639bff fbf236 df7126`),
    water: ['#306082', '#5b9bd5', '#ffffff'],
    sky: { top: '#5fa8e6', low: '#cbdbfc', dusk: '#df7126', night: '#1b1a38', nightLow: '#3f3f74', space: '#141326' },
    light: { sun: '#fff8e0', power: 0.85, day: '#97a0cc', night: '#4a4a88', dusk: '#f0944a' },
    post: { ao: 0, bloom: 0.15, blur: 0, vignette: 0 },
  },
  engraving: {
    id: 6, family: 'blob', band: 'harpsichord', still: true, grass: { blades: 4, width: 0.05, tall: 0.24, copies: 1 },
    paint: paint(`b9b9b9 cccccc 9c9c9c e6e6e6 d8d8d8 a5a5a5 ffffff 949494 a4a4a4 7d7d7d 8a8a8a a0a0a0 eeeeee 8a8a8a b4b4b4 c23b2c ffffff c9c9c9 dddddd b5b5b5 f0f0f0 c23b2c f2f2f2 303030 c0c0c0 ffffff e2e2e2 ffffff 9a9a9a c23b2c c23b2c c23b2c`),
    water: ['#9a9a9a', '#e2e2e2', '#ffffff'],
    sky: { top: '#e9dfc6', low: '#f3ebd7', dusk: '#e6d3b0', night: '#3b362e', nightLow: '#6b6353', space: '#e9dfc6' },
    light: { sun: '#ffffff', power: 0.95, day: '#8c8c8c', night: '#3f3f3f', dusk: '#e8e8e8' },
    post: { ao: 0, bloom: 0, blur: 0, vignette: 0.18 },
  },
};

const SEASON = {
  spring: { leaf: ['#f58fb1', 0.88], leaf2: ['#c5df83', 0.5], grass: ['#a5d468', 0.3], grassDry: ['#b9d86a', 0.4] },
  summer: {},
  autumn: { leaf: ['#d9702c', 0.8], leaf2: ['#e3a72f', 0.8], grass: ['#b39a48', 0.45], grassDry: ['#c79a4a', 0.5], grassDeep: ['#8f7a3a', 0.45], palm: ['#a99a48', 0.3] },
  winter: { leaf: ['#eef4fa', 0.86], leaf2: ['#e8f0f8', 0.86], pine: ['#dbe7ee', 0.42], grass: ['#f7faff', 0.96], grassDry: ['#f2f7fe', 0.96], grassDeep: ['#e6eef8', 0.9], path: ['#dfe3e6', 0.5], palm: ['#cfdcd8', 0.4] },
};

/** The paint colors in slot order for a look, a season and the traveler's own clothes. */
export function palette(lookName, season, { coat, scarf } = {}) {
  const look = LOOK[lookName], shift = SEASON[season], c = new Color(), t = new Color();
  return SLOTS.map((name) => {
    c.set(look.paint[name]);
    if (shift[name]) { t.set(shift[name][0]); if (look.id === 6) { const g = t.getHSL({}).l; t.setRGB(g, g, g); } else if (look.id === 1) t.multiplyScalar(season === 'winter' ? 0.95 : 0.62); c.lerp(t, shift[name][1]); }
    if (look.id !== 6 && name === 'coat' && coat) c.set(coat);
    if (look.id !== 6 && name === 'scarf' && scarf) c.set(scarf);
    return c.clone();
  });
}
