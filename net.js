// Online play without a server of our own. Browsers talk straight to each other (WebRTC, through PeerJS).
// Everyone's address is their character's id. The PeerJS broker gives an address to one browser at a time,
// and that is what stops two people from using the same character.
// One player also answers at the "hub" address with the list of who is here. If that player leaves, another takes it over.
// Messages: ['s', x, z, r, pose, seat, mug, run] state, ['r', {id: state}] who is here (from the hub), ['c', text] chat, ['g', ...] carrom, ['b'] bye, ['h'] still here.
const Net = (() => {
  const ROOM = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'zettab-office-dev-' : 'zettab-office-', HUB = ROOM + 'hub';
  const BEAT = 4000, QUIET = 45000, GRACE = 5000, RETRY = 15000, SETTLE = 9000, PACE = 350, MAXTEXT = 300;
  const charOf = a => { const k = String(a).startsWith(ROOM) ? a.slice(ROOM.length) : ''; return Object.hasOwn(byId, k) ? k : null; };
  const conns = new Set(), guests = new Set(), pending = new Map(), dialed = new Map(), firstSeen = new Map(), online = new Set(), leaving = new Map(), last = new Map();
  let on = {}, peer = null, hub = null, hubLink = null, ready = false, readyAt = 0, want = null, active = false, tried = 0, lastBeat = 0, lastRoll = 0, lastDial = 0, seekAt = 0, sent = '', queue = [];

  const send = (c, m) => { if (c && c.open) try { c.send(m); } catch { } };
  const linked = k => { for (const c of conns) if (c.who === k && c.open) return c; return null; };
  const isState = d => Array.isArray(d) && d[0] === 's' && [d[1], d[2], d[3], d[5]].every(Number.isFinite);
  function here(k, later) { clearTimeout(leaving.get(k)); leaving.delete(k); if (!online.has(k)) { online.add(k); on.join(k, later); } }
  function gone(k) { clearTimeout(leaving.get(k)); leaving.delete(k); last.delete(k); firstSeen.delete(k); if (online.delete(k)) on.left(k); }
  function goneSoon(k, ms) { if (online.has(k) && !leaving.has(k)) leaving.set(k, setTimeout(gone, ms, k)); }
  function moved(k, d) { last.set(k, d.slice(0, 8)); on.move(k, d); }

  function shut() {
    const p = peer, h = hub; peer = hub = hubLink = null; ready = false; for (const c of conns) send(c, ['b']);
    for (const m of [conns, guests, pending, dialed, firstSeen]) m.clear(); queue = []; sent = ''; for (const k of online) goneSoon(k, GRACE * 2);
    if (h) h.destroy(); if (p) p.destroy();
  }

  // ---- links between players ----
  function lose(c) { if (pending.get(c.who) === c) pending.delete(c.who); if (conns.delete(c) && !linked(c.who)) goneSoon(c.who, GRACE); }
  function wire(c, inbound) {
    const p = peer; c.who = charOf(c.peer); if (!c.who) { c.on('open', () => c.close()); return; }
    c.on('open', () => {
      if (p !== peer) { c.close(); return; }
      if (pending.get(c.who) === c) pending.delete(c.who);
      c.seen = Date.now(); c.talk = []; conns.add(c); here(c.who, inbound && Date.now() - readyAt > 3000); send(c, on.state());
    });
    c.on('data', d => {
      if (p !== peer) return; c.seen = Date.now(); if (!Array.isArray(d)) return;
      if (isState(d)) moved(c.who, d);
      else if (d[0] === 'g') on.game(c.who, d.slice(1));
      else if (d[0] === 'b') { conns.delete(c); c.close(); if (!linked(c.who)) gone(c.who); }
      else if (d[0] === 'c' && typeof d[1] === 'string') {
        const now = Date.now(); c.talk = c.talk.filter(t => now - t < 10000); if (c.talk.length >= 10) return; c.talk.push(now);
        const t = d[1].trim().slice(0, MAXTEXT); if (t) on.chat(c.who, t);
      }
    });
    c.on('close', () => lose(c)); c.on('error', () => lose(c));
  }
  function dial(k) {
    if (!ready || peer.disconnected || k === want || linked(k) || pending.has(k)) return;
    dialed.set(k, Date.now()); const c = peer.connect(ROOM + k, { serialization: 'json', reliable: true }); if (!c) return;
    c.at = Date.now(); pending.set(k, c); wire(c, false);
  }

  // ---- hub: who is here ----
  function roll() { const o = {}; for (const k of online) if (last.has(k)) o[k] = last.get(k); for (const g of guests) { const k = charOf(g.peer); if (k && g.open && !o[k]) o[k] = 0; } if (want) o[want] = on.state(); return ['r', o]; }
  function seek() {
    if (!ready || peer.disconnected || hub || hubLink) return; const p = peer, c = hubLink = peer.connect(HUB, { serialization: 'json', reliable: true });
    if (!c) { hubLink = null; return; } c.at = c.seen = Date.now();
    const end = () => { if (hubLink !== c) return; hubLink = null; seekAt = Date.now() + 500 + Math.random() * 2500; if (!want) for (const k of online) goneSoon(k, GRACE * 2); };
    c.on('open', () => { if (p !== peer) c.close(); }); c.on('close', end); c.on('error', end);
    c.on('data', d => {
      if (p !== peer || !Array.isArray(d) || d[0] !== 'r' || !d[1] || typeof d[1] !== 'object') return; c.seen = Date.now(); const ids = Object.keys(d[1]).filter(k => Object.hasOwn(byId, k));
      if (!want) { for (const k of ids) { here(k, false); if (isState(d[1][k])) moved(k, d[1][k]); } for (const k of [...online]) if (!ids.includes(k)) gone(k); return; }
      for (const k of firstSeen.keys()) if (!ids.includes(k)) firstSeen.delete(k);
      const now = Date.now();
      for (const k of ids) {
        if (k === want || linked(k) || pending.has(k) || queue.includes(k)) continue; if (!firstSeen.has(k)) firstSeen.set(k, now);
        // The newcomer calls the others. People already here only call when that did not work.
        if ((now - readyAt < SETTLE || now - firstSeen.get(k) > SETTLE) && now - (dialed.get(k) || 0) > RETRY) queue.push(k);
      }
    });
  }
  function takeHub() {
    if (hub || !want || !ready) return; const p = peer, h = hub = new Peer(HUB, { debug: 0 });
    h.on('open', () => { if (p !== peer) h.destroy(); });
    h.on('connection', g => { g.on('open', () => { guests.add(g); g.seen = Date.now(); send(g, roll()); }); g.on('data', () => g.seen = Date.now()); g.on('close', () => guests.delete(g)); g.on('error', () => guests.delete(g)); });
    h.on('error', e => { if (hub === h && !h.open && e.type !== 'peer-unavailable') { hub = null; guests.clear(); h.destroy(); seekAt = Date.now() + 400 + Math.random() * 1500; } });
  }

  // Resolves to 'ok', 'taken' or 'offline'
  function open() {
    shut(); active = true; tried = Date.now(); if (!window.Peer) return Promise.resolve('offline');
    const p = peer = new Peer(want ? ROOM + want : undefined, { debug: 0 });
    return new Promise(done => {
      const fail = r => { clearTimeout(t); if (p === peer) shut(); else p.destroy(); done(r); };
      const t = setTimeout(fail, 9000, 'offline');
      p.on('open', () => { if (p !== peer || ready) return; clearTimeout(t); ready = true; readyAt = Date.now(); seekAt = 0; seek(); done('ok'); });
      p.on('connection', c => { if (p === peer) wire(c, true); });
      p.on('error', e => {
        if (p !== peer) return;
        if (e.type === 'peer-unavailable') {
          const a = String(e.message).split(' ').pop();
          if (a === HUB) { const c = hubLink; hubLink = null; if (c) c.close(); seekAt = Date.now() + 8000; if (want) takeHub(); else for (const k of [...online]) gone(k); }
          else { const c = pending.get(charOf(a)); if (c) { pending.delete(c.who); c.close(); } }
        } else if (e.type === 'unavailable-id') { const was = ready; fail('taken'); if (was) on.kicked(); }
        else if (!ready) fail('offline');
      });
    });
  }
  async function join(k) { want = k; const r = await open(); if (r === 'taken') want = null; return r; }
  function lobby() { want = null; return open(); }
  function chat(text) { for (const k of online) send(linked(k), ['c', text]); }

  const to = (k, d) => send(linked(k), d);

  setInterval(() => {
    const now = Date.now(), beat = now - lastBeat > BEAT; if (beat) lastBeat = now;
    if (want && ready) {
      const s = on.state(), j = JSON.stringify(s); if (beat || j !== sent) { sent = j; for (const k of online) send(linked(k), s); }
      if (guests.size && now - lastRoll > 1000) { lastRoll = now; const r = roll(); for (const g of guests) send(g, r); }
      if (queue.length && now - lastDial > PACE) { lastDial = now; dial(queue.shift()); } // the broker drops anyone who calls too fast
    }
    if (ready && !hub && !hubLink && now > seekAt) { seekAt = now + 8000; seek(); }
    if (!beat || !active) return;
    for (const c of [...conns]) if (now - c.seen > QUIET) { c.close(); lose(c); }
    for (const g of [...guests]) if (now - g.seen > QUIET) { guests.delete(g); g.close(); }
    for (const [k, c] of [...pending]) if (now - c.at > 20000) { pending.delete(k); c.close(); }
    if (hubLink) { const c = hubLink; if (now - c.seen > (c.open ? QUIET / 2 : 15000)) { c.close(); if (hubLink === c) { hubLink = null; seekAt = now + Math.random() * 3000; } } else send(c, ['h']); }
    if (hub && hub.disconnected && !hub.destroyed) hub.reconnect();
    if (ready && peer.disconnected && !peer.destroyed) peer.reconnect();
    else if ((!peer || peer.destroyed) && now - tried > RETRY) { const k = want; open().then(r => { if (r === 'taken' && k && k === want) { want = null; on.kicked(); } }); }
    on.beat();
  }, 100);
  addEventListener('pagehide', () => { if (active) shut(); });
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  return { join, lobby, chat, to, online, MAXTEXT, get ready() { return ready; }, get info() { return { hub: !!hub, hubLink: !!(hubLink && hubLink.open), links: [...conns].map(c => c.who), guests: guests.size, want }; }, start(h) { on = h; return lobby(); } };
})();
