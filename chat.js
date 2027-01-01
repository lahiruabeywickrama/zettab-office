// Online colleagues and the office chat. Chat lives only in this browser and each line is dropped after 250 minutes.
const KEEP = 250 * 60000, POSES = ['idle', 'walk', 'type', 'talk', 'listen', 'drink', 'wave', 'play', 'pong', 'write'];
const first = p => p.name.split(' ')[0];
let chatLog = [], unread = 0;
const chatOpen = () => !$('chat').hidden;
function loadChat() { try { const a = JSON.parse(localStorage.getItem('zb-chat') || '[]'); chatLog = Array.isArray(a) ? a.filter(m => m && Object.hasOwn(byId, m.k) && Number.isFinite(m.at)) : []; } catch { chatLog = []; } }
function saveChat() { const n = chatLog.length, t = Date.now(); chatLog = chatLog.filter(m => t - m.at < KEEP).slice(-300); try { localStorage.setItem('zb-chat', JSON.stringify(chatLog)); } catch { } return n !== chatLog.length; }
function drawChat() {
  const b = $('msgs'), end = b.scrollHeight - b.scrollTop - b.clientHeight < 60, hm = at => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  b.innerHTML = chatLog.map(m => m.ev ? `<li class="ev">${esc(first(byId[m.k]))} ${m.ev === 'in' ? 'ආවා' : 'ගියා'} · ${hm(m.at)}</li>` : `<li class="${m.me ? 'mine' : ''}"><small>${esc(first(byId[m.k]))} · ${hm(m.at)}</small><span>${esc(m.t)}</span></li>`).join('') || '<li class="ev">තාම messages නෑ. Online ඉන්න හැමෝටම මෙතනින් message එකක් යවන්න පුළුවන්.</li>';
  if (end) b.scrollTop = b.scrollHeight;
}
function addChat(m) { chatLog.push({ at: Date.now(), ...m }); saveChat(); if (chatOpen()) drawChat(); }
function drawOnline() {
  const n = Net.online.size, live = Net.ready;
  $('net').textContent = live ? (n ? `දැන් online ඉන්නේ: ${[...Net.online].map(k => first(byId[k])).join(', ')}` : 'දැන් online කවුරුත් නෑ.') : 'Online connect වෙන්න හදනවා…';
  $('chatWho').textContent = live ? (n ? `ඔයයි තව ${n} දෙනෙකුයි online` : 'දැන් online ඉන්නේ ඔයා විතරයි') : 'Connection එක නෑ. ආයෙ හදනවා…';
  $('dot').className = live ? 'up' : ''; $('unread').hidden = !unread; $('unread').textContent = unread > 9 ? '9+' : unread;
  document.title = (unread ? `(${unread}) ` : '') + 'ZettaB office';
  for (const o of $('name').options) if (o.value) { const t = Net.online.has(o.value), s = byId[o.value].name + (t ? ' (දැන් ඉන්නවා)' : ''); if (o.disabled !== t) o.disabled = t; if (o.textContent !== s) o.textContent = s; }
}
function openChat(to) {
  $('chat').hidden = false; document.body.classList.add('chatting'); $('bChat').setAttribute('aria-expanded', true); unread = 0; $('list').hidden = true; for (const k in keys) keys[k] = false; joy.x = joy.y = 0;
  drawChat(); $('msgs').scrollTop = 1e6; drawOnline(); if (to && !$('say').value) $('say').value = `@${first(to.p)} `; $('say').focus();
}
function closeChat() { if (!chatOpen()) return; $('chat').hidden = true; document.body.classList.remove('chatting'); $('bChat').setAttribute('aria-expanded', false); $('c').focus(); }
$('bChat').onclick = () => chatOpen() ? closeChat() : openChat(); $('chatX').onclick = closeChat;
$('say').maxLength = Net.MAXTEXT;
$('chatForm').onsubmit = e => {
  e.preventDefault(); const t = $('say').value.trim(); if (!t || !me) return; $('say').value = '';
  const n = Net.online.size; Net.chat(t); addChat({ k: me.p.id, t, me: 1 }); say(me, short(t), 6); $('msgs').scrollTop = 1e6;
  if (!n) toast('දැන් online කවුරුත් නෑ. ඒ නිසා මේක කාටවත් යන්නේ නෑ.');
};
const short = t => t.length > 110 ? t.slice(0, 108) + '…' : t;

// ---- people who are really here ----
function takeOver(n) {
  if (n.remote) return; if (talking === n) closeTalk();
  if (n === me) { if (playing) return; choose(''); $('name').value = ''; $('load').hidden = false; $('load').textContent = `${first(n.p)} විදියට දැන් වෙන කෙනෙක් ඉන්නවා. වෙන නමක් තෝරන්න.`; }
  const sat = n.seat; release(n); n.q = []; n.cur = null; n.path = null; n.mug = false; n.seat = null; n.note = 'Online'; n.bub.hidden = true;
  if (sat) n.seat = sat;
  if (n.p === CLIENT) { M.visit = 'live'; if (n.hidden) { n.hidden = false; n.x = DOOR[0]; n.z = DOOR[1] - 1; } }
  n.remote = { x: n.x, z: n.z, r: n.r, pose: n.pose === 'walk' ? 'idle' : n.pose, seat: sat ? SPOTS.indexOf(sat) : -1, run: false, fresh: true }; n.el.classList.add('live'); showCard();
}
function handBack(n) { // the person left, so the computer plays them again
  if (!n.remote) return; n.remote = null; n.el.classList.remove('live'); n.mug = false; n.run = false; n.pose = 'idle'; n.note = ''; n.cur = null; n.path = null; n.q = [];
  if (n.p === CLIENT) retireClient(n); else if (n.seat !== n.p.spot) deskWork(n, rand(28, 75)); else { release(n); n.q.push(act('type', rand(20, 60), { note: 'Desk එකේ වැඩ', lines: CHAT[n.p.team], every: 16 })); }
  showCard();
}
function follow(n, dt) {
  const g = n.remote, d = Math.hypot(g.x - n.x, g.z - n.z), f = d > 4 || g.fresh ? 1 : 1 - Math.exp(-dt * 11); g.fresh = false;
  const ox = n.x, oz = n.z; n.x += (g.x - n.x) * f; n.z += (g.z - n.z) * f; n.r = turn(n.r, g.r, 1 - Math.exp(-dt * 12)); n.run = g.run;
  const s = SPOTS[g.seat] || null; if (s !== n.seat) { if (n.seat && n.seat.by === n) n.seat.by = null; n.seat = s; }
  if (s && s.by !== n) { const o = s.by; s.by = n; if (o && o !== me && !o.remote) { o.q = []; o.cur = null; o.path = null; o.mug = false; } }
  const m = Math.hypot(n.x - ox, n.z - oz); n.pose = g.pose === 'walk' || (!s && m > dt * .6) ? 'walk' : g.pose; if (f < 1) n.phase += m * (g.run ? 3.3 : 4.3);
}
const myState = () => me ? ['s', +me.x.toFixed(2), +me.z.toFixed(2), +(me.r % (2 * PI)).toFixed(2), me.pose, me.seat ? SPOTS.indexOf(me.seat) : -1, me.mug ? 1 : 0, me.run ? 1 : 0] : ['h'];
function kicked() { if (playing) leave(); else Net.lobby(); $('name').value = ''; choose(''); showCard(); $('load').hidden = false; $('load').textContent = 'මේ character එක දැන් වෙන browser එකක පාවිච්චි වෙනවා. වෙන නමක් තෝරන්න.'; }
function goOnline() {
  loadChat(); saveChat();
  Net.start({
    state: myState, kicked,
    join(k, later) { const n = byId[k].n; takeOver(n); if (later && playing) { addChat({ k, ev: 'in' }); toast(`${first(n.p)} online ආවා.`); } drawOnline(); },
    left(k) { const n = byId[k].n; Carrom.left(k); handBack(n); if (playing) addChat({ k, ev: 'out' }); drawOnline(); },
    move(k, d) { const g = byId[k].n.remote; if (!g) return; g.x = Math.max(-HX, Math.min(HX, d[1])); g.z = Math.max(-HZ, Math.min(HZ, d[2])); g.r = d[3]; g.pose = POSES.includes(d[4]) ? d[4] : 'idle'; g.seat = Number.isInteger(d[5]) ? d[5] : -1; byId[k].n.mug = !!d[6]; g.run = !!d[7]; },
    game(k, d) { Carrom.got(k, d); },
    chat(k, t) { addChat({ k, t }); say(byId[k].n, short(t), 7); if (!chatOpen() || document.hidden) { unread++; drawOnline(); } if (!chatOpen()) toast(`${first(byId[k])}: ${short(t)}`); },
    beat() { if (saveChat() && chatOpen()) drawChat(); drawOnline(); },
  }).then(drawOnline);
  drawOnline();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && chatOpen()) { unread = 0; drawOnline(); } });
