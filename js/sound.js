/* All the game's sounds are made here, so there are no files to load.
 * Nothing plays until the first click, and one button turns it all off. */
(function (root) {
  let ac = null, out, wind, windPitch, tune, on = true, beat = 0, next = 0, mood = 0, timer = 0;
  function wake() {
    if (!on) return; if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const A = root.AudioContext || root.webkitAudioContext; if (!A) return;
    ac = new A(); out = ac.createGain(); out.gain.value = 0.5; const squash = ac.createDynamicsCompressor(); out.connect(squash); squash.connect(ac.destination);
    const n = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.96 + (Math.random() * 2 - 1) * 0.12; d[i] = b; } wake.noise = n;
    const s = ac.createBufferSource(); s.buffer = n; s.loop = true; windPitch = ac.createBiquadFilter(); windPitch.type = 'bandpass'; windPitch.frequency.value = 500; windPitch.Q.value = 0.6; wind = ac.createGain(); wind.gain.value = 0; s.connect(windPitch); windPitch.connect(wind); wind.connect(out); s.start();
    tune = ac.createGain(); tune.gain.value = 0.0001; tune.connect(out); next = ac.currentTime + 0.2; timer = setInterval(play, 120);
  }
  function tone(f, { at = 0, dur = 0.2, type = 'sine', vol = 0.2, to = 0, into = out } = {}) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(into); o.start(t); o.stop(t + dur + 0.05);
  }
  function hiss(f, to, dur, vol, q = 0.8, at = 0, into = out) { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = wake.noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b); b.connect(g); g.connect(into); s.start(t, Math.random()); s.stop(t + dur); }
  /* A slow, soft tune: four chords, notes picked at random from each. */
  const CHORDS = [[261.6, 329.6, 392, 523.3], [220, 261.6, 329.6, 440], [174.6, 220, 261.6, 349.2], [196, 246.9, 293.7, 392]];
  /* In the air the tune gets a beat, and the faster you fly the faster it goes. A rush adds a run of high notes. */
  let speed = 0, rushing = false;
  function groove(c, at, k, gap) {
    const i = beat % 8; if (i % 2 === 0) tone(118, { at, dur: 0.16, vol: 0.3 * Math.min(1, 0.5 + speed), to: 44, into: tune }); else hiss(6500, 7500, 0.05, 0.1 + 0.08 * speed, 1.2, at, tune);
    if (i === 4) hiss(1900, 1300, 0.12, 0.22, 0.7, at, tune); if (i % 2 || i === 0) tone(c[0] * k / 2, { at, dur: gap * 0.9, type: 'triangle', vol: 0.14, into: tune });
    if (rushing) for (const [j, n] of [[0, i], [0.5, i + 2]]) tone(c[n % 4] * 2 * (n % 8 > 3 ? 2 : 1), { at: at + gap * j, dur: 0.14, type: 'triangle', vol: 0.075, into: tune });
  }
  function play() {
    if (!ac || ac.state !== 'running' || !on) return;
    while (next < ac.currentTime + 0.3) { const c = CHORDS[Math.floor(beat / 8) % 4], at = next - ac.currentTime, k = mood ? 0.5 : 1; if (beat % 8 === 0) { for (const f of c.slice(0, 3)) tone(f * k / 2, { at, dur: 3.2, type: 'triangle', vol: 0.05, into: tune }); } if (Math.random() < (beat % 2 ? 0.42 : 0.7)) tone(c[Math.floor(Math.random() * 4)] * k * (Math.random() < 0.3 ? 2 : 1), { at, dur: 0.9, vol: 0.085, into: tune }); const gap = speed ? 0.27 - 0.09 * speed - (rushing ? 0.02 : 0) : mood ? 0.42 : 0.33; if (speed) groove(c, at, k, gap); beat++; next += gap; }
  }
  let run = 0, lastCoin = 0;
  const FX = {
    coin: n => { const t = ac.currentTime; run = n ? Math.min(n - 1, 10) : t - lastCoin < 0.7 ? Math.min(run + 1, 10) : 0; lastCoin = t; const f = 880 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][run] / 12); tone(f, { dur: 0.13, vol: 0.12 }); tone(f * 1.5, { at: 0.05, dur: 0.22, vol: 0.09 }); },
    frame: n => [523, 659, 784].forEach((f, i) => tone(f * 2 ** ((n || 0) * 2 / 12), { at: i * 0.07, dur: 0.4, type: 'triangle', vol: 0.17 })),
    boing: () => { tone(150, { dur: 0.42, type: 'triangle', vol: 0.32, to: 520 }); tone(300, { at: 0.05, dur: 0.3, vol: 0.12, to: 820 }); },
    pop: () => { hiss(1800, 500, 0.12, 0.6, 0.5); tone(700, { dur: 0.1, vol: 0.2, to: 200 }); FX.coin(); },
    puff: () => hiss(500, 1700, 0.35, 0.8), power: () => { [392, 523, 659, 1047].forEach((f, i) => tone(f, { at: i * 0.05, dur: 0.35, type: 'triangle', vol: 0.15 })); hiss(300, 2200, 0.7, 0.7); },
    star: () => [784, 988, 1319].forEach((f, i) => tone(f, { at: i * 0.06, dur: 0.5, vol: 0.12 })), shower: () => [0, 1, 2, 3, 4].forEach(i => tone(880 + i * 190, { at: i * 0.06, dur: 0.2, vol: 0.1 })),
    touch: () => { hiss(300, 160, 0.14, 0.7, 0.6); tone(190, { dur: 0.13, vol: 0.18, to: 110 }); }, splash: () => hiss(900, 320, 0.35, 0.8, 0.5), stop: () => tone(330, { dur: 0.4, type: 'triangle', vol: 0.13, to: 196 }),
    combo: n => { const k = 2 ** ((n || 0) * 2 / 12); [523, 659, 784, 1047].forEach((f, i) => tone(f * k, { at: i * 0.055, dur: 0.45, type: 'triangle', vol: 0.17 })); tone(131 * k, { dur: 0.5, type: 'triangle', vol: 0.26 }); hiss(1200, 5200, 0.45, 0.28); },
    gift: () => { hiss(900, 3800, 0.22, 0.5); [392, 494, 587, 784, 988, 1175].forEach((f, i) => tone(f, { at: 0.04 + i * 0.05, dur: 0.4, type: 'triangle', vol: 0.15 })); }, tick: n => tone(620 + 34 * (n || 0), { dur: 0.05, type: 'triangle', vol: 0.09 }), goal: () => [659, 880, 1319].forEach((f, i) => tone(f, { at: i * 0.08, dur: 0.45, type: 'triangle', vol: 0.15 })),
    bird: () => [1568, 1976, 1760, 2349].forEach((f, i) => tone(f, { at: i * 0.07, dur: 0.12, vol: 0.13, to: f * 1.12 })), gold: () => [784, 1175, 1568, 2349, 3136].forEach((f, i) => tone(f, { at: i * 0.05, dur: 0.5, type: 'triangle', vol: 0.14 })),
    rush: () => { tone(98, { dur: 0.5, type: 'triangle', vol: 0.32, to: 196 }); hiss(300, 5200, 0.55, 0.6); [523, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, { at: 0.08 + i * 0.045, dur: 0.4, type: 'triangle', vol: 0.15 })); }, cool: () => tone(660, { dur: 0.35, type: 'triangle', vol: 0.1, to: 392 }),
    near: () => { hiss(700, 2900, 0.2, 0.75, 0.9); tone(1175, { at: 0.06, dur: 0.18, vol: 0.09 }); }, line: () => { [659, 784, 988, 1319, 1568, 1976].forEach((f, i) => tone(f, { at: i * 0.045, dur: 0.4, type: 'triangle', vol: 0.15 })); tone(131, { dur: 0.4, type: 'triangle', vol: 0.26 }); },
    gems: () => [1568, 2093, 2637].forEach((f, i) => tone(f, { at: i * 0.04, dur: 0.35, vol: 0.06 })),
    leaves: () => hiss(2600, 1500, 0.28, 0.5, 0.7),
    spot: () => [659, 784, 988, 1319, 1568].forEach((f, i) => tone(f, { at: i * 0.09, dur: 0.6, type: 'triangle', vol: 0.13 })), win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.12, dur: 0.5, type: 'triangle', vol: 0.16 })),
    warm: () => { hiss(300, 900, 1.2, 0.25, 0.7); [392, 494, 587].forEach((f, i) => tone(f, { at: i * 0.14, dur: 0.9, vol: 0.06 })); }, skim: () => { hiss(2200, 1300, 0.4, 0.3, 0.9); tone(988, { at: 0.05, dur: 0.18, vol: 0.06 }); }, buy: () => [587, 880].forEach((f, i) => tone(f, { at: i * 0.07, dur: 0.3, type: 'triangle', vol: 0.15 })),
    click: () => tone(520, { dur: 0.07, type: 'triangle', vol: 0.12 }), no: () => tone(220, { dur: 0.16, type: 'triangle', vol: 0.14, to: 170 }), launch: () => { tone(110, { dur: 0.3, type: 'triangle', vol: 0.35, to: 60 }); hiss(400, 1900, 0.6, 0.9); },
  };
  root.Sound = {
    wake, play: (name, n) => { if (on && ac && ac.state === 'running' && FX[name]) FX[name](n); },
    fly: v => { if (ac) { const t = ac.currentTime; wind.gain.setTargetAtTime(on && v ? Math.min(0.5, v * 0.0052) : 0, t, 0.25); windPitch.frequency.setTargetAtTime(260 + v * 13, t, 0.25); } },
    drive: (v, rush) => { speed = v; rushing = !!rush && v > 0; },
    music: (loud, dark) => { mood = dark ? 1 : 0; if (ac) tune.gain.setTargetAtTime(on ? loud : 0.0001, ac.currentTime, 0.6); },
    set on(v) { on = v; if (ac) { out.gain.setTargetAtTime(v ? 0.5 : 0, ac.currentTime, 0.05); if (v) next = ac.currentTime + 0.1; } if (v) wake(); }, get on() { return on; }, get state() { return ac ? ac.state : 'none'; },
  };
})(this);
