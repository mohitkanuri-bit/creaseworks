/* The modelling tools behind models.js. Everything gets rounded edges, soft
 * contact shadows and a material. Shapes put down between clay() and fire()
 * melt into one smooth body, the way a sculptor would join them.
 * Corners carry position, normal, tint (color, glow) and skin (contact shadow,
 * gloss, fuzz for leaves and wool, metal). */
(function (root) {
  // a plain square root is many times faster than Math.hypot
  const { abs, min, max, sin, cos, sqrt, PI, floor, ceil, round, exp } = Math, hypot = (a, b, d = 0) => sqrt(a * a + b * b + d * d), clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t;
  const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, melt = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
  const rgb = c => Array.isArray(c) ? c : [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  const TAB = Float32Array.from({ length: 4096 }, (_, i) => { const s = sin(i * 127.1 + 3.7) * 43758.5453; return s - floor(s); }), h3 = (x, y, z) => TAB[(x * 73 + y * 1259 + z * 2741) & 4095];
  function noise(x, y, z) { const i = floor(x), j = floor(y), k = floor(z), u = step(0, 1, x - i), v = step(0, 1, y - j), w = step(0, 1, z - k), g = (a, b, c) => h3(i + a, j + b, k + c); return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), u), mix(g(0, 1, 0), g(1, 1, 0), u), v), mix(mix(g(0, 0, 1), g(1, 0, 1), u), mix(g(0, 1, 1), g(1, 1, 1), u), v), w) - 0.5; }
  /* Some colors always mean the same stuff: [gloss, fuzz, metal]. */
  const STUFF = {}; const say = (list, ...m) => { for (const c of list.split(' ')) STUFF[`#${c}`] = m; };
  say('26221f 1d2229 1f2a33 fdfdfd', 1, 0, 0); say('c9ced2 c9ccd2 8b929c aeb6c1 a4adb9 9aa6b5 c4ccd6 5c5f66 7d8794 6c7683 5a626d 8b97a2', 0.72, 0, 0.75); say('d9a93a e8a930 f8cf5a f2c64a', 0.8, 0, 0.8); say('ffe7a6 8fd0ee 5fb0d8 3f5f80 a9e6d6 8fdcc8', 0.95, 0, 0); say('2f3a46 39404c 3a3f46', 0.6, 0, 0);

  /* unit is the size of one unit in metres, fine is false for things far away */
  root.Sculpt = function (fine = true, unit = 1) {
    const pos = [], nor = [], tint = [], skin = [], who = [], twin = [], solids = [], k = {}, E = new THREE.Euler(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
    let base = new THREE.Matrix4(), size = 1, glow = 0, gloss = 0.32, fuzz = 0, metal = 0, thick = 0, floats = false, group = 0, lumps = null, how = null, last = null, rib = null, seed = 7, own = 0;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const M = new THREE.Matrix4(), frame = (x, y, z, rx, ry, rz) => M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), ONE).premultiply(base).clone();
    const stuff = color => { const s = STUFF[color]; return s || [gloss, fuzz, metal]; };
    let c = [1, 1, 1], m = [0.3, 0, 0], T = base.elements;
    function put(x, y, z, a, b, d, ao = -1) {
      const L = 1 / (hypot(a, b, d) || 1) / size; pos.push(T[0] * x + T[4] * y + T[8] * z + T[12], T[1] * x + T[5] * y + T[9] * z + T[13], T[2] * x + T[6] * y + T[10] * z + T[14]);
      nor.push((T[0] * a + T[4] * b + T[8] * d) * L, (T[1] * a + T[5] * b + T[9] * d) * L, (T[2] * a + T[6] * b + T[10] * d) * L); tint.push(c[0], c[1], c[2], glow); skin.push(ao, m[0], m[1], m[2]); who.push(own, group); twin.push(-1);
    }
    const use = (color, F) => { c = rgb(color); m = stuff(color); T = F.elements; };
    /* Lay a sheet of squares over a surface. */
    function sheet(nu, nv, f) { const P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = P[j * (nu + 1) + i], b = P[j * (nu + 1) + i + 1], d = P[(j + 1) * (nu + 1) + i], e = P[(j + 1) * (nu + 1) + i + 1]; if (hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 1e-6) { put(...a); put(...d); put(...b); } if (hypot(d[0] - e[0], d[1] - e[1], d[2] - e[2]) > 1e-6) { put(...b); put(...d); put(...e); } } }
    const around = r => { const n = clamp(round(11 + 21 * sqrt(r * size * unit)), 12, 44); return fine ? n : max(7, round(n * 0.42)); };
    /* Spin an outline [radius, height, normal out, normal up] round the y axis. */
    const spin = (out, n, sx, sz) => sheet(n, out.length - 1, (u, v) => { const [r, y, a, b] = out[round(v * (out.length - 1))], t = u * 2 * PI, C = cos(t), S = sin(t); return [r * C, y, r * S * sz / sx, a * C, b, a * S * sx / sz]; });
    function turned(r0, r1, h) { // a post or a cone, with its rims rounded off
      const L = hypot(h, r0 - r1), A = Math.atan2((r0 - r1) / L, h / L), b = min(r0 * 0.3, h * 0.22, 0.16 / size / unit * 0.6 + r0 * 0.06), out = [[0, -h / 2, 0, -1]], n = fine ? 4 : 1; for (let i = 0; i <= n; i++) { const a = mix(-PI / 2, A, i / n); out.push([r0 - b + b * cos(a), -h / 2 + b + b * sin(a), cos(a), sin(a)]); }
      const tip = r1 < 1e-3, q = tip ? min(r0 * 0.1, h * 0.08) : min(b, r1 * 0.5); for (let i = 0; i <= n; i++) { const a = mix(A, PI / 2, i / n); out.push([(tip ? 0 : r1 - q) + q * cos(a), h / 2 - q + q * sin(a), cos(a), sin(a)]); } out.push([0, h / 2, 0, 1]); return out;
    }
    const TOP = { cyl: 1, pole: 1, tub: 0.72, cone: 0 };
    const DRAW = {
      ball(sx, sy, sz) { const n = around(max(sx, sy, sz)); sheet(n, max(5, round(n * 0.55)), (u, v) => { const t = u * 2 * PI, p = (v - 0.5) * PI, x = cos(p) * cos(t), y = sin(p), z = cos(p) * sin(t); return [x * sx, y * sy, z * sz, x / sx, y / sy, z / sz]; }); },
      dome(sx, sy, sz) { const n = around(max(sx, sy, sz)); sheet(n, max(4, round(n * 0.3)), (u, v) => { const t = u * 2 * PI, p = v * PI / 2, x = cos(p) * cos(t), y = sin(p), z = cos(p) * sin(t); return [x * sx, y * sy, z * sz, x / sx, y / sy, z / sz]; }); },
      ring(sx, sy, sz) { const n = around(max(sx, sy) * 1.4); sheet(n, fine ? 10 : 5, (u, v) => { const t = u * 2 * PI, a = v * 2 * PI, R = 1 + 0.16 * cos(a); return [cos(t) * R * sx, sin(t) * R * sy, -0.16 * sin(a) * sz, cos(t) * cos(a) / sx, sin(t) * cos(a) / sy, -sin(a) / sz]; }); },
      box(sx, sy, sz) {
        const H = [sx / 2, sy / 2, sz / 2], b = min(0.075 / size / unit + 0.012 * max(...H), min(...H) * 0.62), G = fine ? [1, 0.414, 0] : [1, 0], g = G.length, n = g * 2 - 1;
        for (let A = 0; A < 3; A++) for (const s of [-1, 1]) sheet(n, n, (u, v) => { const i = round(u * n), j = round(v * n), B = (A + 1) % 3, D = (A + 2) % 3, sg = [0, 0, 0], q = [0, 0, 0]; const f = w => w < g ? [-1, G[w]] : [1, G[n - w]]; sg[A] = s; q[A] = s; const [s1, a1] = f(s > 0 ? n - i : i), [s2, a2] = f(j); sg[B] = s1; q[B] = s1 * a1; sg[D] = s2; q[D] = s2 * a2; const L = hypot(...q); return [...[0, 1, 2].map(e => sg[e] * (H[e] - b) + b * q[e] / L), ...q]; });
      },
    };
    for (const t of Object.keys(TOP)) DRAW[t] = (sx, sy, sz) => spin(turned(sx, sx * TOP[t], sy), around(sx), sx, sz);
    DRAW.blob = DRAW.ball;

    /* How far a point is from each kind of lump (less than 0 is inside). */
    const FAR = {
      ball: (x, y, z, [a, b, d]) => { const p = hypot(x / a, y / b, z / d), q = hypot(x / a / a, y / b / b, z / d / d); return q < 1e-6 ? -min(a, b, d) : p * (p - 1) / q; },
      post: (x, y, z, [a, h, d], top) => { const s = min(a, d), t = clamp(y / h + 0.5, 0, 1), R = mix(1, top, t), b = min(s * 0.25, h * 0.2), r = (hypot(x / a, z / d) - R) * s * h / hypot(h, a * (1 - top)) + b, u = abs(y) - h / 2 + b; return min(max(r, u), 0) + hypot(max(r, 0), max(u, 0)) - b; },
      box: (x, y, z, [a, b, d]) => { const r = min(a, b, d) * 0.18, X = abs(x) - a / 2 + r, Y = abs(y) - b / 2 + r, Z = abs(z) - d / 2 + r; return min(max(X, Y, Z), 0) + hypot(max(X, 0), max(Y, 0), max(Z, 0)) - r; },
      hex: (x, y, z, [a, h]) => { const X = abs(x), Z = abs(z), r = max(X * 0.866 + Z * 0.5, Z) - a * 0.93, u = abs(y) - h / 2; return -melt(-r, -u, a * 0.12); },
      crag: (x, y, z, [a, b, d], cuts) => { let v = -9; const X = x / a, Y = y / b, Z = z / d; for (const q of cuts) v = -melt(-v, -(X * q[0] + Y * q[1] + Z * q[2] - q[3]), 0.1); return v * min(a, b, d); },
      limb: (x, y, z, [r1, r2], [ax, ay, az, bx, by, bz]) => { const X = bx - ax, Y = by - ay, Z = bz - az, t = clamp(((x - ax) * X + (y - ay) * Y + (z - az) * Z) / (X * X + Y * Y + Z * Z), 0, 1); return hypot(x - ax - X * t, y - ay - Y * t, z - az - Z * t) - mix(r1, r2, t); },
    };
    function lump(type, color, F, dims, half, extra) {
      const I = F.clone().invert().elements, e = F.elements, H = [0, 1, 2].map(r => abs(e[r]) * half[0] + abs(e[r + 4]) * half[1] + abs(e[r + 8]) * half[2]), mid = extra && extra.mid || [0, 0, 0], C = new THREE.Vector3(...mid).applyMatrix4(F);
      lumps.push({ far: FAR[type], I, dims, extra: extra && extra.x !== undefined ? extra.x : extra, s: size, c: rgb(color), m: stuff(color), glow, lo: [C.x - H[0], C.y - H[1], C.z - H[2]], hi: [C.x + H[0], C.y + H[1], C.z + H[2]], rib });
    }
    const gap = (l, x, y, z) => { const I = l.I; let X = I[0] * x + I[4] * y + I[8] * z + I[12], Y = I[1] * x + I[5] * y + I[9] * z + I[13], Z = I[2] * x + I[6] * y + I[10] * z + I[14]; if (l.rib) { const f = 1 / (1 + l.rib[1] * cos(l.rib[0] * Math.atan2(Z, X))); X *= f; Z *= f; } return l.far(X, Y, Z, l.dims, l.extra) * l.s; };

    // remember roughly where each part is, to shade its neighbours
    function solid(F, a, b, d) { const w = F.clone().scale(new THREE.Vector3(a, b, d)); solids.push({ id: own, group, F: w.elements, I: w.clone().invert().elements, s: min(a, b, d) * size }); }
    for (const t of ['ball', 'blob', 'box', 'cyl', 'cone', 'tub', 'pole', 'ring', 'dome']) k[t] = (color, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
      const F = frame(x, y, z, rx, ry, rz); own++;
      if (t !== 'ring') t === 'box' ? solid(F, sx * 0.56, sy * 0.56, sz * 0.56) : t in TOP ? solid(F, sx * (0.5 + TOP[t] / 2), sy * 0.52, sz * (0.5 + TOP[t] / 2)) : solid(F, sx, sy, sz);
      if (lumps && t !== 'ring' && t !== 'dome') { if (t in TOP) lump('post', color, F, [sx, sy, sz], [sx, sy / 2, sz], { x: TOP[t] }); else lump(t === 'box' ? 'box' : 'ball', color, F, [sx, sy, sz], t === 'box' ? [sx / 2, sy / 2, sz / 2] : [sx, sy, sz]); return k; }
      use(color, F); DRAW[t](sx, sy, sz); return k;
    };
    k.hex = (color, x, y, z, r, h) => { lump('hex', color, frame(x, y, z, 0, 0, 0), [r, h], [r * 1.1, h / 2, r * 1.1]); return k; };
    k.crag = (color, x, y, z, sx, sy = sx, sz = sx) => { own++; const F = frame(x, y, z, 0, 0, 0), cuts = []; for (let i = 0; i < 17; i++) { const u = 1 - 2 * (i + 0.5) / 17, a = i * 2.4 + rnd() * 0.9, r = sqrt(1 - u * u); cuts.push([r * cos(a), u, r * sin(a), 0.7 + rnd() * 0.24]); } solid(F, sx * 0.85, sy * 0.85, sz * 0.85); lump('crag', color, F, [sx, sy, sz], [sx * 1.2, sy * 1.2, sz * 1.2], { x: cuts }); return k; };
    k.limb = (color, a, b, r1, r2 = r1) => { const F = frame(0, 0, 0, 0, 0, 0), mid = a.map((v, i) => (v + b[i]) / 2), R = max(r1, r2); lump('limb', color, F, [r1, r2], a.map((v, i) => abs(v - b[i]) / 2 + R), { mid, x: [...a, ...b] }); return k; };

    /* Melt everything since clay() into one skin and lay a mesh over it. */
    k.clay = (blend = 0.2, res = 40, bumps = null) => { lumps = []; group++; how = { blend: blend * size, res, bumps, size }; return k; };
    k.fire = () => {
      const L = lumps, { blend, res, bumps } = how; lumps = null; if (!L.length) return k;
      const field = (x, y, z, some = L) => { let d = 1e3; for (const l of some) d = melt(d, gap(l, x, y, z), blend); if (bumps) { const f = bumps[1] / size; d -= (noise(x * f, y * f, z * f) + 0.5 * noise(x * f * 2.1 + 9, y * f * 2.1, z * f * 2.1)) * bumps[0] * size; } return d; };
      const pad = blend * 0.6 + (bumps ? bumps[0] * size : 0), lo = [0, 1, 2].map(a => min(...L.map(l => l.lo[a])) - pad), hi = [0, 1, 2].map(a => max(...L.map(l => l.hi[a])) + pad), h = max(...hi.map((v, a) => v - lo[a])) / (fine ? res : fine === 0 ? max(8, res * 0.24) : max(13, res * 0.42)); for (let a = 0; a < 3; a++) lo[a] -= h * 1.5;
      const n = hi.map((v, a) => ceil((v - lo[a]) / h) + 2), G = new Float32Array(n[0] * n[1] * n[2]).fill(1e3), at = (i, j, l) => i + n[0] * (j + n[1] * l);
      for (const q of L) { const A = [0, 1, 2].map(a => max(0, floor((q.lo[a] - pad - lo[a]) / h) - 1)), B = [0, 1, 2].map(a => min(n[a] - 1, ceil((q.hi[a] + pad - lo[a]) / h) + 1)); for (let l = A[2]; l <= B[2]; l++) for (let j = A[1]; j <= B[1]; j++) for (let i = A[0]; i <= B[0]; i++) { const o = at(i, j, l); G[o] = melt(G[o], gap(q, lo[0] + i * h, lo[1] + j * h, lo[2] + l * h), blend); } }
      if (bumps) for (let l = 0; l < n[2]; l++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) { const o = at(i, j, l); if (abs(G[o]) < h * 2 + pad) G[o] = field(lo[0] + i * h, lo[1] + j * h, lo[2] + l * h); }
      // one corner in every cell the skin passes through, pulled onto it
      const V = new Map(), slope = (x, y, z, some) => { const e = h * 0.22, a = field(x + e, y - e, z - e, some), b = field(x - e, y - e, z + e, some), d = field(x - e, y + e, z - e, some), f = field(x + e, y + e, z + e, some), g = [a - b - d + f, -a - b + d + f, -a + b - d + f], s = hypot(...g) || 1; return [g[0] / s, g[1] / s, g[2] / s]; };
      const corner = (i, j, l) => {
        const o = at(i, j, l); let v = V.get(o); if (v) return v; let x = 0, y = 0, z = 0, t = 0;
        for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) { if (a & b) continue; const e = a | b, p = G[at(i + (a & 1), j + (a >> 1 & 1), l + (a >> 2))], q = G[at(i + (e & 1), j + (e >> 1 & 1), l + (e >> 2))]; if ((p < 0) === (q < 0)) continue; const u = p / (p - q); x += (a & 1) + (b === 1 ? u : 0); y += (a >> 1 & 1) + (b === 2 ? u : 0); z += (a >> 2) + (b === 4 ? u : 0); t++; }
        x = lo[0] + (i + x / t) * h; y = lo[1] + (j + y / t) * h; z = lo[2] + (l + z / t) * h; const R = blend + h * 2.5, near = L.length < 4 ? L : L.filter(q => x > q.lo[0] - R && x < q.hi[0] + R && y > q.lo[1] - R && y < q.hi[1] + R && z > q.lo[2] - R && z < q.hi[2] + R); // parts too far off to matter are left out
        let g = slope(x, y, z, near); for (let r = 0; r < 2; r++) { const d = clamp(field(x, y, z, near), -h, h) * 0.9; x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; } g = slope(x, y, z, near);
        // it takes the color of whichever lump is nearest
        let a = 1e9, b = 1e9, A = near[0], B = near[0]; for (const q of near) { const d = gap(q, x, y, z); if (d < a) { b = a; B = A; a = d; A = q; } else if (d < b) { b = d; B = q; } } const w = 0.5 * exp(-(b - a) / (h * 0.32)), mx = (p, q) => p.map((s, r) => mix(s, q[r], w));
        V.set(o, v = [x, y, z, g[0], g[1], g[2], mx(A.c, B.c), mx(A.m, B.m), mix(A.glow, B.glow, w), -1]); return v;
      };
      own++; const out = v => { if (v[9] < 0) { v[9] = twin.length; twin.push(-1); } else twin.push(v[9]); const c = v[6], m = v[7]; pos.push(v[0], v[1], v[2]); nor.push(v[3], v[4], v[5]); tint.push(c[0], c[1], c[2], v[8]); skin.push(-1, m[0], m[1], m[2]); who.push(own, group); };
      const NX = n[0], NXY = n[0] * n[1], quad = (o, a, b, d, e) => { if (o) { out(a); out(b); out(e); out(a); out(e); out(d); } else { out(a); out(e); out(b); out(a); out(d); out(e); } };
      for (let l = 1; l < n[2] - 1; l++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
        const q = at(i, j, l), o = G[q] < 0;
        if (o !== G[q + 1] < 0) quad(o, corner(i, j - 1, l - 1), corner(i, j, l - 1), corner(i, j - 1, l), corner(i, j, l));
        if (o !== G[q + NX] < 0) quad(o, corner(i - 1, j, l - 1), corner(i - 1, j, l), corner(i, j, l - 1), corner(i, j, l));
        if (o !== G[q + NXY] < 0) quad(o, corner(i - 1, j - 1, l), corner(i, j - 1, l), corner(i - 1, j, l), corner(i, j, l));
      }
      last = { field, slope, lo, hi, L }; return k;
    };
    /* Cover the last clay with leaves. */
    k.grow = (n, r, colors, { hang = 0.25, dark = 0.55, long = 1.5 } = {}) => {
      const { field, slope, L } = last, C = colors.map(rgb), all = L.map(l => (l.hi[0] - l.lo[0]) * (l.hi[1] - l.lo[1]) + (l.hi[2] - l.lo[2]) * (l.hi[1] - l.lo[1])), sum = all.reduce((a, b) => a + b, 0); if (!fine) { n = round(n * (fine === 0 ? 0.13 : 0.3)); r *= fine === 0 ? 2.6 : 1.75; } r *= size; own++; m = [0.42, 1, 0]; T = new THREE.Matrix4().elements; const was = size; size = 1;
      for (let i = 0, tries = 0; i < n && tries < n * 8; tries++) {
        let w = rnd() * sum, q = 0; while (q < L.length - 1 && (w -= all[q]) > 0) q++; const l = L[q], a = rnd() * 2 * PI, u = rnd() * 2 - 1, s = sqrt(1 - u * u), mid = [0, 1, 2].map(e => (l.lo[e] + l.hi[e]) / 2), H = [0, 1, 2].map(e => (l.hi[e] - l.lo[e]) / 2), p = [mid[0] + H[0] * s * cos(a), mid[1] + H[1] * u, mid[2] + H[2] * s * sin(a)]; if (field(...p) < -r * 0.5) continue; i++;
        const g = slope(...p), lift = (rnd() - 0.25) * r * 0.9, P = p.map((v, e) => v + g[e] * lift); let t = [rnd() - 0.5 + g[0] * 0.75, rnd() - 0.5 + g[1] * 0.75 - hang, rnd() - 0.5 + g[2] * 0.75], tl = hypot(...t); t = t.map(v => v / tl); let b = [t[1] * g[2] - t[2] * g[1], t[2] * g[0] - t[0] * g[2], t[0] * g[1] - t[1] * g[0]]; const bl = hypot(...b) || 1; b = b.map(v => v / bl); b = b.map((v, e) => v + (rnd() - 0.5) * 0.9);
        const S = r * (0.7 + 0.6 * rnd()), at0 = (f, d, up = 0) => P.map((v, e) => v + t[e] * S * long * f + b[e] * S * d + g[e] * up * S), nn = g.map((v, e) => v + b[e] * 0.12 * (rnd() - 0.5) + (e === 1 ? 0.12 : 0)); const base0 = C[floor(rnd() * C.length)], v = 0.88 + rnd() * 0.24, ao = clamp(mix(dark, 1, step(-0.9, 0.7, g[1])) * mix(0.78, 1.06, clamp(lift / r + 0.25, 0, 1)), 0.2, 1);
        c = base0.map(e => e * v * 0.9); const A = at0(-0.5, 0), B = at0(0, 0.42, 0.1), D = at0(0, -0.42, 0.1), F = at0(0.55, 0); put(...A, ...nn, ao * 0.8); put(...B, ...nn, ao); put(...D, ...nn, ao); c = base0.map(e => min(1, e * v * 1.1)); put(...D, ...nn, ao); put(...B, ...nn, ao); put(...F, ...nn, ao);
      }
      size = was; return k;
    };

    /* A flat piece. With slab(t) it gets a thickness, like card or sheet wood. */
    k.poly = (color, ...pts) => {
      use(color, base); own++; const S = (a, b) => a.map((v, i) => v - b[i]), X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], U = v => { const l = hypot(...v) || 1; return v.map(q => q / l); }, N = [0, 0, 0]; for (let i = 1; i < pts.length - 1; i++) X(S(pts[i], pts[0]), S(pts[i + 1], pts[0])).forEach((v, a) => { N[a] += v; });
      const q = U(N), up = pts.map(p => p.map((v, a) => v + q[a] * thick / 2)), dn = pts.map(p => p.map((v, a) => v - q[a] * thick / 2));
      for (let i = 1; i < pts.length - 1; i++) { const f = U(X(S(pts[i], pts[0]), S(pts[i + 1], pts[0]))); for (const e of [0, i, i + 1]) put(...up[e], ...f); if (thick) for (const e of [0, i + 1, i]) put(...dn[e], -f[0], -f[1], -f[2]); }
      if (thick) pts.forEach((p, i) => { const j = (i + 1) % pts.length, e = X(S(pts[j], p), q); if (hypot(...e) < 1e-6) return; for (const v of [up[i], dn[i], dn[j], up[i], dn[j], up[j]]) put(...v, ...e); }); return k;
    };
    k.twin = (color, ...pts) => { k.poly(color, ...pts); return k.poly(color, ...pts.map(([x, y, z]) => [-x, y, z]).reverse()); };
    /* A thin leaf or blade along a curve: points [x,y,z], width at each, and a color from root to tip. */
    k.blade = (from, to, pts, wide, side, up = null) => {
      const A = rgb(from), B = rgb(to); use('#ffffff', base); own++; m = [0.4, 0.8, 0]; const n = pts.length - 1, at = (i, s) => pts[i].map((v, a) => v + side[a] * wide[i] * s), N = i => { if (up) return up; const a = pts[max(0, i - 1)], b = pts[min(n, i + 1)], d = b.map((v, e) => v - a[e]); return [side[1] * d[2] - side[2] * d[1], abs(side[2] * d[0] - side[0] * d[2]) + 0.2 * hypot(...d), side[0] * d[1] - side[1] * d[0]]; }, dot = (i, s) => { c = A.map((v, a) => mix(v, B[a], i / n)); put(...at(i, s), ...N(i), mix(0.5, 1, min(1, i / n * 1.6))); };
      for (let i = 0; i < n; i++) { dot(i, -1); dot(i, 1); dot(i + 1, 1); if (wide[i + 1] > 1e-6) { dot(i, -1); dot(i + 1, 1); dot(i + 1, -1); } } return k;
    };
    /* Turn an outline [radius, height] on the lathe. Corners sharper than about 50 degrees stay crisp. */
/* One smooth, curved piece of cloth. f(u, v) says where it runs and colors are its stripes, from the bottom up. */
    k.cloth = (colors, f, nu = 18, nv = 5, t = 0.14) => { own++; const B = colors.length; colors.forEach((color, b) => { use(color, base); for (const s of [1, -1]) sheet(fine ? nu : 6, fine ? nv : 2, (u, v) => { const V = (b + v) / B, e = 0.004, p = f(u, V), a = f(u + e, V), d = f(u, V + e), x = a.map((q, i) => q - p[i]), y = d.map((q, i) => q - p[i]), n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], L = s / (hypot(...n) || 1); return [p[0] + n[0] * L * t, p[1] + n[1] * L * t, p[2] + n[2] * L * t, n[0] * L, n[1] * L, n[2] * L]; }); }); return k; };
        k.lathe = (color, out, n, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, flat = false) => { use(color, frame(x, y, z, rx, ry, rz)); own++; const seg = out.slice(1).map((p, i) => { const a = p[0] - out[i][0], b = p[1] - out[i][1], l = hypot(a, b) || 1; return [b / l, -a / l]; }), at = (i, j) => { const q = seg[j], w = seg[i]; return q && w && q[0] * w[0] + q[1] * w[1] > 0.62 ? [q[0] + w[0], q[1] + w[1]] : w; };
      for (let i = 0; i < seg.length; i++) { const [r0, y0] = out[i], [r1, y1] = out[i + 1], a = at(i, i - 1), b = at(i, i + 1); for (let g = 0; g < n; g++) { const t = g / n * 2 * PI, u = (g + 1) / n * 2 * PI, h = (t + u) / 2, P = (r, y, q, e) => [cos(e) * r, y, sin(e) * r, cos(flat ? h : e) * q[0], q[1], sin(flat ? h : e) * q[0]], A = P(r0, y0, a, t), B = P(r0, y0, a, u), C = P(r1, y1, b, u), D = P(r1, y1, b, t); if (r0 > 1e-6) { put(...A); put(...C); put(...B); } if (r1 > 1e-6) { put(...A); put(...D); put(...C); } } } return k; };
    /* A turned, puffed-out shape in stripes, such as a hot-air balloon. */
    k.gores = (outline, n, color, puff = 0.05) => { own++; T = base.elements; const J = fine ? 5 : 2, R = fine ? 5 : 2, P = [], sm = (a, b, d, e, t) => 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); for (let i = 0; i < outline.length - 1; i++) for (let s = 0; s < R; s++) { const o = e => outline[clamp(i + e, 0, outline.length - 1)]; P.push([0, 1].map(a => sm(o(-1)[a], o(0)[a], o(1)[a], o(2)[a], s / R))); } P.push(outline[outline.length - 1]);
      for (let g = 0; g < n; g++) for (let j = 0; j < P.length - 1; j++) { const col = color(g, floor(j / R)); c = rgb(col); m = stuff(col); const pt = (u, w) => { const a = (g + u) / n * 2 * PI, bulge = 1 + puff * (sin(u * PI) - 0.6), [r, y] = P[w], [r0, y0] = P[max(0, w - 1)], [r1, y1] = P[min(P.length - 1, w + 1)], t = cos(u * PI) * puff * n * 0.42; return [cos(a) * r * bulge, y, sin(a) * r * bulge, cos(a) * (y1 - y0) + sin(a) * t, r0 - r1, sin(a) * (y1 - y0) - cos(a) * t]; }; for (let s = 0; s < J; s++) { const a = pt(s / J, j), b = pt((s + 1) / J, j), d = pt((s + 1) / J, j + 1), e = pt(s / J, j + 1); for (const v of [a, e, d, a, d, b]) put(...v); } } return k; };

    k.at = (x = 0, y = 0, z = 0, ry = 0, s = 1, rz = 0) => { base = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), new THREE.Vector3(s, s, s)); size = s; return k; };
    k.glow = v => { glow = v; return k; }; k.look = (g = 0.32, f = 0, me = 0) => { gloss = g; fuzz = f; metal = me; return k; }; k.slab = (t = 0) => { thick = t; return k; }; k.ribs = (n, d) => { rib = n ? [n, d] : null; return k; }; k.floats = () => { floats = true; return k; }; k.rnd = rnd; k.detail = v => { fine = v; return k; };

    /* Work out how much each corner is hidden by the parts around it. */
    k.done = () => {
      const n = pos.length / 3, near = solids.filter(s => s.s * unit > 0.03);
      for (let i = 0; i < n; i++) { // corners that share a spot share the answer
        if (skin[i * 4] >= 0) continue; if (twin[i] >= 0) { skin[i * 4] = skin[twin[i] * 4]; continue; } let ao = 1; const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], a = nor[i * 3], b = nor[i * 3 + 1], d = nor[i * 3 + 2];
        for (const s of near) { if (s.id === who[i * 2]) continue; const I = s.I, X = I[0] * x + I[4] * y + I[8] * z + I[12], Y = I[1] * x + I[5] * y + I[9] * z + I[13], Z = I[2] * x + I[6] * y + I[10] * z + I[14], l = hypot(X, Y, Z); if (l > 4.5) continue; if (s.group && s.group === who[i * 2 + 1] && l < 1.25) continue; if (l < 1) { ao *= 0.7; continue; }
          const F = s.F, p = X / l, q = Y / l, r = Z / l, dx = F[0] * p + F[4] * q + F[8] * r + F[12] - x, dy = F[1] * p + F[5] * q + F[9] * r + F[13] - y, dz = F[2] * p + F[6] * q + F[10] * r + F[14] - z, D = hypot(dx, dy, dz) || 1e-6, face = clamp((a * dx + b * dy + d * dz) / D * 0.8 + 0.2, 0, 1); ao *= 1 - 0.62 * face * (s.s / (s.s + D)) ** 2; }
        if (!floats && unit === 1) ao *= mix(0.55, 1, step(-0.1, 1.1, y + max(0, b) * 0.8)); skin[i * 4] = clamp(ao, 0.22, 1);
      }
      const g = new THREE.BufferGeometry(); for (const [name, data, s] of [['position', pos, 3], ['normal', nor, 3], ['tint', tint, 4], ['skin', skin, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, s)); return g;
    };
    return k;
  };
})(this);
