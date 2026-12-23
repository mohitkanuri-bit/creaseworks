// node test/run.js
const assert = require('assert'), Fold = require('../js/fold.js'), Aero = require('../js/aero.js'), PLANES = require('../js/planes.js');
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
// no air means a plain parabola
const moon = Aero.WORLDS.find(w => w.id === 'moon'), { w, h } = Fold.SIZES.letter;
const ac = Aero.measure(Fold.run('letter', PLANES[0].steps(w / 2, h)).faces, PLANES[0].shape(w / 2, h), 75);
const r = Aero.fly(ac, moon, { speed: 8, angle: 45, height: 0.02, trim: 5, turn: 0, seed: 0 });
assert(Math.abs(r.dist - 64 / moon.g) < 0.4, `moon range ${r.dist}`);
console.log('all good');
