{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const panel = $('#panel'), deck = $('#deck'), caption = $('#caption'), dlg = $('#sheet'), pen = Stage.pen, gl = Stage.gl;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TABS = ['hangar', 'look', 'fold', 'fly', 'invent', 'log'], OF_PLANE = ['look', 'fold', 'fly'];

  /* ---- saved state ---- */
  const KEY = 'creaseworks-1';
  const S = {
    tab: 'hangar', plane: 'dart', size: 'letter', gsm: 75, color: '#d42f35',
    units: /^en-US|^en$/i.test(navigator.language) ? 'ft' : 'm', goal: '', level: 0, sort: 'level',
    mine: [], done: {}, best: {}, log: [], world: 'earth', custom: { g: 5, rho: 2 }, slow: false,
    th: { speed: 6, angle: 5, height: 1.7, trim: 2, turn: 0 },
    draft: null, colors: {}, open: {}, form: { dist: '', time: '', note: '' },
  };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* first visit, or storage is off */ }
  let saving;
  const save = () => { clearTimeout(saving); saving = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage is off */ } }, 150); };
  if (!TABS.includes(S.tab)) S.tab = 'hangar';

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
  const built = new Map();
  function build(p) {
    const mine = !!p.mine, size = mine ? p.size : S.size, key = `${p.id}|${size}|${S.gsm}`;
    if (built.has(key)) return built.get(key);
    const { w, h } = Fold.SIZES[size], c = w / 2;
    const steps = mine ? p.steps : p.steps(c, h), shape = mine ? p.shape : p.shape(c, h);
    const r = Fold.run(size, steps), ac = Aero.measure(r.faces, shape, S.gsm);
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
  const colorOf = p => S.colors[p.id] || p.color || '#d42f35', thumbKey = p => p.id + colorOf(p) + S.size;
  function ensureThumbs() {
    const need = all().filter(p => !thumb[thumbKey(p)]);
    if (!need.length) return;
    Stage.thumbs(need.map(p => ({ ...build(p), color: colorOf(p) }))).forEach((u, i) => { thumb[thumbKey(need[i])] = u; });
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
    { id: 'own', name: 'Test pilot', on: 'earth', text: () => `Fly a plane you invented ${about(12)} on Earth.`, ok: (r, p) => p.mine && r.dist >= 12 },
  ];

  /* ---- what the stage is doing ---- */
  let shown = '', spin = 0, dragged = false;
  const fold = { k: 0, t: 0, wait: 0, playing: false, auto: false }; // step k, progress t
  const lab = { a: null, b: null, hover: null, flat: true, preview: null };
  const air = { mode: 'ready', r: null, t: 0, ghosts: [], pull: null, seed: 0, sum: null, won: [] };

  const show = (key, make) => { if (shown !== key) { Stage.paper.set(make()); shown = key; } };
  const ease = t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

  /* ---- shared bits ---- */
  const steps = p => `<button class="back" data-go="hangar">All planes</button>
    <nav class="seg" aria-label="${esc(p.name)}">${[['look', 'Look'], ['fold', 'Fold'], ['fly', 'Fly']].map(([t, n]) => `<button data-go="${t}" ${S.tab === t ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</nav>`;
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
    panel.innerHTML = `<div class="hall"><div class="top"><h2>Pick a plane</h2>
      <div class="chips" role="group" aria-label="Show planes that">${goals.map(([v, n]) => `<button class="chip" data-goal="${v}" aria-pressed="${S.goal === v}">${n}</button>`).join('')}</div>
      <label class="sort">Sort by <select id="sort">${[['level', 'easiest'], ['far', 'farthest'], ['long', 'longest in the air']].map(([v, n]) => option(v, n, S.sort === v)).join('')}</select></label></div>
      <ul class="gallery">${list.map(q => { const u = build(q); return `<li><button data-plane="${esc(q.id)}"><img alt="" src="${thumb[thumbKey(q)]}"><b>${esc(q.name)}</b><span>${q.mine ? 'Yours' : LEVEL[q.level]}${u.far ? `, flies ${about(u.far)}` : ''}</span></button></li>`; }).join('')}
      <li><button class="new" data-go="invent"><svg viewBox="0 0 120 82" aria-hidden="true"><path d="M30 6h42l18 18v52H30z"/><path d="M72 6v18h18"/></svg><b>Invent your own</b><span>Start from a blank sheet</span></button></li></ul></div>`;
  }

  /* ---- one plane ---- */
  function viewLook() {
    const p = find(S.plane), b = build(p), ac = b.ac;
    caption.className = '';
    caption.innerHTML = `<h2>${esc(p.name)}</h2><p>${esc(p.blurb || 'One of yours.')}</p>`;
    deck.innerHTML = '<button class="btn go" data-go="fold">Fold it</button><button class="btn" data-go="fly">Fly it</button>';
    const colors = [['#d42f35', 'Red'], ['#ef6c3a', 'Orange'], ['#f2b61f', 'Yellow'], ['#2f8f6b', 'Green'], ['#1d4e9e', 'Blue'], ['#7a4fc0', 'Purple'], ['#ef7fa8', 'Pink'], ['#f6f5f1', 'White']];
    panel.innerHTML = `${steps(p)}
      <dl class="facts"><div><dt>Difficulty</dt><dd>${p.mine ? 'Yours' : LEVEL[p.level]}</dd></div><div><dt>Steps</dt><dd>${b.guide.length}</dd></div>${b.far ? `<div><dt>Best distance</dt><dd>${about(b.far)}</dd></div><div><dt>Best time</dt><dd>${secs(b.long)}</dd></div>` : ''}</dl>
      <p class="verdict">${balance(ac)}</p>
      <section><h3>Paper color</h3><div class="swatches" role="group" aria-label="Paper color">${colors.map(([c, n]) => `<button class="swatch" style="background:${c}" data-color="${c}" aria-label="${n}" aria-pressed="${colorOf(p) === c}"></button>`).join('')}</div></section>
      ${more('paper', 'Paper and measurements', `<div class="two"><label class="f">Size<select id="size">${Object.entries(Fold.SIZES).map(([v, z]) => option(v, z.name, S.size === v)).join('')}</select></label>
        <label class="f">Thickness<select id="gsm">${[[60, 'Thin, 60 gsm'], [75, 'Printer, 75 gsm'], [100, 'Heavy, 100 gsm'], [160, 'Card, 160 gsm']].map(([v, n]) => option(v, n, S.gsm === v)).join('')}</select></label>
        <label class="f">Units<select id="units">${option('ft', 'Feet, inches', ft())}${option('m', 'Metric', !ft())}</select></label></div>
        ${ac.ok ? `<dl class="facts"><div><dt>Weight</dt><dd>${(ac.mass * 1000).toFixed(1)} g</dd></div><div><dt>Wingspan</dt><dd>${small(ac.span * 100)}</dd></div><div><dt>Length</dt><dd>${small(ac.length * 100)}</dd></div><div><dt>Nose layers</dt><dd>${ac.thick}</dd></div></dl>` : ''}<p class="dim">Distances are the best the simulator can find. Real throws vary.</p>`)}
      <div class="row"><button class="btn" data-remix>Remix this plane</button>${p.mine ? `<button class="btn" data-del="${esc(p.id)}">Delete it</button>` : ''}</div>`;
  }

  /* ---- fold along ---- */
  function viewFold() {
    const p = find(S.plane), b = build(p), n = b.guide.length;
    fold.k = Math.min(fold.k, n - 1);
    caption.className = 'slim';
    caption.innerHTML = `<p><b>Step ${fold.k + 1} of ${n}</b> ${esc(b.guide[fold.k].text)}</p>`;
    deck.innerHTML = `<button class="btn" data-step="-1" ${fold.k ? '' : 'disabled'}>Back</button><button class="btn" data-step="0">Again</button>${fold.k < n - 1 ? '<button class="btn go" data-step="1">Next step</button>' : '<button class="btn go" data-go="fly">Fly it</button>'}`;
    panel.innerHTML = `${steps(p)}
      <ol class="steps">${b.guide.map((g, i) => `<li class="${i < fold.k ? 'past' : ''}"><button data-k="${i}" ${i === fold.k ? 'aria-current="step"' : ''}>${esc(g.text)}</button></li>`).join('')}</ol>
      <div class="row"><button class="btn" data-auto>${fold.auto ? 'Pause' : 'Play all steps'}</button><button class="btn" data-pattern>Crease pattern</button></div>
      <p class="dim">Use ${Fold.SIZES[b.size].name} paper with a short edge at the top. Each square on the mat is ${ft() ? 'half an inch' : '1 cm'}.</p>`;
  }
  function playStep(k) { fold.k = k; fold.t = 0; fold.wait = still ? 0.2 : 1; fold.playing = true; dragged = false; viewFold(); }
  function autoStep(dt) {
    if (!fold.auto || fold.playing) return;
    fold.rest = (fold.rest || 0) + dt;
    if (fold.rest < 0.9) return;
    fold.rest = 0;
    if (fold.k < build(find(S.plane)).guide.length - 1) playStep(fold.k + 1); else { fold.auto = false; viewFold(); }
  }

  /* ---- invent ---- */
  const blank = () => ({ name: '', size: S.size, steps: [], shape: { nose: 2, tail: 2.5, tips: 0, dihedral: 8 }, mirror: true });
  let draftKey = '', draftB = null;
  function draftBuild() {
    const d = S.draft, k = JSON.stringify([d.steps, d.shape, d.size, S.gsm]);
    if (k !== draftKey) {
      draftKey = k;
      const r = Fold.run(d.size, d.steps), bounds = Fold.bounds(r.faces);
      const lim = Math.max(0.5, bounds.half - 2), sh = d.shape;
      const shape = { ...sh, nose: Math.min(sh.nose, lim), tail: Math.min(sh.tail, lim), tips: Math.min(sh.tips, Math.max(0, bounds.half - Math.max(sh.nose, sh.tail) - 1.5)) };
      const ac = Aero.measure(r.faces, shape, S.gsm);
      draftB = { ...r, shape, bounds, ac, key: k };
      if (ac.ok) { const E = Aero.WORLDS[0], th = Aero.tune(ac, E, { height: 1.7, seed: 0 }, 'dist'); draftB.far = Aero.fly(ac, E, th, false).dist; }
    }
    return draftB;
  }
  function viewInvent() {
    if (!S.draft) S.draft = blank();
    const d = S.draft;
    panel.innerHTML = `<div class="row"><button class="btn" data-lab="undo">Undo</button><button class="btn" data-lab="flip">Turn over</button><button class="btn" data-lab="new">New sheet</button></div>
      <p class="verdict" id="verdict"></p>
      <section><h3>Shape the wings</h3>
        ${slider('nose', 'Body depth at the nose', d.shape.nose, 0, 7, 0.1, small)}
        ${slider('tail', 'Body depth at the tail', d.shape.tail, 0.5, 8, 0.1, small)}
        ${slider('tips', 'Turned-up tips', d.shape.tips, 0, 4, 0.1, v => v ? small(v) : 'None')}</section>
      <form id="keep"><label class="f">Name<input id="pname" maxlength="30" autocomplete="off" placeholder="Give it a name" value="${esc(d.name)}"></label>
      <button class="btn go">Save plane</button><p class="dim" id="said" role="status"></p></form>
      ${more('lab', 'More options', `${slider('dihedral', 'Wing tilt', d.shape.dihedral, -5, 30, 1, v => `${v}°`)}
        <label class="tick"><input type="checkbox" id="mirror" ${d.mirror ? 'checked' : ''}> Copy each fold to the other side</label>
        <label class="f">Start from a design<select id="from"><option value="">Choose a plane to copy</option>${all().map(q => option(q.id, esc(q.name))).join('')}</select></label>`)}`;
    labStatus();
  }
  function labStatus() {
    const d = S.draft, b = draftBuild(), n = d.steps.length;
    caption.className = lab.flat ? 'slim' : '';
    caption.innerHTML = lab.flat ? `<p>${n ? 'Keep folding, or see it as a plane.' : 'Grab a corner of the sheet and drag it.'}</p>` : `<h2>${esc(d.name || 'Your plane')}</h2><p>${b.far ? `Best simulated throw on Earth: ${far(b.far)}` : 'Not airworthy yet.'}</p>`;
    deck.innerHTML = `<button class="btn go" data-lab="view">${lab.flat ? 'See it as a plane' : 'Back to the flat sheet'}</button>`;
    const v = $('#verdict'); if (v) v.textContent = n ? balance(b.ac) : 'A flat sheet will not fly. Fold some weight into the nose, which is the top edge.';
    const u = $('[data-lab=undo]'); if (u) u.disabled = !n;
  }
  function remix(p) {
    const b = build(p);
    S.draft = { name: `${p.name} remix`.slice(0, 30), size: b.size, steps: b.steps.map(({ a, b, mirror, flip, text }) => flip ? { flip } : { a, b, mirror: !!mirror, text }), shape: { ...b.shape }, mirror: true };
    lab.flat = true; save(); go('invent');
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
  const VIEW = { hangar: viewHangar, look: viewLook, fold: viewFold, invent: viewInvent, fly: viewFly, log: viewLog };
  const TITLE = { hangar: 'Planes', look: 'Look', fold: 'Fold', invent: 'Invent', fly: 'Fly', log: 'Logbook' };
  const hashFor = tab => tab === 'hangar' ? 'planes' : tab === 'log' ? 'logbook' : OF_PLANE.includes(tab) ? `${S.plane}-${tab}` : tab;
  function repaint() { Stage.back.color.set(S.tab === 'invent' ? '#d42f35' : colorOf(find(S.plane))); }
  function go(tab, push = true) {
    S.tab = tab; save(); shown = ''; dragged = false; fold.auto = false;
    const area = OF_PLANE.includes(tab) ? 'hangar' : tab;
    for (const b of $$('#tabs button')) b.dataset.go === area ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    document.body.className = `on-${tab}`;
    document.title = tab === 'hangar' ? 'Creaseworks' : `${OF_PLANE.includes(tab) ? `${TITLE[tab]} the ${find(S.plane).name}` : TITLE[tab]}, Creaseworks`.replace('Look the ', '');
    if (push && location.hash.slice(1) !== hashFor(tab)) location.hash = hashFor(tab);
    repaint();
    gl.className = tab === 'invent' && lab.flat ? 'fold' : '';
    if (tab === 'fold') { playStep(0); } else { if (tab === 'fly') flyReady(); VIEW[tab](); }
    panel.scrollTop = 0;
  }
  function pick(id) { S.plane = id; fold.k = 0; shown = ''; dragged = false; air.r = null; air.ghosts = []; save(); }
  /* The address bar and the Back button follow along. */
  function route() {
    const h = location.hash.slice(1), m = h.match(/^(\w+)-(look|fold|fly)$/);
    if (h === hashFor(S.tab)) return true;
    if (m && all().some(p => p.id === m[1])) { pick(m[1]); go(m[2], false); return true; }
    const t = { planes: 'hangar', invent: 'invent', logbook: 'log' }[h];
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
    else if ('remix' in d) remix(find(S.plane));
    else if ('goal' in d) { S.goal = d.goal; save(); keep(viewHangar); }
    else if (d.plane) { pick(d.plane); go('look'); }
    else if ('auto' in d) { fold.auto = !fold.auto; if (fold.auto && fold.k === build(find(S.plane)).guide.length - 1) playStep(0); else keep(viewFold); }
    else if (d.del) { S.mine = S.mine.filter(p => p.id !== d.del); S.log = S.log.filter(l => l.plane !== d.del); if (S.plane === d.del) pick('dart'); go('hangar'); }
    else if (d.color) { S.colors[S.plane] = d.color; repaint(); save(); keep(viewLook); }
    else if (d.step) fold.auto = false, playStep(Math.max(0, fold.k + +d.step));
    else if (d.k) fold.auto = false, playStep(+d.k);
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
    else if (d.lab) {
      const D = S.draft;
      if (d.lab === 'undo') { D.steps.pop(); lab.flat = true; }
      if (d.lab === 'flip') { D.steps.push({ flip: true }); lab.flat = true; }
      if (d.lab === 'new') { S.draft = blank(); lab.flat = true; viewInvent(); }
      if (d.lab === 'view') { lab.flat = !lab.flat; dragged = false; }
      gl.className = lab.flat ? 'fold' : ''; save(); labStatus();
    }
  });

  panel.addEventListener('input', e => {
    const t = e.target, id = t.id, v = +t.value;
    if (t.type === 'range') {
      if (['nose', 'tail', 'tips', 'dihedral'].includes(id)) { S.draft.shape[id] = v; if (lab.flat) { lab.flat = false; gl.className = ''; dragged = false; } labStatus(); }
      else if (id === 'cg') S.custom.g = v; else if (id === 'crho') S.custom.rho = v;
      else { S.th[id] = v; if (air.mode === 'after') { flyReady(); flyDeck(); } }
      $(`output[for=${id}]`).textContent = fmts[id](v);
    } else if (id === 'pname') S.draft.name = t.value;
    else if (['dist', 'time', 'note'].includes(id)) S.form[id] = t.value;
    save();
  });
  panel.addEventListener('change', e => {
    const t = e.target, y = panel.scrollTop;
    if (t.id === 'sort') S.sort = t.value;
    else if (t.id === 'size') { S.size = t.value; shown = ''; } else if (t.id === 'gsm') S.gsm = +t.value;
    else if (t.id === 'units') { S.units = t.value; built.clear(); Stage.setMat(ft() ? 1.27 : 1); }
    else if (t.id === 'mirror') { S.draft.mirror = t.checked; return save(); }
    else if (t.id === 'slow') { S.slow = t.checked; return save(); }
    else if (t.id === 'from') { if (t.value) remix(find(t.value)); return; }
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
      const D = S.draft, said = $('#said'), b = draftBuild();
      if (!D.steps.length) { said.textContent = 'Make at least one fold first.'; return; }
      if (!D.name.trim()) { said.textContent = 'Type a name first.'; $('#pname').focus(); return; }
      const p = { id: `my${Date.now()}`, mine: true, name: D.name.trim(), size: D.size, steps: D.steps.slice(), shape: { ...b.shape }, color: '#d42f35', blurb: 'One of yours.' };
      S.mine.push(p); S.draft = null; pick(p.id); go('look');
    }
  });

  /* ---- hands on the stage ---- */
  let grab = null;
  const at = e => { const r = gl.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function snapPoint(q, faces, reach) {
    let best = null, bd = reach;
    for (const f of faces) for (const p of Fold.flat(f)) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  function labFold(a, b) {
    const D = S.draft, st = { a, b, mirror: D.mirror && Math.abs(a[0]) > 0.3 };
    return { st, r: Fold.run(D.size, [...D.steps, st]) };
  }
  gl.addEventListener('pointerdown', e => {
    const q = at(e); gl.setPointerCapture(e.pointerId);
    if (S.tab === 'invent' && lab.flat) {
      const F = draftBuild().faces, s = Stage.toSheet(...q), a = snapPoint(s, F, e.pointerType === 'touch' ? 2.4 : 1.5) || (Fold.topFaceAt(F, s) >= 0 ? s : null);
      if (a) { lab.a = a; lab.b = null; grab = { lab: true }; }
      return;
    }
    if (S.tab === 'fly') { if (air.mode === 'after') { flyReady(); flyDeck(); } if (air.mode === 'ready') { grab = { fly: true, q }; } return; }
    grab = { q, az: Stage.want.az, el: Stage.want.el };
  });
  gl.addEventListener('pointermove', e => {
    const q = at(e);
    if (S.tab === 'invent' && lab.flat && !grab) lab.hover = snapPoint(Stage.toSheet(...q), draftBuild().faces, 1.5);
    if (!grab) return;
    if (grab.lab) {
      let b = Stage.toSheet(...q);
      b = snapPoint(b, draftBuild().faces, 0.7) || b;
      if (Math.abs(b[0]) < 0.6) b = [0, b[1]];
      lab.b = Math.hypot(b[0] - lab.a[0], b[1] - lab.a[1]) > 0.4 ? b : null;
      lab.preview = lab.b && labFold(lab.a, lab.b).r;
      shown = '';
    } else if (grab.fly) {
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
    if (grab.lab) {
      if (ok && lab.b && S.draft.steps.length < 16) {
        const { st, r } = labFold(lab.a, lab.b);
        if (r.stages.some(s => s.step === S.draft.steps.length)) S.draft.steps.push(st);
      }
      lab.a = lab.b = lab.preview = null; shown = ''; save(); labStatus();
    }
    if (grab.fly && air.pull) { air.pull = null; save(); if (ok) throwIt(); }
    grab = null;
  };
  gl.addEventListener('pointerup', () => drop(true));
  gl.addEventListener('pointercancel', () => drop(false));
  gl.addEventListener('pointerleave', () => { lab.hover = null; });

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
    const b = build(find(S.plane)), g = b.guide[fold.k], mid = (b.bounds.nose + b.bounds.tail) / 2;
    if (fold.wait > 0) fold.wait -= dt;
    else if (fold.playing) { fold.t = Math.min(1, fold.t + dt / (still ? 0.01 : g.pose ? 1.5 : 1.7)); if (fold.t >= 1) fold.playing = false; }
    if (g.pose) {
      const e = ease(fold.t), o = ['body', 'wings', 'tips'], i = o.indexOf(g.pose), pose = {};
      o.forEach((n, j) => { pose[n] = j < i ? 1 : j === i ? e : 0; });
      show(`pose${b.size}${S.plane}${i}${e}`, () => Stage.planePolys(b.faces, b.shape, pose));
      if (!dragged) Stage.view('pose', mid);
      return;
    }
    const sub = b.stages.filter(s => s.step === fold.k), n = sub.length;
    if (!n) return;
    const x = fold.t * n, j = Math.min(n - 1, Math.floor(x)), t = fold.t >= 1 ? 1 : ease(x - j), st = sub[j];
    show(`fold${b.size}${S.plane}${fold.k}${j}${t}`, () => Stage.foldPolys(st, t));
    const B = st.bn || (st.bn = Fold.bounds(st.from));
    if (!dragged) Stage.view(fold.t > 0 && fold.t < 1 ? 'tilt' : 'flat', (B.nose + B.tail) / 2);
    if (t === 0 && st.kind === 'fold') return () => { crease(st); const a = Stage.project(...st.a, 0.5), z = Stage.project(...st.b, 0.5); arrow(a, z, 0.22, HOT); dot(a, 6, '#fff', HOT); };
  }
  function frameLab() {
    const b = draftBuild(), mid = (b.bounds.nose + b.bounds.tail) / 2;
    if (!lab.flat) {
      show(`lab${b.key}${S.plane}`, () => Stage.planePolys(b.faces, b.shape, { body: 1, wings: 1, tips: 1 }));
      if (!dragged) Stage.view('show', mid);
      return;
    }
    if (!lab.a) Stage.view('flat', mid);
    if (lab.preview) { show(`pre${lab.b}`, () => Stage.flatPolys(lab.preview.faces)); }
    else show(`flat${b.key}`, () => Stage.flatPolys(b.faces));
    return () => {
      if (lab.a) {
        if (lab.preview) lab.preview.stages.filter(s => s.step === S.draft.steps.length).forEach(crease);
        const a = Stage.project(...lab.a, 0.5); if (lab.b) arrow(a, Stage.project(...lab.b, 0.5), 0.12, HOT); dot(a, 7, '#fff', HOT);
      } else {
        path([Stage.project(0, b.bounds.nose + 1, 0), Stage.project(0, b.bounds.tail - 1, 0)], '#ffffff80', 1.5, [4, 6]);
        label(Stage.project(0, b.bounds.nose + 1, 0), 'Nose', -6);
        if (!S.draft.steps.length) for (const p of Fold.flat(b.faces[0])) dot(Stage.project(...p, 0.2), 6, '#fff', '#1d4e9e');
        if (lab.hover) dot(Stage.project(...lab.hover, 0.5), 8, HOT);
      }
    };
  }
  function framePlane(dt) {
    const p = find(S.plane), b = build(p), mid = (b.bounds.nose + b.bounds.tail) / 2;
    show(`plane${p.id}${b.size}`, () => Stage.planePolys(b.faces, b.shape, { body: 1, wings: 1, tips: 1 }));
    if (!dragged) { const az = Stage.want.az; Stage.view('show', mid); if (!still) { spin += dt * 9; Stage.want.az = 28 + Math.sin(spin / 28) * 34; } else Stage.want.az = az; }
  }

  let flyKey = '';
  function frameFly(dt, W, H) {
    const w = worldNow(), scn = Stage.world(w.id, gapM()), p = find(S.plane), b = build(p), th = S.th, k = `${p.id}${b.size}${th.trim}`;
    if (flyKey !== k) { flyKey = k; Stage.flyer.set(Stage.planePolys(b.faces, b.shape, { body: 1, wings: 1, tips: 1 }, th.trim).map(o => ({ s: o.s, hide: o.hide, p: o.p.map(q => [q[0], q[1] - (b.bounds.nose + b.bounds.tail) / 2, q[2] - 1.5]) }))); }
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
    if (gap < 1000) { slow = gap > 42 ? slow + 1 : Math.max(0, slow - 1); if (slow > 30) { slow = 0; if (Stage.easeOff() >= 2) slow = -Infinity; } }
    const [W, H] = Stage.resize();
    if (W && H) {
      let scene = Stage.bench, over;
      if (S.tab === 'fly') { [scene, over] = frameFly(dt, W, H); }
      else { if (S.tab === 'fold') autoStep(dt); over = S.tab === 'fold' ? frameFold(dt) : S.tab === 'invent' ? frameLab() : framePlane(dt); Stage.aimBench(dt, W, H); }
      Stage.render(scene);
      if (over) over();
    }
    requestAnimationFrame(frame);
  }

  Stage.setMat(ft() ? 1.27 : 1);
  if (!location.hash || !route() || !document.body.className) go(S.tab);
  requestAnimationFrame(frame);
}
