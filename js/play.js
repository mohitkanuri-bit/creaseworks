/* The Play screen: menu, controls, camera and rewards. The rules are in
 * game.js and the drawing is in toon.js. */
(function (root) {
  const { PLACES, SPOTS, POWERS, POWER_OF, PRIZES, GEAR, SLOTS, ARM, armCost, TRAILS, TWISTS, TASKS, newTask, clamp, mix } = Game;
  const $ = (s, r = document) => r.querySelector(s), COIN = '<svg class="coin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9"/><path d="M4.5 11.2 15.5 6l-4.2 9.2-2.1-3z"/></svg>';
  /* One small drawing for each power. */
  const ICON = { zoom: 'M3 5l7 7-7 7M12 5l7 7-7 7', lift: 'M12 21V4M5 11l7-7 7 7', loop: 'M4 19h7a7 7 0 1 0-6-4M20 19h-6', magnet: 'M6 4v8a6 6 0 0 0 12 0V4M4 8h4M16 8h4', flutter: 'M12 13C9 4 3 5 3 9c0 5 5 6 9 4 4 2 9 1 9-4 0-4-6-5-9 4zM12 13v7', bubble: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 10a5 5 0 0 1 3-3', boing: 'M6 21h12M7 17l10-3M7 13l10-3M7 9l10-3', balloon: 'M12 3a6 7 0 0 0-1 13.9V18h2v-1.100A6 7 0 0 0 12 3zM12 18c-2 2 2 2 0 4', surf: 'M3 13c4-6 8-7 12-3-3 0-4 2-3 4M2 19c3-2 5-2 7 0s5 2 7 0 4-2 6 0', flock: 'M12 4l4 7-4-2-4 2zM5 12l4 7-4-2-4 2zM19 12l4 7-4-2-4 2z', rainbow: 'M3 18a9 9 0 0 1 18 0M6.500 18a5.500 5.500 0 0 1 11 0M10 18a2 2 0 0 1 4 0', rocket: 'M12 2c4 4 4 9 3 13H9C8 11 8 6 12 2zM9 12l-4 5 4-1M15 12l4 5-4-1M12 18v4', slow: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3', warp: 'M12 12a2 2 0 1 1 2 2 4 4 0 1 1 2-5 6 6 0 1 0-2 9M4 4l3 3M20 20l-3-3', fire: 'M12 2c1 5 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 4 1-2 2-5 1-9z' };
  const icon = id => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[id]}"/></svg>`;
  const VIEWS = [['near', 'Behind'], ['far', 'Far'], ['nose', 'Cockpit']], CHEER = ['Nice!', 'Super!', 'Awesome!', 'Incredible!', 'Unreal!', 'Unstoppable!'], EAR = on => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z${on ? 'M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11' : 'M17 9.500l5 5M22 9.500l-5 5'}"/></svg>`, PARCEL = '<svg class="parcel" viewBox="0 0 48 48" aria-hidden="true"><path fill="#2f68b5" d="M7 21h34v21a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z"/><path fill="#4a83d0" d="M4 13h40v9H4z"/><path fill="#ffcf3f" d="M20 13h8v32h-8zM24 13C18 1 7 3 10 9c2 4 9 4 14 4zM24 13C30 1 41 3 38 9c-2 4-9 4-14 4z"/></svg>', SKY = ['day', 'sunset', 'night'];

  root.Play = function (api) {
    const { S, save, saveSoon, esc, find, all, has, build, stats, colorOf, printOf, picture, isFeet, go, pick, gl, pen, words3, still } = api, F = S.fun;
    const ui = document.createElement('div'); ui.id = 'game'; $('#stage').append(ui); const box = document.createElement('dialog'); box.id = 'box'; box.setAttribute('aria-label', 'Your things'); document.body.append(box);
    const len = m => { const v = isFeet() ? m * 3.28084 : m; return `${Math.round(v).toLocaleString()} ${isFeet() ? 'ft' : 'm'}`; };
    const st = { mode: 'menu', run: null, clock: 0, meter: 0, since: 9, pops: [], out: null, counted: 0, cam: { yaw: 0, th: 0, x: 0, y: 0, z: 0, fov: 56, roll: 0 }, spin: 0, spinTo: 0, flash: 0, news: null, queue: [], tab: 'planes', shake: 0, kick: 0, slow: 0, cheer: null, twist: null, count: null, hud: {} };
    const input = { x: 0, y: 0, keys: new Set(), mouse: null, touch: null };

    /* ---- what the player has ---- */
    const top = () => Math.max(0, ...Object.values(F.best)), prize = id => PRIZES.find(p => p.id === id);
    const planeOf = id => {
      const z = prize(id); if (z) return { ...z, prize: true, open: top() >= z.at, pic: () => Stage.pictures([`plane:${z.id}`])[0] };
      const p = find(id); return { id: p.id, name: p.name, power: p.mine ? p.power || 'zoom' : POWER_OF[p.id] || 'zoom', long: 1, open: has(p), fold: p, pic: () => picture(p) };
    };
    const mine = () => { const l = planeOf(F.plane); return l.open ? l : planeOf('dart'); };
    const lineup = () => [...all().filter(has).map(p => p.id), ...PRIZES.map(p => p.id), ...all().filter(p => !has(p)).map(p => p.id)];
    const place = () => PLACES.find(p => p.id === F.place && F.places[p.id]) || PLACES[0];
    const looksOf = q => { if (q.prize) return q; const v = Object.fromEntries(stats(build(q.fold).ac)); return { fast: 0.92 + 0.22 * v.Speed / 100, float: 0.86 + 0.3 * (v.Glide + v.Float) / 200, turn: 0.92 + 0.22 * v.Steady / 100 }; };
    const craftNow = () => { const q = mine(); return Game.craft(looksOf(q), { arm: F.arm, gear: F.on, power: q.power, long: q.long }); };
    const nextPrize = () => PRIZES.find(p => p.at > top());
    /* Three little goals at a time. Finished ones make room for new ones. */
    function fresh() { F.tasks = (F.tasks || []).filter(t => !t.done && TASKS[t.k]); while (F.tasks.length < 3) F.tasks.push(newTask(F.did, [...F.tasks.map(t => t.k), ...(F.last || [])], top())); F.last = []; }
    const goals = () => `<ul class="todo" aria-label="Little goals">${F.tasks.map(t => `<li class="${t.done ? 'did' : ''}"><i style="--p:${Math.round(t.have / t.n * 100)}%"></i><b>${TASKS[t.k].say(t.n, len)}</b><span>${COIN}${t.pay}</span></li>`).join('')}</ul>`;
    const present = () => F.gifts > 0 ? btn('open', `${PARCEL}<b>Open your present</b>`, 'present') : '';

    /* ---- the plane on show ---- */
    let worn = '';
    const SIZE = 8.6;
    function wear(q) {
      const T = Stage.toon(), b = q.prize ? null : build(q.fold), key = `${q.id}|${F.on}|${q.prize ? '' : `${colorOf(q.fold)}${printOf(q.fold)}${b.size}${q.fold.rev || 0}`}`; if (key === worn) return; worn = key;
      if (q.prize) { const d = Models.PLANES[q.id]; st.dims = { nose: d.nose, tail: d.tail, half: d.half, back: d.back, keel: d.keel || -3 }; Stage.flyer.visible = false; }
      else {
        Stage.dress(colorOf(q.fold), printOf(q.fold)); const mid = (b.bounds.nose + b.bounds.tail) / 2, off = v => [v[0], v[1] - mid, v[2] - 1.5], polys = Stage.planePolys(b.faces, b.shape, { body: 1, wings: 1, tips: 1 }, 2).map(o => ({ s: o.s, id: o.id, p: o.p.map(off), e: o.e.map(l => l.map(off)) }));
        let half = 0, back = -9, keel = 9; for (const o of polys) for (const v of o.p) { half = Math.max(half, v[0]); back = Math.max(back, v[2]); keel = Math.min(keel, v[2]); }
        Stage.flyer.set(polys); Stage.flyer.visible = true; api.taken(); st.dims = { nose: b.bounds.nose - mid, tail: b.bounds.tail - mid, half, back, keel };
      }
      T.dressPlane({ model: q.prize ? q.id : '', gear: F.on, dims: st.dims });
    }

    /* ---- menu ---- */
    const skyName = () => ({ day: 'Day', sunset: 'Sunset', night: 'Night' })[F.sky], btn = (act, body, cls = '', more = '') => `<button class="${cls}" data-g="${act}" ${more}>${body}</button>`;
    function menu() {
      if (st.mode === 'air' || st.run) quit(); Object.assign(st, { mode: 'menu', run: null, clock: 0, out: null, pops: [], counted: 0, spin: 0, spinTo: 0, slow: 0, cheer: null, count: null, queue: [], news: null }); fresh(); document.body.classList.remove('flying'); Sound.fly(0); Sound.music(0.55, F.sky === 'night' || F.place === 'moon');
      st.showing = st.showing && planeOf(st.showing).id === st.showing ? st.showing : mine().id; draw();
    }
    function draw() {
      const q = planeOf(st.showing || mine().id), pl = place(), nx = nextPrize(), found = Object.keys(F.stickers).length;
      ui.className = 'menu';
      ui.innerHTML = `<div class="bar1"><span class="purse">${COIN}<b>${F.coins.toLocaleString()}</b><span class="sr">coins</span></span>
          ${nx ? `<div class="goal"><img alt="" src="${planeOf(nx.id).pic()}"><div><b>${nx.name}</b><span>Throw ${len(nx.at)}</span><i style="--p:${Math.min(100, top() / nx.at * 100).toFixed(1)}%"></i></div></div>` : '<div class="goal done"><div><b>Every plane is yours</b><span>How far can you go?</span></div></div>'}
          <span class="gap"></span>${btn('mix', 'Surprise me', 'pill')}${btn('sky', skyName(), 'pill', `aria-label="Sky: ${skyName()}"`)}${btn('sound', EAR(Sound.on), 'pill eye', `aria-label="${Sound.on ? 'Turn sound off' : 'Turn sound on'}"`)}</div>
        ${present()}
        <div class="bar2">
          <div class="who">${btn('prev', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8"/></svg>', 'round', 'aria-label="Previous plane"')}
            <div class="name" aria-live="polite"><b>${esc(q.name)}</b><span>${q.open ? `${icon(q.power)}<em>${POWERS[q.power].name}.</em> ${POWERS[q.power].text}` : q.prize ? `Throw ${len(q.at)} to get it. You have reached ${len(top())}.` : 'Fold it yourself to unlock it.'}</span></div>
            ${btn('next', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8"/></svg>', 'round', 'aria-label="Next plane"')}</div>
          <div class="lands" role="group" aria-label="Where to fly">${PLACES.map(p => `<button data-g="place" data-v="${p.id}" class="${F.places[p.id] ? '' : F.coins >= p.cost ? 'can' : 'shut'}" aria-pressed="${p.id === pl.id}"><img alt="" src="img/${p.id}.jpg"><b>${p.name}</b>${F.places[p.id] ? '' : `<span>${COIN}${p.cost}</span>`}</button>`).join('')}</div>
          <div class="goes">${q.open ? `${btn('far', `<b>Long throw</b><span>${F.best[pl.id] ? `Best ${len(F.best[pl.id])}` : 'How far can you get?'}</span>`, 'big red')}${btn('free', '<b>Free fly</b><span>Explore and catch frames</span>', 'big blue')}` : q.prize ? btn('use', `<b>Use the ${esc(mine().name)}</b><span>and throw farther</span>`, 'big red') : `${btn('fold', `<b>Fold it</b><span>${build(q.fold).guide.length} easy folds</span>`, 'big red')}`}
            <div class="kit">${btn('box', 'Planes', 'plain', 'data-v="planes"')}${btn('box', `Add-ons${affordable() ? '<i class="dot" title="You can buy something"></i>' : ''}`, 'plain', 'data-v="gear"')}${btn('box', `Stickers ${found}/${PLACES.length * 5}`, 'plain', 'data-v="stickers"')}</div></div>
        </div>`;
    }
    const affordable = () => (F.arm < ARM && armCost(F.arm) <= F.coins) || GEAR.some(g => !F.gear[g.id] && g.cost <= F.coins);

    /* ---- planes, add-ons and stickers ---- */
    function openBox(tab) { st.tab = tab; fillBox(); if (!box.open) box.showModal(); box.scrollTop = 0; }
    function fillBox() {
      const T = st.tab, tabs = [['planes', 'Planes'], ['gear', 'Add-ons'], ['stickers', 'Stickers']];
      const card = q => { const on = q.id === mine().id; return `<li><button data-g="${q.open ? 'take' : q.prize ? '' : 'fold'}" data-v="${esc(q.id)}" class="${q.open ? '' : 'shut'}" aria-pressed="${on}" ${!q.open && q.prize ? 'disabled' : ''}><img alt="" src="${q.pic()}"><b>${esc(q.name)}</b><span>${q.open ? POWERS[q.power].name : q.prize ? `Throw ${len(q.at)}` : 'Fold to unlock'}</span></button></li>`; };
      const price = (n, act, v, label) => `<button class="buy" data-g="${act}" data-v="${v}" ${n > F.coins ? 'disabled' : ''} aria-label="${label} for ${n} coins">${COIN}${n}</button>`;
      let body = '';
      if (T === 'planes') body = `<p class="lead">Your longest throw is <b>${len(top())}</b>. ${nextPrize() ? 'Go farther to get more planes.' : 'Every one of these is yours.'}</p><ul class="cards">${PRIZES.map(p => card(planeOf(p.id))).join('')}</ul><h3>Planes you fold</h3><ul class="cards">${all().map(p => card(planeOf(p.id))).join('')}</ul>${btn('build', 'Build your own', 'btn')}`;
      if (T === 'gear') body = `<div class="arm"><div><b>Throwing arm</b><span class="pips" role="img" aria-label="Level ${F.arm} of ${ARM}">${[...Array(ARM)].map((_, i) => `<i class="${i < F.arm ? 'on' : ''}"></i>`).join('')}</span><small>Stronger throws go much farther.</small></div>${F.arm >= ARM ? '<span class="full">Full power</span>' : price(armCost(F.arm), 'arm', '', 'A stronger throwing arm')}</div>
          <h3>Stick on up to ${SLOTS} <small>${F.on.length} of ${SLOTS} on</small></h3><ul class="gear">${GEAR.map(g => { const own = F.gear[g.id], on = F.on.includes(g.id); return `<li class="${on ? 'on' : ''}"><img alt="" src="${Stage.pictures([`gear:${g.id}`])[0]}"><div><b>${g.name}</b><span>${g.text}</span></div>${own ? `<button class="btn" data-g="wear" data-v="${g.id}" aria-pressed="${on}" ${!on && F.on.length >= SLOTS ? 'disabled title="Take one off first"' : ''}>${on ? 'Take off' : 'Put on'}</button>` : price(g.cost, 'gear', g.id, g.name)}</li>`; }).join('')}</ul>
          <h3>Trails</h3><div class="trails">${TRAILS.map(t => F.trails[t.id] ? `<button class="chip" data-g="trail" data-v="${t.id}" aria-pressed="${F.trail === t.id}">${t.name}</button>` : `<button class="chip shut" data-g="trail" data-v="${t.id}" ${t.cost > F.coins ? 'disabled' : ''}>${t.name} ${COIN}${t.cost}</button>`).join('')}</div>`;
      if (T === 'stickers') body = `<p class="lead">Fly close to things to find them. A new sticker is worth <b>15 coins</b>.</p>${PLACES.map(p => `<h3>${p.name} <small>${p.spots.filter(k => F.stickers[k]).length} of 5</small></h3><ul class="stick">${p.spots.map(k => `<li class="${F.stickers[k] ? 'got' : ''}"><img alt="" src="${Stage.pictures([`spot:${k}`])[0]}"><span>${F.stickers[k] ? SPOTS[k] : 'Not found yet'}</span></li>`).join('')}</ul>`).join('')}`;
      const y = box.scrollTop; box.innerHTML = `<div class="boxtop"><nav class="seg">${tabs.map(([v, n]) => `<button data-g="tab" data-v="${v}" ${v === T ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</nav><span class="purse">${COIN}<b>${F.coins.toLocaleString()}</b></span><button class="btn" data-g="close">Done</button></div>${body}`; box.scrollTop = y;
    }

    /* ---- buttons ---- */
    const pay = n => { if (F.coins < n) { Sound.play('no'); return false; } F.coins -= n; Sound.play('star'); return true; };
    function act(a, v) {
      Sound.wake(); if (!['far', 'free', 'letgo', 'puff', 'power'].includes(a)) Sound.play('click');
      if (a === 'prev' || a === 'next') { const L = lineup(), i = L.indexOf(st.showing || mine().id); st.showing = L[(i + (a === 'next' ? 1 : L.length - 1)) % L.length]; if (planeOf(st.showing).open) F.plane = st.showing; save(); draw(); refocus(a); }
      else if (a === 'use') { st.showing = mine().id; draw(); }
      else if (a === 'sky') { F.sky = SKY[(SKY.indexOf(F.sky) + 1) % 3]; save(); Sound.music(0.55, F.sky === 'night' || F.place === 'moon'); draw(); refocus(a); }
      else if (a === 'mix') { const L = lineup().filter(id => planeOf(id).open), P = PLACES.filter(p => F.places[p.id]), any = (l, not) => { const o = l.filter(x => x !== not); return o.length ? o[Math.floor(Math.random() * o.length)] : not; }; F.plane = st.showing = any(L, F.plane); F.place = any(P.map(p => p.id), F.place); F.sky = any(SKY, F.sky); save(); aim(); }
      else if (a === 'open') unwrap();
      else if (a === 'sound') { F.mute = Sound.on; Sound.on = !F.mute; Sound.music(st.mode === 'menu' ? 0.55 : 0.4); save(); if (st.mode === 'menu') draw(); else hud(); refocus(a); }
      else if (a === 'place') { const p = PLACES.find(q => q.id === v); if (!F.places[v]) { if (!pay(p.cost)) { say(`${p.name} costs ${p.cost} coins. You have ${F.coins}.`); return; } F.places[v] = true; Sound.play('win'); } F.place = v; save(); Sound.music(0.55, F.sky === 'night' || v === 'moon'); draw(); refocus(a, v); }
      else if (a === 'far') aim(); else if (a === 'free') launch('free', 1); else if (a === 'letgo') launch('far', Math.max(0, 1 - Math.abs(st.meter - 0.5) * 2.1 + 0.06));
      else if (a === 'fold') { const id = v || st.showing; box.close(); pick(id); go('fold'); } else if (a === 'build') { box.close(); go('build'); }
      else if (a === 'box') openBox(v); else if (a === 'tab') { st.tab = v; fillBox(); box.scrollTop = 0; refocus(a, v, box); } else if (a === 'close') box.close();
      else if (a === 'take') { F.plane = st.showing = v; save(); box.close(); if (st.mode === 'menu') draw(); else menu(); }
      else if (a === 'arm') { if (pay(armCost(F.arm))) { F.arm++; save(); } fillBox(); refocus(a, v, box); }
      else if (a === 'gear') { const g = GEAR.find(q => q.id === v); if (pay(g.cost)) { F.gear[v] = true; if (F.on.length < SLOTS) F.on.push(v); save(); } fillBox(); refocus('wear', v, box); }
      else if (a === 'wear') { F.on = F.on.includes(v) ? F.on.filter(q => q !== v) : [...F.on, v].slice(0, SLOTS); save(); fillBox(); refocus(a, v, box); }
      else if (a === 'trail') { const t = TRAILS.find(q => q.id === v); if (!F.trails[v]) { if (!pay(t.cost)) return; F.trails[v] = true; } F.trail = v; save(); fillBox(); refocus(a, v, box); }
      else if (a === 'view') { F.view = VIEWS[(VIEWS.findIndex(q => q[0] === F.view) + 1) % 3][0]; save(); hud(); } else if (a === 'menu') menu(); else if (a === 'again') aim();
      else if (a === 'puff') puff(); else if (a === 'power') power();
    }
    const refocus = (a, v, r = ui) => { const b = [...r.querySelectorAll(`[data-g="${a}"]`)].find(x => !v || x.dataset.v === v); if (b) b.focus({ preventScroll: true }); };
    const press = e => { const b = e.target.closest('[data-g]'); if (b && b.dataset.g) { e.stopPropagation(); act(b.dataset.g, b.dataset.v); } };
    ui.addEventListener('click', e => { if (e.target.closest('[data-g="puff"],[data-g="power"]') && e.detail) return; press(e); }); box.addEventListener('click', e => { if (e.target === box) box.close(); else press(e); }); box.addEventListener('close', () => { if (S.tab === 'game' && st.mode === 'menu') draw(); });
    // in the air, act on the press itself and not on the release
    ui.addEventListener('pointerdown', e => { const b = e.target.closest('[data-g="puff"],[data-g="power"]'); if (b) { e.preventDefault(); act(b.dataset.g); } });
    /* A present: a new trail, or coins. */
    function unwrap() {
      if (!(F.gifts > 0)) return; F.gifts--; const left = TRAILS.filter(t => !F.trails[t.id]); let text;
      if (left.length && Math.random() < 0.4) { const t = left[Math.floor(Math.random() * left.length)]; F.trails[t.id] = true; F.trail = t.id; text = `<b>New trail</b> ${t.name}. It is on your plane.`; }
      else { const n = [30, 30, 40, 40, 50, 60, 80, 120][Math.floor(Math.random() * 8)]; F.coins += n; text = `<b>+${n} coins</b>${n > 70 ? ' What a present!' : ''}`; }
      save(); Sound.play('gift'); const c = Stage.cam, d = new THREE.Vector3(); c.getWorldDirection(d); Stage.toon().burst('bit', c.position.x + d.x * 8, c.position.y + d.y * 8, c.position.z + d.z * 8, 70, { fast: 7, up: 4, life: 1.8, size: 1.5, fall: 5 });
      if (st.mode === 'menu') { draw(); refocus(F.gifts > 0 ? 'open' : 'far'); } else { const b = $('.present', ui); if (b && !F.gifts) b.remove(); const p = $('[data-h="purse"]', ui); if (p) p.textContent = F.coins.toLocaleString(); refocus('again'); }
      say(text);
    }
    function say(text, pic) { if (st.news && st.news.t < 1.3) { st.queue.push([text, pic]); return; } st.news = { text, pic, t: 0 }; const old = $('.news', ui); if (old) old.remove(); const n = document.createElement('p'); n.className = 'news'; n.setAttribute('role', 'status'); n.innerHTML = `${pic ? `<img alt="" src="${pic}">` : ''}<span>${text}</span>`; ui.append(n); }

    /* ---- flying ---- */
    function aim() {
      if (!mine().open) return; if (st.run) quit(); st.showing = mine().id; Object.assign(st, { mode: 'aim', run: null, clock: 0, out: null, pops: [], spin: 0, spinTo: 0, slow: 0, cheer: null, count: null }); fresh(); st.twist = F.throws < 2 ? null : TWISTS.filter(t => t.id !== F.twist)[Math.floor(Math.random() * (TWISTS.length - 1))]; document.body.classList.add('flying'); ui.className = 'aim'; Sound.fly(0); Sound.music(0.4);
      ui.innerHTML = `<div class="bar1">${goals()}<span class="gap"></span>${btn('menu', 'Menu', 'pill')}</div>${st.twist ? `<div class="twist"><b>${st.twist.name}</b><span>${st.twist.text}</span></div>` : ''}<div class="shot"><p>Let go when the marker is in the green.</p><div class="meter" aria-hidden="true"><i></i></div>${btn('letgo', '<b>Let go</b>', 'big red')}</div>`; st.needle = $('.meter i', ui); refocus('letgo');
    }
    function launch(mode, hit) {
      Sound.wake(); Sound.play('launch'); Sound.music(mode === 'far' ? 0.35 : 0.6, F.sky === 'night' || F.place === 'moon'); F.throws++; save(); st.showing = mine().id;
      Object.assign(st, { mode: 'air', run: Game.start(mode, place(), craftNow(), Math.min(1, hit), Math.random(), mode === 'far' && st.twist ? st.twist.id : ''), clock: 0, since: 0, counted: 0, flash: 0, end: 0, kick: 1, slow: 0, cheer: null, queue: [], grown: 1, spin: 0, spinTo: 0 }); input.x = input.y = 0; input.touch = null; input.mouse = null;
      st.was = top(); st.prev = F.best[st.run.place.id] || 0;
      if (mode === 'far') { const b = st.prev; F.twist = st.run.twist; st.run.marks = [...PRIZES.filter(p => p.at > top()).map(p => ({ id: p.id, at: p.at })), ...(b > 90 ? [{ id: 'best', at: b }] : [])]; }
      st.pops = [{ x: st.run.x, y: st.run.y + 1.6, z: st.run.z, t: 0, text: mode === 'free' ? 'Up we go!' : hit > 0.93 ? 'Perfect!' : hit > 0.6 ? 'Great throw!' : 'Good try!' }]; document.body.classList.add('flying'); if (document.activeElement) document.activeElement.blur(); hud();
    }
    function hud() {
      const far = st.run.mode === 'far', P = st.run.c.power; ui.className = 'air';
      ui.innerHTML = `<div class="bar1"><div class="score"><b data-h="big"></b><span>${COIN}<b data-h="coins"></b></span><em data-h="streak"></em></div><div class="combo" data-h="combo" hidden><b></b><span>combo</span><i></i></div><span class="gap"></span>${btn('view', VIEWS.find(q => q[0] === F.view)[1], 'pill', `aria-label="View: ${VIEWS.find(q => q[0] === F.view)[1]}"`)}${btn('sound', EAR(Sound.on), 'pill eye', `aria-label="${Sound.on ? 'Turn sound off' : 'Turn sound on'}"`)}${btn('menu', far ? 'Stop' : 'Land', 'pill')}</div>
        <p class="hint" data-h="hint"></p><div class="acts">${btn('puff', '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h6"/></svg><b data-h="puffs"></b><span>Puff</span>', 'fab')}${btn('power', `${icon(P)}<span>${POWERS[P].name}</span>`, 'fab power')}</div>`;
      st.hud = { last: {} }; for (const n of ui.querySelectorAll('[data-h]')) st.hud[n.dataset.h] = n; st.hud.power = $('.power', ui); st.hud.puff = $('.fab', ui);
    }
    const put = (k, v) => { const h = st.hud; if (h[k] && h.last[k] !== v) { h.last[k] = v; h[k].textContent = v; } };
    /* Brush through a tree and the leaves fly. */
    function rustle(r, dt) { st.leafy = Math.max(0, (st.leafy || 0) - dt); if (st.leafy) return; const c = Stage.toon().inTree(r.x, r.y, r.z); if (!c) return; st.leafy = 0.35; Sound.play('leaves'); Game.brush(r); Stage.toon().burst('leaf', r.x, r.y, r.z, 16, { fast: 5, up: 2, fall: 4, life: 1.3, size: 1.5, color: c, vx: Math.cos(r.yaw) * r.v * 0.4, vz: Math.sin(r.yaw) * r.v * 0.4 }); }
    function hudTick() {
      const r = st.run, far = r.mode === 'far', h = st.hud; put('big', far ? len(Game.dist(r)) : `${r.caught} ${r.caught === 1 ? 'frame' : 'frames'}`); put('coins', r.got.toLocaleString()); put('puffs', r.puffs);
      if (far) { const m = r.marks.find(q => !q.hit && q.id !== 'best'); put('streak', m ? `${len(m.at - Game.dist(r))} to the ${prize(m.id).name}` : ''); } else put('streak', r.streak > 2 ? `${r.streak} in a row` : '');
      const C = h.combo, n = r.combo > 2 ? r.combo : 0; if (h.last.combo !== n) { h.last.combo = n; C.hidden = !n; if (n) { C.firstChild.textContent = n; C.dataset.hot = n >= 28 ? 3 : n >= 16 ? 2 : n >= 8 ? 1 : 0; C.classList.remove('bump'); void C.offsetWidth; C.classList.add('bump'); } } if (n) C.lastChild.style.transform = `scaleX(${Math.max(0, r.comboT / Game.COMBO).toFixed(2)})`;
      const c = Math.round((r.pow ? 1 - r.pow.t / r.pow.dur : r.charge) * 50) / 50, k = `${c}${r.pow ? 'x' : ''}`; if (h.last.pk !== k) { h.last.pk = k; h.power.style.setProperty('--p', `${c * 100}%`); h.power.classList.toggle('ready', c >= 1 && !r.pow); h.power.classList.toggle('using', !!r.pow); h.power.setAttribute('aria-disabled', !(c >= 1 && !r.pow)); }
      const dry = r.puffs < 1; if (h.last.dry !== dry) { h.last.dry = dry; h.puff.classList.toggle('dry', dry); }
      const t = st.clock, how = input.kind || (matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'); let s = '';
      if (F.throws <= 4) { if (t < 4) s = how === 'touch' ? 'Drag anywhere to steer.' : 'Move the mouse to steer, or use the arrow keys.'; else if (t < 8.5) s = how === 'touch' ? 'Tap for a puff of air.' : 'Click or press Space for a puff of air.'; else if (t < 13) s = `${how === 'touch' ? `Tap ${POWERS[r.c.power].name}` : `Press E for ${POWERS[r.c.power].name}`}. ${POWERS[r.c.power].text}`; else if (!far && t < 18) s = 'Follow the frames, or go anywhere you like.'; }
      if (r.slide && r.puffs > 0) s = 'Quick, puff!'; put('hint', s);
    }
    function puff() { if (st.mode === 'air' && Game.puff(st.run)) { Sound.play('puff'); st.spinTo += 6.283; st.kick = Math.max(st.kick, 0.6); } }
    function power() { if (st.mode !== 'air') return; if (Game.power(st.run)) { Sound.play('power'); st.flash = 1; st.kick = 1; } else if (!st.run.pow) Sound.play('no'); }
    function bank() { const r = st.run; if (r && r.got > st.counted) { F.coins += r.got - st.counted; st.counted = r.got; saveSoon(); } }
    /* Keep the distance as soon as it counts, so stopping early never loses a plane. */
    function mark() { const r = st.run; if (r && r.mode === 'far') F.best[r.place.id] = Math.max(F.best[r.place.id] || 0, Game.dist(r)); }
    function quit() { bank(); mark(); st.run = null; save(); }
    function strive() { for (const t of Game.track(F.tasks, st.run)) { F.coins += t.pay; F.did++; F.last = [...(F.last || []), t.k]; if (F.did % 3 === 0) { F.gifts++; } Sound.play('goal'); say(`<b>Goal done!</b> ${TASKS[t.k].say(t.n, len)}, +${t.pay} coins${F.did % 3 === 0 ? ' and a present' : ''}`); save(); } }
    const cheer = (text, n, hue = '#ffd23f') => { st.cheer = { text, n, hue, t: 0 }; };
    function events() {
      const r = st.run, T = Stage.toon(), pop = (e, text) => st.pops.push({ x: e.x, y: e.y + 1, z: e.z, t: 0, text });
      for (const e of r.events.splice(0)) {
        if (e.type === 'coin') { Sound.play('coin', e.combo); T.burst('spark', e.x, e.y, e.z, 3, { color: [1, 0.85, 0.4], fast: 3, life: 0.5, fall: 3 }); }
        else if (e.type === 'frame') { Sound.play('frame'); pop(e, e.streak > 2 && r.mode === 'free' ? `${e.streak} in a row!` : `+${e.n}`); T.burst('bit', e.x, e.y, e.z, 22, { fast: 9, life: 1.2, size: 1.7, fall: 6 }); }
        else if (e.type === 'boing') { Sound.play('boing'); pop(e, 'Boing!'); T.burst('dot', e.x, e.y - 0.6, e.z, 14, { fast: 7, color: [1, 0.95, 0.88], size: 1.4 }); }
        else if (e.type === 'pop') { Sound.play('pop'); pop(e, `Pop! +${e.n}`); T.burst('bit', e.x, e.y, e.z, 26, { fast: 10, life: 1.3, size: 1.8, fall: 5 }); }
        else if (e.type === 'star') { Sound.play('star'); pop(e, 'Power up!'); T.burst('spark', e.x, e.y, e.z, 14, { color: [1, 0.85, 0.35], size: 1.6 }); }
        else if (e.type === 'shower') { Sound.play('shower'); pop(e, `+${e.n}`); T.burst('spark', e.x, e.y, e.z, 30, { color: [1, 0.82, 0.35], fast: 8, size: 1.7, life: 1.2 }); }
        else if (e.type === 'touch') { if (!e.soft) Sound.play(e.wet ? 'splash' : 'touch'); T.burst(e.wet ? 'dot' : 'leaf', e.x, e.y - 0.3, e.z, e.soft ? 3 : 12, { fast: 4, up: 4, life: 0.7, size: e.wet ? 1.1 : 1.3, color: e.wet ? [0.88, 0.96, 1] : r.place.id === 'snow' ? [1, 1, 1] : r.place.id === 'moon' ? [0.75, 0.76, 0.8] : [0.55, 0.7, 0.35], vx: Math.cos(r.yaw) * r.v * 0.3, vz: Math.sin(r.yaw) * r.v * 0.3 }); if (!e.wet) T.bloom(e.x, e.z, e.soft ? 2 : e.big ? 12 : 7); }
        else if (e.type === 'stop') Sound.play('stop');
        else if (e.type === 'combo') { Sound.play('combo', Math.min(e.level, 6)); st.kick = 1; cheer(CHEER[Math.min(e.level, 5)], `+${e.n}`, ['#ffd23f', '#ffb03a', '#ff8a5c', '#ff7eb6', '#b79bff', '#7fd6ff'][Math.min(e.level, 5)]); T.burst('spark', e.x + Math.cos(r.yaw) * 4, e.y, e.z + Math.sin(r.yaw) * 4, 24 + e.level * 10, { color: [1, 0.85, 0.4], fast: 8 + e.level, size: 1.7, life: 1, vx: Math.cos(r.yaw) * r.v, vz: Math.sin(r.yaw) * r.v }); }
        else if (e.type === 'gift') { Sound.play('gift'); st.kick = 1; cheer(e.text, e.n ? `+${e.n}` : '', '#8fdcff'); T.burst('bit', e.x, e.y, e.z, 60, { fast: 12, life: 1.6, size: 2, fall: 5, vx: Math.cos(r.yaw) * r.v * 0.6, vz: Math.sin(r.yaw) * r.v * 0.6 }); }
        else if (e.type === 'mark') { const m = prize(e.id); mark(); save(); Sound.play('win'); st.slow = still ? 0 : 1; st.flash = 0.8; st.kick = 1; cheer(m ? `${m.name}!` : 'New best!', m ? 'New plane' : '', m ? '#ffd23f' : '#8fdcff'); if (m) say(`<b>You got the ${m.name}!</b> ${POWERS[m.power].text}`, planeOf(m.id).pic()); T.burst('bit', e.x + Math.cos(r.yaw) * 6, e.y + 1, e.z + Math.sin(r.yaw) * 6, 110, { fast: 14, up: 5, life: 2.2, size: 2.2, fall: 4, vx: Math.cos(r.yaw) * r.v * 0.7, vz: Math.sin(r.yaw) * r.v * 0.7 }); }
        else if (e.type === 'spot' && !F.stickers[e.kind]) { F.stickers[e.kind] = 1; F.coins += 15; save(); Sound.play('spot'); say(`<b>New sticker</b> ${SPOTS[e.kind]}, +15 coins`, Stage.pictures([`spot:${e.kind}`])[0]); T.burst('spark', e.x, e.y + 5, e.z, 40, { fast: 12, size: 3, life: 1.6, fall: 4 }); }
      }
    }
    function finish() {
      const r = st.run, d = Game.dist(r), id = r.place.id, was = st.was, extra = Game.pay(r); bank(); F.coins += extra; const best = d > st.prev; mark(); st.queue = []; st.news = null; const won = PRIZES.filter(p => p.at > was && p.at <= d); st.mode = 'done'; st.out = { d, best, won }; document.body.classList.remove('flying'); save(); Sound.fly(0); Sound.play(won.length || best ? 'win' : 'star');
      const w = won[won.length - 1], nx = nextPrize(); ui.className = 'over'; const near = nx && !w && nx.at - d < Math.max(60, nx.at * 0.12), left = nx ? nx.at - (near ? d : top()) : 0;
      ui.innerHTML = `<div class="sheet" role="status">${w ? `<div class="won"><img alt="" src="${planeOf(w.id).pic()}"><p><b>New plane: ${w.name}!</b>${POWERS[w.power].name}. ${POWERS[w.power].text}${won.length > 1 ? ` You also got the ${won.slice(0, -1).map(q => q.name).join(' and the ')}.` : ''}</p></div>` : ''}
        <div class="tally"><span><b data-h="dist">${len(still ? d : 0)}</b>${best ? 'New best!' : `Best ${len(F.best[id])}`}</span><span><b>${COIN}+<u data-h="won">${still ? (r.got + extra).toLocaleString() : 0}</u></b><small><i data-h="purse">${F.coins.toLocaleString()}</i> in all</small></span><span><b>${r.topCombo}</b>Best combo</span></div>
        ${nx ? `<div class="road ${near ? 'near' : ''}"><i style="--p:${Math.min(100, (near ? d : top()) / nx.at * 100).toFixed(1)}%"></i><img alt="" src="${planeOf(nx.id).pic()}"><p>${near ? `<b>So close!</b> Only ${len(left)} from the ${nx.name}.` : `${len(left)} more for the ${nx.name}`}</p></div>` : ''}
        ${goals()}${present()}
        <div class="goes">${w ? btn('take', `<b>Fly the ${w.name}</b>`, 'big blue', `data-v="${w.id}"`) : ''}${btn('again', '<b>Throw again</b>', 'big red')}<div class="kit">${btn('mix', 'Surprise me', 'plain')}${btn('box', `Add-ons${affordable() ? '<i class="dot"></i>' : ''}`, 'plain', 'data-v="gear"')}${btn('menu', 'Menu', 'plain')}</div></div></div>`; st.hud = { last: {}, dist: $('[data-h="dist"]', ui), won: $('[data-h="won"]', ui) }; st.count = still ? null : { t: 0, d, n: r.got + extra, k: 0 }; st.shown = 0; refocus('again');
      if (won.length || best) { const T = Stage.toon(); T.burst('bit', r.x, r.y + 2, r.z, 60, { fast: 9, up: 9, life: 2.4, size: 2, fall: 5 }); }
    }

    /* ---- hands ---- mouse: the plane follows the pointer. touch: drag from anywhere ---- */
    const at = e => { const b = gl.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top, b.width, b.height]; };
    function down(e) {
      Sound.wake(); if (st.mode === 'aim') return act('letgo'); if (st.mode === 'done') { if (st.shown > 0.45) aim(); return; } if (st.mode !== 'air') return;
      const [x, y] = at(e); if (e.pointerType === 'mouse') { puff(); return; } input.kind = 'touch'; input.touch = { id: e.pointerId, x, y, px: x, py: y, t: performance.now(), far: 0 };
    }
    function move(e) {
      if (st.mode !== 'air') return; const [x, y, w, h] = at(e);
      if (e.pointerType === 'mouse') { input.kind = 'mouse'; input.mouse = [(x - w / 2) / (w * 0.34), -(y - h * 0.5) / (h * 0.34)]; return; }
      const t = input.touch; if (t && t.id === e.pointerId) { t.px = x; t.py = y; t.far = Math.max(t.far, Math.hypot(x - t.x, y - t.y)); }
    }
    function up(e) { const t = input.touch; if (t && t.id === e.pointerId) { if (t.far < 12 && performance.now() - t.t < 260) puff(); input.touch = null; } }
    const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
    addEventListener('keydown', e => {
      if (S.tab !== 'game' || box.open || e.metaKey || e.ctrlKey || e.altKey) return;
      if (st.mode === 'air') { if (KEY[e.code]) { input.keys.add(KEY[e.code]); input.mouse = null; e.preventDefault(); } else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) puff(); } else if ((e.code === 'KeyE' || e.code === 'Enter' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat && !(e.code === 'Enter' && document.activeElement !== document.body)) { e.preventDefault(); power(); } else if (e.code === 'KeyC') act('view'); else if (e.code === 'KeyR' && st.run.mode === 'far') aim(); else if (e.code === 'Escape') menu(); }
      else if (e.code === 'Space' && !e.repeat && document.activeElement === document.body) { e.preventDefault(); if (st.mode === 'aim') act('letgo'); else if (st.mode === 'done') { if (st.shown > 0.45) act('again'); } else if (planeOf(st.showing).open) act('far'); }
      else if (e.code === 'Escape' && st.mode !== 'menu') menu(); else if (st.mode === 'menu' && !/INPUT|SELECT/.test(document.activeElement.tagName) && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) act(e.code === 'ArrowLeft' ? 'prev' : 'next');
    });
    addEventListener('keyup', e => { if (KEY[e.code]) input.keys.delete(KEY[e.code]); }); addEventListener('blur', () => { input.keys.clear(); input.touch = null; });
    function stick() {
      const k = input.keys; if (k.size) return { x: k.has('r') - k.has('l'), y: k.has('u') - k.has('d') };
      const t = input.touch, soft = v => Math.abs(v) < 0.08 ? 0 : clamp(v, -1, 1); if (t) return { x: soft((t.px - t.x) / 72), y: soft((t.y - t.py) / 72) };
      return input.mouse ? { x: soft(input.mouse[0]), y: soft(input.mouse[1]) } : { x: 0, y: 0 };
    }

    /* ---- each frame ---- */
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    function camera(x, y, z, yaw, th, v, W, H, dt, snap) {
      const c = st.cam, k = r => snap ? 1 : 1 - Math.exp(-dt * r), cam = Stage.cam, tall = W / H < 0.8; c.yaw += wrap(yaw - c.yaw) * k(4.2); c.th += (th - c.th) * k(3); c.roll += ((st.run ? st.run.roll : 0) * 0.16 - c.roll) * k(3); c.fov += ((tall ? 70 : 56) + clamp((v - 18) * 0.4, 0, 16) + st.kick * 9 - c.fov) * k(st.kick > 0.1 ? 6 : 2.5);
      const D = (F.view === 'far' ? 13.5 : 7.6) * (tall ? 1.12 : 1) * (0.55 + 0.45 * (st.grown || 1)), h = F.view === 'far' ? 4.4 : 2.3, C = Math.cos(c.yaw), s = Math.sin(c.yaw), up = Math.sin(c.th * 0.55), g = Game.floorAt(place(), x - C * D, z - s * D);
      if (F.view === 'nose' && st.mode === 'air') { cam.position.set(x + C * 0.6, y + 0.45, z + s * 0.6); cam.up.set(-s * Math.sin(-c.roll * 3), 1, C * Math.sin(-c.roll * 3)); cam.lookAt(x + C * 12, y + 0.45 + Math.sin(c.th) * 10, z + s * 12); return; }
      cam.position.set(x - C * D, Math.max(g + 1.1, y + h - up * D * 0.75), z - s * D); if (st.shake > 0) { st.shake = Math.max(0, st.shake - dt * 2.4); cam.position.y += Math.sin(st.clock * 60) * st.shake * 0.12; }
      cam.up.set(-s * Math.sin(-c.roll), 1, C * Math.sin(-c.roll)); cam.lookAt(x + C * 7, y + (st.mode === 'aim' ? -0.9 : 0.35) + up * 5.0, z + s * 7);
    }
    function frame(dt, W, H) {
      const T = Stage.toon(), P = place(), q = st.mode === 'menu' ? planeOf(st.showing || mine().id) : mine(); T.set(P.id, F.sky); wear(q); if (Stage.flyer.parent !== T.scene) T.scene.add(Stage.flyer);
      st.clock += dt; st.since += dt; const home = Game.home(P), o = { scale: SIZE, trail: F.trail, view: '', half: st.dims.half, tail: st.dims.tail, run: st.run, since: st.since, matrix: Stage.flyer.matrix };
      if (st.mode === 'menu' || st.mode === 'aim') {
        const t = st.clock, back = st.mode === 'aim' ? 1.1 + (st.meter = 0.5 + 0.5 * Math.sin(t * 3.0)) * 0.25 : 0.5, x = home.x - back, y = home.y + 5.0 + Math.sin(t * 1.5) * 0.05, z = home.z, th = 0.22, roll = Math.sin(t * 1.1) * 0.05; if (st.mode === 'aim' && st.needle) st.needle.style.left = `${(st.meter * 100).toFixed(1)}%`;
        Stage.placeFlyer(x, y, z, th, 0, roll, SIZE); Object.assign(o, { x, y, z, yaw: 0, th, roll, moving: false, pull: true, face: 0 });
        if (st.mode === 'aim') { st.cam.yaw = wrap(st.cam.yaw); camera(x, y, z, 0, 0.1, 10, W, H, dt); }
        else { // drift around the plane, looking out over the land
          const tall = W / H < 0.8, a = Math.PI + 0.3 + (still ? 0 : 0.34 * Math.sin(t * 0.12)), D = tall ? 11 : 9.2, cam = Stage.cam, low = tall ? 0.4 : 0.1; st.cam.fov += ((tall ? 62 : 48) - st.cam.fov) * Math.min(1, dt * 4); st.cam.yaw = wrap(a + Math.PI); st.cam.roll = 0; cam.up.set(0, 1, 0); cam.position.set(x + Math.cos(a) * D, y + 1.3, z + Math.sin(a) * D); cam.lookAt(x + 0.6, y - low, z); o.face = wrap(a + Math.PI);
        }
      } else {
        const r = st.run;
        if (st.mode === 'air') { st.slow = Math.max(0, st.slow - dt); st.kick = Math.max(0, st.kick - dt * 1.7); st.grown += ((r.big > 0 ? 1.9 : 1) - st.grown) * Math.min(1, dt * 5); Game.step(r, stick(), dt * (st.slow > 0 ? 0.3 : 1)); events(); strive(); bank(); hudTick(); rustle(r, dt); Sound.fly(r.v); if (r.done) { st.end += dt; if (st.end > 0.35) finish(); } }
        st.spin += (st.spinTo - st.spin) * Math.min(1, dt * 7); const flap = r.pow && r.pow.id === 'flutter' ? Math.sin(st.clock * 16) * 0.22 : 0, roll = r.roll + st.spin + Math.sin(st.clock * 1.7) * 0.03;
        const size = SIZE * (st.grown || 1); Stage.placeFlyer(r.x, r.y + flap + (size - SIZE) * 0.06, r.z, r.th + flap * 0.8, r.yaw, roll, size); Object.assign(o, { scale: size, x: r.x, y: r.y, z: r.z, yaw: r.yaw, th: r.th, roll, moving: st.mode === 'air' && !r.done, view: st.mode === 'air' ? F.view : '' });
        if (st.mode === 'done') { st.shown += dt; tallyUp(dt); const a = st.cam.yaw += dt * 0.12, cam = Stage.cam, D = 9; cam.up.set(0, 1, 0); V3.set(r.x - Math.cos(a) * D, Math.max(Game.floorAt(P, r.x - Math.cos(a) * D, r.z - Math.sin(a) * D) + 1.4, r.y + 3.2), r.z - Math.sin(a) * D); cam.position.lerp(V3, 1 - Math.exp(-dt * 3)); cam.lookAt(r.x, r.y - (W / H < 0.8 ? 1.6 : 2.7), r.z); st.cam.fov += (52 - st.cam.fov) * Math.min(1, dt * 3); o.face = a; }
        else camera(r.x, r.y, r.z, r.yaw, r.pow && r.pow.id === 'loop' ? 0.1 : r.th, r.v, W, H, dt, false);
      }
      Stage.cam.updateMatrixWorld(); if (Stage.flyer.parent === T.scene) Stage.flyer.visible = !q.prize && o.view !== 'nose'; T.frame(Stage.cam, dt, o);
      return [T.scene, () => over(dt, W, H)];
    }
    const V3 = new THREE.Vector3();
    /* Count the distance and the coins up, with a tick for each step. */
    function tallyUp(dt) { const c = st.count; if (!c) return; c.t = Math.min(1, c.t + dt / 0.9); const u = 1 - (1 - c.t) ** 3; st.hud.dist.textContent = len(c.d * u); st.hud.won.textContent = Math.round(c.n * u).toLocaleString(); const k = Math.floor(c.t * 14); if (k !== c.k) { c.k = k; Sound.play('tick', k); } if (c.t >= 1) st.count = null; }
    /* Words and arrows on top of the picture. */
    function over(dt, W, H) {
      if (st.news) { st.news.t += dt; if (st.news.t > 3.4) { st.news = null; const n = $('.news', ui); if (n) n.remove(); } else if (st.news.t > 1.3 && st.queue.length) say(...st.queue.shift()); }
      if (st.flash > 0) { st.flash = Math.max(0, st.flash - dt * 3); pen.fillStyle = `rgba(255,255,255,${st.flash * 0.4})`; pen.fillRect(0, 0, W, H); }
      const r = st.run; if (!r) return;
      const ch = st.cheer; if (ch && st.mode === 'air') { ch.t += dt; if (ch.t > 1.25) st.cheer = null; else { const u = Math.min(1, ch.t / 0.16), s = still ? 1 : u < 1 ? 0.5 + 0.72 * u : 1 + 0.22 * Math.exp(-(ch.t - 0.16) * 9), size = Math.min(W * 0.115, 74, W * 1.5 / ch.text.length) * s, y = H * (W / H < 0.8 ? 0.3 : 0.27) - ch.t * 12; pen.save(); pen.globalAlpha = Math.min(1, (1.25 - ch.t) * 4); pen.textAlign = 'center'; pen.translate(W / 2, y); if (!still) pen.rotate(-0.045); pen.lineJoin = 'round'; for (const [t, f, dy] of [[ch.text, size, 0], ...(ch.n ? [[ch.n, size * 0.56, size * 0.72]] : [])]) { pen.font = `800 ${Math.round(f)}px Gabarito, sans-serif`; pen.lineWidth = f * 0.24; pen.strokeStyle = '#12264d'; pen.strokeText(t, 0, dy + f * 0.05); pen.fillStyle = dy ? '#fff' : ch.hue; pen.fillText(t, 0, dy); } pen.restore(); } }
      st.pops = st.pops.filter(p => (p.t += dt) < 1.2); pen.textAlign = 'center'; for (const p of st.pops) { const a = Stage.project(p.x + Math.cos(r.yaw) * r.v * p.t * 0.9, p.y + p.t * 1.6, p.z + Math.sin(r.yaw) * r.v * p.t * 0.9); if (!a) continue; const s = p.t < 0.15 ? p.t / 0.15 : 1; pen.globalAlpha = Math.min(1, (1.2 - p.t) * 3); words3(p.text, a[0], a[1], `800 ${Math.round(30 * s) + 1}px Gabarito, sans-serif`, 7); } pen.globalAlpha = 1;
      if (st.mode !== 'air') return;
      const t = input.touch; if (t) { const dx = t.px - t.x, dy = t.py - t.y, L = Math.max(1, Math.hypot(dx, dy) / 62); pen.lineWidth = 3; pen.strokeStyle = '#ffffffb0'; pen.beginPath(); pen.arc(t.x, t.y, 62, 0, 7); pen.stroke(); pen.fillStyle = '#ffffffd0'; pen.beginPath(); pen.arc(t.x + dx / L, t.y + dy / L, 25, 0, 7); pen.fill(); }
      if (r.mode === 'far') for (const m of r.marks) { const g = m.at - Game.dist(r); if (m.hit || g > 330 || g < 0) continue; const X = r.x0 + m.at, a = Stage.project(X, Game.floorAt(r.place, X, r.z) + 9, r.z); if (a && m.id === 'best' && a[1] > 90) words3('Your best', a[0], a[1], '800 22px Gabarito, sans-serif', 6); }
      if (r.mode === 'free') { const f = Game.target(r); if (f) { const a = Stage.project(f.x, f.y, f.z), m = 54; if (!a || a[0] < m || a[0] > W - m || a[1] < m || a[1] > H - m) {
        const b = wrap(Math.atan2(f.z - r.z, f.x - r.x) - st.cam.yaw), ang = a ? Math.atan2(a[1] - H / 2, a[0] - W / 2) : b > 0 ? 0.25 : Math.PI - 0.25, k = Math.min((W / 2 - m) / Math.abs(Math.cos(ang) || 1e-3), (H / 2 - m) / Math.abs(Math.sin(ang) || 1e-3)); pen.save(); pen.translate(W / 2 + Math.cos(ang) * k, H / 2 + Math.sin(ang) * k); pen.rotate(ang); pen.beginPath(); pen.moveTo(22, 0); pen.lineTo(-12, -17); pen.lineTo(-5, 0); pen.lineTo(-12, 17); pen.closePath(); pen.fillStyle = '#d42f35'; pen.strokeStyle = '#fff'; pen.lineWidth = 5; pen.lineJoin = 'round'; pen.stroke(); pen.fill(); pen.restore(); } } }
    }
    Sound.on = !F.mute;
    addEventListener('visibilitychange', () => { if (document.hidden) { Sound.fly(0); Sound.music(0.0001); } else if (S.tab === 'game') Sound.music(st.mode === 'menu' ? 0.55 : 0.4); });
    return { enter: () => { worn = ''; st.showing = mine().id; menu(); }, leave: () => { if (st.run) quit(); st.mode = 'menu'; ui.innerHTML = ''; document.body.classList.remove('flying'); if (box.open) box.close(); Sound.fly(0); Sound.music(0.0001); }, frame, down, move, up, lost: () => { worn = ''; }, state: st, input, get fov() { return st.cam.fov; }, planeOf, icon };
  };
  root.PowerIcon = icon;
})(this);
