/* The game: rules, upgrades and flight, with no drawing in here.
 *
 * It starts from the numbers measured off the folded plane (see aero.js) and
 * uses the same lift and drag equations. Four upgrades change real terms in
 * those equations. The other four are made up, because this is a game. */
(function (root) {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), MAX = 10;

  const UPGRADES = [
    { id: 'arm', real: true, name: 'Throwing arm', base: 8, note: 'A faster throw. Speed is energy you can trade for height.' },
    { id: 'smooth', real: true, name: 'Smooth paper', base: 14, note: 'Less air resistance, so you keep your speed for longer.' },
    { id: 'lift', real: true, name: 'Crisp wings', base: 14, note: 'More lift, and less of the drag that comes with making it.' },
    { id: 'steady', real: true, name: 'Balance', base: 9, note: 'The nose answers faster when you climb or dive.' },
    { id: 'boost', name: 'Lucky gusts', base: 20, note: 'Puffs of wind you can call on in the air.' },
    { id: 'bounce', name: 'Springy nose', base: 18, note: 'Skips off the ground instead of stopping.' },
    { id: 'magnet', name: 'Coin magnet', base: 10, note: 'Coins come to you.' },
    { id: 'luck', name: 'Luck', base: 16, note: 'More gold coins, worth five each.' },
  ];
  const price = (id, lv) => Math.round(UPGRADES.find(u => u.id === id).base * 1.6 ** lv);

  /* Real differences: cold air is denser, hot ground makes stronger thermals. */
  const PLACES = [
    { id: 'meadow', name: 'Meadow', g: 9.81, rho: 1.225, warm: 1, every: 62, pay: 1, pace: 1.15, note: 'Mild air and a few gentle thermals.' },
    { id: 'canyon', name: 'Canyon', g: 9.81, rho: 1.1, warm: 1.5, every: 58, pay: 1.4, pace: 1.2, from: 'meadow', need: 100, note: 'Hot ground throws up strong thermals. The thin, warm air gives a little less lift.' },
    { id: 'snow', name: 'Snowfield', g: 9.81, rho: 1.38, warm: 0.7, every: 85, pay: 1.8, pace: 1.15, from: 'canyon', need: 200, note: 'Cold, dense air. More lift and more drag, with hardly any thermals.' },
    { id: 'titan', name: 'Titan', g: 1.35, rho: 5.4, warm: 0.35, every: 75, pay: 2.5, pace: 2.6, from: 'snow', need: 300, note: 'Saturn’s moon. Thick air and feeble gravity, so everything happens slowly.' },
  ];
  const isOpen = (p, best) => !p.from || (best[p.from] || 0) >= p.need;

  /* Combine a measured plane with the player's upgrades. */
  function craft(ac, lv, place) {
    const L = id => clamp(lv[id] || 0, 0, MAX);
    const c = {
      m: ac.mass, S: ac.area, g: place.g, rho: place.rho,
      v0: 9.5 + 1.45 * L('arm'),
      CD0: ac.CD0 * 0.72 * 0.88 ** L('smooth'), k: ac.k * 0.8 * 0.955 ** L('lift'), CLmax: 1.05 + 0.05 * L('lift'),
      reply: 1.5 + 0.28 * L('steady') + 0.4 * (ac.steady - 1),
      boosts: L('boost'), bounces: Math.ceil(L('bounce') / 2), spring: 0.5 + 0.05 * L('bounce'),
      reach: 0.75 + 0.42 * L('magnet'), luck: 0.04 + 0.05 * L('luck'),
    };
    c.ratio = 0.5 / Math.sqrt(c.CD0 * c.k);                                  // best glide ratio
    c.vGlide = Math.sqrt(2 * c.m * c.g / (c.rho * c.S * Math.min(c.CLmax * 0.8, Math.sqrt(c.CD0 / c.k))));
    c.vStall = Math.sqrt(2 * c.m * c.g / (c.rho * c.S * c.CLmax));
    return c;
  }

  const rng = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  function start(c, place, power, seed) {
    const a = 0.24, v = c.v0 * (0.72 + 0.28 * power);
    const run = { c, place, t: 0, x: 0, h: 1.6, vx: v * Math.cos(a), vz: v * Math.sin(a), pitch: a, load: 1, slow: false, got: 0, gold: 0, boosts: c.boosts, puff: 0, bounces: c.bounces, top: 1.6,
      coins: [], thermals: [], nextCoin: 5, nextWarm: 30, r: rng(Math.floor(seed * 2e9) + 7), done: false, trail: [], events: [], lift: 0 };
    spawn(run);
    return run;
  }
  const airUp = (run, x, h) => {
    let w = 0;
    for (const t of run.thermals) { const d = (x - t.x) / t.R; if (Math.abs(d) < 1.4) w += t.w * Math.exp(-2.2 * d * d) * clamp((t.top - h) / 6, 0, 1) * clamp(h / 1.2 + 0.35, 0, 1); }
    return w;
  };
  /* Coins and thermals appear ahead, near the height you are likely to have. */
  function spawn(run) {
    const { r, c, place } = run;
    while (run.nextWarm < run.x + 170) {
      run.thermals.push({ x: run.nextWarm, R: 4.5 + r() * 3, w: (2.1 + r() * 1.3) * place.warm * Math.sqrt(place.g / 9.81) ** 0.5, top: 16 + r() * 16 });
      run.nextWarm += place.every * (0.7 + r() * 0.7);
    }
    while (run.nextCoin < run.x + 46) {
      const n = 5 + Math.floor(r() * 4), gap = 1.5, x0 = run.nextCoin, ahead = x0 - run.x;
      const base = clamp(run.h - ahead / (c.ratio * 1.2) + (r() - 0.35) * 3, 1.1, 40), shape = r(), arc = 0.8 + r() * 1.5, gold = r() < c.luck * 2;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), up = shape < 0.45 ? arc * 4 * u * (1 - u) : shape < 0.75 ? -u * 1.1 : u * 1.4;
        run.coins.push({ x: x0 + i * gap, h: Math.max(0.8, base + up), z: 0, gold: gold && i === n - 1, got: 0 });
      }
      run.nextCoin += n * gap + 5 + r() * 8;
    }
    if (run.coins.length > 90) run.coins = run.coins.filter(k => k.x > run.x - 14 && k.got < 1);
    if (run.thermals.length > 8) run.thermals = run.thermals.filter(t => t.x > run.x - 60);
  }

  /* stick: 1 pulls up, 0 glides, -1 dives. */
  function step(run, stick, dt) {
    const c = run.c;
    if (run.done) return;
    for (let left = Math.min(dt, 0.12) * run.place.pace; left > 1e-6 && !run.done; left -= 1 / 120) tick(run, stick, Math.min(left, 1 / 120));
    spawn(run);
  }
  function tick(run, stick, dt) {
    const c = run.c, w = airUp(run, run.x, run.h), ax = run.vx, az = run.vz - w, V = Math.max(0.3, Math.hypot(ax, az));
    run.lift = w; run.t += dt;
    const path = Math.atan2(az, ax), q = 0.5 * c.rho * V * V * c.S;
    const glide = -Math.atan(1 / c.ratio), want = stick > 0 ? glide + (0.75 - glide) * stick : glide + (glide + 0.8) * stick;
    // the lift needed to swing the flight path towards where you point it
    const need = c.m * (V * clamp((want - path) * c.reply * 1.5, -2.2, 2.2) + c.g * Math.cos(path)) / q;
    const CL = clamp(need, -0.35, c.CLmax), CD = c.CD0 + c.k * CL * CL + (need > c.CLmax ? 0.05 : 0);
    run.slow = V < c.vStall * 1.12 && run.h > 0.6;
    let fx = q * (-CD * ax / V - CL * az / V) / c.m, fz = q * (-CD * az / V + CL * ax / V) / c.m - c.g;
    if (run.puff > 0) { run.puff -= dt; const k = 15 * Math.sqrt(c.g / 9.81); fx += k * Math.cos(run.pitch); fz += k * Math.sin(Math.max(0.12, run.pitch)) + c.g * 0.6; }
    run.vx += fx * dt; run.vz += fz * dt; run.vx = Math.max(0.2, run.vx);
    run.x += run.vx * dt; run.h += run.vz * dt; run.top = Math.max(run.top, run.h);
    run.pitch += (Math.atan2(run.vz - w, run.vx) + clamp(CL, 0, 1.2) * 0.16 - run.pitch) * Math.min(1, dt * 9);
    for (const k of run.coins) {
      if (k.got) { k.got = Math.min(1, k.got + dt * 5); continue; }
      const dx = run.x + run.vx * 0.04 - k.x, dh = run.h - k.h, d = Math.hypot(dx, dh);
      if (d < c.reach) { k.got = 0.01; run.got += k.gold ? 5 : 1; if (k.gold) run.gold++; run.events.push(k.gold ? 'gold' : 'coin'); }
    }
    if (run.h <= 0.06) {
      run.h = 0.06;
      if (run.bounces > 0 && run.vx > 1.2 * Math.sqrt(c.g / 9.81)) { run.bounces--; run.vz = Math.max(1.6 * Math.sqrt(c.g / 9.81), Math.abs(run.vz) * c.spring + 2.2 * Math.sqrt(c.g / 9.81)); run.vx = run.vx * 0.94 + 0.8; run.events.push('bounce'); }
      else { run.done = true; run.vz = 0; run.pitch = 0; }
    }
    if (run.t > 400) run.done = true;
  }
  function boost(run) { if (run.done || run.boosts < 1 || run.puff > 0) return false; run.boosts--; run.puff = 0.45; run.events.push('boost'); return true; }
  const reward = run => { const far = Math.floor(run.x / 4); return { coins: Math.round(run.got * run.place.pay), far: Math.round(far * run.place.pay) }; };

  const Game = { UPGRADES, PLACES, MAX, price, isOpen, craft, start, step, boost, reward, airUp };
  if (typeof module !== 'undefined') module.exports = Game; else root.Game = Game;
})(this);
