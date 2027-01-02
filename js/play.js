/* The Play screen: menu, controls, camera and rewards. The rules are in
 * game.js and the drawing is in toon.js. */
(function (root) {
  const { PLACES, SPOTS, POWERS, POWER_OF, PRIZES, MEDALS, STARS, starsOf, paintsOf, UPS, upCost, GEAR, SLOTS, SLOT_COST, TRAILS, TWISTS, TASKS, newTask, clamp } = Game;
  const $ = (s, r = document) => r.querySelector(s), COIN = '<svg class="coin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9"/><path d="M4.5 11.2 15.5 6l-4.2 9.2-2.1-3z"/></svg>';
  /* One small drawing for each power and each upgrade. */
  const ICON = { zoom: 'M3 5l7 7-7 7M12 5l7 7-7 7', lift: 'M12 21V4M5 11l7-7 7 7', loop: 'M4 19h7a7 7 0 1 0-6-4M20 19h-6', magnet: 'M6 4v8a6 6 0 0 0 12 0V4M4 8h4M16 8h4', flutter: 'M12 13C9 4 3 5 3 9c0 5 5 6 9 4 4 2 9 1 9-4 0-4-6-5-9 4zM12 13v7', bubble: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 10a5 5 0 0 1 3-3', boing: 'M6 21h12M7 17l10-3M7 13l10-3M7 9l10-3', balloon: 'M12 3a6 7 0 0 0-1 13.9V18h2v-1.1A6 7 0 0 0 12 3zM12 18c-2 2 2 2 0 4', surf: 'M3 13c4-6 8-7 12-3-3 0-4 2-3 4M2 19c3-2 5-2 7 0s5 2 7 0 4-2 6 0', flock: 'M12 4l4 7-4-2-4 2zM5 12l4 7-4-2-4 2zM19 12l4 7-4-2-4 2z', rainbow: 'M3 18a9 9 0 0 1 18 0M6.5 18a5.5 5.5 0 0 1 11 0M10 18a2 2 0 0 1 4 0', rocket: 'M12 2c4 4 4 9 3 13H9C8 11 8 6 12 2zM9 12l-4 5 4-1M15 12l4 5-4-1M12 18v4', slow: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3', warp: 'M12 12a2 2 0 1 1 2 2 4 4 0 1 1 2-5 6 6 0 1 0-2 9M4 4l3 3M20 20l-3-3',
    lucky: 'M12 12c-5 1-7-1-7-3s3-4 5-2c-2-2 0-5 2-5s4 3 2 5c2-2 5 0 5 2s-2 4-7 3zM12 12c0 4 1 7 4 9', gust: 'M3 8h10a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 18h7', leap: 'M3 19C6 5 18 5 21 19M15 16l6 3 1-7', hover: 'M3 5h18M12 5v4M8 9h7a5 5 0 0 1 0 8H9a5 5 0 0 1-1-8zM6 21h12', soar: 'M12 21c-6 0-8-3-4-5s10-1 8-4-8-1-7-4 3-3 3-5M9 5l3-3 3 3', magic: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16v5M16.5 18.5h5', drift: 'M7 17a4 4 0 0 1 0-8 5 5 0 0 1 10 1 3.5 3.5 0 0 1 0 7zM5 21h10', turbo: 'M3 6l5 6-5 6M9 6l5 6-5 6M15 6l5 6-5 6', spout: 'M12 21V9M12 9c-2-5-7-5-8 0M12 9c2-5 7-5 8 0M7 21h10', rise: 'M12 21c-5 0-7-3-7-6 0-4 4-5 4-9 3 2 4 4 4 6 1-1 2-2 2-3 2 2 4 4 4 6 0 3-2 6-7 6zM12 21v-5',
    arm: 'M4 20c1-9 6-13 14-13M13 2l6 5-5 5', paper: 'M6 3h9l4 4v14H6zM15 3v4h4', wings: 'M3 11 21 3l-6 18-4-8zM11 13l10-10', puff: 'M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h6', power: 'M13 2 5 14h6l-1 8 8-12h-6z', bounce: 'M3 8c2 8 4 10 6 10 3 0 2-9 5-9 2 0 3 4 4 9M3 21h18', coins: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v8M9 10h6M9 14h6', luck: 'M12 3l2.6 5.8 6.2.600-4.7 4.2 1.4 6.2L12 16.6l-5.5 3.2 1.4-6.2L3.2 9.4l6.2-.600z', fire: 'M12 2c1 5 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 4 1-2 2-5 1-9z' };
  const icon = id => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[id]}"/></svg>`;
  const VIEWS = [['near', 'Behind'], ['far', 'Far'], ['nose', 'Cockpit']], SKY = [['day', 'Day'], ['sunset', 'Sunset'], ['night', 'Night']];
  const EAR = on => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z${on ? 'M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11' : 'M17 9.5l5 5M22 9.5l-5 5'}"/></svg>`, HOLD = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
  const PARCEL = '<svg class="parcel" viewBox="0 0 48 48" aria-hidden="true"><path fill="#2f68b5" d="M7 21h34v21a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z"/><path fill="#4a83d0" d="M4 13h40v9H4z"/><path fill="#ffcf3f" d="M20 13h8v32h-8zM24 13C18 1 7 3 10 9c2 4 9 4 14 4zM24 13C30 1 41 3 38 9c-2 4-9 4-14 4z"/></svg>';
  const medalPic = id => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 30"><path fill="#dc343a" d="M3 0h7l4 12H8z"/><path fill="#2f68b5" d="M21 0h-7l-4 12h6z"/><circle cx="12" cy="19" r="10.500" fill="${{ bronze: '#b8672f', silver: '#8f9db0', gold: '#e59a16' }[id]}"/><circle cx="12" cy="19" r="8" fill="${{ bronze: '#e39a63', silver: '#dbe3ec', gold: '#ffcf3f' }[id]}"/><path fill="${{ bronze: '#a85a26', silver: '#8290a5', gold: '#d98a0b' }[id]}" d="M12 13l1.800 3.900 4.200.4-3.200 2.900.9 4.200L12 22.200l-3.700 2.200.9-4.200L6 17.300l4.200-.4z"/></svg>`)}`;
  const STAR = on => `<svg class="star ${on ? 'on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.900 6.300 6.900.7-5.200 4.600 1.500 6.800L12 17.400l-6.100 3.500 1.500-6.800L2.200 9.500l6.900-.7z"/></svg>`;

  const photo = (kind, id) => `img/${kind}-${id}.webp`; // drawn by test/pictures.js

  root.Play = function (api) {
    const { S, save, saveSoon, esc, find, all, has, build, stats, colorOf, printOf, picture, isFeet, go, gl, pen, words3, still } = api, F = S.fun;
    const ui = document.createElement('div'); ui.id = 'game'; $('#stage').append(ui); const box = document.createElement('dialog'); box.id = 'box'; box.setAttribute('aria-label', 'Your things'); document.body.append(box);
    const len = m => { const v = isFeet() ? m * 3.28084 : m; return `${Math.round(v).toLocaleString()} ${isFeet() ? 'ft' : 'm'}`; }, whole = n => Math.floor(n + 1e-6).toLocaleString();
    const st = { mode: 'menu', run: null, clock: 0, meter: 0, since: 9, pops: [], cam: { yaw: 0, th: 0, x: 0, y: 0, z: 0, fov: 56, roll: 0 }, spin: 0, spinTo: 0, news: null, queue: [], tab: 'up', kick: 0, slow: 0, cheer: null, twist: null, count: null, paused: false, tip: null, hud: {}, gaze: new THREE.Vector3() };
    const input = { x: 0, y: 0, keys: new Set(), mouse: null, touch: null };

    /* ---- what the player has ---- */
    const top = () => Math.max(0, ...Object.values(F.best)), prize = id => PRIZES.find(p => p.id === id), nextPrize = () => PRIZES.find(p => !F.won[p.id]), starOf = id => starsOf(F.flown[id] || 0);
    /* Paints open with stars. The plain one is ''. */
    const paints = id => ['', ...paintsOf(id).slice(0, starOf(id))], coatOf = id => paints(id).includes(F.paint[id]) ? F.paint[id] : '', inCoat = (id, c) => photo('plane', c ? `${id}-${c}` : id), say1 = { '': 'Usual colors', gold: 'Gold' };
    const planeOf = id => {
      const z = prize(id); if (z) return { ...z, prize: true, open: !!F.won[id], pic: () => inCoat(id, F.won[id] ? coatOf(id) : '') };
      const p = find(id); return { id: p.id, name: p.name, power: p.mine ? p.power || 'zoom' : POWER_OF[p.id] || 'zoom', long: 1, open: has(p), fold: p, pic: () => picture(p) };
    };
    const mine = () => { const l = planeOf(F.plane); return l.open ? l : planeOf('dart'); };
    const lineup = () => [...all().filter(has).map(p => p.id), ...PRIZES.filter(p => F.won[p.id]).map(p => p.id)];
    const place = () => PLACES.find(p => p.id === F.place && F.places[p.id]) || PLACES[0], dark = () => F.sky === 'night' || F.place === 'moon';
    /* Paper planes fly the way they were folded. They also learn from the planes you win, so your own designs keep up. */
    const looksOf = q => {
      if (q.prize) return q; const v = Object.fromEntries(stats(build(q.fold).ac)), i = PRIZES.map(p => !!F.won[p.id]).lastIndexOf(true), w = PRIZES[i] || { fast: 1, tough: 1 }, up = (n, k) => 1 + (n - 1) * k;
      return { fast: (0.92 + 0.22 * v.Speed / 100) * up(w.fast, 0.6), float: (0.86 + 0.3 * (v.Glide + v.Float) / 200) * (1 + 0.036 * (i + 1)), turn: 0.92 + 0.22 * v.Steady / 100, tough: up(w.tough, 0.85) };
    };
    const craftNow = () => { const q = mine(); return Game.craft(looksOf(q), { up: F.up, gear: F.on, power: q.power, long: q.long, stars: starOf(q.id), waited: nextPrize() ? F.waited || 0 : 0 }); };
    /* Three little goals at a time. Finished ones make room for new ones. */
    function fresh() { F.tasks = (F.tasks || []).filter(t => !t.done && TASKS[t.k] && !(t.k === 'high' && t.n > 33)); while (F.tasks.length < 3) F.tasks.push(newTask(F.did, [...F.tasks.map(t => t.k), ...(F.last || [])], top())); F.last = []; }

    /* ---- the plane on show ---- */
    let worn = '';
    const SIZE = 8.6;
    function wear(q) {
      const T = Stage.toon(), b = q.prize ? null : build(q.fold), key = `${q.id}|${coatOf(q.id)}|${F.on}|${q.prize ? '' : `${colorOf(q.fold)}${printOf(q.fold)}${b.size}${q.fold.rev || 0}`}`; if (key === worn) return; worn = key;
      if (q.prize) { const d = Models.PLANES[q.id]; st.dims = { nose: d.nose, tail: d.tail, half: d.half, back: d.back, keel: d.keel || -3 }; Stage.flyer.visible = false; }
      else {
        Stage.dress(colorOf(q.fold), printOf(q.fold)); const mid = (b.bounds.nose + b.bounds.tail) / 2, off = v => [v[0], v[1] - mid, v[2] - 1.5], polys = Stage.planePolys(b.faces, b.shape, { body: 1, wings: 1, tips: 1 }, 2).map(o => ({ s: o.s, id: o.id, p: o.p.map(off), e: o.e.map(l => l.map(off)) }));
        let half = 0, back = -9, keel = 9; for (const o of polys) for (const v of o.p) { half = Math.max(half, v[0]); back = Math.max(back, v[2]); keel = Math.min(keel, v[2]); }
        Stage.flyer.set(polys); Stage.flyer.visible = true; api.taken(); st.dims = { nose: b.bounds.nose - mid, tail: b.bounds.tail - mid, half, back, keel };
      }
      T.dressPlane({ model: q.prize ? q.id : '', coat: coatOf(q.id), gear: F.on, dims: st.dims });
    }

    /* Sculpt what comes next while nothing is flying, so meeting it in the air never stutters. */
    function prepare() { clearTimeout(prepare.id); prepare.id = setTimeout(() => { if (st.mode !== 'menu' && st.mode !== 'done') return; const next = PRIZES.filter(q => !F.won[q.id]); for (const p of next) Models.sketch(p.id); for (const p of next.slice(0, 3)) Models.ahead(p.id); for (const n of Stage.toon().kinds(place().id)) Models.simple(n); for (const n of place().spots) Models.soon(n); Models.rest(true); }, 1300); }

    /* ---- things to buy ---- */
    const btn = (act, body, cls = '', more = '') => `<button class="${cls}" data-g="${act}" ${more}>${body}</button>`, lv = id => F.up[id] || 0;
    const slotCost = () => SLOT_COST[F.slots - SLOTS];
    /* Everything you could buy next. The weight says how much it helps for the price. */
    function wares() {
      const HELP = { arm: 0.7, paper: 0.6, wings: 0.8, puff: 1, power: 1.1, bounce: 1.3, coins: 0.9, luck: 1.6 };
      return [...UPS.filter(u => lv(u.id) < u.max).map(u => ({ act: 'up', id: u.id, name: u.name, text: u.text, cost: upCost(u.id, lv(u.id)), k: HELP[u.id] })), ...GEAR.filter(g => !F.gear[g.id]).map(g => ({ act: 'gear', id: g.id, name: g.name, text: g.text, cost: g.cost, k: 0.8 })), ...(slotCost() ? [{ act: 'slot', id: '', name: 'Room for one more', text: 'Wear another add-on.', cost: slotCost(), k: 0.8 }] : [])];
    }
    /* The next medal to win: here first, and then in the other places you have. */
    const bestIn = id => F.best[id] || 0, medalIn = id => MEDALS.find(m => bestIn(id) < m.at), nextMedal = (here = place().id) => { const p = [PLACES.find(q => q.id === here), ...PLACES].find(q => F.places[q.id] && medalIn(q.id)); return p && { ...medalIn(p.id), place: p }; };
    const medals = id => { const n = MEDALS.filter(m => bestIn(id) >= m.at).length; return `<span class="medals" role="img" aria-label="${n} of 3 medals">${MEDALS.map((m, i) => `<img alt="" class="${i < n ? '' : 'no'}" src="${medalPic(m.id)}">`).join('')}</span>`; };
    const affordable = () => wares().some(w => w.cost <= F.coins);
    const pay = n => { if (F.coins < n) { Sound.play('no'); return false; } F.coins -= n; Sound.play('buy'); return true; };
    function buy(kind, id) {
      if (kind === 'up') { if (lv(id) >= UPS.find(u => u.id === id).max || !pay(upCost(id, lv(id)))) return false; F.up[id] = lv(id) + 1; }
      else if (kind === 'gear') { if (F.gear[id] || !pay(GEAR.find(g => g.id === id).cost)) return false; F.gear[id] = true; if (F.on.length < F.slots) F.on.push(id); }
      else if (kind === 'slot') { if (!slotCost() || !pay(slotCost())) return false; F.slots++; }
      save(); return true;
    }

    /* ---- menu ---- */
    function menu() {
      if (st.run) quit(); Object.assign(st, { mode: 'menu', run: null, clock: 0, pops: [], spin: 0, spinTo: 0, slow: 0, cheer: null, count: null, queue: [], news: null, paused: false, tip: null }); fresh(); document.body.classList.remove('flying'); Sound.fly(0); Sound.drive(0); Sound.music(0.55, dark()); draw(); pages(); showCoins(); prepare();
    }
    const dot = () => affordable() ? '<i class="dot"></i>' : '', stars = id => `<span class="stars" role="img" aria-label="${starOf(id)} of 3 stars">${STARS.map((_, i) => STAR(i < starOf(id))).join('')}</span>`, ear = () => btn('sound', EAR(Sound.on), 'pill eye', `aria-label="${Sound.on ? 'Turn sound off' : 'Turn sound on'}"`), purse = () => `<span class="purse">${COIN}<b data-h="purse">${whole(F.coins)}</b><span class="sr">coins</span></span>`;
    function draw() {
      const q = mine(), nx = nextPrize(), nm = nextMedal(), many = lineup().length > 1; ui.className = 'menu';
      ui.innerHTML = `<div class="bar1">${purse()}${F.gifts > 0 ? btn('open', PARCEL, 'gift', 'aria-label="Open your present"') : ''}<span class="gap"></span>
          ${nx ? btn('box', `<img alt="" src="${planeOf(nx.id).pic()}"><span><b>${nx.name}</b> ${len(nx.at)}<i style="--p:${Math.min(100, top() / nx.at * 100).toFixed(1)}%"></i></span>`, 'nextup', 'data-v="planes"') : nm ? btn('box', `<img alt="${nm.name} medal" class="medal" src="${medalPic(nm.id)}"><span><b>${nm.place.name}</b> ${len(nm.at)}<i style="--p:${(bestIn(nm.place.id) / nm.at * 100).toFixed(1)}%"></i></span>`, 'nextup', 'data-v="places"') : ''}${ear()}</div>
        <div class="dock">${paints(q.id).length > 1 ? `<div class="paints" role="group" aria-label="Paint">${paints(q.id).map(c => btn('paint', `<img alt="${say1[c] || c}" src="${inCoat(q.id, c)}">`, '', `data-v="${c}" aria-pressed="${coatOf(q.id) === c}"`)).join('')}</div>` : ''}<div class="who">${many ? btn('prev', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8"/></svg>', 'round', 'aria-label="Previous plane"') : ''}
            <div class="name" aria-live="polite"><b>${esc(q.name)}</b>${stars(q.id)}<span>${icon(q.power)}${POWERS[q.power].text}</span></div>
            ${many ? btn('next', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8"/></svg>', 'round', 'aria-label="Next plane"') : ''}</div>
          ${btn('far', '<b>Fly</b>', 'big red')}
          <div class="kit">${btn('box', `Upgrades${dot()}`, 'plain', 'data-v="up"')}${btn('box', 'Planes', 'plain', 'data-v="planes"')}${btn('box', 'Places', 'plain', 'data-v="places"')}</div></div>`;
    }

    /* ---- upgrades, planes, places and goals ---- */
    function openBox(tab) { st.tab = tab; fillBox(); if (!box.open) box.showModal(); box.scrollTop = 0; }
    const price = (n, act, v, label) => `<button class="buy" data-g="${act}" data-v="${v}" ${n > F.coins ? 'disabled' : ''} aria-label="${label} for ${n} coins">${COIN}${n.toLocaleString()}</button>`;
    const goals = () => `<ul class="todo" aria-label="Goals">${F.tasks.map(t => `<li class="${t.done ? 'did' : ''}"><i style="--p:${Math.round(t.have / t.n * 100)}%"></i><b>${TASKS[t.k].say(t.n, len)}</b><span>${COIN}${t.pay}</span></li>`).join('')}</ul>`;
    const PAGE = {
      up: () => `<ul class="ups">${UPS.map(u => { const n = lv(u.id); return `<li>${icon(u.id)}<div><b>${u.name}</b><span>${u.text}</span><i class="lv" style="--p:${n / u.max * 100}%" role="img" aria-label="Level ${n} of ${u.max}"></i></div>${n >= u.max ? '<em>Full</em>' : price(upCost(u.id, n), 'up', u.id, `${u.name} level ${n + 1}`)}</li>`; }).join('')}</ul>
          <h3>Stick-ons <small>${F.on.length} of ${F.slots} on</small></h3><ul class="gear">${GEAR.map(g => { const own = F.gear[g.id], on = F.on.includes(g.id); return `<li class="${on ? 'on' : ''}"><img alt="" src="${photo('gear', g.id)}"><div><b>${g.name}</b><span>${g.text}</span></div>${own ? `<button class="btn" data-g="wear" data-v="${g.id}" aria-pressed="${on}" ${!on && F.on.length >= F.slots ? 'disabled title="Take one off first"' : ''}>${on ? 'Take off' : 'Put on'}</button>` : price(g.cost, 'gear', g.id, g.name)}</li>`; }).join('')}${slotCost() ? `<li><span class="plus" aria-hidden="true">+</span><div><b>Room for one more</b><span>Wear ${F.slots + 1} at once.</span></div>${price(slotCost(), 'slot', '', 'Room for one more')}</li>` : ''}</ul>
          <h3>Trails</h3><div class="trails">${TRAILS.map(t => F.trails[t.id] ? `<button class="chip" data-g="trail" data-v="${t.id}" aria-pressed="${F.trail === t.id}">${t.name}</button>` : t.page ? '' : `<button class="chip shut" data-g="trail" data-v="${t.id}" ${t.cost > F.coins ? 'disabled' : ''}>${t.name} ${COIN}${t.cost.toLocaleString()}</button>`).join('')}</div>`,
      planes: () => {
        const on = mine().id, card = q => `<li><button data-g="${q.open ? 'take' : ''}" data-v="${esc(q.id)}" class="${q.open ? '' : 'shut'}" aria-pressed="${q.id === on}" ${q.open ? '' : 'disabled'}><img alt="" src="${q.pic()}"><b>${esc(q.name)}</b>${q.open ? `${stars(q.id)}<span>${POWERS[q.power].name}</span>` : `<span>${len(q.at)}</span>`}</button></li>`;
        return `<p class="lead">${nextPrize() ? `Throw far enough and the next plane is yours, up to two in one throw. Your best is <b>${len(top())}</b>.` : `Every plane is yours. Your best is <b>${len(top())}</b>.`}</p><ul class="cards">${PRIZES.map(p => card(planeOf(p.id))).join('')}</ul><p class="lead">Planes earn stars as they fly. Each star makes a plane stronger, makes its coins worth more and opens a new paint. The third paint is gold.</p>
          <h3>Paper planes</h3><ul class="cards">${all().filter(has).map(p => card(planeOf(p.id))).join('')}</ul><div class="kit">${btn('goto', 'Fold more', 'btn', 'data-v="hangar"')}${btn('goto', 'Build your own', 'btn', 'data-v="build"')}</div>`;
      },
      places: () => `<ul class="towns">${PLACES.map(p => { const own = F.places[p.id], on = own && p.id === place().id; return `<li class="${on ? 'on' : ''}"><img alt="" src="img/${p.id}.jpg" class="${own ? '' : 'shut'}"><div><b>${p.name}${own ? medals(p.id) : ''}</b><span>${p.pay > 1 ? `Coins are worth ${p.pay} times as much.` : 'Home.'}</span><span class="finds" role="img" aria-label="${p.spots.filter(k => F.stickers[k]).length} of 5 stickers found">${p.spots.map(k => `<img alt="" title="${F.stickers[k] ? SPOTS[k] : 'Not found yet'}" class="${F.stickers[k] ? 'got' : ''}" src="${photo('spot', k)}">`).join('')}</span></div>${own ? `<button class="btn" data-g="place" data-v="${p.id}" aria-pressed="${on}">${on ? 'You are here' : 'Go here'}</button>` : price(p.cost, 'place', p.id, p.name)}</li>`; }).join('')}</ul>
          <p class="lead">Fly close to things to collect their stickers. All five in one place win a new trail.</p>
          <h3>Sky <small>when you take off</small></h3><div class="trails">${SKY.map(([v, n]) => `<button class="chip" data-g="sky" data-v="${v}" aria-pressed="${F.sky === v}">${n}</button>`).join('')}</div>
          <h3>Can't decide?</h3>${btn('mix', 'Surprise me', 'btn')}`,
      goals: () => { const far = Object.values(F.flown).reduce((a, b) => a + b, 0); return `<p class="lead">Every third goal comes with a present. Take all the time you like.</p>${goals()}${F.gifts > 0 ? btn('open', `${PARCEL}<b>Open your present</b>`, 'present') : ''}
          <h3>So far</h3><dl class="facts">${[['Best throw', len(top())], ['Planes won', `${PRIZES.filter(p => F.won[p.id]).length} of ${PRIZES.length}`], ['Throws', F.throws.toLocaleString()], ['Flown in all', isFeet() ? `${(far / 1609.34).toFixed(1)} miles` : `${(far / 1000).toFixed(1)} km`], ['Paints', `${PRIZES.reduce((a, p) => a + starOf(p.id), 0)} of ${PRIZES.length * 3}`], ['Goals done', F.did.toLocaleString()], ['Stickers', `${Object.keys(F.stickers).length} of ${PLACES.length * 5}`], ['Medals', `${PLACES.reduce((n, p) => n + MEDALS.filter(m => bestIn(p.id) >= m.at).length, 0)} of ${PLACES.length * MEDALS.length}`]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`; },
    };
    function fillBox() {
      const y = box.scrollTop; box.innerHTML = `<div class="boxtop"><nav class="seg">${[['up', 'Upgrades'], ['planes', 'Planes'], ['places', 'Places'], ['goals', 'Goals']].map(([v, n]) => `<button data-g="tab" data-v="${v}" ${v === st.tab ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</nav>${purse()}<button class="btn" data-g="close">Done</button></div>${PAGE[st.tab]()}`; box.scrollTop = y;
    }

    /* ---- buttons ---- */
    function act(a, v) {
      Sound.wake(); if (!['far', 'letgo', 'puff', 'power', 'up', 'gear', 'slot', 'quick'].includes(a)) Sound.play('click');
      const again = r => { fillBox(); refocus(a, v, r || box); };
      if (a === 'prev' || a === 'next') { const L = lineup(), i = L.indexOf(mine().id); F.plane = L[(i + (a === 'next' ? 1 : L.length - 1)) % L.length]; save(); draw(); refocus(a); }
      else if (a === 'paint') { const id = st.mode === 'done' ? st.plane : mine().id, b = $('.note [data-g=paint]', ui); F.paint[id] = v; save(); if (st.mode === 'menu') { draw(); refocus(a, v); } else if (b) { b.dataset.v = v ? '' : paints(id).pop(); b.textContent = v ? 'Change back' : 'Try it'; } }
      else if (a === 'far' || a === 'again') aim(); else if (a === 'letgo') launch(Math.max(0, 1 - Math.abs(st.meter - 0.5) * 2.1 + 0.06)); else if (a === 'puff') puff(); else if (a === 'power') power();
      else if (a === 'pause') pause(!st.paused); else if (a === 'stop') { st.paused = false; finish(); } else if (a === 'menu') menu();
      else if (a === 'mix') { const P = PLACES.filter(p => F.places[p.id]).map(p => p.id), any = (l, not) => { const o = l.filter(x => x !== not); return o.length ? o[Math.floor(Math.random() * o.length)] : not; }; F.plane = any(lineup(), F.plane); F.place = any(P, F.place); F.sky = any(SKY.map(s => s[0]), F.sky); save(); box.close(); aim(); }
      else if (a === 'open') unwrap();
      else if (a === 'sound') { F.mute = Sound.on; Sound.on = !F.mute; Sound.music(st.mode === 'menu' ? 0.55 : 0.4, dark()); save(); if (st.mode === 'menu') draw(); else if (st.paused) pause(true); refocus(a); }
      else if (a === 'view') { F.view = VIEWS[(VIEWS.findIndex(q => q[0] === F.view) + 1) % 3][0]; save(); if (st.paused) { pause(true); refocus(a); } }
      else if (a === 'box') openBox(v); else if (a === 'tab') { st.tab = v; fillBox(); box.scrollTop = 0; refocus(a, v, box); } else if (a === 'close') box.close(); else if (a === 'goto') { box.close(); go(v); }
      else if (a === 'take') { F.plane = v; save(); if (box.open) { box.close(); if (st.mode !== 'menu') menu(); } else aim(); }
      else if (a === 'up' || a === 'gear' || a === 'slot') { buy(a, v); fillBox(); refocus(a === 'gear' ? 'wear' : a, v, box); }
      else if (a === 'quick') { const w = st.offer; if (w && buy(w.act, w.id)) { $('.quick', ui).outerHTML = quick(w); showCoins(); refocus('quick'); } }
      else if (a === 'wear') { F.on = F.on.includes(v) ? F.on.filter(q => q !== v) : [...F.on, v].slice(0, F.slots); save(); again(); }
      else if (a === 'trail') { const t = TRAILS.find(q => q.id === v); if (!F.trails[v]) { if (t.page || !pay(t.cost)) return; F.trails[v] = true; } F.trail = v; save(); again(); }
      else if (a === 'place') { const p = PLACES.find(q => q.id === v); if (!F.places[v]) { if (!pay(p.cost)) return; F.places[v] = true; Sound.play('win'); } F.place = v; save(); Sound.music(0.55, dark()); again(); prepare(); }
      else if (a === 'visit') { F.place = v; save(); menu(); }
      else if (a === 'sky') { F.sky = v; save(); Sound.music(0.55, dark()); again(); }
    }
    const refocus = (a, v, r = ui) => { const b = [...r.querySelectorAll(`[data-g="${a}"]`)].find(x => !v || x.dataset.v === v); if (b) b.focus({ preventScroll: true }); };
    const press = e => { const b = e.target.closest('[data-g]'); if (b && b.dataset.g) { e.stopPropagation(); act(b.dataset.g, b.dataset.v); } };
    ui.addEventListener('click', e => { if (e.target.closest('[data-g="puff"],[data-g="power"]') && e.detail) return; press(e); }); box.addEventListener('click', e => { if (e.target === box) box.close(); else press(e); });
    box.addEventListener('close', () => { if (S.tab !== 'game') return; if (st.mode === 'menu') draw(); else if (st.mode === 'done') { const q = $('.quick', ui); if (q) q.outerHTML = quick(); showCoins(); } });
    // in the air, act on the press itself and not on the release
    ui.addEventListener('pointerdown', e => { const b = e.target.closest('[data-g="puff"],[data-g="power"]'); if (b) { e.preventDefault(); act(b.dataset.g); } });
    const showCoins = () => { for (const n of document.querySelectorAll('#game [data-h="purse"], #box [data-h="purse"]')) n.textContent = whole(F.coins); };
    /* A present: a new trail, or coins. Later presents hold more. */
    function unwrap() {
      if (!(F.gifts > 0)) return; F.gifts--; const left = TRAILS.filter(t => t.cost && !F.trails[t.id]); let text;
      if (left.length && Math.random() < 0.3) { const t = left[Math.floor(Math.random() * left.length)]; F.trails[t.id] = true; F.trail = t.id; text = `<b>New trail</b> ${t.name}`; }
      else { const n = Math.round([20, 20, 30, 30, 30, 40, 50, 80][Math.floor(Math.random() * 8)] * (1 + F.did / 12) * (1 + 0.1 * lv('luck')) / 5) * 5; F.coins += n; text = `<b>+${n.toLocaleString()} coins</b>`; }
      save(); Sound.play('gift'); const c = Stage.cam, d = new THREE.Vector3(); c.getWorldDirection(d); Stage.toon().burst('bit', c.position.x + d.x * 8, c.position.y + d.y * 8, c.position.z + d.z * 8, 60, { fast: 7, up: 4, life: 1.8, size: 1.5, fall: 5 });
      if (box.open) { fillBox(); refocus(F.gifts > 0 ? 'open' : 'close', '', box); } else if (st.mode === 'menu') { draw(); refocus(F.gifts > 0 ? 'open' : 'far'); } else { const b = $('.gift', ui); if (b && !F.gifts) b.remove(); showCoins(); refocus('again'); }
      say(text);
    }
    /* A small note at the top. One at a time. */
    function say(text, pic) { if (st.news && st.news.t < 1.4) { st.queue.push([text, pic]); return; } st.news = { t: 0 }; for (const o of document.querySelectorAll('.news')) o.remove(); const n = document.createElement('p'); n.className = 'news'; n.setAttribute('role', 'status'); n.innerHTML = `${pic ? `<img alt="" src="${pic}">` : ''}<span>${text}</span>`; (box.open ? box : ui).append(n); }

    /* ---- throwing ---- */
    function aim() {
      Models.rest(false); if (st.run) quit(); Object.assign(st, { mode: 'aim', run: null, clock: 0, pops: [], spin: 0, spinTo: 0, slow: 0, cheer: null, count: null, paused: false, tip: null }); fresh(); st.twist = F.throws < 2 ? null : TWISTS.filter(t => t.id !== F.twist)[Math.floor(Math.random() * (TWISTS.length - 1))]; document.body.classList.add('flying'); ui.className = 'aim'; Sound.fly(0); Sound.drive(0); Sound.music(0.4, dark());
      ui.innerHTML = `<div class="bar1"><span class="gap"></span>${btn('menu', 'Menu', 'pill')}</div><div class="shot">${st.twist ? `<p class="twist"><b>${st.twist.name}.</b> ${st.twist.text}${nextPrize() && Game.windOf(F.waited || 0) ? ' A friendly wind helps, too.' : ''}</p>` : F.throws < 2 ? '<p class="twist">Let go in the green.</p>' : ''}<div class="meter" aria-hidden="true"><i></i></div>${btn('letgo', '<b>Let go</b>', 'big red')}</div>`; st.needle = $('.meter i', ui); refocus('letgo');
    }
    function launch(hit) {
      Sound.wake(); Sound.play('launch'); Sound.music(0.35, dark()); F.throws++;
      Object.assign(st, { mode: 'air', run: Game.start(place(), craftNow(), Math.min(1, hit), Math.random(), st.twist ? st.twist.id : ''), clock: 0, since: 0, counted: 0, end: 0, kick: 1, slow: 0, cheer: null, queue: [], grown: 1, spin: 0, spinTo: 0, won: [], medals: [], tip: null, worn: false, paused: false, late: undefined, dawn: F.sky === 'night' ? 6.98 : 2.98 }); st.run.mile = isFeet() ? 1609.344 : 2000; input.x = input.y = 0; input.touch = null; input.keys.clear(); loose(); st.eye = st.pose = null;
      st.plane = mine().id; st.star = starOf(st.plane); st.prev = F.best[st.run.place.id] || 0; F.twist = st.run.twist; st.run.marks = [...PRIZES.filter(p => !F.won[p.id]).slice(0, 2).map(p => ({ id: p.id, at: p.at })), ...MEDALS.filter(m => m.at > st.prev).map(m => ({ id: m.id, at: m.at })), ...(st.prev > 90 ? [{ id: 'best', at: st.prev }] : [])]; save();
      st.pops = hit > 0.6 ? [{ x: st.run.x, y: st.run.y + 1.6, z: st.run.z, t: 0, text: hit > 0.93 ? 'Perfect!' : 'Nice throw' }] : []; if (document.activeElement) document.activeElement.blur(); hud();
    }
    function hud() {
      const P = st.run.c.power, nx = st.run.marks.some(m => m.id !== 'best'); ui.className = 'air';
      ui.innerHTML = `<div class="bar1"><div class="score"><b data-h="big"></b><span>${COIN}<b data-h="coins"></b></span><em data-h="mph"></em><div class="heat" data-h="heat"><i></i>Rush</div></div><span class="gap"></span>${btn('pause', HOLD, 'pill eye', 'aria-label="Pause"')}</div>
        ${nx ? `<div class="goal" data-h="goal"><i></i><img alt="Next prize"></div>` : ''}<p class="hint" data-h="hint"></p><p class="dials" data-h="dials"></p>
        <div class="acts">${btn('puff', `${icon('puff')}<b data-h="puffs"></b><span>Puff</span>`, 'fab')}${btn('power', `${icon(P)}<span>${POWERS[P].name}</span>`, 'fab power')}</div>`;
      st.hud = { last: {} }; for (const n of ui.querySelectorAll('[data-h]')) st.hud[n.dataset.h] = n; st.hud.power = $('.power', ui); st.hud.puff = $('.fab', ui); st.hud.next = nx && nx.id;
    }
    function pause(on) {
      if (st.mode !== 'air') return; st.paused = on; const old = $('.sheet', ui); if (old) old.remove(); input.keys.clear(); loose(); if (!on) return; bank(); mark(); save(); Sound.fly(0); Sound.drive(0); input.touch = null;
      const n = document.createElement('div'); n.className = 'sheet small'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', 'Paused'); n.innerHTML = `${btn('pause', '<b>Keep flying</b>', 'big red')}<div class="kit">${btn('view', `View: ${VIEWS.find(q => q[0] === F.view)[1]}`, 'plain')}${btn('sound', `Sound: ${Sound.on ? 'on' : 'off'}`, 'plain')}${btn('stop', 'End throw', 'plain')}</div>`; ui.append(n); refocus('pause', '', n);
    }
    const put = (k, v) => { const h = st.hud; if (h[k] && h.last[k] !== v) { h.last[k] = v; h[k].textContent = v; } };
    /* Brush through a tree and the leaves fly. */
    function rustle(r, dt) { st.leafy = Math.max(0, (st.leafy || 0) - dt); if (st.leafy) return; const c = Stage.toon().inTree(r.x, r.y, r.z); if (!c) return; st.leafy = 0.35; const gem = r.place.id === 'moon'; Sound.play(gem ? 'gems' : 'leaves'); Game.brush(r); Stage.toon().burst(gem ? 'spark' : 'leaf', r.x, r.y, r.z, 16, { hot: gem, fast: 5, up: 2, fall: 4, life: 1.3, size: 1.5, color: c, vx: Math.cos(r.yaw) * r.speed * 0.4, vz: Math.sin(r.yaw) * r.speed * 0.4 }); }
    /* Fly right past a tree without touching it and it counts. */
    function whoosh(r, dt) {
      st.gone = Math.max(0, (st.gone || 0) - dt); if (st.gone || r.slide || r.done || st.leafy) return; const c = Math.cos(r.yaw), s = Math.sin(r.yaw), id = Stage.toon().nearTree(r.x, r.y, r.z, c, s); if (!id || id === st.passed) return;
      st.passed = id; st.gone = 0.7; Game.near(r); st.kick = Math.max(st.kick, 0.35);
    }
    function hudTick(dt) {
      const r = st.run, h = st.hud, d = Game.dist(r), nx = r.marks.filter(q => !q.hit && q.id !== 'best').sort((a, b) => a.at - b.at)[0]; put('big', len(d)); put('coins', whole(r.got)); put('puffs', r.puffs); put('mph', isFeet() ? `${Math.round(r.speed * 2.237)} mph` : `${Math.round(r.speed * 3.6)} km/h`);
      const hot = r.rush > 0, warm = Math.round((hot ? r.rush / Game.RUSH : r.heat) * 100); if (h.last.warm !== warm) { h.last.warm = warm; h.heat.style.setProperty('--p', `${warm}%`); } if (h.last.hot !== hot) { h.last.hot = hot; ui.classList.toggle('rush', hot); }
      const label = r.rush > Game.RUSH - 2 ? 'Coins x2' : r.combo > 4 ? `${r.combo} in a row` : hot ? 'Coins x2' : 'Rush'; if (h.last.label !== label) h.heat.lastChild.textContent = h.last.label = label;
      if (h.goal) { if ((nx && nx.id) !== h.next) { h.next = nx && nx.id; h.goal.hidden = !nx; if (nx) h.goal.lastChild.src = prize(nx.id) ? planeOf(nx.id).pic() : medalPic(nx.id); } const p = nx ? Math.round(Math.min(1, d / nx.at) * 200) / 2 : 100; if (h.last.goal !== p) { h.last.goal = p; h.goal.style.setProperty('--p', `${p}%`); } }
      const c = Math.round((r.pow ? 1 - r.pow.t / r.pow.dur : r.charge) * 50) / 50, k = `${c}${r.pow ? 'x' : ''}`; if (h.last.pk !== k) { h.last.pk = k; h.power.style.setProperty('--p', `${c * 100}%`); h.power.classList.toggle('ready', c >= 1 && !r.pow); h.power.classList.toggle('using', !!r.pow); h.power.setAttribute('aria-disabled', !(c >= 1 && !r.pow)); }
      const dry = r.puffs < 1; if (h.last.dry !== dry) { h.last.dry = dry; h.puff.classList.toggle('dry', dry); }
      put('dials', F.view === 'nose' ? `${len(Math.max(0, r.y - Game.floorAt(r.place, r.x, r.z)))} up` : '');
      const t = st.clock, touch = input.kind ? input.kind === 'touch' : matchMedia('(pointer: coarse)').matches; let s = '';
      if (F.throws <= 3) { if (t < 4.5) s = touch ? 'Drag anywhere to steer.' : 'Move the mouse or use the arrow keys to steer.'; else if (t > 5.5 && t < 9.5) s = touch ? 'Tap for a puff of air.' : 'Click or press Space for a puff of air.'; else if (t > 10.5 && t < 15) s = `${touch ? 'Tap the red button' : 'Right-click or press E'} for your power.`; }
      if (!r.slide && !st.worn && Game.wear(r) > 1.5) { st.worn = true; teach('tired', 'The paper is a little tired. Frames, puffs and warm air keep you going.'); }
      if (st.tip && (st.tip.t += dt) < 4) s = st.tip.text; if (r.slide && r.puffs > 0) s = 'Quick, puff!'; put('hint', st.cheer || st.news ? '' : s); // one thing to read at a time
      if (h.last.cheer !== !!st.cheer) ui.classList.toggle('cheering', h.last.cheer = !!st.cheer);
    }
    /* Explain something the first two times it happens, and then never again. */
    function teach(id, text) { if ((F.seen[id] || 0) >= 2 || F.throws < 2 || (st.tip && st.tip.t < 4)) return; F.seen[id] = (F.seen[id] || 0) + 1; st.tip = { text, t: 0 }; }
    function puff() { if (st.mode === 'air' && !st.paused && Game.puff(st.run)) { Sound.play('puff'); st.kick = Math.max(st.kick, 0.5); } }
    function power() { if (st.mode !== 'air' || st.paused) return; if (Game.power(st.run)) { Sound.play('power'); st.kick = 1; if (['zoom', 'rocket', 'turbo', 'magnet'].includes(st.run.c.power)) st.spinTo += 6.283; } else if (!st.run.pow) Sound.play('no'); }
    function bank() { const r = st.run; if (r && r.got > st.counted) { F.coins += r.got - st.counted; st.counted = r.got; saveSoon(); } }
    /* Keep the distance as soon as it counts, so stopping early never loses anything. */
    /* "Duck", "Duck and Kite", "Duck, Kite and Bee", "Duck, Kite and 4 more" */
    const also = L => L.length < 2 ? L[0] : L.length < 4 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : `${L.slice(0, 2).join(', ')} and ${L.length - 2} more`;
    function mark() { const r = st.run; F.best[r.place.id] = Math.max(F.best[r.place.id] || 0, Game.dist(r)); }
    function settle() { const r = st.run; if (!r || r.settled) return 0; r.settled = true; bank(); const extra = Game.pay(r); F.coins += extra; mark(); F.flown[st.plane] = (F.flown[st.plane] || 0) + Game.dist(r); save(); return extra; }
    function quit() { settle(); st.run = null; }
    /* All five stickers of a place win a trail that is not for sale. */
    function pages() { champion(); for (const t of TRAILS) { const p = t.page && PLACES.find(q => q.id === t.page); if (!p || F.trails[t.id] || !p.spots.every(k => F.stickers[k])) continue; const n = Math.round(150 * p.pay); F.trails[t.id] = true; F.trail = t.id; F.coins += n; save(); Sound.play('win'); say(`<b>${p.name} complete!</b> New trail: ${t.name}, +${n} coins`, photo('spot', p.spots[0])); } }
    function champion() { const t = TRAILS.find(q => q.page === 'medals'); if (F.trails[t.id] || PLACES.some(p => medalIn(p.id))) return; F.trails[t.id] = true; F.trail = t.id; F.coins += 3000; save(); Sound.play('win'); say(`<b>Gold in every place!</b> New trail: ${t.name}, +3,000 coins`, medalPic('gold')); }
    function strive() { for (const t of Game.track(F.tasks, st.run)) { F.coins += t.pay; F.did++; F.last = [...(F.last || []), t.k]; const gift = F.did % 3 === 0; if (gift) F.gifts++; Sound.play('goal'); say(`<b>Goal done</b> ${TASKS[t.k].say(t.n, len)}, +${t.pay} coins${gift ? ' and a present' : ''}`); save(); } }
    function events() {
      const r = st.run, T = Stage.toon(), c = Math.cos(r.yaw), s = Math.sin(r.yaw), pop = (e, text) => st.pops.push({ x: e.x, y: e.y + 1, z: e.z, t: 0, text }), plus = n => `+${whole(Math.max(1, Math.round(n)))}`, on = k => ({ vx: c * r.speed * k, vz: s * r.speed * k }), GROUND = { farm: [0.55, 0.7, 0.35], isles: [0.93, 0.86, 0.66], canyon: [0.86, 0.62, 0.42], safari: [0.9, 0.76, 0.42], snow: [1, 1, 1], blossom: [0.96, 0.76, 0.82], moon: [0.75, 0.76, 0.8] }[r.place.id];
      for (const e of r.events.splice(0)) {
        const wet = [0.88, 0.96, 1], at = [e.x, e.y, e.z];
        if (e.type === 'rush') { Sound.play('rush'); st.kick = 1; if (!st.cheer) st.cheer = { text: 'Rush!', sub: e.count === 1 ? 'Coins count double' : '', t: 0.6 }; T.burst('spark', e.x + c * 6, e.y + 0.5, e.z + s * 6, 40, { color: [1, 0.72, 0.25], fast: 12, size: 1.9, life: 1.2, fall: 2, ...on(1) }); teach('rush', 'Grab things and pass trees closely to fill your Rush.'); }
        else if (e.type === 'cool') Sound.play('cool');
        else if (e.type === 'bird') { Sound.play('bird'); const n = F.seen.bird = (F.seen.bird || 0) + 1; st.tip = { text: `${r.place.id === 'moon' ? 'Shooting star' : 'Golden bird'}! ${n < 4 ? 'Catch it for a Rush.' : 'Catch it!'}`, t: n < 4 ? 0 : 1.6 }; }
        else if (e.type === 'gold') { Sound.play('gold'); st.kick = 1; st.cheer = { text: 'Got it!', sub: `${plus(e.n)} coins`, t: 0.4 }; T.burst('spark', e.x + c * 5, e.y, e.z + s * 5, 46, { color: [1, 0.82, 0.3], fast: 13, size: 2, life: 1.3, fall: 3, ...on(1) }); }
        else if (e.type === 'near') { Sound.play('near'); pop(e, `Close one! ${plus(e.n)}`); }
        else if (e.type === 'line') { Sound.play('line'); st.kick = 1; pop(e, `All four! ${plus(e.n)}`); T.burst('bit', ...at, 40, { fast: 12, life: 1.3, size: 1.9, fall: 4, ...on(0.9) }); }
        else if (e.type === 'coin') { Sound.play('coin', e.combo); T.burst('spark', ...at, 3, { color: [1, 0.85, 0.4], fast: 3, life: 0.5, fall: 3 }); }
        else if (e.type === 'frame') { Sound.play('frame', e.i); st.kick = Math.max(st.kick, e.i ? 0.3 + e.i * 0.1 : 0.25); if (e.i !== Game.ROW) pop(e, plus(e.n)); T.burst('bit', ...at, 18, { fast: 8, life: 1.1, size: 1.6, fall: 6 }); }
        else if (e.type === 'boing') { Sound.play('boing'); T.burst('dot', e.x, e.y - 0.6, e.z, 14, { fast: 7, color: [1, 0.95, 0.88], size: 1.4 }); }
        else if (e.type === 'pop') { Sound.play('pop'); pop(e, plus(e.n)); T.burst('bit', ...at, 22, { fast: 9, life: 1.2, size: 1.7, fall: 5 }); }
        else if (e.type === 'star') { Sound.play('star'); pop(e, 'Power full'); T.burst('spark', ...at, 14, { color: [1, 0.85, 0.35], size: 1.6 }); }
        else if (e.type === 'shower') { Sound.play('shower'); pop(e, plus(e.n)); T.burst('spark', ...at, 26, { color: [1, 0.82, 0.35], fast: 8, size: 1.7, life: 1.2 }); }
        else if (e.type === 'warm') { Sound.play('warm'); teach('warm', 'Warm air lifts you. Birds circle where it rises.'); }
        else if (e.type === 'skim') { if (e.first) { Sound.play('skim'); teach('skim', 'Skimming the ground earns coins.'); } T.burst(e.wet ? 'dot' : 'leaf', e.x - c, e.y - 0.6, e.z - s, 3, { fast: 2, up: 2.5, life: 0.6, size: 1, color: e.wet ? wet : GROUND, ...on(0.3) }); }
        else if (e.type === 'mile') { Sound.play('frame'); pop(e, `${isFeet() ? `${e.count} mile${e.count > 1 ? 's' : ''}` : `${e.count * 2} km`} ${plus(e.n)}`); T.burst('spark', e.x + c * 5, e.y + 0.5, e.z + s * 5, 22, { color: [1, 0.9, 0.55], fast: 6, size: 1.7, life: 1, fall: 2, ...on(0.9) }); }
        else if (e.type === 'soft') { Sound.play('goal'); pop(e, `Soft landing ${plus(e.n)}`); }
        else if (e.type === 'fling') { Sound.play('launch'); st.kick = 1; pop(e, 'And again!'); }
        else if (e.type === 'power' && e.id === 'lucky') { const k = r.toys[r.toys.length - 1]; T.burst('spark', k.x, k.y, k.z, 26, { color: [1, 0.86, 0.4], fast: 5, size: 2, life: 1.1, fall: 2 }); }
        else if (e.type === 'touch') { if (!e.soft) Sound.play(e.wet ? 'splash' : 'touch'); T.burst(e.wet ? 'dot' : 'leaf', e.x, e.y - 0.3, e.z, e.soft ? 3 : 12, { fast: 4, up: 4, life: 0.7, size: e.wet ? 1.1 : 1.3, color: e.wet ? wet : GROUND, ...on(0.3) }); if (!e.wet) T.bloom(e.x, e.z, e.soft ? 2 : e.big ? 12 : 7); }
        else if (e.type === 'stop') Sound.play('stop');
        else if (e.type === 'combo') { Sound.play('combo', Math.min(e.level, 6)); pop(e, `${e.count} in a row ${plus(e.n)}`); T.burst('spark', e.x + c * 4, e.y, e.z + s * 4, 16 + e.level * 4, { color: [1, 0.85, 0.4], fast: 7 + e.level, size: 1.5, life: 0.9, ...on(1) }); }
        else if (e.type === 'gift') { Sound.play('gift'); st.kick = Math.max(st.kick, 0.6); pop(e, `${e.text}${e.n ? ` ${plus(e.n)}` : ''}`); T.burst('bit', ...at, 45, { fast: 11, life: 1.5, size: 1.9, fall: 5, ...on(0.6) }); }
        else if (e.type === 'mark' && MEDALS.some(m => m.id === e.id)) {
          const m = MEDALS.find(q => q.id === e.id), n = Math.round(m.pay * r.place.pay); mark(); r.got += n; st.medals.push(m); save(); Sound.play('win'); st.kick = 1; if (st.cheer && st.cheer.sub === 'New plane') say(`<b>${m.name} medal</b> ${r.place.name}, +${whole(n)} coins`, medalPic(m.id)); else st.cheer = { text: `${m.name} medal`, sub: r.place.name, t: 0 };
          T.burst('spark', e.x + c * 6, e.y + 1, e.z + s * 6, 60, { color: { bronze: [1, 0.62, 0.35], silver: [0.9, 0.95, 1], gold: [1, 0.82, 0.3] }[m.id], fast: 12, up: 4, life: 1.3, size: 1.5, fall: 3, hot: true, ...on(0.8) }); pages();
        }
        else if (e.type === 'mark') { const m = prize(e.id); mark(); if (m) { F.won[m.id] = true; st.won.push(m); } save(); Sound.play('win'); st.slow = still || !m ? 0 : 0.4; st.kick = 1; st.cheer = { text: m ? m.name : 'New best', sub: m ? 'New plane' : '', t: 0 }; T.burst('bit', e.x + c * 6, e.y + 1, e.z + s * 6, 90, { fast: 13, up: 5, life: 2.1, size: 2.1, fall: 4, ...on(0.7) }); }
        else if (e.type === 'spot' && !F.stickers[e.kind]) { const n = Math.round(25 * r.place.pay); F.stickers[e.kind] = 1; F.coins += n; save(); Sound.play('spot'); say(`<b>New sticker</b> ${SPOTS[e.kind]}, +${n} coins`, photo('spot', e.kind)); pages(); T.burst('spark', e.x, e.y + 5, e.z, 36, { fast: 12, size: 2.6, life: 1.5, fall: 4 }); }
      }
    }

    /* ---- after a throw ---- */
    /* One tap for the most helpful thing you can afford, or what to save up for. */
    function quick(just) {
      const all = wares().sort((a, b) => a.cost * a.k - b.cost * b.k), w = st.offer = all.find(q => q.cost <= F.coins), next = !w && all.sort((a, b) => a.cost - b.cost)[0]; const face = q => q.act === 'gear' ? `<img alt="" src="${photo('gear', q.id)}">` : q.act === 'slot' ? '<span class="plus" aria-hidden="true">+</span>' : icon(q.id);
      if (w) return btn('quick', `${face(w)}<span><b>${w.name}</b>${just ? `${just.name} is ${just.act === 'up' ? 'better' : 'yours'}. ` : ''}${w.text}</span><em>${COIN}${w.cost.toLocaleString()}</em>`, 'quick');
      return next ? `<div class="quick wait" style="--p:${Math.floor(F.coins / next.cost * 100)}%">${face(next)}<span><b>${next.name}</b>${whole(next.cost - F.coins)} more coins</span></div>` : '<div class="quick" hidden></div>';
    }
    function finish() {
      const r = st.run, d = Game.dist(r), extra = settle(), got = Math.round(r.got + extra), best = d > st.prev, won = st.won, w = won[won.length - 1], nx = nextPrize(), star = starOf(st.plane) > st.star, end = !nx && w && !F.finished, me = planeOf(st.plane); if (end) F.finished = true; F.waited = w ? 0 : (F.waited || 0) + 1;
      Object.assign(st, { queue: [], news: null, tip: null, mode: 'done', cheer: null }); Sound.drive(0); document.body.classList.remove('flying'); save(); Sound.fly(0); Sound.play(w || best ? 'win' : 'star'); ui.className = 'over'; const nm = nx ? null : nextMedal(r.place.id), goal = nx ? { at: nx.at, from: top(), pic: planeOf(nx.id).pic(), name: nx.name, the: `the ${nx.name}` } : nm && nm.place.id === r.place.id ? { at: nm.at, from: bestIn(r.place.id), pic: medalPic(nm.id), name: `${nm.name} medal`, the: `the ${nm.name.toLowerCase()} medal`, medal: true } : null, near = goal && !w && goal.at - d < Math.max(60, goal.at * 0.1), miles = Object.values(F.flown).reduce((a, b) => a + b, 0);
      ui.innerHTML = `<div class="sheet" role="status"><div class="told">${end ? `<div class="won"><img alt="" src="${planeOf(w.id).pic()}"><p><b>You won them all!</b>Every plane is yours, after ${F.throws.toLocaleString()} throws and ${isFeet() ? `${(miles / 1609.34).toFixed(0)} miles` : `${(miles / 1000).toFixed(0)} km`} in the air. Thank you for flying.</p></div>` : w ? `<div class="won"><img alt="" src="${planeOf(w.id).pic()}"><p><b>You won the ${w.name}!</b>${POWERS[w.power].name}. ${POWERS[w.power].text}${won.length > 1 ? ` You also won the ${also(won.slice(0, -1).map(q => q.name))}.` : ''}</p></div>` : ''}
        <div class="tally"><span><b data-h="dist">${len(still ? d : 0)}</b><small>${best ? (d >= top() - 0.5 ? 'New best' : 'New best here') : `${F.best[r.place.id] < top() - 0.5 ? 'Best here' : 'Best'} ${len(F.best[r.place.id])}`}${medals(r.place.id)}</small></span><span><b>${COIN}+<u data-h="won">${still ? got.toLocaleString() : 0}</u></b><small><i data-h="purse">${whole(F.coins)}</i> in all</small></span></div>
        ${goal ? `<div class="road ${near ? 'near' : ''}"><i style="--p:${Math.min(100, (near ? d : goal.from) / goal.at * 100).toFixed(1)}%"></i><img alt="" class="${goal.medal ? 'medal' : ''}" src="${goal.pic}"><p>${near ? `<b>So close.</b> ${len(goal.at - d)} more for ${goal.the}` : goal.from >= goal.at ? `Next throw: ${goal.the} at ${len(goal.at)}` : `${goal.name} at ${len(goal.at)}`}</p></div>` : nm ? `<p class="note"><img alt="" class="medal" src="${medalPic(nm.id)}"><span><b>All three medals here!</b> Next: ${nm.place.name}.</span>${btn('visit', 'Go', 'plain', `data-v="${nm.place.id}"`)}</p>` : ''}
        ${st.medals.length && !w ? `<p class="note"><img alt="" class="medal" src="${medalPic(st.medals[st.medals.length - 1].id)}"><span><b>${st.medals.map(m => m.name).join(' and ')}!</b> +${whole(st.medals.reduce((n, m) => n + Math.round(m.pay * r.place.pay), 0))} coins</span></p>` : ''}
        ${star ? `<p class="note">${stars(st.plane)} <span>${me.prize ? 'New star, new paint!' : `New star for the ${esc(me.name)}.`}</span>${me.prize ? btn('paint', 'Try it', 'plain', `data-v="${paints(st.plane).pop()}"`) : ''}</p>` : ''}</div><div class="told">${quick()}
        <div class="goes">${w ? btn('take', `<b>Fly the ${w.name}</b>`, 'big red', `data-v="${w.id}"`) : btn('again', '<b>Throw again</b>', 'big red')}<div class="kit">${w ? btn('again', 'Throw again', 'plain') : ''}${btn('box', 'Upgrades', 'plain', 'data-v="up"')}${btn('menu', 'Menu', 'plain')}${F.gifts > 0 ? btn('open', PARCEL, 'gift', 'aria-label="Open your present"') : ''}</div></div></div></div>`; st.hud = { last: {}, dist: $('[data-h="dist"]', ui), won: $('[data-h="won"]', ui) }; st.count = still ? null : { t: 0, d, n: got, k: 0 }; st.shown = 0; refocus(w ? 'take' : 'again'); prepare();
      if (w || best) { const T = Stage.toon(); T.burst('bit', r.x, r.y + 2, r.z, end ? 160 : 50, { fast: 9, up: 9, life: 2.4, size: 2, fall: 5 }); }
    }

    /* ---- hands ----
     * Mouse and finger steer the same way: from wherever they start, never from a fixed spot on the screen. Move away
     * and the plane follows. The middle trails behind on a short leash, so the way back is always short, and it catches
     * up when the hand rests, so a mouse left lying anywhere means flying straight. */
    const at = e => { const b = gl.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top, b.width, b.height]; };
    const LEASH = 105, THUMB = 72;
    function lead(h, x, y, L) { h.x = x; h.y = y; const dx = x - h.cx, dy = y - h.cy, d = Math.hypot(dx, dy); if (d > L) { h.cx = x - dx / d * L; h.cy = y - dy / d * L; } h.rest = 0; }
    const loose = () => { input.mouse = null; input.loose = performance.now(); };
    function down(e) {
      Sound.wake(); if (st.mode === 'aim') return act('letgo'); if (st.mode === 'done') { if (st.shown > 0.4) aim(); return; } if (st.mode !== 'air') return; if (st.paused) return pause(false);
      const [x, y] = at(e); if (e.pointerType === 'mouse') { if (e.button === 2) power(); else puff(); return; } input.kind = 'touch'; input.touch = { id: e.pointerId, x, y, cx: x, cy: y, x0: x, y0: y, t: e.timeStamp, far: 0, rest: 0 }; // the finger's own clock, so a tap still counts when the picture is slow
    }
    function move(e) {
      if (st.mode !== 'air' || st.paused) return; const [x, y] = at(e);
      if (e.pointerType === 'mouse') {
        input.kind = 'mouse'; if (e.target.closest && e.target.closest('#game button')) return loose(); // reaching for a button is not steering
        const now = performance.now(), m = input.mouse, away = now - (input.moved || 0); input.moved = now;
        if (!m) { if (input.loose && now - input.loose < 600 && (away < 70 || now - input.loose < 90)) return; input.loose = 0; input.mouse = { x, y, cx: x, cy: y, rest: 0 }; return; } // nor is coming back from one
        lead(m, x, y, LEASH); return;
      }
      const t = input.touch; if (t && t.id === e.pointerId) { t.far = Math.max(t.far, Math.hypot(x - t.x0, y - t.y0)); lead(t, x, y, THUMB); }
    }
    function up(e) { const t = input.touch; if (t && t.id === e.pointerId) { if (t.far < 12 && e.timeStamp - t.t < 260) puff(); input.touch = null; } }
    gl.addEventListener('contextmenu', e => { if (S.tab === 'game') e.preventDefault(); });
    document.documentElement.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') loose(); });
    const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
    addEventListener('keydown', e => {
      if (e.metaKey) input.keys.clear(); // a Mac never reports letting go of a key while command is held
      if (S.tab !== 'game' || box.open || e.metaKey || e.ctrlKey || e.altKey) return; const idle = document.activeElement === document.body, c = e.code;
      if (st.mode === 'air') {
        if (c === 'Escape' || c === 'KeyP') { e.preventDefault(); pause(!st.paused); } else if (st.paused) { if (c === 'Space' && idle) { e.preventDefault(); pause(false); } }
        else if (KEY[c]) { input.keys.add(KEY[c]); input.mouse = null; e.preventDefault(); } else if (c === 'Space') { e.preventDefault(); if (!e.repeat) puff(); } else if ((c === 'KeyE' || c === 'ShiftLeft' || c === 'ShiftRight' || (c === 'Enter' && idle)) && !e.repeat) { e.preventDefault(); power(); } else if (c === 'KeyC') act('view'); else if (c === 'KeyR') aim();
      } else if (c === 'Space' && !e.repeat && idle) { e.preventDefault(); if (st.mode === 'aim') act('letgo'); else if (st.mode === 'done') { if (st.shown > 0.4) act('again'); } else act('far'); }
      else if (c === 'Escape' && st.mode !== 'menu') menu(); else if (st.mode === 'menu' && (c === 'ArrowLeft' || c === 'ArrowRight')) act(c === 'ArrowLeft' ? 'prev' : 'next');
    });
    addEventListener('keyup', e => { if (KEY[e.code]) input.keys.delete(KEY[e.code]); }); addEventListener('blur', () => { input.keys.clear(); input.touch = null; loose(); });
    function stick(dt) {
      const k = input.keys; if (k.size) return { x: k.has('r') - k.has('l'), y: k.has('u') - k.has('d') };
      const h = input.touch || input.mouse, L = input.touch ? THUMB : LEASH; if (!h) return { x: 0, y: 0 };
      if (!input.touch && (h.rest += dt) > 1.4) { const f = 1 - Math.exp(-dt * 0.9); h.cx += (h.x - h.cx) * f; h.cy += (h.y - h.cy) * f; }
      const soft = v => Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) - 0.1) / 0.82) ** 1.35; return { x: soft((h.x - h.cx) / L), y: soft((h.cy - h.y) / L) };
    }

    /* ---- each frame ---- */
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    /* The camera flies behind like a second plane: it swings wide in turns, lags a little when the plane rises or drops,
     * and falls back when the plane surges ahead. */
    function camera(x, y, z, yaw, th, v, W, H, dt, quick = 1, hot = 0) {
      const c = st.cam, k = r => 1 - Math.exp(-dt * r), cam = Stage.cam, tall = W / H < 0.8, lean = still ? 0 : st.pose ? st.pose.roll : 0, e = st.eye || (st.eye = { y, v }); c.yaw += wrap(yaw - c.yaw) * k(3.6 * quick); c.th += (th - c.th) * k(2.6 * quick); c.roll += (lean - c.roll) * k(2.4 * quick); c.fov += ((tall ? 70 : 56) + clamp((v - 26) * 0.27, 0, 20) + (still ? 0 : hot * 5) + st.kick * 7 - c.fov) * k(st.kick > 0.1 ? 6 : 2.5);
      e.y += (y - e.y) * k(6); e.y = clamp(e.y, y - 1, y + 0.7); e.v += (v - e.v) * k(1.5); const Y = still ? y : e.y, surge = still ? 0 : clamp((v - e.v) * 0.07, -0.9, 2.4);
      const D = (F.view === 'far' ? 13.5 : 7.2) * (tall ? 1.12 : 1) * (0.55 + 0.45 * (st.grown || 1)) * (1 + clamp((v - 26) * 0.003, 0, 0.22)) + surge, h = F.view === 'far' ? 4.4 : 2.15, C = Math.cos(c.yaw), s = Math.sin(c.yaw), up = Math.sin(c.th * 0.55), g = Game.floorAt(place(), x - C * D, z - s * D), tip = a => cam.up.set(s * Math.sin(a), 1, -C * Math.sin(a));
      if (F.view === 'nose' && st.mode === 'air') { cam.position.set(x + C * 0.6, y + 0.45, z + s * 0.6); tip(c.roll * 0.75); cam.lookAt(st.gaze.set(x + C * 12, y + 0.45 + Math.sin(c.th) * 10, z + s * 12)); return; }
      cam.position.set(x - C * D, Math.max(g + 1.1, Y + h - up * D * 0.75), z - s * D); if (!still && st.mode === 'air' && v > 45) { const q = Math.min(1, (v - 45) / 60) * 0.035 * (1 + hot), t = st.clock; cam.position.y += Math.sin(t * 37) * q; cam.position.x -= s * Math.sin(t * 29 + 1) * q; cam.position.z += C * Math.sin(t * 29 + 1) * q; } tip(c.roll * 0.24); const side = c.roll * 1.05; cam.lookAt(st.gaze.set(x + C * 7 - s * side, Y + (st.mode === 'aim' ? -0.9 : 0.35) + up * 5.0, z + s * 7 + C * side)); // look a little into the turn
    }
    /* What you see is a softened copy of how the plane is pointing, so a bounce or a power never snaps it round. */
    function posture(r, dt) {
      const p = st.pose || (st.pose = { th: r.th, roll: r.roll, yaw: r.yaw, load: 0, dth: 0, droll: 0 }), stiff = r.slide ? 13 : 19;
      for (let left = Math.min(dt, 0.15); left > 1e-6; left -= 1 / 90) { const h = Math.min(left, 1 / 90); p.dth += (stiff * stiff * wrap(r.th - p.th) - 2 * stiff * p.dth) * h; p.th = wrap(p.th + p.dth * h); p.droll += (400 * wrap(r.roll - p.roll) - 40 * p.droll) * h; p.roll = wrap(p.roll + p.droll * h); }
      const k = n => 1 - Math.exp(-dt * n); p.yaw += wrap(r.yaw - p.yaw) * k(16); p.load += (clamp(p.dth * r.v / 14 / Math.max(1, r.fast) + (1 / Math.cos(clamp(p.roll, -1.1, 1.1)) - 1), -1, 1.8) - p.load) * k(8); return p;
    }
    /* Time passes on a long flight. Every 34 seconds the sky moves on to the next part of the day: 24 to change, and 10 to enjoy it. */
    const START = { day: 0, sunset: 1, night: 2 }, passed = t => { const u = Math.max(0, t - 16) / 34, i = Math.floor(u); return i + Game.smoothstep(0, 0.7, u - i); };
    function watch(r) {
      const u = START[F.sky] + passed(r.secs), late = u % 4 > 1.6 && u % 4 < 2.6; if (r.place.id === 'moon') return; if (late !== st.late) { if (st.late !== undefined) Sound.music(0.4, late); st.late = late; }
      if (u >= st.dawn) { st.dawn += 4; const n = Math.round(60 * r.worth); r.got += n; Sound.play('goal'); say(`<b>Good morning!</b> You flew all night, +${n.toLocaleString()} coins`); }
    }
    function frame(dt, W, H) {
      const T = Stage.toon(), P = place(), q = mine(); T.set(P.id, F.sky); T.hour(START[F.sky] + passed(st.run ? st.run.secs : 0)); wear(q); if (Stage.flyer.parent !== T.scene) T.scene.add(Stage.flyer); if (st.paused) dt = 0;
      st.clock += dt; st.since += dt; const home = Game.home(P), o = { scale: SIZE, trail: F.trail, view: '', half: st.dims.half, tail: st.dims.tail, back: st.dims.back, run: st.run, since: st.since, matrix: Stage.flyer.matrix };
      if (st.mode === 'menu' || st.mode === 'aim') {
        const t = st.clock, back = st.mode === 'aim' ? 1.1 + (st.meter = 0.5 + 0.5 * Math.sin(t * 3.0)) * 0.25 : 0.5, x = home.x - back, y = home.y + 5.0 + Math.sin(t * 1.5) * 0.05, z = home.z, th = 0.22, roll = Math.sin(t * 1.1) * 0.05; if (st.mode === 'aim' && st.needle) st.needle.style.left = `${(st.meter * 100).toFixed(1)}%`;
        Stage.placeFlyer(x, y, z, th, 0, roll, SIZE); Object.assign(o, { x, y, z, yaw: 0, th, roll, moving: false, pull: true, face: 0 });
        if (st.mode === 'aim') { st.cam.yaw = wrap(st.cam.yaw); camera(x, y, z, 0, 0.1, 10, W, H, dt); }
        else { // drift around the plane, looking out over the land
          const tall = W / H < 0.8, a = Math.PI + 0.3 + (still ? 0 : 0.34 * Math.sin(t * 0.12)), D = tall ? 11 : 9.2, cam = Stage.cam, low = tall ? 0.8 : 0.5; st.cam.fov += ((tall ? 62 : 48) - st.cam.fov) * Math.min(1, dt * 4); st.cam.yaw = wrap(a + Math.PI); st.cam.roll = 0; cam.up.set(0, 1, 0); cam.position.set(x + Math.cos(a) * D, y + 1.3, z + Math.sin(a) * D); cam.lookAt(x + 0.6, y - low, z); o.face = wrap(a + Math.PI);
        }
      } else {
        const r = st.run, air = st.mode === 'air';
        if (air && !st.paused) { st.slow = Math.max(0, st.slow - dt); st.kick = Math.max(0, st.kick - dt * 1.7); st.grown += ((r.big > 0 ? 1.9 : 1) - st.grown) * Math.min(1, dt * 5); Game.step(r, stick(dt), dt * (st.slow > 0 ? 0.35 : 1)); events(); watch(r); strive(); bank(); hudTick(dt); rustle(r, dt); whoosh(r, dt); Sound.fly(r.speed); Sound.drive(r.slide || r.done ? 0 : clamp((r.speed - 20) / 70, 0.15, 1), r.rush > 0); if (r.done) { st.end += dt; if (st.end > 0.2) finish(); } }
        // small, slow movements of the air, and a shiver when the plane is about to drop
        const t = st.clock, p = posture(r, dt), M = Models.PLANES[st.plane] ? st.plane : '', calm = r.slide || r.done ? 0 : 1, sway = calm * (Math.sin(t * 1.7) * 0.03 + Math.sin(t * 0.63 + 1) * 0.025), mush = calm * r.stall * r.stall, rock = M === 'pirate' ? 2.2 : 1; st.spin += (st.spinTo - st.spin) * Math.min(1, dt * 7);
        const flap = r.pow && r.pow.id === 'flutter' ? Math.sin(t * 16) * 0.12 : 0, roll = p.roll + st.spin + sway * rock + mush * Math.sin(t * 6.3) * 0.06, th = p.th + r.aoa + flap * 0.6 + calm * Math.sin(t * 1.13) * 0.014 * rock * rock + mush * Math.sin(t * 4.7 + 1) * 0.03;
        const pushing = r.pow && ['zoom', 'rocket', 'lift', 'rise', 'fire', 'gust', 'leap', 'turbo', 'flutter', 'flock', 'rainbow', 'magic', 'soar', 'spout', 'surf'].includes(r.pow.id); o.pose = { air: air && !r.done, still: r.slide || r.done, load: p.load, x: r.sx, y: r.sy, climb: p.th, push: r.puffing > 0 || pushing ? 1 : clamp((r.v - 24) / 60, 0, 0.3), slow: calm * r.stall, tired: clamp((Game.wear(r) - 1) / 2, 0, 1), speed: r.v };
        const size = SIZE * (st.grown || 1); Stage.placeFlyer(r.x, r.y + flap + (size - SIZE) * 0.06, r.z, th, p.yaw + p.roll * 0.1, roll, size); Object.assign(o, { scale: size, x: r.x, y: r.y, z: r.z, yaw: r.yaw, th: r.th, roll: p.roll, moving: air && !r.done, view: air ? F.view : '' });
        if (!air) { st.shown += dt; tallyUp(dt); const a = st.cam.yaw += dt * 0.12, cam = Stage.cam, D = W / H < 0.8 ? 10.5 : 9, free = clamp(1 - 2 * (st.cam.down || 0) / H, 0.2, 1), fov = clamp(2 * Math.atan(0.2 / free), W / H < 0.8 ? 1.05 : 0.91, 1.4), half = Math.atan(free * Math.tan(fov / 2)), up = Math.min(2.3, D * Math.tan(half * 0.85)); // low and level, so the land and the sky fit into the part no card covers
          cam.up.set(0, 1, 0); V3.set(r.x - Math.cos(a) * D, Math.max(Game.floorAt(P, r.x - Math.cos(a) * D, r.z - Math.sin(a) * D) + 1.3, r.y + up), r.z - Math.sin(a) * D); const k = still ? 1 : 1 - Math.exp(-dt * 3); cam.position.lerp(V3, k); cam.lookAt(st.gaze.lerp(V3.set(r.x, r.y + up - D * Math.tan(Math.min(0.15, half * 0.3)), r.z), k)); st.cam.fov += (fov * 57.3 - st.cam.fov) * Math.min(1, dt * 3); o.face = a; }
        else camera(r.x, r.y, r.z, r.yaw, r.pow && r.pow.id === 'loop' ? 0.1 : p.th, r.speed, W, H, dt, 0.5 + 0.5 * r.fast, r.hot);
      }
      if (!q.prize && dt > 0) { const w = o.pose, wind = w && w.air && !w.still ? clamp(w.speed / 26, 0.3, 1.3) : 0.12; Stage.flyer.flex(Math.max(4, st.dims.half), w ? 0.07 + 0.09 * w.load - 0.16 * w.tired : 0.05, w ? 0.022 * w.x : 0, (still ? 0.3 : 1) * 0.2 * wind, st.clock); }
      shift(dt, W, H); Stage.cam.updateMatrixWorld(); if (Stage.flyer.parent === T.scene) Stage.flyer.visible = !q.prize && o.view !== 'nose'; T.frame(Stage.cam, dt, o);
      return [T.scene, () => over(dt, W, H)];
    }
    /* Slide the picture into the part of the screen that no card covers. */
    function shift(dt, W, H) { const c = st.cam, card = st.mode === 'done' && W < 1000 && $('.sheet', ui), low = card && card.offsetWidth > W * 0.6 ? (H - Math.max(H * 0.2, card.offsetTop)) / 2 : 0, ease = (was, to) => Math.abs(to - was) < 0.5 ? to : was + (to - was) * (still ? 1 : Math.min(1, dt * 6)), to = st.mode === 'menu' && H < 480 && W > H * 1.4 ? 158 : st.mode === 'done' && W >= 1000 && H >= 480 ? Math.min(230, W * 0.17) : 0; c.side = ease(c.side || 0, to); c.down = ease(c.down || 0, low); if (c.side || c.down) Stage.cam.setViewOffset(W, H, c.side, c.down, W, H); else if (Stage.cam.view && Stage.cam.view.enabled) Stage.cam.clearViewOffset(); }
    const V3 = new THREE.Vector3();
    /* Count the distance and the coins up, with a tick for each step. */
    function tallyUp(dt) { const c = st.count; if (!c) return; c.t = Math.min(1, c.t + dt / 0.6); const u = 1 - (1 - c.t) ** 3; st.hud.dist.textContent = len(c.d * u); st.hud.won.textContent = Math.round(c.n * u).toLocaleString(); const k = Math.floor(c.t * 14); if (k !== c.k) { c.k = k; Sound.play('tick', k); } if (c.t >= 1) st.count = null; }
    /* Air rushing past the edges of the picture. More of it the faster you go. */
    function streaks(r, W, H) {
      const k = clamp((r.speed - 48) / 55, 0, 1) * 0.75 + r.hot * 0.35; if (k < 0.04) return; const cx = W / 2, cy = H * 0.42, n = Math.round(16 + 20 * k); pen.lineCap = 'round'; pen.strokeStyle = r.hot > 0.5 ? '#fff0c4' : '#fff';
      for (let i = 0; i < n; i++) { const v = st.clock * (1.5 + Game.hash(i, 5)) + Game.hash(i, 1), u = v % 1, a = (i + Game.hash(i, Math.floor(v))) / n * 6.283, C = Math.cos(a), s = Math.sin(a), d = 0.72 + 0.6 * u, l = (0.08 + 0.2 * u) * (0.6 + k); pen.globalAlpha = Math.min(0.75, k * 0.7) * Math.sin(u * 3.14); pen.lineWidth = 1.2 + 2.6 * u; pen.beginPath(); pen.moveTo(cx + C * d * W * 0.52, cy + s * d * H * 0.55); pen.lineTo(cx + C * (d + l) * W * 0.52, cy + s * (d + l) * H * 0.55); pen.stroke(); }
      pen.globalAlpha = 1;
    }
    /* Words on top of the picture. */
    function over(dt, W, H) {
      if (st.news && !st.cheer) { st.news.t += dt; if (st.news.t > 3.4) { st.news = null; for (const n of document.querySelectorAll('.news')) n.remove(); } else if (st.news.t > 1.4 && st.queue.length) say(...st.queue.shift()); }
      const r = st.run; if (!r) return;
      const ch = st.cheer; if (ch && st.mode === 'air') { ch.t += dt; if (ch.t > 1.9) st.cheer = null; else { const size = Math.min(W * 0.09, 46), y = H * 0.27 - (still ? 0 : ch.t * 8); pen.globalAlpha = Math.min(1, ch.t * 6, (1.9 - ch.t) * 3); pen.textAlign = 'center'; if (ch.sub) words3(ch.sub, W / 2, y - size * 0.95, `600 ${Math.round(size * 0.44)}px Figtree, sans-serif`, 5); words3(ch.text, W / 2, y, `800 ${Math.round(size)}px Gabarito, sans-serif`, 8); pen.globalAlpha = 1; } }
      st.pops = st.pops.filter(p => (p.t += dt) < 1.1).slice(-3); pen.textAlign = 'center'; const me = Stage.project(r.x, r.y, r.z), rows = [];
      for (const p of st.cheer ? [] : st.pops) { const a = Stage.project(p.x + Math.cos(r.yaw) * r.speed * p.t * 0.95, p.y + p.t * 1.6, p.z + Math.sin(r.yaw) * r.speed * p.t * 0.95); if (!a) continue; if (me && Math.abs(a[0] - me[0]) < 130) a[1] = Math.min(a[1], me[1] - H * 0.13); if (st.news && a[1] < 196 && Math.abs(a[0] - W / 2) < 270) continue; for (const b of rows) if (Math.abs(a[0] - b[0]) < 170 && Math.abs(a[1] - b[1]) < 26) a[1] = b[1] - 26; rows.push(a); // above the plane, and never on top of each other
        const font = `700 ${W < 700 ? 19 : 22}px Gabarito, sans-serif`; pen.font = font; const half = pen.measureText(p.text).width / 2 + 10; if (a[0] > -half && a[0] < W + half) a[0] = clamp(a[0], half, W - half); // stay on the screen
        pen.globalAlpha = Math.min(1, p.t * 9, (1.1 - p.t) * 3); words3(p.text, a[0], a[1], font, 5); } pen.globalAlpha = 1;
      if (st.mode !== 'air') return; if (!still && !st.paused) streaks(r, W, H);
      const t = input.touch, m = !t && !input.keys.size && !st.paused && input.mouse;
      if (t) { pen.lineWidth = 2.5; pen.strokeStyle = '#ffffff80'; pen.beginPath(); pen.arc(t.cx, t.cy, 62, 0, 7); pen.stroke(); pen.fillStyle = '#ffffffb0'; pen.beginPath(); pen.arc(t.cx + (t.x - t.cx) * 62 / THUMB, t.cy + (t.y - t.cy) * 62 / THUMB, 22, 0, 7); pen.fill(); }
      if (m) { const dx = m.x - m.cx, dy = m.y - m.cy, d = Math.hypot(dx, dy), a = clamp((d - 9) / 30, 0, 1) * 0.6; if (a > 0) { pen.globalAlpha = a; pen.lineCap = 'round'; pen.lineWidth = 3; pen.strokeStyle = '#fff'; pen.beginPath(); pen.moveTo(m.cx + dx / d * 6, m.cy + dy / d * 6); pen.lineTo(m.x, m.y); pen.stroke(); pen.fillStyle = '#fff'; pen.beginPath(); pen.arc(m.cx, m.cy, 4.5, 0, 7); pen.fill(); pen.globalAlpha = 1; } }
      for (const m of r.marks) { const g = m.at - Game.dist(r); if (m.hit || m.id !== 'best' || g > 330 || g < 0) continue; const X = r.x0 + m.at, a = Stage.project(X, Game.floorAt(r.place, X, r.z) + 9, r.z); if (a && a[1] > 90) words3('Your best', a[0], a[1], '700 20px Gabarito, sans-serif', 5); }
    }
    Sound.on = !F.mute;
    addEventListener('visibilitychange', () => { if (document.hidden) { if (st.mode === 'air' && !st.paused && S.tab === 'game') pause(true); Sound.fly(0); Sound.music(0.0001); } else if (S.tab === 'game') Sound.music(st.mode === 'menu' ? 0.55 : 0.4, dark()); });
    return { enter: () => { worn = ''; menu(); }, leave: () => { Models.rest(true); if (st.run) quit(); st.mode = 'menu'; st.cam.side = st.cam.down = 0; Stage.cam.clearViewOffset(); st.paused = false; ui.innerHTML = ''; document.body.classList.remove('flying'); if (box.open) box.close(); Sound.fly(0); Sound.music(0.0001); }, frame, down, move, up, lost: () => { worn = ''; }, state: st, input, get fov() { return st.cam.fov; }, planeOf, icon };
  };
  root.PowerIcon = icon;
})(this);
