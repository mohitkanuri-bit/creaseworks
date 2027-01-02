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
// every script can be read, even the ones only a browser runs
{ const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..', 'js'), page = fs.readFileSync(path.join(dir, '..', 'index.html'), 'utf8'); for (const f of fs.readdirSync(dir)) { new (require('vm').Script)(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }); assert(page.includes(`js/${f}`), `${f} is not on the page`); } }
// the game
const Game = require('../js/game.js'), { FT } = Game, plain = { fast: 1, float: 1, turn: 1, tough: 1 }, fs = require('fs'), path = require('path'), text = f => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8');
/* A player who heads for whatever is next. skill 0 never touches anything. */
function play(place, craft, seed, { skill = 0.7, twist = '', marks = [], each } = {}) {
  const run = Game.start(place, craft, 0.9, seed, twist); run.marks = marks; run.seen = {}; let k = 0, aim = null;
  while (!run.done) {
    if (skill && k % 6 === 0) aim = [...run.coins, ...run.frames, ...run.toys].filter(q => !q.got && !q.met && q.x > run.x + 6 && q.x < run.x + 110).sort((a, b) => a.x + Math.abs(a.z - run.z) * 2.2 - b.x - Math.abs(b.z - run.z) * 2.2)[0];
    const away = aim ? Math.atan2(aim.z - run.z, aim.x - run.x) - run.yaw : 0, climb = aim && aim.kind !== 'warm' ? Math.atan2(aim.y - run.y, Math.max(6, aim.x - run.x)) - run.th : 0;
    Game.step(run, skill ? { x: Game.clamp(away * 2.6 * skill, -1, 1), y: Game.clamp(climb * 2 * skill, -1, 1) } : { x: 0, y: 0 }, 1 / 30);
    if (skill && run.v < 13 && k % 12 === 0) Game.puff(run); if (skill && k % 50 === 49) Game.power(run);
    assert(++k < 80000, `${place.id} never ended`); assert(Number.isFinite(run.x + run.y + run.z + run.v + run.th + run.yaw + run.roll + run.aoa + run.got), `${place.id} lost its numbers`);
    assert(run.y > Game.floorAt(place, run.x, run.z) - 1.5, `${place.id} went under the ground`); for (const e of run.events) run.seen[e.type] = (run.seen[e.type] || 0) + 1; if (each) each(run); run.events.length = 0;
  }
  return run;
}
const SEEDS = [0.07, 0.19, 0.31, 0.42, 0.56, 0.68, 0.81, 0.94], mean = (f, n = 8) => SEEDS.slice(0, n).reduce((s, q) => s + f(q), 0) / n, most = id => Game.UPS.find(u => u.id === id).max;
for (const place of Game.PLACES) {
  const go = o => mean(q => Game.dist(play(place, Game.craft(plain, o), q)));
  const low = go({}), mid = go({ up: { arm: 5, paper: 5, wings: 3, puff: 3 } }), high = go({ up: { arm: 10, paper: 10, wings: 5 }, gear: ['wings', 'prop', 'spring'] });
  if (V) console.log(place.id.padEnd(8), [low, mid, high].map(m => `${Math.round(m)} m`).join(', '));
  assert(low > 60 && mid > low * 1.2 && high > mid * 1.2, `${place.id}: ${low}, ${mid}, ${high}`);
  assert(mean(q => Game.dist(play(place, Game.craft(plain), q, { skill: 0 }))) > 40, `${place.id}: a throw nobody steers should still be fun`);
  // all five things to find are there, not too far from the start
  const H = Game.home(place), seen = new Set(Game.spotsNear(place, H.x, H.z, 900).map(s => s.kind)); for (const s of place.spots) { assert(seen.has(s), `${place.id} has no ${s}`); assert(Game.SPOTS[s]); }
  // toon.js turns this text into graphics-card code
  assert(/^function \(x, z\) \{(\s*(let \w+ =|return)[^;?]*;)+\s*\}$/.test(Game.LAND[place.id].toString()), `${place.id} land cannot be drawn`); assert(!/[^\w.]\d+(?![\d.])/.test(Game.LAND[place.id].toString().replace(/^[^{]*/, '')), `${place.id}: write whole numbers as 1.0`);
}
const farm = Game.PLACES[0], some = { arm: 4, paper: 4 };
// steering: hands off is dead straight, a held turn levels out by itself, and letting go curves home without swinging past
{ const go = (hand, secs, r = Object.assign(Game.start(farm, Game.craft({ ...plain, tough: 9 }, { up: { arm: 9, paper: 9 } }), 0.9, 0.3), { next: 1e9 })) => { for (let i = 0; i < secs * 60; i++) { r.y = Math.max(r.y, 30); Game.step(r, hand, 1 / 60); } return r; };
  for (const p of Object.keys(Game.POWERS)) { const r = Game.start(farm, Game.craft(plain, { power: p, up: { arm: 9 } }), 1, 0.4); r.next = 1e9; r.coins = []; r.toys = []; r.frames = []; r.charge = 1; Game.power(r); for (let i = 0; i < 400 && !r.done; i++) Game.step(r, { x: 0, y: 0 }, 1 / 60); assert(Math.abs(r.yaw) < 1e-6 && Math.abs(r.roll) < 1e-6, `${p} turns by itself`); }
  for (const x of [1, -1]) { const r = go({ x, y: 0 }, 5); assert(Math.abs(r.yaw) > 0.7 && r.yaw * x > 0 && Math.abs(r.yaw) < 0.95, `turned to ${r.yaw}`); assert(Math.abs(r.roll) < 0.1, `still leaning ${r.roll} without turning`); let past = 0; for (let i = 0; i < 30; i++) { go({ x: 0, y: 0 }, 0.4, r); past = Math.min(past, r.yaw * x); } assert(Math.abs(r.yaw) < 0.08 && past > -0.03, `came home to ${r.yaw}, past ${past}`); } }
// how planes move: every one has an entry, and nothing jumps
{ require('../js/alive.js'); global.THREE = global.THREE || require('../vendor/three.min.js'); const A = global.Alive.make(); for (const p of Game.PRIZES) { assert(global.Alive.MOVES[p.id], `${p.id} does not move`); A.set(p.id, { nose: 15, tail: -15, half: 15, back: 3, keel: -3 }); let was = null; const all = () => ['uWing', 'uRear', 'uBody', 'uMore', 'uLast'].flatMap(k => A.u[k].value.toArray()).concat(A.u.uWave.value.y, A.u.uWave.value.z, A.spin, A.flame);
  for (let i = 0; i < 900; i++) { const k = Math.floor(i / 90); A.tick(1 / 60, { air: k > 0, still: k > 8, load: [0, 1.6, -0.8, 0][k % 4], x: [0, 1, -1][k % 3], y: [0, -1, 1][k % 3], climb: [0, 0.7, -0.5][k % 3], push: k % 4 === 2 ? 1 : 0, slow: k % 5 === 4 ? 1 : 0, tired: k / 10, speed: 5 + k * 6 }); const now = all(); assert(now.every(Number.isFinite), `${p.id} lost its numbers`); if (was) now.forEach((v, j) => assert(Math.abs(v - was[j]) < (global.Alive.MOVES[p.id].kind === 'buzz' ? 0.75 : 0.3), `${p.id} jumps: ${j} ${was[j]} to ${v}`)); was = now; } } }
for (const id of Object.keys(Game.POWERS)) for (const place of [farm, Game.PLACES.find(p => p.id === 'moon')]) { const r = play(place, Game.craft(plain, { up: some, power: id }), 0.3); assert(r.tally.power > 0, `${id} was never used`); }
const usual = mean(q => Game.dist(play(farm, Game.craft(plain, { up: some }), q)));
for (const t of Game.TWISTS) { const d = mean(q => Game.dist(play(farm, Game.craft(plain, { up: some }), q, { twist: t.id }))); if (V) console.log(t.id, (d / usual).toFixed(2)); assert(d > usual * 0.75 && d < usual * 1.9, `${t.id} changes the distance ${d / usual} times`); }
// planes to win wait farther and farther out, and each flies at least about as far as the one before
let was = 0; for (const p of Game.PRIZES) { let d = 0; for (let i = 0; i < 24; i++) d += Game.dist(play(farm, Game.craft(p, { up: some, power: p.power, long: p.long }), (i * 0.618034 + 0.05) % 1)) / 24; if (V) console.log(p.id.padEnd(10), Math.round(p.at / FT), 'ft, flies', Math.round(d), 'm'); assert(d > was * 0.82, `${p.id} flies ${d} m`); was = Math.max(was, d); }
assert(Game.PRIZES.every((p, i, a) => !i || p.at > a[i - 1].at)); assert(Math.abs(Game.GIFTS.reduce((s, g) => s + g[1], 0) - 1) < 1e-9);
// every plane and add-on has a model, and every power and upgrade an icon
{ const m = text('models.js'), i = text('play.js').match(/const ICON = \{[^}]*\}/)[0]; for (const p of [...Game.PRIZES, ...Game.GEAR]) assert(m.includes(`\n    ${p.id}: {`), `no model for ${p.id}`); for (const [kind, ids] of [['plane', Game.PRIZES.flatMap(p => [p.id, ...Game.paintsOf(p.id).map(c => `${p.id}-${c}`)])], ['gear', Game.GEAR.map(g => g.id)], ['spot', Object.keys(Game.SPOTS)]]) for (const id of ids) assert(fs.existsSync(path.join(__dirname, '..', 'img', `${kind}-${id}.webp`)), `no picture for ${kind} ${id}. Run node test/pictures.js`); for (const id of [...Object.keys(Game.POWERS), ...Game.UPS.map(u => u.id)]) assert(new RegExp(`\\b${id}: '`).test(i), `no icon for ${id}`); for (const p of Game.PRIZES) assert(Game.POWERS[p.power], p.id); }
// upgrades cost more each time, and each one does what it says
for (const u of Game.UPS) for (let n = 1; n < u.max; n++) assert(Game.upCost(u.id, n) > Game.upCost(u.id, n - 1), `${u.id} ${n}`);
{ const got = up => mean(q => play(farm, Game.craft(plain, { up }), q).got), gifts = up => SEEDS.reduce((s, q) => s + (play(farm, Game.craft(plain, { up: { ...some, ...up } }), q).seen.gift || 0), 0); assert(got({ ...some, coins: most('coins') }) > got(some) * 2); assert(gifts({ luck: most('luck') }) >= gifts({}), 'luck brings presents'); }
// the help is small, so it takes many throws to tell it from luck
const LOTS = [...Array(40)].map((_, i) => (i * 0.618034 + 0.05) % 1), often = o => LOTS.reduce((s, q) => s + Game.dist(play(farm, Game.craft(plain, { up: some, ...o }), q)), 0) / LOTS.length, typical = often({});
for (const id of ['arm', 'paper', 'wings', 'puff', 'power', 'bounce']) { const d = often({ up: { ...some, [id]: most(id) } }); if (V) console.log(id, (d / typical).toFixed(2)); assert(d > typical * 1.04, `${id} hardly helps: ${d / typical}`); }
for (const g of Game.GEAR) { const d = often({ gear: [g.id] }); if (V) console.log(g.id, (d / typical).toFixed(2)); assert(d > typical * (['clip', 'straws', 'spring', 'skis', 'fan', 'wings', 'sail', 'prop', 'battery', 'helper', 'band'].includes(g.id) ? 1.02 : 0.93), `${g.id} hardly helps: ${d / typical}`); }
// no invisible wall: a new plane keeps its speed past any distance it gets to, and a good throw goes a long way
{ const far = [], late = []; for (const q of LOTS) { const r = play(farm, Game.craft(plain), q, { each: r => { const d = Game.dist(r) / FT; if (d > 500 && d < 1500 && !r.slide) late.push(r.speed); } }); far.push(Game.dist(r) / FT); } far.sort((a, b) => a - b); if (V) console.log('new plane:', far.filter((_, i) => i % 8 === 0).map(Math.round).join(', '), 'ft, still at', mean(i => late[Math.floor(i * late.length)]).toFixed(0), 'm/s');
  assert(far[20] > 1500, `a usual first throw is only ${far[20]} ft`); assert(far[39] > far[20] * 1.25, 'flying well should pay'); assert(late.reduce((a, b) => a + b) / late.length > 32, 'the plane is being held back'); }
// a little something every mile
{ let n = 0; const r = play(farm, Game.craft(Game.PRIZES[12], { up: { arm: 10, paper: 10, wings: 8, puff: 6, power: 6 }, power: 'soar' }), 0.4, { each: r => { for (const e of r.events) if (e.type === 'mile') assert.equal(e.count, ++n); } }); assert(n >= 2 && n === Math.floor(Game.dist(r) / r.mile), `${n} miles in ${Game.dist(r)} m`); }
// the first plane is easy, the last one needs the workshop, and every throw comes to an end
{ const duck = Game.PRIZES[0], last = Game.PRIZES[Game.PRIZES.length - 1], full = Object.fromEntries(Game.UPS.map(u => [u.id, u.max])), all = Game.craft(last, { up: full, gear: ['prop', 'wings', 'fan', 'band', 'straws'], power: last.power, long: last.long, stars: 3 });
  assert(SEEDS.filter(q => Game.dist(play(farm, Game.craft(plain), q)) > duck.at).length >= 4, 'the duck should not take long'); assert(SEEDS.slice(0, 3).every(q => Game.dist(play(farm, Game.craft(last, { power: last.power, long: last.long }), q)) < last.at * 0.7), 'the phoenix is too easy');
  const best = SEEDS.slice(0, 3).map(q => play(farm, all, q)); if (V) console.log('everything:', best.map(r => `${Math.round(Game.dist(r) / FT)} ft in ${Math.round(r.secs)} s`).join(', ')); assert(best.some(r => Game.dist(r) > last.at), 'nobody could win the phoenix'); assert(best.every(r => r.secs < 170), 'the longest throws drag on'); }
// short, fast throws: under a minute at first, quicker the farther you get, and never a slow crawl at the end
{ const early = [], later = [], end = [], secs = []; for (const q of LOTS) { const all = [], r = play(farm, Game.craft(plain, { up: some }), q, { each: r => { if (!r.slide) all.push(r.speed); } }), n = all.length, m = l => l.reduce((a, b) => a + b, 0) / l.length; secs.push(r.secs); early.push(m(all.slice(0, 60))); later.push(m(all.slice(n * 0.3, n * 0.7))); end.push(m(all.slice(n * 0.8))); } const m = l => l.reduce((a, b) => a + b, 0) / l.length; if (V) console.log(`a throw: ${m(secs).toFixed(0)} s, ${[early, later, end].map(l => m(l).toFixed(0)).join(', ')} m/s`);
  assert(m(secs) > 20 && m(secs) < 60, `an early throw takes ${m(secs)} s`); assert(m(later) > m(early) * 1.3, 'it should get faster'); assert(m(end) > m(early) * 0.9, 'it should not slow down at the end'); }
// the golden bird: it comes along, stays just ahead, starts a rush when caught, and costs nothing when it gets away
{ const go = (catching, place = farm) => { const r = Object.assign(Game.start(place, Game.craft(plain, { up: some }), 1, 0.5), { hunt: 0.5 }), seen = {}; let far = 0, got = 0; for (let i = 0; i < 60 * 9 && !seen.gold; i++) { r.v = Math.max(r.v, 16); r.y = Math.max(r.y, Game.floorAt(place, r.x, r.z) + 5); r.slide = false; if (!catching) r.y += 1; r.coins = []; r.frames = []; r.toys = []; const b = r.bird; if (b) { far = Math.max(far, Math.hypot(b.x - r.x, b.z - r.z)); if (catching && b.t > 2) { r.z += (b.z - r.z) * 0.2; r.y += (b.y - r.y) * 0.2; } } got = r.got; Game.step(r, { x: 0, y: 0 }, 1 / 60); assert(r.got >= got, 'coins were taken away'); for (const e of r.events.splice(0)) seen[e.type] = 1; } return { r, seen, far }; };
  for (const place of Game.PLACES) { const a = go(true, place); assert(a.seen.bird && a.seen.gold && a.r.rush > 0 && a.r.charge === 1 && a.far < 75, `the golden bird, ${place.id}`); } const b = go(false); assert(b.seen.bird && !b.seen.gold && !b.r.bird && b.r.hunt > 5, 'it should fly off'); }
// upgrading must not lift you out of the fun: fast planes stay near the ground too
{ const last = Game.PRIZES[Game.PRIZES.length - 1], H = []; for (const q of SEEDS) play(farm, Game.craft(last, { up: Object.fromEntries(Game.UPS.map(u => [u.id, u.max])), gear: ['prop', 'wings'], power: last.power, long: last.long }), q, { each: r => H.push(r.y - Game.floorAt(farm, r.x, r.z)) }); H.sort((a, b) => a - b); const mid = H[H.length >> 1]; if (V) console.log(`the best plane flies ${mid.toFixed(0)} m up`); assert(mid < 32, `too high up: ${mid} m`); }
// stuck for a while? a friendly wind helps, more and more, but never without end
{ const go = n => Game.craft(plain, { up: some, waited: n }).tough; assert(go(0) === go(3) && go(4) > go(3) && go(8) > go(4) && go(12) === go(99) && go(99) < go(0) * 2, 'the friendly wind'); }
// the rush: exciting things fill it, it is faster and pays double, the ground is harmless, and it ends
{ const go = () => Object.assign(Game.start(farm, Game.craft(plain, { up: some }), 1, 0.5), { next: 1e9, hunt: 1e9 }), r = go(), calm = go(), seen = {}, coin = r => ({ x: r.x + 30, y: r.y, z: r.z, got: 0 }); for (let i = 0; i < 5; i++) Game.near(r); assert(r.rush > 0 && r.tally.rush === 1, 'close calls start a rush'); r.v = calm.v; for (let i = 0; i < 20; i++) { Game.step(r, { x: 0, y: 0 }, 1 / 60); Game.step(calm, { x: 0, y: 0 }, 1 / 60); } assert(r.speed > calm.speed * 1.1, 'a rush is faster');
  const was = r.got; r.coins = [{ x: r.x + 2, y: r.y, z: r.z, got: 0 }]; Game.step(r, { x: 0, y: 0 }, 1 / 60); assert(r.got - was >= 2 * r.worth, 'coins count double'); r.combo = 0; for (let i = 0; i < 60 * 15 && !r.done; i++) { r.y = Math.max(r.y, 20); r.coins = []; Game.step(r, { x: 0, y: 0 }, 1 / 60); for (const e of r.events.splice(0)) seen[e.type] = 1; } assert(seen.cool && r.rush === 0, 'a rush ends');
  let lines = 0, rushes = 0; for (const q of LOTS) { const r = play(farm, Game.craft(plain, { up: some }), q); lines += r.tally.line || 0; rushes += r.tally.rush || 0; } if (V) console.log(`${(rushes / LOTS.length).toFixed(1)} rushes and ${(lines / LOTS.length).toFixed(2)} whole rows of hoops a throw`); assert(rushes > LOTS.length * 0.8, 'rushes are too rare'); assert(lines > 1, 'nobody can fly the hoops'); }
// flying: a lean turns the plane, warm air lifts, slow planes stall, and good landings pay
{ const fly = (stick, set) => { const r = Game.start(farm, Game.craft(plain, { up: some }), 1, 0.5); r.y += 40; r.next = 1e9; Object.assign(r, set); for (let i = 0; i < 24; i++) Game.step(r, stick, 1 / 30); return r; }, still = { x: 0, y: 0 };
  const right = fly({ x: 1, y: 0 }), left = fly({ x: -1, y: 0 }), ahead = fly(still), warm = Game.start(farm, Game.craft(plain, { up: some }), 1, 0.5); assert(right.roll > 0.3 && right.z > left.z + 6 && left.roll < -0.3); { const level = x => { const r = Object.assign(Game.start(farm, Game.craft(plain, { up: some }), 1, 0.5), { next: 1e9, hunt: 1e9, y: 14, th: 0, v: 20, warm: 0 }); for (let i = 0; i < 40; i++) Game.step(r, { x, y: 0 }, 1 / 60); return r.y; }; assert(level(1) < level(0) - 0.2 && level(-1) < level(0) - 0.2, 'a steep lean costs height'); }
  assert(fly(still, { v: 7 }).stall > fly(still, { v: 25 }).stall); assert(fly(still, { v: 40, th: 0 }).th > fly(still, { v: 12, th: 0 }).th, 'a fast plane lifts its nose');
  const lifted = fly(still, { toys: [{ kind: 'warm', x: warm.x + 14, z: warm.z, y: 0, R: 40, tall: 90, got: 0 }] }); assert(lifted.y > ahead.y + 4 && lifted.tally.warm === 1, 'warm air should lift');
  let seen = {}; for (const q of SEEDS) { const r = play(farm, Game.craft(plain, { gear: ['band'] }), q, { each: r => { if (r.y - Game.floorAt(farm, r.x, r.z) < 3 && r.v < 12) r.sy = 0.6; } }); for (const k in r.seen) seen[k] = (seen[k] || 0) + r.seen[k]; } assert(seen.fling === SEEDS.length, 'the rubber band flings once a throw'); assert(seen.skim > 0 && seen.soft > 0, JSON.stringify(seen)); }
// combos, marks, stars and little goals
{ const best = Math.max(...SEEDS.map(q => play(farm, Game.craft(plain, { up: some }), q).topCombo)); if (V) console.log('best combo', best); assert(best >= 8, `best combo ${best}`);
  let hits = 0; play(farm, Game.craft(plain), 0.5, { marks: [{ id: 'duck', at: 30 }], each: r => { hits += r.events.filter(e => e.type === 'mark').length; } }); assert.equal(hits, 1);
  // close calls need something tall to fly past, in every place
  { const toon = require('fs').readFileSync(require('path').join(__dirname, '../js/toon.js'), 'utf8'), plants = new Function(`${toon.slice(toon.indexOf('const low = h'), toon.indexOf('  /* The skin of each place'))} return PLANTS;`)(), tops = new Function(`${toon.match(/const TOPS = .*/)[0]} return TOPS;`)();
    for (const p of Game.PLACES) { const tall = plants[p.id].big.filter(b => tops[b[0]]).reduce((n, b) => n + b[1], 0) / plants[p.id].cell ** 2; assert(tall > 0.0009, `too few trees to skim past in ${p.id}`); } }
  // medals: each farther and worth more than the last, never on top of a plane's mark, and the best plane can win gold in every place
  const M = Game.MEDALS; for (let i = 1; i < M.length; i++) assert(M[i].at > M[i - 1].at && M[i].pay > M[i - 1].pay); for (const m of M) for (const p of Game.PRIZES) assert(Math.abs(m.at - p.at) >= 60, `the ${m.id} medal hides the ${p.id}`);
  { const last = Game.PRIZES[Game.PRIZES.length - 1], up = Object.fromEntries(Game.UPS.map(u => [u.id, u.max])), gear = ['prop', 'wings', 'fan', 'skis', 'band']; for (const p of Game.PLACES) assert(SEEDS.some(q => Game.dist(play(p, Game.craft(last, { up, gear, power: last.power, long: last.long, stars: 3 }), q)) > M[2].at), `no gold medal in ${p.id}`); }
  for (const p of Game.PLACES) { const won = Game.TRAILS.filter(t => t.page === p.id); assert(won.length === 1 && !won[0].cost && p.spots.length === 5, `${p.id} needs five stickers and one trail that is won, not sold`); }
  assert.deepEqual([0, 1999, 2000, 8000, 1e6].map(Game.starsOf), [0, 0, 1, 2, 3]); assert(Game.pay(play(farm, Game.craft(plain), 0.5)) > 0);
  for (let done = 0; done < 80; done += 3) { const t = Game.newTask(done, [], 400, () => 0.99 * ((done * 7) % 10) / 10); assert(t.n > 0 && t.pay > 0 && Game.TASKS[t.k].say(t.n, x => `${x}`)); }
  const tasks = [{ k: 'coin', n: 3, have: 0, pay: 1 }, { k: 'combo', n: 4, have: 0, pay: 1 }, { k: 'frame', n: 999, have: 0, pay: 1 }], got = [], r = play(farm, Game.craft(plain, { up: some }), 0.5, { each: q => got.push(...Game.track(tasks, q)) });
  assert.equal(tasks[0].have, Math.min(3, r.tally.coin || 0)); assert.equal(tasks[2].have, r.tally.frame || 0); assert(new Set(got).size === got.length, 'a goal was paid twice'); }
console.log('all good');
