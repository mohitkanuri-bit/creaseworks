/* Fold engine.
 *
 * A sheet is a stack of convex faces, bottom to top. Each face remembers its
 * shape on the original flat sheet (s) and the affine map (m) that carries it
 * to where it sits now. A fold is "take the point at a and lay it on b": the
 * crease is the perpendicular bisector, exactly as with real paper.
 *
 * Units are centimetres. x runs across the sheet with 0 on the centre line,
 * y runs from the tail (0) to the nose edge, z points at the viewer.
 */
(function (root) {
  const EPS = 1e-6;
  const SIZES = { letter: { w: 21.59, h: 27.94, name: 'Letter' }, a4: { w: 21, h: 29.7, name: 'A4' } };

  const ap = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
  const mul = (a, b) => [
    a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const flat = f => f.s.map(p => ap(f.m, p));

  function area(poly) {
    let a = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a / 2;
  }

  function centroid(poly) {
    let a = 0, x = 0, y = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], k = p[0] * q[1] - q[0] * p[1];
      a += k; x += (p[0] + q[0]) * k; y += (p[1] + q[1]) * k;
    }
    return [x / (3 * a), y / (3 * a)];
  }

  /* A line is {p, n}: a point on it and the unit normal towards the moving side. */
  const dist = (l, q) => (q[0] - l.p[0]) * l.n[0] + (q[1] - l.p[1]) * l.n[1];

  function creaseBetween(a, b) {
    const dx = a[0] - b[0], dy = a[1] - b[1], d = Math.hypot(dx, dy);
    if (d < 0.05) return null;
    return { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n: [dx / d, dy / d] };
  }

  function reflection(l) {
    const [x, y] = l.n, k = 2 * (l.p[0] * x + l.p[1] * y);
    return [1 - 2 * x * x, -2 * x * y, -2 * x * y, 1 - 2 * y * y, k * x, k * y];
  }

  /* Cut a face along a line. Returns [stay, move]; either may be null. */
  function split(face, line) {
    const F = flat(face), d = F.map(p => dist(line, p)), stay = [], move = [];
    for (let i = 0; i < F.length; i++) {
      const j = (i + 1) % F.length, s = face.s[i], t = face.s[j];
      if (d[i] <= EPS) stay.push(s);
      if (d[i] >= -EPS) move.push(s);
      if ((d[i] > EPS && d[j] < -EPS) || (d[i] < -EPS && d[j] > EPS)) {
        const k = d[i] / (d[i] - d[j]), c = [s[0] + (t[0] - s[0]) * k, s[1] + (t[1] - s[1]) * k];
        stay.push(c); move.push(c);
      }
    }
    const mk = s => s.length > 2 && Math.abs(area(s)) > 1e-4 ? { s, m: face.m, up: face.up } : null;
    return [mk(stay), mk(move)];
  }

  /* Do two faces share a stretch of edge on the original sheet? */
  function joined(f, g) {
    for (let i = 0; i < f.s.length; i++) {
      const a = f.s[i], b = f.s[(i + 1) % f.s.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-4) continue;
      const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      for (let j = 0; j < g.s.length; j++) {
        const c = g.s[j], d = g.s[(j + 1) % g.s.length];
        const off = q => Math.abs((q[0] - a[0]) * u[1] - (q[1] - a[1]) * u[0]);
        if (off(c) > 1e-4 || off(d) > 1e-4) continue;
        const t = q => (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1];
        const lo = Math.max(0, Math.min(t(c), t(d))), hi = Math.min(L, Math.max(t(c), t(d)));
        if (hi - lo > 1e-3) return true;
      }
    }
    return false;
  }

  function overlap(P, Q) {
    const sg = area(Q) < 0 ? -1 : 1;
    let out = P;
    for (let i = 0; i < Q.length && out.length; i++) {
      const a = Q[i], b = Q[(i + 1) % Q.length], next = [];
      const d = p => sg * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
      for (let k = 0; k < out.length; k++) {
        const p = out[k], q = out[(k + 1) % out.length], dp = d(p), dq = d(q);
        if (dp >= 0) next.push(p);
        if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) {
          const t = dp / (dp - dq);
          next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
        }
      }
      out = next;
    }
    return out.length > 2 ? Math.abs(area(out)) : 0;
  }

  function inside(poly, q, tol = 0.02) {
    const sg = area(poly) < 0 ? -1 : 1;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-6) continue;
      if (sg * ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / L < -tol) return false;
    }
    return true;
  }

  function topFaceAt(faces, q) {
    for (let i = faces.length - 1; i >= 0; i--) if (inside(flat(faces[i]), q)) return i;
    return -1;
  }

  function sheet(size) {
    const { w, h } = SIZES[size] || SIZES.letter, c = w / 2;
    return [{ s: [[-c, 0], [c, 0], [c, h], [-c, h]], m: [1, 0, 0, 1, 0, 0], up: true }];
  }

  /* Fold so that a lands on b. Only paper actually attached to the bit you
   * picked up moves, plus anything lying on top of it that is in the way.
   * Returns {still, moving, faces, line} or null if there is nothing to fold. */
  function fold(faces, a, b) {
    const line = creaseBetween(a, b), hit = topFaceAt(faces, a);
    if (!line || hit < 0) return null;
    const parts = faces.map(f => split(f, line));
    const picked = new Set(), queue = [];
    const add = i => { if (parts[i][1] && !picked.has(i)) { picked.add(i); queue.push(i); } };
    add(hit);
    while (queue.length) {
      const i = queue.pop(), g = parts[i][1], G = flat(g);
      for (let j = 0; j < faces.length; j++) {
        if (picked.has(j) || !parts[j][1]) continue;
        if (joined(g, parts[j][1]) || (j > i && overlap(G, flat(parts[j][1])) > 0.05)) add(j);
      }
    }
    if (!picked.size) return null;
    const still = [], moving = [];
    faces.forEach((f, i) => {
      if (!picked.has(i)) return still.push(f);
      if (parts[i][0]) still.push(parts[i][0]);
      moving.push(parts[i][1]);
    });
    const R = reflection(line);
    const landed = moving.map(f => ({ s: f.s, m: mul(R, f.m), up: !f.up })).reverse();
    return { still, moving, line, faces: still.concat(landed) };
  }

  const MIRROR = [-1, 0, 0, 1, 0, 0];
  const flip = faces => faces.map(f => ({ s: f.s, m: mul(MIRROR, f.m), up: !f.up })).reverse();

  /* How many sheets deep each face sits, for drawing the stack. */
  function levels(faces) {
    const P = faces.map(flat), lv = [];
    P.forEach((p, i) => {
      let k = 0;
      for (let j = 0; j < i; j++) if (lv[j] >= k && overlap(p, P[j]) > 0.02) k = lv[j] + 1;
      lv.push(k);
    });
    return lv;
  }

  function bounds(faces) {
    let x = 0, lo = Infinity, hi = -Infinity;
    for (const f of faces) for (const p of flat(f)) {
      x = Math.max(x, Math.abs(p[0])); lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]);
    }
    return { half: x, tail: lo, nose: hi };
  }

  /* Run a list of steps: {a, b, mirror} folds and {flip:true} turns.
   * Returns every sub-stage so that it can be animated. */
  function run(size, steps) {
    let faces = sheet(size);
    const stages = [];
    steps.forEach((st, k) => {
      if (st.flip) {
        const to = flip(faces);
        stages.push({ step: k, kind: 'flip', from: faces, to });
        faces = to;
        return;
      }
      const pairs = [[st.a, st.b]];
      if (st.mirror) pairs.push([[-st.a[0], st.a[1]], [-st.b[0], st.b[1]]]);
      for (const [a, b] of pairs) {
        const r = fold(faces, a, b);
        if (!r) continue;
        stages.push({ step: k, kind: 'fold', from: faces, to: r.faces, still: r.still, moving: r.moving, line: r.line, a, b });
        faces = r.faces;
      }
    });
    return { faces, stages };
  }

  /* Cut faces along the lines where the finished plane bends. */
  function cutAll(faces, lines) {
    let out = faces;
    for (const l of lines) out = out.flatMap(f => split(f, l).filter(Boolean));
    return out;
  }

  const Fold = { SIZES, ap, flat, area, centroid, dist, creaseBetween, split, overlap, inside, topFaceAt, sheet, fold, flip, levels, bounds, run, cutAll };
  if (typeof module !== 'undefined') module.exports = Fold; else root.Fold = Fold;
})(this);
