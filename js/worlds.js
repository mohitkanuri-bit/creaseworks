/* The places you can fly, generated in code: no image or model files.
 *
 * A landscape is one tile, TILE metres long, whose left edge matches its right
 * edge, so copies of it can be laid end to end for as long as a flight lasts.
 * World units are metres with x forward, y up, z to the right. */
(function (root) {
  const TILE = 240, LANE = 3.4;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const small = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700;

  /* sun: direction towards it. glow: how hazy the air around it is. */
  const LOOKS = {
    earth: { top: '#2f6fb8', low: '#c3d9e8', sun: '#ffdcae', dir: [-0.78, 0.5, 0.3], power: 3.9, sky: 0.7, cloud: 0.5, haze: 0.0029, exp: 0.6,
      a: '#37481f', b: '#566333', rock: '#77726a', dirt: '#6b5a3e', hills: 9, peaks: 92, snow: 62, grass: ['#46591f', '#8a8c4c'], tall: 1, trees: ['oak', 'pine', 'oak', 'birch'], woods: ['pine', 'oak', 'pine', 'pine', 'birch'], wood: 1, lake: '#1d3d44', flowers: 1 },
    canyon: { top: '#2c6cb0', low: '#e2cfb0', sun: '#ffd3a0', dir: [0.62, 0.36, -0.5], power: 3.0, sky: 0.8, cloud: 0.22, haze: 0.0024, exp: 0.6, glow: 1,
      a: '#a8764a', b: '#bd8d5e', rock: '#a4532f', dirt: '#8c5a38', hills: 5, mesa: 64, strata: 1, grass: ['#86703a', '#ad9758'], tall: 0.8, sparse: 0.86, rocks: ['#9a5535', '#b06a44'], trees: ['shrub'], wood: 0.45 },
    snow: { top: '#3f78b8', low: '#d6e2ec', sun: '#ffe6cc', dir: [-0.62, 0.34, -0.3], power: 2.5, sky: 1, cloud: 0.55, haze: 0.0032, exp: 0.62, glow: 0.6,
      a: '#dfe7f0', b: '#eef3f8', rock: '#6d6f76', dirt: '#cfd9e6', hills: 11, peaks: 120, snow: -50, smoothness: 1, trees: ['snowpine'], wood: 1.1, rocks: ['#74767c', '#8a8c92'], lake: '#2a4a5c' },
    mars: { top: '#a7714d', low: '#d9ae86', sun: '#ffe6cf', dir: [-0.55, 0.5, 0.35], power: 2.4, sky: 0.7, cloud: 0, haze: 0.0036, exp: 0.62,
      a: '#8f5438', b: '#a56c4c', rock: '#7c4029', dirt: '#7d4630', hills: 9, mesa: 34, strata: 0.6, rocks: ['#6d3a28', '#8a4d35'], stones: 3 },
    titan: { top: '#a5681f', low: '#d89a45', sun: '#ffcf8a', dir: [0.5, 0.42, -0.5], power: 1.7, sky: 1, cloud: 0.35, cloudy: '#c98a3c', haze: 0.0062, exp: 0.72, glow: 1.4,
      a: '#6b4418', b: '#835725', rock: '#4a2d10', dirt: '#553510', hills: 13, peaks: 46, snow: 999, rocks: ['#6a4a26', '#8a6638'], stones: 1.6, lake: '#1a0f04', wide: 1 },
    moon: { top: '#000000', low: '#000000', sun: '#ffffff', dir: [-0.6, 0.36, 0.4], power: 3.4, sky: 0.05, cloud: 0, haze: 0, exp: 0.5, night: 1,
      a: '#58585a', b: '#6c6c6e', rock: '#6c6c70', dirt: '#6a6a6e', hills: 12, peaks: 40, snow: 999, soft: 1, craters: 1, rocks: ['#58585b', '#707074'], stones: 2 },
    venus: { top: '#c08a35', low: '#d9b05c', sun: '#ffdf9a', dir: [-0.3, 0.8, 0.3], power: 1.3, sky: 1.1, cloud: 0.95, cloudy: '#dcb566', haze: 0.0105, exp: 0.68,
      a: '#6e4522', b: '#825630', rock: '#4c2e17', dirt: '#5c381c', hills: 8, mesa: 18, strata: 0.3, rocks: ['#5a3a20', '#744d2c'], stones: 2.6 },
    custom: { top: '#2b2f73', low: '#d79aa6', sun: '#ffd0b0', dir: [0.55, 0.3, -0.55], power: 2.6, sky: 0.9, cloud: 0.45, haze: 0.003, exp: 0.62, glow: 1.2,
      a: '#33565a', b: '#4b7a72', rock: '#574a63', dirt: '#40405a', hills: 10, peaks: 85, snow: 70, grass: ['#2f6d6a', '#8fc3a4'], tall: 1.15, trees: ['alien', 'pine'], woods: ['pine', 'alien', 'pine'], wood: 0.8, lake: '#1c2348', flowers: 1 },
    studio: { top: '#3f86c9', low: '#a9d0ec', sun: '#fff0d8', dir: [-0.5, 0.62, 0.42], power: 2.5, sky: 1, cloud: 0.62, haze: 0 },
    iss: { room: true, night: 1, exp: 0.4, power: 1.5, sun: '#ffffff', dir: [-0.1, 0.92, 0.35] },
  };

  /* ---- noise that repeats every TILE metres in x ---- */
  const hash = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  function noise(x, z, cell, s) {
    const n = TILE / cell, X = x / cell, Z = z / cell, i = Math.floor(X), j = Math.floor(Z), f = X - i, g = Z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = k => ((k % n) + n) % n;
    return lerp(lerp(hash(w(i), j, s), hash(w(i + 1), j, s), u), lerp(hash(w(i), j + 1, s), hash(w(i + 1), j + 1, s), u), v);
  }
  const fbm = (x, z, cell, oct, s) => { let a = 0.5, t = 0, m = 0; for (let i = 0; i < oct; i++) { t += a * noise(x, z, cell, s + i); m += a; a *= 0.5; cell /= 2; } return t / m; };
  const ridged = (x, z, cell, oct, s) => { let a = 0.5, t = 0, m = 0, p = 1; for (let i = 0; i < oct; i++) { const r = 1 - Math.abs(noise(x, z, cell, s + i) * 2 - 1); const k = r * r * p; t += a * k; m += a; p = clamp(k * 1.6, 0, 1); a *= 0.5; cell /= 2; } return t / m; };

  function heights(look) {
    const r = rnd(91), pits = look.craters ? [...Array(70)].map(() => ({ x: r() * TILE, z: (r() < 0.8 ? -1 : 1) * (7 + r() ** 1.3 * 130), R: 1.3 + r() ** 3 * 17 })) : [];
    const lakes = look.lake ? [[152, look.wide ? -40 : -48, look.wide ? 34 : 30], [40, -70, 22]] : [];
    const wrap = d => d - TILE * Math.round(d / TILE);
    return (x, z) => {
      const back = -z, out = z < 0 ? smooth(6, 46, back) : smooth(9, 46, z);
      if (!out && !pits.length) return 0;
      let h = out * (fbm(x, z, 60, 4, 3) - 0.34) * 2 * look.hills * (0.5 + smooth(20, 120, back) * 0.9);
      if (look.peaks) { const k = smooth(95, 230, back); if (k) h += k * look.peaks * (0.18 + 1.05 * ridged(x, z, 120, 6, 40)); }
      if (look.mesa) { const n = fbm(x, z, 80, 4, 21), k = smooth(48, 120, back); h += k * look.mesa * (smooth(0.47, 0.54, n) * 0.55 + smooth(0.6, 0.65, n) * 0.45 + (fbm(x, z, 15, 3, 9) - 0.5) * 0.1); }
      for (const [lx, lz, R] of lakes) { const d = Math.hypot(wrap(x - lx) * 0.72, z - lz) / R + (noise(x, z, 12, 5) - 0.5) * 0.22; h = lerp(h, -2.4, 1 - smooth(0.62, 1.12, d)); }
      for (const c of pits) { const d = Math.hypot(wrap(x - c.x), z - c.z) / c.R; if (d < 1.9) h += c.R * (d < 1 ? 0.24 * d * d - 0.17 : 0.07 * Math.exp(-(d - 1) * 4.5) * smooth(1.9, 1.5, d)); }
      return h + out * (fbm(x, z, 7.5, 3, 60) - 0.5) * (look.smoothness ? 0.5 : 0.9);
    };
  }

  root.Worlds = function (renderer, S) {
    const { canvasTexture } = S, C = new THREE.Color(), D = new THREE.Object3D(), V = new THREE.Vector3(), view = new THREE.Frustum(), PV = new THREE.Matrix4(), box = new THREE.Box3();
    const time = { value: 0 }, sunAt = { value: new THREE.Vector4(0, 0, 20, 0) }, eyeAt = { value: new THREE.Vector3() };
    const col = c => new THREE.Color(c), white = new THREE.Color(1, 1, 1), warm = new THREE.Color();

    /* Four kinds of noise in one repeating texture. */
    const N = 256, nd = new Uint8Array(N * N * 4);
    { const lat = (x, y, n, s) => { const X = x / N * n, Y = y / N * n, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i % n, j % n, s), hash((i + 1) % n, j % n, s), u), lerp(hash(i % n, (j + 1) % n, s), hash((i + 1) % n, (j + 1) % n, s), u), v); };
      const f = (x, y, n, o, s) => { let a = 0.5, t = 0, m = 0; for (let i = 0; i < o; i++) { t += a * lat(x, y, n << i, s + i); m += a; a *= 0.55; } return t / m; };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4, st = v => clamp((v - 0.5) * 1.7 + 0.5, 0, 1) * 255; nd[k] = st(f(x, y, 4, 6, 1)); nd[k + 1] = st(f(x, y, 8, 5, 20)); nd[k + 2] = st(f(x, y, 32, 3, 40)); nd[k + 3] = hash(x, y, 7) * 255; } }
    const noiseTex = new THREE.DataTexture(nd, N, N); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.anisotropy = 8; noiseTex.needsUpdate = true;

    /* ---- sky: painted once to a wide picture, then just looked up ---- */
    const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad);
    function paint(mat, w, h, type) {
      const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, type: type || THREE.HalfFloatType, wrapS: THREE.RepeatWrapping }), was = renderer.getRenderTarget(), tm = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping; quad.material = mat; renderer.setRenderTarget(rt); renderer.render(quadScene, quadCam); renderer.setRenderTarget(was); renderer.toneMapping = tm; mat.dispose();
      return rt.texture;
    }
    function skyTexture(look) {
      const wide = small ? 2048 : 4096;
      return paint(new THREE.ShaderMaterial({
        uniforms: { top: { value: col(look.top) }, low: { value: col(look.low) }, sunC: { value: col(look.sun) }, sun: { value: V.set(...look.dir).clone().normalize() }, cover: { value: look.cloud }, tint: { value: col(look.cloudy || '#ffffff') }, glow: { value: look.glow || 0.35 }, night: { value: look.night ? 1 : 0 } },
        vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `varying vec2 u; uniform vec3 top, low, sunC, sun, tint; uniform float cover, glow, night;
          float h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
          float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
            return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
          float fb(vec3 p){ float a = 0.5, t = 0.0; for (int i = 0; i < 7; i++) { t += a * n3(p); p = p * 2.03 + 17.1; a *= 0.5; } return t; }
          float cloud(vec2 p){ vec3 q = vec3(p, 4.7); float w = fb(q * 0.55 + 9.0); float d = fb(q + vec3(w * 1.5, w * 0.9, 0.0)); float big = n3(vec3(p * 0.32, 1.3)); return d * 0.82 + big * 0.3; }
          void main(){
            float az = u.x * 6.2831853, el = (u.y * 1.06 - 0.06) * 1.5707963;
            vec3 d = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
            float up = max(d.y, 0.0), s = max(dot(d, sun), 0.0);
            vec3 c = mix(low, top, 1.0 - exp(-up * 4.2)); c = mix(c, top * 0.72, smoothstep(0.35, 1.0, up));
            float near = 1.0 - smoothstep(0.0, 0.45, up);
            c += sunC * glow * (0.30 * pow(s, 6.0) * (0.4 + near) + 0.35 * pow(s, 40.0)) * (1.0 - night);
            c = mix(c, vec3(0.0), night);
            float disk = smoothstep(0.99972, 0.99986, s);
            if (cover > 0.0 && d.y > 0.0) {
              vec2 p = d.xz / (d.y + 0.16) * 1.7; vec2 toSun = normalize(sun.xz) * 0.16;
              float lim = mix(0.74, 0.40, cover), a = cloud(p), k = smoothstep(lim, lim + 0.16, a);
              float thick = smoothstep(lim, lim + 0.42, a), shade = clamp((a - cloud(p + toSun)) * 3.2 + 0.55, 0.0, 1.0);
              vec3 dark = mix(top, vec3(0.46, 0.5, 0.56), 0.62) * tint * 1.15, lit = tint * mix(vec3(1.0), sunC, 0.45) * 1.06;
              vec3 cc = mix(dark, lit, clamp(shade * 0.85 + (1.0 - thick) * 0.42, 0.0, 1.0)) + sunC * pow(s, 14.0) * 0.55 * (1.0 - thick);
              float fade = smoothstep(0.012, 0.16, d.y); cc = mix(low, cc, 0.35 + 0.65 * smoothstep(0.02, 0.4, d.y));
              c = mix(c, cc, k * fade * 0.96); disk *= 1.0 - k;
            }
            c += sunC * disk * 6.0;
            if (night > 0.5) { vec3 q = d * 210.0; vec3 g = floor(q); float r = h3(g); float dd = length(fract(q) - 0.5); c += vec3(smoothstep(0.32, 0.0, dd) * step(0.9945, r) * (0.35 + 1.6 * fract(r * 733.0))); }
            gl_FragColor = vec4(max(c, 0.0), 1.0);
          }` }), wide, wide / 4);
    }
    /* A dome that shows it. Colours here are final, so fog can match them. */
    function dome(tex, r = 700) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: tex }, soft: { value: 0 }, turn: { value: 0 }, lift: { value: 0 } },
        vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 d; uniform sampler2D t; uniform float soft, turn, lift; void main(){ vec3 n = normalize(d); vec2 u = vec2(atan(n.z, n.x) / 6.2831853 + turn, (asin(n.y) / 1.5707963 + 0.06) / 1.06 + lift); u.y = max(u.y, 0.0566);
          vec4 c = texture2D(t, u); if (soft > 0.0) { c = vec4(0.0); for (int i = 0; i < 16; i++) { float a = float(i) * 2.4, r = sqrt(float(i) / 16.0) * soft; c += texture2D(t, u + vec2(cos(a), sin(a) * 4.0) * r) / 16.0; } }
          gl_FragColor = c;\n#include <encodings_fragment>\n}` }));
      m.renderOrder = -10; m.frustumCulled = false; return m;
    }
    const pm = new THREE.PMREMGenerator(renderer);
    /* Light from the whole sky, plus what bounces off the ground. */
    function ambient(look, tex) {
      const s = new THREE.Scene(), d = dome(tex, 60); s.add(d);
      const g = new THREE.Mesh(new THREE.CircleGeometry(58, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col(look.a || '#8a94a0').lerp(col(look.b || '#8a94a0'), 0.5).multiplyScalar(0.75), side: THREE.DoubleSide })); g.position.y = -1.5; s.add(g);
      const tm = renderer.toneMapping, enc = renderer.outputEncoding; renderer.toneMapping = THREE.NoToneMapping;
      const e = pm.fromScene(s, 0, 0.1, 100).texture; renderer.toneMapping = tm; renderer.outputEncoding = enc;
      return e;
    }

    /* ---- ground ---- */
    const GROUND = `uniform sampler2D nz; uniform vec3 gA, gB, gRock, gDirt; uniform float snowAt, strata, lane; uniform sampler2D shadeMap; uniform vec4 sunAt;
      float baked(vec2 p){ float k = texture2D(shadeMap, vec2(p.x / 240.0, (62.0 - p.y) / 302.0)).r; vec2 d = abs(p - sunAt.xy); return mix(1.0, k, smoothstep(sunAt.z * 0.72, sunAt.z * 0.98, max(d.x, d.y))) * mix(1.0, texture2D(shadeMap, vec2(p.x / 240.0, (62.0 - p.y) / 302.0)).g, 1.0); }
      vec3 groundColor(vec3 p, float up, out float rough){
        float n0 = texture2D(nz, p.xz * 0.0061).r, n1 = texture2D(nz, p.xz * 0.043 + 0.3).g, n2 = texture2D(nz, p.xz * 0.31).b, n3 = texture2D(nz, p.xz * 1.9).a;
        vec3 c = mix(gA, gB, smoothstep(0.25, 0.8, n0 * 0.55 + n1 * 0.45));
        c = mix(c, gDirt, smoothstep(0.66, 0.86, n1 * 0.7 + n2 * 0.3) * 0.55);
        c *= 0.62 + 0.42 * n2 + 0.34 * n3 * (0.4 + n2);
        float side = texture2D(nz, vec2(p.x + p.z * 0.7, p.y * 1.3 + p.z * 0.2) * 0.013).r * 0.5 + texture2D(nz, vec2(p.z - p.x * 0.45, p.y + p.x * 0.3) * 0.047).g * 0.32 + texture2D(nz, vec2(p.x - p.y * 0.4, p.y + p.z * 0.6) * 0.21).b * 0.18;
        vec3 rk = gRock * (0.32 + 1.25 * side);
        if (strata > 0.0) { float b = texture2D(nz, vec2(p.x * 0.0011 + n1 * 0.01, p.y * 0.031)).g, b2 = texture2D(nz, vec2(p.z * 0.002, p.y * 0.11)).b; rk = mix(rk, rk * mix(vec3(0.62, 0.55, 0.52), vec3(1.5, 1.42, 1.25), b * 0.65 + b2 * 0.35), strata); }
        float steep = 1.0 - smoothstep(0.66, 0.86, up + (n1 - 0.5) * 0.18);
        c = mix(c, rk, steep); rough = 0.96;
        float sn = smoothstep(snowAt, snowAt + 22.0, p.y + (n0 - 0.5) * 34.0 + (n1 - 0.5) * 16.0) * smoothstep(0.52, 0.76, up + (n1 - 0.5) * 0.2);
        c = mix(c, vec3(0.86, 0.9, 0.95) * (0.9 + 0.12 * n2), sn);
        return c;
      }`;
    function earthy(m, look, stone) {
      const U = { nz: { value: noiseTex }, gA: { value: col(look.a) }, gB: { value: col(look.b) }, gRock: { value: col(look.rock) }, gDirt: { value: col(look.dirt) }, snowAt: { value: look.snow === undefined ? 999 : look.snow }, strata: { value: look.strata || 0 }, lane: { value: look.grass ? 1 : 0 }, shadeMap: look.shade, sunAt };
      m.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vU;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wp0 = vec4(transformed, 1.0); vec3 wn0 = objectNormal;\n#ifdef USE_INSTANCING\nwp0 = instanceMatrix * wp0; wn0 = mat3(instanceMatrix) * wn0;\n#endif\nvP = (modelMatrix * wp0).xyz; vU = normalize(mat3(modelMatrix) * wn0);');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vU; float rgh; vec2 facing(vec3 p, vec3 n){ n = abs(n); return n.y > n.x && n.y > n.z ? p.xz : n.x > n.z ? p.zy : p.xy; }\n' + GROUND)
          .replace('#include <color_fragment>', stone ? `#include <color_fragment>
            { vec2 a = facing(vP, vU); float k = texture2D(nz, a * 0.21).r * 0.5 + texture2D(nz, a * 0.9).b * 0.3 + texture2D(nz, a * 3.1).a * 0.2; diffuseColor.rgb *= 0.5 + k; ${look.snow < 0 ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.95), smoothstep(0.45, 0.75, vU.y + (k - 0.5) * 0.5));' : ''} }` : `
            diffuseColor.rgb = groundColor(vP, normalize(vU).y, rgh);
            if (lane > 0.5) { float w = 1.0 - smoothstep(${LANE.toFixed(1)}, ${(LANE + 0.35).toFixed(2)}, abs(vP.z) + (texture2D(nz, vP.xz * 0.2).b - 0.5) * 0.3); float st = smoothstep(-0.12, 0.12, sin(vP.x * 1.0472)); float bl = texture2D(nz, vP.xz * vec2(3.3, 0.9)).b * texture2D(nz, vP.xz * vec2(7.1, 2.3)).b; diffuseColor.rgb *= mix(1.0, 0.72 + 0.95 * bl, w * (1.0 - smoothstep(6.0, 40.0, length(vViewPosition)))); diffuseColor.rgb *= mix(1.0, mix(0.86, 1.2, st), w); }
            float bk = baked(vP.xz);`)
          .replace('#include <lights_fragment_end>', stone ? '#include <lights_fragment_end>' : '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= bk; reflectedLight.indirectDiffuse *= 0.45 + 0.55 * bk;')
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
            { float far = 1.0 - smoothstep(20.0, 160.0, length(vViewPosition)), e = 0.35; vec2 p = ${stone ? 'facing(vP, vU)' : 'vP.xz'};
              #define HH(q) (texture2D(nz, (q) * 0.31).b * 0.55 + texture2D(nz, (q) * 0.075).g * 1.3 + texture2D(nz, (q) * 1.3).a * 0.22 * far)
              float h0 = HH(p); vec3 g = vec3(HH(p + vec2(e, 0.0)) - h0, 0.0, HH(p + vec2(0.0, e)) - h0) * ${look.smoothness ? '0.3' : stone ? '0.8' : look.grass && !look.mesa ? '(0.28 + 0.9 * (1.0 - smoothstep(0.6, 0.85, vU.y)))' : '0.62'};
              normal = normalize(normal - (viewMatrix * vec4(g, 0.0)).xyz); }`);
      };
      m.customProgramCacheKey = () => `earthy${stone ? 1 : 0}${look.smoothness || 0}${look.snow < 0 ? 1 : 0}${look.grass && !look.mesa ? 1 : 0}`;
      return m;
    }
    function terrain(look, high) {
      const zs = []; for (let z = 110; z > 62; z -= 6) zs.push(z); for (let z = 62; z >= -62; z -= 2) zs.push(z); for (let z = -65, k = 3; z > -350; z -= k, k *= 1.012) zs.push(z);
      const nx = TILE / 2 + 1, p = [], n = [], ix = [];
      for (const z of zs) for (let i = 0; i < nx; i++) {
        const x = i * 2, e = z < -62 ? 1.5 : 0.8, h = high(x, z);
        p.push(x, h, z); V.set(high(x - e, z) - high(x + e, z), 2 * e, high(x, z - e) - high(x, z + e)).normalize(); n.push(V.x, V.y, V.z);
      }
      for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; ix.push(a, b, c, b, d, c); }
      const g = new THREE.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      return g;
    }

    /* ---- plants ---- */
    /* Leaves painted on a card. Colour is spread under the gaps, so edges stay clean when small. */
    function cardTexture(size, fallback, draw) {
      const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true }); draw(g, size, rnd(17));
      const d = g.getImageData(0, 0, size, size).data, out = new Uint8Array(d.length), f = fallback;
      for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a < 24) { out[i] = f[0]; out[i + 1] = f[1]; out[i + 2] = f[2]; out[i + 3] = 0; } else { out[i] = d[i]; out[i + 1] = d[i + 1]; out[i + 2] = d[i + 2]; out[i + 3] = a; } }
      const t = new THREE.DataTexture(out, size, size); t.encoding = THREE.sRGBEncoding; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
      return t;
    }
    const leaves = (hue, sat, lum) => cardTexture(256, hslByte(hue, sat, lum), (g, w, r) => {
      g.lineCap = 'round';
      for (let i = 0; i < 9; i++) { g.strokeStyle = `hsl(28 25% ${18 + r() * 10}%)`; g.lineWidth = 2; const a = i / 9 * 6.28; g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 + Math.cos(a) * w * 0.4, w / 2 + Math.sin(a) * w * 0.4); g.stroke(); }
      for (let i = 0; i < 230; i++) {
        const a = r() * 6.28, d = Math.sqrt(r()) * w * 0.43, x = w / 2 + Math.cos(a) * d, y = w / 2 + Math.sin(a) * d, L = w * (0.035 + r() * 0.03), t = r() * 6.28;
        g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = `hsl(${hue + (r() - 0.5) * 22} ${sat + (r() - 0.5) * 14}% ${lum * (0.55 + r() * 0.85)}%)`;
        g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -L * 0.72, L, 0); g.quadraticCurveTo(0, L * 0.72, -L, 0); g.fill(); g.restore();
      } });
    const needles = (hue, sat, lum, snow) => cardTexture(256, snow ? [120, 135, 130] : hslByte(hue, sat, lum), (g, w, r) => {
      // a branch seen from above: tip at the top of the card
      const twig = (x, y, a, L, k) => { for (let i = 0; i < L; i += 2.2) { const px = x + Math.cos(a) * i, py = y + Math.sin(a) * i, n = (1 - i / L * 0.6) * k; for (const s of [-1, 1]) { const b = a + s * (0.7 + r() * 0.4); g.strokeStyle = snow && r() < 0.34 ? `hsl(212 22% ${72 + r() * 20}%)` : `hsl(${hue + (r() - 0.5) * 20} ${sat}% ${lum * (0.5 + r() * 0.95)}%)`; g.lineWidth = 1.9; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * n, py + Math.sin(b) * n); g.stroke(); } } };
      twig(w / 2, w - 4, -Math.PI / 2, w * 0.94, 15); for (let i = 0; i < 11; i++) { const y = w - 14 - i * w * 0.075, L = w * 0.44 * (1 - i / 13); twig(w / 2, y, -Math.PI / 2 + 0.95, L, 12); twig(w / 2, y, -Math.PI / 2 - 0.95, L, 12); } });
    function hslByte(h, s, l) { C.setHSL(h / 360, s / 100, l / 100); const c = C.clone().convertLinearToSRGB(); return [c.r * 255, c.g * 255, c.b * 255]; }

    /* Geometry with everything baked in: position, uv, normal, colour. */
    class Mix { constructor() { this.p = []; this.u = []; this.n = []; this.c = []; }
      card(o, x, y, n, dark, spin = 0) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const i of [0, 1, 2, 0, 2, 3]) { const [a, b] = q[i]; this.p.push(o[0] + x[0] * a + y[0] * b, o[1] + x[1] * a + y[1] * b, o[2] + x[2] * a + y[2] * b); this.u.push((a + 1) / 2, (b + 1) / 2); this.n.push(...n); this.c.push(dark, dark, dark); } }
      tube(a, b, r0, r1, sides, dark) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), e = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), X = new THREE.Vector3().crossVectors(d, e).normalize(), Y = new THREE.Vector3().crossVectors(d, X);
        const at = (o, r, t) => { const c = Math.cos(t), s = Math.sin(t), n = [X.x * c + Y.x * s, X.y * c + Y.y * s, X.z * c + Y.z * s]; return [[o[0] + n[0] * r, o[1] + n[1] * r, o[2] + n[2] * r], n]; };
        for (let i = 0; i < sides; i++) { const t0 = i / sides * 6.2832, t1 = (i + 1) / sides * 6.2832, L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (const [o, r, t, u, v] of [[a, r0, t0, i, 0], [b, r1, t1, i + 1, L], [b, r1, t0, i, L], [a, r0, t0, i, 0], [a, r0, t1, i + 1, 0], [b, r1, t1, i + 1, L]]) { const [p, n] = at(o, r, t); this.p.push(...p); this.n.push(...n); this.u.push(u / sides, v); this.c.push(dark, dark, dark); } } }
      geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; } }
    const unit = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

    function broadleaf(seed, tall, wide, cards) {
      const r = rnd(seed), wood = new Mix(), leaf = new Mix(), top = tall * 0.6, blobs = [];
      wood.tube([0, -0.3, 0], [0.06 * tall * (r() - 0.5), top * 0.55, 0], tall * 0.034, tall * 0.024, 9, 1);
      const n = 13; for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.7, t = i / (n - 1), k = wide * (0.22 + 0.62 * Math.sin(Math.PI * (0.18 + 0.74 * (1 - t)))) * (0.75 + r() * 0.4) * (i === n - 1 ? 0.1 : 1), y = tall * (0.33 + 0.55 * t + (r() - 0.5) * 0.07); const b = [Math.cos(a) * k, y, Math.sin(a) * k, wide * (0.27 + r() * 0.17)]; blobs.push(b); wood.tube([0, top * (0.38 + r() * 0.2), 0], b.slice(0, 3), tall * 0.015, tall * 0.004, 5, 0.9); }
      const mid = [0, tall * 0.6, 0];
      for (let i = 0; i < cards; i++) {
        const b = blobs[i % n], e = Math.acos(1 - 2 * r()), a = r() * 6.283, d = unit([Math.sin(e) * Math.cos(a), Math.cos(e) * 0.85, Math.sin(e) * Math.sin(a)]), k = b[3] * (0.72 + r() * 0.36), o = [b[0] + d[0] * k, b[1] + d[1] * k * 0.8, b[2] + d[2] * k];
        const face = unit([d[0] + (r() - 0.5) * 1.3, d[1] + (r() - 0.5) * 1.3, d[2] + (r() - 0.5) * 1.3]), x = unit(cross(face, [r() - 0.5, r() - 0.5, r() - 0.5])), y = cross(face, x), s = wide * (0.13 + r() * 0.09);
        const out = unit([o[0] - mid[0], (o[1] - mid[1]) * 1.1 + 0.35 * tall * 0.2, o[2] - mid[2]]), deep = clamp(Math.hypot(o[0], (o[1] - mid[1]) * 0.95, o[2]) / (wide * 1.02), 0, 1);
        leaf.card(o, x.map(v => v * s), y.map(v => v * s), unit([out[0] * 0.8 + d[0] * 0.5 + face[0] * 0.55, out[1] * 0.8 + d[1] * 0.5 + face[1] * 0.55, out[2] * 0.8 + d[2] * 0.5 + face[2] * 0.55]), clamp((0.1 + 0.9 * deep ** 1.6) * (0.62 + 0.38 * d[1]) * (0.62 + 0.38 * (o[1] / tall)) * 1.25, 0.09, 1));
      }
      return { wood: wood.geo(), leaf: leaf.geo(), h: tall * 1.06, w: wide * 2.3 };
    }
    function conifer(seed, tall, wide) {
      const r = rnd(seed), wood = new Mix(), leaf = new Mix(), rows = small ? 17 : 26;
      wood.tube([0, -0.3, 0], [0, tall * 0.96, 0], tall * 0.022, tall * 0.003, 8, 1);
      for (let j = 0; j < rows; j++) { const t = j / (rows - 1), y = tall * lerp(0.1, 0.965, t), L = wide * (1 - t) ** 0.85 * (0.86 + r() * 0.28) + 0.09 * wide, n = Math.max(5, Math.round(10 - t * 4));
        for (let i = 0; i < n; i++) { const a = i / n * 6.283 + j * 0.7 + r() * 0.5, drop = lerp(0.42, -0.35, t) + (r() - 0.5) * 0.2, d = unit([Math.cos(a), -drop, Math.sin(a)]), side = unit([-Math.sin(a), (r() - 0.5) * 0.5, Math.cos(a)]), hl = L / 2;
          leaf.card([d[0] * hl, y + d[1] * hl, d[2] * hl], side.map(v => v * (L * 0.44 + 0.06 * wide)), d.map(v => -v * hl).map(v => -v), unit([Math.cos(a) * 0.8, 0.75, Math.sin(a) * 0.8]), 0.62 + 0.3 * t + 0.1 * r()); if (L > wide * 0.35) leaf.card([d[0] * hl * 0.62, y + d[1] * hl * 0.6 - 0.02 * tall, d[2] * hl * 0.62], side.map(v => v * L * 0.3), d.map(v => v * hl * 0.6), [Math.cos(a) * 0.9, 0.2, Math.sin(a) * 0.9], 0.24); } }
      return { wood: wood.geo(), leaf: leaf.geo(), h: tall * 1.0, w: wide * 2.15 };
    }
    const KINDS = {
      oak: () => ({ v: [broadleaf(11, 8.6, 3.5, small ? 260 : 520), broadleaf(47, 6.8, 3.1, small ? 220 : 440)], map: leaves(92, 34, 23), bark: '#5b4a3a' }),
      birch: () => ({ v: [broadleaf(73, 9, 2.2, small ? 200 : 380)], map: leaves(80, 36, 28), bark: '#b9b4a8' }),
      pine: () => ({ v: [conifer(5, 11.5, 2.3), conifer(29, 8.6, 2.0)], map: needles(112, 24, 19), bark: '#4d3d30' }),
      snowpine: () => ({ v: [conifer(5, 11.5, 2.3), conifer(29, 8.2, 1.9)], map: needles(140, 20, 15, true), bark: '#43372e' }),
      shrub: () => ({ v: [broadleaf(19, 1.35, 0.95, small ? 90 : 170)], map: leaves(72, 18, 27), bark: '#6b5641' }),
      alien: () => ({ v: [broadleaf(11, 8.6, 3.5, small ? 260 : 520)], map: leaves(312, 38, 36), bark: '#3c3548' }),
    };
    const kinds = {};
    const leafy = (map, more) => { const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.8, ...more });
      // leaves glow a little when the sun is behind them, and never shade by which side faces you
      m.onBeforeCompile = sh => { sh.uniforms.uT = time;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n{ float ph = instanceMatrix[3].x + instanceMatrix[3].z; transformed += vec3(sin(uT * 1.3 + ph + position.y), 0.0, cos(uT * 1.1 + ph + position.x)) * 0.012 * max(position.y, 0.0); }\n#endif');
        sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(0.85, 1.0, 0.5) * (0.12 + 0.6 * pow(max(dot(-geometry.viewDir, directionalLights[0].direction), 0.0), 3.0)) * 0.55;
          #endif`); };
      m.customProgramCacheKey = () => 'leafy'; return m; };
    /* A photograph of each tree, used for the ones far away. */
    function portrait(v, map, bark) {
      const s = new THREE.Scene(), hw = v.w / 2, rt = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      s.add(new THREE.Mesh(v.leaf, new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide })), new THREE.Mesh(v.wood, new THREE.MeshBasicMaterial({ color: bark })));
      const cam = new THREE.OrthographicCamera(-hw, hw, v.h, 0, -20, 40), was = renderer.getRenderTarget(), tm = renderer.toneMapping; cam.position.z = 10;
      renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, cam); renderer.setRenderTarget(was); renderer.toneMapping = tm;
      return rt.texture;
    }
    function kind(name) {
      if (kinds[name]) return kinds[name];
      const k = KINDS[name](), leafMat = leafy(k.map), barkMat = new THREE.MeshStandardMaterial({ color: k.bark, roughness: 1 });
      return (kinds[name] = k.v.map(v => {
        const far = leafy(portrait(v, k.map, k.bark), { alphaTest: 0.4 }), was = far.onBeforeCompile;
        far.onBeforeCompile = sh => { was(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vUv); diffuseColor *= vec4(tx.rgb / max(tx.a, 0.05), tx.a);'); };
        far.customProgramCacheKey = () => 'leafyfar';
        const m = new Mix(); for (const a of [0.35, 1.92]) m.card([0, v.h / 2, 0], [Math.cos(a) * v.w / 2, 0, Math.sin(a) * v.w / 2], [0, v.h / 2, 0], unit([0, 0.75, 0.5]), 1);
        for (let i = 0; i < m.c.length; i += 3) m.c[i] = m.c[i + 1] = m.c[i + 2] = m.u[i / 3 * 2 + 1] < 0.5 ? 0.42 : 1.02;
        return { ...v, leafMat, barkMat, far, farGeo: m.geo() };
      }));
    }

    /* Blades of grass that follow the camera. They sample the same colours and
     * heights as the ground, so the patch has no visible edge. */
    function grass(look, high) {
      const n = small ? 9000 : 30000, size = small ? 26 : 38, per = 6, r = rnd(3), pos = [], at = [], sh0 = [];
      for (let b = 0; b < per; b++) { const a = r() * 6.283, d = b ? 0.05 + r() * 0.13 : 0, x = Math.cos(a) * d, z = Math.sin(a) * d, t = r() * 6.283, tall = 0.65 + r() * 0.6, lean = 0.12 + r() * 0.3, w = 0.0075;
        const pt = (u, s) => { pos.push(x + Math.cos(t) * w * s * (1 - u) + Math.cos(t + 1.57) * lean * u * u * tall, u * tall, z + Math.sin(t) * w * s * (1 - u) + Math.sin(t + 1.57) * lean * u * u * tall); sh0.push(u); };
        for (const [u, s] of [[0, -1], [0, 1], [0.55, 1], [0, -1], [0.55, 1], [0.55, -1], [0.55, -1], [0.55, 1], [1, 0]]) pt(u, s); }
      for (let i = 0; i < n; i++) at.push(r() * size, r() * size, r(), r());
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('u0', new THREE.Float32BufferAttribute(sh0, 1)); g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.instanceCount = n;
      const hw = TILE / 2, hh = 64, hd = new Uint16Array(hw * hh); for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) hd[j * hw + i] = THREE.DataUtils.toHalfFloat(high(i * 2, 62 - j * 2));
      const ht = new THREE.DataTexture(hd, hw, hh, THREE.RedFormat, THREE.HalfFloatType); ht.wrapS = THREE.RepeatWrapping; ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true;
      const m = new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide });
      const U = { nz: { value: noiseTex }, gA: { value: col(look.a) }, gB: { value: col(look.b) }, gRock: { value: col(look.rock) }, gDirt: { value: col(look.dirt) }, snowAt: { value: 999 }, strata: { value: 0 }, lane: { value: 1 }, shadeMap: look.shade, sunAt, ht: { value: ht }, uT: time, eye: eyeAt, tipA: { value: col(look.grass[0]) }, tipB: { value: col(look.grass[1]) }, tall: { value: look.tall }, sparse: { value: look.sparse || 0 }, bloom: { value: look.flowers || 0 } };
      m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 at; attribute float u0; varying vec3 gC; varying float gU; uniform sampler2D ht; uniform float uT, tall, sparse, bloom; uniform vec3 eye, tipA, tipB;\n' + GROUND)
          .replace('#include <begin_vertex>', `
            vec2 mid = eye.xz; vec2 o = mod(at.xy - mid + ${(size / 2).toFixed(1)}, ${size.toFixed(1)}) - ${(size / 2).toFixed(1)}; vec2 w = mid + o;
            float hg = texture2D(ht, vec2((w.x / 2.0 + 0.5) / ${hw.toFixed(1)}, ((62.0 - w.y) / 2.0 + 0.5) / ${hh.toFixed(1)})).r;
            float edge = 1.0 - smoothstep(${(size * 0.36).toFixed(1)}, ${(size * 0.5).toFixed(1)}, length(o)), wild = smoothstep(${(LANE - 0.1).toFixed(1)}, ${(LANE + 0.9).toFixed(1)}, abs(w.y) + (at.z - 0.5) * 0.7);
            float patchy = texture2D(nz, w * 0.043 + 0.3).g, clump = texture2D(nz, w * 0.11).r;
            float H = mix(0.06, 0.2 + 0.3 * clump * clump + 0.12 * at.w, wild) * tall * edge * step(hg, 40.0) * step(-0.9, hg);
            if (sparse > 0.0) H *= step(sparse, at.z * 0.55 + clump * 0.75) * wild * 1.4;
            float an = at.w * 40.0, ca = cos(an), sa = sin(an); vec3 v = position; v.xz *= mix(0.7, 1.35, wild); v.xz = vec2(ca * v.x - sa * v.z, sa * v.x + ca * v.z);
            float gust = texture2D(nz, w * 0.012 + uT * vec2(0.035, 0.012)).r; vec2 bend = (vec2(0.9, 0.35) * (gust - 0.35) * 0.9 + 0.06 * vec2(sin(uT * 3.1 + w.x * 3.0), cos(uT * 2.7 + w.y * 3.0))) * u0 * u0;
            vec3 transformed = vec3(w.x + v.x + bend.x * H, hg - 0.02 + v.y * H, w.y + v.z + bend.y * H);
            float rr; vec3 gc = groundColor(vec3(w.x, 0.0, w.y), 1.0, rr); gC = mix(gc * 0.55, mix(tipA, tipB, clamp(patchy * 0.7 + at.w * 0.5 - 0.1, 0.0, 1.0)), u0 * mix(0.45, 0.95, wild));
            float fl = step(0.965, at.z) * wild * bloom * step(0.5, clump); if (fl > 0.0 && u0 > 0.9) gC = at.w < 0.45 ? vec3(0.9, 0.88, 0.82) : at.w < 0.8 ? vec3(0.86, 0.62, 0.08) : vec3(0.62, 0.2, 0.5);
            gC *= 0.35 + 0.65 * baked(w); gU = u0;`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 gC; varying float gU;').replace('#include <color_fragment>', 'diffuseColor.rgb = gC;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;')
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
            #if NUM_DIR_LIGHTS > 0
            reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * gU * (0.12 + 0.75 * pow(max(dot(-geometry.viewDir, directionalLights[0].direction), 0.0), 4.0)) * 0.6;
            #endif
            reflectedLight.indirectDiffuse *= 0.45 + 0.55 * gU;`); };
      m.customProgramCacheKey = () => 'grass' + size;
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.userData.full = n;
      return mesh;
    }

    function boulder(seed) {
      const g = new THREE.IcosahedronGeometry(1, small ? 5 : 9), q = g.attributes.position;
      // a ball with slabs split off it, then worn a little
      const f = rnd(seed * 977 + 5), cuts = [...Array(17)].map(() => { const e = Math.acos(1 - 2 * f()), a = f() * 6.283; return [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a), 0.52 + f() * 0.36]; });
      for (let i = 0; i < q.count; i++) { V.fromBufferAttribute(q, i).normalize(); let k = 1; for (const [x, y, z, d] of cuts) { const t = V.x * x + V.y * y + V.z * z; if (t > 0.05) k = Math.min(k, d / t); } k *= 0.93 + 0.13 * fbm(V.x * 9 + 90, V.y * 9 + V.z * 7 + seed * 17, 7.5, 4, seed); V.multiplyScalar(k); V.y *= 0.8; q.setXYZ(i, V.x, V.y, V.z); }
      g.deleteAttribute('uv'); g.deleteAttribute('normal');
      // weld, so that light rolls smoothly over it
      const key = new Map(), p = [], ix = []; for (let i = 0; i < q.count; i++) { const k = `${q.getX(i).toFixed(3)},${q.getY(i).toFixed(3)},${q.getZ(i).toFixed(3)}`; if (!key.has(k)) { key.set(k, p.length / 3); p.push(q.getX(i), q.getY(i), q.getZ(i)); } ix.push(key.get(k)); }
      const o = new THREE.BufferGeometry(); o.setIndex(ix); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.computeVertexNormals(); return o;
    }

    function planetTexture() {
      const c = [[0.02, 0.09, 0.24], [0.1, 0.17, 0.06], [0.33, 0.25, 0.14]];
      return paint(new THREE.ShaderMaterial({ vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `varying vec2 u; float h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
          float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
          float fb(vec3 p){ float a = 0.5, t = 0.0; for (int i = 0; i < 7; i++) { t += a * n3(p); p = p * 2.02 + 11.0; a *= 0.5; } return t; }
          void main(){ float az = u.x * 6.2831853, el = (u.y - 0.5) * 3.14159; vec3 d = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
            float l = fb(d * 1.7 + 3.0), k = smoothstep(0.5, 0.53, l); vec3 c = mix(vec3(${c[0]}), mix(vec3(${c[1]}), vec3(${c[2]}), smoothstep(0.35, 0.65, fb(d * 4.0 + 8.0))), k);
            c = mix(c, vec3(0.8), smoothstep(0.86, 0.93, abs(d.y) + (l - 0.5) * 0.3)); vec3 q = d * 2.6; q.y *= 2.0; float w = fb(q + 5.0); c = mix(c, vec3(0.92), smoothstep(0.48, 0.72, fb(q * 1.4 + w * 2.2)) * 0.92); gl_FragColor = vec4(c, 1.0); }` }), 1024, 512);
    }

    /* Copies of a mesh share their buffers, so four tiles cost little memory. */
    const again = o => { let c; if (o.isInstancedMesh) { c = new THREE.InstancedMesh(o.geometry, o.material, 0); c.instanceMatrix = o.instanceMatrix; c.instanceColor = o.instanceColor; c.count = o.count; } else c = new THREE.Mesh(o.geometry, o.material); c.castShadow = o.castShadow; c.receiveShadow = o.receiveShadow; c.frustumCulled = o.frustumCulled; c.position.copy(o.position); c.scale.copy(o.scale); return c; };

    /* Tree shadows for the whole tile, painted once. Real ones take over close to the plane. */
    function shadows(look, near, far, sm) {
      const X = 1024, Y = 1288, k = X / TILE, c = document.createElement('canvas'); c.width = X; c.height = Y; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, X, Y); g.globalCompositeOperation = 'multiply';
      const [dx, dy, dz] = look.dir, a = Math.atan2(-dz, -dx), long = Math.hypot(dx, dz) / dy;
      const spot = (x, z, w, l, ang, color) => { for (const o of [-TILE, 0, TILE]) { if (x + o < -30 || x + o > TILE + 30) continue; g.save(); g.translate((x + o) * k, (62 - z) * k); g.rotate(-ang); g.scale(l * k, w * k); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, color); q.addColorStop(0.55, color); q.addColorStop(1, '#fff'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } };
      // red: the sun's shadow. green: the dimness right under each tree
      for (const t of [...near, ...far]) { if (!t.v || (sm && far.includes(t))) continue; const h = t.v.h * t[3], w = t.v.w * t[3] / 2, off = h * 0.55 * long; spot(t[0] + Math.cos(a) * off, t[2] + Math.sin(a) * off, w * 0.86, w * 0.7 + h * 0.34 * long, a, '#30ffff'); spot(t[0], t[2], w * 0.9, w * 0.9, 0, '#ff9cff'); }
      const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = 4; look.shade.value = t;
    }
    const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;

    function landscape(w, look, gap, id) {
      look.shade = { value: blank };
      const s = w.scene, r = rnd(77), high = heights(look), tile = new THREE.Group();
      const ground = new THREE.Mesh(terrain(look, high), earthy(new THREE.MeshStandardMaterial({ roughness: 0.96 }), look)); ground.receiveShadow = true; ground.frustumCulled = false; tile.add(ground);
      const scatter = (geo, m, list, put, tints, cast = true) => { if (!list.length) return; const I = new THREE.InstancedMesh(geo, m, list.length); I.castShadow = cast; I.receiveShadow = true; I.frustumCulled = false;
        list.forEach((t, i) => { put(t); D.updateMatrix(); I.setMatrixAt(i, D.matrix); I.setColorAt(i, tints ? C.set(tints[Math.floor(t[5] * tints.length)]).multiplyScalar(0.8 + t[6] * 0.4) : C.setRGB(1, 1, 1).multiplyScalar(0.74 + t[6] * 0.4).multiply(look.snow < 0 ? white : warm.setRGB(0.92 + t[5] * 0.2, 1, 0.9))); }); tile.add(I); };
      const stand = t => { D.position.set(t[0], t[1], t[2]); D.rotation.set((t[5] - 0.5) * 0.07, t[4], (t[6] - 0.5) * 0.07); D.scale.setScalar(t[3]); };
      const okay = (x, z) => { const h = high(x, z); return h > -0.35 && Math.abs(high(x + 1, z) - h) < 0.9 && Math.abs(high(x, z + 1) - h) < 0.9; };
      const spot = (x, z, k) => [x, high(x, z), z, k, r() * 6.283, r(), r()];
      if (look.trees) {
        const near = [], far = [], sm = look.trees[0] === 'shrub';
        // groves: trees keep company, with clearings between them
        for (let i = 0; i < 9000 && near.length < (small ? 34 : 64) * look.wood; i++) { const x = r() * TILE, z = r() < 0.84 ? -(sm ? 7 : 13) - r() ** 1.3 * 62 : 17 + r() * 34; if (noise(x, z, 24, 88) < 0.5 || !okay(x, z) || near.some(t => Math.hypot(t[0] - x, t[2] - z) < (sm ? 2 : 3.4)) || (z > 0 && (x < 26 || x > 214))) continue; near.push(spot(x, z, 0.75 + r() * 0.55)); }
        for (let i = 0; i < 24000 && far.length < (small ? 700 : 1700) * look.wood; i++) { const x = r() * TILE, z = -72 - r() ** 1.2 * 170, h = high(x, z); if (noise(x, z, 40, 88) * 0.6 + noise(x, z, 15, 90) * 0.4 < 0.47 || h < -0.3 || h > (look.snow > 0 && look.snow < 900 ? look.snow * 0.8 : 52) || Math.abs(high(x + 1.5, z) - h) > 1.5) continue; far.push(spot(x, z, 0.7 + r() * 0.6)); }
        const plant = (names, list, near) => { const vs = names.map(kind); vs.forEach((ks, i) => ks.forEach((v, j) => { const mine = list.filter((t, q) => q % vs.length === i && Math.floor(q / vs.length) % ks.length === j); for (const t of mine) t.v = v;
          if (near || sm) { scatter(v.leaf, v.leafMat, mine, stand, null, near); if (near) scatter(v.wood, v.barkMat, mine, stand); } else scatter(v.farGeo, v.far, mine, stand, null, false); })); };
        plant(look.trees, near, true); plant(look.woods || look.trees, sm ? far.slice(0, 260) : far, false); shadows(look, near, far, sm);
      }
      if (look.rocks) {
        const m = earthy(new THREE.MeshStandardMaterial({ roughness: 0.95 }), look, true), k0 = look.stones || 1, geos = [1, 2, 3].map(boulder), list = [];
        for (let i = 0; i < 130 * k0; i++) { const x = r() * TILE, z = r() < 0.8 ? -4.4 - r() ** 1.6 * 80 : 5 + r() * 34, k = 0.1 + r() ** 5 * (Math.abs(z) > 14 ? 2.6 : 0.7); if (z < -3 && z > -11 && k > 0.5) continue; if (z > 0 && k > 0.4) continue; list.push(spot(x, z, k)); }
        geos.forEach((g, i) => scatter(g, m, list.filter((_, j) => j % 3 === i), t => { D.position.set(t[0], t[1] + t[3] * 0.18, t[2]); D.rotation.set((t[5] - 0.5) * 0.5, t[4], (t[6] - 0.5) * 0.5); D.scale.set(t[3] * 1.2, t[3], t[3]); }, look.rocks));
      }
      if (look.lake) {
        const rip = canvasTexture(256, 256, (g, a, b) => { const im = g.createImageData(a, b), H = (x, y) => nd[(((y + 256) % 256) * 256 + (x + 256) % 256) * 4 + 1] * 0.6 + nd[(((y + 256) % 256) * 256 + (x + 256) % 256) * 4] * 0.5; for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) { const k = (y * a + x) * 4; im.data[k] = 128 + (H(x - 1, y) - H(x + 1, y)) * 2.4; im.data[k + 1] = 128 + (H(x, y - 1) - H(x, y + 1)) * 2.4; im.data[k + 2] = 255; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); });
        rip.repeat.set(26, 13); w.ripple = rip;
        const water = new THREE.Mesh(new THREE.PlaneGeometry(TILE, 120).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: look.lake, roughness: 0.06, metalness: 0.35, normalMap: rip, normalScale: new THREE.Vector2(0.16, 0.16), envMapIntensity: look.wide ? 0.55 : 1.3 })); water.position.set(TILE / 2, -0.95, -66); water.frustumCulled = false; tile.add(water);
      }
      w.tiles = [tile]; for (let i = 1; i < 4; i++) { const g = new THREE.Group(); for (const o of tile.children) g.add(again(o)); w.tiles.push(g); } s.add(...w.tiles);
      if (look.grass) { w.grass = grass(look, high); s.add(w.grass); }

      // chalk marks across the lane
      const chalk = canvasTexture(64, 512, (g, a, b) => { const q = rnd(6); g.clearRect(0, 0, a, b); for (let i = 0; i < 5200; i++) { const x = a / 2 + (q() + q() - 1) * a * 0.42, y = q() * b; g.fillStyle = `rgba(255,255,255,${0.25 + q() * 0.5})`; g.fillRect(x, y, 1 + q() * 4, 1 + q() * 6); } }, true);
      const n = Math.floor(150 / gap) + 1, lines = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, LANE * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: chalk, color: look.night ? '#dfe6f5' : '#ffffff', transparent: true, opacity: 0.85, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), n);
      for (let i = 0; i < n; i++) { D.position.set(i * gap, 0.012, 0); D.rotation.set(0, 0, 0); D.scale.set(i % 2 ? 0.1 : 0.16, 1, 1); D.updateMatrix(); lines.setMatrixAt(i, D.matrix); } lines.frustumCulled = false; lines.receiveShadow = true; w.lines = lines; s.add(lines);
      if (id === 'earth') { const t = canvasTexture(512, 512, (g, a) => { const q = rnd(8); [['#c22b30', 0.5], ['#f4f1ea', 0.36], ['#c22b30', 0.2]].forEach(([c, R]) => { g.fillStyle = c; g.beginPath(); g.arc(a / 2, a / 2, a * R, 0, 7); g.fill(); }); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 9000; i++) { g.fillStyle = q() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.07)'; g.fillRect(q() * a, q() * a, 3, 1); } }, true);
        w.target = new THREE.Mesh(new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); w.target.position.set(12, 0.055, 0); w.target.receiveShadow = true; s.add(w.target); }
      if (look.night) { const e = new THREE.Mesh(new THREE.SphereGeometry(17, 64, 40), new THREE.MeshStandardMaterial({ map: planetTexture(), roughness: 0.75, fog: false, envMapIntensity: 0 })); e.position.set(44, 62, -270); e.rotation.set(0.4, 1.9, 0.3); s.add(e);
        const air = new THREE.Mesh(new THREE.SphereGeometry(17.9, 64, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { l: { value: V.set(...look.dir).clone().normalize() } }, vertexShader: 'varying vec3 n, v, q; void main(){ n = normalize(normalMatrix * normal); q = normalize(mat3(modelMatrix) * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 n, v, q; uniform vec3 l; void main(){ float f = 1.0 - max(dot(n, v), 0.0); float a = smoothstep(0.35, 0.8, f) * smoothstep(1.0, 0.78, f); gl_FragColor = vec4(vec3(0.25, 0.5, 1.0) * a * max(dot(q, l) + 0.25, 0.0) * 1.1, 1.0); }' })); air.position.copy(e.position); s.add(air); }
    }

    function module(w) {
      const s = w.scene, r = rnd(5), solid = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...more });
      const box = (a, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(a, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; s.add(b); return b; };
      s.background = col('#05070d');
      const shell = new THREE.Mesh(new THREE.BoxGeometry(11, 2.2, 2.2), solid('#aab0b8', { side: THREE.BackSide, roughness: 0.8 })); shell.position.set(5, 1.1, 0); shell.receiveShadow = true; s.add(shell);
      const cloth = canvasTexture(256, 256, (g, a) => { const q = rnd(3); g.fillStyle = '#eceae4'; g.fillRect(0, 0, a, a); for (let i = 0; i < 5000; i++) { g.fillStyle = q() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.2)'; g.fillRect(q() * a, q() * a, 1, 6); } g.strokeStyle = 'rgba(80,80,90,.5)'; g.lineWidth = 3; g.strokeRect(5, 5, a - 10, a - 10); }, true);
      const tones = ['#e6e6e2', '#d4d6d6', '#c2c6ca', '#a9afb6'].map(c => solid(c, { map: cloth })), dark = solid('#30363f', { roughness: 0.35, metalness: 0.4 }), steel = solid('#9aa2ab', { metalness: 0.85, roughness: 0.35 }), blue = solid('#1f4f94', { metalness: 0.3, roughness: 0.35 }), red = solid('#b3262b'), glow = new THREE.MeshBasicMaterial({ color: '#ffffff' }), screen = new THREE.MeshStandardMaterial({ color: '#0b1016', emissive: '#2f7fd0', emissiveIntensity: 0.5, roughness: 0.2 });
      const planet = planetTexture(); planet.wrapS = THREE.RepeatWrapping;
      for (let i = 0; i < 9; i++) {
        const x = 0.2 + i * 1.2;
        box(1.12, 0.03, 2.1, x, 0.015, 0, tones[2]); box(1.0, 0.05, 0.26, x, 2.18, 0.35, glow); box(1.0, 0.05, 0.26, x, 2.18, -0.45, glow); box(0.03, 2.2, 0.05, x + 0.6, 1.1, -1.05, steel);
        if (i === 2 || i === 6) { const t = planet.clone(); t.repeat.set(0.22, 0.4); t.offset.set(i * 0.11, 0.3); t.needsUpdate = false;
          const g = new THREE.Mesh(new THREE.CircleGeometry(0.42, 48), new THREE.MeshBasicMaterial({ map: planet })); const uv = g.geometry.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * 0.2 + i * 0.11, uv.getY(j) * 0.36 + 0.32); g.position.set(x, 1.15, -1.07); s.add(g);
          for (const [R, k, m, z] of [[0.45, 0.05, steel, -1.05], [0.56, 0.03, dark, -1.06]]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(R, k, 14, 60), m); ring.position.set(x, 1.15, z); ring.castShadow = true; s.add(ring); } for (let j = 0; j < 12; j++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), steel); b.position.set(x + Math.cos(j / 12 * 6.283) * 0.56, 1.15 + Math.sin(j / 12 * 6.283) * 0.56, -1.02); s.add(b); } continue; }
        for (const y of [0.4, 1.12, 1.84]) {
          box(1.1, 0.64, 0.06, x, y, -1.07, tones[Math.floor(r() * 4)]); for (const a of [-0.5, 0.5]) for (const b of [-0.27, 0.27]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 10), steel); q.rotation.x = Math.PI / 2; q.position.set(x + a, y + b, -1.03); s.add(q); }
          const k = r(); if (k < 0.35) { box(0.46, 0.3, 0.05, x - 0.24, y + 0.06, -1.03, dark); box(0.4, 0.24, 0.02, x - 0.24, y + 0.06, -1.0, screen); for (let j = 0; j < 6; j++) box(0.045, 0.045, 0.03, x + 0.12 + (j % 3) * 0.11, y + 0.14 - Math.floor(j / 3) * 0.12, -1.03, j ? steel : red); }
          else if (k < 0.6) for (let j = 0; j < 7; j++) box(0.8, 0.02, 0.03, x, y - 0.2 + j * 0.065, -1.03, dark);
          else if (k < 0.85) { box(0.62, 0.36, 0.16, x, y, -0.99, tones[0]); box(0.64, 0.03, 0.17, x, y + 0.05, -0.985, blue); }
        }
      }
      const rail = (x, y, z) => { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 1.0, 6, 14), blue); b.rotation.z = Math.PI / 2; b.position.set(x, y, z); b.castShadow = true; s.add(b); };
      for (const y of [0.76, 1.48]) for (let i = 0; i < 4; i++) rail(0.9 + i * 2.75, y, -0.93);
      const curve = new THREE.CatmullRomCurve3([...Array(14)].map((_, i) => new THREE.Vector3(-0.3 + i * 0.85, 2.02 + Math.sin(i * 1.7) * 0.05, -0.92 + Math.cos(i * 2.3) * 0.04))), cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 140, 0.016, 8), dark); cable.castShadow = true; s.add(cable);
      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.06, 56), steel); hatch.rotation.z = Math.PI / 2; hatch.position.set(10.46, 1.1, 0); s.add(hatch);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.09, 56), tones[0]); pad.rotation.z = Math.PI / 2; pad.position.set(10.44, 1.1, 0); s.add(pad);
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 10, 40), dark); wheel.rotation.y = Math.PI / 2; wheel.position.set(10.35, 1.1, 0); s.add(wheel);
      s.add(new THREE.HemisphereLight('#ffffff', '#8b93a0', 0.55));
    }

    /* gap: metres between the lines marked on the ground */
    const cache = {}, order = [];
    function world(id, gap = 5) {
      const key = id + gap; if (cache[key]) return cache[key];
      const look = LOOKS[id], s = new THREE.Scene(), w = { id, scene: s, look, tiles: [] };
      const sun = new THREE.DirectionalLight(look.sun, look.power); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 2048 : 4096); sun.shadow.radius = look.night ? 1.2 : 2.2; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; s.add(sun, sun.target); w.sun = sun;
      if (look.room) { module(w); s.environment = S.env; }
      else { const sky = skyTexture(look), d = dome(sky); w.dome = d; s.add(d); s.environment = ambient(look, sky); landscape(w, look, gap, id);
        s.traverse(o => { if (o.material && o.material.isMeshStandardMaterial) { const m = o.material; if (m.userData.sky === undefined) m.userData.sky = m.envMapIntensity; m.envMapIntensity = m.userData.sky * look.sky; } });
        if (look.haze) { s.fog = new THREE.FogExp2(look.low, look.haze); } }
      cache[key] = w; order.push(key);
      if (order.length > 3) { const old = cache[order[0]]; delete cache[order.shift()]; old.scene.traverse(o => { if (o.isMesh && !Object.values(kinds).flat().some(k => [k.leaf, k.wood, k.farGeo].includes(o.geometry))) o.geometry.dispose(); }); if (old.sun.shadow.map) old.sun.shadow.map.dispose(); }
      return w;
    }
    /* Lay the tiles around x, move the air, and keep the sky centred. */
    function follow(w, cam, ahead, dt) {
      time.value += dt; if (w.ripple) { w.ripple.offset.x = time.value * 0.006; w.ripple.offset.y = time.value * 0.004; }
      // Skip tiles that are out of view and too far off to cast a shadow into it.
      cam.updateMatrixWorld(); view.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const b = Math.floor((ahead + 30) / TILE); w.tiles.forEach((t, i) => { const x = (b - 1 + i) * TILE; t.position.x = x; box.min.set(x - 6, -30, -350); box.max.set(x + TILE + 6, 190, 112); t.visible = view.intersectsBox(box) || (ahead > x - 34 && ahead < x + TILE + 34); });
      if (w.dome) w.dome.position.copy(cam.position);
      if (w.grass) { cam.getWorldDirection(V); const k = (small ? 26 : 38) * 0.33; eyeAt.value.set(cam.position.x + V.x * k, 0, cam.position.z + V.z * k); }
    }
    return { world, follow, sunAt, skyTexture, dome, LOOKS, worlds: () => Object.values(cache), small, tile: TILE };
  };
})(this);
