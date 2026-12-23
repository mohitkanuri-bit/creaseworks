/* How each plane moves in the air. Nothing here changes where a plane goes,
 * only how it looks on the way: birds flap to climb and hold still to glide,
 * fish swim, cloth ripples, and stiff planes move their flaps and tails.
 * Every number is eased, so nothing ever jumps from one frame to the next. */
(function (root) {
  const { sin, min, max, abs, exp } = Math, clamp = (v, a, b) => max(a, min(b, v)), TAU = Math.PI * 2;
  /* arm: how far out the wings start. aft: the tail is behind this and does not flap. rate: flaps, in turns a second.
   * amp: how wide a flap is. flex: how much the wings bend when pulling hard. swim: [sideways, up and down, ripples].
   * make: what the skin looks like up close. 1 painted metal, 2 feathers, 3 scales, 4 cloth, 5 wet skin, 6 a round metal hull. */
  const MOVES = {
    duck: { kind: 'bird', arm: 3.8, aft: -8, rate: 2.0, amp: 0.42 }, toucan: { kind: 'bird', arm: 2.6, aft: -7, rate: 1.7, amp: 0.62, make: 2 }, owl: { kind: 'bird', arm: 3, aft: -7, rate: 1.35, amp: 0.62, make: 2 },
    crane: { kind: 'bird', arm: 0.9, aft: -7, rate: 1.1, amp: 0.42 }, bat: { kind: 'bird', arm: 3.4, aft: -6, rate: 1.9, amp: 0.62, make: 5 }, ptero: { kind: 'bird', arm: 2.6, aft: -8, rate: 1.0, amp: 0.46, make: 5 },
    phoenix: { kind: 'bird', arm: 2.6, aft: -6, rate: 1.15, amp: 0.55, make: 2, swim: [0.5, 0.6, 0.16] }, unicorn: { kind: 'bird', arm: 2.4, aft: -7, rate: 1.25, amp: 0.55, make: 2, swim: [0.5, 0.3, 0.16] }, dragon: { kind: 'bird', arm: 3, aft: -8, rate: 1.0, amp: 0.5, make: 3, swim: [1.3, 0.5, 0.17] },
    butterfly: { kind: 'bird', arm: 0.8, aft: -99, rate: 1.7, amp: 0.75, lag: 0.5 }, bee: { kind: 'buzz', arm: 3, aft: -99, rate: 11, amp: 0.34, over: 4.2 }, ladybug: { kind: 'buzz', arm: 5.7, aft: -99, rate: 11, amp: 0.34, over: 2 },
    shark: { kind: 'swim', arm: 3.6, aft: -7, rate: 0.75, amp: 0.1, swim: [2.4, 0, 0.13], make: 5 }, fish: { kind: 'swim', arm: 2.6, aft: -8, rate: 1.3, amp: 0.13, swim: [2.2, 0, 0.16], make: 3 }, cloudwhale: { kind: 'swim', arm: 5.6, aft: -7, rate: 0.42, amp: 0.2, swim: [0, 2.3, 0.1] },
    kite: { kind: 'cloth', arm: 1, aft: -14, rate: 1.5, amp: 0.05, swim: [1.9, 1.5, 0.34], tail: -13, make: 4 }, carpet: { kind: 'cloth', arm: 0.5, aft: -99, rate: 1.0, amp: 0.09, swim: [0, 1.15, 0.36], all: 1, make: 4 },
    biplane: { kind: 'stiff', arm: 1.6, flex: 0.012, hinge: -11, make: 1, tint: '#7a5a3c' }, seaplane: { kind: 'stiff', arm: 2, flex: 0.03, hinge: -12.6, make: 1, tint: '#39404c' }, jet: { kind: 'stiff', arm: 2, flex: 0.02, hinge: -10.5, inner: 2.7, make: 1, jets: [[1.35, -13.4, -0.2, 0.82], [-1.35, -13.4, -0.2, 0.82]] },
    shuttle: { kind: 'stiff', arm: 2.4, flex: 0.01, hinge: -11.5, inner: 3.2, make: 1, jets: [[1.45, -15.8, 0.9, 1.1], [-1.45, -15.8, 0.9, 1.1], [0, -15.8, -1.1, 1.1]] }, robot: { kind: 'stiff', arm: 4, flex: 0, hinge: -99, make: 1, jets: [[2, -14.8, -0.3, 1.0], [-2, -14.8, -0.3, 1.0]] },
    airship: { kind: 'stiff', arm: 9, flex: 0, hinge: -13.5, make: 4, tint: '#a5713f' }, copter: { kind: 'stiff', arm: 9, flex: 0, hinge: -99, make: 1, tint: '#4a525f' }, ufo: { kind: 'stiff', arm: 13, flex: 0, hinge: -99, make: 6 }, pirate: { kind: 'stiff', arm: 9, flex: 0, hinge: -99, rock: 1 },
  };

  /* The bending, in model units: x is right, y forward, z up. */
  const BEND = `uniform vec4 uWing, uRear, uWave, uBody, uMore, uLast;
    vec3 bendy(vec3 p) {
      float s = p.x < 0.0 ? -1.0 : 1.0, a = abs(p.x), o = max(a - uBody.x, 0.0), u = min(o / max(uBody.y - uBody.x, 0.1), 1.2), on = smoothstep(uBody.z, uBody.z + 2.5, p.y) * smoothstep(uLast.x - 0.6, uLast.x, p.z), back = max(uBody.w - p.y, 0.0) * smoothstep(uMore.x - 0.3, uMore.x + 0.3, a);
      p.z += uRear.x * back; p.x += uRear.y * back;
      float A = (mix(uWing.x, uWing.y, u) + uRear.w * u) * on;
      p.z -= s * u * on * (uWing.z * (p.y - 1.0) + uWing.w * min(p.y - uLast.y, 0.0));
      p.x -= s * o * (1.0 - cos(A)); p.z += o * sin(A);
      float w = clamp((uMore.y - p.y) / max(uMore.y - uMore.z, 0.1), 0.0, 1.3), t = uWave.x - (uMore.y - p.y) * uWave.w + a * 0.12 * uMore.w; w = mix(w * w, 0.55 + 0.45 * w, uMore.w);
      p.x += sin(t) * uWave.y * w; p.z += sin(t) * uWave.z * w + uRear.z; return p;
    }
    void bend(inout vec3 p, inout vec3 n) { vec3 a = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), b = cross(n, a), q = bendy(p); n = normalize(cross(bendy(p + a * 0.12) - q, bendy(p + b * 0.12) - q)); p = q; }`;

  /* What the skin looks like up close. It fades out before it gets too fine to draw. */
  const SKIN = `uniform float make; uniform vec2 seams;
    float groove(float v, float every, float wide) { float f = v / every, d = (0.5 - abs(fract(f) - 0.5)) * every, w = fwidth(v); return (1.0 - smoothstep(wide, wide + w * 1.2, d)) * (1.0 - smoothstep(every * 0.12, every * 0.4, w)); }
    vec3 closeup(vec3 c, vec3 o, inout vec3 n, inout vec4 s, vec3 flatN) {
      float fine = 1.0 - smoothstep(0.12, 0.5, fwidth(o.x) + fwidth(o.y) + fwidth(o.z));
      if (make < 0.5) return c;
      if (make < 1.5) { // sheet metal: seams, rivets beside them, and a little grime behind each seam
        float wing = step(seams.x, abs(o.x)), top = step(0.55, abs(flatN.z)); float a = groove(o.y + 1.3, 4.1, 0.05), b = groove(abs(o.x) - seams.x, 3.3, 0.05) * wing * top, m = max(a * (1.0 - wing * top), b);
        float along = mix(o.x + o.z, o.y, wing * top), across = mix(o.y + 1.3, abs(o.x) - seams.x, wing * top), every = mix(4.1, 3.3, wing * top), off = (0.5 - abs(fract(across / every) - 0.5)) * every; float rivet = smoothstep(0.11, 0.06, length(vec2(off - 0.32, (fract(along / 0.75) - 0.5) * 0.75))) * fine;
        float grime = texture2D(nz, vec2(o.x * 0.05 + o.z * 0.03, o.y * 0.016)).r - 0.5; s.y = clamp(s.y + 0.16 - grime * 0.3, 0.0, 1.0); return c * (1.0 - 0.34 * m) * (1.0 - 0.2 * rivet) * (1.0 + grime * 0.14); }
      if (make < 2.5) { // feathers: soft streaks that run backwards
        float a = texture2D(nz, vec2(o.x * 0.085, o.y * 0.012 + o.z * 0.03)).g - 0.5, b = texture2D(nz, vec2(o.x * 0.32 + o.y * 0.04, o.y * 0.05)).b - 0.5; n = normalize(n + vec3(a * 0.5 + b * 0.35, 0.0, 0.0) * fine); return c * (1.0 + a * 0.34 + b * 0.22 * fine); }
      if (make < 3.5) { // scales, laid like roof tiles
        vec2 v = vec2(o.x + o.z * 0.85 * sign(o.x), o.y) * 0.95; v.x += 0.5 * mod(floor(v.y), 2.0); vec2 f = fract(v) - vec2(0.5, 1.0); float d = length(f * vec2(1.0, 0.92)), body = 1.0 - smoothstep(seams.x - 0.5, seams.x + 0.3, abs(o.x)), k = smoothstep(0.42, 0.56, d) * (1.0 - smoothstep(0.9, 1.0, d)) * fine * body; s.y = clamp(s.y + 0.12, 0.0, 1.0); float vein = texture2D(nz, vec2(o.x * 0.02, o.y * 0.09)).g - 0.5; return c * (1.0 + 0.10 * fine * body - 0.26 * k + vein * 0.24 * (1.0 - body)); }
      if (make < 4.5) { // cloth: a woven look, and soft folds
        float a = texture2D(nz, o.xy * 0.035).r - 0.5, w = sin(o.x * 16.0) * sin(o.y * 16.0) * (1.0 - smoothstep(0.03, 0.12, fwidth(o.x) + fwidth(o.y))); return c * (1.0 + a * 0.16 + w * 0.05); }
      if (make > 5.5) { // a round hull: rings, and seams that run out from the middle
        float r = length(o.xy), g = groove(r + 0.6, 4.3, 0.05), t = atan(o.y, o.x) * 16.0 / 6.2832, d = (0.5 - abs(fract(t) - 0.5)) * 6.2832 / 16.0 * r, m = max(g, (1.0 - smoothstep(0.05, 0.05 + fwidth(r) * 1.4, d)) * step(3.7, r)) * step(0.35, abs(flatN.z)); s.y = clamp(s.y + 0.18, 0.0, 1.0); return c * (1.0 - 0.3 * m * fine); }
      float a = texture2D(nz, vec2(o.x + o.z, o.y) * 0.045).r - 0.5, b = texture2D(nz, vec2(o.x - o.z, o.y) * 0.16).g - 0.5; s.y = clamp(s.y + 0.22 + b * 0.3, 0.0, 1.0); n = normalize(n + vec3(b, a, 0.0) * 0.12 * fine); return c * (1.0 + a * 0.20 + b * 0.10); // wet skin: faint mottling and a shine
    }`;

  /* One plane's movement. set() when the plane changes, tick() once a frame. */
  root.Alive = { MOVES, BEND, SKIN, make() {
    const V = () => ({ value: new THREE.Vector4() }), u = { uWing: V(), uRear: V(), uWave: V(), uBody: V(), uMore: V(), uLast: V(), make: { value: 0 }, seams: { value: new THREE.Vector2(2, 0) } };
    let M = null, D = null, now = null; const fresh = () => ({ beat: 0, wave: 0, work: 0.3, load: 0, roll: 0, pitch: 0, rest: 0, spin: 0, turn: 0, flame: 0, idle: 0, speed: 12 });
    return { u, get turned() { return now ? now.turn : 0; }, get spin() { return now ? now.spin : 0; }, get flame() { return now ? now.flame : 0; }, get move() { return M; }, get state() { return now; },
      set(id, dims) { M = MOVES[id] ? { rate: 0, amp: 0, ...MOVES[id] } : null; D = dims; now = fresh(); u.make.value = M && M.make || 0; if (!M) return; u.uBody.value.set(M.arm, D.half, M.aft === undefined ? -99 : M.aft, M.hinge !== undefined ? M.hinge : max(M.aft, D.tail + 5)); u.uMore.value.set(M.inner === undefined ? -1 : M.inner, M.tail || (M.swim && !M.all ? 1 : D.nose), D.tail, M.all || 0); u.uLast.value.set(M.over === undefined ? -99 : M.over, -4.5, 0, 0); u.seams.value.set(M.arm, 0); },
      /* q: air (is it flying), load (how hard it pulls, 0 is level), x and y (the hands), climb, push (0 to 1), slow (0 to 1), tired (0 to 1), speed */
      tick(dt, q) {
        if (!now) return; const S = now, k = r => 1 - exp(-dt * r), want = q.air ? (q.still ? 0 : 1.5 + 0.9 * q.push) : 0.75; S.spin += (want - S.spin) * k(want > S.spin ? 3 : 0.9); S.turn = (S.turn + dt * S.spin) % 1e4; S.flame += ((q.air && !q.still ? 0.28 + 0.72 * q.push : 0) - S.flame) * k(8);
        if (!M) return; S.load += (clamp(q.load, -0.8, 1.6) - S.load) * k(7); S.roll += (q.x - S.roll) * k(9); S.pitch += (q.y - S.pitch) * k(8); S.speed += (q.speed - S.speed) * k(3);
        S.idle += dt; const beatNow = q.air ? (S.idle % 5.2 < 1.5 ? 0.42 : 0) : 0.3; // now and then a few easy flaps
        const work = q.still ? 0 : max(beatNow, q.push, q.slow * 0.95, clamp((q.climb - 0.06) * 2.6, 0, 0.9)); S.work += (work - S.work) * k(work > S.work ? 5 : 2.2);
        const busy = M.kind === 'buzz' ? 0.75 + 0.25 * S.work : S.work; S.beat = (S.beat + dt * TAU * M.rate * (M.kind === 'buzz' ? 1 : 0.62 + 0.5 * busy)) % TAU; S.wave = (S.wave + dt * TAU * (M.kind === 'bird' ? 0.55 : M.rate) * (0.7 + 0.6 * S.work + 0.012 * S.speed)) % TAU;
        const amp = M.amp * (M.kind === 'bird' ? busy : M.kind === 'buzz' ? busy : 0.5 + 0.5 * S.work), lag = M.lag || 0.95, wing = t => sin(t + 0.32 * sin(t)); // down quickly, up slowly
        const rest = M.kind === 'bird' ? 0.05 + 0.07 * S.load - 0.08 * q.tired : M.kind === 'swim' ? 0.04 * S.load : 0, tip = M.kind === 'buzz' ? 0.2 : lag;
        u.uWing.value.set(rest + amp * wing(S.beat), rest * 1.6 + amp * 1.18 * wing(S.beat - tip), (M.kind === 'stiff' ? 0.004 : 0.03) * S.roll, M.kind === 'stiff' ? 0.2 * S.roll : 0);
        const tail = M.kind === 'stiff' ? 0.2 : M.kind === 'bird' ? 0.09 : 0.05; u.uRear.value.set(tail * (0.9 * S.pitch + 0.15 * S.load), tail * 0.55 * S.roll, M.kind === 'bird' ? -amp * wing(S.beat - 0.35) * 1.5 : 0, (M.flex === undefined ? 0.07 : M.flex * 2.2) * S.load + (M.kind === 'stiff' ? (M.flex || 0) * (1 - q.tired) : 0));
        const w = M.swim || [0, 0, 0], e = M.kind === 'cloth' ? 0.5 + 0.02 * S.speed : 0.45 + 0.55 * S.work; u.uWave.value.set(S.wave, w[0] * e, w[1] * e, w[2]);
      } };
  } };
})(typeof window === 'undefined' ? globalThis : window);
