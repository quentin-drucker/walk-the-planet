# How Walk the Planet works

Plain JavaScript modules, three.js for drawing, Vite for building. No server and no accounts. What the visitor does is kept in the browser's local storage.

The places and rules (`world`, `life`, `journey`, `guide`, `walker`, `path`, `toys`, `settings`) do no rendering, so the tests run them in plain Node. `main.js` runs the loop: read the controls, move the traveler, move the camera, draw, listen.

## The parts

- **The planet** (`src/world.js`): hills, lakes, paths, buildings and stars all grow from one number, with no rendering in it, so the same number always gives the same planet.
- **Walking** (`src/walker.js`): the traveler is a direction from the center plus a height. "Forward" is carried along the curve with every step, so there is no pole where the controls flip.
- **Finding the way** (`src/path.js`): a click searches a net of points spread evenly over the planet, then pulls the route tight.
- **Neighbors and favors** (`src/life.js`, `src/journey.js`, `src/story.js`): where everyone lives comes from the planet's number. What has been said and done is saved per planet.
- **Fern's lessons** (`src/guide.js`): a list of things to try, each finished by doing it.
- **Looking up:** below the horizon the camera stays low behind the traveler and tips back instead of sinking, so it never goes underground. It also rises over a hill that is in the way.
- **The sky** (`src/heavens.js`): everything above the clouds, with its own version in each look.
- **The looks** (`src/looks.js`, `src/shaders.js`, `src/pipeline.js`): every surface stores a paint number instead of a color. A look decides the paints, how light falls on them, the shape of the leaves, and the final pass over the picture, such as brush strokes, ink or hatching.
- **Sound** (`src/audio.js`): no recordings. Music is composed as you go, calmer at night, with drums that join in when you run and a different instrument for each look. Wind, waves, birds, crickets, fire, footsteps and everyone's voice are synthesized too.
- **Settings** (`src/settings.js`): one list drives the panel, the saved file, the checks on it and the reset.
- **Resolution** drops by itself when the frame rate falls, and recovers later.
- **Shapes** (`src/models.js`, `src/folk.js`, `src/traveler.js`): trees, buildings, creatures and the traveler, all built from code. Creatures face +z and stand on y = 0.
- **On screen** (`src/planet.js`, `src/ui.js`, `src/style.css`): puts the planet in the scene, and the buttons and panels over it.

A position is a unit vector from the planet's center (`dir`) plus a height above its radius. "Down" is always toward the center.

## Adding things

- **A look:** add it to `LOOKS` and the `look` choice in `settings.js`, give it an entry in `looks.js`, a branch in `shaders.js`, a `[data-look=…]` block in `style.css` and a thumbnail in `public/looks`. Then search `src` for an existing look's name: the sky, weather and a few jokes have per-look versions too.
- **A neighbor:** add the name at the end of `FOLK` in `life.js` and place them last in `populate`, so existing planets stay the same. Then add a model in `folk.js`, a voice in `VOICES` in `audio.js`, and a favor in `FAVORS` in `journey.js`, with a place for its constellation in `SEATS` in `heavens.js`.
- **A setting:** add one line to `settings.js`. The panel, saving, checking and reset follow from it.

## Saved in the browser

| Key | Holds |
|---|---|
| `walk-the-planet` | Settings |
| `walk-the-planet-journeys` | Stars, neighbors and favors, for the 20 planets visited last |
| `walk-the-planet-guide` | How far Fern's lessons got |

Damaged or missing data falls back to a fresh start.

## Working on it

`npm run dev` also puts the running toy on `window.toy` in the browser console. It is left out of the build. Every push to `main` runs the tests and the build, then publishes to GitHub Pages (`.github/workflows/deploy.yml`).

## Known limits

- Tested in Chrome on one Windows PC with a fast graphics card, and at a simulated phone size. Real phones, slower graphics cards, Firefox and Safari are untested.
- Changing the look in the first ten seconds or so after loading can pause briefly, while the other looks are still being prepared.
