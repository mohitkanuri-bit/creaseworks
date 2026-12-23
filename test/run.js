// node test/run.js
const assert = require('assert'), Fold = require('../js/fold.js'), Aero = require('../js/aero.js'), { PLANES, STARTS, make } = require('../js/planes.js');
const V = process.argv.includes('-v');
for (const size of ['letter', 'a4']) {
  const { w, h } = Fold.SIZES[size], c = w / 2;
  for (const p of PLANES) {
    const steps = p.steps(c, h), { faces, stages } = Fold.run(size, steps);
    // paper is never lost or stretched, and every written step does something
    const total = faces.reduce((s, f) => s + Math.abs(Fold.area(Fold.flat(f))), 0);
    assert(Math.abs(total - w * h) < 0.05, `${p.id}: paper area ${total} vs ${w * h}`);
    steps.forEach((s, i) => assert.equal(stages.filter(g => g.step === i).length, s.mirror ? 2 : 1, `${p.id} step ${i}`));
    // folded planes are left-right symmetric
    const cx = faces.reduce((s, f) => { const q = Fold.flat(f); return s + Fold.centroid(q)[0] * Math.abs(Fold.area(q)); }, 0) / total;
    assert(Math.abs(cx) < 0.02, `${p.id}: leans ${cx}`);
    const ac = Aero.measure(faces, p.shape(c, h), 75);
    assert(ac.ok && ac.margin > -0.12 && ac.margin < 0.12, `${p.id} margin ${ac.margin}`);
    const E = Aero.WORLDS[0], base = { height: 1.7, seed: 0 };
    const td = Aero.tune(ac, E, base, 'dist'), far = Aero.fly(ac, E, td), tt = Aero.tune(ac, E, base, 'time'), long = Aero.fly(ac, E, tt);
    if (V) console.log(size, p.id.padEnd(8), 'faces', faces.length, 'mass', (ac.mass * 1e3).toFixed(1), 'AR', ac.AR.toFixed(2), 'S', (ac.area * 1e4).toFixed(0), 'SM', ac.margin.toFixed(3), 'CD0', ac.CD0.toFixed(3),
      '| far', far.dist.toFixed(1), 'm', `v${td.speed.toFixed(1)} a${td.angle.toFixed(0)} t${td.trim.toFixed(1)}`, '| long', long.time.toFixed(1), 's', `v${tt.speed.toFixed(1)} a${tt.angle.toFixed(0)} t${tt.trim.toFixed(1)}`);
  }
}
// every slider setting must give a whole, symmetric plane that has wings
let worst = [9, -9], least = 99;
for (const st of STARTS) for (const w of [0, 50, 100]) for (const p of [0, 50, 100]) for (const body of [0, 100]) for (const taper of [0, 100]) for (const tips of [0, 100]) {
  const m = { start: st.id, w, p, body, taper, tips, tilt: 8 }, r = make('letter', m), { faces } = Fold.run('letter', r.steps), id = JSON.stringify(m);
  const { w: W, h: H } = Fold.SIZES.letter, total = faces.reduce((s, f) => s + Math.abs(Fold.area(Fold.flat(f))), 0);
  assert(Math.abs(total - W * H) < 0.05, id);
  const ac = Aero.measure(faces, r.shape, 75);
  assert(ac.ok && Math.abs(ac.lean) < 0.05, id + JSON.stringify(ac));
  const E = Aero.WORLDS[0]; let far = 0;
  for (const speed of [4, 7, 10]) for (const trim of [0, 4, 8, 14]) far = Math.max(far, Aero.fly(ac, E, { speed, angle: 10, height: 1.7, trim, turn: 0, seed: 0 }, false).dist);
  worst = [Math.min(worst[0], ac.margin), Math.max(worst[1], ac.margin)]; if (far < least) { least = far; if (V) console.log(far.toFixed(1), id, ac.margin.toFixed(2)); }
}
if (V) console.log('sliders: balance', worst, 'shortest best throw', least);
assert(least > 6, `a slider plane only flew ${least} m`);
// no air means a plain parabola
const moon = Aero.WORLDS.find(w => w.id === 'moon'), { w, h } = Fold.SIZES.letter;
const ac = Aero.measure(Fold.run('letter', PLANES[0].steps(w / 2, h)).faces, PLANES[0].shape(w / 2, h), 75);
const r = Aero.fly(ac, moon, { speed: 8, angle: 45, height: 0.02, trim: 5, turn: 0, seed: 0 });
assert(Math.abs(r.dist - 64 / moon.g) < 0.4, `moon range ${r.dist}`);
// the game: every flight ends with sane numbers, and a full set of upgrades goes much further
const Game = require('../js/game.js');
for (const place of Game.PLACES) {
  const go = n => { let far = 0; for (let i = 1; i <= 6; i++) {
    const c = Game.craft(ac, Object.fromEntries(Game.UPGRADES.map(u => [u.id, n])), place), run = Game.start(c, place, 1, i / 7); let k = 0;
    while (!run.done) { Game.step(run, Math.hypot(run.vx, run.vz) > c.vGlide * 1.6 ? 1 : 0, 1 / 30); if (run.h < 1.2) Game.boost(run); assert(++k < 20000 && Number.isFinite(run.x + run.h + run.pitch), `${place.id} flight never ended`); }
    assert(run.h < 0.1 || run.t > 400, `${place.id} stopped in mid air`); far += run.x / 6; } return far; };
  const low = go(0), high = go(8); if (V) console.log(place.id.padEnd(8), `no upgrades ${low.toFixed(0)} m, level 8 ${high.toFixed(0)} m`);
  assert(low > 8 && high > low * 4, `${place.id}: ${low} then ${high}`);
}
assert(Game.UPGRADES.every(u => Game.price(u.id, 5) > Game.price(u.id, 4)));
console.log('all good');
