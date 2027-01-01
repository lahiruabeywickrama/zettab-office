// The playable carrom table: board drawing, aiming, invites and the live match. Rules and physics are in carrom-engine.js.
// Match messages (through Net): ask id side, yes id, no id why, aim id x dx dy, shot id n x vx vy, pass id n, end id n state note, sync id n, quit id.
const Carrom = (() => {
  const { SIZE, COIN, STRIKER, X0, X1, DT, VMAX, baseY } = CR, F = 5, FULL = SIZE + 2 * F, PULL = 20, PMIN = 2, TURN = 45, cv = $('board'), q = cv.getContext('2d');
  let m = null, ask = null, asked = null, S = 1, art = null, quiet = false, audio = null, lastT = 0, sure = 0, fx = [], lastSide = 0;
  const open = () => !$('carrom').hidden, name = k => k ? first(byId[k]) : 'Computer', to = (...a) => m && m.vs && Net.to(m.vs, ['g', ...a]);
  const mine = () => m && m.g.turn === m.side && m.phase === 'aim' && performance.now() > m.hold;
  const msg = t => { if ($('cmsg').textContent !== t) $('cmsg').textContent = t; };

  // ---- sound ----
  function tap(v, wall) {
    if (quiet || v < 12) return; try {
      audio = audio || new AudioContext(); const t = audio.currentTime; if (t - (tap.t || 0) < .012) return; tap.t = t;
      const o = audio.createOscillator(), g = audio.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(wall ? 210 : 1500, t); o.frequency.exponentialRampToValueAtTime(wall ? 90 : 500, t + .05);
      g.gain.setValueAtTime(Math.min(.22, v / 900), t); g.gain.exponentialRampToValueAtTime(.0005, t + .07); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .08);
    } catch { }
  }

  // ---- drawing (the board is turned so that your side is always at the bottom) ----
  const flip = v => m && m.side ? SIZE - v : v, px = v => (F + flip(v)) * S;
  const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const hoop = (c, x, y, r, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); };
  function size() {
    const w = Math.max(220, Math.min(innerWidth - 16, innerHeight - 196, 900)), d = Math.min(devicePixelRatio || 1, 2); cv.style.width = cv.style.height = w + 'px'; cv.width = cv.height = Math.round(w * d); S = cv.width / FULL;
    art = document.createElement('canvas'); art.width = art.height = cv.width; const c = art.getContext('2d'); c.scale(S, S);
    let g = c.createLinearGradient(0, 0, FULL, FULL); g.addColorStop(0, '#6b3f24'); g.addColorStop(.5, '#4a2917'); g.addColorStop(1, '#5d3520'); c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, FULL, FULL, 3); c.fill();
    c.strokeStyle = 'rgba(255,220,170,.25)'; c.lineWidth = .3; c.beginPath(); c.roundRect(.8, .8, FULL - 1.6, FULL - 1.6, 2.4); c.stroke();
    c.translate(F, F); c.fillStyle = '#2b170c'; c.fillRect(-.5, -.5, SIZE + 1, SIZE + 1); g = c.createRadialGradient(37, 37, 5, 37, 37, 56); g.addColorStop(0, '#f2d6a2'); g.addColorStop(1, '#dfb878'); c.fillStyle = g; c.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 46; i++) { c.strokeStyle = `rgba(140,90,40,${.03 + (i * 37 % 10) / 200})`; c.lineWidth = .12; c.beginPath(); const y = i * 1.63 + (i * 7 % 5) * .1; c.moveTo(0, y); c.bezierCurveTo(25, y + (i % 3 - 1) * .8, 50, y - (i % 4 - 1.5) * .6, SIZE, y); c.stroke(); }
    const ink = '#3a2416', red = '#b92b35';
    for (let i = 0; i < 4; i++) {
      c.save(); c.translate(37, 37); c.rotate(i * PI / 2); c.translate(-37, -37); const y = SIZE - 11.4;
      c.strokeStyle = ink; c.lineWidth = .3; for (const o of [-1.6, 1.6]) { c.beginPath(); c.moveTo(X0, y + o); c.lineTo(X1, y + o); c.stroke(); }
      for (const x of [X0, X1]) { disc(c, x, y, 1.6, red); hoop(c, x, y, 1.6, ink, .25); }
      c.lineWidth = .2; c.beginPath(); c.moveTo(8, SIZE - 8); c.lineTo(23.5, SIZE - 23.5); c.stroke(); c.beginPath(); c.arc(25.2, SIZE - 25.2, 2.4, PI * .9, PI * 2.1 - PI * .5 + PI * .05); c.stroke(); c.fillStyle = ink; c.beginPath(); c.moveTo(7, SIZE - 7); c.lineTo(9.6, SIZE - 8.2); c.lineTo(8.2, SIZE - 9.6); c.fill(); c.restore();
    }
    c.save(); c.translate(37, 37); for (let i = 0; i < 8; i++) { c.rotate(PI / 4); c.fillStyle = i % 2 ? '#c8862f' : red; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(1.7, 4, 0, 7.6); c.quadraticCurveTo(-1.7, 4, 0, 0); c.fill(); } c.restore();
    hoop(c, 37, 37, 8.5, ink, .3); hoop(c, 37, 37, 8, ink, .14); hoop(c, 37, 37, 1.7, ink, .2);
    for (const [x, y] of CR.POCKETS) { disc(c, x, y, CR.POCKET + .35, '#8a5a32'); g = c.createRadialGradient(x, y, .5, x, y, CR.POCKET); g.addColorStop(0, '#000'); g.addColorStop(1, '#1d120b'); disc(c, x, y, CR.POCKET, g); }
  }
  const SKIN = [['#f6e8c6', '#cdb480'], ['#37302c', '#5d524b'], ['#cf2a3b', '#f08a8f'], ['#fdfdfb', '#2f6fb0']];
  function piece(t, x, y, r, k = 1, al = 1) {
    q.globalAlpha = al; const R = r * S * k; if (k === 1) disc(q, x + R * .12, y + R * .18, R, 'rgba(40,20,5,.35)');
    const g = q.createRadialGradient(x - R * .35, y - R * .4, R * .1, x, y, R); g.addColorStop(0, t === 1 ? '#5a504a' : '#fff'); g.addColorStop(.35, SKIN[t][0]); g.addColorStop(1, SKIN[t][0]); disc(q, x, y, R, g);
    hoop(q, x, y, R * .94, t === 1 ? '#15110f' : 'rgba(70,40,15,.55)', R * .1); hoop(q, x, y, R * .62, SKIN[t][1], R * .1); if (t === 3) disc(q, x, y, R * .28, '#d8383c'); else hoop(q, x, y, R * .3, SKIN[t][1], R * .08); q.globalAlpha = 1;
  }
  function guide(x, y, dx, dy, pow) { // dotted line to the first thing in the way, and where that coin would go
    const l = Math.sqrt(dx * dx + dy * dy); dx /= l; dy /= l; let t = 200, hit = null; const R = STRIKER;
    for (const [p, d] of [[x, dx], [y, dy]]) if (d) t = Math.min(t, ((d > 0 ? SIZE - R : R) - p) / d);
    for (const c of m.g.c) { if (!c.on) continue; const ex = c.x - x, ey = c.y - y, b = ex * dx + ey * dy, D = b * b - (ex * ex + ey * ey - (R + c.r) ** 2); if (b > 0 && D > 0) { const u = b - Math.sqrt(D); if (u > 0 && u < t) { t = u; hit = c; } } }
    const X = x + dx * t, Y = y + dy * t; q.setLineDash([S * .9, S * .9]); q.strokeStyle = 'rgba(30,15,5,.75)'; q.lineWidth = S * .28; q.beginPath(); q.moveTo(px(x), px(y)); q.lineTo(px(X), px(Y)); q.stroke(); q.setLineDash([]); hoop(q, px(X), px(Y), R * S, 'rgba(30,15,5,.7)', S * .2);
    if (hit) { const nx = (hit.x - X) / (R + hit.r), ny = (hit.y - Y) / (R + hit.r); q.strokeStyle = '#1d5fa8'; q.lineWidth = S * .4; q.beginPath(); q.moveTo(px(hit.x), px(hit.y)); q.lineTo(px(hit.x + nx * 9), px(hit.y + ny * 9)); q.stroke(); }
    q.strokeStyle = `hsl(${(1 - pow) * 110} 75% 40%)`; q.lineWidth = S * .8; q.beginPath(); q.arc(px(x), px(y), S * 4, -PI / 2, -PI / 2 + pow * 2 * PI); q.stroke();
  }
  function draw() {
    if (!art) return; q.drawImage(art, 0, 0); if (!m) return; const now = performance.now();
    fx = fx.filter(f => now - f.at < 260); for (const f of fx) { const k = (now - f.at) / 260; piece(f.t, px(f.x + (f.px - f.x) * k), px(f.y + (f.py - f.y) * k), f.r, 1 - k * .55, 1 - k * .8); }
    const b = m.b || m.g.c; for (const c of b) if (c.on) piece(c.t, px(c.x), px(c.y), c.r);
    if (m.phase !== 'aim') return; const my = m.g.turn === m.side, by = baseY(m.g.turn), x = my ? m.sx : m.opp.x, a = my ? m.pull : m.opp.a;
    if (my && !CR.clear(m.g, x, by, STRIKER)) piece(3, px(x), px(by), STRIKER, 1, .45); else piece(3, px(x), px(by), STRIKER);
    if (my && !a && mine()) hoop(q, px(x), px(by), S * (3.1 + Math.sin(now / 260) * .25), 'rgba(216,56,60,.9)', S * .3);
    if (a) { const l = Math.sqrt(a[0] * a[0] + a[1] * a[1]); if (l > PMIN) guide(x, by, -a[0], -a[1], Math.min(1, (l - PMIN) / PULL)); }
  }

  // ---- header ----
  function card(el, side) {
    const k = side === m.side ? me.p.id : m.vs, g = m.g, p = k ? byId[k] : null, got = 9 - CR.left(g, side), t = m.phase === 'over' ? g.win === side : g.turn === side;
    const h = `${p ? face(p) : '<div class="ph">PC</div>'}<div><strong>${side ? 'කළු' : 'සුදු'} · ${side === m.side ? 'ඔයා' : esc(name(k))}</strong><span class="pips" aria-label="${got}/9">${Array.from({ length: 9 }, (_, i) => `<i class="${side ? 'b' : 'w'}${i < got ? ' on' : ''}"></i>`).join('')}<i class="q${g.owner === side ? ' on' : g.pend === side ? ' half' : ''}"></i></span></div>`;
    if (el.H !== h) { el.H = h; el.innerHTML = h; } el.classList.toggle('turn', t);
  }
  function head() { if (!m) return; card($('cme'), m.side); card($('copp'), 1 - m.side); $('cslide').disabled = !mine(); $('ctime').style.width = m.vs && m.phase === 'aim' && m.g.turn === m.side ? `${Math.max(0, m.left / TURN * 100)}%` : '0'; }
  function prompt() {
    if (!m || m.phase !== 'aim') return; const w = name(m.vs), say = { foul: 'Striker එක වැටුණා, foul.', cover: 'රතු එක වැටුණා! දැන් තමන්ගේ coin එකකින් cover කරන්න ඕන.', covered: 'රතු එක cover කළා!', uncovered: 'Cover කළේ නෑ, රතු එක ආපහු ආවා.', queenfirst: 'අන්තිම coin එකට කලින් රතු එක දාන්න ඕන.', time: 'වෙලාව ඉවරයි.' }[m.note] || '';
    msg(`${say} ${m.g.turn === m.side ? `ඔයාගේ වාරය (${m.side ? 'කළු' : 'සුදු'}): striker එක පස්සට ඇදලා අතාරින්න.` : `${w}ගේ වාරය.`}`.trim());
  }

  // ---- match ----
  function start(vs, id, side) {
    closeTalk(); closeChat(); $('list').hidden = true; hideInvite(); ask = null; for (const k in keys) keys[k] = false; joy.x = joy.y = 0;
    if (!me.seat || me.seat.kind !== 'carrom') { const a = SPOTS.filter(s => s.kind === 'carrom'), s = a.find(s => !s.by) || a.find(s => !s.by.remote); if (s) { if (me.seat) me.seat.by = null; clearSeat(s); sitAt(me, s); } }
    m = { vs, id, side, g: CR.create(), phase: 'aim', b: null, sx: 37, pull: null, opp: { x: 37, a: null }, left: TURN, hold: 0, end: null, note: '', pots: [], foul: false, acc: 0, bot: null, last: null }; lastSide = side; fx = [];
    $('carrom').hidden = false; $('cpanel').hidden = true; size(); turn(); $('cslide').focus();
  }
  function turn() {
    m.b = null; m.pull = null; m.opp = { x: 37, a: null }; m.left = TURN; m.bot = null; m.sx = CR.legalX({ ...m.g, turn: m.side }, 37); $('cslide').value = (m.side ? SIZE - m.sx : m.sx);
    if (m.g.win !== null) { m.phase = 'over'; finish(m.g.win === m.side ? 'ඔයා දින්නා!' : `${name(m.vs)} දින්නා`, m.g.win === m.side ? 'නියම game එකක්.' : 'ඊළඟ එකෙන් බලමු.'); return; }
    m.phase = 'aim'; prompt();
  }
  function roll(x, vx, vy) { m.b = CR.shoot(m.g, x, vx, vy); m.phase = 'roll'; m.pots = []; m.foul = false; m.acc = 0; m.pull = null; m.shooter = m.g.turn; msg(''); tap(200, false); }
  function settle(time) { // all pieces have stopped
    const my = m.g.turn === m.side; m.note = time ? (CR.judge(m.g, [], false), 'time') : CR.judge(m.g, m.pots, m.foul);
    if (my && m.vs) { m.last = [m.g.n, CR.pack(m.g), m.note]; to('end', m.id, ...m.last); }
    else if (m.vs) { m.hold = performance.now() + 2500; if (m.end) { const e = m.end; m.end = null; apply(e); return; } }
    turn();
  }
  function apply([n, st, note]) { if (n < m.g.n || !CR.unpack(m.g, st)) return; m.note = typeof note === 'string' ? note : ''; m.hold = 0; turn(); }
  function fire() {
    const a = m.pull; m.pull = null; if (!a || !mine()) return; const l = Math.sqrt(a[0] * a[0] + a[1] * a[1]), p = Math.min(1, (l - PMIN) / PULL); if (l <= PMIN) { to('aim', m.id, m.sx, 0, 0); return; }
    const v = 35 + p * p * .55 * (VMAX - 35) + p * .45 * (VMAX - 35), vx = -a[0] / l * v, vy = -a[1] / l * v;
    if (!CR.clear(m.g, m.sx, baseY(m.side), STRIKER - .02)) { msg('Striker එක coin එකක් උඩ. ටිකක් එහාට කරන්න.'); return; }
    if (!CR.okShot(m.g, m.sx, vx, vy)) { msg('ඉස්සරහට විතරයි ගහන්න පුළුවන්. Striker එක පස්සට අදින්න.'); return; }
    to('shot', m.id, m.g.n, m.sx, vx, vy); roll(m.sx, vx, vy);
  }
  function finish(title, text) { panel(`<h2>${esc(title)}</h2><p>${esc(text)}</p>`, [[m && m.vs && !Net.online.has(m.vs) ? null : 'ආයෙ ගහමු', () => { const v = m.vs; if (v) invite(v, 1 - lastSide); else start(null, '', 1 - lastSide); }], ['වෙන කෙනෙක් එක්ක', lobby], ['මේසෙන් යන්න', shut]]); msg(''); }
  function quit(tell = true) { if (m && tell && m.phase !== 'over') to('quit', m.id); m = null; }
  function shut() { quit(); cancelAsk(); $('carrom').hidden = true; art = null; if (playing) $('c').focus(); }

  // ---- choosing an opponent ----
  function panel(html, btns) { const p = $('cpanel'); p.hidden = false; p.innerHTML = html + '<div class="opts"></div>'; for (const [t, f, c] of btns) if (t) { const b = document.createElement('button'); b.textContent = t; if (c) b.className = c; b.onclick = f; p.lastChild.append(b); } const b = p.querySelector('button'); if (b) b.focus(); }
  function lobby() {
    quit(); cancelAsk(); $('carrom').hidden = false; if (!art) size(); for (const i of ['cme', 'copp']) { $(i).innerHTML = ''; $(i).H = ''; $(i).classList.remove('turn'); } $('ctime').style.width = '0'; $('cslide').disabled = true; msg('');
    const on = [...Net.online]; $('cpanel').dataset.on = on.join();
    panel(`<h2>Carrom ගහමු</h2><p>${on.length ? 'කවුරු එක්කද?' : 'දැන් online කවුරුත් නෑ. Computer එක්ක ගහන්න පුළුවන්.'}</p><div class="foes">${on.map(k => `<button data-k="${k}">${face(byId[k])}<span>${esc(name(k))}</span></button>`).join('')}</div>`, [['Computer එක්ක ගහන්න', () => start(null, '', 0), 'go'], ['වහන්න', shut]]);
    for (const b of $('cpanel').querySelectorAll('[data-k]')) b.onclick = () => invite(b.dataset.k, 0);
  }
  function invite(k, side) {
    quit(); ask = { k, side, id: Math.random().toString(36).slice(2, 10), at: Date.now() }; Net.to(k, ['g', 'ask', ask.id, side]);
    panel(`<h2>${esc(name(k))}ට කිව්වා</h2><p>එයා එනකම් ටිකක් ඉන්න…</p>`, [['එපා, ආපහු යමු', lobby]]);
  }
  function cancelAsk() { if (ask) { Net.to(ask.k, ['g', 'quit', ask.id]); ask = null; } }
  function refused(t) { ask = null; panel(`<h2>${esc(t)}</h2>`, [['වෙන කෙනෙක් එක්ක', lobby], ['වහන්න', shut]]); }
  function hideInvite() { asked = null; $('invite').hidden = true; }
  $('invYes').onclick = () => { const a = asked; if (!a) return; if (m && m.phase !== 'over') return; cancelAsk(); quit(); start(a.k, a.id, 1 - a.side); Net.to(a.k, ['g', 'yes', a.id]); };
  $('invNo').onclick = () => { if (asked) Net.to(asked.k, ['g', 'no', asked.id, 'no']); hideInvite(); if (!open()) $('c').focus(); };

  function got(k, d) { // a message from another player
    if (!playing || typeof d[1] !== 'string' || d[1].length > 20) return; const [op, id] = d, num = (...a) => a.every(Number.isFinite);
    if (op === 'ask') {
      const side = d[2] === 1 ? 1 : 0; if (m && m.phase !== 'over' || asked && asked.k !== k) { Net.to(k, ['g', 'no', id, 'busy']); return; }
      if (ask && ask.k === k) { if (me.p.id < k) return; ask = null; start(k, id, 1 - side); Net.to(k, ['g', 'yes', id]); return; } // both asked at once
      asked = { k, id, side, at: Date.now() }; $('invText').textContent = `${name(k)} carrom ගහන්න කතා කරනවා`; $('invite').hidden = false; tap(300, false); return;
    }
    if (op === 'yes') { if (ask && ask.id === id && ask.k === k) start(k, id, ask.side); else Net.to(k, ['g', 'quit', id]); return; }
    if (op === 'no') { if (ask && ask.id === id && ask.k === k) refused(d[2] === 'busy' ? `${name(k)} දැන් game එකක ඉන්නවා` : `${name(k)}ට දැන් බෑ`); return; }
    if (op === 'quit' && asked && asked.id === id) { hideInvite(); return; }
    if (!m || m.vs !== k || m.id !== id) return; const theirs = m.g.turn !== m.side && m.phase === 'aim';
    if (op === 'quit') { left(k); return; }
    if (op === 'aim' && theirs && num(d[2], d[3], d[4])) { m.opp.x = Math.max(X0, Math.min(X1, d[2])); m.opp.a = d[3] || d[4] ? [d[3], d[4]] : null; }
    if (op === 'shot' && theirs && d[2] === m.g.n && CR.okShot(m.g, d[3], d[4], d[5])) roll(d[3], d[4], d[5]);
    if (op === 'pass' && theirs && d[2] === m.g.n) settle(true);
    if (op === 'end' && Number.isInteger(d[2]) && m.phase !== 'over') { const e = [d[2], d[3], d[4]]; if (m.phase === 'roll') { if (m.shooter !== m.side) m.end = e; } else if (d[2] > m.g.n || d[2] === m.g.n && m.hold) apply(e); }
    if (op === 'sync' && m.last && m.phase !== 'roll' && d[2] === m.g.n - 1 && m.last[0] === m.g.n) to('end', m.id, ...m.last); // they missed a shot
  }
  function left(k) {
    if (asked && asked.k === k) hideInvite(); if (ask && ask.k === k) refused(`${name(k)} ගියා`);
    if (m && m.vs === k && m.phase !== 'over') { m.phase = 'over'; m.b = null; m.g.win = m.side; finish(`${name(k)} game එකෙන් ගියා`, 'ඒ නිසා ඔයා දින්නා.'); }
  }

  // ---- time: runs even when the tab is hidden, so the other player is not left waiting ----
  let beat = 0, aimAt = 0, aimSent = '';
  setInterval(() => {
    const now = performance.now(), dt = Math.min(5, (now - lastT) / 1000); lastT = now; if (!playing) { if (open()) shut(); return; }
    if (asked && Date.now() - asked.at > 30000) { Net.to(asked.k, ['g', 'no', asked.id, 'no']); hideInvite(); }
    if (ask && Date.now() - ask.at > 35000) { const k = ask.k; cancelAsk(); refused(`${name(k)} උත්තරයක් දුන්නේ නෑ`); }
    if (sure && now > sure) { sure = 0; $('cexit').textContent = '✕'; }
    if (!open()) return; if (!m) { if (!ask && $('cpanel').querySelector('.foes') && $('cpanel').dataset.on !== [...Net.online].join()) lobby(); return; }
    if (m.phase === 'roll') {
      m.acc += dt; let busy = true; while (m.acc >= DT && busy) { m.acc -= DT; busy = CR.step(m.b, tap, a => { fx.push({ t: a.t, x: a.x, y: a.y, px: a.px, py: a.py, r: a.r, at: now }); if (a.t === 3) m.foul = true; else m.pots.push(a.t); tap(260, true); }); }
      if (!busy) settle(false);
    } else if (m.phase === 'aim') {
      if (m.g.turn === m.side) {
        if (m.vs) {
          m.left -= dt; if (m.left <= 0) { to('pass', m.id, m.g.n); settle(true); head(); return; }
          const a = m.pull || [0, 0], s = [+m.sx.toFixed(2), +a[0].toFixed(2), +a[1].toFixed(2)], j = s.join(); if (j !== aimSent && now - aimAt > 90) { aimSent = j; aimAt = now; to('aim', m.id, ...s); }
        }
      } else if (!m.vs) {
        if (!m.bot) m.bot = { it: CR.think(m.g, 1.3), at: now + 900 };
        for (let i = 0; i < 2 && !m.bot.s; i++) { const r = m.bot.it.next(); if (r.done) { m.bot.s = r.value; m.bot.at = Math.max(now, m.bot.at); } }
        if (m.bot.s) { const s = m.bot.s, k = Math.min(1, (now - m.bot.at) / 900), v = Math.sqrt(s.vx * s.vx + s.vy * s.vy), l = PMIN + v / VMAX * PULL; m.opp.x += (s.x - m.opp.x) * Math.min(1, dt * 9); if (k > .35) m.opp.a = [-s.vx / v * l * k, -s.vy / v * l * k]; if (k >= 1) { m.opp.a = null; roll(s.x, s.vx, s.vy); } }
      }
    }
    if (m && m.vs && now - beat > 2500) { beat = now; to('sync', m.id, m.g.n); }
    head();
  }, 16);
  (function frame() { requestAnimationFrame(frame); if (open()) draw(); })();

  // ---- input ----
  const at = e => { const r = cv.getBoundingClientRect(), k = FULL / r.width; return [flip((e.clientX - r.left) * k - F), flip((e.clientY - r.top) * k - F)]; };
  const place = x => { m.sx = CR.legalX({ ...m.g, turn: m.side }, Math.max(X0, Math.min(X1, x))); $('cslide').value = flip(m.sx); };
  let drag = null;
  cv.addEventListener('pointerdown', e => { if (!mine() || drag) return; const [x, y] = at(e), dy = y - baseY(m.side), dx = x - m.sx; if (dx * dx + dy * dy < 36) drag = { id: e.pointerId, aim: true }; else if (Math.abs(dy) < 5) { drag = { id: e.pointerId }; place(x); } else return; cv.setPointerCapture(e.pointerId); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId || !mine()) return; const [x, y] = at(e); if (!drag.aim) { place(x); return; } let dx = x - m.sx, dy = y - baseY(m.side); const l = Math.sqrt(dx * dx + dy * dy), M = PULL + PMIN; if (l > M) { dx *= M / l; dy *= M / l; } m.pull = [dx, dy]; });
  cv.addEventListener('pointerup', e => { if (!drag || drag.id !== e.pointerId) return; const a = drag.aim; drag = null; if (a && m) fire(); });
  cv.addEventListener('pointercancel', () => { drag = null; if (m) m.pull = null; });
  $('cslide').oninput = e => { if (mine()) { place(flip(+e.target.value)); } };
  $('csound').onclick = e => { quiet = !quiet; e.currentTarget.textContent = quiet ? 'Sound නෑ' : 'Sound'; e.currentTarget.setAttribute('aria-pressed', !quiet); };
  $('cchat').onclick = () => chatOpen() ? closeChat() : openChat();
  $('cexit').onclick = () => { if (!m || m.phase === 'over' || sure) { sure = 0; $('cexit').textContent = '✕'; shut(); return; } sure = performance.now() + 3000; $('cexit').textContent = 'නවත්තනවද?'; };
  addEventListener('resize', () => { if (open()) size(); });
  return { lobby, got, left, shut, get open() { return open(); }, get match() { return m; } };
})();
