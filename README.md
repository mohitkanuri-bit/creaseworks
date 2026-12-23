# Creaseworks

A paper airplane workshop and flying game in the browser. Fold planes to unlock them, build your own with sliders, then throw them across meadows, canyons and other planets.

![A throw through the meadow](docs/meadow.jpg)

## What you can do

- **Fold to unlock.** There are fourteen designs, and the dart is free. Swipe the paper along each arrow and it snaps into place. Finish the last fold and the plane is yours.
- **Build.** Pick a starting shape, then move sliders for nose weight, wing sweep, tips and more. Every setting is a plane you could fold from one sheet. Choose a color and a paper design, from notebook to camo.
- **Play.** Throw, hold to climb, let go to glide, and catch coins. Spend them on upgrades and open four places: Meadow, Canyon, Snowfield and Titan.
- **Fly.** Set up a throw exactly and test it on Earth, Mars, Titan, the Moon, Venus, a space station, or a world with your own gravity and air. There are nine challenges.
- **Logbook.** Write down your real throws and compare them with the simulator.

![Rising air in the canyon](docs/canyon.jpg)
![Building a plane with sliders](docs/build.jpg)
![Choosing a plane](docs/hangar.jpg)

### Game controls

| | Climb | Dive | Gust |
| --- | --- | --- | --- |
| Mouse or touch | Hold anywhere | Hold and drag down | The Gust button |
| Keyboard | Space, W or up arrow | S or down arrow | B, Shift or right arrow |

### What the upgrades change

Four of them change real terms in the lift and drag equations: throwing arm (launch speed), smooth paper (drag), crisp wings (lift and the drag that comes with it) and balance (how fast the nose answers). The other four are made up for fun: gusts, bounces, a coin magnet and luck.

## Run it

Open `index.html` in a browser. There is nothing to install or build.

To put it online for free, go to the repository's Settings, then Pages, and deploy from the `main` branch.

## How it works

| File | What it does |
| --- | --- |
| `js/fold.js` | The folding engine. A sheet is a stack of polygons, and a fold lays one point on another. Only paper that is really attached moves. |
| `js/planes.js` | The designs, written as folds, and the shapes behind the Build sliders. Add your own here. |
| `js/aero.js` | Measures wing area, span and balance from the folded paper, then simulates the throw. |
| `js/game.js` | The game: upgrades, prices, places and flight. It does no drawing, so it can be tested on its own. |
| `js/worlds.js` | The landscapes: skies, ground, grass, trees, rocks and water, all generated in code. |
| `js/stage.js` | The paper and everything else drawn in 3D, using [three.js](https://threejs.org). |
| `js/app.js` | The screens, buttons and saved data. |

A design's flight comes from its folds. No plane has hand-typed flight stats. The game starts from the same measurements, then stretches them with your upgrades.

The simulator uses standard thin-wing formulas, plus the shifting center of pressure that keeps flat paper wings stable (Li et al., *Journal of Fluid Mechanics*, 2022). It leaves out wind, wobbly folds and bad throws, and it has not been checked against measured flights. Expect the right behavior rather than exact distances.

Dart, Nakamura lock, bulldog and delta are traditional or widely shared designs. The other ten were made for this project and have only been flown in the simulator.

## Tests

```bash
node test/run.js
```

This checks that every design folds without losing paper, comes out symmetrical, and balances, on both Letter and A4. It also tries the extremes of the Build sliders, and plays some game flights to check that upgrades help and every flight ends.

## License

MIT. three.js is included under its own MIT license in `vendor/`. Inspired by [Fold 'N Fly](https://www.foldnfly.com), which has great instructions for many more planes.
