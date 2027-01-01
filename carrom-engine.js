// Carrom physics, rules and computer player. No page code here. Lengths are in cm, like a real 74 cm board.
// Both players run the same fixed steps with only + - * / and sqrt, so one shot gives the same result on both screens.
const CR = (() => {
  const SIZE = 74, COIN = 1.6, STRIKER = 2.06, POCKET = 2.9, PIN = 2.5, BASE = 11.4, X0 = 14.5, X1 = 59.5, DT = 1 / 240, DRAG = 135, VMAX = 340;
  const POCKETS = [[PIN, PIN], [SIZE - PIN, PIN], [PIN, SIZE - PIN], [SIZE - PIN, SIZE - PIN]];
  const baseY = p => p ? BASE : SIZE - BASE;   // player 0 sits at the bottom, player 1 at the top
  const body = (t, x, y) => ({ t, x, y, vx: 0, vy: 0, r: t === 3 ? STRIKER : COIN, m: t === 3 ? 2.7 : 1, on: true }); // t: 0 white, 1 black, 2 queen, 3 striker

  function create() {
    const c = [body(2, 37, 37)], d = COIN * 2 + .03, h = Math.sqrt(3) / 2, hex = [[1, 0], [.5, h], [-.5, h], [-1, 0], [-.5, -h], [.5, -h]];
    hex.forEach(([x, y], i) => c.push(body(i % 2, 37 + x * d, 37 + y * d)));
    hex.forEach(([x, y], i) => { const n = hex[(i + 1) % 6]; c.push(body(0, 37 + 2 * x * d, 37 + 2 * y * d), body(1, 37 + (x + n[0]) * d, 37 + (y + n[1]) * d)); });
    return { c, turn: 0, owner: null, pend: null, win: null, n: 0 };
  }
  const left = (g, p) => g.c.filter(c => c.t === p && c.on).length;
  const clear = (g, x, y, r) => g.c.every(c => { if (!c.on) return true; const dx = c.x - x, dy = c.y - y, s = c.r + r; return dx * dx + dy * dy >= s * s; });

  // One step. Calls hit(speed) on contact and potted(body) when something falls in.
  function step(b, hit, potted) {
    let busy = false;
    for (const a of b) {
      if (!a.on) continue; const v = Math.sqrt(a.vx * a.vx + a.vy * a.vy); if (!v) continue;
      const w = v - DRAG * DT; if (w <= 0) { a.vx = a.vy = 0; continue; }
      busy = true; a.vx *= w / v; a.vy *= w / v; a.x += a.vx * DT; a.y += a.vy * DT;
      for (const [px, py] of POCKETS) { const dx = a.x - px, dy = a.y - py; if (dx * dx + dy * dy < POCKET * POCKET * .78) { a.on = false; a.px = px; a.py = py; if (potted) potted(a); break; } }
      if (!a.on) continue;
      if (a.x < a.r) { a.x = a.r; a.vx = -a.vx * .78; if (hit) hit(Math.abs(a.vx), 1); } else if (a.x > SIZE - a.r) { a.x = SIZE - a.r; a.vx = -a.vx * .78; if (hit) hit(Math.abs(a.vx), 1); }
      if (a.y < a.r) { a.y = a.r; a.vy = -a.vy * .78; if (hit) hit(Math.abs(a.vy), 1); } else if (a.y > SIZE - a.r) { a.y = SIZE - a.r; a.vy = -a.vy * .78; if (hit) hit(Math.abs(a.vy), 1); }
    }
    if (busy) for (let i = 0; i < b.length; i++) {
      const p = b[i]; if (!p.on) continue;
      for (let j = i + 1; j < b.length; j++) {
        const q = b[j]; if (!q.on || !(p.vx || p.vy || q.vx || q.vy)) continue;
        const dx = q.x - p.x, dy = q.y - p.y, s = p.r + q.r, d2 = dx * dx + dy * dy; if (d2 >= s * s || !d2) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, M = p.m + q.m, o = s - d;
        p.x -= nx * o * q.m / M; p.y -= ny * o * q.m / M; q.x += nx * o * p.m / M; q.y += ny * o * p.m / M;
        const rv = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny; if (rv <= 0) continue;
        const k = 1.9 * rv / M; p.vx -= k * q.m * nx; p.vy -= k * q.m * ny; q.vx += k * p.m * nx; q.vy += k * p.m * ny; if (hit) hit(rv, 0);
      }
    }
    return busy;
  }

  function spotFor(g) { // free place nearest the centre
    for (let r = 0; r < 30; r += .8) for (let i = 0; i < (r ? 16 : 1); i++) { const a = i * PI / 8, x = 37 + Math.cos(a) * r, y = 37 + Math.sin(a) * r; if (clear(g, x, y, COIN)) return [x, y]; }
    return [37, 37];
  }
  function putBack(g, t, n) { let k = 0; for (const c of g.c) if (k < n && c.t === t && !c.on) { const [x, y] = spotFor(g); Object.assign(c, { x, y, vx: 0, vy: 0, on: true }); k++; } return k; }

  // Apply the rules once everything has stopped. Returns what to tell the players.
  function judge(g, pots, foul) {
    const p = g.turn, own = pots.filter(t => t === p).length, queen = pots.includes(2); let keep = false, note = '';
    if (foul) {
      note = 'foul'; putBack(g, p, own + 1); if (queen || g.pend !== null) { putBack(g, 2, 1); g.pend = null; }
    } else {
      if (queen || g.pend === p) {
        if (own) { g.owner = p; g.pend = null; note = 'covered'; }
        else if (queen) { g.pend = p; keep = true; note = 'cover'; }
        else { putBack(g, 2, 1); g.pend = null; note = 'uncovered'; }
      }
      if (own) keep = true;
    }
    for (const q of [0, 1]) if (!left(g, q) && g.owner === null) { putBack(g, q, 1); if (q === p) { keep = false; note = 'queenfirst'; } } // the queen must go before the last coin
    if (g.owner !== null) g.win = !left(g, p) ? p : !left(g, 1 - p) ? 1 - p : null;
    if (!keep) g.turn = 1 - p; g.n++; return note;
  }

  const shoot = (g, x, vx, vy) => { const s = body(3, x, baseY(g.turn)); s.vx = vx; s.vy = vy; return [...g.c, s]; };
  const copy = g => ({ ...g, c: g.c.map(c => ({ ...c })) });
  function okShot(g, x, vx, vy) { // refuse shots that the rules do not allow, whoever sends them
    if (![x, vx, vy].every(Number.isFinite) || x < X0 - .01 || x > X1 + .01 || vx * vx + vy * vy > VMAX * VMAX * 1.01) return false;
    return (g.turn ? vy > 0 : vy < 0) && clear(g, x, baseY(g.turn), STRIKER - .02);
  }
  function legalX(g, x) { // nearest free place on the base line
    for (let d = 0; d < 46; d += .25) for (const e of [x + d, x - d]) if (e >= X0 && e <= X1 && clear(g, e, baseY(g.turn), STRIKER)) return e; return x;
  }

  // ---- computer ----
  function* think(g, skill = 1) {
    const p = g.turn, by = baseY(p), list = [], my = left(g, p), targets = g.c.filter(c => c.on && (c.t === p && (my > 1 || g.owner !== null || g.pend === p) || c.t === 2));
    for (const c of targets) for (const [px, py] of POCKETS) {
      const dx = px - c.x, dy = py - c.y, d = Math.sqrt(dx * dx + dy * dy), gx = c.x - dx / d * (COIN + STRIKER), gy = c.y - dy / d * (COIN + STRIKER);
      for (let x = X0; x <= X1; x += 3.75) {
        const ex = gx - x, ey = gy - by, e = Math.sqrt(ex * ex + ey * ey), cut = (ex * dx + ey * dy) / (e * d); if ((p ? ey : -ey) < 1 || cut < .3 || !clear(g, x, by, STRIKER)) continue;
        list.push({ x, ux: ex / e, uy: ey / e, v: Math.min(VMAX, Math.sqrt(2 * DRAG * (e + d / (cut * cut) * 1.3)) * 1.25 + 30), s: cut * 40 - d * .3 - e * .1 });
      }
    }
    list.sort((a, b) => b.s - a.s); list.length = Math.min(list.length, 45);
    for (let i = 0; i < 14; i++) { const x = legalX(g, X0 + Math.random() * 45), tx = 20 + Math.random() * 34 - x, ty = 37 - by, e = Math.sqrt(tx * tx + ty * ty); list.push({ x, ux: tx / e, uy: ty / e, v: 200 + Math.random() * 140 }); }
    let best = null, bs = -1e9;
    for (const s of list) {
      const w = copy(g), b = shoot(w, s.x, s.ux * s.v, s.uy * s.v), pots = []; let foul = false, n = 0;
      while (n++ < 2400 && step(b, null, a => a.t === 3 ? foul = true : pots.push(a.t)));
      const sc = pots.reduce((k, t) => k + (t === p ? 10 : t === 2 ? 9 : -8), 0) - (foul ? 16 : 0) + Math.random(); if (sc > bs) { bs = sc; best = s; } yield;
    }
    const a = (Math.random() + Math.random() - 1) * .03 * skill, v = Math.min(VMAX, best.v * (1 + (Math.random() - .5) * .08 * skill)), cs = Math.cos(a), sn = Math.sin(a);
    return { x: best.x, vx: (best.ux * cs - best.uy * sn) * v, vy: (best.ux * sn + best.uy * cs) * v };
  }

  const pack = g => [g.c.map(c => c.on ? [+c.x.toFixed(3), +c.y.toFixed(3)] : 0), g.turn, g.owner, g.pend, g.win, g.n];
  function unpack(g, a) { // take the shooter's final position; false if it makes no sense
    const who = v => v === null || v === 0 || v === 1; if (!Array.isArray(a) || !Array.isArray(a[0]) || a[0].length !== g.c.length || !(a[1] === 0 || a[1] === 1) || !who(a[2]) || !who(a[3]) || !who(a[4]) || !Number.isInteger(a[5])) return false;
    if (!a[0].every(c => c === 0 || Array.isArray(c) && c.length === 2 && c.every(v => Number.isFinite(v) && v >= 0 && v <= SIZE))) return false;
    a[0].forEach((c, i) => { const b = g.c[i]; b.vx = b.vy = 0; b.on = c !== 0; if (c) { b.x = c[0]; b.y = c[1]; } }); [, g.turn, g.owner, g.pend, g.win, g.n] = a; return true;
  }
  return { SIZE, COIN, STRIKER, POCKET, POCKETS, X0, X1, DT, VMAX, baseY, create, left, clear, step, judge, shoot, okShot, legalX, think, pack, unpack, copy };
})();
