// Stylised characters. Each body part is one merged mesh, posed by rotating joints.
function mix(a, b, t) { return new THREE.Color(a).lerp(new THREE.Color(b), t); }
const spin = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(991);

// A thin layer over the head, kept only where keep(x, y, z) is true: beards and close-cropped hair follow the face
function shell(keep, grow = 1.035) {
  const g = new THREE.BoxGeometry(1, 1, 1, 14, 14, 14).toNonIndexed(), p = g.attributes.position.array, H = [.22, .24, .21], r = .17, P = [], N = [];
  for (let i = 0; i < p.length; i += 9) {
    const v = [], n = [];
    for (let j = 0; j < 9; j += 3) {
      const a = [0, 1, 2].map(k => p[i + j + k] * 2 * H[k]), q = a.map((c, k) => Math.max(r - H[k], Math.min(H[k] - r, c))), d = a.map((c, k) => c - q[k]), l = Math.hypot(...d) || 1;
      v.push(...q.map((c, k) => (c + d[k] / l * r) * grow)); n.push(...d.map(c => c / l));
    }
    if (keep((v[0] + v[3] + v[6]) / 3, (v[1] + v[4] + v[7]) / 3, (v[2] + v[5] + v[8]) / 3)) { P.push(...v); N.push(...n); }
  }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return b;
}
const jaw = (x, y, z) => z > -.06 && y < (Math.abs(x) > .185 ? .09 : -.075 - Math.max(0, .1 - Math.abs(x)) * .1);
const crop = (x, y, z) => y > .15 - Math.max(0, .1 - z) * .9 || (z < -.04 && y > -.13);

function makeHead(o) {
  const B = new Builder(), sk = o.skin, hc = o.hairC || 0x1c1817, bc = o.beardC || mix(hc, sk, .12), Y = .27;
  B.cyl(.085, .16, 0, 0, 0, sk);
  B.box(.44, .48, .42, 0, Y, 0, sk, .17);
  for (const e of [-1, 1]) B.ball(.06, e * .222, Y - .01, -.01, sk, .55, 1, .8);
  B.ball(.036, 0, Y - .03, .215, mix(sk, 0x7a3b22, .12), .9, 1.05, .9);
  for (const e of [-1, 1]) B.box(.095, o.fem ? .016 : .024, .02, e * .095, Y + .098, .207, hc, .008, 0, 0, -e * .09);
  // beard first, mouth over it
  if (o.beard === 'full') { B.add(shell(jaw, 1.05), bc, 0, Y, 0); B.box(.2, .032, .03, 0, Y - .083, .216, bc, .014); }
  if (o.beard === 'stubble') { B.add(shell(jaw, 1.012), mix(sk, hc, .45), 0, Y, 0); }
  if (o.beard === 'goatee') { B.box(.17, .1, .07, 0, Y - .195, .187, bc, .03); B.box(.18, .026, .025, 0, Y - .086, .212, bc, .011); for (const e of [-1, 1]) B.box(.022, .09, .025, e * .082, Y - .13, .205, bc, .01); }
  const lip = o.fem ? 0xb5525a : mix(sk, 0x8c3b34, .55), my = Y - .128, mz = o.beard === 'full' || o.beard === 'stubble' ? .223 : .211;
  if (o.grin) B.add(new THREE.CircleGeometry(.056, 16, PI, PI), 0xfdfbf6, 0, my + .026, mz + .006, 0, 0, 0, 1, .85, 1);
  else B.add(new THREE.TorusGeometry(.045, .011, 6, 12, PI), lip, 0, my + .022, mz, 0, 0, PI, 1, .55, 1);

  // hair
  const cap = (c = hc) => { B.box(.476, .17, .45, 0, Y + .2, -.012, c, .08); B.box(.47, .34, .15, 0, Y + .08, -.155, c, .07); for (const e of [-1, 1]) B.box(.04, .17, .2, e * .222, Y + .1, -.04, c, .018); };
  const h = o.hair;
  if (h === 'short') { cap(); B.box(.42, .08, .36, 0, Y + .275, .01, hc, .04); }
  if (h === 'buzz') { B.add(shell(crop, 1.03), mix(hc, sk, .08), 0, Y, 0); }
  if (h === 'quiff') { cap(); B.box(.4, .14, .2, 0, Y + .3, .09, hc, .065, -.3); B.box(.38, .1, .26, 0, Y + .29, -.05, hc, .05, .12); }
  if (h === 'spiky') { cap(); for (let i = 0; i < 20; i++) { const a = (i % 5 - 2) * .088, b = ((i / 5 | 0) - 1.4) * .1; B.add(new THREE.ConeGeometry(.056, .17, 6), hc, a, Y + .315, b, b * 1.6 + .15, 0, -a * 2); } }
  if (h === 'curly') { cap(); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt(i / 46) * .235; B.ball(.058 + spin() * .014, Math.cos(a) * r, Y + .315 - r * r * 1.5, Math.sin(a) * r * .95 - .01, i % 3 ? hc : mix(hc, 0x5a463c, .3)); } }
  if (h === 'long') {
    cap(); B.box(.4, .06, .34, 0, Y + .275, -.01, hc, .03); B.box(.5, .62, .13, 0, Y - .13, -.185, hc, .06);
    for (const e of [-1, 1]) { B.box(.075, .56, .2, e * .235, Y - .1, -.06, hc, .035); B.box(.2, .07, .05, e * .12, Y + .19, .198, hc, .025, 0, 0, -e * .45); }
  }
  if (h === 'wavy') {
    cap(); B.box(.4, .06, .34, 0, Y + .275, -.01, hc, .03); for (const e of [-1, 1]) B.box(.17, .06, .05, e * .13, Y + .195, .195, hc, .025, 0, 0, -e * .4);
    for (let i = 0; i < 9; i++) { B.ball(.105 - i * .005, Math.sin(i * 1.4) * .03, Y + .02 - i * .068, -.235 - Math.cos(i) * .012, hc); for (const e of [-1, 1]) if (i < 6) B.ball(.045, e * (.235 + Math.sin(i * 1.7) * .014), Y + .08 - i * .075, -.02, hc); }
  }
  if (h === 'braids') { cap(mix(hc, sk, .3)); for (let r = -3; r <= 3; r++) for (let i = 0; i < 13; i++) { const t = i / 12 * 2.75, x = r * .066; B.ball(.036, x * (1 + Math.sin(t) * .1), Y + .11 + Math.sin(t + .28) * .2 - (t > 2 ? (t - 2) * .16 : 0), .04 + Math.cos(t + .05) * .235 - .035, hc, .85, 1, 1); } }
  if (h === 'bald') B.add(shell(crop, 1.004), mix(sk, hc, .12), 0, Y, 0);
  if (o.glasses) { const gc = o.glassC || 0x1c1c20; for (const e of [-1, 1]) { B.add(new THREE.TorusGeometry(.066, .011, 6, 20), gc, e * .095, Y + .025, .232); B.box(.012, .014, .22, e * .207, Y + .04, .125, gc, .004); } B.box(.06, .012, .012, 0, Y + .035, .234, gc, .004); }
  return B.mesh(MAT);
}
function makeEyes(o) {
  const B = new Builder(); for (const e of [-1, 1]) { B.ball(.034, e * .095, 0, 0, 0xfbf9f4, 1, 1.12, .4); B.ball(.022, e * .093, 0, .01, 0x2a1a14, 1, 1.1, .5); B.ball(.007, e * .093 + .008, .01, .021, 0xffffff); if (o.fem) B.box(.085, .012, .02, e * .097, .04, .003, 0x1c1817, .005, 0, 0, -e * .06); }
  const m = B.mesh(MAT, false); m.position.set(0, .295, .2); return m;
}
function makeTorso(o) {
  const B = new Builder(), c = o.c, w = o.fem ? .4 : .47, F = .135;
  B.box(w, .5, .27, 0, .25, 0, c, .09);
  if (o.top === 'suit') {
    B.box(.17, .3, .02, 0, .345, F, WHITE, .008);
    const lap = mix(c, 0xffffff, .03); for (const e of [-1, 1]) B.box(.066, .31, .02, e * .085, .33, F + .008, lap, .009, 0, 0, -e * .2);
    B.box(.2, .06, .17, 0, .495, .03, WHITE, .025); for (const y of [.13, .07]) B.ball(.011, .012, y, F + .006, 0x111111); B.box(.08, .012, .01, .14, .3, F + .004, lap, .003);
  } else if (o.top === 'shirt') {
    B.box(.022, .44, .01, 0, .24, F + .002, mix(c, 0, .12), .003); for (let i = 0; i < 4; i++) B.ball(.009, 0, .1 + i * .095, F + .009, 0xf6f2e6);
    for (const e of [-1, 1]) B.box(.1, .05, .09, e * .055, .487, .085, mix(c, 0xffffff, .12), .018, -.3, 0, -e * .4); B.box(.09, .08, .008, .12, .33, F + .003, mix(c, 0, .08), .003);
  } else { B.add(new THREE.TorusGeometry(.085, .02, 8, 18), mix(c, 0xffffff, .3), 0, .49, .03, PI / 2 + .3); B.box(.36, .05, .25, 0, .03, 0, mix(c, 0, .1), .02); }
  if (o.tie) { B.box(.05, .045, .025, 0, .462, F + .012, o.tie, .012); B.box(.055, .27, .014, 0, .31, F + .014, o.tie, .006); }
  if (o.chain) B.add(new THREE.TorusGeometry(.09, .008, 5, 20), 0xb9b4a8, 0, .47, .05, PI / 2 + .7);
  B.box(w - .03, .09, .25, 0, .015, 0, o.fem ? 0x2b2f3a : 0x24272e, .035);
  return B.mesh(MAT);
}
function part(fn) { const B = new Builder(); fn(B); return B.mesh(MAT); }

function makeAvatar(o) {
  const root = new THREE.Group(), body = new THREE.Group(), J = {}; root.add(body);
  const joint = (parent, x, y, z, mesh) => { const g = new THREE.Group(); g.position.set(x, y, z); if (mesh) g.add(mesh); parent.add(g); return g; };
  const pants = o.pants ? o.pants : o.c === WHITE || o.top === 'shirt' ? 0x2c313c : mix(o.c, 0, .1), fem = o.fem ? .84 : 1;
  J.torso = joint(body, 0, .72, 0, makeTorso(o));
  J.head = joint(J.torso, 0, .53, 0, makeHead(o)); J.eyes = makeEyes(o); J.head.add(J.eyes);
  for (const [s, e] of [['L', 1], ['R', -1]]) {
    J['leg' + s] = joint(body, e * .115 * fem, .72, 0, part(B => B.box(.17 * fem, .42, .19, 0, -.165, 0, pants, .07)));
    J['knee' + s] = joint(J['leg' + s], 0, -.35, 0, part(B => { B.box(.145 * fem, .36, .165, 0, -.15, 0, pants, .055); B.box(.15, .1, .27, 0, -.32, .045, 0x1a1918, .045); }));
    J['arm' + s] = joint(J.torso, e * (o.fem ? .235 : .275), .44, 0, part(B => B.box(.125, .28, .14, 0, -.1, 0, o.c, .055)));
    J['fore' + s] = joint(J['arm' + s], 0, -.22, 0, part(B => { B.box(.11, .2, .12, 0, -.07, 0, o.c, .045); if (o.top === 'suit') B.box(.1, .03, .11, 0, -.17, 0, WHITE, .01); B.ball(.058, 0, -.215, 0, o.skin); }));
  }
  J.mug = part(B => { B.cyl(.045, .1, 0, 0, 0, RED); B.add(new THREE.TorusGeometry(.03, .008, 5, 12), RED, 0, 0, -.055, 0, PI / 2); }); J.mug.position.set(0, -.24, .07); J.mug.rotation.x = PI / 2; J.mug.visible = false; J.foreR.add(J.mug);
  J.torso.rotation.order = 'YXZ';
  return { root, body, J, cur: {}, blink: Math.random() * 4 };
}

// Pose targets: [joint, axis] -> angle. Everything not named eases back to 0.
function poseAvatar(A, pose, t, dt, opt = {}) {
  const P = {}, s = Math.sin, sit = opt.sit || 0; let y = 0;
  P.torsoX = s(t * 1.7) * .012; P.headY = s(t * .5) * .12; P.armLZ = .1; P.armRZ = -.1; P.armLX = P.armRX = s(t * 1.7) * .02; P.foreLX = P.foreRX = -.18;
  if (pose === 'walk') {
    const p = opt.phase, a = opt.run ? .85 : .6; P.legLX = s(p) * a; P.legRX = -s(p) * a; P.kneeLX = Math.max(0, -Math.cos(p)) * a * 1.3; P.kneeRX = Math.max(0, Math.cos(p)) * a * 1.3;
    P.armLX = -s(p) * a * .8; P.armRX = s(p) * a * .8; P.foreLX = P.foreRX = opt.run ? -1.1 : -.35; y = Math.abs(Math.cos(p)) * .035; P.torsoX = opt.run ? .16 : .05; P.torsoY = s(p) * .06; P.headY = 0;
  }
  if (sit) { P.legLX = P.legRX = -1.5; P.kneeLX = P.kneeRX = 1.45; y = sit - .64; P.legLZ = .07; P.legRZ = -.07; P.armLX = P.armRX = -.35; P.foreLX = P.foreRX = -.75; }
  if (pose === 'type') { P.armLX = P.armRX = -.75; P.foreLX = -.8 + s(t * 11) * .06; P.foreRX = -.8 + s(t * 13 + 1) * .06; P.armLZ = -.05; P.armRZ = .05; P.torsoX = .08; P.headX = .04; P.headY = s(t * .4) * .14; }
  if (pose === 'talk') { P.armRX = -.5 + s(t * 3.1) * .22; P.foreRX = -1.15 + s(t * 4.3) * .3; P.armRZ = -.18; P.armLX = -.2 + s(t * 2.2) * .12; P.foreLX = -.8 + s(t * 2.7) * .2; P.headX = s(t * 3) * .05; P.headZ = s(t * 1.3) * .05; }
  if (pose === 'listen') { P.headX = Math.max(0, s(t * 2.4)) * .1; P.headY = s(t * .7) * .12; }
  if (pose === 'drink') { const k = Math.max(0, s(t * .8)) ** 3; P.armRX = -.45 - k * .75; P.foreRX = -1.25 - k * .65; P.armRZ = k * .25; P.headX = -k * .12; }
  if (pose === 'wave') { P.armRX = -.25; P.armRZ = -2.35 + s(t * 8) * .12; P.foreRZ = -.35 + s(t * 8) * .35; P.foreRX = 0; P.headZ = .07; P.headY = 0; }
  if (pose === 'play') { P.armRX = -.9 + s(t * 2.2) * .3; P.foreRX = -.7; P.torsoX = .16; P.headX = .18; }
  if (pose === 'pong') { P.armRX = -.7 + s(t * 5) * .45; P.armRZ = -.35; P.foreRX = -.95; P.torsoY = s(t * 5) * .22; P.kneeLX = P.kneeRX = .3; P.legLX = P.legRX = -.16; y = -.012; P.armLX = -.35; P.foreLX = -.9; }
  if (pose === 'write') { P.armRX = -1.75 + s(t * 2) * .16; P.armRZ = s(t * 3) * .14; P.foreRX = -.35; P.headX = -.06; }
  const f = 1 - Math.exp(-dt * (pose === 'walk' ? 18 : 9)), C = A.cur;
  for (const k of ['torsoX', 'torsoY', 'headX', 'headY', 'headZ', 'legLX', 'legRX', 'legLZ', 'legRZ', 'kneeLX', 'kneeRX', 'armLX', 'armRX', 'armLZ', 'armRZ', 'foreLX', 'foreRX', 'foreRZ']) {
    C[k] = (C[k] || 0) + ((P[k] || 0) - (C[k] || 0)) * f; A.J[k.slice(0, -1)].rotation[k.slice(-1).toLowerCase()] = C[k];
  }
  C.y = (C.y || 0) + (y - (C.y || 0)) * f; A.body.position.y = C.y;
  A.J.mug.visible = !!opt.mug;
  A.blink -= dt; if (A.blink < -.12) A.blink = 2 + Math.random() * 4; A.J.eyes.scale.y = A.blink < 0 ? .12 : 1;
}
