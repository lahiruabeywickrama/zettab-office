// Player, NPC behaviour, camera, interface and main loop.
const $ = i => document.getElementById(i);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const pick = a => a[Math.random() * a.length | 0], rand = (a, b) => a + Math.random() * (b - a);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ALL = [...PEOPLE, CLIENT], byId = Object.fromEntries(ALL.map(p => [p.id, p]));
const face = p => p.photo ? `<img src="${p.photo}" alt="${esc(p.name)}">` : `<div class="ph">${p.name.split(' ').map(w => w[0]).join('')}</div>`;
const turn = (a, b, f) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + d * f; };
const DOOR = [5, 12.2], OUTSIDE = [5, 21];

// ---- start form ----
$('name').innerHTML += Object.entries(TEAMS).map(([k, t]) => `<optgroup label="${esc(t)}">${ALL.filter(p => p.team === k).map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</optgroup>`).join('');
const showCard = () => { const p = byId[$('name').value]; $('card').innerHTML = p ? `${face(p)}<div><strong>${esc(p.name)}</strong><small>${esc(p.role)}</small><small>${esc(TEAMS[p.team])}</small></div>` : `<div class="ph">?</div><small>නම තේරුවම ඔයාගේ character එක මෙතන පේනවා.</small>`; $('enter').disabled = !p || !ready || joining || !!(p.n && p.n.remote); };
let ready = false, joining = false; showCard();

// ---- scene ----
let renderer;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9d3e6); scene.fog = new THREE.Fog(0xa9d3e6, 42, 90);
const cam = new THREE.PerspectiveCamera(45, 1, .1, 150);
const chars = [];

function makeChar(p) {
  const A = makeAvatar(p.look), el = document.createElement('div');
  el.className = 'tag' + (p.team === 'client' ? ' client' : ''); el.innerHTML = `<span hidden></span><b>${esc(p.name.split(' ')[0])}</b>`; $('labels').append(el);
  const n = { p, A, el, bub: el.firstChild, x: 0, z: 0, r: 0, q: [], cur: null, path: null, seat: null, pose: 'idle', mug: false, sayT: 0, phase: Math.random() * 6, note: '', spd: rand(1.25, 1.6), hidden: false, t0: Math.random() * 50, stuck: 0 };
  scene.add(A.root); chars.push(n); p.n = n; return n;
}
function say(n, text, t = 3.6) { n.bub.textContent = text; n.bub.hidden = false; n.sayT = t; }
function release(n) { for (const s of SPOTS) if (s.by === n) s.by = null; }
const clearSeat = s => { const o = s.by; if (o && o !== me && !o.remote) { s.by = null; if (o.seat === s) { const e = exitPoint(s); o.seat = null; o.x = e[0]; o.z = e[1]; } o.q = []; o.cur = null; o.path = null; o.mug = false; } };
function sitAt(n, s) { n.seat = s; n.x = s.x; n.z = s.z; n.r = s.r; s.by = n; }
function exitPoint(s) { const c = s.out ? freeCell(s.x + Math.sin(s.r) * s.out, s.z + Math.cos(s.r) * s.out) : freeCell(s.x, s.z); return [wx(c % NW), wz(c / NW | 0)]; }
const freeSpot = kind => { const a = SPOTS.filter(s => s.kind === kind && !s.by); return a.length ? pick(a) : null; };

// ---- NPC plans: a queue of {go} and {do} steps ----
const goSpot = (n, s) => { s.by = n; return { spot: s, x: s.x, z: s.z, r: s.r }; };
const act = (pose, dur, o = {}) => ({ pose, dur, ...o });
function deskWork(n, dur) { n.q.push(goSpot(n, n.p.spot), act('type', dur, { note: 'Desk එකේ වැඩ', lines: CHAT[n.p.team], every: 16 })); }
function plan(n) {
  release(n); n.mug = false; const k = Math.random(), T = n.p.team;
  if (T === 'client') return;
  const mates = chars.filter(m => m !== n && m !== me && m.p.team !== 'client' && m.seat === m.p.spot && m.cur && m.cur.pose === 'type' && (m.p.team === T || Math.random() < .15));
  if (k < .3 && mates.length) {
    const m = pick(mates), s = m.p.spot, e = Math.random() < .5 ? 1 : -1;
    const c = freeCell(s.x + e * Math.cos(s.r) * .95 - Math.sin(s.r) * .45, s.z - e * Math.sin(s.r) * .95 - Math.cos(s.r) * .45), x = wx(c % NW), z = wz(c / NW | 0);
    n.q.push({ x, z, r: Math.atan2(s.x - x, s.z - z) }, act('talk', rand(9, 15), { note: `${m.p.name.split(' ')[0]} එක්ක කතා කරනවා`, lines: CHAT[T], every: 5, now: 1, with: m }));
  } else if (k < .55) {
    const s = freeSpot('coffee'), t = freeSpot('tea');
    if (s && t) { n.q.push(goSpot(n, s), act('write', 5, { note: 'තේ හදනවා', lines: TEA, now: 1 }), { mug: true }, goSpot(n, t), act('drink', rand(14, 24), { note: 'තේ බොනවා', lines: TEA, every: 8 }), { mug: false }); }
  } else if (k < .67) { const s = freeSpot('lounge'); if (s) n.q.push(goSpot(n, s), act('listen', rand(12, 22), { note: 'Lounge එකේ විවේකයක්' })); }
  else if (k < .78) { const s = freeSpot('carrom'); if (s) n.q.push(goSpot(n, s), act('play', rand(20, 34), { note: 'Carrom ගහනවා', lines: ['Red එක මගේ!', 'හොඳ shot එකක්', 'තව එක game එකක්'], every: 8 })); }
  else if (k < .85) { const s = freeSpot('pong'); if (s) n.q.push(goSpot(n, s), act('pong', rand(16, 26), { note: 'Table tennis ගහනවා', lines: ['මගේ serve එක', 'නියමයි!'], every: 8 })); }
  else if (T === 'ops') { const s = freeSpot('rack'); if (s) n.q.push(goSpot(n, s), act('write', rand(9, 15), { note: 'Servers බලනවා', lines: CHAT.ops, now: 1 })); }
  else if (T === 'dev' || T === 'ux' || T === 'mkt' || T === 'train') { const s = freeSpot('board'); if (s) n.q.push(goSpot(n, s), act('write', rand(9, 14), { note: 'Board එකේ ලියනවා', lines: CHAT[T], now: 1 })); }
  deskWork(n, rand(28, 75));
}
function step(n, dt) {
  if (!n.cur) {
    if (!n.q.length) { plan(n); if (!n.q.length) { n.pose = 'idle'; return; } }
    n.cur = n.q.shift(); n.el0 = 0;
    const c = n.cur;
    if (c.mug !== undefined) { n.mug = c.mug; n.cur = null; return; }
    if (c.fn) { c.fn(); n.cur = null; return; }
    if (c.x !== undefined) {
      if (n.seat && n.seat === c.spot) { n.cur = null; return; }
      route(n, c); n.note = 'ඇවිදිනවා';
    } else { n.sayAt = c.now ? .6 : rand(3, c.every || 9); if (c.note) n.note = c.note; }
  }
  const c = n.cur;
  if (c.x !== undefined) {
    n.pose = 'walk';
    if (walk(n, dt)) { n.r = turn(n.r, c.r ?? n.r, 1); if (c.spot && c.spot.sit) { n.seat = c.spot; } n.pose = 'idle'; n.cur = null; }
    return;
  }
  n.pose = c.pose; n.el0 += dt;
  if (c.with) { const m = c.with; n.r = turn(n.r, Math.atan2(m.x - n.x, m.z - n.z), .1); }
  if (c.lines) { n.sayAt -= dt; if (n.sayAt <= 0) { const w = c.with && Math.random() < .45 && !c.with.path && !c.with.remote && c.with !== me ? c.with : n; say(w, pick(w === n ? c.lines : CHAT[w.p.team])); n.sayAt = (c.every || 99) * rand(.8, 1.3); } }
  if (c.until ? c.until() : n.el0 > c.dur) n.cur = null;
}
function route(n, c) {
  let sx = n.x, sz = n.z; n.path = [];
  if (n.seat) { const e = exitPoint(n.seat); n.path.push(e); [sx, sz] = e; if (n.seat !== c.spot && n.seat.by === n && n.seat !== n.p.spot) n.seat.by = null; n.seat = null; }
  if (c.raw) { n.path.push([c.x, c.z]); return; }
  const end = c.spot ? exitPoint(c.spot) : [c.x, c.z];
  n.path.push(...findPath(sx, sz, end[0], end[1]).slice(1)); if (c.spot) n.path.push([c.x, c.z]);
}
function walk(n, dt) {
  const t = n.path[0]; if (!t) { n.path = null; return true; }
  const dx = t[0] - n.x, dz = t[1] - n.z, d = Math.hypot(dx, dz), s = n.spd * dt;
  // wait briefly when the player stands in the way
  if (me && !me.seat && n.stuck < 1.6) { const px = me.x - n.x, pz = me.z - n.z, pd = Math.hypot(px, pz); if (pd < .6 && d > .1 && (px * dx + pz * dz) / (pd * d) > .5) { n.stuck += dt; n.pose = 'idle'; return false; } }
  if (n.stuck > 0) n.stuck = Math.max(0, n.stuck - dt * .3);
  if (d <= s) { n.x = t[0]; n.z = t[1]; n.path.shift(); } else { n.x += dx / d * s; n.z += dz / d * s; n.r = turn(n.r, Math.atan2(dx, dz), 1 - Math.exp(-dt * 9)); }
  n.phase += s * 4.6; if (!n.path.length) { n.path = null; return true; } return false;
}
function interrupt(n, steps) { if (n.p.spot && n.seat !== n.p.spot) release(n); n.cur = null; n.path = null; n.mug = false; n.q = steps; }

// ---- meetings and the client's visits ----
const M = { on: false, end: 0, next: 95, client: 14, visit: null };
let clock = 0;
function meeting(ids, dur, title) {
  const who = ids.map(i => byId[i].n).filter(n => n && n !== me && !n.remote), seats = SPOTS.filter(s => s.kind === 'meet' && !s.by).sort(() => Math.random() - .5);
  M.on = true; M.end = clock + dur + 14;
  who.slice(0, 6).forEach((n, i) => {
    if (!seats[i]) return; interrupt(n, []); n.q.push(goSpot(n, seats[i]), act(i === 0 ? 'talk' : 'listen', dur, { note: 'Meeting එකේ', until: () => clock > M.end, lines: n.p.team === 'client' ? CHAT.client : MEET, every: 13, now: i === 0 }));
  });
  toast(title);
}
function schedule() {
  if (M.on && clock > M.end) { M.on = false; M.next = clock + rand(70, 110); }
  const c = CLIENT.n;
  if (c && c !== me && !M.visit && clock > M.client) {
    M.visit = 'in'; c.cur = null; c.path = null; c.seat = null; c.hidden = false; c.x = OUTSIDE[0]; c.z = OUTSIDE[1]; c.r = PI;
    const front = SPOTS.find(s => s.kind === 'front'), rec = SPOTS.find(s => s.kind === 'recep'), w = freeSpot('wait'), host = [byId.chalani.n, byId.kanishka.n, byId.thilanka.n, ...chars].find(n => n !== me && n !== c && !n.remote);
    if (host && !rec.by) { interrupt(host, []); host.q.push(goSpot(host, rec), act('listen', 0, { note: 'Client ව පිළිගන්නවා', until: () => M.visit !== 'in' }), act('wave', 3)); }
    c.q = [{ x: DOOR[0], z: DOOR[1], raw: 1 }, goSpot(c, front), act('talk', 7, { note: 'Reception එකේ', lines: ['Hi! I have a meeting with the team.'], now: 1 }), { fn() { if (host && !host.remote && host !== me) say(host, 'ආයුබෝවන්! ටිකක් ඉඳගන්න.'); M.visit = 'wait'; } }, ...(w ? [goSpot(c, w)] : []), act('listen', 9, { note: 'බලාගෙන ඉන්නවා', until: () => !M.on && c.el0 > 9 }), {
      fn() { M.visit = 'meet'; meeting(['client', 'kanishka', 'wishwanath', 'kamal', 'thilanka'], 42, 'Client meeting එක පටන් ගන්නවා. Meeting room එකට එන්න!'); c.q.push(act('wave', 3, { lines: ['Thank you, see you soon!'], now: 1, note: 'යන්න හදනවා' }), { x: DOOR[0], z: DOOR[1] }, { x: OUTSIDE[0], z: OUTSIDE[1], raw: 1 }, { fn() { c.hidden = true; M.visit = null; M.client = clock + rand(70, 110); } }, act('idle', 1e9)); } }];
    toast('Client කෙනෙක් ආවා. Reception එකට ගිහින් පිළිගන්න.');
  }
  if (!M.on && clock > M.next && M.visit !== 'in' && M.visit !== 'wait') {
    const o = pick([['wishwanath', 'thilina', 'ramishka', 'sajana', 'ravindu', 'saman'], ['yashash', 'ranga', 'ranuka', 'wishwanath'], ['kamal', 'savinthi', 'kanishka', 'chalani'], ['lahiru', 'ransidu', 'nalin', 'supun', 'chandupa', 'duleesha', 'kaveesha', 'charuni']]);
    meeting(CLIENT.n === me || CLIENT.n.remote ? ['client', ...o] : o, 34, 'Team meeting එකක් පටන් ගන්නවා.');
  }
}

// ---- player ----
let me = null, playing = false, talking = null, finding = null, findT = 0, act1 = null, act2 = null;
const keys = {}, joy = { x: 0, y: 0 }, view = { yaw: .5, pitch: .62, dist: 9, x: 5, y: 1, z: 9 };
const met = new Set(), TODO = [['desk', 'ඔයාගේ තැනට ගිහින් වාඩි වෙන්න'], ['tea', 'තේ එකක් හදාගන්න'], ['talk', '3 දෙනෙක් එක්ක කතා කරන්න'], ['meet', 'Meeting එකකට වාඩි වෙන්න']];
const done = new Set();
function drawTodo() { $('todo').querySelector('ul').innerHTML = TODO.map(([k, t]) => `<li class="${done.has(k) ? 'ok' : ''}"><span>${t}${k === 'talk' ? ` (${Math.min(3, met.size)}/3)` : ''}</span></li>`).join(''); }
function finish(k) { if (done.has(k)) return; done.add(k); drawTodo(); if (done.size === TODO.length) toast('අදට ඔක්කොම ඉවරයි. නියමයි!'); }
let toastT = 0; function toast(t) { if (!playing) return; $('toast').textContent = t; $('toast').hidden = false; toastT = 5; }

const ring = new THREE.Mesh(new THREE.ConeGeometry(.2, .36, 4), new THREE.MeshBasicMaterial({ color: 0xe5484d })); ring.rotation.x = PI; ring.visible = false; scene.add(ring);

function retireClient(o) { o.hidden = true; release(o); o.seat = null; M.visit = null; M.client = clock + 25; o.q = [act('idle', 1e9)]; }
function choose(id) { // put the chosen person on show in reception
  const n = byId[id] && byId[id].n;
  if (me && me !== n) { const o = me; me = null; o.el.classList.remove('me'); o.cur = null; o.q = []; o.mug = false; if (o.p === CLIENT) retireClient(o); else { release(o); o.seat = null; sitAt(o, o.p.spot); } }
  if (!n || n === me || n.remote) return;
  release(n); if (n.p === CLIENT) M.visit = 'me'; me = n; n.q = []; n.cur = null; n.path = null; n.seat = null; n.hidden = false; n.mug = false; n.x = 5; n.z = 9; n.r = .35; n.pose = 'wave'; n.el.classList.add('me');
}
function enter() {
  if (!me) return; playing = true; $('start').hidden = true; $('hud').hidden = false; $('stick').hidden = !touch; $('help').hidden = touch; $('todo').open = innerWidth > 640;
  $('top').innerHTML = `${face(me.p)}<div><strong>${esc(me.p.name)}</strong><small>${esc(me.p.role)}</small></div>`;
  view.yaw = 0; view.pitch = .6; view.dist = 8; me.x = 5 + rand(-1.4, 1.4); me.r = PI; me.pose = 'idle'; done.clear(); met.clear();
  TODO[0][1] = me.p.spot ? 'ඔයාගේ තැනට ගිහින් වාඩි වෙන්න' : 'Waiting sofa එකේ වාඩි වෙන්න'; drawTodo();
  try { localStorage.setItem('zb-who', me.p.id); } catch { }
  $('c').focus(); toast(me.p.spot ? 'රතු ඊතලයෙන් පෙන්නන්නේ ඔයාගේ desk එක.' : 'Welcome to ZettaB!'); setTimeout(() => $('help').hidden = true, 14000);
}
function leave() { Carrom.shut(); playing = false; closeTalk(); closeChat(); Net.lobby().then(drawOnline); $('hud').hidden = true; $('start').hidden = false; $('list').hidden = true; if (me) { const id = me.p.id; const o = me; o.seat = null; release(o); me = null; choose(id); } $('name').focus(); }

function movePlayer(dt) {
  let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x, iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y;
  const l = Math.hypot(ix, iz); if (talking) { me.pose = me.seat ? 'listen' : 'talk'; if (l > .3) closeTalk(); else return; }
  if (l < .15) { me.pose = me.seat ? (me.seat.kind === 'desk' ? 'type' : me.seat.kind === 'carrom' ? 'play' : me.mug ? 'drink' : 'listen') : me.mug ? 'drink' : 'idle'; return; }
  if (me.seat) { const e = exitPoint(me.seat); me.seat.by = null; me.seat = null; me.x = e[0]; me.z = e[1]; }
  if (l > 1) { ix /= l; iz /= l; }
  const run = keys.ShiftLeft || keys.ShiftRight || Math.hypot(joy.x, joy.y) > .95, sp = (run ? 5 : 2.9) * dt, c = Math.cos(view.yaw), s = Math.sin(view.yaw);
  const dx = ix * c + iz * s, dz = -ix * s + iz * c; me.run = run;
  me.x += dx * sp; me.z += dz * sp; me.r = turn(me.r, Math.atan2(dx, dz), 1 - Math.exp(-dt * 12)); me.pose = 'walk'; me.phase += sp * (run ? 3.3 : 4.3) * Math.min(1, l);
  for (const n of chars) if (n !== me && !n.hidden) { const ax = me.x - n.x, az = me.z - n.z, d = Math.hypot(ax, az); if (d < .46 && d > .001) { me.x += ax / d * (.46 - d); me.z += az / d * (.46 - d); } }
  for (let k = 0; k < 2; k++) for (const b of BLOCKS) {
    const R = .24, qx = Math.max(b[0], Math.min(b[2], me.x)), qz = Math.max(b[1], Math.min(b[3], me.z)), ex = me.x - qx, ez = me.z - qz, d = Math.hypot(ex, ez);
    if (d >= R) continue;
    if (d > 1e-4) { me.x = qx + ex / d * R; me.z = qz + ez / d * R; }
    else { const o = [me.x - b[0], b[2] - me.x, me.z - b[1], b[3] - me.z], i = o.indexOf(Math.min(...o)); if (i === 0) me.x = b[0] - R; if (i === 1) me.x = b[2] + R; if (i === 2) me.z = b[1] - R; if (i === 3) me.z = b[3] + R; }
  }
  me.x = Math.max(-HX + .3, Math.min(HX - .3, me.x)); me.z = Math.max(-HZ + .3, Math.min(HZ - .3, me.z));
}
const SITNAME = { desk: 'වාඩි වෙන්න', meet: 'Meeting එකට වාඩි වෙන්න', lounge: 'Sofa එකේ වාඩි වෙන්න', wait: 'Sofa එකේ වාඩි වෙන්න', tea: 'මේසෙට වාඩි වෙන්න', carrom: 'Carrom ගහන්න' };
let actKey = '';
function findActions() {
  let n0 = null, nd = 1.75, s0 = null, sd = 1.15;
  if (!talking) {
    for (const n of chars) if (n !== me && !n.hidden) { const d = Math.hypot(n.x - me.x, n.z - me.z); if (d < nd) { nd = d; n0 = n; } }
    if (!me.seat) for (const s of SPOTS) if ((s.sit || s.kind === 'coffee') && !(s.by && s.by !== me && s.kind !== 'coffee' && (s.kind !== 'carrom' || s.by.remote)) && !(s.owner && s.owner !== me.p.id)) { const d = Math.hypot(s.x - me.x, s.z - me.z); if (d < sd) { sd = d; s0 = s; } }
  }
  act1 = n0; act2 = s0; const k = (n0 ? n0.p.id + !!n0.remote : '') + '|' + (s0 ? SPOTS.indexOf(s0) : '') + (me.seat ? 'u' : '') + (me.mug ? 'm' : '');
  if (k === actKey) return; actKey = k;
  const kb = x => touch ? '' : `<kbd>${x}</kbd>`;
  $('act').innerHTML = (n0 ? `<button id="aTalk">${kb('E')}${esc(n0.p.name.split(' ')[0])}${n0.remote ? 'ට message එකක්' : ' එක්ක කතා කරන්න'}</button>` : '') + (s0 ? `<button id="aUse">${kb('F')}${s0.kind === 'coffee' ? 'තේ හදාගන්න' : SITNAME[s0.kind]}</button>` : '') + (me.seat && me.seat.kind === 'carrom' ? '<button id="aCarrom">Board එක open කරන්න</button>' : '') + (me.seat && !talking ? `<button id="aUp">${kb('F')}නැගිටින්න</button>` : '');
}
$('act').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'aCarrom') { Carrom.lobby(); return; } b.id === 'aTalk' ? openTalk(act1) : use(); if (!chatOpen() && !Carrom.open) $('c').focus(); };
function use() {
  if (me.seat) { const e = exitPoint(me.seat); me.seat.by = null; me.seat = null; me.x = e[0]; me.z = e[1]; return; }
  const s = act2; if (!s) return;
  if (s.kind === 'coffee') { me.mug = true; me.r = s.r; finish('tea'); say(me, 'තේ එක නියමයි'); return; }
  clearSeat(s); sitAt(me, s); if (s.kind === 'carrom') { Carrom.lobby(); return; } if (s.kind === 'desk' || (s.kind === 'wait' && !me.p.spot)) finish('desk'); if (s.kind === 'meet') { if (M.on) finish('meet'); else toast('Meeting එකක් පටන් ගන්නකම් ඉන්න.'); }
}

// ---- conversation ----
function openTalk(n) {
  if (!n || talking) return; if (n.remote) { met.add(n.p.id); drawTodo(); if (met.size >= 3) finish('talk'); openChat(n); return; } talking = n; n.hold = true; met.add(n.p.id); drawTodo(); if (met.size >= 3) finish('talk');
  $('talk').hidden = false; $('act').hidden = $('stick').hidden = true; joy.x = joy.y = 0; line(HELLO[n.p.team]);
  const en = n.p.team === 'client', O = [[en ? 'What are you working on?' : 'මොනවද කරන්නේ?', () => line(DOING[n.p.team])]];
  if (!en) O.push(['තේ එකක් බොමුද?', () => {
    const t = freeSpot('tea'); if (!t || M.on && n.seat && n.seat.kind === 'meet') { line('දැන් බෑ, ටිකකින් යමු.'); return; }
    line('නියම අදහසක්! එහෙනම් pantry එකේදී හම්බවෙමු.'); interrupt(n, []); const c = freeSpot('coffee'); if (c) n.q.push(goSpot(n, c), act('write', 4, { note: 'තේ හදනවා' })); n.q.push({ mug: true }, goSpot(n, t), act('drink', 30, { note: 'තේ බොනවා', lines: TEA, every: 7 }), { mug: false }); setTimeout(closeTalk, 1700);
  }]);
  O.push([en ? 'Enjoy your visit!' : 'පස්සේ හම්බවෙමු', closeTalk]);
  $('opts').innerHTML = O.map((o, i) => `<button>${esc(o[0])}</button>`).join(''); [...$('opts').children].forEach((b, i) => b.onclick = O[i][1]); $('opts').firstChild.focus();
}
function line(t) { const p = talking.p; $('tw').innerHTML = `${face(p)}<div><strong>${esc(p.name)}</strong><small>${esc(p.role)}</small><p class="say">${esc(t)}</p></div>`; }
function closeTalk() { if (!talking) return; talking.hold = false; talking = null; $('talk').hidden = true; $('act').hidden = false; $('stick').hidden = !touch; actKey = ''; $('c').focus(); }

// ---- people list ----
function drawList() {
  $('list').innerHTML = chars.filter(n => n !== me).sort((a, b) => !!b.remote - !!a.remote).map(n => `<button data-id="${n.p.id}">${face(n.p)}<span><strong>${esc(n.p.name)}</strong><small class="${n.remote ? 'live' : ''}">${esc(n.remote ? 'Online' : n.hidden ? 'තාම ඇවිත් නෑ' : n.note || 'Office එකේ')}</small></span></button>`).join('');
}
$('bPeople').onclick = () => { const h = $('list').hidden = !$('list').hidden; $('bPeople').setAttribute('aria-expanded', !h); if (!h) drawList(); };
$('list').onclick = e => { const b = e.target.closest('button'); if (!b) return; const n = byId[b.dataset.id].n; $('list').hidden = true; $('bPeople').setAttribute('aria-expanded', false); $('c').focus(); if (n.hidden) { toast('Client තාම ඇවිත් නෑ.'); return; } if (finding) finding.el.classList.remove('find'); finding = n; findT = 20; n.el.classList.add('find'); toast(`${n.p.name.split(' ')[0]} ඉන්න තැන ඊතලයෙන් පෙන්නනවා.`); };
$('bSwap').onclick = leave;

// ---- input ----
addEventListener('keydown', e => {
  if (!playing || Carrom.open) return; if (e.code === 'Escape') { closeTalk(); closeChat(); $('list').hidden = true; return; }
  if (e.target.closest && e.target.closest('input')) return;
  if (e.target.closest && e.target.closest('button,select,summary') && /Enter|Space|Tab/.test(e.code)) return;
  keys[e.code] = true; if (/^Arrow|Space/.test(e.code)) e.preventDefault();
  if (e.repeat) return; if (e.code === 'Enter' && !talking) { e.preventDefault(); openChat(); return; } if (e.code === 'KeyE' && !talking) { e.preventDefault(); openTalk(act1); } if (e.code === 'KeyF' && !talking) use();
});
addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const ptr = new Map(); let pinch = 0;
$('c').addEventListener('pointerdown', e => { $('c').setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
$('c').addEventListener('pointermove', e => {
  const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) view.dist = Math.max(3, Math.min(20, view.dist * pinch / d)); pinch = d; return; }
  if (playing) { view.yaw -= dx * .006; view.pitch = Math.max(.16, Math.min(1.35, view.pitch + dy * .005)); }
});
for (const t of ['pointerup', 'pointercancel']) $('c').addEventListener(t, e => { ptr.delete(e.pointerId); pinch = 0; });
$('c').addEventListener('wheel', e => { e.preventDefault(); view.dist = Math.max(3, Math.min(20, view.dist * (1 + e.deltaY * .001))); }, { passive: false });
{ const st = $('stick'), kn = st.firstElementChild; let id = null; const mv = e => { if (e.pointerId !== id) return; const r = st.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; kn.style.transform = `translate(${x * 36}px,${y * 36}px)`; }, up = e => { if (e.pointerId === id) { id = null; joy.x = joy.y = 0; kn.style.transform = ''; } }; st.onpointerdown = e => { id = e.pointerId; st.setPointerCapture(id); mv(e); }; st.onpointermove = mv; st.onpointerup = st.onpointercancel = up; }
$('name').onchange = () => { showCard(); if (ready) choose($('name').value); };
// Take the character first; only then walk in. Without a connection the office still works alone.
$('start').onsubmit = async e => {
  e.preventDefault(); if (!me || joining) return; const id = me.p.id, b = $('enter'), was = b.textContent;
  joining = true; $('name').disabled = true; b.textContent = 'සම්බන්ධ වෙනවා…'; $('load').hidden = true; showCard();
  let r = await Net.join(id); for (let i = 0; r === 'taken' && i < 2 && sessionStorage.getItem('zb-mine') === id; i++) { await new Promise(f => setTimeout(f, 1500)); r = await Net.join(id); } // our own address can linger for a moment after a reload
  joining = false; $('name').disabled = false; b.textContent = was;
  if (r === 'taken') { kicked(); return; }
  sessionStorage.setItem('zb-mine', id); showCard(); enter(); drawOnline(); if (r === 'offline') toast('Online connect වෙන්න බැරි වුණා. දැනට තනියම ඉන්න පුළුවන්.');
};

// ---- loop ----
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75) * quality); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
const v = new V3(); let orbit = .6, listT = 0;
function tick(dt) {
  clock += dt; schedule();
  for (const n of chars) {
    if (n === me) { if (playing) movePlayer(dt); }
    else if (n.remote) follow(n, dt);
    else if (!n.hold) step(n, dt);
    else { n.pose = 'talk'; if (!n.seat) n.r = turn(n.r, Math.atan2(me.x - n.x, me.z - n.z), .15); }
    if (n.sayT > 0) { n.sayT -= dt; if (n.sayT <= 0) n.bub.hidden = true; }
    n.A.root.visible = !n.hidden; if (n.hidden) continue;
    n.A.root.position.set(n.x, 0, n.z); n.A.root.rotation.y = n.r;
    poseAvatar(n.A, n.pose, clock + n.t0, dt, { phase: n.phase, run: (n === me || n.remote) && n.run, sit: n.seat ? n.seat.sit : 0, mug: n.mug });
  }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').hidden = true;
  if (playing) {
    findActions(); if (!$('list').hidden && (listT += dt) > 2) { listT = 0; drawList(); }
    if (finding && ((findT -= dt) < 0 || finding.hidden)) { finding.el.classList.remove('find'); finding = null; }
    const g = finding || (!done.has('desk') && me.p.spot ? me.p.spot : null); ring.visible = !!g; if (g) { ring.position.set(g.x, (finding ? 2.75 : 1.9) + Math.sin(clock * 3) * .1, g.z); ring.rotation.y = clock * 1.5; }
  } else ring.visible = false;
  // camera
  const f = 1 - Math.exp(-dt * 7), wide = innerWidth > 640;
  let tx, ty, tz, yaw, pitch, dist, off = 0, offY = 0;
  if (playing) { tx = me.x; tz = me.z; ty = me.seat ? 1 : 1.25; yaw = view.yaw; pitch = view.pitch; dist = view.dist; }
  else if (me) { tx = me.x; tz = me.z; ty = .95; yaw = .45; pitch = .13; dist = wide ? 4 : 6; off = wide ? -.9 : 0; offY = wide ? 0 : -1.25; }
  else { if (!calm) orbit += dt * .05; tx = 0; tz = 0; ty = 0; yaw = orbit; pitch = .72; dist = wide ? 34 : 46; off = wide ? -5 : 0; offY = wide ? 0 : -7; }
  const C = tick.c || (tick.c = { tx, ty, tz, yaw, pitch, dist, off, offY }); const T = { tx, ty, tz, pitch, dist, off, offY };
  for (const k in T) C[k] += (T[k] - C[k]) * (playing || me ? f : 1); C.yaw = playing && Math.abs(turn(C.yaw, yaw, 1) - C.yaw) < .4 ? yaw : turn(C.yaw, yaw, f);
  const cp = Math.cos(C.pitch), rx = Math.cos(C.yaw), rz = -Math.sin(C.yaw), lx = C.tx + rx * C.off, lz = C.tz + rz * C.off, ly = C.ty + C.offY;
  cam.position.set(lx + Math.sin(C.yaw) * cp * C.dist, Math.max(.35, ly + Math.sin(C.pitch) * C.dist), lz + Math.cos(C.yaw) * cp * C.dist); cam.lookAt(lx, ly, lz);
  // name labels
  const W = innerWidth, Hh = innerHeight;
  for (const n of chars) {
    const d = me ? Math.hypot(n.x - me.x, n.z - me.z) : 99; let on = playing && !n.hidden && (d < 11 || n === finding) && !(n === me && n.bub.hidden && view.dist < 5);
    if (on) { v.set(n.x, (n.seat ? 1.62 : 1.92), n.z).project(cam); on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.2; }
    n.el.style.display = on ? '' : 'none'; if (on) { n.el.style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(1)}px,${((1 - v.y) / 2 * Hh).toFixed(1)}px) translate(-50%,-100%)`; n.el.style.zIndex = 1000 - v.z * 900 | 0; }
  }
}
// Slow machines get a lower resolution and shadows that refresh less often
let last = 0, quality = 1, slow = 0, frames = 0, shadowEvery = 2;
function loop(t) {
  requestAnimationFrame(loop); const gap = t - last, dt = Math.min(.1, gap / 1000 || 0); last = t; frames++;
  if (frames > 20 && gap < 400 && !document.hidden) { slow += ((gap > 26 ? 1 : 0) - slow) * .04; if (slow > .6 && quality > .5) { quality = Math.max(.5, quality - .17); shadowEvery = Math.min(6, shadowEvery + 1); slow = 0; frames = 0; resize(); } }
  tick(dt); if (frames % shadowEvery === 0) renderer.shadowMap.needsUpdate = true; if (!Carrom.open || frames % 12 === 0) renderer.render(scene, cam);
}

function boot() {
  try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true }); } catch { $('load').textContent = 'මේ browser එකේ 3D (WebGL) වැඩ කරන්නේ නෑ. වෙන browser එකකින් බලන්න.'; return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  scene.add(new THREE.HemisphereLight(0xe6f2ff, 0xc2a07c, 1.9));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(14, 26, 17); sun.castShadow = true; const s = sun.shadow; s.mapSize.set(2048, 2048); Object.assign(s.camera, { left: -26, right: 26, top: 22, bottom: -22, near: 1, far: 70 }); s.bias = -.0004; s.normalBias = .03; scene.add(sun);
  buildWorld(scene); buildGrid();
  for (const p of ALL) { const n = makeChar(p); if (p === CLIENT) { n.hidden = true; n.q = [act('idle', 1e9)]; } else { sitAt(n, p.spot); n.q = [act('type', rand(4, 60), { note: 'Desk එකේ වැඩ', lines: CHAT[p.team], every: 16 })]; } }
  addEventListener('resize', resize); resize(); ready = true; $('load').hidden = true;
  let id = $('name').value; const hot = window.claude?.hot, d = hot?.data;
  if (!id && d?.id) id = d.id; if (!id) try { id = localStorage.getItem('zb-who') || ''; } catch { }
  if (byId[id]) { $('name').value = id; choose(id); if (d?.playing) { enter(); me.x = d.x; me.z = d.z; } }
  showCard(); hot?.snapshot?.(() => ({ id: me?.p.id, playing, x: me?.x, z: me?.z }));
  requestAnimationFrame(loop); goOnline();
}
// Let the page paint first, and wait for the brand font used on carpets and the logo wall
requestAnimationFrame(() => setTimeout(() => Promise.race([document.fonts.load('700 40px Manrope').then(() => document.fonts.load('800 40px Manrope')), new Promise(r => setTimeout(r, 1500))]).catch(() => { }).then(boot), 30));
