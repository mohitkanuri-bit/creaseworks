# Creaseworks

A paper airplane game and workshop in the browser. Fling your plane off a pencil slingshot, catch everything in sight, and see how far you get. Then fold and build planes of your own.

![A unicorn flying through a frame over the farm](docs/play.jpg)

## Play

- **Long throw.** Let go when the marker is in the green, then steer through coins, frames, balloons, mushrooms and falling presents. Every throw brings a surprise, like coin rain or a mushroom field.
- **Free fly.** No end and no score to beat. Follow the frames, or wander off and look for the 25 things to find, from a cow to a flying saucer.
- **Planes.** Long throws win fourteen planes, starting with a rubber duck and ending with a phoenix. The next one floats at its mark, waiting for you to reach it. The fourteen you fold yourself fly here too.
- **Powers.** Every plane has one big move: loops, bubbles, fire breath, slow motion, warps and more.
- **Add-ons.** Coins buy ten things to stick on your plane, a stronger throwing arm, trails and four more places: Palm Islands, Dino Canyon, Snowy Hills and Moon Camp.
- **Combos and little goals.** Keep catching things to build a combo. Three little goals are always waiting, and every third one you finish is worth a present.

The game is meant to be easy to come back to and just as easy to put down. There are no timers, no daily streaks, no ads and nothing to pay for, and nothing is lost when you stop.

| | Steer | Puff of air | Power |
| --- | --- | --- | --- |
| Mouse | Move | Click | The round button, or E |
| Touch | Drag anywhere | Tap | The round button |
| Keyboard | Arrow keys or WASD | Space | E |

C changes the view, R throws again and Esc goes back to the menu.

![A pirate ship about to win the space shuttle at sunset](docs/sunset.jpg)
![A dragon in the Snowy Hills](docs/snow.jpg)
![Planes to win](docs/planes.jpg)

## Fold, build and test

- **Fold to unlock.** There are fourteen paper designs, and the dart is free. Swipe the paper along each arrow and it snaps into place. Finish the last fold and the plane is yours.
- **Build.** Pick a starting shape, then move sliders for nose weight, wing sweep, tips and more. Every setting is a plane you could fold from one sheet. Choose a color, a paper design and a power.
- **Test flight.** Open a plane and choose Fly to set up a throw exactly, on Earth, Mars, Titan, the Moon, Venus, a space station, or a world with your own gravity and air. There are nine challenges.
- **Logbook.** Write down your real throws and compare them with the simulator.

![Folding a dart](docs/fold.jpg)
![Building a plane with sliders](docs/build.jpg)

## Run it

Open `index.html` in a browser. There is nothing to install or build.

To put it online for free, go to the repository's Settings, then Pages, and deploy from the `main` branch.

## How it works

| File | What it does |
| --- | --- |
| `js/fold.js` | The folding engine. A sheet is a stack of polygons, and a fold lays one point on another. Only paper that is really attached moves. |
| `js/planes.js` | The designs, written as folds, and the shapes behind the Build sliders. Add your own here. |
| `js/aero.js` | Measures wing area, span and balance from the folded paper, then simulates the throw. |
| `js/game.js` | The rules of the game: places, planes to win, powers, add-ons, goals and flight. It does no drawing, so it can be tested on its own. |
| `js/play.js` | The game's screens, controls, camera and rewards. |
| `js/sculpt.js` | Modeling tools: soft clay shapes, turned shapes, leaves, rocks and rounded boxes. |
| `js/models.js` | Recipes for everything in the game's world, from grass to the dragon. Add your own here. |
| `js/toon.js` | Draws the game's world, with light and materials in the style of an animated film. |
| `js/sound.js` | Every sound and the music, made in code. |
| `js/worlds.js` | The realistic landscapes for test flights, all generated in code. |
| `js/stage.js` | The folding table, the paper planes and the test flights in 3D, using [three.js](https://threejs.org). |
| `js/app.js` | The screens, buttons and saved data. |

A design's flight comes from its folds. No folded plane has hand-typed flight stats, and the game starts from the same measurements. The planes you win are made up, and so are their numbers.

The test flight simulator uses standard thin-wing formulas, plus the shifting center of pressure that keeps flat paper wings stable (Li et al., *Journal of Fluid Mechanics*, 2022). It leaves out wind, wobbly folds and bad throws, and it has not been checked against measured flights. Expect the right behavior rather than exact distances.

Dart, Nakamura lock, bulldog and delta are traditional or widely shared designs. The other ten were made for this project and have only been flown in the simulator.

## Tests

```bash
node test/run.js
```

This checks that every design folds without losing paper, comes out symmetrical, and balances, on both Letter and A4. It also tries the extremes of the Build sliders. For the game, it plays throws in every place with every power, plane and surprise, and checks that each one ends, that better gear goes farther, and that everything on the sticker list can be found.

## License

MIT. three.js is included under its own MIT license in `vendor/`. Inspired by [Fold 'N Fly](https://www.foldnfly.com), which has great instructions for many more planes.
