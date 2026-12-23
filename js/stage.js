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
   * One grain texture, used faintly as tint and as relief, laid out in sheet
   * coordinates so that it folds with the paper. */
  const grain = (lo, hi) => (g, w, h) => {
    const r = rnd(41), im = g.createImageData(w, h);
    for (let i = 0; i < im.data.length; i += 4) { const v = lerp(lo, hi, r()); im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 900; i++) {                         // fibres
      const x = r() * w, y = r() * h, a = r() * 6.28, l = 4 + r() * 15, v = r() < 0.5 ? lo : hi;
      g.strokeStyle = `rgba(${v},${v},${v},.5)`; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.3, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  };
  const tint = canvasTexture(512, 512, grain(241, 255), true), relief = canvasTexture(512, 512, grain(100, 156));
  for (const t of [tint, relief]) t.repeat.set(1 / 9, 1 / 9);

  /* Big soft boxes around the plane, so each facet catches its own tone. */
  const studio = new THREE.Scene();
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(50, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.42, 0.52, 0.64), side: THREE.BackSide })));
  for (const [x, y, z, s, v] of [[-20, 14, 26, 24, 4.2], [28, -6, 18, 16, 1.5], [0, 34, 6, 20, 1.2]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v * 0.97, v * 0.92), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
  }
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(studio, 0.05).texture;

  const paperMat = (color, side) => new THREE.MeshStandardMaterial({
    color, side, map: tint, bumpMap: relief, bumpScale: 0.03, roughness: 0.82, metalness: 0, envMap: env, envMapIntensity: 0.3,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, shadowSide: THREE.DoubleSide });
  const front = paperMat('#fdfcf9', THREE.FrontSide), back = paperMat('#d42f35', THREE.BackSide);
  const edge = new THREE.LineBasicMaterial({ color: '#0b1730', transparent: true, opacity: 0.26 });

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
      const tri = [], uv = [], seg = [];
      for (const { p, s, hide } of polys) {
        for (let i = 1; i < p.length - 1; i++) { tri.push(...p[0], ...p[i], ...p[i + 1]); uv.push(...s[0], ...s[i], ...s[i + 1]); }
        for (let i = 0; i < p.length; i++) if (!hide || !hide[i]) seg.push(...p[i], ...p[(i + 1) % p.length]);
      }
      this.a.geometry.dispose(); this.e.geometry.dispose();
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      this.a.geometry = this.b.geometry = g;
      this.e.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
      moved();
    }
  }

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
    st.moving.forEach((f, i) => {
      const z = lerp(l0[S + i], l1[S + n - 1 - i], t) * GAP;
      out.push({ s: f.s, p: Fold.flat(f).map(q => { const d = Fold.dist(L, q), k = d * (c - 1); return [q[0] + L.n[0] * k, q[1] + L.n[1] * k, d * s + z]; }) });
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
    const out = [];
    faces.forEach((f, i) => Fold.cutAll([f], lines).forEach(g => {
      const F = Fold.flat(g), c = Fold.centroid(F), sx = c[0] < 0 ? -1 : 1, u0 = Math.abs(c[0]);
      const onWing = (u0 - shape.tail - k * (c[1] - b.tail)) > 0, onTip = shape.tips && u0 > tipX;
      const hide = F.map((q, j) => { const r = F[(j + 1) % F.length]; return trim && Math.abs(q[1] - el) < 1e-4 && Math.abs(r[1] - el) < 1e-4 && !onWing; });
      out.push({ s: g.s, hide, p: F.map(q => {
        let u = q[0] * sx, y = q[1], z = lv[i] * gap;
        if (onWing) {
          if (trim && y < el) z += (el - y) * Math.tan(trim * RAD * 1.6) * pose.wings;
          if (onTip) { const d = u - tipX; u = tipX + d * Math.cos(tip) - z * Math.sin(tip); z = d * Math.sin(tip) + z * Math.cos(tip); }
          // turn about the wing crease, outer edge downwards
          const ax = k / len, ay = 1 / len, px = u - shape.tail, py = y - b.tail, cw = Math.cos(wing), sw = Math.sin(wing);
          const dot = px * ax + py * ay, crx = ay * z, cry = -ax * z, crz = ax * py - ay * px;
          const nx = px * cw + crx * sw + ax * dot * (1 - cw), ny = py * cw + cry * sw + ay * dot * (1 - cw), nz = z * cw + crz * sw;
          u = shape.tail + nx; y = b.tail + ny; z = nz;
        }
        const x = u * Math.cos(beta) - z * Math.sin(beta), h = u * Math.sin(beta) + z * Math.cos(beta), v = y - mid;
        return [x * sx, mid + v * cp + h * sp, h * cp - v * sp];
      }) });
    }));
    return out;
  }

  /* ---- bench scene ---- */
  const SKY = new THREE.Color('#8fcbef');
  const bench = new THREE.Scene();
  bench.background = SKY;
  bench.add(new THREE.HemisphereLight('#ffffff', '#cfe0f2', 0.36));
  // one key light and a ring of weak ones: their overlapping shadows read as soft daylight
  const lamps = [[-14, 18, 50, 0.54], [30, 10, 46, 0.1], [8, -34, 44, 0.1], [-36, -14, 40, 0.1], [22, 38, 40, 0.1], [2, 4, 62, 0.12]].map(([x, y, z, v], i) => {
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
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ roughness: 0.9, transparent: true }));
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
    shade.opacity = 0.5 * (1 - orbit.mat);
  }

  /* ---- worlds: landscapes folded from paper ---- */
  const LOOKS = {
    earth: { top: '#4aa3e0', low: '#cfeaf8', land: ['#6db65c', '#86c768', '#5aa653'], line: '#ffffff', sun: '#fff1d6', fog: [50, 230], hills: 6, props: 'trees' },
    mars: { top: '#b9764f', low: '#f0c49b', land: ['#b8573a', '#c96a45', '#a2492f'], line: '#ffe3cf', sun: '#ffe2c4', fog: [40, 220], hills: 13, step: 2.2, props: 'rocks', rock: ['#8f3f29', '#a85033'] },
    titan: { top: '#a9641a', low: '#eab55c', land: ['#8f5d25', '#a06a2c', '#7b4e1e'], line: '#ffe6b8', sun: '#ffd48a', fog: [18, 120], hills: 6, props: 'rocks', rock: ['#5f3b15', '#74491c'], lake: '#3b2208' },
    moon: { top: '#05080f', low: '#0b1020', land: ['#a4a7af', '#b4b7be', '#92959e'], line: '#ffffff', sun: '#ffffff', fog: [90, 330], hills: 5, props: 'rocks', rock: ['#83868f', '#999ca5'], craters: true, night: true },
    venus: { top: '#d99a35', low: '#f3d98a', land: ['#a8622a', '#b87234', '#935323'], line: '#fff0c4', sun: '#ffe3a0', fog: [10, 85], hills: 8, step: 1.4, props: 'rocks', rock: ['#74401a', '#8a5022'] },
    custom: { top: '#6a55b8', low: '#e5c4ee', land: ['#6b57ae', '#7d68c0', '#594797'], line: '#f0eaff', sun: '#ffe9f6', fog: [40, 210], hills: 14, props: 'rocks', rock: ['#46397d', '#e58fb6'] },
    iss: { night: true, room: true },
  };
  const cache = {}, D = new THREE.Object3D(), C = new THREE.Color();
  const solid = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true, ...more });

  function skyDome(top, low) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(low) } },
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 a; uniform vec3 b; varying float h; void main(){ gl_FragColor = vec4(mix(b, a, smoothstep(0.0, 0.5, h)), 1.0);\n#include <encodings_fragment>\n}' }));
    m.renderOrder = -10;
    return m;
  }

  function planetTexture(sea, land, cloud) {
    return canvasTexture(512, 256, (g, w, h) => {
      const r = rnd(23); g.fillStyle = sea; g.fillRect(0, 0, w, h);
      const spill = (color, n, size, flat) => { g.fillStyle = color; for (let i = 0; i < n; i++) { let x = r() * w, y = h * (0.12 + r() * 0.76); for (let j = 0; j < 16; j++) { g.beginPath(); g.ellipse(x, y, size * (0.4 + r()), size * flat * (0.4 + r()), r() * 3, 0, 7); g.fill(); x += (r() - 0.5) * size * 2.4; y += (r() - 0.5) * size * 1.4; } } };
      spill(land, 7, 15, 0.8); spill(cloud, 15, 10, 0.28); g.fillStyle = cloud; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 18, w, 18);
    }, true);
  }

  function landHeight(look, r) {
    const waves = [...Array(5)].map((_, i) => ({ a: r() * 6.28, f: 0.018 * 1.7 ** i, p: r() * 6.28, k: 1 / 1.7 ** i }));
    const holes = look.craters ? [...Array(46)].map(() => ({ x: -40 + r() * 260, z: (r() < 0.75 ? -1 : 1) * (9 + r() * 80), R: 2 + r() ** 2 * 11 })) : [];
    return (x, z) => {
      const away = z < 0 ? smooth(9, 60, -z) : smooth(24, 80, z);
      let n = 0; for (const w of waves) n += w.k * Math.sin((x * Math.cos(w.a) + z * Math.sin(w.a)) * w.f * 2.4 + w.p);
      let h = away * (0.55 + 0.42 * n) * look.hills * (1 + smooth(60, 150, -z) * 1.6);
      if (look.step) h = lerp(h, Math.round(h / look.step) * look.step, 0.75);
      for (const c of holes) { const d = Math.hypot(x - c.x, z - c.z) / c.R; if (d < 1.5) h += c.R * (d < 1 ? 0.2 * d * d - 0.13 : 0.07 * (1 - (d - 1) / 0.5)); }
      return away || holes.length ? h : 0;
    };
  }

  function landscape(s, look, gap, id) {
    const r = rnd(77), high = landHeight(look, r);
    s.add(skyDome(look.top, look.low));
    s.fog = new THREE.Fog(look.low, ...look.fog);
    if (look.night) {
      const p = []; for (let i = 0; i < 1300; i++) { const a = r() * 6.283, e = r() * 1.5, d = 400; p.push(d * Math.cos(e) * Math.cos(a), d * Math.sin(e), d * Math.cos(e) * Math.sin(a)); }
      s.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.PointsMaterial({ color: '#fff', size: 1.7, sizeAttenuation: false, fog: false })));
      const earth = new THREE.Mesh(new THREE.SphereGeometry(17, 40, 28), new THREE.MeshStandardMaterial({ map: planetTexture('#2360b8', '#4f9a57', '#ffffff'), roughness: 0.7, fog: false }));
      earth.position.set(44, 58, -270); earth.rotation.set(0.4, 1, 0.3); s.add(earth);
    }
    // facets, each one a slightly different sheet
    let g = new THREE.PlaneGeometry(420, 260, 105, 65); g.rotateX(-Math.PI / 2); g.translate(90, 0, -20);
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const jx = q.getX(i) + (r() - 0.5) * 2.4, jz = q.getZ(i) + (r() - 0.5) * 2.4;
      q.setXYZ(i, jx, high(jx, jz), jz);
    }
    g = g.toNonIndexed();
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) { C.set(look.land[Math.floor(r() * look.land.length)]); C.offsetHSL(0, 0, (r() - 0.5) * 0.02); for (let j = 0; j < 3; j++) C.toArray(col, (i + j) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const ground = new THREE.Mesh(g, solid('#ffffff', { vertexColors: true })); ground.receiveShadow = true; s.add(ground);

    const lineMat = new THREE.MeshBasicMaterial({ color: look.line, transparent: true, opacity: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    const n2 = Math.floor(150 / gap) + 1, lines = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 7).rotateX(-Math.PI / 2), lineMat, n2);
    for (let i = 0; i < n2; i++) { D.position.set(i * gap, 0.015, 0); D.rotation.set(0, 0, 0); D.scale.set(i % 2 ? 0.05 : 0.11, 1, 1); D.updateMatrix(); lines.setMatrixAt(i, D.matrix); }
    lines.frustumCulled = false; s.add(lines);

    const spots = []; for (let i = 0; i < 340; i++) {
      const near = r() < 0.72, x = -30 + r() * 210, z = near ? -((look.props === 'trees' ? 13 : 9) + r() ** 1.4 * 75) : 26 + r() * 50;
      if (x > -9 && x < 9 && z > -24 && near) continue;       // keep the launch view open
      spots.push([x, high(x, z), z, 0.55 + r() * 1.1, r() * 6.28, r()]);
    }
    const scatter = (geo, m, list, put, colors) => {
      const I = new THREE.InstancedMesh(geo, m, list.length); I.castShadow = I.receiveShadow = true; I.frustumCulled = false;
      list.forEach((t, i) => { put(t); D.updateMatrix(); I.setMatrixAt(i, D.matrix); I.setColorAt(i, C.set(colors[Math.floor(t[5] * colors.length)]).offsetHSL(0, 0, (t[4] / 6.28 - 0.5) * 0.06)); });
      s.add(I);
    };
    if (look.props === 'trees') {
      const greens = ['#2f7d4b', '#3f9257', '#26694a', '#58a65a'], pines = spots.filter(t => t[5] < 0.8), rounds = spots.filter(t => t[5] >= 0.8);
      for (let j = 0; j < 4; j++) scatter(new THREE.ConeGeometry(1.25 - j * 0.26, 1.5 - j * 0.12, 6), solid('#ffffff'), pines, t => { D.position.set(t[0], t[1] + (1.1 + j * 0.78) * t[3], t[2]); D.rotation.set(0, t[4] + j * 0.52, 0); D.scale.setScalar(t[3]); }, greens);
      scatter(new THREE.CylinderGeometry(0.13, 0.19, 1.2, 5), solid('#ffffff'), spots, t => { D.position.set(t[0], t[1] + 0.4 * t[3], t[2]); D.rotation.set(0, t[4], 0); D.scale.setScalar(t[3]); }, ['#7a5234', '#8b6040']);
      scatter(new THREE.IcosahedronGeometry(1.05, 1), solid('#ffffff'), rounds, t => { D.position.set(t[0], t[1] + 1.75 * t[3], t[2]); D.rotation.set(t[4], t[4], 0); D.scale.set(t[3], t[3] * 1.12, t[3]); }, ['#e9a13b', '#dd6b3c', '#8fbf4d']);
      const puffs = []; for (let i = 0; i < 15; i++) { const x = -60 + r() * 330, y = 34 + r() * 34, z = -90 - r() * 130, k = 4 + r() * 6; for (let j = 0; j < 5; j++) puffs.push([x + (j - 2) * k * 1.05, y + (r() - 0.3) * k * 0.4, z, k * (1 - Math.abs(j - 2) * 0.26), r() * 6.28, 0]); }
      const cloud = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), solid('#ffffff', { fog: false, emissive: '#bcd9ec', emissiveIntensity: 0.45 }), puffs.length);
      puffs.forEach((t, i) => { D.position.set(t[0], t[1], t[2]); D.rotation.set(t[4], 0, 0); D.scale.set(t[3], t[3] * 0.62, t[3] * 0.7); D.updateMatrix(); cloud.setMatrixAt(i, D.matrix); }); cloud.frustumCulled = false; s.add(cloud);
    } else scatter(new THREE.IcosahedronGeometry(0.75, 0), solid('#ffffff'), spots.slice(0, 260), t => { const k = t[3] * (t[5] < 0.12 ? 3 : 0.8); D.position.set(t[0], t[1] + 0.12 * k, t[2]); D.rotation.set(t[4], t[4] * 2, 0); D.scale.set(k * 1.3, k * 0.8, k); }, look.rock);
    if (look.lake) for (const [x, z, R] of [[22, -20, 9], [58, -27, 15], [2, -30, 8]]) {
      const w = new THREE.Mesh(new THREE.CircleGeometry(R, 11).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: look.lake, roughness: 0.25, metalness: 0.2, envMap: env, envMapIntensity: 0.35 }));
      w.scale.x = 1.6; w.position.set(x, Math.max(0.05, high(x, z)) + 0.35, z); s.add(w);
    }
    if (id === 'earth') [['#d42f35', 1], ['#ffffff', 0.68], ['#d42f35', 0.34]].forEach(([color, R], i) => {
      const c = new THREE.Mesh(new THREE.CircleGeometry(R, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: 1, polygonOffset: true, polygonOffsetFactor: -6 - i * 2, polygonOffsetUnits: -12 - i * 6 }));
      c.position.set(12, 0.022 + i * 0.006, 0); c.receiveShadow = true; s.add(c);
    });
    s.add(new THREE.HemisphereLight(look.night ? '#8fa0c8' : '#ffffff', look.land[0], look.night ? 0.22 : 0.6));
  }

  function module(s) {
    const r = rnd(5), box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; s.add(b); return b; };
    s.background = new THREE.Color('#0a1022');
    const shell = new THREE.Mesh(new THREE.BoxGeometry(11, 2.2, 2.2), new THREE.MeshStandardMaterial({ color: '#dfe5ee', side: THREE.BackSide, roughness: 0.8 })); shell.position.set(5, 1.1, 0); shell.receiveShadow = true; s.add(shell);
    const tones = ['#f3f5f8', '#e4e9f0', '#d3dae5', '#c5cfde'].map(c => solid(c)), dark = solid('#53617b'), blue = solid('#2a63b8'), red = solid('#d42f35'), glow = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (let i = 0; i < 9; i++) {
      const x = 0.2 + i * 1.2;
      box(1.12, 0.03, 2.1, x, 0.015, 0, tones[2]); box(1.1, 0.05, 0.34, x, 2.18, 0, glow);
      if (i === 2 || i === 6) {
        const t = planetTexture('#1f5fc0', '#4f9a57', '#ffffff'); t.repeat.set(0.3, 0.5); t.offset.set(i * 0.1, 0.2);
        const w = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshBasicMaterial({ map: t })); w.position.set(x, 1.15, -1.07); s.add(w);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 10, 44), dark); ring.position.set(x, 1.15, -1.05); s.add(ring); continue;
      }
      for (const y of [0.4, 1.12, 1.84]) {
        box(1.12, 0.66, 0.06, x, y, -1.07, tones[Math.floor(r() * 4)]);
        const k = r(); if (k < 0.35) { box(0.42, 0.26, 0.03, x - 0.24, y + 0.08, -1.03, dark); for (let j = 0; j < 3; j++) box(0.05, 0.05, 0.03, x + 0.16 + j * 0.11, y + 0.12, -1.03, j ? tones[3] : red); }
        else if (k < 0.6) for (let j = 0; j < 4; j++) box(0.8, 0.035, 0.02, x, y - 0.16 + j * 0.1, -1.03, tones[3]);
        else if (k < 0.8) box(0.5, 0.3, 0.12, x, y, -1.0, tones[0]);
      }
    }
    for (const y of [0.76, 1.48]) for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 1.0, 4, 8), blue); b.rotation.z = Math.PI / 2; b.position.set(0.9 + i * 2.75, y, -0.95); b.castShadow = true; s.add(b); }
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.06, 36), dark); hatch.rotation.z = Math.PI / 2; hatch.position.set(10.46, 1.1, 0); s.add(hatch);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.08, 36), tones[0]); pad.rotation.z = Math.PI / 2; pad.position.set(10.44, 1.1, 0); s.add(pad);
    s.add(new THREE.HemisphereLight('#ffffff', '#c3cede', 0.75));
  }

  /* gap: metres between the lines painted on the ground */
  function world(id, gap = 5) {
    if (cache[id + gap]) return cache[id + gap];
    const look = LOOKS[id], s = new THREE.Scene();
    look.room ? module(s) : landscape(s, look, gap, id);
    const sun = new THREE.DirectionalLight(look.sun || '#ffffff', look.room ? 0.45 : look.night ? 1.1 : 0.85);
    sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); sun.shadow.radius = look.night ? 1.5 : 3; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    s.add(sun, sun.target);
    return (cache[id + gap] = { scene: s, look, sun });
  }
  /* Keep the crisp part of the shadow where the camera is looking. */
  function lightAt(w, x, z, size) {
    const c = w.sun.shadow.camera;
    w.sun.target.position.set(x, 0, z);
    if (w.look.room) { w.sun.position.set(x - 1, 9, z + 3); size = 7; } else w.sun.position.set(x - 22, 38, z + 24);
    if (c.right !== size) { Object.assign(c, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 130 }); c.updateProjectionMatrix(); }
    moved();
  }

  const flyer = new Paper(); flyer.matrixAutoUpdate = false;
  const F = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Vector3(), U0 = new THREE.Vector3(), R0 = new THREE.Vector3();
  function placeFlyer(x, h, z, th, psi, phi) {
    F.set(Math.cos(th) * Math.cos(psi), Math.sin(th), Math.cos(th) * Math.sin(psi));
    U0.set(-Math.sin(th) * Math.cos(psi), Math.cos(th), -Math.sin(th) * Math.sin(psi));
    R0.crossVectors(F, U0);
    U.copy(U0).multiplyScalar(Math.cos(phi)).addScaledVector(R0, Math.sin(phi));
    R.copy(R0).multiplyScalar(Math.cos(phi)).addScaledVector(U0, -Math.sin(phi));
    flyer.matrix.makeBasis(R, F, U).scale(new THREE.Vector3(0.01, 0.01, 0.01)).setPosition(x, h, z);
    flyer.matrixWorldNeedsUpdate = true;
  }
  const eye = new THREE.Vector3(-1, 2, 3), look = new THREE.Vector3();
  function aimWorld(ex, ey, ez, lx, ly, lz, dt, rate = 4) {
    const k = 1 - Math.exp(-dt * rate);
    eye.lerp(F.set(ex, ey, ez), k); look.lerp(U.set(lx, ly, lz), k);
    cam.up.set(0, 1, 0); cam.position.copy(eye); cam.lookAt(look);
  }

  /* ---- frame ---- */
  let W = 0, H = 0, sharp = 2, eased = 0;
  /* Called when frames come slowly: first fewer pixels, then simpler shadows. */
  function easeOff() {
    eased++;
    if (eased === 1) { sharp = 1; W = H = 0; }
    if (eased === 2) {
      lamps.forEach((l, i) => { if (i) l.castShadow = false; });
      for (const l of [lamps[0], ...Object.values(cache).map(w => w.sun)]) { l.shadow.mapSize.setScalar(1024); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } }
      moved();
    }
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
  function render(scene) { renderer.render(scene, cam); }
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
    const w = 640, h = 440, c = new THREE.PerspectiveCamera(24, w / h, 4, 300), keep = back.color.clone();
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.setClearColor(0, 0);
    c.up.set(0, 0, 1); bench.background = null; mat.visible = false; floor.visible = true; floor.position.z = -6; shade.opacity = 0.42;
    const out = list.map(({ faces, shape, color }) => {
      const b = Fold.bounds(faces), m = (b.nose + b.tail) / 2, k = 0.62 + 0.38 * (b.nose - b.tail) / 28;
      back.color.set(color);
      paper.set(planePolys(faces, shape, { body: 1, wings: 1, tips: 1 }));
      c.position.set(38 * k, m + 38 * k, 40 * k); c.lookAt(1, m - 1, -1.6);
      renderer.render(bench, c);
      return gl.toDataURL('image/png');
    });
    bench.background = SKY; back.color.copy(keep); W = H = 0; moved();
    return out;
  }

  root.Stage = { gl, pen, paper, flyer, front, back, bench, orbit, want, view, aimBench, world, easeOff, lightAt, setMat, placeFlyer, aimWorld, eye, look, resize, render, project, toSheet, thumbs, flatPolys, foldPolys, planePolys };
})(this);
