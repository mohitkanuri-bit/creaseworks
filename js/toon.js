/* The game's world: a real-looking land with a cartoon edge. It has no end.
 * The ground is drawn from the formulas in game.js, and scenery is planted
 * around the plane as it goes. */
(function (root) {
  const { PLACES, LAND, height, floorAt, hash, clamp, mix, smoothstep } = Game;
  const hex = c => { const n = parseInt(c.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };

  /* Each kind of sky. sun is a direction, light and shade tint what they fall on. */
  const SKIES = {
    day: { name: 'Day', top: '#3a86cf', low: '#cfe3ec', sun: [0.55, 0.62, -0.5], light: '#fff3da', shade: '#7f93b8', cloud: ['#ffffff', '#b9c9de'], glow: 0.35, fog: 0.0030 },
    sunset: { name: 'Sunset', top: '#4a62a8', low: '#f6c391', sun: [0.86, 0.2, -0.42], light: '#ffc98c', shade: '#77719c', cloud: ['#ffd9b0', '#a88bab'], glow: 1, fog: 0.0034 },
    night: { name: 'Night', top: '#0f1a3e', low: '#3d527f', sun: [-0.4, 0.62, 0.55], light: '#a6bdec', shade: '#404f80', cloud: ['#7d90ba', '#43547f'], glow: 0.25, fog: 0.0036, night: 1 },
    dawn: { name: 'Morning', top: '#6d96d6', low: '#f9cfc4', sun: [0.62, 0.2, 0.7], light: '#ffd2b4', shade: '#7f7fa8', cloud: ['#ffe3da', '#b39cc0'], glow: 0.9, fog: 0.0034 },
  };
  const HOURS = ['day', 'sunset', 'night', 'dawn']; // the order a long flight goes through them
  const SPACE = { top: '#04060f', low: '#10162c', sun: [0.5, 0.62, -0.55], light: '#fffaf0', shade: '#6d7494', cloud: ['#ffffff', '#ffffff'], glow: 0.15, fog: 0.0024, night: 0.75, stars: 1 };

  /* What grows where: [model, share, smallest, largest, needs]. Shares are per cell. */
  const low = h => h > 0.5, dry = h => h > 1.1, beach = h => h > 0.35 && h < 2.4;
  const PLANTS = {
    farm: { cell: 13, clouds: 0.5, big: [['tree', 0.17, 0.75, 1.35], ['tree2', 0.09, 0.7, 1.2], ['pine', 0.06, 0.8, 1.3], ['bush', 0.1, 0.8, 1.5], ['hay', 0.045, 1, 1.15], ['sheep', 0.05, 1, 1.25], ['house', 0.012, 1, 1.1], ['house2', 0.01, 1, 1.1], ['house3', 0.01, 1, 1.1]], small: [['tuft', 0.5], ['wheat', 0.14], ['poppy', 0.13], ['daisy', 0.13]], ok: low },
    isles: { cell: 12, clouds: 0.42, big: [['palm', 0.3, 0.8, 1.3], ['fern', 0.16, 0.9, 1.8], ['bush', 0.1, 0.8, 1.4], ['rock', 0.05, 0.7, 1.8], ['umbrella', 0.035, 1.2, 1.3, beach]], small: [['tuft', 0.4], ['shell', 0.24], ['daisy', 0.1], ['pebble', 0.1]], ok: dry, thin: beach },
    canyon: { cell: 14, clouds: 0.22, big: [['joshua', 0.2, 0.85, 1.5], ['cactus', 0.13, 0.8, 1.4], ['juniper', 0.14, 0.8, 1.5], ['redrock', 0.13, 0.6, 1.9]], small: [['sage', 0.42], ['pebble', 0.22]], ok: low },
    safari: { cell: 13, clouds: 0.3, big: [['flamingo', 0.12, 0.95, 1.2, h => h > 0.25 && h < 1.7], ['acacia', 0.17, 1.05, 1.75], ['baobab', 0.03, 1, 1.45], ['bush', 0.09, 0.7, 1.4], ['termite', 0.05, 0.7, 1.4], ['zebra', 0.075, 0.95, 1.15], ['redrock', 0.02, 0.6, 1.5]], small: [['straw', 0.52], ['sage', 0.1], ['pebble', 0.07]], ok: dry },
    snow: { cell: 12, clouds: 0.36, big: [['snowpine', 0.34, 0.75, 1.5], ['snowrock', 0.06, 0.8, 2], ['drift', 0.08, 0.9, 2], ['house2', 0.008, 1, 1.1]], small: [['twig', 0.16], ['drift', 0.08]], ok: low },
    blossom: { cell: 12, clouds: 0.4, big: [['blossom', 0.22, 0.8, 1.4], ['blossom2', 0.08, 0.75, 1.25], ['bamboo', 0.13, 0.8, 1.35], ['azalea', 0.11, 0.8, 1.5], ['rock', 0.014, 0.6, 1.5], ['lamp', 0.02, 1.1, 1.3], ['house4', 0.012, 1, 1.1]], small: [['tuft', 0.42], ['petals', 0.24], ['daisy', 0.08], ['pebble', 0.05]], ok: h => h > 0.7 },
    moon: { cell: 15, clouds: 0, big: [['gemtree', 0.25, 0.9, 1.7], ['moonrock', 0.16, 0.5, 2.1], ['crystal', 0.05, 0.9, 1.7]], small: [['dust', 0.5]], ok: () => true },
  };

  /* The skin of each place. p is where, h how high, up how level, n1 and n2 are noise. */
  const SKIN = {
    farm: `vec2 q = p / 62.0; q += 0.10 * vec2(sin(q.y * 2.3 + 1.0), sin(q.x * 1.9)); q.x += 0.5 * mod(floor(q.y), 2.0) + 0.3 * sin(floor(q.y) * 2.1);
      vec2 id = floor(q), f = fract(q); float r = hash21(id), r2 = hash21(id + 7.3), e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * 62.0;
      vec3 grass = mix(vec3(0.38, 0.52, 0.23), vec3(0.52, 0.64, 0.30), n1);
      vec3 crop = r < 0.34 ? grass * 1.04 : r < 0.5 ? vec3(0.82, 0.69, 0.36) : r < 0.62 ? vec3(0.60, 0.68, 0.32) : r < 0.74 ? vec3(0.55, 0.42, 0.30) : r < 0.84 ? vec3(0.86, 0.77, 0.45) : r < 0.9 ? vec3(0.58, 0.49, 0.68) : vec3(0.36, 0.50, 0.25);
      float across = dot(p, r2 < 0.5 ? vec2(0.96, 0.28) : vec2(-0.28, 0.96)) * 2.2, rows = sin(across) * (1.0 - smoothstep(0.5, 1.6, fwidth(across)));
      c = crop * (0.93 + 0.14 * n1 + 0.07 * n2); if (r > 0.34) c *= 1.0 + 0.09 * rows;
      c = mix(vec3(0.27, 0.38, 0.18) * (0.8 + 0.4 * n2), c, smoothstep(0.7, 1.7, e + n2)); c = mix(grass * (0.9 + 0.2 * n2), c, smoothstep(1.6, 3.4, e + n2 * 1.6));
      float road = abs(p.y - 26.0 * sin(p.x * 0.011) - 9.0 * sin(p.x * 0.027) - 44.0); c = mix(vec3(0.72, 0.63, 0.48) * (0.92 + 0.12 * n2), c, smoothstep(1.7, 2.5, road + n2 * 0.5)); c = mix(c * 0.93, c, smoothstep(2.4, 4.0, road));
      c = mix(vec3(0.74, 0.66, 0.47), c, smoothstep(0.1, 0.8, h + n2 * 0.4));`,
    isles: `vec3 sand = mix(vec3(0.90, 0.81, 0.60), vec3(0.95, 0.88, 0.70), n1) * (0.96 + 0.06 * n2); vec3 green = mix(vec3(0.33, 0.52, 0.25), vec3(0.50, 0.66, 0.31), n1) * (0.92 + 0.14 * n2);
      c = mix(sand * mix(0.8, 1.0, smoothstep(0.0, 0.5, h)), green, smoothstep(1.7, 3.0, h + n2 * 1.5 - 0.6)); c = mix(vec3(0.55, 0.50, 0.42) * (0.85 + 0.3 * n2), c, smoothstep(0.72, 0.84, up));`,
    canyon: `float s = h * 1.1 + n1 * 1.6; float band = fract(s * 0.42); vec3 rock = mix(vec3(0.66, 0.35, 0.23), vec3(0.83, 0.56, 0.37), smoothstep(0.2, 0.8, abs(band - 0.5) * 2.0)); rock = mix(rock, vec3(0.90, 0.74, 0.55), smoothstep(0.86, 1.0, sin(s * 1.9)));
      vec3 sand = mix(vec3(0.80, 0.55, 0.36), vec3(0.89, 0.68, 0.47), n1) * (0.93 + 0.12 * n2); c = mix(rock * (0.88 + 0.24 * n2), sand, smoothstep(0.85, 0.955, up)); c = mix(c, vec3(0.60, 0.59, 0.36), 0.55 * smoothstep(0.52, 0.8, n1) * smoothstep(0.88, 0.96, up)); c = mix(vec3(0.50, 0.56, 0.32), c, smoothstep(0.2, 1.4, h + n2 * 0.6));`,
    safari: `vec3 gold = mix(vec3(0.70, 0.58, 0.38), vec3(0.83, 0.73, 0.52), n1) * (0.93 + 0.13 * n2), green = mix(vec3(0.47, 0.57, 0.26), vec3(0.62, 0.67, 0.34), n1) * (0.92 + 0.14 * n2), red = mix(vec3(0.70, 0.42, 0.28), vec3(0.80, 0.53, 0.36), n1) * (0.92 + 0.14 * n2);
      c = mix(green, gold, smoothstep(2.4, 6.4, h + n1 * 2.6 + n2)); float bare = sin(p.x * 0.021 + 1.6 * sin(p.y * 0.015)) * sin(p.y * 0.026 + 1.2 * sin(p.x * 0.013 + 2.0)); c = mix(c, red, 0.8 * smoothstep(0.52, 0.72, bare + 0.35 * (n1 - 0.5) + 0.2 * (n2 - 0.5)));
      float road = abs(abs(p.y - 30.0 * sin(p.x * 0.009) - 8.0 * sin(p.x * 0.031) - 34.0) - 1.25); c = mix(red * 1.04, c, smoothstep(0.35, 0.95, road + n2 * 0.4)); c = mix(mix(vec3(0.58, 0.49, 0.41), vec3(0.74, 0.63, 0.52), n1) * (0.85 + 0.3 * n2), c, smoothstep(0.80, 0.92, up)); c = mix(vec3(0.62, 0.50, 0.35) * (0.9 + 0.15 * n2), c, smoothstep(0.2, 1.0, h + n2 * 0.5));`,
    snow: `c = mix(vec3(0.84, 0.89, 0.95), vec3(0.96, 0.97, 0.98), n1) * (0.97 + 0.04 * n2); c = mix(vec3(0.44, 0.46, 0.52) * (0.8 + 0.4 * n2), c, smoothstep(0.70, 0.86, up + (n2 - 0.5) * 0.16)); c = mix(c, vec3(0.62, 0.66, 0.58), 0.35 * smoothstep(0.62, 0.9, n1 * n2 * 1.5));`,
    blossom: `vec3 grass = mix(vec3(0.40, 0.56, 0.27), vec3(0.57, 0.69, 0.35), n1) * (0.92 + 0.14 * n2); vec2 q = p / 74.0; q += 0.12 * vec2(sin(q.y * 2.1 + 0.4), sin(q.x * 2.6)); vec2 id = floor(q), f = fract(q); float r = hash21(id), e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * 74.0;
      float across = dot(p, r < 0.2 ? vec2(0.90, 0.43) : vec2(-0.34, 0.94)) * 1.7, rows = sin(across) * (1.0 - smoothstep(0.5, 1.6, fwidth(across))); vec3 tea = vec3(0.35, 0.53, 0.25) * (0.92 + 0.14 * n2) * (1.0 + 0.2 * rows); c = mix(grass, tea, step(r, 0.42) * smoothstep(3.0, 5.0, e + n2 * 2.0) * smoothstep(1.4, 2.2, h));
      c = mix(c, vec3(0.94, 0.72, 0.79) * (0.95 + 0.1 * n2), 0.62 * smoothstep(0.62, 0.9, n1) * smoothstep(0.42, 0.60, n2)); c = mix(mix(vec3(0.33, 0.45, 0.22), vec3(0.46, 0.50, 0.29), n1) * (0.85 + 0.3 * n2), c, smoothstep(0.86, 0.94, up)); c = mix(vec3(0.82, 0.76, 0.62) * (0.92 + 0.12 * n2), c, smoothstep(0.25, 0.95, h + n2 * 0.4));`,
    moon: `c = mix(vec3(0.60, 0.61, 0.66), vec3(0.78, 0.79, 0.83), n1) * (0.9 + 0.2 * n2); c = mix(c * 0.82, c, smoothstep(2.0, 6.5, h)); c = mix(c, vec3(0.80, 0.80, 0.83), 0.6 * smoothstep(8.5, 10.5, h + n2));`,
  };
  const WATER = { farm: ['#5f9fb0', '#2f6d8c'], isles: ['#62c4bf', '#17689a'], canyon: ['#69a89a', '#2f7476'], safari: ['#86b5a6', '#3f7a80'], snow: ['#cfe3ee', '#8fb6d0'], blossom: ['#7dbcb2', '#2f788a'], moon: ['#000000', '#000000'] };

  root.Toon = function (renderer, env) {
    const scene = new THREE.Scene(), rays = new THREE.DirectionalLight('#fff', 1.5), fill = new THREE.HemisphereLight('#fff', '#8fa6c4', 0.75), D = new THREE.Object3D(), C = new THREE.Color(), V = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M4 = new THREE.Matrix4();
    scene.environment = env; rays.castShadow = true; rays.shadow.mapSize.setScalar(2048); rays.shadow.bias = -0.0006; rays.shadow.normalBias = 0.12; scene.add(rays, rays.target, fill);
    Object.assign(rays.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 260 });

    /* Soft tileable noise for the ground and water. */
    const N = 128, noise = (() => {
      const d = new Uint8Array(N * N * 4), at = (x, y, n, s) => { const X = x / N * n, Y = y / N * n, i = Math.floor(X), j = Math.floor(Y), u = smoothstep(0, 1, X - i), v = smoothstep(0, 1, Y - j), g = (a, b) => hash((a % n) + s, b % n, s); return mix(mix(g(i, j), g(i + 1, j), u), mix(g(i, j + 1), g(i + 1, j + 1), u), v); };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, a = at(x, y, 4, 1) * 0.5 + at(x, y, 9, 2) * 0.3 + at(x, y, 21, 3) * 0.2, b = at(x, y, 13, 4) * 0.45 + at(x, y, 32, 5) * 0.55; d[o] = a * 255; d[o + 1] = b * 255; d[o + 2] = at(x, y, 64, 6) * 255; d[o + 3] = 255; }
      const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
    })();

    const U = { time: { value: 0 }, eye: { value: new THREE.Vector3() }, sunAt: { value: new THREE.Vector3(0, 1, 0) }, light: { value: new THREE.Vector3() }, shade: { value: new THREE.Vector3() }, skyTop: { value: new THREE.Vector3() }, skyLow: { value: new THREE.Vector3() }, bounce: { value: new THREE.Vector3() }, glow: { value: 0 }, fog: { value: 0.003 }, night: { value: 0 }, reach: { value: 260 }, nz: { value: noise }, soft: { value: 1 }, self: { value: new THREE.Vector3(0, -999, 0) } };
    const SKY = `uniform vec3 eye, sunAt, light, shade, skyTop, skyLow, bounce; uniform float time, glow, fog, night, soft;
      vec3 skyAt(vec3 d) { float s = max(dot(d, sunAt), 0.0), y = max(d.y, 0.0); vec3 c = mix(skyLow, skyTop, 1.0 - exp(-y * 3.4)); return c + light * (pow(s, 5.0) * 0.16 + pow(s, 28.0) * 0.22) * glow * (1.0 - 0.5 * y); }
      vec3 far(vec3 c, vec3 at) { vec3 d = at - eye; float L = length(d); d /= L; d.y = max(d.y * 0.35, 0.015); return mix(c, skyAt(normalize(d)), 1.0 - exp(-pow(L * fog, 1.7))); }`;
    /* Light the way animated films do it: worked out in real light, with soft warm
     * edges to the shade, sky and ground light in the shadows, shine, a bright rim,
     * and sun glowing through leaves. skin is contact shadow, gloss, fuzz, metal. */
    const LIT = `vec3 lin(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
      vec3 film(vec3 x) { x = mix(x, 0.66 + 0.34 * (1.0 - exp(-(x - 0.66) / 0.34)), step(0.66, x)); return pow(x, vec3(0.4545)); }
      float steps(float d) { return smoothstep(-0.30, 0.80, d); }
      vec3 paint(vec3 c, vec3 n, vec3 v, float sun, vec4 skin) {
        vec3 a = lin(c), L = lin(light), S = lin(shade), top = lin(skyTop), low = lin(skyLow); float ao = skin.x, gloss = skin.y, fuzz = skin.z, metal = skin.w, d = dot(n, sunAt), nv = clamp(dot(n, v), 0.0, 1.0);
        vec3 w = vec3(0.20, 0.09, 0.05) + 0.40 * fuzz, k = clamp((d + w) / (1.0 + w), 0.0, 1.0); k *= mix(sun, 1.0, 0.0);
        vec3 around = mix(mix(S, bounce, 0.55) * 0.62, mix(low, top, 0.45) * 0.60 + S * 0.42, n.y * 0.5 + 0.5) * mix(vec3(ao), pow(vec3(ao), vec3(0.75, 0.9, 1.0)), 0.6);
        vec3 o = a * (1.0 - 0.8 * metal) * (L * k * 1.62 * mix(1.0, ao, 0.45) + around);
        o += a * L * pow(max(dot(-v, sunAt), 0.0), 2.5) * fuzz * 0.75 * ao * (0.35 + 0.65 * sun);
        vec3 f0 = mix(vec3(0.045), a * 1.15, metal), fr = f0 + (1.0 - f0) * pow(1.0 - nv, 5.0), h = normalize(sunAt + v), r = reflect(-v, n); float q = mix(0.62, 0.20, gloss); q *= q; float nh = max(dot(n, h), 0.0), D = q * q / pow(nh * nh * (q * q - 1.0) + 1.0, 2.0);
        o += L * f0 * min(D * 0.55, 26.0) * smoothstep(-0.02, 0.25, d) * sun;
        o += (lin(skyAt(normalize(vec3(r.x, max(r.y, 0.03), r.z)))) * smoothstep(-0.30, 0.25, r.y) + bounce * S * 0.5 * smoothstep(0.1, -0.4, r.y)) * fr * mix(0.22, 1.0, gloss) * ao;
        o += (a * 0.7 + 0.12) * mix(low, L, 0.55) * pow(1.0 - nv, 3.2) * 0.42 * ao * (0.45 + 0.55 * sun) * (1.0 - metal);
        return film(o);
      }`;
    const SHADOW_V = '#include <common>\n#include <shadowmap_pars_vertex>\n', SHADOW_F = '#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n';
    const mats = [];
    function material(vertex, fragment, more = {}) {
      const { defines = {}, own = {}, ...rest } = more; if (!defines.GRAIN) defines.GRAIN = '0.22';
      const m = new THREE.ShaderMaterial({ uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...U, ...own }, lights: true, side: THREE.DoubleSide, vertexShader: vertex, fragmentShader: fragment, defines, ...rest });
      mats.push(m); return m;
    }
    const thingV = `${SHADOW_V} attribute vec4 tint, skin; varying vec4 vC, vS; varying vec3 vN, vP, vO; varying float vFar; uniform float time, reach; uniform vec3 eye;
      #ifdef POSED
      varying vec3 vM; ${Alive.BEND}
      #endif
      void main() {
        mat4 M = modelMatrix; vec3 p = position, q = normal;
        #ifdef USE_INSTANCING
          M = M * instanceMatrix;
        #endif
        #ifdef POSED
          vM = normal; bend(p, q);
        #endif
        #ifdef BIRD
          p.y += abs(p.z) * sin(time * 9.0 + M[3].x) * 0.55;
        #endif
        vec4 w = M * vec4(p, 1.0); vFar = 0.0;
        #ifdef PLANTED
          float d = distance(M[3].xz, eye.xz), grow = 1.0 - smoothstep(reach * 0.84, reach, d); w.xyz = mix(M[3].xyz, w.xyz, grow); vFar = d;
          float sway = smoothstep(0.3, 7.0, p.y) * SWAY; w.x += sin(time * 1.5 + w.x * 0.21 + w.z * 0.13) * sway; w.z += cos(time * 1.2 + w.z * 0.19) * sway * 0.7;
        #endif
        vP = w.xyz; vC = tint; vS = skin; vO = position;
        #ifdef USE_INSTANCING_COLOR
          vC.rgb *= instanceColor;
        #endif
        vN = normalize(mat3(M) * q); vec4 worldPosition = w; vec3 transformedNormal = normalize((viewMatrix * vec4(vN, 0.0)).xyz);
        #include <shadowmap_vertex>
        gl_Position = projectionMatrix * viewMatrix * w;
      }`;
    const thingF = `${SHADOW_F} varying vec4 vC, vS; varying vec3 vN, vP, vO; varying float vFar; uniform sampler2D nz; uniform vec3 self; ${SKY} ${LIT}
      #ifdef CLOUD
      uniform vec3 cloudA, cloudB;
      #endif
      #ifdef POSED
      varying vec3 vM; ${Alive.SKIN}
      #endif
      void main() {
        vec3 n = normalize(vN), v = normalize(eye - vP); if (dot(n, v) < 0.0 && vS.z < 0.65) n = -n;
        #ifdef PLANTED
          vec3 to = self - eye, at = vP - eye; float L = length(to), along = dot(at, to / L), off = length(at - to / L * along), close = length(at); // never block the view: see through what stands before the plane
          float show = min(clamp((close - 3.0) / 5.0, 0.0, 1.0), L < 30.0 && along < L + 1.0 ? smoothstep(1.4, 3.4, off) : 1.0); if (show < 1.0 && fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(0.0671, 0.00584)))) >= show) discard;
        #endif
        #ifdef CLOUD
          float near = distance(eye, vP); if (near < 34.0) { float t = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.99, 78.23))) * 43758.5); if (t > near / 34.0) discard; }
          float k = clamp(smoothstep(-0.9, 0.9, dot(n, sunAt)) * 0.42 + 0.72 * smoothstep(-0.75, 0.55, n.y), 0.0, 1.0) * mix(0.80, 1.0, vS.x); vec3 c = mix(cloudB, cloudA, k); float edge = 1.0 - max(dot(n, v), 0.0); c += light * edge * edge * 0.5 * pow(max(dot(-v, sunAt), 0.0), 5.0) * (0.4 + glow);
          gl_FragColor = vec4(mix(far(c, vP), c, 0.45), 1.0);
        #else
        #ifdef POSED // a plane is small in the shadow picture, so its own shadow is read softly to keep it from looking blocky
          float shadowed = 1.0;
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            shadowed = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowBias - 0.0012, 3.2, vDirectionalShadowCoord[0]);
          #endif
        #else
          float shadowed = getShadowMask();
        #endif
        float sun = mix(1.0, shadowed, soft), grain = texture2D(nz, vec2(vO.x + vO.z * 0.71, vO.y + vO.z * 0.43) * GRAIN).g - 0.5; vec3 base = vC.rgb; vec4 sk = vS;
        #ifdef POSED
          if (vS.y < 0.93 && vC.a < 0.3) base = closeup(base, vO, n, sk, vM);
        #endif
        vec3 c = paint(base * (1.0 + grain * 0.16 * (1.0 - sk.y * 0.7)), n, v, sun, clamp(sk + vec4(0.0, grain * 0.12, 0.0, 0.0), 0.0, 1.0));
        float g = vC.a > 0.95 ? mix(0.75, 1.0, night) : vC.a > 0.8 ? mix(0.3, 1.0, night) : vC.a; // lamps, windows, and things that must stand out
        c = mix(c, vC.rgb * 1.06, g);
        gl_FragColor = vec4(far(c, vP), 1.0);
        #endif
      }`;
    const plantMat = material(thingV, thingF, { defines: { PLANTED: 1, SWAY: '0.16' } }), firmMat = material(thingV, thingF, { defines: { PLANTED: 1, SWAY: '0.0' } }), thingMat = material(thingV, thingF), birdMat = material(thingV, thingF, { defines: { BIRD: 1 } });
    const alive = Alive.make(), planeMat = material(thingV, thingF, { defines: { POSED: 1, GRAIN: '0.03' }, own: alive.u });
    // the shadow has to bend with the plane
    const planeShade = new THREE.ShaderMaterial({ uniforms: alive.u, side: THREE.DoubleSide, vertexShader: `${Alive.BEND} void main() { vec3 p = position, n = normal; p = bendy(p); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`, fragmentShader: '#include <common>\n#include <packing>\nvoid main() { gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }' });
    const cloudA = { value: new THREE.Vector3() }, cloudB = { value: new THREE.Vector3() }, cloudMat = material(thingV, thingF, { defines: { CLOUD: 1 }, own: { cloudA, cloudB } });

    /* ---- ground: four rings of squares, finer near the plane ---- */
    const CELL = 3.2, SIDE = 64, rings = [0, 1, 2, 3].map(L => {
      const pos = [], idx = [], n = SIDE / 2, hole = L ? n / 2 - 2 : 0, c = CELL * 2 ** L;
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) pos.push(i * c, 0, j * c);
      for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) if (!(i >= -hole && i < hole && j >= -hole && j < hole)) { const a = (j + n) * (SIDE + 1) + i + n; idx.push(a, a + SIDE + 1, a + 1, a + 1, a + SIDE + 1, a + SIDE + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(idx);
      const m = new THREE.Mesh(g); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 5; m.userData.snap = c * 2; scene.add(m); return m;
    });
    const grounds = {};
    function groundFor(place) {
      if (grounds[place.id]) return grounds[place.id];
      const land = LAND[place.id].toString().replace(/^[^{]*\{/, 'float land(float x, float z) {').replace(/\blet /g, 'float ');
      return grounds[place.id] = material(`${SHADOW_V} varying vec3 vN, vP; varying float vH; ${land}
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); float h = land(w.x, w.z), e = 1.4; vH = h; w.y = max(h, 0.0);
          vN = normalize(vec3(h - land(w.x + e, w.z), e, h - land(w.x, w.z + e))); vP = w.xyz; vec4 worldPosition = w; vec3 transformedNormal = normalize((viewMatrix * vec4(vN, 0.0)).xyz);
          #include <shadowmap_vertex>
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      `${SHADOW_F} varying vec3 vN, vP; varying float vH; uniform sampler2D nz; uniform vec3 wetA, wetB; ${SKY} ${LIT} float hash21(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec2 p = vP.xz; vec3 v = normalize(eye - vP), n = normalize(vN), c; float h = vH, up = n.y, L = distance(eye, vP), n1 = texture2D(nz, p * 0.0056).r, n2 = mix(texture2D(nz, p * 0.043).g, texture2D(nz, p * 0.31).b, 0.45 * (1.0 - smoothstep(20.0, 90.0, L))), sun = mix(1.0, getShadowMask(), soft);
          n1 = smoothstep(0.28, 0.72, n1);
          if (h > 0.0) {
            ${SKIN[place.id]}
            vec2 b = vec2(texture2D(nz, p * 0.11).g, texture2D(nz, p.yx * 0.11 + 0.37).g) - 0.5; n = normalize(n + vec3(b.x, 0.0, b.y) * 0.34 * (1.0 - smoothstep(40.0, 170.0, L)));
            c = paint(c, n, v, sun, vec4(1.0, 0.06, 0.30, 0.0));
          } else {
            vec2 t = vec2(time * 0.012, time * -0.009); vec2 r = vec2(texture2D(nz, p * 0.021 + t).g + texture2D(nz, p * 0.055 - t * 1.7).g, texture2D(nz, p.yx * 0.024 - t).g + texture2D(nz, p.yx * 0.06 + t * 1.3).g) - 1.0;
            float calm = 1.0 - smoothstep(60.0, 320.0, L); n = normalize(vec3(r.x * 0.22 * (0.35 + calm), 1.0, r.y * 0.22 * (0.35 + calm)));
            vec3 deep = mix(wetA, wetB, smoothstep(0.0, 2.3, -h)) * (mix(shade, light, 0.35 + 0.5 * sun) * 1.05); float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0); vec3 m = reflect(-v, n); m.y = abs(m.y);
            c = mix(deep, skyAt(normalize(m)), 0.12 + 0.7 * fres); c += light * pow(max(dot(m, sunAt), 0.0), 160.0) * 1.3 * sun;
            float edge = -h + 0.16 * sin(time * 1.1 + p.x * 0.23 + p.y * 0.17) + (n2 - 0.5) * 0.35; vec3 foam = mix(light, vec3(1.0) * mix(1.0, 0.6, night), 0.6); c = mix(c, foam * 0.98, (1.0 - smoothstep(0.10, 0.24, edge)) * 0.85); c = mix(c, foam * 0.95, 0.35 * smoothstep(0.42, 0.5, edge) * (1.0 - smoothstep(0.56, 0.66, edge)));
          }
          gl_FragColor = vec4(far(c, vP), 1.0);
        }`, { side: THREE.FrontSide, own: { wetA: { value: hex(WATER[place.id][0]) }, wetB: { value: hex(WATER[place.id][1]) } } });
    }

    /* ---- sky, with far hills painted on it ---- */
    const hills = { value: 1 }, hillA = { value: new THREE.Vector3() }, starry = { value: 0 }, dome = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, hills, hillA, starry }, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d; uniform float hills, starry; uniform vec3 hillA; uniform sampler2D nz; ${SKY}
        void main() { vec3 q = normalize(d); vec3 c = skyAt(q); float s = dot(q, sunAt);
          if (night > 0.0) { vec2 g = vec2(atan(q.z, q.x) * 60.0, q.y * 95.0), id = floor(g); float r = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5), k = length(fract(g) - 0.5 - 0.3 * vec2(sin(r * 90.0), cos(r * 70.0))); c += vec3(0.95, 0.96, 1.0) * step(0.88, r) * smoothstep(0.13, 0.02, k) * smoothstep(0.02, 0.3, q.y) * (0.45 + 0.55 * sin(time * (1.0 + r * 2.0) + r * 50.0)) * night; }
          if (starry > 0.0) { vec3 E = normalize(vec3(0.86, 0.36, 0.30)); float k = dot(q, E), R = 0.9945; if (k > R) { vec3 a = normalize(cross(E, vec3(0, 1, 0))), b = cross(a, E); vec2 u = vec2(dot(q, a), dot(q, b)) / sqrt(1.0 - R * R); float z = sqrt(max(0.0, 1.0 - dot(u, u))); vec2 t = u * 0.16 + vec2(0.2 + time * 0.0006, 0.4); float landy = texture2D(nz, t).r, cl = texture2D(nz, t * 2.1 + 0.3).r; vec3 w = mix(vec3(0.13, 0.36, 0.66), vec3(0.33, 0.52, 0.27), smoothstep(0.5, 0.56, landy)); w = mix(w, vec3(0.95), smoothstep(0.5, 0.68, cl)); float day = smoothstep(-0.2, 0.6, dot(normalize(a * u.x + b * u.y - E * z), sunAt)); c = mix(c, w * (0.12 + 0.95 * day) + vec3(0.25, 0.45, 0.8) * pow(1.0 - z, 2.5), smoothstep(R, R + 0.00012, k)); } }
          float disc = smoothstep(0.99925, 0.99945, s); c = mix(c, light * 1.05 + 0.05, disc * (starry > 0.0 ? 1.0 : 0.95)); 
          if (hills > 0.0) { float a = atan(q.z, q.x); for (int i = 0; i < 3; i++) { float f = float(i), k = 5.0 + f * 3.0, j = a * k + f * 2.1; float top = (0.085 - f * 0.026) * hills * (0.55 + 0.45 * sin(a * (2.0 + f) + f * 1.7)) + 0.020 * hills * abs(sin(j)) + 0.010 * hills * abs(sin(j * 2.0 + 1.0)) + 0.005 * hills * abs(sin(a * 41.0 + f)); top += 0.012;
              float side = 0.5 + 0.5 * sin(j * 2.0 + q.y * 30.0), snowy = smoothstep(top - 0.045, top - 0.022, q.y + 0.016 * side + 0.008 * sin(a * 67.0)) * step(1.2, hills); vec3 m = mix(hillA * mix(shade, light, 0.35 + 0.4 * side), light * (0.8 + 0.2 * side), snowy); m = mix(m, skyAt(normalize(vec3(q.x, 0.015, q.z))), 0.78 - f * 0.12); c = mix(c, m, smoothstep(top + 0.0012, top - 0.0012, q.y)); } }
          gl_FragColor = vec4(c, 1.0); }` }));
    dome.frustumCulled = false; dome.renderOrder = 6; scene.add(dome); // drawn after everything solid, so hidden sky costs nothing

    /* ---- scenery ---- */
    const many = (geo, mat, n, cast) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.castShadow = !!cast; m.receiveShadow = true; m.setColorAt(0, C.set('#fff')); scene.add(m); return m; };
    const put = (m, x, y, z, ry, s, color, rx = 0, rz = 0) => { if (m.count >= m.instanceMatrix.count) return; D.position.set(x, y, z); D.rotation.set(rx, ry, rz); typeof s === 'number' ? D.scale.setScalar(s) : D.scale.set(...s); D.updateMatrix(); m.setMatrixAt(m.count, D.matrix); m.setColorAt(m.count, color ? C.setRGB(...color) : C.setRGB(1, 1, 1)); m.count++; };
    const sent = m => { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.visible = m.count > 0; };
    const FIRM = new Set(['rock', 'redrock', 'moonrock', 'snowrock', 'hay', 'house', 'house2', 'house3', 'sheep', 'drift', 'dust', 'pebble', 'crystal', 'cactus', 'umbrella', 'petals', 'lamp', 'house4', 'zebra', 'flamingo', 'termite', 'joshua', 'gemtree']);
    const planted = {}, plantOf = (n, level) => planted[n + level] || (planted[n + level] = (() => { // level: 2 close by, 1 near enough for a shadow, 0 far away
      const close = level === 2, far = level === 0; const small = ['tuft', 'wheat', 'poppy', 'daisy', 'shell', 'sage', 'twig', 'dust', 'pebble', 'petals', 'straw'].includes(n), m = many(Models.world(n, far ? 0 : false), FIRM.has(n) ? firmMat : plantMat, small ? 900 : close ? 90 : far ? 620 : 200, !small && !far); if (close && !small) Models.soon(n, g => { m.geometry = g; }); m.setColorAt(0, C.set('#fff')); return m; })());
    const blobs = many(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { ...U, dark: { value: 0.4 } }, vertexShader: 'varying vec2 u; varying vec3 vP; varying float vF; uniform vec3 eye; uniform float reach, soft; void main() { u = uv * 2.0 - 1.0; mat4 M = modelMatrix * instanceMatrix; vec4 w = M * vec4(position, 1.0); vP = w.xyz; float d = distance(M[3].xz, eye.xz); vF = (1.0 - smoothstep(reach * 0.8, reach * 0.96, d)) * mix(1.0, smoothstep(44.0, 60.0, d), soft); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `varying vec2 u; varying vec3 vP; varying float vF; uniform float dark; ${SKY} void main() { float a = (1.0 - smoothstep(0.35, 1.0, length(u))) * dark * vF * exp(-pow(length(vP - eye) * fog, 1.7)); gl_FragColor = vec4(shade * 0.25, a); }` }), 1200);
    const spotMeshes = {}, spotOf = (n, close) => spotMeshes[n + close] || (spotMeshes[n + close] = (() => { const m = many(Models.world(n, false), thingMat, 14, true); if (close) Models.soon(n, g => { m.geometry = g; }); return m; })()), sails = many(Models.world('sails'), thingMat, 14, true);
    const clouds = many(Models.world('puffball'), cloudMat, 90), birds = many(Models.world('bird'), birdMat, 40);
    clouds.receiveShadow = false;

    let place = PLACES[0], plants = PLANTS.farm, at = { x: 1e9, z: 0, yaw: 0 }, near = [], thrift = 1, trees = [];
    function shadowAt(x, z, r, h = 0) {
      const y = floorAt(place, x, z), e = 1.2; Y.set(y - floorAt(place, x + e, z), e, y - floorAt(place, x, z + e)).normalize(); X.set(1, 0, 0).addScaledVector(Y, -Y.x).normalize(); Z.crossVectors(X, Y);
      if (blobs.count < 1200) { M4.makeBasis(X.multiplyScalar(r), Y, Z.multiplyScalar(r)).setPosition(x, y + 0.06, z); blobs.setMatrixAt(blobs.count++, M4); }
    }
    // leafy tops: how high, how wide, what color
    const TOPS = { tree: [5.4, 3.2, [0.38, 0.55, 0.26]], tree2: [5.4, 3.2, [0.5, 0.62, 0.28]], pine: [4.4, 2.6, [0.2, 0.42, 0.28]], snowpine: [4.4, 2.6, [0.96, 0.98, 1]], palm: [6.4, 2.8, [0.3, 0.55, 0.28]], blossom: [4.7, 3.1, [0.96, 0.70, 0.78]], blossom2: [4.7, 3.1, [1, 0.92, 0.94]], bamboo: [5.2, 1.7, [0.45, 0.62, 0.3]], acacia: [4.7, 2.7, [0.56, 0.64, 0.3]], baobab: [6.6, 2.4, [0.5, 0.6, 0.28]], joshua: [4.7, 2.3, [0.5, 0.6, 0.33]], gemtree: [4.3, 2.2, [0.62, 0.8, 1]] };
    function inTree(x, y, z) { const t = trees.find(q => Math.hypot(q[0] - x, q[1] - y, q[2] - z) < q[3]); return t && t[4]; }
    /* A tree you have just flown past, close enough to feel it. c and s are where you are heading. */
    function nearTree(x, y, z, c, s) { const t = trees.find(q => { const dx = q[0] - x, dz = q[2] - z, d = Math.hypot(dx, q[1] - y, dz), on = dx * c + dz * s; return d > q[3] && d < q[3] + 2.8 && on < 0.5 && on > -5; }); return t && `${t[0]}|${t[2]}`; }
    /* Plant everything in view. Runs again whenever the plane has moved or turned a little. */
    function plant(px, pz, yaw) {
      at = { x: px, z: pz, yaw }; const P = plants, R = U.reach.value, c = Math.cos(yaw), s = Math.sin(yaw), S = U.sunAt.value, lean = clamp(Math.hypot(S.x, S.z) / Math.max(0.3, S.y), 0, 1.4) * 0.9, lx = -S.x, lz = -S.z;
      for (const m of Object.values(planted)) m.count = 0; for (const m of Object.values(spotMeshes)) m.count = 0; blobs.count = clouds.count = 0; trees = [];
      near = Game.spotsNear(place, px, pz, R + 60);
      const H = Game.home(place), clear = (x, z) => near.every(k => Math.hypot(k.x - x, k.z - z) > (k.kind === 'balloon' || k.kind === 'saucer' ? 0 : 11)) && Math.hypot(x - H.x, z - H.z) > 19 && !(x > H.x && x < H.x + 70 && Math.abs(z - H.z) < 9);
      const NEAR = 34 * thrift, cell = P.cell / Math.sqrt(thrift), n = Math.ceil(R / cell), ci = Math.floor(px / cell), cj = Math.floor(pz / cell);
      for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
        const x = (i + 0.1 + 0.8 * hash(i, j, 1)) * cell, z = (j + 0.1 + 0.8 * hash(i, j, 2)) * cell, dx = x - px, dz = z - pz, d2 = dx * dx + dz * dz; if (d2 > R * R || (dx * c + dz * s < -24 && d2 > 900)) continue;
        // woods and clearings
        const wood = clamp(0.62 + 0.85 * Math.sin(x * 0.021 + 1.7 * Math.sin(z * 0.013)) * Math.sin(z * 0.024 + 1.3 * Math.sin(x * 0.011)), 0.12, 1.5); let r = hash(i, j, 3) / wood;
        for (const [name, share, a, b, needs] of P.big) { if ((r -= share) > 0) continue; const h = height(place, x, z); if (!(needs || P.ok)(h) || (P.thin && !needs && P.thin(h) && hash(i, j, 8) > 0.35)) break;
          const slope = Math.hypot(height(place, x + 2, z) - h, height(place, x, z + 2) - h) / 2; if (slope > 0.55 || (name[0] === 'h' && slope > 0.16) || !clear(x, z)) break;
          const k = a + (b - a) * hash(i, j, 4), t = 0.88 + 0.24 * hash(i, j, 5); put(plantOf(name, d2 < NEAR * NEAR ? 2 : d2 < 78 * 78 ? 1 : 0), x, h - 0.05, z, hash(i, j, 6) * 6.283, k, [t, t, t * 0.98]); if (TOPS[name] && d2 < 3600) trees.push([x, h + TOPS[name][0] * k, z, TOPS[name][1] * k, TOPS[name][2]]); const w = k * (name.startsWith('house') ? 4.4 : /tree|palm|pine|bloss|acac|baob|josh/.test(name) ? 2.5 : 1.4); shadowAt(x + lx * w * lean * 0.8, z + lz * w * lean * 0.8, w * 1.15); break; }
      }
      const f = 3.4 / Math.sqrt(thrift), r2 = 58, m = Math.ceil(r2 / f), fi = Math.floor(px / f), fj = Math.floor(pz / f);
      if (thrift > 0.4) for (let i = fi - m; i <= fi + m; i++) for (let j = fj - m; j <= fj + m; j++) { const x = (i + hash(i, j, 11)) * f, z = (j + hash(i, j, 12)) * f; if (Math.hypot(x - px, z - pz) > r2 || (x - px) * c + (z - pz) * s < -14) continue; let r = hash(i, j, 13); for (const [name, share] of P.small) { if ((r -= share) > 0) continue; const h = height(place, x, z); if (h > 0.35) put(plantOf(name, 1), x, h - 0.03, z, hash(i, j, 14) * 6.283, 0.9 + 0.9 * hash(i, j, 15)); break; } }
      for (const k of near) { put(spotOf(k.kind, Math.hypot(k.x - px, k.z - pz) < 95 * thrift), k.x, k.y, k.z, k.turn, 1); if (!['whale', 'sailboat', 'koi', 'hippo'].includes(k.kind)) shadowAt(k.x, k.z, k.kind === 'balloon' || k.kind === 'saucer' ? 5 : 4); }
      if (P.clouds) { const q = 74, n2 = 6, a = Math.floor(px / q), b = Math.floor(pz / q); for (let i = a - n2; i <= a + n2; i++) for (let j = b - n2; j <= b + n2; j++) { if (hash(i, j, 21) > P.clouds) continue; const x = (i + hash(i, j, 22)) * q, z = (j + hash(i, j, 23)) * q; if ((x - px) * c + (z - pz) * s < -60) continue; const k = 0.6 + 1.0 * hash(i, j, 24); put(clouds, x, 62 + 42 * hash(i, j, 25), z, hash(i, j, 26) * 6.283, [k * (1 + 0.5 * hash(i, j, 27)), k * 0.85, k]); } }
      for (const m of [...Object.values(planted), ...Object.values(spotMeshes), blobs, clouds]) sent(m);
    }

    /* ---- the game's things ---- */
    const coinMat = material(thingV, thingF, { defines: { PLANTED: 1, SWAY: '0.0' } }), coins = many(Models.world('coin'), coinMat, 140, true), frames = many(Models.world('frame'), coinMat, 34, true), medals = Object.fromEntries(['bronze', 'silver', 'gold'].map(n => [n, many(Models.world(n, false), thingMat, 1, true)])), shrooms = many(Models.world('shroom', false), coinMat, 60, true), party = many(Models.world('balloons', false), coinMat, 50, true), stars = many(Models.world('star', false), coinMat, 20), gifts = many(Models.world('gift', false), coinMat, 30, true), flags = many(Models.world('flag', false), coinMat, 48, true), lure = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()), flowers = many(Models.world('flower'), firmMat, 260), friends = many(Models.world('friend'), thingMat, 6, true);
    lure.material = thingMat; lure.matrixAutoUpdate = false; lure.frustumCulled = false; lure.castShadow = true; lure.visible = false; scene.add(lure);
    const sling = new THREE.Mesh(Models.world('slingshot'), thingMat); sling.castShadow = sling.receiveShadow = true; scene.add(sling);
    const bandMat = thingMat, bandGeo = (() => { const g = new THREE.CylinderGeometry(0.09, 0.09, 1, 8).toNonIndexed(), n = g.attributes.position.count, t = new Float32Array(n * 4); for (let i = 0; i < n; i++) t.set([0.78, 0.25, 0.2, 0], i * 4); g.setAttribute('tint', new THREE.BufferAttribute(t, 4)); const k = new Float32Array(n * 4); for (let i = 0; i < n; i++) k.set([1, 0.5, 0.1, 0], i * 4); g.setAttribute('skin', new THREE.BufferAttribute(k, 4)); return g; })(), bands = [0, 1].map(() => { const m = new THREE.Mesh(bandGeo, bandMat); m.frustumCulled = false; scene.add(m); return m; });
    const stretch = (m, a, b) => { V.subVectors(b, a); const L = V.length(); m.position.addVectors(a, b).multiplyScalar(0.5); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(Y.set(0, 1, 0), V.normalize()); };

    // the plane: a folded paper one (the flyer from stage.js) or a model, plus its add-ons
    const hull = new THREE.Group(); hull.matrixAutoUpdate = false; scene.add(hull); let wearing = '', parts = [], fires = [];
    /* Fast blades smear into a see-through disc, with a brighter rim where the tips run. */
    const blurMat = c => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, tone: { value: hex(c) }, fast: blurFast, turned: blurTurn }, vertexShader: 'varying vec2 q; void main() { q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 q; uniform vec3 tone, light; uniform float fast, turned; void main() { float r = length(q), a = atan(q.y, q.x), s = 0.5 + 0.5 * sin(a * 2.0 - turned * 9.0) * sin(a * 3.0 + turned * 5.0); float k = smoothstep(0.08, 0.3, r) * (1.0 - smoothstep(0.94, 1.0, r)) * (0.14 + 0.16 * s + 0.16 * smoothstep(0.8, 0.95, r)); gl_FragColor = vec4(mix(tone, light, 0.25 + 0.25 * s), k * fast); }' }), blurFast = { value: 0 }, blurTurn = { value: 0 }, blurs = {};
    function blur(geo, at, axis, tint = '#4a525f') { geo.computeBoundingBox(); const b = geo.boundingBox, R = axis === 'z' ? b.max.x : b.max.z, d = new THREE.Mesh(blurs[axis] || (blurs[axis] = axis === 'z' ? new THREE.CircleGeometry(1, 48) : axis === 'x' ? new THREE.CircleGeometry(1, 48).rotateY(Math.PI / 2) : new THREE.CircleGeometry(1, 48).rotateX(Math.PI / 2)), blurs[tint] || (blurs[tint] = blurMat(tint))); d.position.set(...at); if (axis === 'z') d.position.z += 0.4; d.scale.setScalar(Math.max(R, b.max.x) * 1.02); d.frustumCulled = false; d.renderOrder = 3; hull.add(d); }
    /* What comes out of an engine: a short glow while cruising, a long one when it pushes. */
    const flameGeo = new THREE.CylinderGeometry(1, 0.12, 1, 20, 6, true).translate(0, -0.5, 0), flameMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, heat: { value: 0 } }, vertexShader: 'varying float u; varying vec3 n, v; void main() { u = -position.y; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * vec3(position.x, 0.0, position.z)); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float u; varying vec3 n, v; uniform float heat, time; void main() { float k = pow(1.0 - u, 1.4) * smoothstep(0.0, 0.7, abs(dot(n, v))), d = 0.75 + 0.25 * sin(u * 30.0 - time * 40.0); vec3 c = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.93, 0.72), smoothstep(0.5, 0.0, u) * (0.5 + 0.5 * heat)); gl_FragColor = vec4(c * mix(1.0, d, 0.5), min(1.0, k * (0.55 + 0.75 * heat))); }' });
    function dressPlane({ model, coat, gear, dims }) {
      const key = `${model}|${coat}|${gear}|${['nose', 'tail', 'half', 'back', 'keel'].map(d => dims[d].toFixed(1))}`; if (key === wearing) return; wearing = key; hull.clear(); hull.add(lifter, rotor); parts = []; fires = [];
      const def = model && Models.PLANES[model]; alive.set(model, dims); const move = alive.move;
      if (def) { const m = new THREE.Mesh(Models.plane(model, coat), planeMat); m.customDepthMaterial = planeShade; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData = { spin: def.spin }; hull.add(m); parts.push(m); if (def.fire) fires.push([0, def.tail, 0]);
        Models.turning(model).forEach((q, i) => { const w = new THREE.Mesh(Models.turner(model, i, coat), thingMat); w.position.set(...q.at); w.castShadow = true; w.frustumCulled = false; w.userData = { axis: q.axis || 'y', speed: q.speed || 24 }; hull.add(w); parts.push(w); blur(w.geometry, q.at, q.axis || 'y', move && move.tint); }); for (const [x, y, z, r] of move && move.jets || []) { const f = new THREE.Mesh(flameGeo, flameMat); f.position.set(x, y, z); f.userData = { flame: r }; f.frustumCulled = false; f.renderOrder = 3; hull.add(f); parts.push(f); } }
      for (const g of gear) { const q = Models.GEAR[g], m = new THREE.Mesh(Models.gear(g, dims), thingMat); m.position.set(...q.at(dims)); if (q.stand) m.rotation.x = 1.571; m.castShadow = true; m.frustumCulled = false; m.userData = { turn: q.turn, wag: q.wag, sway: g === 'helper' }; hull.add(m); parts.push(m); if (q.turn) blur(m.geometry, q.at(dims), 'y', '#d9a52e'); if (q.fire) fires.push([2.6, q.at(dims)[1] - 5, q.at(dims)[2]], [-2.6, q.at(dims)[1] - 5, q.at(dims)[2]]); }
    }
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 n, v; uniform float time; void main() { float f = pow(1.0 - abs(dot(n, v)), 2.2); vec3 c = 0.75 + 0.25 * cos(6.283 * (f + n.y * 0.4 + time * 0.2 + vec3(0.0, 0.33, 0.67))); float h = smoothstep(0.93, 0.97, dot(n, normalize(vec3(-0.5, 0.6, 0.6)))); gl_FragColor = vec4(c + h, 0.12 + 0.7 * f + 0.6 * h); }' })); scene.add(bubble);
    const lifter = new THREE.Mesh(Models.gear('helper'), thingMat); lifter.frustumCulled = false; lifter.castShadow = true; hull.add(lifter);

    // the helicopter's rotor, lent to any plane that hovers
    const rotor = new THREE.Mesh(Models.turner('copter', 0), thingMat); rotor.frustumCulled = false; rotor.castShadow = true; hull.add(rotor);
    /* Warm air: a soft, slowly turning column with specks and birds going up in it. */
    const warmGeo = new THREE.CylinderGeometry(1.15, 0.8, 1, 40, 1, true).translate(0, 0.5, 0), warmMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U, vertexShader: 'varying vec2 u; varying vec3 n, v; void main() { u = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * vec3(position.x, 0.0, position.z)); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec2 u; varying vec3 n, v; uniform sampler2D nz; uniform float time; uniform vec3 light; void main() { float a = texture2D(nz, vec2(u.x * 2.0 + 0.1 * sin(u.y * 5.0 + time * 0.4), u.y * 0.4 - time * 0.07)).r, b = texture2D(nz, vec2(u.x * 4.0 + 0.08 * sin(u.y * 7.0 - time * 0.5), u.y * 0.6 - time * 0.12)).g; float k = smoothstep(0.42, 0.85, a * 0.6 + b * 0.55) * smoothstep(0.05, 0.75, abs(dot(n, v))) * smoothstep(0.0, 0.1, u.y) * (1.0 - smoothstep(0.55, 1.0, u.y)); gl_FragColor = vec4(mix(light, vec3(1.0), 0.55) * vec3(1.0, 0.97, 0.88), k * 0.42); }' }), warmth = [...Array(7)].map(() => { const m = new THREE.Mesh(warmGeo, warmMat); m.frustumCulled = false; m.visible = false; m.renderOrder = 2; scene.add(m); return m; });
    // the whale's fountain, from the ground up to the plane
    const jetMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U, vertexShader: warmMat.vertexShader, fragmentShader: 'varying vec2 u; varying vec3 n, v; uniform sampler2D nz; uniform float time; uniform vec3 light; void main() { float a = texture2D(nz, vec2(u.x * 2.0, u.y * 0.8 - time * 0.9)).g, b = texture2D(nz, vec2(u.x * 3.0 + 0.4, u.y * 1.7 - time * 1.4)).r, k = smoothstep(0.3, 0.75, a * 0.6 + b * 0.5); gl_FragColor = vec4(mix(vec3(0.45, 0.74, 0.92), vec3(1.0), k) * mix(light, vec3(1.0), 0.4), (0.45 + 0.5 * k) * smoothstep(0.0, 0.35, abs(dot(n, v))) * (1.0 - smoothstep(0.9, 1.0, u.y))); }' }), jet = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.75, 1, 28, 1, true).translate(0, 0.5, 0), jetMat); jet.frustumCulled = false; jet.visible = false; scene.add(jet);
    /* Seeds, snow or dust hanging in the air. Flying past them is how you feel your speed. */
    const motes = many(Models.world('dot'), thingMat, 460), MOTE = { farm: [[1, 0.98, 0.86], 0.4, 80], isles: [[1, 1, 1], 0.36, 60], canyon: [[1, 0.88, 0.7], 0.38, 75], safari: [[1, 0.93, 0.72], 0.4, 110], snow: [[1.3, 1.3, 1.35], 0.42, 190], blossom: [[1, 0.74, 0.82], 0.7, 340], moon: [[0.9, 0.92, 1], 0.32, 50] }; motes.receiveShadow = false;

    /* ---- bits: sparks, leaves, petals, confetti ---- */
    const BITS = ['dot', 'bit', 'spark', 'leaf', 'heart', 'flower'], bitMesh = Object.fromEntries(BITS.map(b => [b, (() => { const m = many(Models.world(b), thingMat, 150); m.receiveShadow = false; return m; })()])); let bits = [], blooms = [];
    /* Air, smoke, spray and dust are soft: flat puffs that face you, spread out and fade. */
    const SOFT = 220, faint = new THREE.InstancedBufferAttribute(new Float32Array(SOFT * 2), 2), softGeo = new THREE.PlaneGeometry(2, 2); softGeo.setAttribute('faint', faint); const soft = many(softGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: 'attribute vec2 faint; varying vec2 q; varying vec3 c, w; varying vec2 f; void main() { q = position.xy; c = instanceColor; f = faint; vec4 m = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); w = m.xyz; vec4 p = viewMatrix * m; f.x *= smoothstep(2.0, 6.5, -p.z); p.xy += q * length(instanceMatrix[0].xyz); gl_Position = projectionMatrix * p; }', fragmentShader: `varying vec2 q; varying vec3 c, w; varying vec2 f; uniform sampler2D nz; ${SKY} void main() { float r = length(q), n = texture2D(nz, q * 0.13 + f.y).r * 0.65 + texture2D(nz, q * 0.3 - f.y).g * 0.35, a = smoothstep(1.0, 0.15, r + (0.5 - n) * 0.9) * f.x; vec3 k = c * mix(mix(shade, light, 0.35), light, clamp(0.62 + 0.45 * q.y + (n - 0.5) * 0.8, 0.0, 1.0)); gl_FragColor = vec4(mix(k, k * 1.12, n), a); }` }), SOFT); soft.receiveShadow = false; soft.renderOrder = 4;
    const BRIGHT = [[0.85, 0.27, 0.22], [0.95, 0.73, 0.22], [0.26, 0.5, 0.78], [0.42, 0.67, 0.35], [0.85, 0.5, 0.72]], pickOf = a => a[Math.floor(Math.random() * a.length)];
    function burst(kind, x, y, z, n, { fast = 6, up = 3, fall = 9, life = 0.9, size = 1, color, vx = 0, vz = 0, hot = false } = {}) {
      for (let i = 0; i < n && bits.length < 420; i++) { const a = Math.random() * 6.283, e = Math.random() * 2 - 1, r = Math.sqrt(1 - e * e), f = fast * (0.4 + 0.6 * Math.random()); bits.push({ kind, x, y, z, vx: vx + Math.cos(a) * r * f, vy: up + e * f, vz: vz + Math.sin(a) * r * f, fall, hot, t: 0, life: life * (0.7 + 0.6 * Math.random()), size: size * (0.7 + 0.6 * Math.random()), color: color || pickOf(BRIGHT), a, w: 2 + 8 * Math.random() }); }
    }
    /* Every touch of the ground plants a few flowers that stay. */
    function bloom(x, z, n = 6) { if (height(place, x, z) < 0.3) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = 0.5 + Math.random() * 2.2, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; blooms.push({ x: X, z: Z, y: floorAt(place, X, Z), t: -Math.random() * 0.3, s: 1.1 + Math.random() * 1.1, c: pickOf([[1, 0.45, 0.4], [1, 0.95, 0.9], [0.75, 0.55, 0.95], [1, 0.7, 0.3], [0.98, 0.6, 0.78]]), a }); } if (blooms.length > 250) blooms.splice(0, blooms.length - 250); }

    /* ---- the ribbon behind the plane ---- brighter in hard turns, like the lines off a real wing ---- */
    const TN = 80, ribbon = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 6), 3)); const u = new Float32Array(TN * 4), idx = []; for (let i = 0; i < TN; i++) { u.set([i / (TN - 1), 0, i / (TN - 1), 1], i * 4); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, look: { value: 0 }, gain: { value: 0.3 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 u; uniform float look, gain; uniform vec3 light; void main() { float a = 1.0 - u.x; vec3 c = vec3(1.0);
        if (look < 0.5) a *= gain * (smoothstep(0.0, 0.05, u.y) * (1.0 - smoothstep(0.05, 0.1, u.y)) + smoothstep(0.9, 0.95, u.y) * (1.0 - smoothstep(0.95, 1.0, u.y)));
        else if (look < 1.5) { float k = floor(u.y * 6.0); c = k < 1.0 ? vec3(0.90, 0.30, 0.27) : k < 2.0 ? vec3(0.96, 0.60, 0.25) : k < 3.0 ? vec3(0.98, 0.84, 0.35) : k < 4.0 ? vec3(0.45, 0.74, 0.42) : k < 5.0 ? vec3(0.32, 0.58, 0.85) : vec3(0.60, 0.42, 0.78); a *= 0.86; }
        else { float k = floor(u.y * 3.0); c = k < 1.0 ? vec3(0.85, 0.25, 0.23) : k < 2.0 ? vec3(0.98) : vec3(0.22, 0.42, 0.72); a = a * 0.62 * smoothstep(0.0, 0.06, u.x); }
        gl_FragColor = vec4(c * mix(light, vec3(1.0), 0.5), a); }` })); m.frustumCulled = false; scene.add(m); return m; })(); let past = [];
    function trail(kind, x, y, z, yaw, roll, size, dt, moving) {
      const flat = { plain: 0, rainbow: 1, smoke: 2 }[kind]; ribbon.visible = flat !== undefined && moving;
      if (!moving) { past = []; return; }
      if (flat === undefined) { trail.left = (trail.left || 0) - dt; if (trail.left <= 0) { trail.left = 0.045; const o = { life: 1.5, fast: 0.8, up: 0.3, fall: 0.6, size: 1.5 }; if (kind === 'bubbles') burst('dot', x, y, z, 1, { ...o, fall: -1.4, size: 1.6, color: [0.75, 0.92, 1] }); if (kind === 'stars') burst('spark', x, y, z, 1, { ...o, color: [1, 0.85, 0.35] }); if (kind === 'flowers') burst('leaf', x, y, z, 1, { ...o, fall: 2, color: pickOf([[1, 0.62, 0.72], [1, 0.8, 0.85]]) }); if (kind === 'confetti') burst('bit', x, y, z, 2, { ...o, fall: 2.4 }); if (kind === 'hearts') burst('heart', x, y, z, 1, { ...o, fall: -0.5, color: [0.92, 0.32, 0.4] });
          if (kind === 'flutter') burst('leaf', x, y, z, 2, { ...o, life: 1.9, fast: 1.6, up: 1, fall: -0.4, size: 1.8, color: pickOf([[1, 0.62, 0.2], [0.35, 0.65, 1], [1, 0.95, 0.85], [1, 0.82, 0.3]]) }); if (kind === 'spray') burst('dot', x, y, z, 2, { ...o, fast: 1.6, fall: 3.2, size: 1.2, color: pickOf([[0.85, 0.96, 1], [0.55, 0.85, 1]]) }); if (kind === 'dust') burst('dot', x, y, z, 2, { ...o, life: 1.7, fast: 1.3, fall: -0.3, size: 2, color: pickOf([[0.86, 0.36, 0.2], [1, 0.62, 0.36], [1, 0.94, 0.8]]) });
          if (kind === 'fireflies') burst('spark', x, y, z, 1, { ...o, life: 2.6, fast: 1.5, up: 0.4, fall: -0.1, size: 1.4, hot: true, color: pickOf([[0.85, 1, 0.35], [1, 0.95, 0.4]]) }); if (kind === 'flakes') burst('dot', x, y, z, 2, { ...o, life: 2.2, fast: 1.3, fall: 0.8, size: 1.1, color: [1.15, 1.18, 1.25] }); if (kind === 'lanterns') burst('dot', x, y, z, 1, { ...o, life: 2.3, fall: -1.1, size: 2.1, hot: true, color: pickOf([[1, 0.62, 0.25], [1, 0.45, 0.3], [1, 0.78, 0.35]]) }); if (kind === 'stardust') burst('spark', x, y, z, 2, { ...o, life: 2, fast: 1.2, fall: 0, size: 1.3, hot: true, color: pickOf([[0.7, 0.6, 1], [0.5, 0.8, 1], [1, 1, 1]]) }); if (kind === 'golddust') { burst('spark', x, y, z, 2, { ...o, life: 2.2, fast: 1, fall: 0.5, size: 1.5, hot: true, color: pickOf([[1, 0.82, 0.3], [1, 0.95, 0.6], [1, 0.68, 0.2]]) }); } } return; }
      ribbon.material.uniforms.look.value = flat; ribbon.material.uniforms.gain.value = 0.2 + 0.5 * Math.min(1, Math.abs(roll) * 1.3); const w = flat === 0 ? size : flat === 1 ? 0.62 : 0.4, L = past[0]; if (!L || Math.hypot(L[0] - x, L[1] - y, L[2] - z) > 0.55) { past.unshift([x, y, z, -Math.sin(yaw) * Math.cos(roll), -Math.sin(roll), Math.cos(yaw) * Math.cos(roll)]); if (past.length > TN) past.pop(); }
      const p = ribbon.geometry.attributes.position; for (let i = 0; i < TN; i++) { const q = i ? past[Math.min(i, past.length - 1)] : [x, y, z, ...past[0].slice(3)], g = w * (flat === 2 ? 1 + i * 0.05 : 1); p.setXYZ(i * 2, q[0] - q[3] * g, q[1] - q[4] * g, q[2] - q[5] * g); p.setXYZ(i * 2 + 1, q[0] + q[3] * g, q[1] + q[4] * g, q[2] + q[5] * g); } p.needsUpdate = true;
    }

    /* ---- choosing where and when ---- */
    let skyName = '', paletteNow = '';
    const palettes = {}, now = {}, MIXED = ['light', 'shade', 'top', 'low', 'cloudA', 'cloudB'], NUMBERS = ['glow', 'fog', 'night', 'rays', 'fill'];
    function palette(sky) {
      const key = `${place.id}|${sky}`; if (palettes[key]) return palettes[key];
      const k = place.id === 'moon' ? { ...SPACE, ...(sky === 'sunset' ? { light: '#ffd9a8', sun: [0.86, 0.17, -0.42] } : sky === 'night' ? { light: '#9fb4dc', shade: '#2c3454' } : {}) } : { ...(SKIES[sky] || SKIES.day), ...(sky === 'day' && { canyon: { low: '#e6e2d3', top: '#4a90cc' }, safari: { low: '#f0e6cb', top: '#4594cf' }, blossom: { low: '#f2e2e4', top: '#4d95d2' } }[place.id]) }, dim = k.night && !k.stars;
      return palettes[key] = { sun: new THREE.Vector3(...k.sun).normalize(), light: hex(k.light), shade: hex(k.shade), top: hex(k.top), low: hex(k.low), cloudA: hex(k.cloud[0]), cloudB: hex(k.cloud[1]), glow: k.glow, fog: k.fog, night: k.night || 0, stars: k.stars || 0, rays: dim ? 0.7 : 1.35, fill: dim ? 0.5 : 0.7 };
    }
    /* Light the world with one of those, or a mix. */
    function shine(k) {
      U.sunAt.value.copy(k.sun); U.light.value.copy(k.light); U.shade.value.copy(k.shade); U.skyTop.value.copy(k.top); U.skyLow.value.copy(k.low); cloudA.value.copy(k.cloudA); cloudB.value.copy(k.cloudB); U.glow.value = k.glow; U.fog.value = k.fog; U.night.value = k.night; starry.value = k.stars;
      rays.color.setRGB(...k.light); fill.color.setRGB(...k.light); fill.groundColor.setRGB(...k.shade); rays.intensity = k.rays; fill.intensity = k.fill;
    }
    const DUSK = { top: hex('#39407f'), low: hex('#c98aa6'), shade: hex('#6f689f'), cloudA: hex('#c79bb8'), cloudB: hex('#6a6394') };
    /* Let time pass. u counts through HOURS: 0 day, 1 sunset, 2 night, 3 morning, 4 day again, and anything between. */
    function hour(u) {
      if (place.id === 'moon') return; const key = `${place.id}|${u.toFixed(4)}`; if (key === paletteNow) return; paletteNow = key;
      const i = Math.floor(u), f = u - i, a = palette(HOURS[i % 4]), b = palette(HOURS[(i + 1) % 4]); if (!f) return shine(a);
      for (const c of MIXED) now[c] = (now[c] || new THREE.Vector3()).copy(a[c]).lerp(b[c], f); for (const n of NUMBERS) now[n] = mix(a[n], b[n], f); now.stars = 0; now.sun = now.sun || new THREE.Vector3();
      if (a.night === b.night) now.sun.copy(a.sun).lerp(b.sun, f).normalize();
      else { const e = Math.abs(f * 2 - 1), s = f < 0.5 ? a : b, low = 1 - e; now.sun.copy(s.sun); now.sun.y = mix(-0.1, s.sun.y, 1 - low * low); now.sun.normalize(); now.light.copy(s.light).multiplyScalar(smoothstep(0, 0.75, e)); now.rays = s.rays * smoothstep(0, 0.75, e); for (const c in DUSK) now[c].lerp(DUSK[c], low * low * 0.75); } // one light goes down before the other comes up
      shine(now);
    }
    function set(id, sky) {
      const next = PLACES.find(p => p.id === id) || PLACES[0], key = `${next.id}|${sky}`; if (key === skyName) return; skyName = key; const moved = next !== place; place = next; plants = PLANTS[place.id]; at.x = 1e9;
      paletteNow = `${place.id}|${sky}`; shine(palette(sky)); U.bounce.value.copy(hex({ farm: '#a9b56a', isles: '#d8cfa0', canyon: '#dca070', safari: '#cdb478', snow: '#dfe8f2', blossom: '#bdbd8c', moon: '#a0a2ac' }[place.id])); for (const a of ['x', 'y', 'z']) U.bounce.value[a] = U.bounce.value[a] ** 2.2;
      motes.geometry = Models.world(place.id === 'blossom' ? 'leaf' : 'dot'); // petals in the air
      hills.value = { farm: 0.9, isles: 0.45, canyon: 1.05, safari: 0.8, snow: 1.9, blossom: 1.18, moon: 0.7 }[place.id]; hillA.value.copy(hex({ farm: '#5f7d5a', isles: '#4f7f78', canyon: '#b0704f', safari: '#93807a', snow: '#7a8699', blossom: '#6b83a6', moon: '#6a6c76' }[place.id]));
      scene.environment = env;
      const g = groundFor(place); for (const r of rings) r.material = g;
      if (moved) { blooms = []; bits = []; past = []; } const H = Game.home(place); sling.position.set(H.x, H.y, H.z);
    }

    /* Draw one moment. o = {x, y, z, yaw, th, roll, spin, scale, run, trail, view, pull, moving, own} */
    function frame(cam, dt, o) {
      const t = U.time.value += dt; U.eye.value.copy(cam.position); U.self.value.set(o.x, o.y, o.z); dome.position.copy(cam.position); const run = o.run;
      for (const r of rings) { const s = r.userData.snap; r.position.set(Math.round(o.x / s) * s, 0, Math.round(o.z / s) * s); }
      const face = o.face === undefined ? o.yaw : o.face, turn = Math.abs(Math.atan2(Math.sin(face - at.yaw), Math.cos(face - at.yaw)));
      if (Math.hypot(o.x - at.x, o.z - at.z) > Math.max(11, run ? run.speed * 0.2 : 0) || turn > 0.3) plant(o.x, o.z, face);
      const fx = o.x + Math.cos(face) * 34, fz = o.z + Math.sin(face) * 34, fy = floorAt(place, fx, fz); rays.target.position.set(Math.round(fx), fy, Math.round(fz)); rays.position.copy(rays.target.position).addScaledVector(V.copy(U.sunAt.value).setY(Math.max(0.14, U.sunAt.value.y)).normalize(), 130);

      // plane
      hull.matrix.copy(o.matrix); hull.matrixWorldNeedsUpdate = true; hull.visible = o.view !== 'nose'; const P = run && run.pow ? run.pow.id : '';
      alive.tick(dt, o.pose || { air: false, load: 0, x: 0, y: 0, climb: 0, push: 0, slow: 0, tired: 0, speed: 0 }); const spun = alive.turned; blurFast.value = clamp((alive.spin - 0.9) * 1.6, 0, 1); blurTurn.value = spun; flameMat.uniforms.heat.value = alive.flame;
      for (const m of parts) { const q = m.userData; if (q.axis) m.rotation[q.axis] = (spun * q.speed) % 6.2832; if (q.turn) m.rotation.y = (spun * 26) % 6.2832; if (q.spin) m.rotation.z = t * 5; if (q.wag) m.rotation.z = Math.sin(t * 5) * 0.22; if (q.sway) m.rotation.set(0.35 + Math.sin(t * 2) * 0.08, Math.sin(t * 1.6) * 0.1, 0); if (q.flame) { const h = alive.flame; m.visible = h > 0.03; m.scale.set(q.flame * (0.85 + 0.25 * h), Math.max(0.1, (2 + 8 * h) * (0.94 + 0.06 * Math.sin(t * 47))), q.flame * (0.85 + 0.25 * h)); } }
      bubble.visible = P === 'bubble'; if (bubble.visible) { bubble.position.set(o.x, o.y, o.z); bubble.scale.setScalar(o.scale * 0.21 * (1 + 0.03 * Math.sin(t * 7))); }
      jet.visible = P === 'spout'; if (jet.visible) { const y = floorAt(place, o.x, o.z) - 0.5; jet.position.set(o.x - Math.cos(o.yaw) * 0.6, y, o.z - Math.sin(o.yaw) * 0.6); jet.scale.set(1, Math.max(0.1, (o.y - 0.4 - y) * Math.min(1, run.pow.t * 4)), 1); }
      rotor.visible = P === 'hover' && !wearing.startsWith('copter'); if (rotor.visible) { rotor.position.set(0, 0, (o.back || 2) + 3.5); rotor.scale.setScalar(0.8); rotor.rotation.z = t * 24; }
      lifter.visible = P === 'balloon'; if (lifter.visible) { lifter.position.set(0, -2, 2); lifter.scale.setScalar(1.7); lifter.rotation.set(0.3, Math.sin(t * 2) * 0.12, 0); }
      const often = n => Math.floor(n * Math.min(5, dt * 60) + Math.random()), local = (x, y, z) => V.set(x, y, z).applyMatrix4(o.matrix);
      if (run && o.moving && (run.puffing > 0 || P === 'rocket' || P === 'fire' || P === 'zoom' || P === 'lift' || P === 'rise' || (P === 'turbo' && run.pow.t % 1.2 < 0.6))) { for (const f of (fires.length ? fires : [[0, o.tail, 0]])) { const q = local(...f), back = -run.speed * 0.35; burst('dot', q.x, q.y, q.z, often(P ? 1.4 : 1.2), { fast: P ? 0.9 : 1.4, up: 0.2, fall: -0.6, life: P ? 0.8 : 0.55, size: P ? 1.5 : 1.25, hot: !!P && !['zoom', 'gust'].includes(P), color: [0.97, 0.96, 0.95], vx: Math.cos(run.yaw) * run.speed * 0.12, vz: Math.sin(run.yaw) * run.speed * 0.12 }); } }
      if (P === 'fire') { const q = local(0, 24, 0); burst('dot', q.x, q.y, q.z, often(2), { fast: 2, up: 0, fall: -1, life: 0.5, size: 3, color: pickOf([[1, 0.75, 0.3], [1, 0.5, 0.2]]), vx: Math.cos(run.yaw) * run.speed * 1.6, vz: Math.sin(run.yaw) * run.speed * 1.6 }); }
      const fwd = (d, side = 0, up = 0) => [o.x + Math.cos(o.yaw) * d - Math.sin(o.yaw) * side, o.y + up, o.z + Math.sin(o.yaw) * d + Math.cos(o.yaw) * side], some = () => Math.random() * 2 - 1, along = k => ({ vx: Math.cos(o.yaw) * run.speed * k, vz: Math.sin(o.yaw) * run.speed * k });
      if (run && o.moving && P) {
        if (P === 'gust') { burst('bit', ...fwd(-9, some() * 5, some() * 3), often(1), { fast: 0.6, up: 0.4, fall: 0.6, life: 0.9, size: 1.3, color: [1, 1, 1], ...along(1.7) }); burst('leaf', ...fwd(-9, some() * 6, some() * 3), often(0.4), { fast: 1.5, up: 1, fall: 1, life: 1.2, size: 1.3, color: pickOf([[0.6, 0.75, 0.35], [0.95, 0.7, 0.3]]), ...along(1.5) }); }
        if (P === 'spout') burst('dot', ...fwd(-0.5, some(), -1.2), often(4), { fast: 2.2, up: -10, fall: 14, life: 0.8, size: 1.3, color: pickOf([[0.72, 0.9, 1], [0.9, 0.97, 1], [0.5, 0.78, 0.95]]), ...along(0.6) });
        if (P === 'leap') burst('dot', ...fwd(-1), often(2), { fast: 2.5, up: 1, fall: 9, life: 0.6, size: 1.5, color: pickOf([[0.72, 0.9, 1], [0.92, 0.98, 1]]), ...along(0.4) });
        if (P === 'soar' || run.warm > 0.4) burst('dot', ...fwd(some() * 3, some() * 3, -2), often(1), { fast: 0.5, up: 8, fall: 0, life: 0.8, size: 1, color: [1, 0.93, 0.68], ...along(0.9) });
        if (P === 'magic') burst('spark', ...fwd(-1, some() * 1.5, some() * 0.6), often(1), { fast: 0.8, up: 0.3, fall: 1, life: 1.2, size: 1.6, color: pickOf([[1, 0.85, 0.4], [0.85, 0.6, 1], [0.6, 0.9, 1]]) });
        if (P === 'drift') burst('flower', ...fwd(-1, some() * 2, 0.3), often(0.4), { fast: 0.7, up: 0.4, fall: 0.8, life: 1.6, size: 0.5, color: pickOf([[1, 0.75, 0.82], [1, 0.95, 0.9]]) });
        if (P === 'rise') burst('dot', ...fwd(-0.5, some() * 1.6, some() * 0.6), often(2), { fast: 1.5, up: -2, fall: -3, life: 0.6, size: 2, color: pickOf([[1, 0.72, 0.28], [1, 0.45, 0.18], [1, 0.88, 0.5]]), ...along(0.5) });
      }
      friends.count = 0; if (P === 'flock') for (let i = 0; i < 4; i++) { const a = t * 1.1 + i * 1.57, side = Math.cos(a) * 3.8, lag = 2 + Math.sin(a * 1.3) * 2; put(friends, o.x - Math.cos(o.yaw) * lag - Math.sin(o.yaw) * side, o.y + 0.6 + Math.sin(a * 1.7) * 1.4, o.z - Math.sin(o.yaw) * lag + Math.cos(o.yaw) * side, -o.yaw, 0.9, null, Math.cos(a) * 0.4); } sent(friends);
      const size = o.half * o.scale * 0.01, back = local(0, o.tail * 0.9, 0); trail(P === 'rainbow' ? 'rainbow' : o.trail, back.x, back.y, back.z, o.yaw, o.roll, size, dt, o.moving);

      // things to fly into
      coins.count = frames.count = shrooms.count = party.count = stars.count = gifts.count = flags.count = 0; for (const n in medals) medals[n].count = 0; lure.visible = false;
      motes.count = 0; if (!run) for (const m of warmth) m.visible = false;
      if (run) {
        for (const k of run.coins) { if (k.got >= 1) continue; const u = k.got; put(coins, mix(k.x, run.x, u), mix(k.y, run.y, u), mix(k.z, run.z, u), t * 2.6 + k.x * 0.3, 1.15 * (1 - u * u)); }
        const next = Game.target(run); for (const f of run.frames) { if (f.got >= 1 || (f.missed && f.got >= 0.99)) continue; const u = f.got, big = 1 + u * 0.7 + (f === next ? 0.035 * Math.sin(t * 5) : 0), v = f === next ? 1.12 : 1, gold = f.row ? [1.3 * v, 1.05 * v, 0.5 * v] : [v, v, v]; put(frames, f.x, f.y, f.z, -f.yaw, u ? [big * (1 - u), big * (1 - u * u), big * (1 - u * u)] : big, gold, Math.sin(t * 0.9 + f.x) * 0.06 + u * 2.2); }
        let w = 0; for (const m of warmth) m.visible = false;
        for (const k of run.toys) { if (k.kind === 'warm') { if (w < warmth.length && Math.hypot(k.x - o.x, k.z - o.z) < 230) { const m = warmth[w++]; m.visible = true; m.position.set(k.x, k.y - 1, k.z); m.rotation.y = t * 0.12; m.scale.set(k.R, k.tall, k.R); } } else if (k.kind === 'shroom') { const q = k.got && k.hit ? Math.sin(Math.min(1, k.got) * 18) * 0.3 * (1 - k.got) : 0; put(shrooms, k.x, k.y - 0.1, k.z, k.x, [1.2 * (1 + q * 0.5), 1.2 * (1 - q), 1.2 * (1 + q * 0.5)]); } else if (k.got) continue; else if (k.kind === 'gift') put(gifts, k.x, k.y + Math.sin(t * 1.1 + k.x) * 0.4, k.z, k.x + Math.sin(t * 0.8) * 0.3, 1.35, null, Math.sin(t * 1.5 + k.x) * 0.13); else if (k.kind === 'star') put(stars, k.x, k.y + Math.sin(t * 2 + k.x) * 0.25, k.z, t * 1.8, 1.1); else put(party, k.x, k.y + Math.sin(t * 1.3 + k.x) * 0.3, k.z, k.x + Math.sin(t * 0.7) * 0.2, 1.35); }
      }
      // a line of flags at your best, and the next plane waiting at its mark
      if (run) for (const m of run.marks) { const x = run.x0 + m.at, d = x - run.x; if (d > 330 || d < -30) continue; const gold = m.id !== 'best', c = gold ? [1, 0.74, 0.18] : [0.32, 0.62, 1]; for (let i = -7; i <= 7; i++) { const z = (Math.round(run.z / 7) + i) * 7; put(flags, x, floorAt(place, x, z) - 0.1, z, Math.sin(t * 2 + z) * 0.25 + 0.5, 2.3, c); }
        if (medals[m.id] && !m.hit) put(medals[m.id], x, Math.max(floorAt(place, x, run.z) + 9, run.y + 4.5) + Math.sin(t * 2) * 0.5, run.z, t * 1.7, 2);
        if (gold && !m.hit && Models.PLANES[m.id]) { lure.visible = true; const fine = Models.ready(m.id); if (lure.userData.id !== m.id + fine) { lure.userData.id = m.id + fine; lure.geometry = fine ? Models.plane(m.id) : Models.plain(m.id); lure.clear(); Models.turning(m.id).forEach((q, i) => { const w = new THREE.Mesh(Models.turner(m.id, i), thingMat); w.position.set(...q.at); w.frustumCulled = false; lure.add(w); }); } const a = t * 1.3, k = 0.24, y = Math.max(floorAt(place, x, run.z) + 8, Math.min(run.y + 1, floorAt(place, x, run.z) + 46)) + Math.sin(t * 2) * 0.5; lure.matrix.makeBasis(X.set(-Math.sin(a), 0, Math.cos(a)), Y.set(Math.cos(a), 0, Math.sin(a)), Z.set(0, 1, 0)).scale(V.set(k, k, k)).setPosition(x, y, run.z); lure.matrixWorldNeedsUpdate = true; if (Math.random() < dt * 14) burst('spark', x + Math.random() * 6 - 3, y + Math.random() * 6 - 3, run.z + Math.random() * 8 - 4, 1, { fast: 0.6, up: 0.5, fall: 0.4, life: 1, size: 2, color: [1, 0.86, 0.4] }); } }
      for (const m of [coins, frames, shrooms, party, stars, gifts, flags, ...Object.values(medals)]) sent(m);
      sails.count = 0; for (const k of near) if (k.kind === 'windmill') { const c = Math.cos(k.turn), s = Math.sin(k.turn); D.position.set(k.x + c * 3.1, k.y + 8.6, k.z - s * 3.1); D.rotation.set(0, k.turn, 0); D.scale.setScalar(1); D.rotateX(t * 0.7); D.updateMatrix(); if (sails.count < 14) sails.setMatrixAt(sails.count++, D.matrix); } sent(sails);
      birds.count = 0; const G = run && run.bird; if (G) { // the golden bird, or a shooting star where there is no air to flap in
        const face = Math.atan2(G.z - (G.pz === undefined ? G.z : G.pz), G.x - (G.px === undefined ? G.x - 1 : G.px)); if (dt > 0) { G.face = G.face === undefined ? face : G.face + Math.atan2(Math.sin(face - G.face), Math.cos(face - G.face)) * Math.min(1, dt * 6); G.px = G.x; G.pz = G.z; G.left = (G.left || 0) - dt; }
        if (place.id === 'moon') put(stars, G.x, G.y, G.z, t * 6, 1.3, [1.5, 1.25, 0.6]); else put(birds, G.x, G.y, G.z, -(G.face || 0), 2.7, [1.9, 1.3, 0.3]);
        if (G.left <= 0) { G.left = 0.035; burst('spark', G.x, G.y, G.z, 1, { color: [1, 0.8, 0.3], life: 0.9, fast: 1.4, up: 0.3, fall: 1, size: 1.5, vx: Math.cos(run.yaw) * run.speed * 0.72, vz: Math.sin(run.yaw) * run.speed * 0.72 }); } }
      if (place.id !== 'moon') for (let i = 0; i < 9; i++) { const g = i < 5 ? 0 : 1, a = t * (0.05 + g * 0.02) + g * 2.4, R = 46 + g * 22, s = (i - (g ? 7 : 2)) * 2.6, cx = Math.round(o.x / 90) * 90, cz = Math.round(o.z / 90) * 90; put(birds, cx + Math.cos(a) * (R + Math.abs(s)) - Math.sin(a) * s, 26 + g * 9 + Math.sin(t + i) * 0.7, cz + Math.sin(a) * (R + Math.abs(s)) + Math.cos(a) * s, -a - 1.571, 1.2); }
      for (const m of warmth) if (m.visible) { // birds know where the warm air is
        const { x, y, z } = m.position; if (place.id !== 'moon') for (let i = 0; i < 4; i++) { const a = t * (0.7 - i * 0.06) + i * 1.7 + x, R = 5 + i * 1.5; put(birds, x + Math.cos(a) * R, y + 34 + i * 6 + Math.sin(t * 0.6 + i) * 1.5, z + Math.sin(a) * R, -a - 1.571, 1.15, null, 0.35); }
        for (let i = 0; i < 22; i++) { const h = (hash(i, 3) + t * (0.05 + 0.05 * hash(i, 4))) % 1, a = i * 2.4 + t * 0.7, R = 11 * (0.3 + 0.65 * hash(i, 5)); put(motes, x + Math.cos(a) * R, y + h * 58, z + Math.sin(a) * R, 0, 1.5 * Math.sin(h * 3.14), [1, 0.96, 0.8]); } }
      sent(birds);
      { const [c, k, n] = MOTE[place.id], B = 46, C0 = cam.position, fall = { snow: 1.6, blossom: 1.1 }[place.id] || -0.25, turn = place.id === 'blossom'; for (let i = 0; i < n * thrift; i++) { const f = (v, p, d) => p + ((((v * B + d - p) % B) + B) % B) - B / 2, x = f(hash(i, 31), C0.x, Math.sin(t * 0.3 + i) * 1.5), y = f(hash(i, 32), C0.y, -t * fall * (0.6 + hash(i, 34))), z = f(hash(i, 33), C0.z, Math.cos(t * 0.25 + i) * 1.5), d = Math.hypot(x - C0.x, y - C0.y, z - C0.z); if (d > 5 && d < 23 && y > 0) put(motes, x, y, z, turn ? i + t : 0, k * Math.min(1, (23 - d) / 6, (d - 5) / 3), c, turn ? Math.sin(t * 1.7 + i) * 0.9 : 0, turn ? t * (1 + hash(i, 35)) + i : 0); } } sent(motes);

      // flowers and bits
      flowers.count = 0; for (const b of blooms) { b.t += dt; const u = clamp(b.t * 2.6, 0, 1); if (u > 0) put(flowers, b.x, b.y, b.z, b.a, b.s * (u < 1 ? 1.15 * Math.sin(u * 1.75) : 1), b.c); } sent(flowers);
      for (const m of Object.values(bitMesh)) m.count = 0; soft.count = 0;
      bits = bits.filter(b => (b.t += dt) < b.life); for (const b of bits) { b.vy -= b.fall * dt; const s = 1 - dt * 1.2; b.vx *= s; b.vz *= s; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const u = b.t / b.life; if (b.kind === 'dot') { if (soft.count < SOFT) { faint.setXY(soft.count, (b.hot ? mix(0.85, 0.42, smoothstep(0, 0.3, u)) : 0.5) * Math.min(1, b.t * 20) * (1 - u) ** 1.4, b.a * 0.16); const h = b.hot ? smoothstep(0.02, 0.3, u) : 1, k = b.color; put(soft, b.x, b.y, b.z, 0, b.size * (b.hot ? 0.17 : 0.2) * (1 + 1.7 * Math.sqrt(u)), h < 1 ? [mix(1.5, k[0], h), mix(0.72, k[1], h), mix(0.22, k[2], h)] : k); } continue; } put(bitMesh[b.kind], b.x, b.y, b.z, b.a + b.t * b.w, Math.max(0.001, b.size * (1 - u * u) * clamp((Math.hypot(b.x - cam.position.x, b.y - cam.position.y, b.z - cam.position.z) - 1.5) / 6, 0, 1)), b.color, b.kind === 'heart' ? 0 : b.t * b.w); } for (const m of Object.values(bitMesh)) sent(m); faint.needsUpdate = true; sent(soft);

      // slingshot bands run from the pencil tips to the plane until it leaves
      const H = Game.home(place), seen = Math.hypot(o.x - H.x, o.z - H.z) < 260; sling.visible = seen; for (const [i, m] of bands.entries()) { m.visible = seen; const tip = X.set(H.x, H.y + 5.2, H.z + (i ? 1.9 : -1.9)); if (o.pull) stretch(m, tip, Z.copy(local(0, o.tail * 0.5, -1))); else stretch(m, tip, Z.set(H.x - 0.6 + Math.sin(t * 22) * 0.5 * Math.exp(-(o.since || 9) * 2.4), H.y + 5.0, H.z)); }
      renderer.shadowMap.needsUpdate = U.soft.value > 0;
    }

    /* Slow machines get less to draw. */
    let eased = 0;
    function ease() { eased++; if (eased === 1) { U.reach.value = 210; rays.shadow.mapSize.setScalar(1024); if (rays.shadow.map) { rays.shadow.map.dispose(); rays.shadow.map = null; } } if (eased === 2) { thrift = 0.55; U.reach.value = 175; } if (eased === 3) { U.soft.value = 0; thrift = 0.35; } at.x = 1e9; }

    /* ---- small pictures for the menus ---- test/pictures.js saves them in img/ ---- */
    const pics = new Map(), shop = new THREE.Scene(), lens = new THREE.PerspectiveCamera(26, 4 / 3, 0.1, 400), STUDIO = { ...U, eye: { value: new THREE.Vector3() }, sunAt: { value: new THREE.Vector3() }, light: { value: hex('#fff2dc') }, shade: { value: hex('#8c9cc4') }, skyTop: { value: hex('#6aa6e0') }, skyLow: { value: hex('#e8f2fa') }, bounce: { value: new THREE.Vector3(0.6, 0.66, 0.75) }, glow: { value: 0 }, grain: { value: 0.2 } },
      model = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: STUDIO, vertexShader: 'attribute vec4 tint, skin; varying vec4 c, s; varying vec3 n, p, o; void main() { c = tint; s = skin; o = position; n = normalize(mat3(modelMatrix) * normal); p = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }', fragmentShader: `varying vec4 c, s; varying vec3 n, p, o; uniform sampler2D nz; uniform float grain; ${SKY} ${LIT} void main() { vec3 q = normalize(n), v = normalize(eye - p); if (dot(q, v) < 0.0 && s.z < 0.65) q = -q; float g = texture2D(nz, vec2(o.x + o.z * 0.71, o.y + o.z * 0.43) * grain).g - 0.5; vec3 k = paint(c.rgb * (1.0 + g * 0.16 * (1.0 - s.y * 0.7)), q, v, 1.0, s); gl_FragColor = vec4(mix(k, c.rgb * 1.05, c.a * 0.6), 1.0); }` })); shop.add(model);
    /* names like 'spot:cow', 'plane:jet', 'plane:jet:gold' or 'gear:clip' */
    function pictures(names) {
      const todo = names.filter(n => !pics.has(n));
      if (todo.length) { const was = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setPixelRatio(1); renderer.setSize(360, 270, false); renderer.setClearColor(0, 0);
        for (const n of todo) { const [kind, id, coat] = n.split(':'), paper = kind !== 'spot'; model.geometry = kind === 'spot' ? Models.world(id) : kind === 'plane' ? Models.plane(id, coat) : Models.gear(id, { nose: 14, tail: -14, half: 6, back: 2, keel: -3 }); const stand = kind === 'gear' && Models.GEAR[id].stand, pose = kind === 'gear' && Models.GEAR[id].pose; model.rotation.set(paper && !stand ? -Math.PI / 2 : 0, stand && id !== 'charm' ? Math.PI + 0.5 : 0, paper && !stand ? pose || -0.6 : 0); model.updateMatrixWorld(); model.clear(); if (kind === 'plane') Models.turning(id).forEach((q, i) => { const w = new THREE.Mesh(Models.turner(id, i, coat), model.material); w.position.set(...q.at); model.add(w); }); model.updateMatrixWorld(true); const g = model.geometry; g.computeBoundingSphere(); const b = g.boundingSphere, c = V.copy(b.center).applyMatrix4(model.matrixWorld), q = X.set(kind === 'plane' ? 0.35 : 0.78, kind === 'plane' ? 0.62 : 0.34, 0.8).normalize(); STUDIO.grain.value = paper ? 0.03 : 0.22; const D0 = b.radius * 6; lens.position.copy(c).addScaledVector(q, D0); lens.lookAt(c); STUDIO.eye.value.copy(lens.position); STUDIO.sunAt.value.set(-0.25, 0.8, 0.62).normalize(); lens.near = b.radius; lens.far = b.radius * 12; lens.zoom = 1; lens.clearViewOffset(); lens.updateProjectionMatrix(); lens.updateMatrixWorld();
          // fill the picture: measure what shows, then crop to it
          let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [at0, M] of [[g.attributes.position, model], ...model.children.map(w => [w.geometry.attributes.position, w])]) for (let i = 0; i < at0.count; i++) { Y.fromBufferAttribute(at0, i).applyMatrix4(M.matrixWorld).project(lens); x0 = Math.min(x0, Y.x); x1 = Math.max(x1, Y.x); y0 = Math.min(y0, Y.y); y1 = Math.max(y1, Y.y); }
          const z = Math.max(x1 - x0, y1 - y0) / 2 * 1.08; lens.setViewOffset(360, 270, ((x0 + x1) / 2 - z + 1) * 180, (1 - (y0 + y1) / 2 - z) * 135, 360 * z, 270 * z); renderer.render(shop, lens); pics.set(n, renderer.domElement.toDataURL('image/webp', 0.86)); }
        renderer.toneMapping = was; pictures.dirty = true; }
      return names.map(n => pics.get(n));
    }

    return { kinds: id => PLANTS[id].big.map(b => b[0]), scene, set, hour, frame, burst, bloom, inTree, nearTree, dressPlane, pictures, ease, SKIES, hull, get place() { return place; } };
  };
})(this);
