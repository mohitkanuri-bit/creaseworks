/* Everything drawn in 3D: the folding bench, the finished plane, the worlds.
 * Bench units are cm with x right, y towards the nose, z up.
 * World units are metres with x forward, y up, z to the right. */
(function (root) {
  const RAD = Math.PI / 180, GAP = 0.045;
  const lerp = (a, b, t) => a + (b - a) * t;
  const gl = document.getElementById('gl'), ink = document.getElementById('ink'), pen = ink.getContext('2d');
  THREE.ColorManagement.enabled = true; THREE.ColorManagement.legacyMode = false;
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true });
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  /* ---- paper ---- */
  const front = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const back = new THREE.MeshLambertMaterial({ color: '#d42f35', side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const edge = new THREE.LineBasicMaterial({ color: '#12264d', transparent: true, opacity: 0.55 });

  class Paper extends THREE.Group {
    constructor() {
      super();
      this.a = new THREE.Mesh(new THREE.BufferGeometry(), front);
      this.b = new THREE.Mesh(this.a.geometry, back);
      this.e = new THREE.LineSegments(new THREE.BufferGeometry(), edge);
      this.a.castShadow = this.b.castShadow = true;
      for (const o of [this.a, this.b, this.e]) { o.frustumCulled = false; this.add(o); }
    }
    set(polys) {
      const tri = [], seg = [];
      for (const { p, hide } of polys) {
        for (let i = 1; i < p.length - 1; i++) tri.push(...p[0], ...p[i], ...p[i + 1]);
        for (let i = 0; i < p.length; i++) if (!hide || !hide[i]) seg.push(...p[i], ...p[(i + 1) % p.length]);
      }
      this.a.geometry.dispose(); this.e.geometry.dispose();
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
      g.computeVertexNormals();
      this.a.geometry = this.b.geometry = g;
      this.e.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
    }
  }

  /* ---- shapes ---- */
  function flatPolys(faces) {
    const lv = Fold.levels(faces);
    return faces.map((f, i) => ({ p: Fold.flat(f).map(q => [q[0], q[1], lv[i] * GAP]) }));
  }

  function foldPolys(st, t) {
    if (t >= 1) return flatPolys(st.to);
    if (st.kind === 'flip') {
      const lv = st.lv || (st.lv = Fold.levels(st.from)), top = Math.max(...lv) * GAP, a = Math.PI * t, c = Math.cos(a), s = Math.sin(a);
      return st.from.map((f, i) => ({ p: Fold.flat(f).map(q => [q[0] * c - lv[i] * GAP * s, q[1], q[0] * s + lv[i] * GAP * c + top * t]) }));
    }
    const n = st.moving.length;
    const l0 = st.l0 || (st.l0 = Fold.levels(st.still.concat(st.moving))), l1 = st.l1 || (st.l1 = Fold.levels(st.to));
    const S = st.still.length, a = Math.PI * t, c = Math.cos(a), s = Math.sin(a), L = st.line;
    const out = st.still.map((f, i) => ({ p: Fold.flat(f).map(q => [q[0], q[1], l0[i] * GAP]) }));
    st.moving.forEach((f, i) => {
      const z = lerp(l0[S + i], l1[S + n - 1 - i], t) * GAP;
      out.push({ p: Fold.flat(f).map(q => { const d = Fold.dist(L, q), k = d * (c - 1); return [q[0] + L.n[0] * k, q[1] + L.n[1] * k, d * s + z]; }) });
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
      out.push({ hide, p: F.map(q => {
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
  const bench = new THREE.Scene();
  bench.background = new THREE.Color('#8fcbef');
  bench.add(new THREE.HemisphereLight('#ffffff', '#a8c8e6', 0.72));
  const lamp = new THREE.DirectionalLight('#ffffff', 0.62);
  lamp.position.set(-22, 26, 50); lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.radius = 6; lamp.shadow.bias = -0.002;
  Object.assign(lamp.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 140 });
  bench.add(lamp, lamp.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ color: '#12264d', opacity: 0.2 }));
  floor.receiveShadow = true; bench.add(floor);
  const paper = new Paper(); bench.add(paper);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 900);

  const VIEWS = {
    flat: { az: -90, el: 89.9, d: 62, z: 0, floor: -0.05, fit: 1 },
    tilt: { az: -90, el: 66, d: 62, z: 0, floor: -0.05, fit: 1 },
    pose: { az: -52, el: 34, d: 58, z: 1, floor: -3, fit: 0 },
    show: { az: 28, el: 26, d: 56, z: 0, floor: -9, fit: 0 },
  };
  const orbit = { az: 28, el: 26, d: 56, x: 0, y: 14, z: 0, floor: -9, fit: 0 }, want = { ...orbit };
  function view(name, midY) { Object.assign(want, VIEWS[name], { y: midY }); }
  function aimBench(dt, w, h) {
    const k = 1 - Math.exp(-dt * 5);
    for (const i in orbit) orbit[i] += (want[i] - orbit[i]) * k;
    // Step back on a narrow stage. A flat sheet also has to clear the caption
    // above it and the buttons below.
    const flat = Math.max(30.5 / (0.5735 * (h - 150) / h), 25 / (0.5735 * w / h));
    const d = lerp(orbit.d * Math.max(1, 1.02 / (w / h)), flat, orbit.fit), e = orbit.el * RAD, a = orbit.az * RAD;
    cam.near = 4; cam.updateProjectionMatrix();
    cam.up.set(0, 0, 1);
    cam.position.set(orbit.x + d * Math.cos(e) * Math.cos(a), orbit.y + d * Math.cos(e) * Math.sin(a), orbit.z + d * Math.sin(e));
    cam.lookAt(orbit.x, orbit.y, orbit.z);
    floor.position.z = orbit.floor; lamp.target.position.set(0, 14, 0);
  }

  /* ---- worlds ---- */
  const LOOKS = {
    earth: { sky: '#8fcbef', ground: '#5fa463', line: '#ffffff', prop: 'tree', a: '#2f7a4d', b: '#3f9159' },
    mars: { sky: '#e2ac84', ground: '#b9593a', line: '#ffe3cf', prop: 'rock', a: '#8f3f29', b: '#a24c31' },
    titan: { sky: '#dc9a3c', ground: '#8a5a24', line: '#ffe6b8', prop: 'rock', a: '#6b4419', b: '#7a4f1e' },
    moon: { sky: '#0c1226', ground: '#9a9da6', line: '#ffffff', prop: 'rock', a: '#7e818b', b: '#8b8e98', night: true },
    venus: { sky: '#e9c46a', ground: '#9c5b25', line: '#fff0c4', prop: 'rock', a: '#74401a', b: '#844a1e' },
    iss: { sky: '#0c1226', night: true, room: true },
    custom: { sky: '#b9a5e8', ground: '#5b4a9c', line: '#f0eaff', prop: 'rock', a: '#46397d', b: '#51438f' },
  };
  const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cache = {};
  /* gap: meters between the lines painted on the ground */
  function world(id, gap = 5) {
    if (cache[id + gap]) return cache[id + gap];
    const look = LOOKS[id], s = new THREE.Scene(), r = rnd(77);
    s.background = new THREE.Color(look.sky);
    s.add(new THREE.HemisphereLight('#ffffff', look.ground || '#bcc8dc', 0.75));
    const sun = new THREE.DirectionalLight('#ffffff', 0.65); sun.position.set(-3, 8, 4); s.add(sun);
    if (look.night) {
      const p = []; for (let i = 0; i < 900; i++) { const a = r() * 6.283, e = r() * 1.5, d = 300; p.push(d * Math.cos(e) * Math.cos(a), d * Math.sin(e), d * Math.cos(e) * Math.sin(a)); }
      s.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.PointsMaterial({ color: '#fff', size: 1.6, sizeAttenuation: false, fog: false })));
    }
    if (look.room) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(11, 2.2, 2.2), new THREE.MeshLambertMaterial({ color: '#dfe6f0', side: THREE.BackSide }));
      box.position.set(5, 1.1, 0); s.add(box);
      const m = new THREE.MeshLambertMaterial({ color: '#b7c4d8' }), win = new THREE.MeshBasicMaterial({ color: '#1d4e9e' });
      for (let i = 0; i < 9; i++) for (const y of [0.42, 1.78]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.66, 0.03), m); p.position.set(0.2 + i * 1.2, y, -1.085); s.add(p);
      }
      for (const x of [2.6, 7.4]) { const c = new THREE.Mesh(new THREE.CircleGeometry(0.26, 32), win); c.position.set(x, 1.1, -1.06); s.add(c); }
      for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.03, 0.5), m); p.position.set(0.2 + i * 1.2, 0.015, 0); s.add(p); }
    } else {
      s.fog = new THREE.Fog(look.sky, 45, 190);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshLambertMaterial({ color: look.ground }));
      ground.rotation.x = -Math.PI / 2; s.add(ground);
      const lineMat = new THREE.MeshBasicMaterial({ color: look.line, transparent: true, opacity: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      for (let i = 0; i * gap <= 150; i++) {
        const l = new THREE.Mesh(new THREE.PlaneGeometry(i % 2 ? 0.05 : 0.1, 7), lineMat);
        l.rotation.x = -Math.PI / 2; l.position.set(i * gap, 0.012, 0); s.add(l);
      }
      const mats = [look.a, look.b].map(color => new THREE.MeshLambertMaterial({ color, flatShading: true }));
      for (let i = 0; i < 170; i++) {
        const x = -25 + r() * 190, side = r() < 0.72 ? -1 : 1, z = side * (side < 0 ? 7 + r() * 50 : 26 + r() * 40), k = 0.6 + r() * 1.3, mt = mats[i % 2];
        const g = new THREE.Group();
        if (look.prop === 'tree') {
          for (let j = 0; j < 3; j++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.15 - j * 0.28, 1.5, 4), mt); c.position.y = 1 + j * 0.85; c.rotation.y = j * 0.5; g.add(c); }
        } else { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), mt); c.scale.set(1.3, 0.7, 1); c.rotation.set(r() * 3, r() * 3, 0); g.add(c); }
        g.position.set(x, 0, z); g.scale.setScalar(k); g.rotation.y = r() * 6; s.add(g);
      }
      if (id === 'earth') [['#d42f35', 1], ['#ffffff', 0.68], ['#d42f35', 0.34]].forEach(([color, R], i) => {
        const c = new THREE.Mesh(new THREE.CircleGeometry(R, 40), new THREE.MeshBasicMaterial({ color, polygonOffset: true, polygonOffsetFactor: -4 - i * 2, polygonOffsetUnits: -4 - i * 2 }));
        c.rotation.x = -Math.PI / 2; c.position.set(12, 0.02 + i * 0.004, 0); s.add(c);
      });
    }
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.3, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; s.add(blob);
    return (cache[id + gap] = { scene: s, look, blob });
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
  let W = 0, H = 0;
  function resize() {
    const r = gl.parentElement.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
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

  /* Small pictures for the hangar list. */
  function thumbs(list) {
    const w = 230, h = 155, c = new THREE.PerspectiveCamera(26, w / h, 1, 300);
    renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    c.up.set(0, 0, 1); floor.visible = false;
    const out = list.map(({ faces, shape }) => {
      const b = Fold.bounds(faces), m = (b.nose + b.tail) / 2;
      paper.set(planePolys(faces, shape, { body: 1, wings: 1, tips: 1 }));
      c.position.set(27, m + 32, 34); c.lookAt(0, m, 0.5);
      renderer.render(bench, c);
      return gl.toDataURL('image/jpeg', 0.85);
    });
    floor.visible = true; W = H = 0;
    return out;
  }

  root.Stage = { gl, pen, paper, flyer, front, back, bench, orbit, want, view, aimBench, world, placeFlyer, aimWorld, eye, look, resize, render, project, toSheet, thumbs, flatPolys, foldPolys, planePolys };
})(this);
