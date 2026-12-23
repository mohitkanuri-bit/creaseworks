/* Everything drawn in 3D: the folding bench, the finished plane, the worlds.
 * Bench units are cm with x right, y towards the nose, z up.
 * World units are metres with x forward, y up, z to the right. */
(function (root) {
  const RAD = Math.PI / 180, GAP = 0.045;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gl = document.getElementById('gl'), ink = document.getElementById('ink'), pen = ink.getContext('2d');
  THREE.ColorManagement.enabled = true; THREE.ColorManagement.legacyMode = false;
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true });
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;                    // redrawn only when something moved
  const moved = () => { renderer.shadowMap.needsUpdate = true; };

  function canvasTexture(w, h, draw, color) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (color) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  /* ---- paper ----
   * Prints are drawn once per colour on a square that covers SPAN cm of sheet,
   * and laid out in sheet coordinates, so a pattern folds with the paper. */
  const SPAN = 31, PX = 1024;
  const fibres = canvasTexture(PX, PX, (g, w, h) => {
    const r = rnd(41), im = g.createImageData(w, h);
    for (let i = 0; i < im.data.length; i += 4) { const v = lerp(104, 152, (r() + r()) / 2); im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 5200; i++) {
      const x = r() * w, y = r() * h, a = r() * 6.28, l = 4 + r() * 13, v = r() < 0.5 ? 92 : 164;
      g.strokeStyle = `rgba(${v},${v},${v},.4)`; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.3, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  });
  /* g is scaled to cm: x across from the left edge of the square, y down from the nose side. */
  const PRINTS = {
    plain: { name: 'Plain' },
    notebook: { name: 'Notebook', both: true, base: '#fbfaf4', draw(g) { g.strokeStyle = 'rgba(70,125,190,.55)'; g.lineWidth = 0.035; for (let y = 4; y < SPAN; y += 0.71) { g.beginPath(); g.moveTo(0, y); g.lineTo(SPAN, y); g.stroke(); } g.strokeStyle = 'rgba(205,60,70,.65)'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(8, 0); g.lineTo(8, SPAN); g.stroke(); } },
    graph: { name: 'Graph', both: true, base: '#f8faf6', draw(g) { for (let i = 0; i <= SPAN * 2; i++) { g.strokeStyle = i % 10 ? 'rgba(60,140,130,.28)' : 'rgba(60,140,130,.6)'; g.lineWidth = i % 10 ? 0.025 : 0.05; g.beginPath(); g.moveTo(i / 2, 0); g.lineTo(i / 2, SPAN); g.moveTo(0, i / 2); g.lineTo(SPAN, i / 2); g.stroke(); } } },
    stripes: { name: 'Racing', draw(g, c, l) { const m = SPAN / 2; g.fillStyle = l; for (const [x, w] of [[1.1, 1.5], [3.2, 0.5], [7.4, 0.35], [8.2, 0.35]]) for (const k of [-1, 1]) g.fillRect(m + k * x - (k < 0 ? w : 0), 0, w, SPAN); } },
    checks: { name: 'Checks', draw(g, c, l) { g.fillStyle = l; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) if ((i + j) % 2) g.fillRect(i * 2, j * 2, 2, 2); } },
    camo: { name: 'Camo', draw(g, c, l, r) { for (const [a, n] of [[-0.12, 30], [0.12, 26], [-0.22, 20]]) { g.fillStyle = tone(c, a); for (let i = 0; i < n; i++) { let x = r() * SPAN, y = r() * SPAN; g.beginPath(); for (let j = 0; j < 7; j++) { g.moveTo(x, y); g.ellipse(x, y, 0.8 + r() * 1.2, 0.5 + r() * 0.8, r() * 3, 0, 7); x += (r() - 0.5) * 2.6; y += (r() - 0.5) * 1.6; } g.fill(); } } } },
    stars: { name: 'Stars', draw(g, c, l, r) { g.fillStyle = l; for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) { const x = i * 3 + (j % 2) * 1.5, y = j * 2.9 + 0.8, k = 0.72; g.beginPath(); for (let q = 0; q < 10; q++) { const a = q * Math.PI / 5 - Math.PI / 2, d = q % 2 ? k * 0.42 : k; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.fill(); } } },
    news: { name: 'Newsprint', both: true, base: '#e6e0d0', draw(g, c, l, r) { g.fillStyle = 'rgba(38,36,34,.78)'; for (let k = 0; k < 4; k++) for (let y = 1; y < SPAN;) { if (r() < 0.06) { g.fillRect(k * 7.8 + 0.5, y, 4 + r() * 2.8, 0.55); y += 1; } else if (r() < 0.025) { g.fillStyle = 'rgba(70,68,64,.5)'; g.fillRect(k * 7.8 + 0.5, y, 6.9, 4); g.fillStyle = 'rgba(38,36,34,.78)'; y += 4.5; } else { let x = 0; const end = r() < 0.12 ? 3 : 6.7; while (x < end) { const w = 0.15 + r() * 0.7; g.fillRect(k * 7.8 + 0.5 + x, y, Math.min(w, end - x), 0.13); x += w + 0.13; } y += 0.32; } } } },
  };
  function tone(c, by) { const k = new THREE.Color(c), h = {}; k.getHSL(h); k.setHSL(h.h, h.s, clamp(h.l + by, 0.02, 0.97)); return `#${k.getHexString()}`; }
  const inks = new Map();
  function ink2(color, print, isBack) {
    const P = PRINTS[print] || PRINTS.plain, plainWhite = !isBack && !P.both, key = plainWhite ? 'white' : P.both ? print : color + print;
    if (inks.has(key)) return inks.get(key);
    const t = canvasTexture(PX, PX, (g, w) => {
      const r = rnd(29), base = plainWhite ? '#f6f4ee' : P.base || color, h = {}; new THREE.Color(base).getHSL(h);
      g.fillStyle = base; g.fillRect(0, 0, w, w); g.save(); g.scale(w / SPAN, w / SPAN);
      if (P.draw && !plainWhite) P.draw(g, base, h.l > 0.72 ? '#23406f' : '#f3efe6', r);
      g.restore(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = 0.5; g.drawImage(fibres.image, 0, 0); g.globalAlpha = 1;
      // faint unevenness, as in any real sheet
      g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * w, R = 90 + r() * 190, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(120,110,90,${0.02 + r() * 0.035})`); q.addColorStop(1, 'rgba(120,110,90,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
    }, true);
    inks.set(key, t); return t;
  }

  /* Big soft boxes around the plane, so each facet catches its own tone. */
  const studio = new THREE.Scene();
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(50, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.42, 0.52, 0.64), side: THREE.BackSide })));
  for (const [x, y, z, s, v] of [[-20, 14, 26, 24, 4.2], [28, -6, 18, 16, 1.5], [0, 34, 6, 20, 1.2]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v * 0.97, v * 0.92), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
  }
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(studio, 0.05).texture;

  const pics = new Map();
  /* A small picture of a paper design, for its button. */
  function swatch(color, print) {
    const k = color + print; if (pics.has(k)) return pics.get(k);
    const c = document.createElement('canvas'); c.width = 150; c.height = 96; c.getContext('2d').drawImage(ink2(color, print, true).image, PX / 2 - 235, 330, 470, 300, 0, 0, 150, 96);
    pics.set(k, c.toDataURL('image/jpeg', 0.85)); return pics.get(k);
  }
  const paperMat = side => {
    const m = new THREE.MeshStandardMaterial({ side, map: ink2('#d42f35', 'plain', side === THREE.BackSide), bumpMap: fibres, bumpScale: 0.012, roughness: 0.78, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, shadowSide: THREE.DoubleSide });
    // thin paper lets some of the light behind it through
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * diffuseColor.rgb * max(-dot(normal, directionalLights[0].direction), 0.0) * 0.26;
      #endif`); };
    return m;
  };
  const front = paperMat(THREE.FrontSide), back = paperMat(THREE.BackSide);
  const edge = new THREE.LineBasicMaterial({ color: '#1a2233', transparent: true, opacity: 0.17 });
  function dress(color, print = 'plain') { front.map = ink2(color, print, false); back.map = ink2(color, print, true); }

  /* polys: {s: corners on the sheet, p: corners in space, id: shared corner
   * numbers for smooth shading, e: outline to draw}. */
  class Paper extends THREE.Group {
    constructor() {
      super();
      this.a = new THREE.Mesh(new THREE.BufferGeometry(), front);
      this.b = new THREE.Mesh(this.a.geometry, back);
      this.e = new THREE.LineSegments(new THREE.BufferGeometry(), edge);
      for (const o of [this.a, this.b, this.e]) { o.frustumCulled = false; this.add(o); }
      this.a.castShadow = this.a.receiveShadow = this.b.receiveShadow = true;
    }
    set(polys) {
      const tri = [], uv = [], nor = [], seg = [], sum = [], own = [];
      const uvOf = q => [q[0] / SPAN + 0.5, 1 - (SPAN - q[1]) / SPAN];
      for (const o of polys) {
        const { p } = o; let x = 0, y = 0, z = 0;
        for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }
        o.n = [x, y, z]; if (o.id) for (const k of o.id) { const q = sum[k] || (sum[k] = [0, 0, 0]); q[0] += x; q[1] += y; q[2] += z; }
      }
      const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
      for (const { p, s, id, n, e } of polys) {
        const N = p.map((_, i) => norm(id ? sum[id[i]] : n));
        for (let i = 1; i < p.length - 1; i++) for (const j of [0, i, i + 1]) { tri.push(...p[j]); uv.push(...uvOf(s[j])); nor.push(...N[j]); }
        if (e) for (const line of e) for (let i = 0; i < line.length - 1; i++) seg.push(...line[i], ...line[i + 1]);
        else if (!id) for (let i = 0; i < p.length; i++) seg.push(...p[i], ...p[(i + 1) % p.length]);
      }
      this.a.geometry.dispose(); this.e.geometry.dispose();
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      this.a.geometry = this.b.geometry = g;
      this.e.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
      moved();
    }
  }
  /* Cut a face into small cells so that it can curve. Corners get numbers. */
  function cells(face, lines, tag, ids) {
    return Fold.cutAll([face], lines).map(g => { const F = Fold.flat(g); return { s: g.s, F, id: F.map(q => { const k = `${tag}|${q[0].toFixed(3)}|${q[1].toFixed(3)}`; let v = ids.get(k); if (v === undefined) ids.set(k, v = ids.size); return v; }) }; });
  }
  const outline = F => F.map((a, i) => { const b = F[(i + 1) % F.length], n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 1.6)); return [...Array(n + 1)].map((_, j) => [lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]); });

  /* ---- shapes ---- */
  function flatPolys(faces) {
    const lv = Fold.levels(faces);
    return faces.map((f, i) => ({ s: f.s, p: Fold.flat(f).map(q => [q[0], q[1], lv[i] * GAP]) }));
  }

  function foldPolys(st, t) {
    if (t >= 1) return flatPolys(st.to);
    if (st.kind === 'flip') {
      const lv = st.lv || (st.lv = Fold.levels(st.from)), top = Math.max(...lv) * GAP, a = Math.PI * t, c = Math.cos(a), s = Math.sin(a);
      return st.from.map((f, i) => ({ s: f.s, p: Fold.flat(f).map(q => [q[0] * c - lv[i] * GAP * s, q[1], q[0] * s + lv[i] * GAP * c + top * t]) }));
    }
    const n = st.moving.length;
    const l0 = st.l0 || (st.l0 = Fold.levels(st.still.concat(st.moving))), l1 = st.l1 || (st.l1 = Fold.levels(st.to));
    const S = st.still.length, a = Math.PI * t, c = Math.cos(a), s = Math.sin(a), L = st.line;
    const out = st.still.map((f, i) => ({ s: f.s, p: Fold.flat(f).map(q => [q[0], q[1], l0[i] * GAP]) }));
    // The flap curves as it is pulled over: the far edge leads, the crease follows.
    if (!st.cells) {
      const far = Math.max(...st.moving.flatMap(f => Fold.flat(f).map(q => Fold.dist(L, q)))), ids = new Map(), cut = [];
      for (let i = 1; i < 10; i++) cut.push({ p: [L.p[0] + L.n[0] * far * i / 10, L.p[1] + L.n[1] * far * i / 10], n: L.n });
      st.far = far; st.cells = st.moving.map((f, i) => ({ c: cells(f, cut, i, ids), e: outline(Fold.flat(f)) }));
    }
    const a0 = a - 0.42 * s, bend = 0.95 * s / st.far;
    st.cells.forEach((f, i) => {
      const z = lerp(l0[S + i], l1[S + n - 1 - i], t) * GAP;
      const put = q => { const d = Fold.dist(L, q), b = a0 + bend * d, dx = bend > 1e-5 ? (Math.sin(b) - Math.sin(a0)) / bend : d * Math.cos(a0), dz = bend > 1e-5 ? (Math.cos(a0) - Math.cos(b)) / bend : d * Math.sin(a0), k = dx - d; return [q[0] + L.n[0] * k, q[1] + L.n[1] * k, dz + z]; };
      f.c.forEach((g, j) => out.push({ s: g.s, id: g.id, p: g.F.map(put), e: j ? [] : f.e.map(l => l.map(put)) }));
    });
    return out;
  }

  /* The finished plane. pose = {body, wings, tips} each 0..1, trim = tail bend in degrees. */
  function planePolys(faces, shape, pose, trim = 0) {
    const b = Fold.bounds(faces), L = b.nose - b.tail, k = (shape.nose - shape.tail) / L, len = Math.hypot(1, k);
    const lv = Fold.levels(faces), gap = lerp(GAP, 0.024, pose.body), tipX = b.half - shape.tips, el = b.tail + 1.7;
    const beta = 82 * RAD * pose.body, wing = (82 - shape.dihedral) * RAD * pose.wings, tip = 78 * RAD * pose.tips;
    const lines = [{ p: [0, 0], n: [1, 0] }, { p: [shape.tail, b.tail], n: [1 / len, -k / len] }, { p: [-shape.tail, b.tail], n: [-1 / len, -k / len] }];
    if (shape.tips) lines.push({ p: [tipX, 0], n: [1, 0] }, { p: [-tipX, 0], n: [-1, 0] });
    if (trim) lines.push({ p: [0, el], n: [0, -1] });
    const pitch = Math.atan(k * Math.sin(beta)) * pose.wings, mid = (b.nose + b.tail) / 2, cp = Math.cos(pitch), sp = Math.sin(pitch);
    // The cells depend on the folds, not on the pose, so they are kept.
    const memo = kept.get(faces) || kept.set(faces, {}).get(faces), key = `${shape.nose}|${shape.tail}|${shape.tips}|${trim ? 1 : 0}`;
    if (memo.key !== key) {
      const grid = [], ids = new Map(); for (let x = 1.9; x < b.half; x += 1.9) grid.push({ p: [x, 0], n: [1, 0] }, { p: [-x, 0], n: [1, 0] }); for (let y = b.tail + 2.3; y < b.nose; y += 2.3) grid.push({ p: [0, y], n: [0, 1] });
      memo.key = key; memo.parts = [];
      faces.forEach((f, i) => Fold.cutAll([f], lines).forEach(g => {
        const F = Fold.flat(g), c = Fold.centroid(F), sx = c[0] < 0 ? -1 : 1, u0 = Math.abs(c[0]), onWing = u0 - shape.tail - k * (c[1] - b.tail) > 0;
        // smooth across the tail bend, sharp across real creases
        const tag = `${i}|${sx}|${onWing ? 1 : 0}|${shape.tips && u0 > tipX ? 1 : 0}`;
        const e = outline(F).filter((_, j) => { const p = F[j], q = F[(j + 1) % F.length]; return !(trim && Math.abs(p[1] - el) < 1e-4 && Math.abs(q[1] - el) < 1e-4); });
        memo.parts.push({ i, sx, onWing, onTip: shape.tips && u0 > tipX, c: cells(g, grid, tag, ids), e });
      }));
    }
    const out = [];
    for (const { i, sx, onWing, onTip, c, e } of memo.parts) {
      const put = q => {
        let u = q[0] * sx, y = q[1], z = lv[i] * gap;
        if (onWing) {
          // Air pushes the wings up into a gentle curve, most at the back where the paper is thin.
          const d = Math.max(0, u - shape.tail - k * (y - b.tail)), aft = clamp((b.nose - y) / L, 0, 1);
          z += pose.wings * (0.0042 * d * d * (0.3 + 0.7 * aft) + 0.035 * d * aft * Math.sin(y * 0.42 + 0.8) + 0.05 * d * aft * aft);
          if (trim && y < el) z += (el - y) * Math.tan(trim * RAD * 1.6) * pose.wings;
          if (onTip) { const d2 = u - tipX; u = tipX + d2 * Math.cos(tip) - z * Math.sin(tip) * 0.15; z = d2 * Math.sin(tip) + z * lerp(1, Math.cos(tip), 0.15); }
          // turn about the wing crease, outer edge downwards
          const ax = k / len, ay = 1 / len, px = u - shape.tail, py = y - b.tail, cw = Math.cos(wing), sw = Math.sin(wing);
          const dot = px * ax + py * ay, crx = ay * z, cry = -ax * z, crz = ax * py - ay * px;
          const nx = px * cw + crx * sw + ax * dot * (1 - cw), ny = py * cw + cry * sw + ay * dot * (1 - cw), nz = z * cw + crz * sw;
          u = shape.tail + nx; y = b.tail + ny; z = nz;
        }
        const x = u * Math.cos(beta) - z * Math.sin(beta), h = u * Math.sin(beta) + z * Math.cos(beta), v = y - mid;
        return [x * sx, mid + v * cp + h * sp, h * cp - v * sp];
      };
      c.forEach((g, j) => out.push({ s: g.s, id: g.id, p: g.F.map(put), e: j ? [] : e.map(l => l.map(put)) }));
    }
    return out;
  }
  const kept = new WeakMap();

  /* ---- bench scene ---- */
  const bench = new THREE.Scene();
  bench.environment = env;
  bench.add(new THREE.HemisphereLight('#ffffff', '#a9c0dc', 0.2));
  // one key light and a ring of weak ones: their overlapping shadows read as soft daylight
  const lamps = [[-24, 20, 42, 0.54], [30, 10, 46, 0.1], [8, -34, 44, 0.1], [-36, -14, 40, 0.1], [22, 38, 40, 0.1], [2, 4, 62, 0.12]].map(([x, y, z, v], i) => {
    const l = new THREE.DirectionalLight(i ? '#eaf4ff' : '#fff6e8', v);
    l.position.set(x, y + 14, z); l.target.position.set(0, 14, 0); l.castShadow = true;
    l.shadow.mapSize.setScalar(i ? 1024 : 2048); l.shadow.radius = i ? 7 : 4; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03;
    Object.assign(l.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 130 });
    bench.add(l, l.target);
    return l;
  });
  /* A see-through floor that shows the average of all those shadows. */
  const shade = new THREE.ShadowMaterial({ color: '#0d2a55', opacity: 0.5 });
  shade.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `
      float softMask() {
        float s = 0.0, t = 0.0, k;
        DirectionalLightShadow d;
        #pragma unroll_loop_start
        for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
          d = directionalLightShadows[ i ];
          k = UNROLLED_LOOP_INDEX == 0 ? 0.8 : 0.04; t += k;
          s += k * getShadow( directionalShadowMap[ i ], d.shadowMapSize, d.shadowBias, d.shadowRadius * 2.6, vDirectionalShadowCoord[ i ] );
        }
        #pragma unroll_loop_end
        return s / t;
      }
      void main() {`).replace('getShadowMask()', 'softMask()');
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), shade);
  floor.receiveShadow = true; bench.add(floor);

  /* The cutting mat. Its squares are real: 1 cm, or half an inch. */
  const matTexture = unit => {
    const t = canvasTexture(1024, 1024, (g, w) => {
      g.fillStyle = '#1f3d74'; g.fillRect(0, 0, w, w);
      const r = rnd(9); for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.05)'; g.fillRect(r() * w, r() * w, 2, 2); }
      for (let i = 0; i < 10; i++) { const p = i * w / 10 + 1; g.fillStyle = i % 5 ? 'rgba(143,203,239,.16)' : 'rgba(143,203,239,.42)'; const k = i % 5 ? 2 : 3; g.fillRect(p, 0, k, w); g.fillRect(0, p, w, k); }
    }, true);
    t.repeat.set(600 / (10 * unit), 600 / (10 * unit)); t.offset.set(0, 0);
    return t;
  };
  const mats = {};
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ roughness: 0.9, transparent: true, envMapIntensity: 0.3 }));
  mat.receiveShadow = true; mat.renderOrder = -1; bench.add(mat);
  function setMat(unit) { mat.material.map = mats[unit] || (mats[unit] = matTexture(unit)); mat.material.needsUpdate = true; }
  setMat(1.27);

  const paper = new Paper(); bench.add(paper);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 900);

  const VIEWS = {
    flat: { az: -90, el: 89.9, d: 62, z: 0, floor: -0.3, fit: 1, mat: 1 },
    tilt: { az: -90, el: 64, d: 62, z: 0, floor: -0.3, fit: 1, mat: 1 },
    pose: { az: -52, el: 36, d: 56, z: 1, floor: -0.6, fit: 0, mat: 1 },
    show: { az: 28, el: 25, d: 52, z: -1, floor: -7, fit: 0, mat: 0 },
  };
  const orbit = { ...VIEWS.show, x: 0, y: 14 }, want = { ...orbit };
  function view(name, midY) { Object.assign(want, VIEWS[name], { y: midY }); }
  function aimBench(dt, w, h) {
    const k = 1 - Math.exp(-dt * 5), was = orbit.floor;
    for (const i in orbit) orbit[i] += (want[i] - orbit[i]) * k;
    // Step back on a narrow stage. A flat sheet also has to clear the caption
    // above it and the buttons below.
    const flat = Math.max(30.5 / (0.5735 * (h - 170) / h), 25 / (0.5735 * w / h));
    const d = lerp(orbit.d * Math.max(1, 1.02 / (w / h)), flat, orbit.fit), e = orbit.el * RAD, a = orbit.az * RAD;
    cam.near = 4; cam.updateProjectionMatrix();
    cam.up.set(0, 0, 1);
    cam.position.set(orbit.x + d * Math.cos(e) * Math.cos(a), orbit.y + d * Math.cos(e) * Math.sin(a), orbit.z + d * Math.sin(e));
    cam.lookAt(orbit.x, orbit.y, orbit.z);
    floor.position.z = mat.position.z = orbit.floor;
    if (Math.abs(was - orbit.floor) > 1e-3) moved();
    mat.material.opacity = orbit.mat; mat.material.transparent = orbit.mat < 0.97; mat.visible = orbit.mat > 0.01; floor.visible = orbit.mat < 0.99;
    shade.opacity = 0; floor.visible = false;
    backdrop.position.copy(cam.position); backdrop.material.uniforms.turn.value += dt * 0.0011;
  }

  /* ---- worlds ---- */
  const flyer = new Paper(); flyer.matrixAutoUpdate = false;
  const lands = Worlds(renderer, { canvasTexture, env });
  const { world } = lands;
  /* Finished planes hang in open sky, slightly out of focus. */
  const backdrop = lands.dome(lands.skyTexture(lands.LOOKS.studio), 420); backdrop.rotation.x = Math.PI / 2; backdrop.material.uniforms.soft.value = 0.003; backdrop.material.uniforms.lift.value = 0.44; bench.add(backdrop); bench.background = null;
  /* Keep the crisp part of the shadow where the camera is looking. */
  function lightAt(w, x, z, size, h = 0) {
    const c = w.sun.shadow.camera, d = F.set(...w.look.dir).normalize();
    size = w.look.room ? 7 : Math.max(size, 24); lands.sunAt.value.set(x, z, eased > 2 ? 0.01 : size, 0);
    w.sun.target.position.set(x, h, z); w.sun.position.set(x, h, z).addScaledVector(d, w.look.room ? 9 : 90);
    if (c.right !== size) { Object.assign(c, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 220 }); c.updateProjectionMatrix(); }
    moved();
  }

  const F = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Vector3(), U0 = new THREE.Vector3(), R0 = new THREE.Vector3();
  function placeFlyer(x, h, z, th, psi, phi, big = 1) {
    F.set(Math.cos(th) * Math.cos(psi), Math.sin(th), Math.cos(th) * Math.sin(psi));
    U0.set(-Math.sin(th) * Math.cos(psi), Math.cos(th), -Math.sin(th) * Math.sin(psi));
    R0.crossVectors(F, U0);
    U.copy(U0).multiplyScalar(Math.cos(phi)).addScaledVector(R0, Math.sin(phi));
    R.copy(R0).multiplyScalar(Math.cos(phi)).addScaledVector(U0, -Math.sin(phi));
    flyer.matrix.makeBasis(R, F, U).scale(U0.setScalar(0.01 * big)).setPosition(x, h, z);
    flyer.matrixWorldNeedsUpdate = true;
  }
  const eye = new THREE.Vector3(-1, 2, 3), look = new THREE.Vector3();
  function aimWorld(ex, ey, ez, lx, ly, lz, dt, rate = 4) {
    const k = 1 - Math.exp(-dt * rate);
    eye.lerp(F.set(ex, ey, ez), k); look.lerp(U.set(lx, ly, lz), k);
    cam.up.set(0, 1, 0); cam.position.copy(eye); cam.lookAt(look);
  }

  /* ---- the game's things: coins, rising air, your best flag ---- */
  const arcade = (() => {
    const g = new THREE.Group(), D = new THREE.Object3D(), M = 80, SEEDS = 60, WARM = 4, r = rnd(12), C = new THREE.Color();
    const emboss = canvasTexture(256, 256, (c, w) => { c.fillStyle = '#777'; c.fillRect(0, 0, w, w); c.lineWidth = 9; c.strokeStyle = '#ddd'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.41, 0, 7); c.stroke(); c.fillStyle = '#e8e8e8'; c.beginPath(); c.moveTo(48, 140); c.lineTo(214, 66); c.lineTo(150, 204); c.lineTo(118, 158); c.closePath(); c.fill(); c.strokeStyle = '#555'; c.lineWidth = 5; c.beginPath(); c.moveTo(118, 158); c.lineTo(214, 66); c.stroke(); for (let i = 0; i < 70; i++) { const a = i / 70 * 6.283; c.strokeStyle = '#999'; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * w * 0.44, w / 2 + Math.sin(a) * w * 0.44); c.lineTo(w / 2 + Math.cos(a) * w * 0.49, w / 2 + Math.sin(a) * w * 0.49); c.stroke(); } });
    const body = new THREE.LatheGeometry([[0, -0.022], [0.145, -0.022], [0.15, -0.03], [0.168, -0.03], [0.175, -0.022], [0.175, 0.022], [0.168, 0.03], [0.15, 0.03], [0.145, 0.022], [0, 0.022]].map(p => new THREE.Vector2(...p)), 48);
    const pos = body.attributes.position, uv = body.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 0.35 + 0.5, pos.getZ(i) / 0.35 + 0.5);
    body.rotateX(Math.PI / 2);
    const coins = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: 0.27, bumpMap: emboss, bumpScale: 0.004, envMapIntensity: 1.6, emissive: '#6b4300', emissiveIntensity: 0.5 }), M);
    coins.setColorAt(0, C.set('#fff')); coins.castShadow = true; coins.frustumCulled = false; g.add(coins);
    // dust and grass heads circling in a thermal, inside a faint shaft of light
    const fluff = canvasTexture(64, 64, (c, w) => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 30); q.addColorStop(0, 'rgba(255,250,235,1)'); q.addColorStop(0.25, 'rgba(255,246,225,.75)'); q.addColorStop(1, 'rgba(255,240,210,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); });
    const dust = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshBasicMaterial({ map: fluff, transparent: true, depthWrite: false, opacity: 0.85, toneMapped: false }), SEEDS * WARM); dust.frustumCulled = false; g.add(dust);
    const seeds = [...Array(SEEDS)].map(() => [r() * 6.283, 0.25 + 0.75 * Math.sqrt(r()), r(), 0.6 + r() * 0.9]);
    const shaft = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec2 u; varying vec3 n, v; uniform float t; void main(){ float f = pow(abs(dot(normalize(n), normalize(v))), 1.6); float w = 0.6 + 0.4 * sin(u.x * 50.0 + sin(u.y * 9.0 - t * 2.0) * 2.0); gl_FragColor = vec4(vec3(1.0, 0.86, 0.58) * f * w * smoothstep(0.0, 0.05, u.y) * pow(1.0 - u.y, 1.3) * 0.17, 1.0); }' });
    const shafts = [...Array(WARM)].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.72, 1, 40, 1, true).translate(0, 0.5, 0), shaft); m.frustumCulled = false; g.add(m); return m; });
    // your best throw
    const flag = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 2.3, 14).translate(0, 1.15, 0), new THREE.MeshStandardMaterial({ color: '#e8e8e6', roughness: 0.4 })), cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5, 18, 6).translate(-0.42, 2.0, 0), new THREE.MeshStandardMaterial({ color: '#c3262d', roughness: 0.8, side: THREE.DoubleSide }));
    pole.castShadow = cloth.castShadow = true; flag.add(pole, cloth); flag.position.z = -2.6; g.add(flag); const rest = cloth.geometry.attributes.position.array.slice();
    let now = 0;
    function update(run, best, dt) {
      now += dt; shaft.uniforms.t.value = now; let i = 0;
      for (const k of run.coins) { if (i >= M || k.got >= 1) continue; const u = k.got, s = (k.gold ? 1.7 : 1) * (1 - u * u);
        D.position.set(lerp(k.x, run.x, u), lerp(k.h, run.h, u) + Math.sin(now * 2.2 + k.x) * 0.04, k.z); D.rotation.set(0, now * 2.4 + k.x * 0.5, 0); D.scale.setScalar(Math.max(0.001, s)); D.updateMatrix(); coins.setMatrixAt(i, D.matrix); coins.setColorAt(i, C.set(k.gold ? '#ffd873' : '#f0b04a')); i++; }
      coins.count = i; coins.instanceMatrix.needsUpdate = coins.instanceColor.needsUpdate = true;
      const near = run.thermals.filter(t => t.x > run.x - 14).slice(0, WARM); let n = 0;
      shafts.forEach((m, j) => { const t = near[j]; m.visible = !!t; if (!t) return; m.position.set(t.x, 0, 0); m.scale.set(t.R, t.top, t.R);
        for (const [a, d, h0, sp] of seeds) { const h = (h0 * t.top + now * t.w * sp * 0.9) % t.top, q = h / t.top; D.position.set(t.x + Math.cos(a + now * 0.9 * sp) * d * t.R * (0.75 + 0.3 * q), h, Math.sin(a + now * 0.9 * sp) * d * t.R * (0.75 + 0.3 * q)); D.quaternion.copy(cam.quaternion); D.scale.setScalar((0.5 + sp) * Math.sin(Math.PI * Math.min(1, q * 1.02)) * 0.9 + 0.001); D.updateMatrix(); dust.setMatrixAt(n++, D.matrix); } });
      dust.count = n; dust.instanceMatrix.needsUpdate = true;
      flag.visible = best > 6; flag.position.x = best; const p = cloth.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const d = -rest[k * 3]; p.setZ(k, Math.sin(d * 7 - now * 6) * 0.09 * d); } p.needsUpdate = true; cloth.geometry.computeVertexNormals();
      moved();
    }
    return { group: g, update };
  })();

  /* ---- frame ---- */
  let W = 0, H = 0, sharp = 2, eased = 0;
  /* Called when frames come slowly: first fewer pixels, then simpler shadows. */
  function easeOff() {
    eased++;
    if (eased === 1) { sharp = 1.25; W = H = 0; }
    for (const w of lands.worlds()) if (w.grass) w.grass.geometry.instanceCount = Math.floor(w.grass.userData.full * (eased === 1 ? 0.5 : 0.22));
    if (eased === 2) {
      lamps.forEach((l, i) => { if (i) l.castShadow = false; });
      for (const l of [lamps[0], ...lands.worlds().map(w => w.sun)]) { l.shadow.mapSize.setScalar(Math.min(l.shadow.mapSize.x, l === lamps[0] ? 1024 : 2048)); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } }
      moved();
    }
    if (eased === 3) for (const w of lands.worlds()) for (const t of w.tiles) for (const o of t.children) o.castShadow = false; // painted shadows remain
    return eased;
  }
  function resize() {
    const r = gl.parentElement.getBoundingClientRect(), dpr = Math.min(sharp, devicePixelRatio || 1);
    if (Math.round(r.width) !== W || Math.round(r.height) !== H) {
      W = Math.round(r.width); H = Math.round(r.height);
      renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
      ink.width = W * dpr; ink.height = H * dpr;
    }
    pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.clearRect(0, 0, W, H);
    cam.near = 0.05; cam.aspect = W / Math.max(1, H); cam.updateProjectionMatrix();
    return [W, H];
  }
  function render(scene) {
    const w = scene === bench ? null : lands.worlds().find(q => q.scene === scene);
    renderer.toneMapping = w ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; renderer.toneMappingExposure = w ? w.look.exp : 1;
    front.envMapIntensity = back.envMapIntensity = w ? w.look.sky : 0.26;
    renderer.render(scene, cam);
  }
  const P = new THREE.Vector3();
  function project(x, y, z) {
    P.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
    if (P.z > -0.05) return null;
    P.applyMatrix4(cam.projectionMatrix);
    return [(P.x + 1) / 2 * W, (1 - P.y) / 2 * H];
  }
  /* Screen point to a point on the flat sheet. */
  const ray = new THREE.Raycaster();
  function toSheet(px, py) {
    ray.setFromCamera({ x: px / W * 2 - 1, y: 1 - py / H * 2 }, cam);
    const o = ray.ray.origin, d = ray.ray.direction, t = -o.z / d.z;
    return [o.x + d.x * t, o.y + d.y * t];
  }

  /* Portraits for the plane gallery, on a clear background. */
  function thumbs(list) {
    const w = 640, h = 440, c = new THREE.PerspectiveCamera(24, w / h, 4, 300), was = [front.map, back.map];
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.setClearColor(0, 0);
    c.up.set(0, 0, 1); renderer.toneMapping = THREE.NoToneMapping; front.envMapIntensity = back.envMapIntensity = 0.26; backdrop.visible = false; mat.visible = false; floor.visible = true; floor.position.z = -6; shade.opacity = 0.42;
    const out = list.map(({ faces, shape, color, print }) => {
      const b = Fold.bounds(faces), m = (b.nose + b.tail) / 2, k = 0.62 + 0.38 * (b.nose - b.tail) / 28;
      dress(color, print);
      paper.set(planePolys(faces, shape, { body: 1, wings: 1, tips: 1 }));
      c.position.set(38 * k, m + 38 * k, 40 * k); c.lookAt(1, m - 1, -1.6);
      renderer.render(bench, c);
      return gl.toDataURL('image/png');
    });
    backdrop.visible = true; [front.map, back.map] = was; W = H = 0; moved();
    return out;
  }

  root.Stage = { info: () => `${renderer.info.render.triangles} triangles, ${renderer.info.render.calls} calls`, arcade, gl, pen, paper, flyer, dress, PRINTS, swatch, lands, cam, bench, orbit, want, view, aimBench, world, easeOff, lightAt, setMat, placeFlyer, aimWorld, eye, look, resize, render, project, toSheet, thumbs, flatPolys, foldPolys, planePolys };
})(this);
