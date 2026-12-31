/* The game: places, planes to earn, upgrades, powers and flight. Nothing here
 * draws, so it can be tested on its own.
 *
 * World units are metres in a toy-sized world: x is forward from the
 * slingshot, y is up, z is to the right. */
(function (root) {
  const { sin, cos, abs, max, min, floor, sqrt, hypot, atan } = Math;
  const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hash = (a, b, c = 0) => { const s = sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - floor(s); };

  /* The shape of the land. Below 0 is water.
   * toon.js turns the text of these functions into graphics-card code, so they
   * may only use lines like these: let, decimals, sin, abs, max, floor, sqrt, mix, smoothstep. */
  const LAND = {
    farm: function (x, z) {
      let a = 4.4 * sin(x * 0.012 + 1.3 * sin(z * 0.008)) + 3.8 * sin(z * 0.015 + 1.6 * sin(x * 0.009 + 1.0));
      let b = 1.5 * sin((x + z) * 0.029) + 0.7 * sin(x * 0.051 - z * 0.043);
      return a + b + 4.6;
    },
    isles: function (x, z) {
      let a = sin(x * 0.0125 + 1.2 * sin(z * 0.009)) * sin(z * 0.0115 + 1.1 * sin(x * 0.008 + 0.5));
      let b = 0.22 * sin(x * 0.037 + z * 0.011) * sin(z * 0.041 - x * 0.013);
      return 15.0 * smoothstep(0.08, 0.95, a + b) - 2.6 + 0.5 * sin(x * 0.06) * sin(z * 0.05);
    },
    canyon: function (x, z) {
      let a = sin(x * 0.0115 + 1.1 * sin(z * 0.012)) + 0.7 * sin(z * 0.016 + 1.2 * sin(x * 0.009));
      let b = 0.8 * sin(x * 0.041 + z * 0.023) + 0.5 * sin(z * 0.057 - x * 0.031);
      return 2.6 + b + 13.0 * smoothstep(0.48, 0.66, a) + 9.0 * smoothstep(1.02, 1.18, a) - 4.6 * smoothstep(1.0, 1.35, 0.0 - a);
    },
    snow: function (x, z) {
      let a = 1.0 - abs(sin(x * 0.0085 + 0.9 * sin(z * 0.006)));
      let b = 1.0 - abs(sin(z * 0.0105 + 0.8 * sin(x * 0.007 + 2.0)));
      let c = 1.2 * sin(x * 0.033 + z * 0.021) + 0.8 * sin(z * 0.047 - x * 0.029);
      return 25.0 * a * a * b + 8.0 * b * b + c - 0.4;
    },
    safari: function (x, z) {
      let a = 5.0 + 2.4 * sin(x * 0.0085 + 1.1 * sin(z * 0.007)) + 2.0 * sin(z * 0.0105 + 1.5 * sin(x * 0.006 + 0.4)) + 0.4 * sin(x * 0.043 + z * 0.031);
      let k = sin(x * 0.0135 + 1.3 * sin(z * 0.009)) * sin(z * 0.0155 + 1.1 * sin(x * 0.010 + 1.0));
      return mix(max(a, 1.2) + 9.0 * smoothstep(0.80, 0.98, k), -2.8, smoothstep(0.42, 0.74, 0.0 - k));
    },
    blossom: function (x, z) {
      let a = 6.8 + 5.2 * sin(x * 0.0105 + 1.2 * sin(z * 0.009)) + 4.4 * sin(z * 0.0125 + 1.4 * sin(x * 0.0075 + 0.7));
      let s = floor(a / 2.6);
      let f = a / 2.6 - s;
      let t = mix(2.6 * (s + smoothstep(0.55, 0.95, f)), a, 0.25) + 0.35 * sin(x * 0.05 + z * 0.03);
      let r = abs(sin(z * 0.0105 - 0.42 * sin(x * 0.0095 + 0.6) - 0.15 * sin(x * 0.023)));
      return mix(-3.6, max(t, 1.0), smoothstep(0.05, 0.36, r));
    },
    moon: function (x, z) {
      let i = floor(x / 74.0 + 0.5);
      let j = floor(z / 74.0 + 0.5);
      let u = x / 74.0 - i + 0.16 * sin(i * 2.4 + j * 3.7);
      let v = z / 74.0 - j + 0.16 * sin(i * 4.1 - j * 1.9);
      let d = sqrt(u * u + v * v) * (4.0 + 1.4 * sin(i * 1.7 + j * 2.9));
      let c = 2.6 * smoothstep(0.55, 1.0, d) * (1.0 - smoothstep(1.0, 1.7, d)) - 4.0 * (1.0 - smoothstep(0.1, 1.0, d));
      return c + 6.5 + 2.6 * sin(x * 0.013 + 1.1 * sin(z * 0.01)) + 1.8 * sin(z * 0.021);
    },
  };

  /* Every place has five things to find. Finding one puts it in the sticker book.
   * pay is how much more coins are worth there. */
  const PLACES = [
    { id: 'farm', name: 'Sunny Farm', cost: 0, g: 1, pay: 1, spots: ['windmill', 'cow', 'barn', 'balloon', 'scarecrow'] },
    { id: 'isles', name: 'Palm Islands', cost: 500, g: 1, pay: 1.25, spots: ['lighthouse', 'sailboat', 'whale', 'castle', 'chest'] },
    { id: 'canyon', name: 'Dino Canyon', cost: 2500, g: 1, pay: 1.5, spots: ['dino', 'arch', 'train', 'camp', 'cowboy'] },
    { id: 'safari', name: 'Safari Plains', cost: 5000, g: 1, pay: 1.6, spots: ['elephant', 'giraffe', 'lion', 'hippo', 'jeep'] },
    { id: 'snow', name: 'Snowy Hills', cost: 9000, g: 1, pay: 1.75, spots: ['snowman', 'penguin', 'igloo', 'cabin', 'lights'] },
    { id: 'blossom', name: 'Blossom Valley', cost: 16000, g: 1, pay: 1.9, spots: ['gate', 'koi', 'panda', 'streamers', 'pagoda'] },
    { id: 'moon', name: 'Moon Camp', cost: 25000, g: 0.55, pay: 2, spots: ['rocket', 'rover', 'astronaut', 'saucer', 'base'] },
  ];
  const SPOTS = { windmill: 'Windmill', cow: 'Cow', barn: 'Red barn', balloon: 'Hot-air balloon', scarecrow: 'Scarecrow', lighthouse: 'Lighthouse', sailboat: 'Sailboat', whale: 'Whale', castle: 'Sandcastle', chest: 'Treasure', dino: 'Dinosaur', arch: 'Rock arch', train: 'Steam train', camp: 'Campfire', cowboy: 'Cowboy cactus', elephant: 'Elephants', giraffe: 'Giraffe', lion: 'Lion', hippo: 'Hippos', jeep: 'Safari jeep', snowman: 'Snowman', penguin: 'Penguin', igloo: 'Igloo', cabin: 'Cozy cabin', lights: 'Twinkle tree', gate: 'Red gate', koi: 'Golden koi', panda: 'Pandas', streamers: 'Fish kites', pagoda: 'Pagoda', rocket: 'Rocket', rover: 'Rover', astronaut: 'Astronaut', saucer: 'Flying saucer', base: 'Moon base' };
  const WHERE = { sailboat: 'sea', whale: 'sea', koi: 'sea', hippo: 'sea', balloon: 'sky', saucer: 'sky' };

  /* One big move for each plane. dur is in seconds. */
  const POWERS = {
    zoom: { name: 'Zoom', dur: 1.5, text: 'A big burst of speed.' },
    lift: { name: 'Lift off', dur: 1.5, text: 'Shoots straight up.' },
    loop: { name: 'Loop', dur: 1.3, text: 'A loop that showers coins.' },
    magnet: { name: 'Coin pull', dur: 8, text: 'Pulls in coins, and each one speeds you up.' },
    flutter: { name: 'Flutter', dur: 5, text: 'Flaps its wings to climb.' },
    bubble: { name: 'Bubble', dur: 9, text: 'Bounces off the ground without slowing.' },
    boing: { name: 'Boing', dur: 14, text: 'Your next three bounces are huge.' },
    balloon: { name: 'Balloon', dur: 4.5, text: 'A balloon carries you up.' },
    surf: { name: 'Surf', dur: 5, text: 'Skims along the ground, then leaps.' },
    flock: { name: 'Flock', dur: 10, text: 'Little friends hold you up and collect coins.' },
    rainbow: { name: 'Rainbow', dur: 10, text: 'Ride a rainbow. Coins count three times.' },
    rocket: { name: 'Rocket', dur: 2.8, text: 'A long, loud push.' },
    slow: { name: 'Slow-mo', dur: 5, text: 'Time slows down and you float.' },
    warp: { name: 'Warp', dur: 0.6, text: 'Jumps to the next frame.' },
    fire: { name: 'Fire breath', dur: 6, text: 'Flies on flames and turns balloons into coins.' },
    lucky: { name: 'Good luck', dur: 1, text: 'Makes a present appear ahead.' },
    gust: { name: 'Gust', dur: 4, text: 'A big wind carries you along.' },
    leap: { name: 'Leap', dur: 2.6, text: 'Dives, then leaps out high.' },
    hover: { name: 'Hover', dur: 5, text: 'Climbs slowly and never drops.' },
    soar: { name: 'Soar', dur: 9, text: 'Finds warm air wherever it goes.' },
    magic: { name: 'Magic path', dur: 7, text: 'Lays a path of coins ahead.' },
    drift: { name: 'Drift', dur: 9, text: 'Floats along without sinking.' },
    turbo: { name: 'Turbo', dur: 3.6, text: 'Three quick boosts.' },
    spout: { name: 'Spout', dur: 3.2, text: 'Rides a fountain into the sky.' },
    rise: { name: 'Rise again', dur: 2.6, text: 'Shoots up in flames and refills your puffs.' },
  };
  const POWER_OF = { dart: 'zoom', delta: 'lift', tumbler: 'loop', arrow: 'magnet', moth: 'flutter', lock: 'bubble', bulldog: 'boing', floater: 'balloon', manta: 'surf', kestrel: 'flock', swift: 'rainbow', racer: 'rocket', ray: 'slow', needle: 'warp' };

  /* Planes you earn with one long throw. The marks are round numbers in feet.
   * fast, float, turn and tough are multipliers, and long stretches the power. */
  const FT = 0.3048, PRIZES = [
    ['duck', 'Rubber duck', 400, 'boing', 1.05, 1.26, 1.1, 1.08, 1.2],
    ['biplane', 'Biplane', 1500, 'loop', 1.09, 1.85, 1.15, 1.29, 1.2],
    ['ladybug', 'Ladybug', 3000, 'lucky', 1.12, 1.35, 1.3, 1.44, 1],
    ['kite', 'Kite', 5000, 'gust', 1.15, 1.05, 1.2, 1.58, 1.2],
    ['butterfly', 'Butterfly', 7500, 'flutter', 1.18, 1.75, 1.3, 1.7, 1.2],
    ['seaplane', 'Seaplane', 10000, 'bubble', 1.25, 1.97, 1.1, 1.83, 1.2],
    ['bee', 'Bumblebee', 13000, 'magnet', 1.28, 1.78, 1.4, 1.94, 1.2],
    ['toucan', 'Toucan', 16500, 'flock', 1.34, 1.36, 1.25, 2.06, 1.2],
    ['fish', 'Flying fish', 20000, 'leap', 1.41, 1.34, 1.2, 2.17, 1.2],
    ['shark', 'Sky shark', 23000, 'surf', 1.49, 1.27, 1.1, 2.27, 1.3],
    ['copter', 'Helicopter', 26000, 'hover', 1.48, 2.0, 1.35, 2.38, 1.2],
    ['crane', 'Paper crane', 29000, 'drift', 1.56, 1.52, 1.2, 2.48, 1.2],
    ['owl', 'Owl', 32000, 'soar', 1.61, 1.34, 1.3, 2.58, 1.2],
    ['jet', 'Jet', 35000, 'zoom', 1.81, 1.38, 1.15, 2.68, 1.5],
    ['carpet', 'Magic carpet', 37800, 'magic', 1.74, 1.56, 1.35, 2.78, 1.3],
    ['bat', 'Night bat', 40600, 'slow', 1.81, 2.38, 1.4, 2.87, 1.4],
    ['pirate', 'Pirate ship', 43500, 'balloon', 1.89, 2.32, 1.15, 2.97, 1.5],
    ['ptero', 'Pterodactyl', 46500, 'lift', 1.95, 2.12, 1.25, 3.06, 1.4],
    ['shuttle', 'Space shuttle', 49500, 'rocket', 2.14, 1.47, 1.1, 3.16, 1.4],
    ['airship', 'Airship', 52500, 'drift', 2.03, 1.9, 1.1, 3.25, 1.6],
    ['dragon', 'Dragon', 55500, 'fire', 2.16, 1.65, 1.25, 3.34, 1.4],
    ['robot', 'Robot', 58500, 'turbo', 2.27, 1.61, 1.3, 3.43, 1.3],
    ['unicorn', 'Unicorn', 61500, 'rainbow', 2.29, 1.9, 1.35, 3.52, 1.5],
    ['ufo', 'Saucer', 64500, 'warp', 2.36, 2.5, 1.6, 3.61, 1],
    ['cloudwhale', 'Cloud whale', 68000, 'spout', 2.4, 2.15, 1.2, 3.69, 1.4],
    ['phoenix', 'Phoenix', 72000, 'rise', 2.56, 2.11, 1.4, 3.78, 1.4],
  ].map(([id, name, feet, power, fast, float, turn, tough, long]) => ({ id, name, at: feet * FT, power, fast, float, turn, tough, long }));

  /* Every plane earns stars for the distance it flies, over all its throws.
   * Each star makes that plane a little better. */
  const STARS = [3000, 15000, 60000], starsOf = m => STARS.filter(s => m >= s).length;

  /* Each star also opens a new paint for that plane: two colors, and then gold. */
  const PAINT = { duck: 'sky berry', biplane: 'sky mint', ladybug: 'plum mint', kite: 'berry sky', butterfly: 'peach mint', seaplane: 'mint berry', bee: 'berry sky', toucan: 'berry lime', fish: 'peach plum', shark: 'berry mint', copter: 'sky plum', crane: 'berry sky', owl: 'sky plum', jet: 'mint plum', carpet: 'sky mint', bat: 'peach mint', pirate: 'plum mint', ptero: 'mint berry', shuttle: 'sky berry', airship: 'mint plum', dragon: 'berry sky', robot: 'lime berry', unicorn: 'peach sky', ufo: 'lime berry', cloudwhale: 'berry plum', phoenix: 'sky plum' };
  const paintsOf = id => PAINT[id] ? [...PAINT[id].split(' '), 'gold'] : [];

  /* The workshop: every one of these has many small steps. */
  const UPS = [
    { id: 'arm', name: 'Throwing arm', text: 'Throw harder.', cost: 15, grow: 1.5, max: 20 },
    { id: 'paper', name: 'Stronger paper', text: 'Fly longer before the paper gets tired.', cost: 20, grow: 1.52, max: 20 },
    { id: 'wings', name: 'Smoother wings', text: 'Sink more slowly.', cost: 25, grow: 1.62, max: 15 },
    { id: 'puff', name: 'Puffs', text: 'Stronger puffs, and more of them.', cost: 30, grow: 1.64, max: 15 },
    { id: 'power', name: 'Power', text: 'Your power lasts longer and comes back sooner.', cost: 40, grow: 1.66, max: 15 },
    { id: 'bounce', name: 'Bounce', text: 'Keep more speed when you touch the ground.', cost: 30, grow: 1.7, max: 12 },
    { id: 'coins', name: 'Coin value', text: 'Every coin is worth more.', cost: 35, grow: 1.75, max: 15 },
    { id: 'luck', name: 'Luck', text: 'More presents, with better things inside.', cost: 50, grow: 1.85, max: 12 },
  ];
  const upCost = (id, lv) => { const u = UPS.find(q => q.id === id), v = u.cost * u.grow ** lv, r = v < 200 ? 5 : v < 2000 ? 10 : 100; return Math.round(v / r) * r; };

  /* Things you stick on your plane. Three fit at first. */
  const GEAR = [
    { id: 'clip', name: 'Paper clip', cost: 60, text: 'A heavy nose. Holds its speed.' },
    { id: 'straws', name: 'Straw rockets', cost: 120, text: 'Three extra puffs.' },
    { id: 'spring', name: 'Paper spring', cost: 200, text: 'Bounces keep you going.' },
    { id: 'magnet', name: 'Magnet', cost: 320, text: 'Coins jump to you.' },
    { id: 'skis', name: 'Craft-stick skis', cost: 450, text: 'Slide a long way after you land.' },
    { id: 'fan', name: 'Paper fan', cost: 650, text: 'Puffs push much harder.' },
    { id: 'tail', name: 'Kite tail', cost: 900, text: 'Turns quicker.' },
    { id: 'wings', name: 'Bigger wings', cost: 1300, text: 'Glides a lot farther.' },
    { id: 'bow', name: 'Gift bow', cost: 1900, text: 'Twice as many presents.' },
    { id: 'sail', name: 'Silk sail', cost: 2700, text: 'Warm air lifts you twice as fast.' },
    { id: 'prop', name: 'Propeller', cost: 4000, text: 'Always pushing you along.' },
    { id: 'battery', name: 'Battery', cost: 5500, text: 'Your power refills twice as fast.' },
    { id: 'helper', name: 'Party balloon', cost: 7500, text: 'Holds you up when you are slow.' },
    { id: 'jar', name: 'Piggy bank', cost: 10000, text: 'Half as many coins again when you land.' },
    { id: 'band', name: 'Rubber band', cost: 14000, text: 'Flings you once more when you stop.' },
    { id: 'charm', name: 'Lucky star', cost: 20000, text: 'Every coin counts double.' },
  ];
  const SLOTS = 3, SLOT_COST = [3000, 18000]; // room for a fourth and a fifth

  /* Every throw from the third on comes with its own surprise. */
  const TWISTS = [
    { id: 'rain', name: 'Coin rain', text: 'Coins, coins and more coins.' },
    { id: 'party', name: 'Balloon party', text: 'There are balloons everywhere.' },
    { id: 'shrooms', name: 'Mushroom field', text: 'Bounce, bounce, bounce.' },
    { id: 'gifts', name: 'Present day', text: 'Look out for falling presents.' },
    { id: 'light', name: 'Feather day', text: 'Everything floats a little longer.' },
    { id: 'wind', name: 'Tailwind', text: 'A friendly push from behind.' },
    { id: 'gold', name: 'Golden frames', text: 'Frames are worth three times as much.' },
    { id: 'warm', name: 'Warm day', text: 'Rising air everywhere.' },
  ];
  /* What a present can hold, and how often. */
  const GIFTS = [['jackpot', 0.27, 'Jackpot!'], ['fountain', 0.22, 'Coin swirl!'], ['giant', 0.19, 'Giant plane!'], ['puffs', 0.14, 'Three more puffs!'], ['gale', 0.18, 'Super speed!']];

  /* Little goals. Three at a time, and a new one takes the place of each you finish.
   * They wait for you: nothing runs out and nothing is lost. */
  const TASKS = {
    coin: { n: 25, say: n => `Grab ${n} coins` },
    frame: { n: 3, say: n => `Fly through ${n} frames` },
    pop: { n: 2, say: n => `Pop ${n} bunches of balloons` },
    boing: { n: 2, say: n => `Bounce on ${n} mushrooms` },
    gift: { n: 1, say: n => n > 1 ? `Open ${n} presents in the air` : 'Open a present in the air' },
    power: { n: 2, say: n => `Use your power ${n} times` },
    spot: { n: 2, say: n => `Fly past ${n} landmarks` },
    warm: { n: 2, say: n => `Ride warm air ${n} times` },
    skim: { n: 12, say: n => `Skim the ground for ${n} coins` },
    soft: { n: 1, say: n => n > 1 ? `Make ${n} soft landings` : 'Make a soft landing' },
    combo: { once: true, n: 10, say: n => `Get a combo of ${n}` },
    high: { once: true, n: 80, say: (n, len) => `Fly ${len(n)} high` },
    far: { once: true, say: (n, len) => `Throw ${len(n)}` },
  };
  const TOP = 11; // goals stop growing here
  function newTask(done, taken, best, rnd = Math.random) {
    const lv = min(TOP, floor(done / 5)), kinds = Object.keys(TASKS).filter(k => !taken.includes(k) && (k !== 'far' || best > 150) && (done > 2 || ['coin', 'frame', 'pop', 'boing', 'power'].includes(k))), k = kinds[floor(rnd() * kinds.length)], T = TASKS[k];
    const n = k === 'far' ? max(4, Math.round(best * (0.45 + 0.3 * rnd()) / FT / 50)) * 50 * FT : k === 'high' ? Math.round((80 + 22 * lv) / 10) * 10 * FT : k === 'combo' ? 10 + 5 * lv : k === 'soft' ? 1 + floor(lv / 3) : Math.round(T.n * (1 + 0.75 * lv) / (T.n > 9 ? 5 : 1)) * (T.n > 9 ? 5 : 1);
    return { k, n, have: 0, pay: Math.round(12 * 1.42 ** lv / 5 + 1) * 5 };
  }
  /* Move the little goals along, and say which ones were just finished. */
  function track(tasks, run) {
    const told = run.told, now = { combo: run.topCombo, high: run.top, far: dist(run) }, out = [];
    for (const t of tasks) { if (t.done) continue; t.have = min(t.n, TASKS[t.k].once ? max(t.have, now[t.k]) : t.have + (run.tally[t.k] || 0) - (told[t.k] || 0)); if (t.have >= t.n) { t.done = true; out.push(t); } }
    run.told = { ...run.tally }; return out;
  }

  const TRAILS = [
    { id: 'plain', name: 'Wind', cost: 0 }, { id: 'rainbow', name: 'Rainbow', cost: 150 }, { id: 'bubbles', name: 'Bubbles', cost: 200 }, { id: 'stars', name: 'Stars', cost: 400 },
    { id: 'flowers', name: 'Petals', cost: 600 }, { id: 'confetti', name: 'Confetti', cost: 900 }, { id: 'hearts', name: 'Hearts', cost: 1400 }, { id: 'smoke', name: 'Airshow', cost: 2000 },
    // these are not for sale: find all five stickers in their place
    { id: 'flutter', name: 'Butterflies', page: 'farm' }, { id: 'spray', name: 'Sea spray', page: 'isles' }, { id: 'dust', name: 'Desert dust', page: 'canyon' }, { id: 'fireflies', name: 'Fireflies', page: 'safari' },
    { id: 'flakes', name: 'Snowflakes', page: 'snow' }, { id: 'lanterns', name: 'Lanterns', page: 'blossom' }, { id: 'stardust', name: 'Stardust', page: 'moon' },
  ];

  const height = (place, x, z) => LAND[place.id](x, z), floorAt = (place, x, z) => max(0, height(place, x, z));

  /* Somewhere pleasant to throw from: a rise with open ground ahead. */
  const homes = {};
  function home(place) {
    if (homes[place.id]) return homes[place.id];
    let best = null, top = -1e9;
    for (let x = -400; x <= 400; x += 16) for (let z = -400; z <= 400; z += 16) {
      const h = height(place, x, z); if (h < 2.5) continue;
      let ahead = 0; for (let d = 30; d <= 240; d += 30) ahead = max(ahead, height(place, x + d, z) - h + d * 0.02);
      const slope = hypot(height(place, x + 4, z) - h, height(place, x, z + 4) - h) / 4, s = min(h, 12) - max(0, ahead) * 2.5 - slope * 30 - hypot(x, z) * 0.004;
      if (s > top) { top = s; best = { x, z, y: h }; }
    }
    return homes[place.id] = best;
  }

  /* The things to find are scattered on a coarse grid, for ever. */
  const CELL = 150, kept = new Map();
  function spotIn(place, cx, cz) {
    const key = `${place.id}|${cx}|${cz}`; if (kept.has(key)) return kept.get(key);
    if (kept.size > 600) kept.clear();
    const kind = place.spots[(((cx + 2 * cz) % 5) + 5) % 5], where = WHERE[kind] || 'land', H = home(place); let out = null;
    for (let k = 0; k < 22 && !out; k++) {
      const x = (cx + 0.12 + 0.76 * hash(cx, cz, k)) * CELL, z = (cz + 0.12 + 0.76 * hash(cz, cx, k + 40)) * CELL, h = height(place, x, z);
      const slope = hypot(height(place, x + 5, z) - h, height(place, x, z + 5) - h) / 5;
      if (hypot(x - H.x, z - H.z) < 26 || (where === 'land' && x > H.x && x < H.x + 70 && abs(z - H.z) < 14)) continue;
      if (where === 'sea' ? h < -1.4 : where === 'sky' ? true : h > 0.8 && slope < 0.2) out = { key, kind, x, z, y: where === 'sea' ? 0 : where === 'sky' ? max(0, h) + 22 + 12 * hash(cx, cz, 9) : h, turn: hash(cx, cz, 5) * 6.283 };
    }
    kept.set(key, out);
    return out;
  }
  function spotsNear(place, x, z, R) {
    const out = []; for (let i = floor((x - R) / CELL); i <= floor((x + R) / CELL); i++) for (let j = floor((z - R) / CELL); j <= floor((z + R) / CELL); j++) { const s = spotIn(place, i, j); if (s && hypot(s.x - x, s.z - z) < R) out.push(s); }
    return out;
  }

  /* Turn a plane, your upgrades and some add-ons into flying numbers.
   * looks: fast, float, turn and tough, about 1 each. up: levels of each upgrade. */
  // tough is how many meters the paper goes before it drags twice as much. Every upgrade helps it a little.
  function craft(looks, { up = {}, gear = [], power = 'zoom', long = 1, stars = 0 } = {}) {
    const on = id => gear.includes(id), lv = id => up[id] || 0;
    return {
      v0: (18 + 2.4 * lv('arm')) * (0.85 + 0.15 * looks.fast), vg: 13.5 * looks.fast * (on('clip') ? 1.15 : 1) * (1 + 0.012 * lv('arm')), ratio: 6 * looks.float * (on('wings') ? 1.25 : 1) * (1 + 0.036 * lv('wings')), turn: looks.turn * (on('tail') ? 1.4 : 1),
      tough: 1500 * 1.06 ** lv('paper') * ((looks.tough || 1) * (1 + 0.012 * lv('arm')) * (1 + 0.02 * lv('wings')) * (1 + 0.016 * lv('puff')) * (1 + 0.02 * lv('power')) * (1 + 0.022 * lv('bounce')) * ['clip', 'spring', 'skis', 'sail', 'battery', 'helper'].reduce((a, id) => a * (on(id) ? 1.05 : 1), 1) * (on('wings') ? 1.08 : 1) * (1 + 0.05 * stars)) ** 0.2,
      puffs: 2 + floor(lv('puff') / 3) + (on('straws') ? 3 : 0), blow: (1 + 0.07 * lv('puff')) * (on('fan') ? 1.6 : 1), keep: 1 - 0.27 * 0.87 ** lv('bounce') * (on('spring') ? 0.5 : 1) * (on('skis') ? 0.55 : 1), reach: on('magnet') ? 7.5 : 2.3, push: on('prop') ? 1.9 : 0,
      fill: (on('battery') ? 2 : 1) * (1 + 0.06 * lv('power')), long: long * (1 + 0.04 * lv('power')), hold: on('helper') ? 1 : 0, worth: (1 + 0.18 * lv('coins')) * (on('charm') ? 2 : 1) * (1 + 0.05 * stars), luck: lv('luck'), bow: on('bow') ? 1 : 0, rise: on('sail') ? 2 : 1, slip: on('skis') ? 1 : 0, jar: on('jar') ? 1.5 : 1, band: on('band') ? 1 : 0, power,
    };
  }

  const rng = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  /* One long throw. power is how well it was let go, 0 to 1. */
  function start(place, c, power = 1, seed = 0.5, twist = '') {
    const H = home(place);
    return {
      place, c, twist, worth: c.worth * place.pay, combo: 0, comboT: 0, topCombo: 0, tally: {}, told: {}, big: 0, marks: [], t: 0, x: H.x, y: H.y + 5.4, z: H.z, x0: H.x, v: c.v0 * (0.72 + 0.28 * power), yaw: 0, th: 0.5, roll: 0, sx: 0, sy: 0, aoa: 0, stall: 0, warm: 0, low: 0,
      puffs: c.puffs, puffing: 0, charge: 1, pow: null, left: 0, coins: [], frames: [], toys: [], got: 0, caught: 0, bounces: 0, top: 0, events: [], met: new Set(), next: H.x + 45, order: floor(seed * 6), slide: false, flung: false, wait: 0, miles: 0, mile: 1609.344, done: false, r: rng(floor(seed * 2e9) + 7),
    };
  }
  const say = (run, type, more) => run.events.push({ type, x: run.x, y: run.y, z: run.z, ...more });

  /* Everything you touch adds to a combo that fades after a moment. Big ones pay. */
  const COMBO = 3.2, STEPS = [8, 16, 28, 42, 60, 80, 100, 130, 160, 200];
  function hit(run, kind) {
    run.tally[kind] = (run.tally[kind] || 0) + 1; run.combo++; run.comboT = COMBO; run.topCombo = max(run.topCombo, run.combo);
    const i = STEPS.indexOf(run.combo); if (i < 0) return; const n = [4, 8, 14, 20, 30][min(i, 4)] * run.worth; run.got += n; run.charge = min(1, run.charge + 0.3); say(run, 'combo', { n, level: i, count: run.combo });
  }
  function open(run, k, worth) {
    let q = run.r(), g = GIFTS[0]; for (const o of GIFTS) { if ((q -= o[1]) <= 0) { g = o; break; } } const id = g[0], { r } = run; let n = 0;
    if (id === 'jackpot') run.got += n = (12 + floor(r() * 3) * 6) * worth * (1 + 0.12 * run.c.luck);
    if (id === 'fountain') for (let i = 0; i < 16; i++) { const a = 9 + i * 2.5, s = i * 0.75, x = run.x + cos(run.yaw) * a - sin(run.yaw) * cos(s) * 1.7, z = run.z + sin(run.yaw) * a + cos(run.yaw) * cos(s) * 1.7; run.coins.push({ x, z, y: max(floorAt(run.place, x, z) + 1.6, run.y + sin(max(-0.12, run.th)) * a * 0.7 + sin(s) * 1.7), got: 0 }); }
    if (id === 'giant') run.big = 8 + 0.5 * run.c.luck; if (id === 'puffs') run.puffs += 3; if (id === 'gale') { run.v += 11 + 0.8 * run.c.luck; run.th = max(run.th, 0.2); }
    say(run, 'gift', { id, n, text: g[2], x: k.x, y: k.y, z: k.z });
  }

  /* Something fun every few moments, near where you are heading. The faster you
   * fly the more it is spread out. */
  function ahead(run) {
    const { r, place, c } = run, W = run.twist;
    while (run.next < run.x + 200) {
      const x = run.next, d = x - run.x, z = run.z + Math.tan(run.yaw) * d * 0.45 + (r() - 0.5) * 16, g = floorAt(place, x, z), up = max(2.6, run.y - floorAt(place, run.x, run.z));
      const climb = min(30, run.v * run.v / (2 * 9.8 * place.g) * 0.4) * smoothstep(0, 150, d), y = g + clamp(up * 0.9 + climb + (r() - 0.45) * 12 - d * 0.06, 2.6, 85), kind = run.order++ % 7, wide = 1 + max(0, run.v - 20) * 0.02;
      if (W === 'rain') arc(run, x + 8, max(g + 2, y + 9 * (r() - 0.6)), z + (r() < 0.5 ? -6 : 6), 7, 0, r());
      if (W === 'party' && kind !== 5) run.toys.push({ kind: 'balloons', x: x + 6, y: max(g + 3, y + (r() - 0.5) * 12), z: z + (r() - 0.5) * 16, got: 0 });
      if (W === 'shrooms' && kind !== 3) { const Z = z + (r() - 0.5) * 18; run.toys.push({ kind: 'shroom', x: x + 9, y: floorAt(place, x + 9, Z), z: Z, got: 0 }); }
      if (kind === 0 || kind === 2 || kind === 4) arc(run, x, y, z, 5 + floor(r() * 4), (r() - 0.5) * 0.5, r());
      else if (kind === 1) run.frames.push({ x, y, z, yaw: run.yaw * 0.5, got: 0 });
      else if (kind === 3) { run.toys.push({ kind: 'shroom', x, y: g, z, got: 0 }); if (r() < 0.6) { const x2 = x + 16, z2 = z + (r() - 0.5) * 16; run.toys.push({ kind: 'shroom', x: x2, y: floorAt(place, x2, z2), z: z2, got: 0 }); } }
      else if (kind === 5) { const q = r(); run.toys.push({ kind: W === 'gifts' || !run.gifted || q < 0.3 + 0.035 * c.luck ? 'gift' : q < 0.78 ? 'balloons' : 'star', x, y, z, got: 0 }); run.gifted = true; }
      else if (W === 'warm' || r() < 0.7) warmth(run, x + 10, z + (r() - 0.5) * 26);
      if (W === 'warm' && kind === 3) warmth(run, x + 24, z + (r() - 0.5) * 30);
      if (((W === 'gifts' && kind === 2) || (c.bow && kind === 6))) run.toys.push({ kind: 'gift', x: x + 14, y: max(g + 4, y + 3), z: z + (r() - 0.5) * 14, got: 0 });
      run.next += (27 + r() * 15) * wide;
    }
  }
  /* A tall column of warm air. Fly into it and it lifts you, the way gliders climb. */
  const warmth = (run, x, z) => run.toys.push({ kind: 'warm', x, z, y: floorAt(run.place, x, z), R: 13, tall: 62, got: 0 });
  function arc(run, x, y, z, n, yaw, shape) {
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), a = i * 2.6, X = x + cos(yaw) * a, Z = z + sin(yaw) * a, up = shape < 0.5 ? 6 * u * (1 - u) : (shape - 0.7) * 6 * u;
      run.coins.push({ x: X, y: max(floorAt(run.place, X, Z) + 1.6, y + up), z: Z, got: 0 });
    }
  }
  const target = run => run.frames.find(f => !f.got && f.x > run.x - 4);

  /* stick: { x: right, y: up }, each -1 to 1. */
  function step(run, stick, dt) {
    if (run.done) return;
    const slowly = run.pow && run.pow.id === 'slow' ? 0.5 : 1;
    for (let left = min(dt, 0.15); left > 1e-6 && !run.done; left -= 1 / 90) tick(run, stick, min(left, 1 / 90) * slowly, min(left, 1 / 90));
    ahead(run); if (dist(run) >= (run.miles + 1) * run.mile) { run.miles++; const n = 10 * run.worth; run.got += n; say(run, 'mile', { n, count: run.miles }); } for (const m of run.marks) if (!m.hit && run.x - run.x0 >= m.at) { m.hit = true; say(run, 'mark', { id: m.id }); }
    const far = k => (k.x - run.x) * cos(run.yaw) + (k.z - run.z) * sin(run.yaw) < -30;
    if (run.coins.length > 60) run.coins = run.coins.filter(k => k.got < 1 && !far(k));
    if (run.toys.length > 26) run.toys = run.toys.filter(k => k.got < 1 && !far(k));
    if (run.frames.length > 12) run.frames = run.frames.filter(k => k.got < 1 && !far(k));
  }

  const WIDE = 0.85; // how far off straight ahead a plane can point
  function tick(run, stick, dt, real) {
    const { c, place } = run, g = 9.8 * place.g * (run.twist === 'light' ? 0.86 : 1), s = sqrt(place.g), vs = 9.5 * s * (c.hold ? 0.75 : 1), old = wear(run);
    run.t += dt; run.wait = max(0, run.wait - dt); run.big = max(0, run.big - real); if (run.combo && (run.comboT -= real) <= 0) run.combo = 0;
    run.sx += (clamp(stick.x, -1, 1) - run.sx) * min(1, dt * 7); run.sy += (clamp(stick.y, -1, 1) - run.sy) * min(1, dt * 7);
    if (run.pow) { run.pow.t += real; if (run.pow.t >= run.pow.dur || (run.pow.id === 'boing' && run.left < 1)) endPower(run); } else run.charge = min(1, run.charge + real * c.fill / 16 / min(6, old));
    if (run.slide) return slide(run, dt);
    const P = run.pow ? run.pow.id : '', under = floorAt(place, run.x, run.z), air = run.y - under - 0.5;

    // Turning: you lean, and the lean turns you, so a level plane always flies straight. Fast planes turn wider, and
    // a steep lean costs height. Near the widest heading the lean eases off, and with no hands it curves gently home.
    const bite = 11 / clamp(run.v, 13, 30) * c.turn, room = clamp((WIDE - run.yaw * Math.sign(run.sx)) / 0.4, 0, 1);
    const lean = run.sx * 0.95 * room - atan(run.yaw * 0.26 / bite) * (1 - min(1, abs(run.sx) * 1.5));
    run.roll += (lean - run.roll) * min(1, dt * 4.6 * c.turn); run.yaw += Math.tan(clamp(run.roll, -1.1, 1.1)) * bite * dt;

    // Climbing and diving. Left alone, a fast plane lifts its nose and a slow one drops it, like the real thing.
    const glide = -min(0.4, old / c.ratio) - 0.15 * (1 / cos(run.roll) - 1), ease = run.v / (c.vg * s), rest = 1 - min(1, abs(run.sy) * 1.6);
    let want = run.sy > 0 ? mix(glide, 0.72, run.sy) : mix(glide, -0.95, -run.sy), G = g; want += rest * clamp((ease - 1.3) * 0.3, 0, 0.34) / old;
    run.stall = 1 - smoothstep(vs * 0.75, vs * 1.35, run.v); want = mix(want, air < 3.5 && run.sy > 0.1 ? -0.1 : -0.6, run.stall); // close to the ground you can hold the nose up for a soft landing
    if (c.hold && run.v < 15 * s) G = g * 0.55;
    if (run.sy < 0) want = max(want, min(glide, -0.1 - max(0, air) * 0.055)); // close to the ground a dive rounds itself out
    if (P === 'lift' || P === 'rise') want = 1.15; else if (P === 'flutter') want = max(want, 0.3 + run.sy * 0.2); else if (P === 'rocket' || P === 'fire' || P === 'gust' || P === 'turbo') want = max(want, 0.12 + run.sy * 0.4); else if (P === 'balloon' || P === 'hover' || P === 'spout') want = run.sy * 0.3; else if (P === 'drift') want = max(want, run.sy * 0.35); else if (P === 'leap') want = run.pow.t < run.pow.dur * 0.35 && air > 3 ? -0.9 : 1.0;
    if (P === 'loop') run.th += 6.283 / 1.3 * dt; else run.th += (want - run.th) * min(1, dt * 2.8 * clamp(run.v / (vs * 1.5), 0.55, 1.2) * (P === 'lift' || P === 'leap' || P === 'rise' ? 2.4 : 1));
    run.aoa += (clamp(0.26 * (vs / max(run.v, 4)) ** 2 + max(0, run.sy) * 0.05, 0, 0.3) * (P === 'loop' ? 0 : 1) - run.aoa) * min(1, dt * 5); // a slow wing has to point its nose up to hold the same path

    // Speed. Near the ground the air under the wings makes a cushion, so there is less drag.
    const drag = g / c.ratio * old * (0.55 + 0.45 * ease ** 1.15) * mix(0.62, 1, clamp(air / 4, 0, 1)) * (c.hold && run.v < 15 * s ? 0.7 : 1);
    let push = (c.push + (run.twist === 'wind' ? 0.7 : 0)) * (run.v < 34 * s ? 1 : 0.3) / old; const k = s * (0.8 + 0.2 * c.vg / 13.5) / old ** 0.6; // everything helps less when the paper is tired
    if (P === 'zoom') push += 15 * k; if (P === 'rocket') push += 14 * k; if (P === 'lift' || P === 'rise') push += 17 * k; if (P === 'fire') push += 6 * k; if (P === 'surf') push += 6.5 * k; if (P === 'rainbow') push += 3.2 * k; if (P === 'gust') push += 7 * k; if (P === 'leap') push += 11 * k; if (P === 'magic') push += 2.6 * k; if (P === 'turbo') push += run.pow.t % 1.2 < 0.5 ? 26 * k : 0;
    if (P === 'flock') { push += 2.2 * k; G *= 0.7; } if (P === 'slow') { push += 3 * k; G *= 0.6; } if (P === 'drift') { push += 2.4 * k; G *= 0.5; } if (P === 'soar') { push += 1.6 * k; run.y += 5 * k * dt; run.warm = 1; }
    if (run.puffing > 0) { run.puffing -= dt; push += 34 * s * c.blow / old ** 0.6; }
    if (P === 'flutter' || P === 'balloon' || P === 'hover' || P === 'spout') { const hold = (P === 'flutter' || P === 'balloon' ? 15 : P === 'hover' ? 17 : 13) * k; G = 0; run.v += (max(run.v, hold) - run.v) * dt; run.y += { flutter: 0, balloon: 7.5, hover: 6, spout: 17 }[P] * k * dt; }
    if (P === 'loop') G = 0;
    run.v = clamp(run.v + (push - drag - G * sin(run.th)) * dt, 3, 85);

    const a = run.v * cos(run.th) * dt; run.x += a * cos(run.yaw); run.z += a * sin(run.yaw); run.y += run.v * sin(run.th) * dt;
    const ground = floorAt(place, run.x, run.z), over = run.y - ground; run.top = max(run.top, over);
    if (over > 0.5 && over < 14) { const up = rise(run); if (up > 0.05) run.y += up * run.v * 0.45 * (1 - over / 14) * dt; } // wind blowing up a hillside carries you over it
    if (P === 'surf') { const y = ground + 0.9; run.y += (y - run.y) * min(1, dt * 5); if (run.y < y + 0.6) { run.th = clamp(rise(run), -0.4, 0.5); if (run.wait <= 0) { run.wait = 0.16; say(run, 'touch', { soft: true, wet: height(place, run.x, run.z) < 0 }); } } run.y = max(run.y, y - 0.3); }
    else if (run.y < ground + 0.5) touch(run, ground);
    // skimming low and fast is worth coins
    if (!run.slide && over < 3.2 && run.v > 15 * s) { run.low += real; if (run.low > 0.45) { run.low -= 0.22; run.got += run.worth; run.tally.skim = (run.tally.skim || 0) + 1; if (run.combo) run.comboT = COMBO; run.skims = (run.skims || 0) + 1; say(run, 'skim', { n: run.worth, first: run.skims === 1, wet: height(place, run.x, run.z) < 0 }); } } else { run.low = 0; run.skims = 0; }
    if (P === 'magic') { run.lay = (run.lay || 0) - real; if (run.lay <= 0) { run.lay = 0.28; const d = 26, x = run.x + cos(run.yaw) * d, z = run.z + sin(run.yaw) * d; run.coins.push({ x, z, y: max(floorAt(place, x, z) + 1.8, run.y + sin(run.th) * d * 0.6 + sin(run.t * 2) * 1.2), got: 0 }); } }
    meet(run, dt, P);
  }
  /* Paper gets tired very slowly. There is no wall: a throw goes on for as long as you keep finding speed and warm air. */
  const wear = run => 1 + (max(0, run.x - run.x0) / run.c.tough) ** 1.7;
  const rise = run => { const { place } = run, dx = cos(run.yaw) * 3, dz = sin(run.yaw) * 3; return atan((floorAt(place, run.x + dx, run.z + dz) - floorAt(place, run.x, run.z)) / 3); };

  /* Paper on grass. Every touch plants something, like a good garden gnome. */
  function touch(run, ground) {
    const { c, place } = run, s = sqrt(place.g), P = run.pow ? run.pow.id : '', up = rise(run), sink = -run.v * sin(run.th); run.y = ground + 0.5;
    if (P === 'boing' && run.left > 0) { run.left--; run.v = max(run.v, 17 * s) * 1.08; run.th = 0.95; }
    else if (P === 'bubble' || run.big > 0) { run.v = max(run.v, 14 * s); run.th = max(0.5, up + 0.35); }
    else {
      run.v -= (1 - c.keep) * min(run.v, 24 * s);
      if (run.v < (c.slip ? 9.5 : 6.2) * s) { run.slide = true; run.th = 0; if (run.sy > 0.1 && sink < 3) { const n = 6 * run.worth; run.got += n; run.tally.soft = (run.tally.soft || 0) + 1; say(run, 'soft', { n }); } }
      else run.th = min(0.8, max(0.24 + min(0.16, run.v * 0.005), up + 0.2));
    }
    run.bounces++; say(run, 'touch', { wet: height(place, run.x, run.z) < 0, big: P === 'boing' || P === 'bubble' || run.big > 0 });
  }
  function slide(run, dt) {
    run.v = clamp(run.v - (run.c.slip ? 0.7 + 6 * run.place.g * sin(rise(run)) : 7) * dt, 0, 22); // skis run away downhill
    run.roll *= 1 - min(1, dt * 4); run.aoa *= 1 - min(1, dt * 4); run.x += run.v * cos(run.yaw) * dt; run.z += run.v * sin(run.yaw) * dt;
    run.y = floorAt(run.place, run.x, run.z) + 0.42; run.th = clamp(rise(run), -0.4, 0.4);
    if (run.v >= (run.c.slip ? 1.5 : 0.3)) return;
    if (run.c.band && !run.flung) { run.flung = true; run.slide = false; run.v = run.c.v0 * 0.8; run.th = 0.6; run.y += 0.6; say(run, 'fling'); return; }
    run.done = true; say(run, 'stop');
  }

  /* Everything there is to fly into. */
  function meet(run, dt, P) {
    const { c } = run, wide = run.big > 0 ? 2.6 : 0, reach = P === 'magnet' ? 30 : P === 'flock' ? 13 : P === 'slow' ? max(5, c.reach) : c.reach + wide * 1.6, worth = run.worth * (P === 'rainbow' ? 3 : 1), tired = wear(run);
    const near = (k, R) => { const dx = k.x - run.x, dy = k.y - run.y, dz = k.z - run.z; return dx * dx + dy * dy + dz * dz < R * R; };
    for (const k of run.coins) { if (k.got) k.got = min(1, k.got + dt * 4); else if (near(k, reach)) { k.got = 0.01; run.got += worth; hit(run, 'coin'); if (P === 'magnet') { run.v += 0.8 / tired; run.th = max(run.th, 0.12); } say(run, 'coin', { n: worth, combo: run.combo }); } }
    for (const f of run.frames) {
      if (f.got) { f.got = min(1, f.got + dt * 2.2); continue; }
      if (near(f, 4.6 + wide)) { catchFrame(run, f); continue; }
      if ((run.x - f.x) * cos(f.yaw) + (run.z - f.z) * sin(f.yaw) > 14) { f.got = 0.99; f.missed = true; }
    }
    let lifted = 0;
    for (const k of run.toys) {
      if (k.kind === 'warm') { const d = hypot(k.x - run.x, k.z - run.z) / k.R; if (d < 1 && run.y < k.y + k.tall && !run.slide) { lifted = 1; run.y += 9 * sqrt(run.place.g) * c.rise * (1 - d * d * 0.7) * (1 - smoothstep(0.75, 1, (run.y - k.y) / k.tall)) * dt / tired; if (!k.met) { k.met = true; hit(run, 'warm'); say(run, 'warm'); } } continue; }
      if (k.got) { k.got = min(1, k.got + dt * 2.5); continue; }
      if (k.kind === 'shroom') { if (hypot(k.x - run.x, k.z - run.z) < 3.4 && run.y < k.y + 4.4 && run.y > k.y - 1) { const s = sqrt(run.place.g); k.got = 0.001; k.hit = 1; run.v = max(run.v + 2 * s / tired, 17 * s / tired ** 0.6); run.th = 0.95; run.y = k.y + 4.4; run.slide = false; run.bounces++; hit(run, 'boing'); say(run, 'boing'); } }
      else if (near(k, (k.kind === 'star' ? 4 : k.kind === 'gift' ? 5 : 4.4) + wide) || (P === 'fire' && k.kind === 'balloons' && near(k, 34))) {
        k.got = 0.01;
        if (k.kind === 'star') { run.charge = 1; run.puffs = min(c.puffs + 3, run.puffs + 1); hit(run, 'star'); say(run, 'star'); }
        else if (k.kind === 'gift') { hit(run, 'gift'); open(run, k, worth); }
        else { hit(run, 'pop'); const n = (P === 'fire' ? 6 : 3) * worth; run.got += n; run.th = max(run.th, 0.42); run.v += 2 / tired; say(run, 'pop', { n, x: k.x, y: k.y, z: k.z }); }
      }
    }
    if (P !== 'soar') run.warm += (lifted - run.warm) * min(1, dt * 5);
    run.look = (run.look || 0) - dt;
    if (run.look <= 0) { run.look = 0.25; for (const s of spotsNear(run.place, run.x, run.z, 42)) if (!run.met.has(s.key) && abs(run.y - s.y) < 60) { run.met.add(s.key); hit(run, 'spot'); say(run, 'spot', { kind: s.kind, x: s.x, y: s.y, z: s.z }); } }
  }
  function catchFrame(run, f) {
    const worth = run.worth * (run.pow && run.pow.id === 'rainbow' ? 3 : 1);
    f.got = 0.01; run.caught++; hit(run, 'frame'); const n = (run.twist === 'gold' ? 9 : 3) * worth; run.got += n; run.v += 3 / wear(run); if (!run.pow || run.pow.id !== 'warp') run.charge = min(1, run.charge + 0.25);
    run.puffs = min(run.c.puffs + 3, run.puffs + 1); say(run, 'frame', { n });
  }

  /* A puff of air from behind. The short, sharp kick that keeps a throw alive. */
  function puff(run) {
    if (run.done || run.puffs < 1 || run.puffing > 0) return false;
    run.puffs--; run.puffing = 0.24; run.th = max(run.th, 0.16) + 0.12; run.slide = false; say(run, 'puff'); return true;
  }
  function power(run) {
    if (run.done || run.pow || run.charge < 1) return false;
    const id = run.c.power, d = POWERS[id].dur; run.charge = 0; run.slide = false;
    run.pow = { id, t: 0, dur: ['loop', 'warp', 'lift', 'lucky', 'leap', 'rise'].includes(id) ? d : d * run.c.long };
    if (id === 'surf') run.v = min(60, sqrt(run.v ** 2 + 14 * run.place.g * max(0, run.y - floorAt(run.place, run.x, run.z)))); // a dive turns height into speed
    if (id === 'boing') run.left = Math.round(3 * run.c.long);
    if (id === 'lucky') { const a = run.v * 1.3 + 8, x = run.x + cos(run.yaw) * a, z = run.z + sin(run.yaw) * a; run.toys.push({ kind: 'gift', x, z, y: max(floorAt(run.place, x, z) + 4, run.y + sin(run.th) * a * 0.6), got: 0 }); run.v += 7; run.th = max(run.th, 0.25); }
    if (id === 'rise') run.puffs = max(run.puffs, run.c.puffs);
    if (id === 'warp') { const f = target(run); if (f) { run.x = f.x; run.y = f.y; run.z = f.z; run.v += 9; catchFrame(run, f); } else { run.x += cos(run.yaw) * 70; run.z += sin(run.yaw) * 70; } run.y = max(run.y, floorAt(run.place, run.x, run.z) + 4); run.th = max(0.1, run.th); }
    run.tally.power = (run.tally.power || 0) + 1; say(run, 'power', { id }); return true;
  }
  function endPower(run) {
    const id = run.pow.id; run.pow = null;
    if (id === 'loop') { run.th = 0.2; run.v += 7; const n = 8 * run.worth; run.got += n; say(run, 'shower', { n }); }
    if (id === 'lift' || id === 'rise') run.th = 0.4;
    if (id === 'surf') { run.th = 0.85; run.v = max(run.v, 24) + 5; } // and leaps out like a shark
    if (id === 'spout') { run.th = 0.35; run.v += 9; }
    say(run, 'fade', { id });
  }
  const dist = run => max(0, run.x - run.x0);
  /* Coins for the distance, paid when you land. */
  const pay = run => floor(dist(run) / 25 * run.worth + run.got * (run.c.jar - 1));

  const Game = { LAND, PLACES, SPOTS, POWERS, POWER_OF, PRIZES, STARS, starsOf, paintsOf, UPS, upCost, GEAR, SLOTS, SLOT_COST, TRAILS, TWISTS, GIFTS, TASKS, newTask, track, brush: run => hit(run, 'leaf'), COMBO, FT, height, floorAt, home, spotsNear, craft, start, step, puff, power, target, dist, pay, wear, hash, clamp, mix, smoothstep };
  if (typeof module !== 'undefined') module.exports = Game; else root.Game = Game;
})(this);
