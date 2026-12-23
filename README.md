# Creaseworks

A paper airplane workshop in the browser. Watch planes fold themselves, invent your own, and throw them on other planets.

![Choosing a plane](docs/hangar.png)

## What you can do

- **Pick a plane.** Eight designs, sorted by how hard they are to fold, how far they fly, or how long they stay up.
- **Fold.** Follow each plane step by step in 3D, on a cutting mat with real half-inch or 1 cm squares. Print its crease pattern at full size.
- **Invent.** Grab a corner of a blank sheet and drag it. The paper folds where you put it. Shape the wings, see if it balances, and save it. You can also remix any existing design.
- **Fly.** Pull back and let go. Bend the tail, steer, or let it tune the throw for you. Fly on Earth, Mars, Titan, the Moon, Venus, a space station, or a world with your own gravity and air. There are nine challenges.
- **Logbook.** Write down your real throws and compare them with the simulator.

![Inventing a plane](docs/invent.png)
![A throw on Earth](docs/earth.png)
![A throw on Titan](docs/titan.png)

## Run it

Open `index.html` in a browser. There is nothing to install or build.

To put it online for free, go to the repository's Settings, then Pages, and deploy from the `main` branch.

## How it works

| File | What it does |
| --- | --- |
| `js/fold.js` | The folding engine. A sheet is a stack of polygons, and a fold lays one point on another. Only paper that is really attached moves. |
| `js/planes.js` | The designs, written as folds. Add your own here. |
| `js/aero.js` | Measures wing area, span and balance from the folded paper, then simulates the throw. |
| `js/stage.js` | Everything drawn in 3D, using [three.js](https://threejs.org). The paper grain, cutting mat and landscapes are all generated in code. |
| `js/app.js` | The screens, buttons and saved data. |

A design's flight comes from its folds. No plane has hand-typed flight stats.

The simulator uses standard thin-wing formulas, plus the shifting center of pressure that keeps flat paper wings stable (Li et al., *Journal of Fluid Mechanics*, 2022). It leaves out wind, wobbly folds and bad throws, and it has not been checked against measured flights. Expect the right behavior rather than exact distances.

Dart, Nakamura lock, bulldog and delta are traditional or widely shared designs. The other four were made for this project and have only been flown in the simulator.

## Tests

```bash
node test/run.js
```

This checks that every design folds without losing paper, comes out symmetrical, and balances, on both Letter and A4.

## License

MIT. three.js is included under its own MIT license in `vendor/`. Inspired by [Fold 'N Fly](https://www.foldnfly.com), which has great instructions for many more planes.
