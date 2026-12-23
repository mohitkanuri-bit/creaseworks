/* The game: places, planes to earn, add-ons, powers and flight. Nothing here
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
   * may only use lines like these: let, decimals, sin, abs, floor, sqrt, mix, smoothstep. */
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

  /* Every place has five things to find. Finding one puts it in the sticker book. */
  const PLACES = [
    { id: 'farm', name: 'Sunny Farm', cost: 0, g: 1, spots: ['windmill', 'cow', 'barn', 'balloon', 'scarecrow'] },
    { id: 'isles', name: 'Palm Islands', cost: 120, g: 1, spots: ['lighthouse', 'sailboat', 'whale', 'castle', 'chest'] },
    { id: 'canyon', name: 'Dino Canyon', cost: 300, g: 1, spots: ['dino', 'arch', 'train', 'camp', 'cowboy'] },
    { id: 'snow', name: 'Snowy Hills', cost: 600, g: 1, spots: ['snowman', 'penguin', 'igloo', 'cabin', 'lights'] },
    { id: 'moon', name: 'Moon Camp', cost: 1000, g: 0.55, spots: ['rocket', 'rover', 'astronaut', 'saucer', 'base'] },
  ];
  const SPOTS = { windmill: 'Windmill', cow: 'Cow', barn: 'Red barn', balloon: 'Hot-air balloon', scarecrow: 'Scarecrow', lighthouse: 'Lighthouse', sailboat: 'Sailboat', whale: 'Whale', castle: 'Sandcastle', chest: 'Treasure', dino: 'Dinosaur', arch: 'Rock arch', train: 'Steam train', camp: 'Campfire', cowboy: 'Cowboy cactus', snowman: 'Snowman', penguin: 'Penguin', igloo: 'Igloo', cabin: 'Cozy cabin', lights: 'Twinkle tree', rocket: 'Rocket', rover: 'Rover', astronaut: 'Astronaut', saucer: 'Flying saucer', base: 'Moon base' };
  const WHERE = { sailboat: 'sea', whale: 'sea', balloon: 'sky', saucer: 'sky' };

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
  };
  const POWER_OF = { dart: 'zoom', delta: 'lift', tumbler: 'loop', arrow: 'magnet', moth: 'flutter', lock: 'bubble', bulldog: 'boing', floater: 'balloon', manta: 'surf', kestrel: 'flock', swift: 'rainbow', racer: 'rocket', ray: 'slow', needle: 'warp' };

  /* Planes you earn with one long throw. at is in metres.
   * fast, float and turn are multipliers, and long stretches the power. */
  const FT = 0.3048; // the marks are round numbers in feet
  const PRIZES = [
    { id: 'duck', name: 'Rubber duck', at: 500 * FT, power: 'boing', fast: 1, float: 1.12, turn: 1.1, long: 1.2 },
    { id: 'biplane', name: 'Biplane', at: 1000 * FT, power: 'loop', fast: 1.05, float: 1.2, turn: 1.15, long: 1.2 },
    { id: 'butterfly', name: 'Butterfly', at: 1500 * FT, power: 'flutter', fast: 0.98, float: 1.35, turn: 1.3, long: 1.3 },
    { id: 'bee', name: 'Bumblebee', at: 2200 * FT, power: 'magnet', fast: 1.12, float: 1.42, turn: 1.4, long: 1.3 },
    { id: 'shark', name: 'Sky shark', at: 3000 * FT, power: 'surf', fast: 1.24, float: 1.42, turn: 1.1, long: 1.4 },
    { id: 'crane', name: 'Paper crane', at: 4000 * FT, power: 'flock', fast: 1.1, float: 1.45, turn: 1.15, long: 1.4 },
    { id: 'jet', name: 'Jet', at: 5000 * FT, power: 'zoom', fast: 1.38, float: 1.2, turn: 1.1, long: 1.5 },
    { id: 'bat', name: 'Night bat', at: 6500 * FT, power: 'slow', fast: 1.2, float: 1.45, turn: 1.4, long: 1.4 },
    { id: 'pirate', name: 'Pirate ship', at: 7200 * FT, power: 'balloon', fast: 1.28, float: 1.5, turn: 1.15, long: 1.6 },
    { id: 'shuttle', name: 'Space shuttle', at: 8000 * FT, power: 'rocket', fast: 1.4, float: 1.35, turn: 1.05, long: 1.4 },
    { id: 'dragon', name: 'Dragon', at: 9500 * FT, power: 'fire', fast: 1.35, float: 1.5, turn: 1.25, long: 1.3 },
    { id: 'unicorn', name: 'Unicorn', at: 10500 * FT, power: 'rainbow', fast: 1.36, float: 1.55, turn: 1.35, long: 1.5 },
    { id: 'ufo', name: 'Saucer', at: 11500 * FT, power: 'warp', fast: 1.35, float: 1.65, turn: 1.6, long: 1 },
    { id: 'phoenix', name: 'Phoenix', at: 14000 * FT, power: 'lift', fast: 1.5, float: 1.7, turn: 1.4, long: 1.6 },
  ];

  /* Things you stick on your plane. Three fit at a time. */
  const GEAR = [
    { id: 'clip', name: 'Paper clip', cost: 40, text: 'A heavy nose. Holds its speed.' },
    { id: 'straws', name: 'Straw rockets', cost: 60, text: 'Three extra puffs.' },
    { id: 'spring', name: 'Paper spring', cost: 90, text: 'Bounces keep you going.' },
    { id: 'magnet', name: 'Magnet', cost: 120, text: 'Coins jump to you.' },
    { id: 'wings', name: 'Bigger wings', cost: 180, text: 'Glides a lot farther.' },
    { id: 'tail', name: 'Kite tail', cost: 200, text: 'Turns quicker.' },
    { id: 'prop', name: 'Propeller', cost: 300, text: 'Always pushing you along.' },
    { id: 'battery', name: 'Battery', cost: 380, text: 'Your power refills twice as fast.' },
    { id: 'helper', name: 'Party balloon', cost: 480, text: 'Holds you up when you are slow.' },
    { id: 'charm', name: 'Lucky star', cost: 650, text: 'Every coin counts double.' },
  ];
  /* Every long throw comes with its own surprise. */
  const TWISTS = [
    { id: 'rain', name: 'Coin rain', text: 'Coins, coins and more coins.' },
    { id: 'party', name: 'Balloon party', text: 'There are balloons everywhere.' },
    { id: 'shrooms', name: 'Mushroom field', text: 'Bounce, bounce, bounce.' },
    { id: 'gifts', name: 'Present day', text: 'Look out for falling presents.' },
    { id: 'light', name: 'Feather day', text: 'Everything floats a little longer.' },
    { id: 'wind', name: 'Tailwind', text: 'A friendly push from behind.' },
    { id: 'gold', name: 'Golden frames', text: 'Frames are worth three times as much.' },
  ];
  /* What a present can hold, and how often. */
  const GIFTS = [['jackpot', 0.27, 'Jackpot!'], ['fountain', 0.22, 'Coin swirl!'], ['giant', 0.19, 'Giant plane!'], ['puffs', 0.14, 'Three more puffs!'], ['gale', 0.18, 'Super speed!']];

  /* Little goals. Three at a time, and a new one takes the place of each you finish.
   * They wait for you: nothing runs out and nothing is lost. */
  const TASKS = {
    coin: { sizes: [25, 45, 70, 100, 140, 200], say: n => `Grab ${n} coins` },
    frame: { sizes: [3, 5, 8, 11, 15, 20], say: n => `Fly through ${n} frames` },
    pop: { sizes: [2, 4, 6, 8, 11, 15], say: n => `Pop ${n} bunches of balloons` },
    boing: { sizes: [2, 4, 6, 9, 12, 16], say: n => `Bounce on ${n} mushrooms` },
    gift: { sizes: [1, 2, 3, 4, 6, 8], say: n => n > 1 ? `Open ${n} presents in the air` : 'Open a present in the air' },
    power: { sizes: [2, 3, 5, 7, 9, 12], say: n => `Use your power ${n} times` },
    spot: { sizes: [2, 3, 5, 7, 9, 12], say: n => `Fly past ${n} landmarks` },
    combo: { once: true, sizes: [10, 16, 24, 32, 45, 60], say: n => `Get a combo of ${n}` },
    high: { once: true, sizes: [60, 100, 130, 160, 200, 240].map(f => f * FT), say: (n, len) => `Fly ${len(n)} high` },
    far: { once: true, say: (n, len) => `Throw ${len(n)}` },
  };
  function newTask(done, taken, best, rnd = Math.random) {
    const lv = min(5, floor(done / 4)), kinds = Object.keys(TASKS).filter(k => !taken.includes(k) && (k !== 'far' || best > 120) && (done > 2 || ['coin', 'frame', 'pop', 'boing', 'power'].includes(k))), k = kinds[floor(rnd() * kinds.length)];
    return { k, n: k === 'far' ? max(4, Math.round(best * (0.7 + 0.25 * rnd()) / FT / 50)) * 50 * FT : TASKS[k].sizes[lv], have: 0, pay: 10 + 6 * lv + (TASKS[k].once ? 6 : 0) };
  }
  /* Move the little goals along, and say which ones were just finished. */
  function track(tasks, run) {
    const told = run.told, now = { combo: run.topCombo, high: run.top, far: run.mode === 'far' ? dist(run) : 0 }, out = [];
    for (const t of tasks) { if (t.done) continue; t.have = min(t.n, TASKS[t.k].once ? max(t.have, now[t.k]) : t.have + (run.tally[t.k] || 0) - (told[t.k] || 0)); if (t.have >= t.n) { t.done = true; out.push(t); } }
    run.told = { ...run.tally }; return out;
  }

  const SLOTS = 3, ARM = 10, armCost = lv => Math.round(20 * 1.5 ** lv / 5) * 5;
  const TRAILS = [
    { id: 'plain', name: 'Wind', cost: 0 }, { id: 'rainbow', name: 'Rainbow', cost: 50 }, { id: 'bubbles', name: 'Bubbles', cost: 50 }, { id: 'stars', name: 'Stars', cost: 80 },
    { id: 'flowers', name: 'Petals', cost: 80 }, { id: 'confetti', name: 'Confetti', cost: 120 }, { id: 'hearts', name: 'Hearts', cost: 120 }, { id: 'smoke', name: 'Airshow', cost: 160 },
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

  /* Turn a plane, an arm and some add-ons into flying numbers.
   * looks: fast, float and turn, about 1 each. */
  function craft(looks, { arm = 0, gear = [], power = 'zoom', long = 1 } = {}) {
    const on = id => gear.includes(id);
    return {
      v0: 19 + 4.6 * arm, vg: 13.5 * looks.fast * (on('clip') ? 1.2 : 1), ratio: 6 * looks.float * (on('wings') ? 1.35 : 1), turn: looks.turn * (on('tail') ? 1.45 : 1),
      puffs: 2 + (on('straws') ? 3 : 0), keep: on('spring') ? 0.88 : 0.74, reach: on('magnet') ? 7.5 : 2.3, push: on('prop') ? 1 : 0, tough: (330 + 220 * arm) * sqrt(looks.float) * (on('wings') ? 1.12 : 1), fill: on('battery') ? 2 : 1, hold: on('helper') ? 1 : 0, worth: on('charm') ? 2 : 1, power, long,
    };
  }

  const rng = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  /* mode: 'far' is one long throw that ends, 'free' flies until you stop. */
  function start(mode, place, c, power = 1, seed = 0.5, twist = '') {
    const H = home(place), run = {
      mode, place, c, twist, combo: 0, comboT: 0, topCombo: 0, tally: {}, told: {}, big: 0, marks: [], t: 0, x: H.x, y: H.y + 5.4, z: H.z, x0: H.x, v: mode === 'far' ? c.v0 * (0.72 + 0.28 * power) : 19, yaw: 0, th: mode === 'far' ? 0.5 : 0.35, roll: 0, sx: 0, sy: 0,
      puffs: c.puffs, puffing: 0, refill: 0, charge: 1, pow: null, left: 0, coins: [], frames: [], toys: [], got: 0, caught: 0, streak: 0, bounces: 0, top: 0, events: [], met: new Set(), next: H.x + 45, order: floor(seed * 6), slide: false, wait: 0, done: false, r: rng(floor(seed * 2e9) + 7),
    };
    if (mode === 'free') course(run, true);
    return run;
  }
  const say = (run, type, more) => run.events.push({ type, x: run.x, y: run.y, z: run.z, ...more });

  /* Everything you touch adds to a combo that fades after a moment. Big ones pay. */
  const COMBO = 3.2, STEPS = [8, 16, 28, 42, 60, 80, 100, 130, 160, 200];
  function hit(run, kind) {
    run.tally[kind] = (run.tally[kind] || 0) + 1; run.combo++; run.comboT = COMBO; run.topCombo = max(run.topCombo, run.combo);
    const i = STEPS.indexOf(run.combo); if (i < 0) return; const n = [4, 8, 14, 20, 30][min(i, 4)] * run.c.worth; run.got += n; run.charge = min(1, run.charge + 0.3); say(run, 'combo', { n, level: i, count: run.combo });
  }
  function open(run, k, worth) {
    let q = run.r(), g = GIFTS[0]; for (const o of GIFTS) { if ((q -= o[1]) <= 0) { g = o; break; } } const id = g[0], { r } = run; let n = 0;
    if (id === 'jackpot') run.got += n = (12 + floor(r() * 3) * 6) * worth;
    if (id === 'fountain') for (let i = 0; i < 16; i++) { const a = 9 + i * 2.5, s = i * 0.75, x = run.x + cos(run.yaw) * a - sin(run.yaw) * cos(s) * 1.7, z = run.z + sin(run.yaw) * a + cos(run.yaw) * cos(s) * 1.7; run.coins.push({ x, z, y: max(floorAt(run.place, x, z) + 1.6, run.y + sin(max(-0.12, run.th)) * a * 0.7 + sin(s) * 1.7), got: 0 }); }
    if (id === 'giant') run.big = 8; if (id === 'puffs') run.puffs += 3; if (id === 'gale') { run.v += 11; run.th = max(run.th, 0.2); }
    say(run, 'gift', { id, n, text: g[2], x: k.x, y: k.y, z: k.z });
  }

  /* Long throw: something fun every few metres, near where you are heading. */
  function ahead(run) {
    const { r, place } = run;
    while (run.next < run.x + 190) {
      const x = run.next, d = x - run.x, z = run.z + Math.tan(run.yaw) * d * 0.45 + (r() - 0.5) * 16, g = floorAt(place, x, z), up = max(2.6, run.y - floorAt(place, run.x, run.z));
      const climb = run.v * run.v / (2 * 9.8 * place.g) * 0.5 * smoothstep(0, 150, d), y = g + clamp(up * 0.9 + climb + (r() - 0.45) * 12 - d * 0.06, 2.6, 85), kind = run.order++ % 6, W = run.twist;
      if (W === 'rain') arc(run, x + 8, max(g + 2, y + 9 * (r() - 0.6)), z + (r() < 0.5 ? -6 : 6), 7, 0, r());
      if (W === 'party' && kind !== 5) run.toys.push({ kind: 'balloons', x: x + 6, y: max(g + 3, y + (r() - 0.5) * 12), z: z + (r() - 0.5) * 16, got: 0 });
      if (W === 'shrooms' && kind !== 3) { const Z = z + (r() - 0.5) * 18; run.toys.push({ kind: 'shroom', x: x + 9, y: floorAt(place, x + 9, Z), z: Z, got: 0 }); }
      if (kind === 0 || kind === 2 || kind === 4) arc(run, x, y, z, 5 + floor(r() * 4), (r() - 0.5) * 0.5, r());
      else if (kind === 1) run.frames.push({ x, y, z, yaw: run.yaw * 0.5, got: 0 });
      else if (kind === 3) { run.toys.push({ kind: 'shroom', x, y: g, z, got: 0 }); if (r() < 0.6) { const x2 = x + 16, z2 = z + (r() - 0.5) * 16; run.toys.push({ kind: 'shroom', x: x2, y: floorAt(place, x2, z2), z: z2, got: 0 }); } }
      else { const q = r(); run.toys.push({ kind: W === 'gifts' || !run.gifted || q < 0.45 ? 'gift' : q < 0.78 ? 'balloons' : 'star', x, y, z, got: 0 }); run.gifted = true; }
      if (W === 'gifts' && kind === 2) run.toys.push({ kind: 'gift', x: x + 14, y: max(g + 4, y + 3), z: z + (r() - 0.5) * 14, got: 0 });
      run.next += (28 + r() * 16) * (1 + (x - run.x0) / 2200); // sparser and sparser, so far is hard
    }
  }
  function arc(run, x, y, z, n, yaw, shape) {
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), a = i * 2.6, X = x + cos(yaw) * a, Z = z + sin(yaw) * a, up = shape < 0.5 ? 6 * u * (1 - u) : (shape - 0.7) * 6 * u;
      run.coins.push({ x: X, y: max(floorAt(run.place, X, Z) + 1.6, y + up), z: Z, got: 0 });
    }
  }
  /* Free flying: a wandering trail of frames with coins in between. */
  function course(run, anew) {
    const { r, place } = run;
    if (anew) { run.frames = run.frames.filter(f => f.got); run.last = { x: run.x + cos(run.yaw) * 20, y: run.y + 3, z: run.z + sin(run.yaw) * 20, yaw: run.yaw }; run.coins = []; }
    while (run.frames.filter(f => !f.got).length < 4) {
      const L = run.last, yaw = L.yaw + (r() - 0.5) * 1.1, d = 52 + r() * 26, x = L.x + cos(yaw) * d, z = L.z + sin(yaw) * d, g = floorAt(place, x, z);
      const y = clamp(L.y + (r() - 0.5) * 20, g + 7, g + 38), f = { x, y, z, yaw, got: 0 };
      for (let i = 1; i <= 4; i++) { const u = i / 5, X = mix(L.x, x, u), Z = mix(L.z, z, u); run.coins.push({ x: X, y: max(floorAt(place, X, Z) + 2, mix(L.y, y, u) + 5 * u * (1 - u)), z: Z, got: 0 }); }
      const q = r(), side = (r() < 0.5 ? -1 : 1) * (14 + r() * 26), X = x - sin(yaw) * side, Z = z + cos(yaw) * side, G = floorAt(place, X, Z);
      run.toys.push({ kind: q < 0.36 ? 'balloons' : q < 0.7 ? 'shroom' : q < 0.86 ? 'gift' : 'star', x: X, y: q >= 0.36 && q < 0.7 ? G : G + 8 + r() * 16, z: Z, got: 0 });
      run.frames.push(f); run.last = f;
    }
  }
  const target = run => run.frames.find(f => !f.got);

  /* stick: { x: right, y: up }, each -1 to 1. */
  function step(run, stick, dt) {
    if (run.done) return;
    const slowly = run.pow && run.pow.id === 'slow' ? 0.5 : 1;
    for (let left = min(dt, 0.15); left > 1e-6 && !run.done; left -= 1 / 90) tick(run, stick, min(left, 1 / 90) * slowly, min(left, 1 / 90));
    if (run.mode === 'far') { ahead(run); for (const m of run.marks) if (!m.hit && run.x - run.x0 >= m.at) { m.hit = true; say(run, 'mark', { id: m.id }); } }
    else {
      const f = target(run); if (f && hypot(f.x - run.x, f.z - run.z) > 240) course(run, true); else course(run);
    }
    const far = k => (k.x - run.x) * cos(run.yaw) + (k.z - run.z) * sin(run.yaw) < -30;
    if (run.coins.length > 60) run.coins = run.coins.filter(k => k.got < 1 && !far(k));
    if (run.toys.length > 26) run.toys = run.toys.filter(k => k.got < 1 && hypot(k.x - run.x, k.z - run.z) < 260);
    if (run.frames.length > 12) run.frames = run.frames.filter(k => k.got < 1 && hypot(k.x - run.x, k.z - run.z) < 260);
  }

  function tick(run, stick, dt, real) {
    const { c, place } = run, far = run.mode === 'far', g = 9.8 * place.g * (run.twist === 'light' ? 0.86 : 1), P = run.pow ? run.pow.id : '', s = Math.sqrt(place.g);
    run.t += dt; run.wait = max(0, run.wait - dt); run.big = max(0, run.big - real); if (run.combo && (run.comboT -= real) <= 0) run.combo = 0;
    run.sx += (clamp(stick.x, -1, 1) - run.sx) * min(1, dt * 7); run.sy += (clamp(stick.y, -1, 1) - run.sy) * min(1, dt * 7);
    if (run.pow) { run.pow.t += real; if (run.pow.t >= run.pow.dur || (P === 'boing' && run.left < 1)) endPower(run); } else run.charge = min(1, run.charge + real * c.fill / 16 / (run.mode === 'far' ? wear(run) : 1));
    if (run.slide) return slide(run, dt);

    // steering
    run.yaw += run.sx * c.turn * (far ? 0.8 : 1.15) * dt; if (far) { run.yaw -= run.yaw * 0.4 * dt; run.yaw = clamp(run.yaw, -0.85, 0.85); }
    run.roll += (run.sx * 0.9 - run.roll) * min(1, dt * 5);
    let want, G = g;
    if (far) {
      const glide = -min(0.4, wear(run) / c.ratio), vs = 9.5 * s * (c.hold ? 0.75 : 1);
      want = run.sy > 0 ? mix(glide, 0.72, run.sy) : mix(glide, -0.95, -run.sy);
      want = mix(-0.6, want, smoothstep(vs * 0.75, vs * 1.35, run.v));
      if (c.hold && run.v < 15 * s) G = g * 0.55;
    } else want = run.sy * 0.75 - 0.02;
    if (P === 'lift') want = 1.15; else if (P === 'flutter') want = max(want, 0.3 + run.sy * 0.2); else if (P === 'rocket' || P === 'fire') want = max(want, 0.12 + run.sy * 0.4); else if (P === 'balloon') want = run.sy * 0.3;
    if (P === 'loop') run.th += 6.283 / 1.3 * dt; else run.th += (want - run.th) * min(1, dt * (far ? 2.8 : 3.4) * (P === 'lift' ? 2.4 : 1));

    // speed
    const worn = far ? wear(run) : 1, x = run.v / (c.vg * s), drag = far ? g / c.ratio * worn * (0.55 + 0.45 * x ** 1.15) : 0;
    let push = far ? (c.push + (run.twist === 'wind' ? 0.7 : 0)) * (run.v < 34 * s ? 1 : 0.2) / worn : 0;
    if (P === 'zoom') push += 15 * s; if (P === 'rocket') push += 14 * s; if (P === 'lift') push += 17 * s; if (P === 'fire') push += 6 * s; if (P === 'surf') push += 6.5 * s; if (P === 'rainbow') push += 3.2 * s; if (P === 'flock') { push += 2.2 * s; G *= 0.7; } if (P === 'slow') { push += 3 * s; G *= 0.6; }
    if (run.puffing > 0) { run.puffing -= dt; push += 34 * s; }
    if (P === 'flutter' || P === 'balloon') { G = 0; run.v += (max(run.v, 15 * s) - run.v) * dt; if (P === 'balloon') run.y += 7.5 * s * dt; }
    if (P === 'loop') G = 0;
    if (far) run.v += (push - drag - G * sin(run.th)) * dt;
    else { const cruise = (17 + 3 * (c.vg / 13.5 - 1) * 4) * (0.75 + 0.25 * s); run.v += (push + (cruise - run.v) * 0.7 - g * 0.3 * sin(run.th)) * dt; run.refill += real; if (run.refill > 3.5) { run.refill = 0; run.puffs = min(c.puffs, run.puffs + 1); } }
    run.v = clamp(run.v, far ? 3 : 11 * s, 80);

    const a = run.v * cos(run.th) * dt; run.x += a * cos(run.yaw); run.z += a * sin(run.yaw); run.y += run.v * sin(run.th) * dt;
    if (!far && run.y > 95) { run.y = 95; run.th = min(run.th, 0); }
    const ground = floorAt(place, run.x, run.z); run.top = max(run.top, run.y - ground);
    if (P === 'surf') { const y = ground + 0.9; run.y += (y - run.y) * min(1, dt * 5); if (run.y < y + 0.6) { run.th = clamp(rise(run), -0.4, 0.5); if (run.wait <= 0) { run.wait = 0.16; say(run, 'touch', { soft: true, wet: height(place, run.x, run.z) < 0 }); } } run.y = max(run.y, y - 0.3); }
    else if (run.y < ground + 0.5) touch(run, ground);
    meet(run, dt, P);
  }
  /* Paper gets tired. The farther it has flown the more it drags, so every throw ends. */
  const wear = run => 1 + (max(0, run.x - run.x0) / run.c.tough) ** 2;
  const rise = run => { const { place } = run, dx = cos(run.yaw) * 3, dz = sin(run.yaw) * 3; return atan((floorAt(place, run.x + dx, run.z + dz) - floorAt(place, run.x, run.z)) / 3); };

  /* Paper on grass. Every touch plants something, like a good garden gnome. */
  function touch(run, ground) {
    const { c, place } = run, s = Math.sqrt(place.g), P = run.pow ? run.pow.id : '', up = rise(run); run.y = ground + 0.5;
    if (P === 'boing' && run.left > 0) { run.left--; run.v = max(run.v, 17 * s) * 1.08; run.th = 0.95; }
    else if (P === 'bubble' || run.big > 0) { run.v = max(run.v, 14 * s); run.th = max(0.5, up + 0.35); }
    else if (run.mode === 'free') { run.th = max(0.34, up + 0.3); }
    else {
      run.v -= (1 - c.keep) * min(run.v, 24 * s); if (run.v < 6.2 * s) { run.slide = true; run.th = 0; }
      else run.th = min(0.8, max(0.24 + min(0.16, run.v * 0.005), up + 0.2));
    }
    run.bounces++; say(run, 'touch', { wet: height(place, run.x, run.z) < 0, big: P === 'boing' || P === 'bubble' || run.big > 0 });
  }
  function slide(run, dt) {
    run.v = max(0, run.v - 7 * dt); run.roll *= 1 - min(1, dt * 4); run.x += run.v * cos(run.yaw) * dt; run.z += run.v * sin(run.yaw) * dt;
    run.y = floorAt(run.place, run.x, run.z) + 0.42; run.th = clamp(rise(run), -0.4, 0.4);
    if (run.v < 0.3) { run.done = true; say(run, 'stop'); }
  }

  /* Everything there is to fly into. */
  function meet(run, dt, P) {
    const { c } = run, wide = run.big > 0 ? 2.6 : 0, reach = P === 'magnet' ? 30 : P === 'flock' ? 13 : P === 'slow' ? max(5, c.reach) : c.reach + wide * 1.6, worth = c.worth * (P === 'rainbow' ? 3 : 1);
    const near = (k, R) => { const dx = k.x - run.x, dy = k.y - run.y, dz = k.z - run.z; return dx * dx + dy * dy + dz * dz < R * R; };
    for (const k of run.coins) { if (k.got) k.got = min(1, k.got + dt * 4); else if (near(k, reach)) { k.got = 0.01; run.got += worth; hit(run, 'coin'); if (P === 'magnet') { run.v += 0.8; run.th = max(run.th, 0.12); } say(run, 'coin', { n: worth, combo: run.combo }); } }
    for (const f of run.frames) {
      if (f.got) { f.got = min(1, f.got + dt * 2.2); continue; }
      const back = (run.x - f.x) * cos(f.yaw) + (run.z - f.z) * sin(f.yaw);
      if (near(f, 4.6 + wide)) { catchFrame(run, f); continue; }
      if (back > 14) { f.got = 0.99; f.missed = true; run.streak = 0; }
    }
    for (const k of run.toys) {
      if (k.got) { k.got = min(1, k.got + dt * 2.5); continue; }
      if (k.kind === 'shroom') { if (hypot(k.x - run.x, k.z - run.z) < 3.4 && run.y < k.y + 4.4 && run.y > k.y - 1) { const s = Math.sqrt(run.place.g); k.got = 0.001; k.hit = 1; run.v = max(run.v + 2 * s, 17 * s); run.th = 0.95; run.y = k.y + 4.4; run.slide = false; run.bounces++; hit(run, 'boing'); say(run, 'boing'); } }
      else if (near(k, (k.kind === 'star' ? 4 : k.kind === 'gift' ? 5 : 4.4) + wide) || (P === 'fire' && k.kind === 'balloons' && near(k, 34))) {
        k.got = 0.01;
        if (k.kind === 'star') { run.charge = 1; run.puffs = min(c.puffs + 3, run.puffs + 1); hit(run, 'star'); say(run, 'star'); }
        else if (k.kind === 'gift') { hit(run, 'gift'); open(run, k, worth); }
        else { hit(run, 'pop'); const n = (P === 'fire' ? 6 : 3) * worth; run.got += n; run.th = max(run.th, 0.42); run.v += 2; say(run, 'pop', { n, x: k.x, y: k.y, z: k.z }); }
      }
    }
    run.look = (run.look || 0) - dt;
    if (run.look <= 0) { run.look = 0.25; for (const s of spotsNear(run.place, run.x, run.z, 27)) if (!run.met.has(s.key) && abs(run.y - s.y) < 34) { run.met.add(s.key); hit(run, 'spot'); say(run, 'spot', { kind: s.kind, x: s.x, y: s.y, z: s.z }); } }
  }
  function catchFrame(run, f) {
    const worth = run.c.worth * (run.pow && run.pow.id === 'rainbow' ? 3 : 1);
    f.got = 0.01; run.caught++; run.streak++; hit(run, 'frame'); const n = (run.mode === 'far' ? run.twist === 'gold' ? 9 : 3 : min(5, 1 + floor(run.streak / 3))) * worth; run.got += n; run.v += run.mode === 'far' ? 3 : 5; if (!run.pow || run.pow.id !== 'warp') run.charge = min(1, run.charge + 0.25);
    if (run.mode === 'far') run.puffs = min(run.c.puffs + 3, run.puffs + 1);
    say(run, 'frame', { n, streak: run.streak });
  }

  /* A puff of air from behind. The short, sharp kick that keeps a throw alive. */
  function puff(run) {
    if (run.done || run.puffs < 1 || run.puffing > 0) return false;
    run.puffs--; run.puffing = 0.24; run.th = max(run.th, 0.16) + 0.12; run.slide = false; run.refill = 0; say(run, 'puff'); return true;
  }
  function power(run) {
    if (run.done || run.pow || run.charge < 1) return false;
    const id = run.c.power, d = POWERS[id].dur; run.charge = 0; run.slide = false;
    run.pow = { id, t: 0, dur: ['loop', 'warp', 'lift'].includes(id) ? d : d * run.c.long };
    if (id === 'surf') run.v = min(58, sqrt(run.v ** 2 + 14 * run.place.g * max(0, run.y - floorAt(run.place, run.x, run.z)))); // a dive turns height into speed
    if (id === 'boing') run.left = Math.round(3 * run.c.long);
    if (id === 'warp') { const f = target(run); if (f) { run.x = f.x; run.y = f.y; run.z = f.z; run.yaw = run.mode === 'far' ? run.yaw : f.yaw; run.v += 9; catchFrame(run, f); } else { run.x += cos(run.yaw) * 70; run.z += sin(run.yaw) * 70; } run.y = max(run.y, floorAt(run.place, run.x, run.z) + 4); run.th = max(0.1, run.mode === 'far' ? run.th : 0); }
    run.tally.power = (run.tally.power || 0) + 1; say(run, 'power', { id }); return true;
  }
  function endPower(run) {
    const id = run.pow.id; run.pow = null;
    if (id === 'loop') { run.th = 0.2; run.v += 7; run.got += 8 * run.c.worth; say(run, 'shower', { n: 8 * run.c.worth }); }
    if (id === 'lift') run.th = 0.4;
    if (id === 'surf') { run.th = 0.85; run.v = max(run.v, 24) + 5; } // and leaps out like a shark
    say(run, 'fade', { id });
  }
  const dist = run => max(0, run.x - run.x0);
  const pay = run => run.mode === 'far' ? floor(dist(run) / 30) : 0;

  const Game = { LAND, PLACES, SPOTS, POWERS, POWER_OF, PRIZES, GEAR, SLOTS, ARM, armCost, TRAILS, TWISTS, GIFTS, TASKS, newTask, track, brush: run => hit(run, 'leaf'), COMBO, FT, height, floorAt, home, spotsNear, craft, start, step, puff, power, target, dist, pay, hash, clamp, mix, smoothstep };
  if (typeof module !== 'undefined') module.exports = Game; else root.Game = Game;
})(this);
