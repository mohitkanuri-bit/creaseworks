/* Flight model.
 *
 * measure() reads the numbers straight off the folded paper: wing area, span,
 * balance point, how the weight is spread. fly() then integrates the throw.
 * Lift and drag are textbook thin-wing formulas with a flat-plate stall, so
 * treat distances as "about right", not as a promise. Pitch is simulated
 * fully (stalls, swoops and loops are real results); turning is simplified.
 */
(function (root) {
  const Fold = typeof module !== 'undefined' ? require('./fold.js') : root.Fold;
  const RAD = Math.PI / 180;

  const WORLDS = [
    { id: 'earth', name: 'Earth', g: 9.81, rho: 1.225, note: 'Sea level, no wind. Home turf.' },
    { id: 'mars', name: 'Mars', g: 3.71, rho: 0.02, note: 'About 1/60 of our air. Wings barely bite, so speed is everything.' },
    { id: 'titan', name: 'Titan', g: 1.35, rho: 5.4, note: 'Thick air, feeble gravity. Flights last about four times as long as at home.' },
    { id: 'moon', name: 'Moon', g: 1.62, rho: 0, note: 'No air at all. Your plane is now a fancy rock.' },
    { id: 'venus', name: 'Venus', g: 8.87, rho: 65, note: 'Air so dense it is like throwing underwater. Ignore the 460 °C.' },
    { id: 'iss', name: 'Space station', g: 0, rho: 1.2, note: 'Air but no weight, inside a module 11 m long. With nothing pulling it down, any upward bend curves it into the ceiling.' },
  ];

  /* faces: folded stack. shape: {nose, tail, tips, dihedral}. gsm: paper weight. */
  function measure(faces, shape, gsm) {
    const b = Fold.bounds(faces), L = b.nose - b.tail;
    const k = (shape.nose - shape.tail) / L, len = Math.hypot(1, k);
    const along = [k / len, 1 / len];                       // wing crease direction, tail to nose
    const out = [along[1], -along[0]];                      // away from the body
    const xAt = y => shape.tail + k * (y - b.tail);         // crease position at y
    const polys = faces.map(Fold.flat);
    const tipX = b.half - shape.tips;

    const step = 0.3, bins = [];
    let S = 0, fin = 0, keel = 0;
    for (let x = step / 2; x < b.half; x += step) for (let y = b.tail + step / 2; y < b.nose; y += step) {
      const q = [x, y];
      if (!polys.some(p => Fold.inside(p, q, 0))) continue;
      const a = step * step;
      if (x < xAt(y)) { keel += a; continue; }
      if (shape.tips && x > tipX) { fin += a; continue; }
      const s = (x - xAt(y)) * out[0], t = x * along[0] + y * along[1];
      const i = Math.floor(s / 0.6), B = bins[i] || (bins[i] = { a: 0, le: -Infinity });
      B.a += a; B.le = Math.max(B.le, t); S += a;
    }
    let c2 = 0, ac = 0, span = 0;
    bins.forEach((B, i) => {
      const c = B.a / 0.6;
      c2 += c * B.a; ac += (B.le - 0.25 * c) * B.a;
      if (c > 0.5) span = (i + 1) * 0.6;
    });
    let m = 0, cg = 0, I = 0;
    const parts = faces.map(f => {
      const p = Fold.flat(f), a = Math.abs(Fold.area(p)), c = Fold.centroid(p);
      return { a, t: Math.abs(c[0]) * along[0] + c[1] * along[1], r: Math.max(...p.map(q => q[1])) - Math.min(...p.map(q => q[1])) };
    });
    parts.forEach(p => { m += p.a; cg += p.a * p.t; });
    cg /= m;
    const lean = polys.reduce((t, p) => t + Fold.centroid(p)[0] * Math.abs(Fold.area(p)), 0) / m;
    parts.forEach(p => { I += p.a * ((p.t - cg) ** 2 + p.r * p.r / 18); });
    const kg = gsm * 1e-7;                                  // g/m² to kg/cm²
    if (S < 8 || span < 1) return { ok: false, mass: m * kg };
    const mac = c2 / S; ac /= S;
    const cosd = Math.cos(shape.dihedral * RAD);
    const area = 2 * S * cosd * 1e-4, spanM = (2 * span * cosd + 0.8) / 100;
    const AR = spanM * spanM / area;
    const thick = Math.max(...Fold.levels(faces)) + 1;
    return {
      ok: true, lean, mass: m * kg, area, span: spanM, AR, mac: mac / 100,
      margin: (cg - ac) / mac, cg, inertia: I * kg * 1e-4,
      length: L / 100, thick,
      CLa: 2 * Math.PI * AR / (2 + Math.sqrt(AR * AR + 4)),
      CD0: 0.010 + 0.011 * (1 + (keel + fin) / S) + 0.0004 * thick,
      k: 1 / (Math.PI * 0.78 * AR * (shape.tips ? 1.12 : 1)),
      steady: Math.max(0.15, shape.dihedral / 8 + fin / S),
    };
  }

  /* throw: {speed m/s, angle deg, height m, trim deg, turn -1..1, seed} */
  function fly(ac, world, th, keep = true) {
    const { g, rho } = world, iss = world.id === 'iss';
    const S = ac.area || 0.01, m = ac.mass, c = ac.mac || 0.1;
    const I = Math.max(1e-7, (ac.inertia || 1e-5) + rho * Math.PI * c ** 4 * (ac.span || 0.1) / 128);
    const SM = ac.ok ? ac.margin : -0.3;
    const Cm0 = 0.0042 * th.trim;
    let x = 0, y = 0, h = th.height, psi = 0, phi = 0, q = 0, t = 0;
    let vx = th.speed * Math.cos(th.angle * RAD), vz = th.speed * Math.sin(th.angle * RAD), th0 = th.angle * RAD;
    let turned = 0, loops = 0, top = h, end = 'landed', nextKeep = 0;
    const pts = [], lim = keep ? 120 : 60;
    const wob = (th.seed || 0) * 0.12 / (ac.steady || 1);
    const snap = () => pts.push([t, x, h, y, th0, psi, phi]);
    while (t < lim) {
      const V = Math.hypot(vx, vz) || 1e-6;
      let a = th0 - Math.atan2(vz, vx);
      a = Math.atan2(Math.sin(a), Math.cos(a));
      const qs = 0.5 * rho * V * V * S;
      const w = 1 / (1 + Math.exp((Math.abs(a) - 0.36) / 0.05)); // 1 attached, 0 stalled
      const cl1 = (ac.CLa || 1) * Math.sin(a), cd1 = (ac.CD0 || 0.1) + (ac.k || 0.5) * cl1 * cl1;
      const cl0 = 1.05 * Math.sin(2 * a), cd0 = 0.05 + 1.7 * Math.sin(a) ** 2;
      const CL = w * cl1 + (1 - w) * cl0, CD = w * cd1 + (1 - w) * cd0;
      const CN = CL * Math.cos(a) + CD * Math.sin(a);
      const damp = Math.max(-0.5, Math.min(0.5, q * c / (2 * V)));
      // On a thin flat wing the centre of pressure slides from the quarter chord
      // back towards the middle as the angle grows. That shift is what lets a
      // paper plane with no tail trim itself (Li et al., J. Fluid Mech., 2022).
      const slide = 0.25 * Math.min(1, Math.abs(a) / 0.36);
      const Cm = Cm0 * (w + 0.3) - (SM + slide) * CN - 1.6 * damp;
      const ux = vx / V, uz = vz / V, lift = qs * CL * Math.cos(phi);
      const axx = (-qs * CD * ux - lift * uz) / m, azz = (-qs * CD * uz + lift * ux) / m - g;
      const rate = rho * V * S * 3 / (2 * m), pit = Math.sqrt(Math.abs(qs * c * (Math.abs(SM) + 0.3) * 3 / I));
      const dt = Math.min(keep ? 0.005 : 0.008, 0.25 / (rate + 1e-9), 0.2 / (pit + 1e-9));
      if (keep && t >= nextKeep) { snap(); nextKeep = t + 1 / 60; }
      vx += axx * dt; vz += azz * dt;
      q += qs * c * Cm / I * dt; q = Math.max(-40, Math.min(40, q));
      th0 += q * dt; turned += q * dt;
      loops = Math.max(loops, Math.floor(Math.abs(turned) / (2 * Math.PI)));
      if (rho > 0) {
        const aim = Math.max(-0.9, Math.min(0.9, th.turn * 0.6 + wob + (ac.lean || 0) * 0.8));
        phi += (aim - phi) * Math.min(1, 1.6 * dt);
        psi += Math.max(-6, Math.min(6, qs * CL * Math.sin(phi) / (m * V))) * dt;
      }
      x += vx * Math.cos(psi) * dt; y += vx * Math.sin(psi) * dt; h += vz * dt; t += dt;
      top = Math.max(top, h);
      if (iss) {
        if (Math.abs(x - 5) > 5.5 || Math.abs(y) > 1.1 || h < 0 || h > 2.2) { end = 'hit the wall'; break; }
      } else if (h <= 0.02) { h = 0.02; break; }
    }
    if (t >= lim) end = 'still flying';
    if (keep) snap();
    return { pts, dist: Math.hypot(x, y), x, y, time: t, top, loops, end };
  }

  /* Search for a good throw. goal is 'dist' or 'time'. */
  function tune(ac, world, base, goal) {
    let best = null, th0 = null;
    const score = th => {
      const r = fly(ac, world, th, false);
      const v = goal === 'time' ? r.time : r.dist;
      if (!best || v > best) { best = v; th0 = th; }
    };
    for (const speed of [3, 5, 7, 9, 12]) for (const angle of [-5, 5, 15, 30, 45]) for (const trim of [0, 2, 4, 7, 11, 16])
      score({ ...base, speed, angle, trim, turn: 0, seed: 0 });
    for (let s = 1; s > 0.2; s /= 2) {
      const o = th0;
      for (const ds of [-1.5, 0, 1.5]) for (const da of [-7, 0, 7]) for (const dt of [-1.5, 0, 1.5])
        score({ ...o, speed: Math.min(12, Math.max(1, o.speed + ds * s)), angle: Math.max(-20, Math.min(60, o.angle + da * s)), trim: Math.max(-5, Math.min(20, o.trim + dt * s)) });
    }
    return { ...th0, seed: base.seed };
  }

  const Aero = { WORLDS, measure, fly, tune };
  if (typeof module !== 'undefined') module.exports = Aero; else root.Aero = Aero;
})(this);
