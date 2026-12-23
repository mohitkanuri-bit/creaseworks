{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const panel = $('#panel'), deck = $('#deck'), caption = $('#caption'), dlg = $('#sheet'), pen = Stage.pen, gl = Stage.gl;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TABS = ['hangar', 'fold', 'invent', 'fly', 'log'];

  /* ---- saved state ---- */
  const KEY = 'creaseworks-1';
  const S = {
    tab: 'hangar', plane: 'dart', size: 'letter', gsm: 75, color: '#d42f35',
    units: /^en-US|^en$/i.test(navigator.language) ? 'ft' : 'm', goal: '', level: 0, sort: 'level',
    mine: [], done: {}, best: {}, log: [], world: 'earth', custom: { g: 5, rho: 2 }, slow: false,
    th: { speed: 6, angle: 5, height: 1.7, trim: 2, turn: 0 },
    draft: null, form: { dist: '', time: '', note: '' },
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
  const about = m => ft() ? `${Math.round(m * 3.28084)} ft` : `${m} m`;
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
  function ensureThumbs() {
    const need = all().filter(p => !thumb[p.id + S.color + S.size]);
    if (!need.length) return;
    Stage.thumbs(need.map(build)).forEach((u, i) => { thumb[need[i].id + S.color + S.size] = u; });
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
  const fold = { k: 0, t: 0, wait: 0, playing: false };       // Fold tab: step k, progress t
  const lab = { a: null, b: null, hover: null, flat: true, preview: null };
  const air = { mode: 'ready', r: null, t: 0, ghosts: [], pull: null, seed: 0, sum: null, won: [] };

  const show = (key, make) => { if (shown !== key) { Stage.paper.set(make()); shown = key; } };
  const ease = t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

  /* ---- hangar ---- */
  function viewHangar() {
    ensureThumbs();
    const p = find(S.plane), b = build(p);
    caption.className = '';
    caption.innerHTML = `<h2>${esc(p.name)}</h2><p>${esc(p.blurb || 'One of yours.')}</p>`;
    deck.innerHTML = `<button class="btn go" data-go="fold">Fold it</button><button class="btn" data-go="fly">Fly it</button><button class="btn" data-remix>Remix it</button>`;
    const goals = [['', 'Everything'], ['far', 'Going far'], ['float', 'Floating'], ['tricks', 'Tricks']];
    let list = all().filter(q => (!S.goal || (q.good || []).includes(S.goal)) && (!S.level || q.level === S.level));
    const by = { level: (x, y) => (x.level || 0) - (y.level || 0), far: (x, y) => (build(y).far || 0) - (build(x).far || 0), long: (x, y) => (build(y).long || 0) - (build(x).long || 0) };
    list = list.sort(by[S.sort] || by.level);
    const ac = b.ac;
    panel.innerHTML = `
      <fieldset><legend>Good at</legend><div class="chips">${goals.map(([v, n]) => `<button class="chip" data-goal="${v}" aria-pressed="${S.goal === v}">${n}</button>`).join('')}</div></fieldset>
      <div class="two"><label class="f">Difficulty<select id="level">${['Any', 'Easy', 'Medium', 'Fiddly'].map((n, i) => `<option value="${i}" ${S.level === i ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="f">Sort by<select id="sort">${[['level', 'Easiest'], ['far', 'Farthest'], ['long', 'Longest in the air']].map(([v, n]) => `<option value="${v}" ${S.sort === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      ${list.length ? `<ul class="planes">${list.map(q => { const u = build(q); return `<li><button class="pick" data-plane="${esc(q.id)}" aria-current="${q.id === p.id}"><img alt="" src="${thumb[q.id + S.color + S.size]}"><span><b>${esc(q.name)}</b><small>${q.mine ? 'Yours' : LEVEL[q.level]}, ${q.steps.length && u.guide.length} steps${u.far ? `<br>${far(u.far)}, ${secs(u.long)}` : ''}</small></span></button>${q.mine ? `<button class="x" data-del="${esc(q.id)}" aria-label="Delete ${esc(q.name)}">Delete</button>` : ''}</li>`; }).join('')}</ul>
      <p class="dim">Distances and times are the best the simulator can find for each design. Real throws vary.</p>` : '<p>No plane matches both filters. Set difficulty to Any to see more.</p>'}
      <section><h3>${esc(p.name)} up close</h3>${ac.ok ? `<dl class="facts"><div><dt>Weight</dt><dd>${(ac.mass * 1000).toFixed(1)} g</dd></div><div><dt>Wingspan</dt><dd>${small(ac.span * 100)}</dd></div><div><dt>Length</dt><dd>${small(ac.length * 100)}</dd></div><div><dt>Nose layers</dt><dd>${ac.thick}</dd></div></dl>` : ''}<p class="verdict" style="margin-top:12px">${balance(ac)}</p></section>
      ${paperControls()}`;
  }
  function paperControls() {
    const colors = [['#d42f35', 'Red'], ['#1d4e9e', 'Blue'], ['#f2b61f', 'Yellow'], ['#2f8f6b', 'Green'], ['#ef7fa8', 'Pink'], ['#f4f4f4', 'Plain white']];
    return `<section><h3>Your paper</h3><div class="row" role="group" aria-label="Paper color" style="margin-bottom:14px;gap:12px">${colors.map(([c, n]) => `<button class="swatch" style="background:${c}" data-color="${c}" aria-label="${n}" aria-pressed="${S.color === c}"></button>`).join('')}</div>
      <div class="two"><label class="f">Size<select id="size">${Object.entries(Fold.SIZES).map(([v, s]) => `<option value="${v}" ${S.size === v ? 'selected' : ''}>${s.name}</option>`).join('')}</select></label>
      <label class="f">Thickness<select id="gsm">${[[60, 'Thin, 60 gsm'], [75, 'Printer, 75 gsm'], [100, 'Heavy, 100 gsm'], [160, 'Card, 160 gsm']].map(([v, n]) => `<option value="${v}" ${S.gsm === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="f">Units<select id="units"><option value="ft" ${ft() ? 'selected' : ''}>Feet, inches</option><option value="m" ${ft() ? '' : 'selected'}>Metric</option></select></label></div></section>`;
  }

  /* ---- fold along ---- */
  function viewFold() {
    const p = find(S.plane), b = build(p), n = b.guide.length;
    fold.k = Math.min(fold.k, n - 1);
    caption.className = 'slim';
    caption.innerHTML = `<p>${esc(b.guide[fold.k].text)}</p>`;
    deck.innerHTML = `<button class="btn" data-step="-1" ${fold.k ? '' : 'disabled'}>Back</button><button class="btn" data-step="0">Show me again</button>${fold.k < n - 1 ? '<button class="btn go" data-step="1">Next step</button>' : '<button class="btn go" data-go="fly">Fly it</button>'}`;
    panel.innerHTML = `<h2>${n} steps to a ${esc(p.name)}</h2>
      <ol class="steps">${b.guide.map((g, i) => `<li><button data-k="${i}" ${i === fold.k ? 'aria-current="step"' : ''}>${esc(g.text)}</button></li>`).join('')}</ol>
      <p class="dim">Start with a sheet of ${Fold.SIZES[b.size].name} paper, short edge at the top. Run a fingernail along every crease. Drag the view to look around.</p>
      <div class="row"><button class="btn" data-pattern>Crease pattern</button><button class="btn" data-remix>Remix it</button></div>
      <label class="f">Plane<select id="plane">${all().map(q => `<option value="${esc(q.id)}" ${q.id === p.id ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label>`;
  }
  function playStep(k) { fold.k = k; fold.t = 0; fold.wait = still ? 0.2 : 1; fold.playing = true; dragged = false; viewFold(); }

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
    panel.innerHTML = `<div><h2>Invent a plane</h2><p class="dim" style="margin-top:6px">Drag any corner or edge of the sheet to where you want it. Then shape the wings and see if it flies.</p></div>
      <div class="row"><button class="btn" data-lab="undo">Undo</button><button class="btn" data-lab="flip">Turn over</button><button class="btn" data-lab="new">New sheet</button></div>
      <label class="tick"><input type="checkbox" id="mirror" ${d.mirror ? 'checked' : ''}> Copy each fold to the other side</label>
      <section><h3>Wings</h3>
        ${slider('nose', 'Body depth at the nose', d.shape.nose, 0, 7, 0.1, small)}
        ${slider('tail', 'Body depth at the tail', d.shape.tail, 0.5, 8, 0.1, small)}
        ${slider('tips', 'Turned-up tips', d.shape.tips, 0, 4, 0.1, v => v ? small(v) : 'None')}
        ${slider('dihedral', 'Wing tilt', d.shape.dihedral, -5, 30, 1, v => `${v}°`)}</section>
      <p class="verdict" id="verdict"></p>
      <form id="keep"><label class="f">Name<input id="pname" maxlength="30" autocomplete="off" placeholder="Give it a name" value="${esc(d.name)}"></label>
      <button class="btn go">Save to hangar</button><p class="dim" id="said" role="status"></p></form>
      <label class="f">Start from a design<select id="from"><option value="">Choose a plane to copy</option>${all().map(q => `<option value="${esc(q.id)}">${esc(q.name)}</option>`).join('')}</select></label>`;
    labStatus();
  }
  function labStatus() {
    const d = S.draft, b = draftBuild(), n = d.steps.length;
    caption.className = lab.flat ? 'slim' : '';
    caption.innerHTML = lab.flat ? `<p>${n ? `${n} ${n > 1 ? 'steps' : 'step'} so far. Keep folding, or see it as a plane.` : 'A blank sheet. Grab a top corner and drag it.'}</p>` : `<h2>${esc(d.name || 'Your plane')}</h2><p>${b.far ? `Best simulated throw on Earth: ${far(b.far)}` : 'Not airworthy yet.'}</p>`;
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
    const w = worldNow(), p = find(S.plane), th = S.th;
    panel.innerHTML = `
      <label class="f">Plane<select id="plane">${all().map(q => `<option value="${esc(q.id)}" ${q.id === p.id ? 'selected' : ''}>${esc(q.name)}</option>`).join('')}</select></label>
      <fieldset><legend>Where</legend><div class="chips">${WORLDS().map(x => `<button class="chip" data-world="${x.id}" aria-pressed="${x.id === w.id}">${x.name}</button>`).join('')}</div><p class="dim" style="margin-top:8px">${w.note}</p>
      ${w.id === 'custom' ? `<div style="margin-top:12px">${slider('cg', 'Gravity', S.custom.g, 0.2, 30, 0.1, v => `${(v / 9.81).toFixed(2)} × Earth`)}${slider('crho', 'Air', S.custom.rho, 0, 20, 0.1, v => v ? `${(v / 1.225).toFixed(1)} × Earth` : 'None')}</div>` : ''}</fieldset>
      <section><h3>Your throw</h3>
        ${slider('speed', 'Speed', th.speed, 1, 15, 0.1, speed)}${slider('angle', 'Angle', th.angle, -30, 80, 1, v => `${v}°`)}
        ${w.id === 'iss' ? '' : slider('height', 'From a height of', th.height, 0.5, 10, 0.1, far)}</section>
      <section><h3>Bend the paper</h3>
        ${slider('trim', 'Back edge of the wings', th.trim, -5, 20, 0.5, trimWord)}${slider('turn', 'Steer', th.turn, -1, 1, 0.05, turnWord)}
        <p class="dim">Bent up, the nose rises. Too much and it stalls or loops.</p></section>
      <section><h3>Tune it for me</h3><div class="row"><button class="btn" data-tune="dist">For distance</button><button class="btn" data-tune="time">For time in the air</button></div>
      <label class="tick" style="margin-top:8px"><input type="checkbox" id="slow" ${S.slow ? 'checked' : ''}> Slow motion</label></section>
      <section><h3>Challenges, ${GOALS.filter(g => S.done[g.id]).length} of ${GOALS.length} done</h3><ul class="goals">${GOALS.map(g => `<li class="${S.done[g.id] ? 'done' : ''}"><svg viewBox="0 0 24 24" role="img" aria-label="${S.done[g.id] ? 'Done' : 'Not done yet'}"><path d="M3 13 21 4l-6 16-4-6z"/></svg><span><b>${g.name}</b><small>${g.text()}</small></span></li>`).join('')}</ul></section>`;
    flyDeck();
  }
  function flyDeck() {
    const w = worldNow(), p = find(S.plane), look = Stage.world(w.id, gapM()).look;
    caption.className = look.night ? 'night' : '';
    if (air.mode === 'flight') { caption.innerHTML = ''; deck.innerHTML = '<button class="btn" data-fly="skip">Skip to the end</button>'; return; }
    if (air.mode === 'after') {
      const r = air.r, rec = air.record;
      const facts = [`<span><b>${far(r.dist)}</b> away</span>`, `<span><b>${secs(r.time)}</b> in the air</span>`, r.loops ? `<span><b>${r.loops}</b> ${r.loops > 1 ? 'loops' : 'loop'}</span>` : `<span><b>${far(r.top)}</b> high</span>`];
      caption.innerHTML = air.won.length ? `<h2>${air.won.map(g => g.name).join(', ')}</h2><p>Challenge done.</p>` : '';
      deck.innerHTML = `<div class="result" role="status">${facts.join('')}${rec ? `<small>${rec}</small>` : ''}</div><button class="btn go" data-fly="throw">Throw again</button><button class="btn" data-fly="ready">Line up</button>`;
      return;
    }
    caption.innerHTML = `<h2>${esc(p.name)}</h2><p>Pull back anywhere on the view and let go, or press Throw.</p>`;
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
  const VIEW = { hangar: viewHangar, fold: viewFold, invent: viewInvent, fly: viewFly, log: viewLog };
  function go(tab) {
    S.tab = tab; save(); shown = ''; dragged = false;
    TABS.forEach(t => $(`#tab-${t}`).setAttribute('aria-selected', t === tab));
    panel.setAttribute('aria-labelledby', `tab-${tab}`);
    gl.className = tab === 'invent' && lab.flat ? 'fold' : '';
    if (tab === 'fold') { playStep(0); } else { if (tab === 'fly') flyReady(); VIEW[tab](); }
    panel.scrollTop = 0;
  }
  function pick(id) { S.plane = id; fold.k = 0; shown = ''; dragged = false; air.r = null; air.ghosts = []; save(); }
  function repaint() { Stage.back.color.set(S.color); }

  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.id.slice(4)); });
  $('#tabs').addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    const t = TABS[(TABS.indexOf(S.tab) + d + TABS.length) % TABS.length]; go(t); $(`#tab-${t}`).focus();
  });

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
    else if (d.plane) { pick(d.plane); keep(viewHangar); }
    else if (d.del) { S.mine = S.mine.filter(p => p.id !== d.del); S.log = S.log.filter(l => l.plane !== d.del); if (S.plane === d.del) pick('dart'); save(); keep(viewHangar); }
    else if (d.color) { S.color = d.color; repaint(); save(); keep(viewHangar); }
    else if (d.step) playStep(Math.max(0, fold.k + +d.step));
    else if (d.k) playStep(+d.k);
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
    if (t.id === 'level') S.level = +t.value; else if (t.id === 'sort') S.sort = t.value;
    else if (t.id === 'size') { S.size = t.value; shown = ''; } else if (t.id === 'gsm') S.gsm = +t.value;
    else if (t.id === 'units') { S.units = t.value; built.clear(); }
    else if (t.id === 'mirror') { S.draft.mirror = t.checked; return save(); }
    else if (t.id === 'slow') { S.slow = t.checked; return save(); }
    else if (t.id === 'from') { if (t.value) remix(find(t.value)); return; }
    else if (t.id === 'plane') { pick(t.value); if (S.tab === 'fold') return playStep(0); if (S.tab === 'fly') flyReady(); }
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
      const p = { id: `my${Date.now()}`, mine: true, name: D.name.trim(), size: D.size, steps: D.steps.slice(), shape: { ...b.shape }, blurb: 'One of yours.' };
      S.mine.push(p); pick(p.id); S.goal = ''; S.level = 0; go('hangar');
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
  const FONT = '600 14px Figtree, system-ui, sans-serif';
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
  function label(p, text, color, dy = 0) { if (!p) return; pen.font = FONT; pen.textAlign = 'center'; pen.fillStyle = color; pen.fillText(text, p[0], p[1] + dy); }
  function crease(st) {
    if (st.kind !== 'fold') return;
    const u = [-st.line.n[1], st.line.n[0]]; let lo = Infinity, hi = -Infinity;
    for (const f of st.moving) for (const q of Fold.flat(f)) if (Math.abs(Fold.dist(st.line, q)) < 1e-3) { const t = (q[0] - st.line.p[0]) * u[0] + (q[1] - st.line.p[1]) * u[1]; lo = Math.min(lo, t); hi = Math.max(hi, t); }
    if (hi <= lo) return;
    const at = t => Stage.project(st.line.p[0] + u[0] * t, st.line.p[1] + u[1] * t, 0.5);
    path([at(lo), at(hi)], '#1d4e9e', 3, [9, 7]);
  }
  const NAVY = '#12264d', HOT = '#d42f35';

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
        path([Stage.project(0, b.bounds.nose + 1, 0), Stage.project(0, b.bounds.tail - 1, 0)], '#12264d55', 1.5, [4, 6]);
        label(Stage.project(0, b.bounds.nose + 1, 0), 'Nose', NAVY, -6);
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
    if (flyKey !== k) { flyKey = k; Stage.flyer.set(Stage.planePolys(b.faces, b.shape, { body: 1, wings: 1, tips: 1 }, th.trim).map(o => ({ hide: o.hide, p: o.p.map(q => [q[0], q[1] - (b.bounds.nose + b.bounds.tail) / 2, q[2] - 1.5]) }))); }
    if (Stage.flyer.parent !== scn.scene) scn.scene.add(Stage.flyer);
    const line = scn.look.night ? '#8fcbef' : '#ffffff', txt = scn.look.night ? '#ffffff' : NAVY, r = air.r;
    const iss = w.id === 'iss';
    const trail = (pts, upto, c, wd) => { const n = Math.max(1, Math.ceil(pts.length / 700)), o = []; for (let i = 0; i < pts.length && pts[i][0] <= upto; i += n) o.push(Stage.project(pts[i][1], pts[i][2], pts[i][3])); path(o, c, wd); };
    if (air.mode === 'ready') {
      const h = startHeight(), a = th.angle * Math.PI / 180, wide = Math.max(1, 1.3 / (W / H));
      Stage.placeFlyer(0, h, 0, a, 0, 0); scn.blob.position.set(0, 0.03, 0);
      Stage.aimWorld(0.15, h + 0.22, 2.0 * wide, 0.5, h + 0.02, 0, dt, 5);
      return [scn.scene, () => {
        const L = 0.18 + th.speed * 0.045, s = Stage.project(0.17 * Math.cos(a), h + 0.17 * Math.sin(a), 0), e = Stage.project((0.17 + L) * Math.cos(a), h + (0.17 + L) * Math.sin(a), 0);
        arrow(s, e, 0, HOT); if (e) label(e, `${speed(th.speed)}, ${th.angle}°`, txt, -16);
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
    scn.blob.visible = !iss; scn.blob.position.set(x, 0.03, z);
    if (air.mode === 'flight') {
      if (iss) Stage.aimWorld(Math.min(9.2, x + 0.2), 1.25, 4.6, x + 0.3, 1.1, 0, dt, 3);
      else { const c = Math.cos(psi), s = Math.sin(psi); Stage.aimWorld(x - 1.35 * c - 1.0 * s, Math.max(0.3, h + 0.45), z - 1.35 * s + 1.0 * c, x + 0.35 * c, h, z + 0.35 * s, dt, 6); }
      return [scn.scene, () => {
        trail(P, air.t, line, 3);
        if (iss) return;
        pen.textAlign = 'left'; pen.fillStyle = txt; pen.font = '800 34px Gabarito, sans-serif'; pen.fillText(far(Math.hypot(x, z)), 28, 58); pen.font = FONT; pen.fillText(`${secs(air.t)}, ${far(Math.max(0, h))} up`, 28, 82);
      }];
    }
    // after landing, step back and show the whole flight
    let x0 = 0, x1 = 1, hi = 1, z0 = 0, z1 = 0;
    for (const q of P) { x0 = Math.min(x0, q[1]); x1 = Math.max(x1, q[1]); hi = Math.max(hi, q[2]); z0 = Math.min(z0, q[3]); z1 = Math.max(z1, q[3]); }
    const cx = (x0 + x1) / 2, span = Math.max(x1 - x0 + 2, hi * 2.4 * W / H, 5), dist = span / (2 * Math.tan(16 * Math.PI / 180) * (W / H)) * 1.08;
    if (iss) Stage.aimWorld(5, 1.3, Math.max(8, 12 / (0.574 * W / H)), 5, 1.0, 0, dt, 2.2);
    else Stage.aimWorld(cx, Math.max(1.4, hi * 0.5 + dist * 0.2), (z0 + z1) / 2 + dist, cx, hi * 0.4, (z0 + z1) / 2, dt, 2.2);
    return [scn.scene, () => {
      for (const g of air.ghosts) trail(g, 1e9, scn.look.night ? '#ffffff44' : '#ffffff77', 2);
      trail(P, 1e9, line, 5); trail(P, 1e9, HOT, 2.5);
      if (iss) return;
      const stepM = gapM() * (span > 90 ? 4 : span > 35 ? 2 : 1);
      for (let d = stepM; d <= x1 + stepM && d <= 150; d += stepM) label(Stage.project(d, 0, 3.6), about(+d.toFixed(3)), txt, 14);
      dot(Stage.project(r.x, 0.02, r.y), 5, HOT, '#fff');
    }];
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const [W, H] = Stage.resize();
    if (W && H) {
      let scene = Stage.bench, over;
      if (S.tab === 'fly') { [scene, over] = frameFly(dt, W, H); }
      else { over = S.tab === 'fold' ? frameFold(dt) : S.tab === 'invent' ? frameLab() : framePlane(dt); Stage.aimBench(dt, W, H); }
      Stage.render(scene);
      if (over) over();
    }
    requestAnimationFrame(frame);
  }

  repaint();
  go(S.tab);
  requestAnimationFrame(frame);
}
