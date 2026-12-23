{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const panel = $('#panel'), deck = $('#deck'), caption = $('#caption'), dlg = $('#sheet'), pen = Stage.pen, gl = Stage.gl;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TABS = ['hangar', 'look', 'fold', 'fly', 'build', 'game', 'log'], OF_PLANE = ['look', 'fold', 'fly'];

  /* ---- saved state ---- */
  const KEY = 'creaseworks-1';
  const S = {
    tab: 'hangar', plane: 'dart', size: 'letter', gsm: 75, color: '#d42f35',
    units: /^en-US|^en$/i.test(navigator.language) ? 'ft' : 'm', goal: '', level: 0, sort: 'level',
    mine: [], done: {}, best: {}, log: [], world: 'earth', custom: { g: 5, rho: 2 }, slow: false,
    th: { speed: 6, angle: 5, height: 1.7, trim: 2, turn: 0 },
    colors: {}, prints: {}, have: null, make: null, open: {},
    game: { coins: 0, lv: {}, best: {}, place: 'meadow', plane: 'dart', throws: 0 }, form: { dist: '', time: '', note: '' },
  };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* first visit, or storage is off */ }
  let saving;
  const store = () => { clearTimeout(saving); saving = 0; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage is off */ } };
  const save = store, saveSoon = () => { clearTimeout(saving); saving = setTimeout(store, 150); }; // soon: while a slider is moving
  addEventListener('pagehide', () => { if (saving) store(); });
  if (!TABS.includes(S.tab)) S.tab = 'hangar';
  // The dart is free. From an older save, keep every plane that has already been flown.
  if (!S.have) { S.have = { dart: true }; for (const k of Object.keys(S.best)) S.have[k.split('|')[0]] = true; for (const l of S.log) S.have[l.plane] = true; }
  delete S.draft;

  /* ---- units ---- */
  const ft = () => S.units === 'ft';
  const far = m => ft() ? `${(m * 3.28084).toFixed(m < 30 ? 1 : 0)} ft` : `${m.toFixed(m < 100 ? 1 : 0)} m`;
  const small = cm => {
    if (!ft()) return `${+cm.toFixed(1)} cm`;
    const n = Math.round(cm / 2.54 * 8), w = Math.floor(n / 8), r = n % 8, f = { 1: '⅛', 2: '¼', 3: '⅜', 4: '½', 5: '⅝', 6: '¾', 7: '⅞' }[r] || '';
    return `${w || !f ? w : ''}${f} in`;
  };
  const about = m => ft() ? `${Math.round(m * 3.28084)} ft` : `${Math.round(m)} m`;
  const gapM = () => ft() ? 6.096 : 5; // ground lines every 20 ft or 5 m
  const speed = v => ft() ? `${(v * 2.23694).toFixed(0)} mph` : `${(v * 3.6).toFixed(0)} km/h`;
  const secs = t => `${t.toFixed(1)} s`;
  const words = t => Array.isArray(t) ? t.map(x => x.cm ? small(x.cm) : x).join('') : t;

  /* ---- planes ---- */
  const all = () => [...PLANES, ...S.mine];
  const find = id => all().find(p => p.id === id) || PLANES[0];
  const has = p => !!(p.mine || S.have[p.id]);
  const built = new Map();
  function build(p) {
    const mine = !!p.mine, size = mine ? p.size : S.size, gsm = p.gsm || S.gsm, key = `${p.id}|${size}|${gsm}|${p.rev || 0}`;
    if (built.has(key)) return built.get(key);
    const { w, h } = Fold.SIZES[size], c = w / 2;
    const steps = mine ? p.steps : p.steps(c, h), shape = mine ? p.shape : p.shape(c, h);
    const r = Fold.run(size, steps), ac = Aero.measure(r.faces, shape, gsm);
    const b = { ...r, steps, shape, ac, size, bounds: Fold.bounds(r.faces) };
    if (ac.ok) {
      const E = Aero.WORLDS[0], base = { height: 1.7, seed: 0 };
      b.farTh = Aero.tune(ac, E, base, 'dist'); b.far = Aero.fly(ac, E, b.farTh, false).dist;
      b.long = Aero.fly(ac, E, Aero.tune(ac, E, base, 'time'), false).time;
    }
    b.guide = steps.map(s => ({ text: words(s.text || (s.flip ? 'Turn the paper over.' : s.mirror ? 'Fold the marked point to where the arrow lands, then do the same on the other side.' : 'Fold the marked point to where the arrow lands.')) }));
    b.guide.push({ pose: 'body', text: 'Fold the plane in half along the center line, toward you.' });
    const eq = Math.abs(shape.nose - shape.tail) < 0.15;
    b.guide.push({ pose: 'wings', text: eq ? `Fold both wings down, ${small(shape.nose)} up from the bottom edge.` : shape.nose < 0.2 ? `Fold both wings down. The crease starts at the nose and ends ${small(shape.tail)} above the bottom edge at the tail.` : `Fold both wings down. The crease runs from ${small(shape.nose)} above the bottom edge at the nose to ${small(shape.tail)} at the tail.` });
    if (shape.tips) b.guide.push({ pose: 'tips', text: `Turn up the outer ${small(shape.tips)} of each wing, and you are done.` });
    built.set(key, b);
    return b;
  }
  const thumb = {};
  const colorOf = p => S.colors[p.id] || p.color || '#d42f35', printOf = p => S.prints[p.id] || p.print || 'plain', thumbKey = p => [p.id, colorOf(p), printOf(p), S.size, p.rev || 0].join('|');
  function ensureThumbs() {
    const need = all().filter(p => !thumb[thumbKey(p)]);
    if (!need.length) return;
    Stage.thumbs(need.map(p => ({ ...build(p), color: colorOf(p), print: printOf(p) }))).forEach((u, i) => { thumb[thumbKey(need[i])] = u; });
    shown = '';
  }
  function balance(ac) {
    if (!ac.ok) return 'There is not enough wing here to fly. Bring the wing creases closer to the center, or unfold a step.';
    const m = ac.margin;
    if (m < -0.17) return 'Tail heavy. It will rear up and tumble. Get more paper into the nose.';
    if (m < -0.03) return 'Nicely balanced. It should fly with a flat tail, or the tiniest bend up.';
    if (m < 0.06) return 'A little nose heavy, which keeps it steady. Bend the back edge of the wings up slightly.';
    return 'Very nose heavy. It will dive unless you bend the tail up a lot.';
  }
  const LEVEL = ['', 'Easy', 'Medium', 'Fiddly'];
  /* Four numbers from the flight model, squeezed onto bars. */
  function stats(ac) {
    if (!ac.ok) return [['Speed', 0], ['Glide', 0], ['Float', 0], ['Steady', 0]];
    const on = (v, a, b) => Math.max(4, Math.min(100, (v - a) / (b - a) * 100));
    const v = Math.sqrt(2 * ac.mass * 9.81 / (1.225 * ac.area * 0.35)), ratio = 0.5 / Math.sqrt(ac.CD0 * ac.k), sink = v / ratio, m = ac.margin;
    return [['Speed', on(v, 1.8, 5)], ['Glide', on(ratio, 3, 7)], ['Float', on(1 / sink, 0.7, 2.4)], ['Steady', on(1 - Math.abs(m < -0.03 ? (m + 0.03) * 4 : (m - 0.02) * 2) + (ac.steady - 1) * 0.6, 0.1, 1.1)]];
  }
  const bars = ac => `<dl class="stats">${stats(ac).map(([n, v]) => `<div><dt>${n}</dt><dd><i style="width:${v.toFixed(0)}%"></i></dd></div>`).join('')}</dl>`;

  /* ---- worlds and challenges ---- */
  const WORLDS = () => [...Aero.WORLDS, { id: 'custom', name: 'Your own', g: S.custom.g, rho: S.custom.rho, note: 'Pick any gravity and air you like.' }];
  const worldNow = () => WORLDS().find(w => w.id === S.world) || Aero.WORLDS[0];
  const GOALS = [
    { id: 'room', name: 'Across the room', on: 'earth', text: () => `Fly ${about(10)} on Earth.`, ok: r => r.dist >= 10 },
    { id: 'haul', name: 'Long haul', on: 'earth', text: () => `Fly ${about(20)} on Earth.`, ok: r => r.dist >= 20 },
    { id: 'hang', name: 'Hang time', on: 'earth', text: () => 'Stay up for 5 seconds on Earth.', ok: r => r.time >= 5 },
    { id: 'target', name: 'Bullseye', on: 'earth', text: () => `Land on the red target, ${about(12)} out.`, ok: r => Math.hypot(r.x - 12, r.y) <= 1 },
    { id: 'loop', name: 'Loop the loop', on: 'earth', text: () => 'Pull a full loop on Earth. Bend that tail.', ok: r => r.loops >= 1 },
    { id: 'titan', name: 'Titan drifter', on: 'titan', text: () => 'Stay up for 20 seconds on Titan.', ok: r => r.time >= 20 },
    { id: 'mars', name: 'Red planet record', on: 'mars', text: () => `Cover ${about(45)} on Mars.`, ok: r => r.dist >= 45 },
    { id: 'iss', name: 'End to end', on: 'iss', text: () => 'Reach the far wall of the space station.', ok: r => r.x >= 10.4 },
    { id: 'own', name: 'Test pilot', on: 'earth', text: () => `Fly a plane you built ${about(12)} on Earth.`, ok: (r, p) => p.mine && r.dist >= 12 },
  ];

  /* ---- what the stage is doing ---- */
  let shown = '', spin = 0, dragged = false;
  const fold = { k: 0, t: 0, rest: 0, playing: false, back: false, auto: false, done: false, fresh: false }; // step k, progress t
  const play = { mode: 'ready', run: null, stick: 0, v: 8, meter: 0, clock: 0, pops: [], out: null, trail: [] };
  const air = { mode: 'ready', r: null, t: 0, ghosts: [], pull: null, seed: 0, sum: null, won: [] };

  const show = (key, make) => { if (shown !== key) { Stage.paper.set(make()); shown = key; } };
  const ease = t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

  /* ---- shared bits ---- */
  const steps = p => `<button class="back" data-go="hangar">All planes</button>
    <nav class="seg" aria-label="${esc(p.name)}">${[['look', 'Look'], ['fold', 'Fold'], ['fly', 'Fly']].map(([t, n]) => `<button data-go="${t}" ${S.tab === t ? 'aria-current="page"' : ''} ${t === 'fly' && !has(p) ? 'disabled title="Fold it first"' : ''}>${n}</button>`).join('')}</nav>`;
  const more = (id, name, body) => `<details data-id="${id}" ${S.open[id] ? 'open' : ''}><summary>${name}</summary><div>${body}</div></details>`;
  const option = (v, n, on) => `<option value="${esc(v)}" ${on ? 'selected' : ''}>${n}</option>`;

  /* ---- all planes ---- */
  function viewHangar() {
    ensureThumbs();
    const goals = [['', 'All'], ['far', 'Go far'], ['float', 'Float'], ['tricks', 'Do tricks'], ...(S.mine.length ? [['mine', 'Yours']] : [])];
    if (!goals.some(g => g[0] === S.goal)) S.goal = '';
    const by = { level: (x, y) => (x.level || 0) - (y.level || 0), far: (x, y) => (build(y).far || 0) - (build(x).far || 0), long: (x, y) => (build(y).long || 0) - (build(x).long || 0) };
    const list = all().filter(q => !S.goal || (S.goal === 'mine' ? q.mine : (q.good || []).includes(S.goal))).sort(by[S.sort] || by.level);
    caption.innerHTML = deck.innerHTML = '';
    panel.innerHTML = `<div class="hall"><div class="top"><h2>Pick a plane <small>${PLANES.filter(has).length} of ${PLANES.length} unlocked</small></h2>
      <div class="chips" role="group" aria-label="Show planes that">${goals.map(([v, n]) => `<button class="chip" data-goal="${v}" aria-pressed="${S.goal === v}">${n}</button>`).join('')}</div>
      <label class="sort">Sort by <select id="sort">${[['level', 'easiest'], ['far', 'farthest'], ['long', 'longest in the air']].map(([v, n]) => option(v, n, S.sort === v)).join('')}</select></label></div>
      <ul class="gallery">${list.map(q => { const u = build(q); return `<li><button data-plane="${esc(q.id)}" ${has(q) ? '' : 'class="locked"'}><img alt="" src="${thumb[thumbKey(q)]}"><b>${esc(q.name)}</b><span>${has(q) ? `${q.mine ? 'Yours' : LEVEL[q.level]}${u.far ? `, flies ${about(u.far)}` : ''}` : `${LEVEL[q.level]}, fold it to unlock`}</span></button></li>`; }).join('')}
      <li><button class="new" data-go="build"><svg viewBox="0 0 120 82" aria-hidden="true"><path d="M30 6h42l18 18v52H30z"/><path d="M72 6v18h18"/></svg><b>Build your own</b><span>Just move some sliders</span></button></li></ul></div>`;
  }

  /* ---- one plane ---- */
  const COLORS = [['#c3262d', 'Red'], ['#e0662f', 'Orange'], ['#e8ab1c', 'Yellow'], ['#2b7f5f', 'Green'], ['#1d4e9e', 'Blue'], ['#6a48ad', 'Purple'], ['#e07a9f', 'Pink'], ['#2a2f45', 'Black']];
  const looks = (color, print) => `<section><h3>Paper</h3><div class="swatches" role="group" aria-label="Paper color">${COLORS.map(([c, n]) => `<button class="swatch" style="background:${c}" data-color="${c}" aria-label="${n}" aria-pressed="${color === c}"></button>`).join('')}</div>
    <div class="prints" role="group" aria-label="Paper design">${Object.entries(Stage.PRINTS).map(([id, q]) => `<button data-print="${id}" aria-pressed="${print === id}"><img alt="" src="${Stage.swatch(color, id)}">${q.name}</button>`).join('')}</div></section>`;
  function viewLook() {
    const p = find(S.plane), b = build(p), ac = b.ac;
    caption.className = '';
    caption.innerHTML = `<h2>${esc(p.name)}</h2><p>${esc(p.blurb || 'One of yours.')}</p>`;
    deck.innerHTML = has(p) ? '<button class="btn go" data-go="fly">Fly it</button><button class="btn" data-play>Take it to the game</button>' : '<button class="btn go" data-go="fold">Fold it to unlock</button>';
    panel.innerHTML = `${steps(p)}
      ${bars(ac)}
      <dl class="facts"><div><dt>Difficulty</dt><dd>${p.mine ? 'Yours' : LEVEL[p.level]}</dd></div><div><dt>Steps</dt><dd>${b.guide.length}</dd></div>${b.far ? `<div><dt>Best distance</dt><dd>${about(b.far)}</dd></div><div><dt>Best time</dt><dd>${secs(b.long)}</dd></div>` : ''}</dl>
      <p class="verdict">${balance(ac)}</p>
      ${looks(colorOf(p), printOf(p))}
      ${more('paper', 'Paper and measurements', `<div class="two"><label class="f">Size<select id="size">${Object.entries(Fold.SIZES).map(([v, z]) => option(v, z.name, S.size === v)).join('')}</select></label>
        <label class="f">Thickness<select id="gsm">${[[60, 'Thin, 60 gsm'], [75, 'Printer, 75 gsm'], [100, 'Heavy, 100 gsm'], [160, 'Card, 160 gsm']].map(([v, n]) => option(v, n, S.gsm === v)).join('')}</select></label>
        <label class="f">Units<select id="units">${option('ft', 'Feet, inches', ft())}${option('m', 'Metric', !ft())}</select></label></div>
        ${ac.ok ? `<dl class="facts"><div><dt>Weight</dt><dd>${(ac.mass * 1000).toFixed(1)} g</dd></div><div><dt>Wingspan</dt><dd>${small(ac.span * 100)}</dd></div><div><dt>Length</dt><dd>${small(ac.length * 100)}</dd></div><div><dt>Nose layers</dt><dd>${ac.thick}</dd></div></dl>` : ''}<p class="dim">Distances are the best the simulator can find. Real throws vary.</p>`)}
      ${p.mine ? `<div class="row">${p.make ? '<button class="btn" data-edit>Change it in Build</button>' : ''}<button class="btn" data-del="${esc(p.id)}">Delete it</button></div>` : ''}`;
  }

  /* ---- fold it: swipe the paper, or press the button ---- */
  function viewFold() {
    const p = find(S.plane), b = build(p), n = b.guide.length, open = has(p);
    fold.k = Math.min(fold.k, n - 1);
    caption.className = 'slim';
    caption.innerHTML = fold.done ? `<p><b>${fold.fresh ? 'Unlocked' : 'Finished'}</b> ${fold.fresh ? `The ${esc(p.name)} is yours to fly.` : `That is a whole ${esc(p.name)}.`}</p>` : `<p><b>Fold ${fold.k + 1} of ${n}</b> ${esc(b.guide[fold.k].text)}</p>`;
    deck.innerHTML = fold.done ? '<button class="btn go" data-go="fly">Fly it</button><button class="btn" data-play>Take it to the game</button><button class="btn" data-k="0">Fold it again</button>'
      : `<button class="btn go" data-step="1">Fold</button>${fold.k ? '<button class="btn" data-step="-1">Undo</button>' : ''}<span class="tip">or swipe along the arrow</span>`;
    panel.innerHTML = `${steps(p)}
      ${open ? '' : `<p class="verdict">${n} folds and it is yours. Swipe the paper along each arrow. It always lands in the right place.</p>`}
      <ol class="steps">${b.guide.map((g, i) => `<li class="${i < fold.k || fold.done ? 'past' : ''}"><button data-k="${i}" ${i === fold.k && !fold.done ? 'aria-current="step"' : ''} ${open || i <= fold.k ? '' : 'disabled'}>${esc(g.text)}</button></li>`).join('')}</ol>
      <div class="row">${open ? `<button class="btn" data-auto>${fold.auto ? 'Pause' : 'Play all folds'}</button>` : ''}<button class="btn" data-pattern>Crease pattern</button></div>
      <p class="dim">Folding along with real paper? Use ${Fold.SIZES[b.size].name} with a short edge at the top. Each square on the mat is ${ft() ? 'half an inch' : '1 cm'}.</p>`;
  }
  function goStep(k) { Object.assign(fold, { k, t: 0, rest: 0, playing: false, back: false, done: false }); dragged = false; viewFold(); }
  function foldTick(dt) {
    const p = find(S.plane), n = build(p).guide.length;
    if (fold.back) { fold.t = Math.max(0, fold.t - dt * 2.4); if (!fold.t) fold.back = false; return; }
    if (fold.playing) {
      const g = build(p).guide[fold.k];
      fold.t = Math.min(1, fold.t + dt / (still ? 0.01 : g.pose ? 1.1 : 1.25)); if (fold.t < 1) return;
      fold.playing = false; fold.rest = 0; return;
    }
    if (fold.done || (!fold.t && !fold.auto)) return;
    if ((fold.rest += dt) < (fold.t ? 0.35 : 0.7) || grab) return;
    if (!fold.t) { fold.playing = true; return; }
    if (fold.k < n - 1) { const auto = fold.auto; goStep(fold.k + 1); fold.auto = auto; return; }
    fold.done = true; fold.auto = false; fold.fresh = !has(p); if (fold.fresh) { S.have[p.id] = true; save(); }
    const y = panel.scrollTop; viewFold(); panel.scrollTop = y;
  }

  /* ---- build one with sliders ---- */
  const fresh = id => { const t = STARTS.find(x => x.id === id) || STARTS[0]; return { start: t.id, ...t.set, gsm: 75, size: S.size, color: '#1d4e9e', print: 'plain', name: '' }; };
  let makeKey = '', makeB = null, tuning;
  function made() {
    const m = S.make, key = JSON.stringify([m.start, m.w, m.p, m.body, m.taper, m.tips, m.tilt, m.gsm, m.size]);
    if (key !== makeKey) {
      makeKey = key; const d = make(m.size, m), r = Fold.run(m.size, d.steps);
      makeB = { ...d, faces: r.faces, bounds: Fold.bounds(r.faces), ac: Aero.measure(r.faces, d.shape, m.gsm), key };
      clearTimeout(tuning); tuning = setTimeout(() => { const b = makeB; if (!b.ac.ok) return; const E = Aero.WORLDS[0]; b.far = Aero.fly(b.ac, E, Aero.tune(b.ac, E, { height: 1.7, seed: 0 }, 'dist'), false).dist; if (S.tab === 'build') buildDeck(); }, 140);
    }
    return makeB;
  }
  let startPics = null;
  const pct = v => `${v}%`, word = (...w) => v => w[Math.min(w.length - 1, Math.floor(v / 100.01 * w.length))];
  function viewBuild() {
    if (!S.make) S.make = fresh('dart');
    const m = S.make;
    if (!startPics) startPics = Stage.thumbs(STARTS.map(t => { const d = make('letter', { start: t.id, ...t.set }); return { faces: Fold.run('letter', d.steps).faces, shape: d.shape, color: '#1d4e9e', print: 'plain' }; }));
    panel.innerHTML = `<section><h3>Start with</h3><div class="starts">${STARTS.map((t, i) => `<button data-start="${t.id}" aria-pressed="${t.id === m.start}"><img alt="" src="${startPics[i]}">${t.name}</button>`).join('')}</div></section>
      <section><h3>Shape it</h3>
        ${slider('w', 'Nose weight', m.w, 0, 100, 1, word('Light', 'Medium', 'Heavy', 'Very heavy'))}
        ${slider('p', 'Front', m.p, 0, 100, 1, word('Square', 'Angled', 'Pointed', 'Sharp'))}
        ${slider('body', 'Body', m.body, 0, 100, 1, word('Shallow', 'Medium', 'Deep'))}
        ${slider('taper', 'Wing sweep', m.taper, 0, 100, 1, word('Straight', 'Slight', 'Swept', 'Very swept'))}
        ${slider('tips', 'Turned-up tips', m.tips, 0, 100, 1, v => v > 3 ? word('Small', 'Medium', 'Tall')(v) : 'None')}
        ${slider('tilt', 'Wing tilt', m.tilt, 0, 25, 1, v => `${v}°`)}
        ${slider('paperg', 'Paper', m.gsm, 60, 160, 5, v => v < 70 ? 'Thin' : v < 95 ? 'Printer' : v < 130 ? 'Heavy' : 'Card')}
        <button class="btn" data-shuffle>Surprise me</button></section>
      ${looks(m.color, m.print)}
      <form id="keep"><label class="f">Name<input id="pname" maxlength="30" autocomplete="off" placeholder="Give it a name" value="${esc(m.name)}"></label>
      <button class="btn go">${m.id ? 'Save changes' : 'Save plane'}</button><p class="dim" id="said" role="status"></p></form>`;
    buildDeck();
  }
  function buildDeck() {
    const b = made();
    caption.className = ''; caption.innerHTML = `<h2>${esc(S.make.name || 'Your plane')}</h2><p>${balance(b.ac)}</p>`;
    deck.innerHTML = `<div class="card">${bars(b.ac)}<p>${b.far ? `Flies about <b>${about(b.far)}</b>` : 'Working out how far it flies'}</p></div>`;
  }
  function slider(id, name, v, min, max, step, fmt) {
    fmts[id] = fmt;
    return `<div class="ctl"><label for="${id}">${name}</label><output for="${id}">${fmt(+v)}</output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}"></div>`;
  }
  const fmts = {};

  /* ---- fly ---- */
  const trimWord = v => v === 0 ? 'Flat' : `${Math.abs(v)}° ${v > 0 ? 'up' : 'down'}`;
  const turnWord = v => Math.abs(v) < 0.05 ? 'Straight' : `${Math.round(Math.abs(v) * 100)}% ${v > 0 ? 'right' : 'left'}`;
  function viewFly() {
    const w = worldNow(), p = find(S.plane), th = S.th, done = GOALS.filter(g => S.done[g.id]).length;
    const next = GOALS.find(g => !S.done[g.id] && g.on === w.id) || GOALS.find(g => !S.done[g.id]);
    const plane = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13 21 4l-6 16-4-6z"/></svg>';
    panel.innerHTML = `${steps(p)}
      <fieldset><legend>Where to fly</legend><div class="worlds">${WORLDS().map(x => `<button data-world="${x.id}" aria-pressed="${x.id === w.id}"><i class="w-${x.id}"></i>${x.name}</button>`).join('')}</div><p class="dim">${w.note}</p>
      ${w.id === 'custom' ? `<div>${slider('cg', 'Gravity', S.custom.g, 0.2, 30, 0.1, v => `${(v / 9.81).toFixed(2)} × Earth`)}${slider('crho', 'Air', S.custom.rho, 0, 20, 0.1, v => v ? `${(v / 1.225).toFixed(1)} × Earth` : 'None')}</div>` : ''}</fieldset>
      <section>${slider('speed', 'Speed', th.speed, 1, 15, 0.1, speed)}${slider('angle', 'Angle', th.angle, -30, 80, 1, v => `${v}°`)}${slider('trim', 'Tail bend', th.trim, -5, 20, 0.5, trimWord)}
        <div class="row"><button class="btn" data-tune="dist">Best distance</button><button class="btn" data-tune="time">Best time</button></div></section>
      ${next ? `<p class="next">${plane}<span><b>${next.name}</b>${next.text()}</span></p>` : '<p class="verdict">Every challenge done. You are out of things to prove.</p>'}
      ${more('goals', `Challenges, ${done} of ${GOALS.length} done`, `<ul class="goals">${GOALS.map(g => `<li class="${S.done[g.id] ? 'done' : ''}">${plane}<span><b>${g.name}</b>${S.done[g.id] ? 'Done. ' : ''}${g.text()}</span></li>`).join('')}</ul>`)}
      ${more('throw', 'More controls', `${w.id === 'iss' ? '' : slider('height', 'Throw from', th.height, 0.5, 10, 0.1, far)}${slider('turn', 'Steer', th.turn, -1, 1, 0.05, turnWord)}<label class="tick"><input type="checkbox" id="slow" ${S.slow ? 'checked' : ''}> Slow motion</label>`)}`;
    flyDeck();
  }
  function flyDeck() {
    const w = worldNow(), p = find(S.plane);
    caption.className = 'slim';
    if (air.mode === 'flight') { caption.innerHTML = ''; deck.innerHTML = '<button class="btn" data-fly="skip">Skip to the end</button>'; return; }
    if (air.mode === 'after') {
      const r = air.r, rec = air.record;
      const facts = [`<span><b>${far(r.dist)}</b> away</span>`, `<span><b>${secs(r.time)}</b> in the air</span>`, r.loops ? `<span><b>${r.loops}</b> ${r.loops > 1 ? 'loops' : 'loop'}</span>` : `<span><b>${far(r.top)}</b> high</span>`];
      caption.innerHTML = air.won.length ? `<p><b>Challenge done</b> ${air.won.map(g => g.name).join(', ')}</p>` : '';
      deck.innerHTML = `<div class="result" role="status">${facts.join('')}${rec ? `<small>${rec}</small>` : ''}</div><button class="btn go" data-fly="throw">Throw again</button><button class="btn" data-fly="ready">Line up</button>`;
      return;
    }
    caption.innerHTML = '<p>Pull back and let go, or press Throw.</p>';
    deck.innerHTML = '<button class="btn go" data-fly="throw">Throw</button>';
  }
  function flyReady() { air.mode = 'ready'; air.pull = null; const h = startHeight(); air.sum = { x: 0, h }; }
  const startHeight = () => S.world === 'iss' ? 1.1 : S.th.height;
  function throwIt() {
    const p = find(S.plane), b = build(p), w = worldNow();
    const seed = Math.random() + Math.random() - 1;
    if (air.r && air.world === w.id) { air.ghosts.push(air.r.pts); air.ghosts = air.ghosts.slice(-4); } else air.ghosts = [];
    air.world = w.id;
    air.r = Aero.fly(b.ac, w, { ...S.th, height: startHeight(), seed });
    air.t = 0; air.mode = 'flight'; air.won = []; air.i = 0;
    Stage.eye.set(-1.1, startHeight() + 0.35, 1.2); Stage.look.set(0.4, startHeight(), 0);
    flyDeck();
  }
  function landed() {
    const p = find(S.plane), w = worldNow(), r = air.r;
    air.mode = 'after'; air.t = r.time;
    for (const g of GOALS) if (!S.done[g.id] && g.on === w.id && g.ok(r, p)) { S.done[g.id] = true; air.won.push(g); }
    const key = `${p.id}|${w.id}`, old = S.best[key];
    air.record = r.end === 'hit the wall' ? 'It hit the wall of the module.' : r.end === 'still flying' ? 'Still flying after two minutes, so we stopped the clock.' : !old ? '' : r.dist > old ? `New best here for this plane. The old one was ${far(old)}.` : `Your best here with this plane is ${far(old)}.`;
    S.best[key] = Math.max(old || 0, r.dist);
    save();
    const top = panel.scrollTop; viewFly(); panel.scrollTop = top;
  }

  /* ---- the game ---- */
  const UPS = Game.UPGRADES, G = () => S.game, lvOf = id => G().lv[id] || 0;
  const placeNow = () => { const p = Game.PLACES.find(x => x.id === G().place) || Game.PLACES[0]; return Game.isOpen(p, G().best) ? p : Game.PLACES[0]; };
  const gamePlane = () => { const p = find(G().plane); return has(p) ? p : PLANES[0]; };
  const craftWith = lv => Game.craft(build(gamePlane()).ac, lv, placeNow());
  const COIN = '<svg class="coin" viewBox="0 0 20 20" role="img" aria-label="coins"><circle cx="10" cy="10" r="9"/><path d="M4.5 11.2 15.5 6l-4.2 9.2-2.1-3z"/></svg>';
  const EFFECT = {
    arm: c => speed(c.v0), smooth: c => `drag ${c.CD0.toFixed(4)}`, lift: c => `lift ${c.CLmax.toFixed(2)}`, steady: c => `${Math.round(c.reply / 1.5 * 100)}%`,
    boost: c => `${c.boosts}`, bounce: c => `${c.bounces}`, magnet: c => small(c.reach * 100).replace(/[⅛¼⅜½⅝¾⅞]/, ''), luck: c => `${Math.round(c.luck * 200)}%`,
  };
  function viewGame() {
    const g = G(), pl = placeNow(), c = craftWith(g.lv), p = gamePlane(), next = Game.PLACES.find(x => !Game.isOpen(x, g.best));
    const row = u => { const L = lvOf(u.id), full = L >= Game.MAX, cost = full ? 0 : Game.price(u.id, L), c2 = full ? c : craftWith({ ...g.lv, [u.id]: L + 1 }), a = EFFECT[u.id](c), b = EFFECT[u.id](c2);
      return `<li><div><b>${u.name}</b><span class="pips" role="img" aria-label="Level ${L} of ${Game.MAX}">${[...Array(Game.MAX)].map((_, i) => `<i class="${i < L ? 'on' : ''}"></i>`).join('')}</span><small>${u.note}</small><em>${a}${full || a === b ? '' : ` → ${b.replace(/^[a-z]+ /, '')}`}</em></div>
        <button class="buy" data-buy="${u.id}" ${full || cost > g.coins ? 'disabled' : ''} aria-label="${full ? `${u.name} is at the top level` : `Upgrade ${u.name} for ${cost} coins`}">${full ? 'Max' : `${COIN}${cost}`}</button></li>`; };
    panel.innerHTML = `<div class="purse">${COIN}<b>${g.coins}</b><span>coins to spend</span></div>
      ${next ? `<div class="goal"><p><b>Next: ${next.name}</b> Fly ${about(next.need)} in ${Game.PLACES.find(x => x.id === next.from).name}.</p><div class="track"><i style="width:${Math.min(100, (g.best[next.from] || 0) / next.need * 100)}%"></i></div></div>` : ''}
      <section><h3>Real flight upgrades</h3><ul class="ups">${UPS.filter(u => u.real).map(row).join('')}</ul>
        <p class="dim">Glide ratio ${c.ratio.toFixed(1)}: in still air it goes ${c.ratio.toFixed(1)} ${ft() ? 'feet' : 'meters'} forward for each one it drops. That comes from lift divided by drag, as on a real glider.</p></section>
      <section><h3>Game-only upgrades</h3><ul class="ups">${UPS.filter(u => !u.real).map(row).join('')}</ul></section>
      <section><h3>Where</h3><div class="places">${Game.PLACES.map(x => { const o = Game.isOpen(x, g.best); return `<button data-place="${x.id}" aria-pressed="${x.id === pl.id}" ${o ? '' : 'disabled'}><b>${x.name}</b><span>${o ? (g.best[x.id] ? `Best ${far(g.best[x.id])}` : 'Not flown yet') : `Fly ${about(x.need)} in ${Game.PLACES.find(y => y.id === x.from).name}`}</span></button>`; }).join('')}</div><p class="dim">${pl.note}</p></section>
      <section><h3>Your plane</h3><label class="f" for="gplane">Flying</label><div class="f"><select id="gplane">${all().filter(has).map(q => option(q.id, esc(q.name), q.id === p.id)).join('')}</select></div>${bars(build(p).ac)}
        <div class="row"><button class="btn" data-go="build">Build a better one</button><button class="btn" data-go="hangar">Unlock more</button></div></section>`;
    gameDeck();
  }
  function gameDeck() {
    const pl = placeNow(), g = G(), o = play.out;
    caption.className = 'slim';
    if (play.mode === 'flight') {
      caption.innerHTML = ''; const n = play.run.boosts;
      deck.innerHTML = play.run.c.boosts ? `<button class="btn go" data-gust ${n ? '' : 'disabled'}>Gust, ${n} left</button>` : '';
      return;
    }
    if (play.mode === 'after') {
      caption.innerHTML = o.opened ? `<p><b>${o.opened.name} unlocked</b> ${o.opened.note}</p>` : o.record ? `<p><b>New best</b> ${far(play.run.x)} in ${pl.name}.</p>` : '';
      deck.innerHTML = `<div class="result" role="status"><span><b>${far(play.run.x)}</b> away</span><span>${COIN}<b>+${o.coins + o.far}</b></span><small>${o.coins} from coins you caught, ${o.far} for distance</small></div><button class="btn go" data-ready>Throw again</button>`;
      return;
    }
    caption.innerHTML = g.throws < 4 ? '<p>Press Throw when the marker is in the middle.</p>' : `<p><b>${pl.name}</b> ${g.best[pl.id] ? `Your best is ${far(g.best[pl.id])}.` : 'First throw here.'}</p>`;
    deck.innerHTML = '<div class="meter" aria-hidden="true"><i></i></div><button class="btn go" data-launch>Throw</button>';
  }
  function gameReady() { Object.assign(play, { mode: 'ready', run: null, stick: 0, out: null, pops: [], trail: [], clock: 0 }); document.body.classList.remove('flying'); }
  function launch() {
    if (play.mode !== 'ready') return;
    const off = Math.abs(play.meter - 0.5) * 2, power = Math.max(0, 1 - off * 1.05 + 0.06), pl = placeNow();
    play.run = Game.start(craftWith(G().lv), pl, Math.min(1, power), Math.random()); play.mode = 'flight'; play.stick = 0; play.clock = 0; play.trail = []; play.v = play.run.c.v0; G().throws++;
    play.pops = [{ x: 0, h: 2.1, t: 0, text: power > 0.93 ? 'Perfect throw' : power > 0.6 ? 'Good throw' : 'Weak throw' }];
    document.body.classList.add('flying'); if (document.activeElement) document.activeElement.blur(); gameDeck();
  }
  function touchdown() {
    const r = play.run, g = G(), pl = r.place, w = Game.reward(r), was = Game.PLACES.filter(x => Game.isOpen(x, g.best)).length;
    g.coins += w.coins + w.far; const record = r.x > (g.best[pl.id] || 0); if (record) g.best[pl.id] = r.x;
    const open = Game.PLACES.filter(x => Game.isOpen(x, g.best));
    play.out = { ...w, record, opened: open.length > was ? open[open.length - 1] : null }; play.mode = 'after'; play.stick = 0; save();
    document.body.classList.remove('flying'); viewGame();
  }

  /* ---- logbook ---- */
  function viewLog() {
    const p = find(S.plane), b = build(p), f = S.form;
    caption.className = '';
    caption.innerHTML = `<h2>${S.log.length ? `${S.log.length} real ${S.log.length > 1 ? 'throws' : 'throw'}` : 'Go throw one'}</h2><p>${S.log.length ? 'Yours against the simulator.' : 'Measure how far it goes, then write it down here.'}</p>`;
    deck.innerHTML = '';
    const used = all().filter(q => S.log.some(l => l.plane === q.id));
    const rows = used.map(q => ({ q, mine: Math.max(...S.log.filter(l => l.plane === q.id).map(l => l.dist)), sim: build(q).far || 0 })), max = Math.max(1, ...rows.flatMap(r => [r.mine, r.sim]));
    panel.innerHTML = `<h2>Log a real throw</h2>
      <form id="log"><label class="f">Plane<select id="plane">${all().map(q => `<option value="${esc(q.id)}" ${q.id === p.id ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label>
      <div class="two"><label class="f">Distance, ${ft() ? 'feet' : 'meters'}<input id="dist" type="number" inputmode="decimal" min="0.1" step="any" required value="${esc(f.dist)}"></label><label class="f">Time, seconds<input id="time" type="number" inputmode="decimal" min="0" step="any" value="${esc(f.time)}"></label></div>
      <label class="f">Note<input id="note" maxlength="80" autocomplete="off" placeholder="Hallway, tail bent up" value="${esc(f.note)}"></label><button class="btn go">Add throw</button></form>
      ${rows.length ? `<section><h3>Best distance</h3>${rows.map(r => `<div class="bar"><b>${esc(r.q.name)}</b><div><i style="width:${r.mine / max * 100}%"></i><span>${far(r.mine)}</span></div><div class="sim"><i style="width:${r.sim / max * 100}%"></i><span>${far(r.sim)}</span></div></div>`).join('')}<p class="dim">Your best in red, the simulator’s best in blue.</p></section>
      <section><h3>Every throw</h3><ul class="log">${S.log.map((l, i) => `<li><span>${far(l.dist)}${l.time ? `, ${secs(l.time)}` : ''}<small>${esc(find(l.plane).name)}, ${esc(l.when)}${l.note ? `. ${esc(l.note)}` : ''}</small></span><button class="x" data-unlog="${i}" aria-label="Delete this throw">Delete</button></li>`).reverse().join('')}</ul></section>` : ''}
      <p class="dim">The log is kept in this browser only. In the simulator, ${esc(p.name)} can reach ${far(b.far || 0)}.</p>`;
  }

  /* ---- crease pattern ---- */
  function pattern() {
    const p = find(S.plane), b = build(p), { w, h } = Fold.SIZES[b.size], c = w / 2, sh = b.shape;
    const pt = q => `${(q[0] + c).toFixed(2)},${(h - q[1]).toFixed(2)}`;
    const nose = b.faces.map(f => `<polygon points="${f.s.map(pt).join(' ')}"/>`).join('');
    const L = b.bounds.nose - b.bounds.tail, k = (sh.nose - sh.tail) / L, len = Math.hypot(1, k), tail = b.bounds.tail, tipX = b.bounds.half - sh.tips;
    const lines = [{ p: [0, 0], n: [1, 0] }, { p: [sh.tail, tail], n: [1 / len, -k / len] }, { p: [-sh.tail, tail], n: [-1 / len, -k / len] }];
    if (sh.tips) lines.push({ p: [tipX, 0], n: [1, 0] }, { p: [-tipX, 0], n: [1, 0] });
    const end = lines.flatMap(l => b.faces.map(f => {
      const s = Fold.split(f, l); if (!s[0] || !s[1]) return '';
      const F = Fold.flat(s[0]), on = s[0].s.filter((_, i) => Math.abs(Fold.dist(l, F[i])) < 1e-4);
      return on.length > 1 ? `<path d="M${pt(on[0])}L${pt(on[on.length - 1])}"/>` : '';
    })).join('');
    dlg.innerHTML = `<div class="no-print"><h2>${esc(p.name)} crease pattern</h2><p class="dim" style="margin-top:6px">This is the plane unfolded. Blue lines shape the nose, red dashes are the body and wings.</p></div>
      <svg xmlns="http://www.w3.org/2000/svg" style="--w:${w}cm" viewBox="0 0 ${w} ${h}" role="img" aria-label="Crease pattern for ${esc(p.name)}"><g fill="none" stroke="#1d4e9e" stroke-width=".06" stroke-linejoin="round">${nose}</g><g stroke="#d42f35" stroke-width=".07" stroke-dasharray=".45 .25">${end}</g></svg>
      <div class="row no-print">${window.top === window.self ? '<button class="btn go" data-print>Print at full size</button>' : ''}<button class="btn" data-close>Close</button></div>`;
    dlg.showModal();
  }

  /* ---- navigation ---- */
  const VIEW = { hangar: viewHangar, look: viewLook, fold: viewFold, build: viewBuild, game: viewGame, fly: viewFly, log: viewLog };
  const TITLE = { hangar: 'Planes', look: 'Look', fold: 'Fold', build: 'Build', game: 'Play', fly: 'Fly', log: 'Logbook' };
  const hashFor = tab => tab === 'hangar' ? 'planes' : tab === 'log' ? 'logbook' : tab === 'game' ? 'play' : OF_PLANE.includes(tab) ? `${S.plane}-${tab}` : tab;
  function repaint() { if (S.tab === 'build') return Stage.dress(S.make.color, S.make.print); const p = S.tab === 'game' ? gamePlane() : find(S.plane); Stage.dress(colorOf(p), printOf(p)); }
  function go(tab, push = true) {
    if (tab === 'fly' && !has(find(S.plane))) tab = 'fold';
    if (tab === 'build' && !S.make) S.make = fresh('dart');
    S.tab = tab; save(); shown = ''; dragged = false; fold.auto = false;
    const area = OF_PLANE.includes(tab) ? 'hangar' : tab;
    for (const b of $$('#tabs button')) b.dataset.go === area ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    document.body.className = `on-${tab}`;
    document.title = tab === 'hangar' ? 'Creaseworks' : `${OF_PLANE.includes(tab) ? `${TITLE[tab]} the ${find(S.plane).name}` : TITLE[tab]}, Creaseworks`.replace('Look the ', '');
    if (push && location.hash.slice(1) !== hashFor(tab)) location.hash = hashFor(tab);
    repaint();
    if (tab === 'fold') goStep(0); else { if (tab === 'fly') flyReady(); if (tab === 'game') gameReady(); VIEW[tab](); }
    panel.scrollTop = 0;
  }
  function pick(id) { S.plane = id; fold.k = 0; shown = ''; dragged = false; air.r = null; air.ghosts = []; save(); }
  /* The address bar and the Back button follow along. */
  function route() {
    const h = location.hash.slice(1), m = h.match(/^(\w+)-(look|fold|fly)$/);
    if (h === hashFor(S.tab) && document.body.className) return true;
    if (m && all().some(p => p.id === m[1])) { pick(m[1]); go(m[2], false); return true; }
    const t = { planes: 'hangar', build: 'build', invent: 'build', play: 'game', logbook: 'log' }[h];
    if (t) go(t, false);
    return !!t;
  }
  addEventListener('hashchange', route);
  panel.addEventListener('toggle', e => { if (e.target.dataset.id) { S.open[e.target.dataset.id] = e.target.open; save(); } }, true);

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset, keep = f => {
      const y = panel.scrollTop, [k, v] = Object.entries(d)[0] || [];
      f(); panel.scrollTop = y;
      const same = k && !panel.contains(document.activeElement) && $$('button', panel).find(x => x.dataset[k] === v);
      if (same) same.focus({ preventScroll: true });
    };
    if (d.go) go(d.go);
    else if ('play' in d) { G().plane = S.plane; go('game'); }
    else if ('edit' in d) { const p = find(S.plane); S.make = { ...p.make, id: p.id, name: p.name, color: colorOf(p), print: printOf(p) }; go('build'); }
    else if (d.start) { const { color, print, name, gsm, id } = S.make; S.make = { ...fresh(d.start), color, print, name, gsm, id }; save(); keep(viewBuild); }
    else if ('shuffle' in d) { const q = (a, b) => Math.round(a + Math.random() * (b - a)), any = a => a[q(0, a.length - 1)]; Object.assign(S.make, { start: any(STARTS).id, w: q(20, 90), p: q(0, 100), body: q(5, 90), taper: q(20, 95), tips: any([0, q(30, 100)]), tilt: q(3, 14), color: any(COLORS)[0], print: any(Object.keys(Stage.PRINTS)) }); save(); repaint(); keep(viewBuild); }
    else if (d.print) { if (S.tab === 'build') S.make.print = d.print; else S.prints[S.plane] = d.print; repaint(); save(); keep(VIEW[S.tab]); }
    else if (d.buy) { const L = lvOf(d.buy), k = Game.price(d.buy, L); if (L < Game.MAX && k <= G().coins) { G().coins -= k; G().lv[d.buy] = L + 1; save(); keep(viewGame); } }
    else if (d.place) { G().place = d.place; save(); gameReady(); keep(viewGame); }
    else if ('launch' in d) launch();
    else if ('ready' in d) { gameReady(); gameDeck(); const t = $('[data-launch]'); if (t) t.focus({ preventScroll: true }); }
    else if ('gust' in d) { if (Game.boost(play.run)) gameDeck(); }
    else if ('goal' in d) { S.goal = d.goal; save(); keep(viewHangar); }
    else if (d.plane) { pick(d.plane); go('look'); }
    else if ('auto' in d) { const on = !fold.auto; if (on && fold.done) goStep(0); fold.auto = on; fold.rest = 0; keep(viewFold); }
    else if (d.del) { S.mine = S.mine.filter(p => p.id !== d.del); S.log = S.log.filter(l => l.plane !== d.del); if (S.plane === d.del) pick('dart'); go('hangar'); }
    else if (d.color) { if (S.tab === 'build') S.make.color = d.color; else S.colors[S.plane] = d.color; repaint(); save(); keep(VIEW[S.tab]); }
    else if (d.step === '1') { if (fold.t >= 1 && fold.k < build(find(S.plane)).guide.length - 1) goStep(fold.k + 1); fold.back = false; fold.playing = true; }
    else if (d.step) { fold.auto = false; goStep(Math.max(0, fold.k - 1)); }
    else if (d.k) { fold.auto = false; goStep(+d.k); }
    else if ('pattern' in d) pattern();
    else if ('print' in d) window.print();
    else if ('close' in d) dlg.close();
    else if (d.world) { S.world = d.world; save(); flyReady(); keep(viewFly); }
    else if (d.fly === 'throw') throwIt();
    else if (d.fly === 'ready') { flyReady(); flyDeck(); }
    else if (d.fly === 'skip') landed();
    else if (d.tune) {
      const ac = build(find(S.plane)).ac, w = worldNow(), t = Aero.tune(ac, w, { height: startHeight(), seed: 0 }, d.tune);
      Object.assign(S.th, { speed: +t.speed.toFixed(1), angle: Math.round(t.angle), trim: w.rho ? Math.round(t.trim * 2) / 2 : 0, turn: 0 });
      save(); flyReady(); keep(viewFly);
    } else if (d.unlog) { S.log.splice(+d.unlog, 1); save(); keep(viewLog); }
  });

  panel.addEventListener('input', e => {
    const t = e.target, id = t.id, v = +t.value;
    if (t.type === 'range') {
      if (['w', 'p', 'body', 'taper', 'tips', 'tilt', 'paperg'].includes(id)) { S.make[id === 'paperg' ? 'gsm' : id] = v; buildDeck(); }
      else if (id === 'cg') S.custom.g = v; else if (id === 'crho') S.custom.rho = v;
      else { S.th[id] = v; if (air.mode === 'after') { flyReady(); flyDeck(); } }
      $(`output[for=${id}]`).textContent = fmts[id](v);
    } else if (id === 'pname') { S.make.name = t.value; buildDeck(); }
    else if (['dist', 'time', 'note'].includes(id)) S.form[id] = t.value;
    saveSoon();
  });
  panel.addEventListener('change', e => {
    const t = e.target, y = panel.scrollTop;
    if (t.id === 'sort') S.sort = t.value;
    else if (t.id === 'size') { S.size = t.value; shown = ''; } else if (t.id === 'gsm') S.gsm = +t.value;
    else if (t.id === 'units') { S.units = t.value; built.clear(); Stage.setMat(ft() ? 1.27 : 1); }
    else if (t.id === 'gplane') { G().plane = t.value; repaint(); }
    else if (t.id === 'slow') { S.slow = t.checked; return save(); }
    else if (t.id === 'plane') { pick(t.value); repaint(); }
    else return;
    save(); VIEW[S.tab](); panel.scrollTop = y;
  });
  panel.addEventListener('submit', e => {
    e.preventDefault();
    if (e.target.id === 'log') {
      const v = parseFloat(S.form.dist); if (!(v > 0)) return;
      const d = new Date();
      S.log.push({ plane: S.plane, dist: ft() ? v / 3.28084 : v, time: parseFloat(S.form.time) || 0, note: S.form.note.trim(), when: d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) });
      S.form = { dist: '', time: '', note: '' }; save(); viewLog();
    }
    if (e.target.id === 'keep') {
      const m = S.make, b = made(), said = $('#said');
      if (!m.name.trim()) { said.textContent = 'Type a name first.'; $('#pname').focus(); return; }
      const old = S.mine.find(q => q.id === m.id), { id, name, color, print, ...set } = m;
      const p = { id: old ? old.id : `my${Date.now()}`, mine: true, name: name.trim(), size: m.size, gsm: m.gsm, steps: b.steps, shape: b.shape, make: set, color, print, blurb: 'Your own design.', rev: Date.now() };
      if (old) S.mine[S.mine.indexOf(old)] = p; else S.mine.push(p);
      delete S.colors[p.id]; delete S.prints[p.id]; S.make = null; pick(p.id); go('look');
    }
  });

  /* ---- hands on the stage ---- */
  let grab = null;
  const at = e => { const r = gl.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  /* How far along the arrow a swipe has got. Any swipe across works for a turn or a bend. */
  function swipe(q) {
    const [dx, dy] = [q[0] - grab.q[0], q[1] - grab.q[1]], a = fold.arrow;
    if (!a) return Math.min(1, Math.hypot(dx, dy) / 190);
    const vx = a[1][0] - a[0][0], vy = a[1][1] - a[0][1], L = Math.max(70, Math.hypot(vx, vy));
    return Math.max(0, Math.min(1, (dx * vx + dy * vy) / (Math.hypot(vx, vy) || 1) / L));
  }
  gl.addEventListener('pointerdown', e => {
    const q = at(e); gl.setPointerCapture(e.pointerId);
    if (S.tab === 'game') { if (play.mode === 'flight') { play.stick = 1; grab = { game: true, q }; } else if (play.mode === 'after') { gameReady(); gameDeck(); } return; }
    if (S.tab === 'fold' && !fold.done) { if (!fold.playing && fold.t < 1) { fold.back = false; fold.auto = false; grab = { swipe: true, q, t: fold.t }; } return; }
    if (S.tab === 'fly') { if (air.mode === 'after') { flyReady(); flyDeck(); } if (air.mode === 'ready') { grab = { fly: true, q }; } return; }
    grab = { q, az: Stage.want.az, el: Stage.want.el };
  });
  gl.addEventListener('pointermove', e => {
    if (!grab) return;
    const q = at(e);
    if (grab.game) { const d = q[1] - grab.q[1]; play.stick = d > 70 ? -1 : 1; }
    else if (grab.swipe) { grab.far = Math.max(grab.far || 0, Math.hypot(q[0] - grab.q[0], q[1] - grab.q[1])); fold.t = swipe(q) * 0.96 / fold.parts; }
    else if (grab.fly) {
      const dx = grab.q[0] - q[0], dy = q[1] - grab.q[1], len = Math.hypot(dx, dy);
      if (len > 8) {
        air.pull = true;
        S.th.speed = +Math.min(15, Math.max(1, len / Math.min(260, gl.clientHeight * 0.45) * 15)).toFixed(1);
        S.th.angle = Math.round(Math.max(-30, Math.min(80, Math.atan2(dy, Math.max(1, dx)) * 180 / Math.PI)));
        for (const id of ['speed', 'angle']) { const i = $(`#${id}`); if (i) { i.value = S.th[id]; $(`output[for=${id}]`).textContent = fmts[id](S.th[id]); } }
      }
    } else {
      dragged = true;
      Stage.want.az = grab.az - (q[0] - grab.q[0]) * 0.4;
      Stage.want.el = Math.max(-25, Math.min(89.9, grab.el + (q[1] - grab.q[1]) * 0.4));
    }
  });
  const drop = ok => {
    if (!grab) return;
    if (grab.game) play.stick = 0;
    // a third of the way is enough, and so is a plain tap
    if (grab.swipe) { if (ok && ((grab.far || 0) < 8 || fold.t * fold.parts > 0.3)) fold.playing = true; else fold.back = true; }
    if (grab.fly && air.pull) { air.pull = null; save(); if (ok) throwIt(); }
    grab = null;
  };
  gl.addEventListener('pointerup', () => drop(true));
  gl.addEventListener('pointercancel', () => drop(false));
  const KEYS = { ArrowUp: 1, KeyW: 1, Space: 1, ArrowDown: -1, KeyS: -1 };
  addEventListener('keydown', e => {
    if (S.tab !== 'game' || play.mode !== 'flight') return;
    if (e.code in KEYS) { play.stick = KEYS[e.code]; e.preventDefault(); }
    else if (['KeyB', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code) && !e.repeat) { if (Game.boost(play.run)) gameDeck(); e.preventDefault(); }
  });
  addEventListener('keyup', e => { if (S.tab === 'game' && play.mode === 'flight' && e.code in KEYS) { play.stick = 0; e.preventDefault(); } });

  /* ---- drawing over the 3D ---- */
  const FONT = '700 15px Figtree, system-ui, sans-serif';
  function path(pts, color, width, dash = []) {
    pen.beginPath(); let on = false;
    for (const p of pts) { if (!p) { on = false; continue; } on ? pen.lineTo(p[0], p[1]) : pen.moveTo(p[0], p[1]); on = true; }
    pen.setLineDash(dash); pen.strokeStyle = color; pen.lineWidth = width; pen.lineJoin = pen.lineCap = 'round'; pen.stroke(); pen.setLineDash([]);
  }
  function dot(p, r, fill, line) { if (!p) return; pen.beginPath(); pen.arc(p[0], p[1], r, 0, 7); pen.fillStyle = fill; pen.fill(); if (line) { pen.strokeStyle = line; pen.lineWidth = 2.5; pen.stroke(); } }
  function arrow(a, b, bend, color) {
    if (!a || !b) return;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, c = [mx - dy * bend, my + dx * bend];
    pen.beginPath(); pen.moveTo(...a); pen.quadraticCurveTo(...c, ...b); pen.strokeStyle = color; pen.lineWidth = 3.5; pen.lineCap = 'round'; pen.stroke();
    const t = Math.atan2(b[1] - c[1], b[0] - c[0]), s = Math.min(13, L * 0.4);
    pen.beginPath(); pen.moveTo(...b); pen.lineTo(b[0] - s * Math.cos(t - 0.5), b[1] - s * Math.sin(t - 0.5)); pen.lineTo(b[0] - s * Math.cos(t + 0.5), b[1] - s * Math.sin(t + 0.5)); pen.closePath(); pen.fillStyle = color; pen.fill();
  }
  /* White lettering with a navy outline reads on every world. */
  function words3(text, x, y, font, wide = 4) { pen.font = font; pen.lineJoin = 'round'; pen.lineWidth = wide; pen.strokeStyle = '#12264dd9'; pen.strokeText(text, x, y); pen.fillStyle = '#fff'; pen.fillText(text, x, y); }
  function label(p, text, dy = 0) { if (!p) return; pen.textAlign = 'center'; words3(text, p[0], p[1] + dy, FONT); }
  function crease(st) {
    if (st.kind !== 'fold') return;
    const u = [-st.line.n[1], st.line.n[0]]; let lo = Infinity, hi = -Infinity;
    for (const f of st.moving) for (const q of Fold.flat(f)) if (Math.abs(Fold.dist(st.line, q)) < 1e-3) { const t = (q[0] - st.line.p[0]) * u[0] + (q[1] - st.line.p[1]) * u[1]; lo = Math.min(lo, t); hi = Math.max(hi, t); }
    if (hi <= lo) return;
    const at = t => Stage.project(st.line.p[0] + u[0] * t, st.line.p[1] + u[1] * t, 0.5);
    path([at(lo), at(hi)], '#2a63c4', 3.5, [9, 7]);
  }
  const HOT = '#d42f35';

  /* ---- each frame ---- */
  function frameFold(dt) {
    foldTick(dt);
    const b = build(find(S.plane)), g = b.guide[fold.k], mid = (b.bounds.nose + b.bounds.tail) / 2, idle = fold.t < 0.004 && !fold.playing && !fold.done;
    fold.arrow = null; fold.parts = 1;
    const hint = (a, z, bend) => { fold.arrow = [a, z]; arrow(a, z, bend, HOT); const u = still ? 0 : (performance.now() / 1500) % 1, e = ease(Math.min(1, u * 1.25)), mx = (a[0] + z[0]) / 2 - (z[1] - a[1]) * bend, my = (a[1] + z[1]) / 2 + (z[0] - a[0]) * bend, B = (p, c, q) => (1 - e) * (1 - e) * p + 2 * e * (1 - e) * c + e * e * q; pen.globalAlpha = Math.min(1, (1 - u) * 5); dot([B(a[0], mx, z[0]), B(a[1], my, z[1])], 13, '#ffffffd9', HOT); pen.globalAlpha = 1; };
    const across = () => { const { clientWidth: w, clientHeight: h } = gl; return () => { if (idle) hint([w * 0.36, h * 0.56], [w * 0.64, h * 0.56], -0.12); }; };
    if (g.pose) {
      const e = ease(fold.t), o = ['body', 'wings', 'tips'], i = o.indexOf(g.pose), pose = {};
      o.forEach((n, j) => { pose[n] = j < i ? 1 : j === i ? e : 0; });
      show(`pose${b.size}${S.plane}${i}${e}`, () => Stage.planePolys(b.faces, b.shape, pose));
      if (!dragged) { Stage.view(fold.done ? 'show' : 'pose', mid); if (fold.done && !still) { spin += dt * 9; Stage.want.az = 28 + Math.sin(spin / 28) * 34; } }
      return across();
    }
    const sub = b.stages.filter(s => s.step === fold.k), n = sub.length;
    if (!n) return;
    fold.parts = n;
    const x = fold.t * n, j = Math.min(n - 1, Math.floor(x)), t = fold.t >= 1 ? 1 : ease(x - j), st = sub[j];
    show(`fold${b.size}${S.plane}${fold.k}${j}${t}`, () => Stage.foldPolys(st, t));
    const B = st.bn || (st.bn = Fold.bounds(st.from));
    if (!dragged) Stage.view(fold.t > 0 && fold.t < 1 ? 'tilt' : 'flat', (B.nose + B.tail) / 2);
    if (st.kind !== 'fold') return across();
    if (fold.t < 0.004) return () => { crease(st); const a = Stage.project(...st.a, 0.5), z = Stage.project(...st.b, 0.5); if (!a || !z) return; dot(a, 7, '#fff', HOT); if (idle) hint(a, z, 0.22); else arrow(a, z, 0.22, HOT); };
  }
  function frameBuild(dt) {
    const b = made(), mid = (b.bounds.nose + b.bounds.tail) / 2;
    show(`make${b.key}`, () => Stage.planePolys(b.faces, b.shape, { body: 1, wings: 1, tips: 1 }));
    if (!dragged) { const az = Stage.want.az; Stage.view('show', mid); if (!still) { spin += dt * 9; Stage.want.az = 28 + Math.sin(spin / 28) * 34; } else Stage.want.az = az; }
  }
  function framePlane(dt) {
    const p = find(S.plane), b = build(p), mid = (b.bounds.nose + b.bounds.tail) / 2;
    show(`plane${p.id}${b.size}`, () => Stage.planePolys(b.faces, b.shape, { body: 1, wings: 1, tips: 1 }));
    if (!dragged) { const az = Stage.want.az; Stage.view('show', mid); if (!still) { spin += dt * 9; Stage.want.az = 28 + Math.sin(spin / 28) * 34; } else Stage.want.az = az; }
  }

  let flyKey = '';
  /* The plane as it hangs in the world, centred on its own middle. */
  function rig(p, trim) {
    const b = build(p), k = `${p.id}|${b.size}|${trim}|${p.rev || 0}`; if (flyKey === k) return; flyKey = k;
    const off = q => [q[0], q[1] - (b.bounds.nose + b.bounds.tail) / 2, q[2] - 1.5];
    Stage.flyer.set(Stage.planePolys(b.faces, b.shape, { body: 1, wings: 1, tips: 1 }, trim).map(o => ({ s: o.s, id: o.id, p: o.p.map(off), e: o.e.map(l => l.map(off)) })));
  }
  function frameGame(dt, W, H) {
    const pl = play.run ? play.run.place : placeNow(), scn = Stage.world(pl.id === 'meadow' ? 'earth' : pl.id, gapM()), best = G().best[pl.id] || 0, wide = Math.max(1, 1.25 / (W / H)), BIG = 1.9;
    rig(gamePlane(), 3);
    // Where to look so that the plane sits a set share of the way out from the middle, on any screen shape.
    const half = Math.atan(0.2867 * W / H), aimX = (ex, ez, share) => ex + ez * Math.tan(Math.atan(-ex / ez) + share * half);
    if (Stage.flyer.parent !== scn.scene) scn.scene.add(Stage.flyer);
    if (Stage.arcade.group.parent !== scn.scene) scn.scene.add(Stage.arcade.group);
    if (scn.target) scn.target.visible = false;
    play.clock += dt;
    if (play.mode === 'ready') {
      play.meter = 0.5 + 0.5 * Math.sin(play.clock * 3.1); const n = $('.meter i'); if (n) n.style.left = `${(play.meter * 100).toFixed(1)}%`;
      scn.lines.position.x = 0; Stage.arcade.update({ coins: [], thermals: [], x: 0, h: 0 }, best, dt);
      Stage.placeFlyer(0, 1.6 + Math.sin(play.clock * 1.6) * 0.02, 0, 0.2, 0, Math.sin(play.clock * 1.1) * 0.05, BIG); Stage.lightAt(scn, 4, 0, 24);
      Stage.aimWorld(-1.15 * wide, 2.1, 2.9 * wide, aimX(-1.15 * wide, 2.9 * wide, 0.36), 1.72, 0, dt, 4);
      return [scn.scene];
    }
    const run = play.run;
    if (play.mode === 'flight') {
      Game.step(run, play.stick, dt);
      for (const e of run.events.splice(0)) play.pops.push({ x: run.x, h: run.h + 0.4, t: 0, text: { coin: '+1', gold: '+5', bounce: 'Skip', boost: 'Gust' }[e] });
      play.trail.push([run.x, run.h]); if (play.trail.length > 46) play.trail.shift();
      if (run.done) { if (!play.end) play.end = 0.9; play.end -= dt; if (play.end <= 0) { play.end = 0; touchdown(); } }
    }
    play.v += (Math.hypot(run.vx, run.vz) - play.v) * Math.min(1, dt * 2);
    const slowly = Math.sqrt(pl.g / 9.81) || 1, d = (4.6 + Math.min(16, play.v / slowly) * 0.24) * wide, after = play.mode === 'after';
    Stage.placeFlyer(run.x, Math.max(run.h, 0.09), 0, run.done ? 0.02 : run.pitch, 0, run.done ? 0.16 : Math.sin(run.t * 2.3) * 0.07 + play.stick * 0.04, BIG);
    Stage.arcade.update(run, best, dt); Stage.lightAt(scn, run.x + 4, 0, 24, Math.max(0, run.h - 14) * 0);
    scn.lines.position.x = Math.max(0, Math.floor((run.x - 50) / (gapM() * 10)) * gapM() * 10);
    if (after) Stage.aimWorld(run.x - 1.7 * wide, 1.15, 3.1 * wide, run.x + aimX(-1.7 * wide, 3.1 * wide, 0.1), -0.3, 0, dt, 2);
    else Stage.aimWorld(run.x - d * 0.5, Math.max(0.75, run.h + d * 0.1), d * 0.82, run.x + aimX(-d * 0.5, d * 0.82, 0.6), Math.max(1.0, run.h + 0.3), 0, dt, 7);
    return [scn.scene, () => {
      const T = play.trail; if (!after) for (let i = 1; i < T.length; i++) { const a = Stage.project(T[i - 1][0], T[i - 1][1], 0), z = Stage.project(T[i][0], T[i][1], 0); if (a && z && T[i][0] < run.x - 0.25) { pen.globalAlpha = i / T.length * 0.55; path([a, z], '#fff', 1 + 2.2 * i / T.length); } } pen.globalAlpha = 1;
      play.pops = play.pops.filter(q => (q.t += dt) < 1.1);
      for (const q of play.pops) { const a = Stage.project(q.x, q.h + q.t * 0.7, 0); if (a) { pen.globalAlpha = Math.min(1, (1.1 - q.t) * 3); pen.textAlign = 'center'; words3(q.text, a[0], a[1], '800 22px Gabarito, sans-serif', 5); pen.globalAlpha = 1; } }
      const stepM = gapM() * 5; for (let k = Math.ceil((run.x - 25) / stepM) * stepM; k < run.x + 40; k += stepM) if (k > 0) label(Stage.project(k, 0, 3.7), about(k), 14);
      if (best > 6) label(Stage.project(best, 2.5, -2.6), 'Your best', 0);
      if (after) return;
      for (const t of run.thermals) if (t.x > run.x - 2 && t.x < run.x + 26) label(Stage.project(t.x, 0.3, 1.5), 'Rising air', 0);
      pen.textAlign = 'left'; const y0 = 56; words3(far(run.x), 28, y0, '800 44px Gabarito, sans-serif', 8); words3(`${run.got} ${run.got === 1 ? 'coin' : 'coins'}`, 28, y0 + 28, FONT); words3(`${far(Math.max(0, run.h))} up, ${speed(Math.hypot(run.vx, run.vz))}`, 28, y0 + 50, FONT);
      pen.textAlign = 'center'; const big = '800 21px Gabarito, sans-serif';
      if (run.slow && play.stick > 0) words3('Too slow to climb. Let go.', W / 2, H * 0.3, big, 6); else if (G().throws < 4 && run.t < 3.5) words3('Hold anywhere to climb. Let go to glide.', W / 2, H * 0.3, big, 6);
    }];
  }
  function frameFly(dt, W, H) {
    const w = worldNow(), scn = Stage.world(w.id, gapM()), p = find(S.plane), th = S.th;
    rig(p, th.trim); scn.scene.remove(Stage.arcade.group); if (scn.target) scn.target.visible = true; if (scn.lines) scn.lines.position.x = 0;
    if (Stage.flyer.parent !== scn.scene) scn.scene.add(Stage.flyer);
    const line = scn.look.night ? '#8fcbef' : '#ffffff', r = air.r;
    const iss = w.id === 'iss';
    const trail = (pts, upto, c, wd) => { const n = Math.max(1, Math.ceil(pts.length / 700)), o = []; for (let i = 0; i < pts.length && pts[i][0] <= upto; i += n) o.push(Stage.project(pts[i][1], pts[i][2], pts[i][3])); path(o, c, wd); };
    if (air.mode === 'ready') {
      const h = startHeight(), a = th.angle * Math.PI / 180, wide = Math.max(1, 1.3 / (W / H));
      Stage.placeFlyer(0, h, 0, a, 0, 0); Stage.lightAt(scn, 0, 0, 9);
      Stage.aimWorld(0.15, h + 0.22, 2.0 * wide, 0.5, h + 0.02, 0, dt, 5);
      return [scn.scene, () => {
        const L = 0.18 + th.speed * 0.045, s = Stage.project(0.17 * Math.cos(a), h + 0.17 * Math.sin(a), 0), e = Stage.project((0.17 + L) * Math.cos(a), h + (0.17 + L) * Math.sin(a), 0);
        arrow(s, e, 0, HOT); if (e) label(e, `${speed(th.speed)}, ${th.angle}°`, -16);
      }];
    }
    const P = r.pts;
    if (air.mode === 'flight') {
      air.t += dt * (S.slow ? 0.25 : r.time > 12 ? Math.min(3, r.time / 9) : 1);
      if (air.t >= r.time) landed();
    }
    let i = air.i || 0; while (i < P.length - 2 && P[i + 1][0] <= air.t) i++; air.i = i;
    const A = P[i], B = P[Math.min(P.length - 1, i + 1)], f = B[0] > A[0] ? Math.max(0, Math.min(1, (air.t - A[0]) / (B[0] - A[0]))) : 0;
    const [, x, h, z, pit, psi, phi] = A.map((v, j) => v + (B[j] - v) * f);
    const onGround = air.mode === 'after' && r.end === 'landed';
    Stage.placeFlyer(x, onGround ? h + 0.02 : h, z, onGround ? 0 : pit, psi, onGround ? 0 : phi);
    if (air.mode === 'flight') {
      Stage.lightAt(scn, x, z, 14);
      if (iss) Stage.aimWorld(Math.min(9.2, x + 0.2), 1.25, 4.6, x + 0.3, 1.1, 0, dt, 3);
      else { const c = Math.cos(psi), s = Math.sin(psi); Stage.aimWorld(x - 1.35 * c - 1.0 * s, Math.max(0.3, h + 0.45), z - 1.35 * s + 1.0 * c, x + 0.35 * c, h, z + 0.35 * s, dt, 6); }
      return [scn.scene, () => {
        trail(P, air.t, line, 3);
        if (iss) return;
        pen.textAlign = 'left'; words3(far(Math.hypot(x, z)), 28, 60, '800 40px Gabarito, sans-serif', 7); words3(`${secs(air.t)}, ${far(Math.max(0, h))} up`, 28, 86, FONT);
      }];
    }
    // after landing, step back and show the whole flight
    let x0 = 0, x1 = 1, hi = 1, z0 = 0, z1 = 0;
    for (const q of P) { x0 = Math.min(x0, q[1]); x1 = Math.max(x1, q[1]); hi = Math.max(hi, q[2]); z0 = Math.min(z0, q[3]); z1 = Math.max(z1, q[3]); }
    const cx = (x0 + x1) / 2, span = Math.max(x1 - x0 + 2, hi * 2.4 * W / H, 5), far0 = span / (2 * Math.tan(16 * Math.PI / 180) * (W / H)) * 1.08, dist = Math.max(far0, 6);
    Stage.lightAt(scn, cx, 0, Math.min(45, span * 0.62));
    if (iss) Stage.aimWorld(5, 1.3, Math.max(8, 12 / (0.574 * W / H)), 5, 1.0, 0, dt, 2.2);
    else Stage.aimWorld(cx, Math.max(1.4, hi * 0.5 + dist * 0.2), (z0 + z1) / 2 + dist, cx, hi * 0.4, (z0 + z1) / 2, dt, 2.2);
    return [scn.scene, () => {
      for (const g of air.ghosts) trail(g, 1e9, scn.look.night ? '#ffffff44' : '#ffffff77', 2);
      trail(P, 1e9, line, 5); trail(P, 1e9, HOT, 2.5);
      if (iss) return;
      const stepM = gapM() * (span > 90 ? 4 : span > 35 ? 2 : 1);
      for (let d = stepM; d <= x1 + stepM && d <= 150; d += stepM) label(Stage.project(d, 0, 3.6), about(+d.toFixed(3)), 14);
      dot(Stage.project(r.x, 0.02, r.y), 5, HOT, '#fff');
    }];
  }

  let last = performance.now(), slow = 0;
  function frame(now) {
    const gap = now - last, dt = Math.min(0.12, gap / 1000); last = now;
    // a pause of a second or more is a hidden tab, not a slow machine
    if (gap < 1000) { slow = gap > 42 ? slow + 1 : Math.max(0, slow - 1); if (slow > 30) { slow = 0; if (Stage.easeOff() >= 3) slow = -Infinity; } }
    if (S.tab === 'hangar') return requestAnimationFrame(frame);
    const [W, H] = Stage.resize();
    if (W && H) {
      let scene = Stage.bench, over;
      if (S.tab === 'fly') [scene, over] = frameFly(dt, W, H);
      else if (S.tab === 'game') [scene, over] = frameGame(dt, W, H);
      else { over = S.tab === 'fold' ? frameFold(dt) : S.tab === 'build' ? frameBuild(dt) : framePlane(dt); Stage.aimBench(dt, W, H); }
      if (scene !== Stage.bench) Stage.lands.follow(Stage.lands.worlds().find(q => q.scene === scene), Stage.cam, Stage.look.x, dt);
      Stage.render(scene);
      if (over) over();
    }
    requestAnimationFrame(frame);
  }

  Stage.setMat(ft() ? 1.27 : 1);
  if (!location.hash || !route() || !document.body.className) go(S.tab);
  requestAnimationFrame(frame);
}
