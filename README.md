# Walk the Planet

A small round world to wander, with gravity that always pulls toward its middle. Walk over the horizon and you end up back where you started. One key redraws all of it, traveler and controls included, in a different art style.

It is a toy, not a game. There are twelve fallen stars to find, neighbors who could use a hand, and nothing goes wrong if you just wander. Built with three.js.

**[Play it](https://quentin-drucker.github.io/walk-the-planet/)**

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

## Your first minutes

Fern, a small fox, is waiting by the campfire. She teaches the moves one at a time and explains what the stars are about, then leaves the rest for you to find. Skip any step, or all of them. **Controls** (?) at the top of the screen lists every key, and lets you practice with her again.

| | |
|---|---|
| ![Fern the fox saying hello](docs/fern.webp) | ![Every control on one page](docs/controls.webp) |

## Things to do

| | |
|---|---|
| ![Talking to Hazel the baker outside the house](docs/folk.webp) | ![A rabbit made of stars, seen through the telescope](docs/constellation.webp) |

- **Find the twelve stars.** They are the main thread, and Gus the snail, who never stops walking, has seen most of them.
- **Do a favor.** Seven neighbors each need something: berries, ducklings, bottles, a tune, a game of hide and seek. Everyone you help puts a new constellation in the sky, and helping them all ends in a party.
- **Look up.** Moons, a ringed world, an asteroid belt, shooting stars to wish on, northern lights and a whale. A telescope tells you what you are looking at.
- **Play.** Kick the ball, blow dandelions, ride warm air under the umbrella, or climb into a burrow and see where it comes out.

Each look tells it differently: the moon has a sleeping face in Storybook, hangs on a string in Papercraft and has real craters in Realistic. The journal (J) keeps track of it all.

## Controls

| Do this | To |
|---|---|
| W A S D or arrows | Walk |
| Click | Walk there, around whatever is in the way. Click a person or a thing to go and use it |
| Shift, or a double-click | Run |
| Space | Jump. Hold it to float down under an umbrella |
| Space, Space, Space | Jump again just as you land: each one goes higher, and the third is a somersault |
| Q, or right-click | Roll. In the air it is a diving dash, once per flight |
| Q, then Space | A long leap |
| Space, right after turning back | A backflip |
| Drag, scroll or pinch | Look around, zoom out to the whole planet |
| R, or drag upward | Look up at the sky |
| E | Talk, or use what is in front of you |
| J | Open the journal |
| 1 to 7 | Change the look |
| M, H, Esc, ? | Sound, hide everything but the view, settings, all controls |

The camera circles the traveler. Stand still for ten seconds and it drifts out to circle the whole planet, until you move again. The wait can be changed or turned off in the settings.

On a phone, the left side of the screen is a walking stick, the right side looks around, and two buttons jump and roll.

## Settings

Everything is in one panel: the look and how strong it is, the planet (size, sea, trees, season, weather, time of day), the traveler, the camera, each kind of sound, and comfort. **Reset all settings to default** is always at the bottom of the panel. **Reset my progress**, below it, starts the stars, favors and Fern's lessons over on every planet. Both can be undone. Your settings are remembered for next time.

| | |
|---|---|
| ![The settings panel](docs/settings.webp) | ![Winter at the house](docs/winter.webp) |

<img src="docs/phone.webp" alt="Walking on a phone-sized screen" width="240">

## Run it

```
npm install
npm run dev
```

`npm test` checks the planet generator, the walking, the way-finding, the favors, Fern's lessons and the saved settings. `npm run build` writes a static site to `dist`. It needs a browser with WebGL 2.

## How it works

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

## Credits

The sand and gravel textures of the Realistic look are from [Poly Haven](https://polyhaven.com) (CC0). Typefaces, all OFL: Averia Serif Libre, Hanken Grotesk, Baloo 2, Fredoka, Overlock, Londrina Solid, Pixelify Sans and IM Fell English. Everything else was made for this project.
