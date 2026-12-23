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
// the game
const Game = require('../js/game.js'), { FT } = Game, plain = { fast: 1, float: 1, turn: 1 };
/* A player who steers at the next frame. skill 0 never touches anything. */
function play(mode, place, craft, seed, skill = 0.6, twist = '', secs = 1e9) {
  const run = Game.start(mode, place, craft, 0.9, seed, twist); let k = 0;
  while (!run.done && run.t < secs) {
    const f = Game.target(run), turn = f ? Math.atan2(Math.sin(Math.atan2(f.z - run.z, f.x - run.x) - run.yaw), Math.cos(Math.atan2(f.z - run.z, f.x - run.x) - run.yaw)) : 0;
    Game.step(run, skill ? { x: Game.clamp(turn * 2 * skill, -1, 1), y: f ? Game.clamp((f.y - run.y) * 0.1 * skill, -1, 1) : 0.1 } : { x: 0, y: 0 }, 1 / 30);
    if (skill && run.v < 13) Game.puff(run); if (skill && k % 200 === 150) Game.power(run);
    assert(++k < 40000, `${place.id} never ended`); assert(Number.isFinite(run.x + run.y + run.z + run.v + run.th + run.yaw + run.got), `${place.id} lost its numbers`);
    assert(run.y > Game.floorAt(place, run.x, run.z) - 1.5, `${place.id} went under the ground`); run.events.length = 0;
  }
  return run;
}
const mean = f => [0.07, 0.19, 0.31, 0.42, 0.56, 0.68, 0.81, 0.94].reduce((s, q) => s + f(q), 0) / 8;
for (const place of Game.PLACES) {
  const go = o => mean(q => Game.dist(play('far', place, Game.craft(plain, o), q)));
  const low = go({}), mid = go({ arm: 5 }), high = go({ arm: 10, gear: ['wings', 'prop', 'spring'] });
  if (V) console.log(place.id.padEnd(8), [low, mid, high].map(m => `${Math.round(m)} m`).join(', '));
  assert(low > 60 && mid > low * 1.3 && high > mid * 1.2, `${place.id}: ${low}, ${mid}, ${high}`);
  assert(mean(q => Game.dist(play('far', place, Game.craft(plain), q, 0))) > 40, `${place.id}: a throw nobody steers should still be fun`);
  const free = play('free', place, Game.craft(plain), 0.4, 0.8, '', 60); assert(!free.done && free.caught >= 5, `${place.id}: only ${free.caught} frames in a minute of free flying`);
  // all five things to find are there, not too far from the start
  const H = Game.home(place), seen = new Set(Game.spotsNear(place, H.x, H.z, 900).map(s => s.kind)); for (const s of place.spots) { assert(seen.has(s), `${place.id} has no ${s}`); assert(Game.SPOTS[s]); }
  // toon.js turns this text into graphics-card code
  assert(/^function \(x, z\) \{(\s*(let \w+ =|return)[^;?]*;)+\s*\}$/.test(Game.LAND[place.id].toString()), `${place.id} land cannot be drawn`); assert(!/[^\w.]\d+(?![\d.])/.test(Game.LAND[place.id].toString().replace(/^[^{]*/, '')), `${place.id}: write whole numbers as 1.0`);
}
const farm = Game.PLACES[0];
for (const id of Object.keys(Game.POWERS)) { const r = play('far', farm, Game.craft(plain, { arm: 3, power: id }), 0.3); assert(r.done && r.tally.power > 0, `${id} was never used`); play('free', farm, Game.craft(plain, { power: id }), 0.3, 0.8, '', 30); }
for (const t of Game.TWISTS) { const d = mean(q => Game.dist(play('far', farm, Game.craft(plain, { arm: 3 }), q, 0.6, t.id))), n = mean(q => Game.dist(play('far', farm, Game.craft(plain, { arm: 3 }), q))); if (V) console.log(t.id, (d / n).toFixed(2)); assert(d > n * 0.75 && d < n * 1.9, `${t.id} changes the distance ${d / n} times`); }
// planes to earn go up in distance, and each flies at least about as far as the one before
let was = 0; for (const p of Game.PRIZES) { const d = mean(q => Game.dist(play('far', farm, Game.craft(p, { arm: 5, power: p.power, long: p.long }), q))); if (V) console.log(p.id.padEnd(10), Math.round(p.at / FT), 'ft, flies', Math.round(d), 'm'); assert(Game.POWERS[p.power], p.id); if (!process.env.LOOK) assert(d > was * 0.62, `${p.id} flies ${d} m`); was = Math.max(was, d); }
assert(Game.PRIZES.every((p, i, a) => !i || p.at > a[i - 1].at)); assert(Math.abs(Game.GIFTS.reduce((s, g) => s + g[1], 0) - 1) < 1e-9);
// combos, marks and little goals
{ let best = 0; // someone who goes for whatever comes next should get combos
  for (const q of [0.2, 0.5, 0.8]) { const r = Game.start('far', farm, Game.craft(plain, { arm: 4 }), 1, q); while (!r.done) { const n = [...r.coins, ...r.frames, ...r.toys].filter(k => !k.got && k.x > r.x + 5).sort((a, b) => a.x - b.x)[0]; Game.step(r, n ? { x: Game.clamp((Math.atan2(n.z - r.z, n.x - r.x) - r.yaw) * 2.5, -1, 1), y: Game.clamp((n.y - r.y) * 0.15, -1, 1) } : { x: 0, y: 0 }, 1 / 30); } best = Math.max(best, r.topCombo); }
  if (V) console.log('best combo', best); assert(best >= 8, `best combo ${best}`);
  const m = Game.start('far', farm, Game.craft(plain), 1, 0.5); m.marks = [{ id: 'duck', at: 30 }]; let hits = 0; for (let i = 0; i < 200; i++) { Game.step(m, { x: 0, y: 0 }, 1 / 30); hits += m.events.splice(0).filter(e => e.type === 'mark').length; } assert.equal(hits, 1);
  for (let done = 0; done < 40; done += 3) { const t = Game.newTask(done, [], 400, () => 0.99 * ((done * 7) % 10) / 10); assert(t.n > 0 && t.pay > 0 && Game.TASKS[t.k].say(t.n, x => `${x}`)); }
  const tasks = [{ k: 'coin', n: 3, have: 0, pay: 1 }, { k: 'combo', n: 4, have: 0, pay: 1 }, { k: 'frame', n: 999, have: 0, pay: 1 }], got = []; const q = Game.start('far', farm, Game.craft(plain, { arm: 6 }), 1, 0.5); while (!q.done) { const f = Game.target(q); Game.step(q, { x: 0, y: f ? Game.clamp((f.y - q.y) * 0.1, -1, 1) : 0 }, 1 / 30); got.push(...Game.track(tasks, q)); }
  assert.equal(tasks[0].have, Math.min(3, q.tally.coin || 0)); assert.equal(tasks[2].have, q.tally.frame || 0); assert(new Set(got).size === got.length, 'a goal was paid twice'); }
assert(Game.armCost(5) > Game.armCost(4));
console.log('all good');
