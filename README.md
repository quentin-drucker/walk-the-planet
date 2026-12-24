# Walk the Planet

A small round world to wander, with gravity that always pulls toward its middle. Walk over the horizon and you end up back where you started. One key redraws all of it, traveler and controls included, in a different art style.

It is a toy, not a game. There are twelve fallen stars to find if you like looking for things, and nothing goes wrong if you don't. Built with three.js.

![One planet cut into seven slices, each drawn in a different style](docs/hero.webp)

## Seven looks

| | |
|---|---|
| ![Storybook](docs/storybook.webp) | ![Realistic](docs/realistic.webp) |
| **Storybook:** soft paint on paper | **Realistic:** film light, real sand and gravel, shallow focus |
| ![Cartoon](docs/cartoon.webp) | ![Clay](docs/clay.webp) |
| **Cartoon:** flat color and ink lines | **Clay:** thumbprints and stop motion |
| ![Papercraft](docs/papercraft.webp) | ![Pixel](docs/pixel.webp) |
| **Papercraft:** folded card with cut edges | **Pixel:** chunky, dithered, 15 frames a second |
| ![Engraving](docs/engraving.webp) | ![The campfire at night](docs/night.webp) |
| **Engraving:** black ink, one red | **And at night,** the campfire, lantern and lighthouse take over |

## Controls

| Do this | To |
|---|---|
| W A S D, arrows, or click the ground | Walk |
| Shift | Run |
| Space | Jump. Hold it to float down under an umbrella |
| Drag, scroll or pinch | Look around, zoom out to the whole planet |
| E | Light the fire, switch the lighthouse, spin the mill |
| 1 to 7 | Change the look |
| M, H, Esc | Sound, hide the controls, settings |

On a phone, the left side of the screen is a walking stick, the right side looks around, and a button jumps.

## Settings

Everything is in one panel: the look and how strong it is, the planet (size, sea, trees, season, weather, time of day), the traveler, the camera, each kind of sound, and comfort. **Reset everything to default** is always at the bottom of the panel, and can be undone. Your settings are remembered for next time.

| | |
|---|---|
| ![The settings panel](docs/settings.webp) | ![Winter at the house](docs/winter.webp) |

<img src="docs/phone.webp" alt="Walking on a phone-sized screen" width="240">

## Run it

```
npm install
npm run dev
```

`npm test` checks the planet generator, the walking and the saved settings. `npm run build` writes a static site to `dist`. It needs a browser with WebGL 2.

## How it works

- **The planet** (`src/world.js`): hills, lakes, paths, buildings and stars all grow from one number, with no rendering in it, so the same number always gives the same planet.
- **Walking** (`src/walker.js`): the traveler is a direction from the center plus a height. "Forward" is carried along the curve with every step, so there is no pole where the controls flip.
- **The looks** (`src/looks.js`, `src/shaders.js`, `src/pipeline.js`): every surface stores a paint number instead of a color. A look decides the paints, how light falls on them, the shape of the leaves, and the final pass over the picture, such as brush strokes, ink or hatching.
- **Sound** (`src/audio.js`): no recordings. Music is composed as you go, calmer at night, with drums that join in when you run and a different instrument for each look. Wind, waves, birds, crickets, fire and footsteps are synthesized too.
- **Settings** (`src/settings.js`): one list drives the panel, the saved file, the checks on it and the reset.
- **Resolution** drops by itself when the frame rate falls, and recovers later.

## Credits

The sand and gravel textures of the Realistic look are from [Poly Haven](https://polyhaven.com) (CC0). Typefaces, all OFL: Averia Serif Libre, Hanken Grotesk, Baloo 2, Fredoka, Overlock, Londrina Solid, Pixelify Sans and IM Fell English. Everything else was made for this project.
