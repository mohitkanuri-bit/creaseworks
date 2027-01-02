# Creaseworks

A fast paper airplane game and a workshop in the browser. Fling your plane off a pencil slingshot, race it low over the land, and see how far you get. Then fold and build planes of your own.

![A unicorn over the farm, heading for warm air](docs/play.jpg)

## Play

Press **Fly**, let go when the marker is in the green, and hang on. A throw lasts about a minute, and you go faster the farther you get.

- **Win planes.** There are 26, from a rubber duck at 400 ft to a phoenix at 30,000 ft, and you can win up to two in one throw. Each one floats at its mark, waiting for you to reach it, and each has its own power: loops, bubbles, fire breath, slow motion, a fountain, warps and more. The planes you fold and build yourself fly here too.
- **Rush.** Grab things and fly right past trees to fill the Rush bar. For six seconds you go faster, coins count double and the ground cannot stop you. Look for rows of four hoops, too: get them all for a boost and a full power button. And when a golden bird darts past, chase it. Catch it and a Rush starts at once.
- **Upgrade.** Coins buy eight upgrades with six to ten big steps each, sixteen things to stick on, trails, and six more places: Palm Islands, Dino Canyon, Safari Plains, Snowy Hills, Blossom Valley and Moon Camp. Every plane also earns up to three stars as it flies, and each star opens a new paint. The third one is gold.
- **Fly well.** Leaning turns the plane, and a steep lean costs height. Fast planes lift their noses and slow ones drop. Look for circling birds: they have found warm air, and it will carry you up. Skim the ground for coins, or hold the nose up at the end for a soft landing.
- **Look around.** There are 35 things to find, from a cow to a flying saucer. All five in one place win a special trail. Every place also has a bronze, a silver and a gold medal for distance, and there is a prize for winning gold in all seven. Three little goals are always waiting. Most throws bring a surprise, like coin rain or a warm day. On a long throw the sun goes down and the stars come out around you.

Winning every plane takes an hour or two, a minute at a time. If a new plane takes a while, a friendly wind starts to help. There are no timers, no daily streaks, no ads and nothing to pay for, and nothing is lost when you stop.

| | Steer | Puff of air | Power | Pause |
| --- | --- | --- | --- | --- |
| Mouse | Move, from wherever the mouse is. Rest it to fly straight | Click | Right-click | The pause button |
| Touch | Drag anywhere | Tap | The round button | The pause button |
| Keyboard | Arrow keys or WASD | Space | E | Esc |

C changes the view and R throws again.

![A pirate ship over the islands at sunset](docs/sunset.jpg)
![A bee in a rush over Blossom Valley](docs/rush.jpg)
![An owl riding warm air in Dino Canyon](docs/canyon.jpg)
![A flying saucer and a crystal tree on the moon](docs/moon.jpg)
![A paper crane over the cherry trees of Blossom Valley](docs/blossom.jpg)
![An owl over the zebras of Safari Plains at sunset](docs/safari.jpg)
![Planes to win](docs/planes.jpg)

## Fold, build and test

- **Fold to unlock.** There are fourteen paper designs, and the dart is free. Swipe the paper along each arrow and it snaps into place. Finish the last fold and the plane is yours.
- **Build.** Pick a starting shape, then move sliders for nose weight, wing sweep, tips and more. Every setting is a plane you could fold from one sheet. Choose a color, a paper design and a power. Planes you win add their powers to the list.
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
| `js/game.js` | The rules of the game: places, planes to win, powers, upgrades, goals and flight. It does no drawing, so it can be tested on its own. |
| `js/play.js` | The game's screens, controls, camera and rewards. |
| `js/sculpt.js` | Modeling tools: soft clay shapes, turned shapes, leaves, rocks and rounded boxes. |
| `js/models.js` | Recipes for everything in the game's world, from grass to the dragon. Add your own here. |
| `js/alive.js` | How each plane moves: flapping, swimming, rippling, flaps and tails, and what its skin looks like up close. |
| `js/toon.js` | Draws the game's world, with light and materials in the style of an animated film. |
| `js/sound.js` | Every sound and the music, made in code. |
| `js/worlds.js` | The realistic landscapes for test flights, all generated in code. |
| `js/stage.js` | The folding table, the paper planes and the test flights in 3D, using [three.js](https://threejs.org). |
| `js/app.js` | The screens, buttons and saved data. |

A design's flight comes from its folds. No folded plane has hand-typed flight stats, and the game starts from the same measurements. The planes you win are made up, and so are their numbers. Leaning, stalling, warm air and the cushion of air near the ground follow real flight, but in a friendlier form.

The test flight simulator uses standard thin-wing formulas, plus the shifting center of pressure that keeps flat paper wings stable (Li et al., *Journal of Fluid Mechanics*, 2022). It leaves out wind, wobbly folds and bad throws, and it has not been checked against measured flights. Expect the right behavior rather than exact distances.

Dart, Nakamura lock, bulldog and delta are traditional or widely shared designs. The other ten were made for this project and have only been flown in the simulator.

## Tests

```bash
node test/run.js
```

This checks that every design folds without losing paper, comes out symmetrical, and balances, on both Letter and A4. It also tries the extremes of the Build sliders. For the game, it plays throws in every place with every power, plane, upgrade and surprise. It checks that each throw ends, that every upgrade helps, that the last plane can be won, and that everything on the sticker list can be found.

## License

MIT. three.js is included under its own MIT license in `vendor/`. Inspired by [Fold 'N Fly](https://www.foldnfly.com), which has great instructions for many more planes.
