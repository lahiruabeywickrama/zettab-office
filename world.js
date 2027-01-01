// Office geometry, seats, collision boxes and pathfinding.
const V3 = THREE.Vector3, M4 = THREE.Matrix4;

// Box with rounded edges. Large radii get more segments; tiny ones stay plain boxes.
function rbox(w, h, d, r = .03) {
  r = Math.min(r, w / 2, h / 2, d / 2); if (r < .012) return new THREE.BoxGeometry(w, h, d);
  const N = r < .042 ? 3 : 5, g = new THREE.BoxGeometry(1, 1, 1, N, N, N), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2];
  const v = [0, 0, 0], q = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    for (let k = 0; k < 3; k++) {
      const t = p.array[i * 3 + k], a = Math.abs(t), s = Math.sign(t), H = half[k];
      v[k] = s * (a > .4 ? H : N === 5 && a > .2 ? H - r * .42 : H - r);
      q[k] = Math.max(-(H - r), Math.min(H - r, v[k]));
    }
    const dx = v[0] - q[0], dy = v[1] - q[1], dz = v[2] - q[2], l = Math.hypot(dx, dy, dz) || 1;
    p.setXYZ(i, q[0] + dx / l * r, q[1] + dy / l * r, q[2] + dz / l * r);
    n.setXYZ(i, dx / l, dy / l, dz / l);
  }
  return g;
}

// Collects coloured shapes and merges them into one mesh
class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.base = new M4(); }
  at(x = 0, y = 0, z = 0, ry = 0) { this.base.makeRotationY(ry).setPosition(x, y, z); return this; }
  add(g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    if (g.index) g = g.toNonIndexed();
    const m = new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz)).premultiply(this.base);
    const nm = new THREE.Matrix3().getNormalMatrix(m), c = new THREE.Color(col), v = new V3(), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(c.r, c.g, c.b);
    }
    return this;
  }
  box(w, h, d, x, y, z, col, r = .025, rx = 0, ry = 0, rz = 0) { return this.add(rbox(w, h, d, r), col, x, y, z, rx, ry, rz); }
  cyl(r, h, x, y, z, col, r2 = r, rx = 0, rz = 0) { return this.add(new THREE.CylinderGeometry(r2, r, h, r < .06 ? 10 : 18), col, x, y, z, rx, 0, rz); }
  ball(r, x, y, z, col, sx = 1, sy = 1, sz = 1) { return this.add(new THREE.SphereGeometry(r, r < .03 ? 8 : 11, r < .03 ? 6 : 8), col, x, y, z, 0, 0, 0, sx, sy, sz); }
  mesh(mat, cast = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; return m;
  }
}
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });

const SPOTS = [];     // seats and standing places: {x,z,r,kind,sit,out,by}
const BLOCKS = [];    // [x0,z0,x1,z1]
const HX = 18, HZ = 13;
const block = (x, z, w, d) => BLOCKS.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
const spot = (kind, x, z, r, sit = 0, out = 0) => { const s = { kind, x, z, r, sit, out, by: null }; SPOTS.push(s); return s; };

const RED = 0xd8383c, INK = 0x20252d, OAK = 0xc99a68, OAK2 = 0xb0814f, STEEL = 0x8b929b, PAPER = 0xf3f1ec;

function buildWorld(scene) {
  const S = new Builder(), G = new Builder(), L = new Builder(); // solid, glass, lit
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);

  // ground outside
  const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 48), new THREE.MeshLambertMaterial({ color: 0x7fa86b }));
  ground.rotation.x = -PI / 2; ground.position.y = -.32; ground.receiveShadow = true; scene.add(ground);
  S.box(2 * HX + 1, .3, 2 * HZ + 1, 0, -.17, 0, 0x4a4f57, .05);
  S.box(4, .12, 9, 5, -.26, HZ + 4.8, 0xc9c5bb, .02);

  // plank floor
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const k = cv.getContext('2d');
  for (let r = 0; r < 8; r++) for (let x = -(r * 97 % 256); x < 512; x += 256) {
    k.fillStyle = `hsl(${31 + rnd() * 4} ${34 + rnd() * 8}% ${66 + rnd() * 7}%)`; k.fillRect(x, r * 64, 256, 64);
    k.strokeStyle = 'rgba(90,60,30,.09)'; for (let j = 0; j < 5; j++) { k.beginPath(); const y = r * 64 + 8 + j * 11; k.moveTo(x, y); k.bezierCurveTo(x + 80, y + rnd() * 8 - 4, x + 170, y + rnd() * 8 - 4, x + 256, y); k.stroke(); }
    k.strokeStyle = 'rgba(80,50,25,.32)'; k.strokeRect(x + .5, r * 64 + .5, 256, 64);
  }
  const ft = new THREE.CanvasTexture(cv); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(9, 6.5); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * HX, 2 * HZ), new THREE.MeshLambertMaterial({ map: ft }));
  floor.rotation.x = -PI / 2; floor.receiveShadow = true; scene.add(floor);

  // carpets with the team's name woven in
  const rug = (x, z, w, d, col, text, tz = 0, size = .8) => {
    const c = document.createElement('canvas'), s = 64; c.width = w * s; c.height = d * s; const q = c.getContext('2d');
    q.fillStyle = col; q.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < w * d * 90; i++) { q.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; q.fillRect(rnd() * c.width, rnd() * c.height, 3, 3); }
    if (text) { q.fillStyle = 'rgba(255,255,255,.82)'; q.font = `700 ${size * s}px Manrope, sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(text, c.width / 2, c.height / 2 + tz * s, c.width * .92); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: t }));
    m.rotation.x = -PI / 2; m.position.set(x, .012, z); m.receiveShadow = true; scene.add(m);
  };
  rug(-12, -9, 11.8, 7.8, '#3c4656', 'Management', 2.6);
  rug(-1, -9, 9.8, 7.8, '#8d3036', 'Meeting room', 3.1, .6);
  rug(7.5, -9, 6.8, 7.8, '#c9853a', 'UI/UX + Marketing', 2.6, .6);
  rug(-1, 1.55, 11.4, 7.4, '#2d5f73', 'Software', 3, .8);
  rug(-13, 1, 7.4, 7, '#47506a', 'DevOps', 2.9, .8);
  rug(-13, 8.5, 7.4, 5.4, '#3f7566', 'Trainees', 2.15, .7);
  rug(13.4, 1.4, 8, 6.4, '#a65b45', 'Lounge', 2.6, .7);

  // outer walls: one-sided, so the wall nearest the camera disappears
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xf1ece2 }), H = 3.1;
  const wall = (w, x, z, ry, mat = wallMat, h = H, y = H / 2) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); return m; };
  wall(2 * HX, 0, -HZ, 0); wall(2 * HZ, -HX, 0, PI / 2); wall(2 * HZ, HX, 0, -PI / 2);
  wall(20.6, -7.7, HZ, PI); wall(10.6, 12.7, HZ, PI); wall(4.8, 5, HZ, PI, wallMat, .6, H - .3);
  // windows with a sky and hills
  const wc = document.createElement('canvas'); wc.width = 256; wc.height = 160; const w = wc.getContext('2d');
  const sk = w.createLinearGradient(0, 0, 0, 160); sk.addColorStop(0, '#7fc0ea'); sk.addColorStop(1, '#e4f3f4'); w.fillStyle = sk; w.fillRect(0, 0, 256, 160);
  [['#a9cfc0', 104, 22], ['#74ae8c', 124, 16], ['#4b8a62', 143, 9]].forEach(([c, y, a], i) => { w.fillStyle = c; w.beginPath(); w.moveTo(0, 160); for (let x = 0; x <= 256; x += 8) w.lineTo(x, y + Math.sin(x / (30 - i * 5) + i * 2) * a / 2); w.lineTo(256, 160); w.fill(); });
  w.fillStyle = '#fbfaf6'; w.fillRect(0, 0, 256, 7); w.fillRect(0, 153, 256, 7); w.fillRect(0, 0, 6, 160); w.fillRect(250, 0, 6, 160); w.fillRect(125, 0, 6, 160);
  const wt = new THREE.CanvasTexture(wc); wt.colorSpace = THREE.SRGBColorSpace; const wm = new THREE.MeshBasicMaterial({ map: wt });
  for (const x of [-16, -12.7, -9.4]) wall(2.6, x, -HZ + .02, 0, wm, 1.6, 1.85);
  for (const z of [-9, 1, 8.5]) wall(2.8, -HX + .02, z, PI / 2, wm, 1.6, 1.85);
  for (const z of [-8.5, 7, 10.5]) wall(2.8, HX - .02, z, -PI / 2, wm, 1.6, 1.85);
  block(0, -HZ - .5, 40, 1); block(-HX - .5, 0, 1, 30); block(HX + .5, 0, 1, 30); block(0, HZ + .5, 40, 1);
  // skirting
  S.box(2 * HX, .14, .05, 0, .07, -HZ + .03, 0xd8d1c4); S.box(.05, .14, 2 * HZ, -HX + .03, .07, 0, 0xd8d1c4); S.box(.05, .14, 2 * HZ, HX - .03, .07, 0, 0xd8d1c4);
  // door frame and mat
  S.box(.16, 1.05, .16, 2.6, .5, HZ, INK); S.box(.16, 1.05, .16, 7.4, .5, HZ, INK); S.box(3, .03, 1.3, 5, .02, HZ - 1, 0x3a3f47, .01);

  // glass partitions
  const glass = (x0, z0, x1, z1) => {
    const h = x0 !== x1, len = h ? x1 - x0 : z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2, b = (l, y, hh, t, c, B) => B.box(h ? l : t, hh, h ? t : l, x, y, z, c, .01);
    b(len, 1.2, 2.2, .04, 0xbfe0e6, G); b(len, .05, .1, .09, INK, S); b(len, 2.33, .07, .09, INK, S);
    for (const e of [-1, 1]) S.box(.08, 2.36, .08, h ? x + e * len / 2 : x, 1.18, h ? z : z + e * len / 2, INK, .01);
    block(x, z, h ? len : .12, h ? .12 : len);
  };
  glass(-18, -5, -13.2, -5); glass(-10.8, -5, -6, -5); glass(-6, -5, -2.2, -5); glass(.2, -5, 4, -5); glass(4, -5, 6.3, -5); glass(8.7, -5, 11, -5);
  glass(-6, -13, -6, -5); glass(4, -13, 4, -5); glass(11, -13, 11, -5);

  // desks and chairs
  const chair = (x, z, r, c = 0x2c313a) => {
    S.at(x, 0, z, r).cyl(.27, .05, 0, .06, 0, INK, .1).cyl(.035, .34, 0, .24, 0, STEEL).box(.5, .09, .48, 0, .38, 0, c, .04).box(.46, .5, .07, 0, .82, -.24, c, .035).box(.06, .3, .04, 0, .55, -.25, INK);
  };
  const mugs = [RED, 0xf2c14e, 0x4d9078, 0xf4f3ef];
  const desk = (x, z, r, big) => {
    S.at(x, 0, z, r); L.at(x, 0, z, r);
    S.box(1.7, .06, .8, 0, .73, 0, big ? 0x8a5c3a : 0xe3c193, .02);
    for (const a of [-.78, .78]) S.box(.06, .7, .7, a, .35, 0, big ? 0x5e3c25 : 0xf0eee9, .01);
    S.box(1.5, .3, .03, 0, .52, .33, big ? 0x70492d : 0xd9d5cc, .01);
    S.box(.78, .47, .04, 0, 1.1, .17, INK, .02).box(.07, .2, .05, 0, .85, .2, STEEL).box(.28, .02, .18, 0, .77, .18, STEEL, .01);
    L.box(.72, .41, .01, 0, 1.1, .147, 0x18222e, .002);
    const cols = [0x6fd3c1, 0xf08a5d, 0x8fb8ff, 0xf5d76e, 0xe8e8e8];
    for (let i = 0; i < 7; i++) { const l = .12 + rnd() * .36, ind = rnd() * .1; L.box(l, .022, .004, .32 - ind - l / 2, 1.26 - i * .052, .139, cols[rnd() * 5 | 0], .001); }
    S.box(.46, .025, .15, 0, .775, -.16, 0xf5f5f3, .01).box(.07, .03, .1, -.33, .775, -.15, 0xf5f5f3, .015);
    S.cyl(.042, .1, .62, .81, -.1, mugs[rnd() * 4 | 0]);
    S.box(.24, .03 + rnd() * .06, .32, -.64, .785, .08, [0xf7f3e8, 0x3f6f8f, 0xc8553d][rnd() * 3 | 0], .008);
    if (rnd() > .4) { S.cyl(.05, .1, .66, .81, .22, 0xf0eee9, .065); for (let i = 0; i < 5; i++) S.ball(.05, .66 + rnd() * .1 - .05, .9 + rnd() * .07, .22 + rnd() * .1 - .05, 0x4f8f56, 1, 1.4, 1); }
    block(x, z, Math.abs(Math.sin(r)) > .5 ? .8 : 1.7, Math.abs(Math.sin(r)) > .5 ? 1.7 : .8);
  };
  for (const p of PEOPLE) {
    const [x, z, r] = p.seat; chair(x, z, r, p.team === 'mgmt' ? 0x553728 : p.team === 'train' ? 0x3f7566 : 0x2c313a);
    desk(x + .76 * Math.sin(r), z + .76 * Math.cos(r), r, p.team === 'mgmt');
    p.spot = spot('desk', x, z, r, .42); p.spot.owner = p.id;
  }

  const plant = (x, z, s = 1) => {
    S.at(x, 0, z).cyl(.2 * s, .42 * s, 0, .21 * s, 0, 0xe8e2d6, .26 * s).cyl(.23 * s, .02, 0, .42 * s, 0, 0x4b3526);
    for (let i = 0; i < 11; i++) { const a = i * 2.4, t = .35 + rnd() * .55; S.add(new THREE.SphereGeometry(.2 * s, 8, 6), i % 2 ? 0x3f8a55 : 0x5aa565, Math.cos(a) * .22 * s, (.75 + rnd() * .55) * s, Math.sin(a) * .22 * s, Math.sin(a) * t, 0, -Math.cos(a) * t, .42, 1.6, .2); }
    block(x, z, .5 * s, .5 * s);
  };
  [[-17.4, -5.6], [-6.6, -12.4], [-5.4, -12.4, .9], [3.4, -12.4, .9], [10.4, -5.6], [17.4, -5.6], [-7.6, 5.2], [3.9, -3.9], [17.3, 5.3], [8.2, 12.4], [2, 12.4], [-17.3, 12.3, 1.2], [-9.4, 4.7]].forEach(a => plant(...a));

  const sofa = (x, z, r, c, n = 3, kind = 'lounge') => {
    const w = n * .72 + .3; S.at(x, 0, z, r).box(w, .3, .85, 0, .25, 0, c, .08).box(w, .55, .22, 0, .62, -.36, c, .09);
    for (const e of [-1, 1]) S.box(.2, .42, .85, e * (w / 2 - .02), .42, 0, c, .08);
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * .72; S.box(.68, .13, .62, o, .37, .06, new THREE.Color(c).offsetHSL(0, 0, .05), .05);
      const s = spot(kind, x + o * Math.cos(r) + .08 * Math.sin(r), z - o * Math.sin(r) + .08 * Math.cos(r), r, .43, .85); void s;
    }
    const side = Math.abs(Math.sin(r)) > .5; block(x, z, side ? .9 : w, side ? w : .9);
  };
  const table = (x, z, r, h = .72, c = PAPER) => { S.at(x, 0, z).cyl(r, .05, 0, h, 0, c).cyl(.04, h, 0, h / 2, 0, INK).cyl(r * .55, .03, 0, .02, 0, INK); block(x, z, r * 1.6, r * 1.6); };

  // management corner
  sofa(-16.9, -7, PI / 2, 0x6b7785, 2);
  S.at().box(1.6, 1.7, .36, -6.75 - .35, .85, -12.7 + .02, 0x5e3c25);
  // meeting room
  S.at().box(4.4, .08, 1.6, -1, .74, -9, 0x7a4d30, .04).box(1.6, .7, .6, -1, .36, -9, 0x4e3120, .03); block(-1, -9, 4.4, 1.6);
  for (let i = -1; i <= 1; i++) { S.at().box(.34, .02, .24, -1 + i * 1.35, .79, -9.4, 0xd5d9de, .008).box(.24, .01, .32, -1 + i * 1.35, .785, -8.6, 0xfaf8f2, .004); }
  for (let i = -1; i <= 1; i++) for (const e of [-1, 1]) { const x = -1 + i * 1.35, z = -9 + e * 1.35, r = e < 0 ? 0 : PI; chair(x, z, r, 0x7d2a30); spot('meet', x, z, r, .42); }
  for (const e of [-1, 1]) { const x = -1 + e * 2.75; chair(x, -9, -e * PI / 2, 0x7d2a30); spot('meet', x, -9, -e * PI / 2, .42); }
  S.at().box(3.2, 1.6, .08, -1, 1.85, -12.93, INK, .03); L.at().box(3.04, 1.44, .02, -1, 1.85, -12.88, 0xf6f5f1, .004);
  [.5, .8, .65, 1.05, 1.2].forEach((h, i) => L.box(.24, h * .8, .02, -2.1 + i * .34, 1.25 + h * .4, -12.86, i === 4 ? RED : 0x3d6f86, .004));
  [1.1, .9, 1, .6].forEach((l, i) => L.box(l, .07, .02, -.25 + l / 2, 2.3 - i * .25, -12.86, i ? 0xb9bec5 : INK, .004));
  // studio boards
  S.at().box(2.6, 1.4, .06, 7.5, 1.85, -12.94, 0xfbfaf6, .02); L.at();
  for (let i = 0; i < 12; i++) L.box(.3, .3, .02, 6.5 + (i % 6) * .4, 2.2 - (i / 6 | 0) * .55 - rnd() * .1, -12.9, [0xf7d154, 0xf08a8a, 0x8fd0c0, 0x9db8f0][i % 4], .004, 0, 0, rnd() * .16 - .08);
  spot('board', 6.9, -12.2, PI); spot('board', 8.1, -12.2, PI);
  // pantry
  S.at().box(5.4, .9, .7, 14.6, .45, -12.6, 0x35505a).box(5.5, .06, .78, 14.6, .93, -12.58, 0xece7dc); block(14.6, -12.6, 5.5, .8);
  for (let i = 0; i < 5; i++) S.box(.98, .72, .03, 12.5 + i * 1.05, .47, -12.24, 0x41616c, .01);
  S.box(5.4, .6, .38, 14.6, 2.2, -12.8, 0x35505a);
  S.box(.5, .6, .45, 13, 1.27, -12.6, RED, .05).box(.3, .06, .3, 13, 1.02, -12.45, INK).cyl(.05, .12, 13, 1.1, -12.42, WHITE);
  S.cyl(.15, .3, 14.2, 1.11, -12.6, STEEL, .12).box(.9, .02, .5, 15.6, .965, -12.6, STEEL).box(.8, 1.9, .75, 11.5 + .2, .95, -12.55, 0xdfe3e6, .05).box(.03, .5, .04, 11.98, 1.3, -12.15, STEEL);
  block(11.7, -12.55, .85, .8);
  for (let i = 0; i < 4; i++) S.cyl(.05, .1, 16.4 + i * .16, 1.01, -12.6, mugs[i]);
  spot('coffee', 13, -11.7, PI); spot('coffee', 14.2, -11.7, PI); spot('coffee', 15.6, -11.7, PI);
  const stool = (x, z, r, kind, c = OAK) => { S.at(x, 0, z).cyl(.2, .06, 0, .42, 0, c).cyl(.03, .4, 0, .2, 0, INK).cyl(.17, .03, 0, .02, 0, INK); spot(kind, x, z, r, .45); };
  for (const [x, z] of [[13, -8.2], [16.2, -8.2]]) { table(x, z, .5); stool(x - .85, z, PI / 2, 'tea'); stool(x + .85, z, -PI / 2, 'tea'); stool(x, z + .85, PI, 'tea'); }
  // server racks
  for (const z of [-1.2, .1, 1.4]) { S.at().box(.8, 2, 1.1, -17.4, 1, z, 0x23272e, .03); L.at(); for (let i = 0; i < 9; i++) { L.box(.01, .1, .9, -16.99, .3 + i * .19, z, 0x323944, .002); for (let j = 0; j < 3; j++) L.box(.012, .03, .03, -16.98, .3 + i * .19, z + .34 - j * .09, [0x5df29a, 0x5df29a, 0xffc14d][rnd() * 3 | 0], .002); } }
  block(-17.4, .1, .85, 3.8); spot('rack', -16.2, -.4, -PI / 2);
  // software kanban board
  S.at().box(2.4, 1.3, .06, 6.3, 1.35, 1.5, 0xfbfaf6, .02, 0, PI / 2).box(.06, 1.3, .06, 6.3, .6, .5, INK).box(.06, 1.3, .06, 6.3, .6, 2.5, INK); block(6.3, 1.5, .2, 2.5); L.at();
  for (let i = 0; i < 9; i++) L.box(.02, .24, .3, 6.25, 1.7 - (i / 3 | 0) * .36, .75 + (i % 3) * .72, [0xf7d154, 0x8fd0c0, 0xf08a8a][i % 3], .004);
  spot('board', 5.5, 1.1, PI / 2); spot('board', 5.5, 2, PI / 2);
  // lounge: TV, sofas, carrom
  sofa(13.6, 1.5, PI / 2, 0xe0a458, 3); sofa(15.8, -1.5, 0, 0x4d7f7a, 2);
  S.at().box(.08, 1.2, 2.1, 17.93, 1.7, 1.5, INK, .03); L.at().box(.02, 1.08, 1.98, 17.88, 1.7, 1.5, 0x3f9b5b, .004).box(.02, .3, .28, 17.86, 1.6, 1.5, 0xe2c790, .004).box(.02, .16, .07, 17.85, 1.68, 1.3, WHITE, .004).box(.02, .16, .07, 17.85, 1.55, 1.75, 0x2a5fb8, .004);
  S.at().box(.45, .45, 1.9, 17.6, .25, 1.5, OAK2); block(17.6, 1.5, .5, 1.9);
  S.box(1, .06, .6, 15.4, .36, 1.5, OAK).box(.8, .3, .4, 15.4, .17, 1.5, OAK2); block(15.4, 1.5, 1, .6);
  S.at(10.6, 0, 1.5).box(1.05, .1, 1.05, 0, .72, 0, 0x3b2416, .02).box(.92, .03, .92, 0, .765, 0, 0xe9cc93, .005).cyl(.3, .66, 0, .34, 0, INK, .05); block(10.6, 1.5, 1.05, 1.05);
  for (let i = 0; i < 13; i++) S.cyl(.028, .015, (rnd() - .5) * .6, .79, (rnd() - .5) * .6, i ? (i % 2 ? 0x2a2a2a : 0xf6ead0) : RED);
  stool(10.6, .55, 0, 'carrom', RED); stool(10.6, 2.45, PI, 'carrom', RED); stool(9.65, 1.5, PI / 2, 'carrom', RED); stool(11.55, 1.5, -PI / 2, 'carrom', RED);
  // table tennis
  S.at(14, 0, 9).box(2.9, .06, 1.6, 0, .76, 0, 0x246a7c, .01).box(2.9, .01, .03, 0, .795, 0, WHITE, .002).box(.03, .16, 1.75, 0, .86, 0, 0xe9edf0, .005); for (const a of [-1.2, 1.2]) S.box(.07, .74, 1.3, a, .37, 0, INK); block(14, 9, 2.9, 1.6);
  spot('pong', 12.1, 9, PI / 2); spot('pong', 15.9, 9, -PI / 2);
  // reception
  S.at().box(.22, 2.3, 5, -3.6, 1.15, 9.4, INK, .03); block(-3.6, 9.4, .3, 5);
  S.box(.7, 1.02, 3, -1.6, .51, 9.4, PAPER, .04).box(.86, .07, 3.14, -1.6, 1.05, 9.4, OAK2, .02).box(.03, .16, 3, -1.24, .3, 9.4, RED, .01).box(.05, .32, .5, -1.75, 1.28, 9, INK).cyl(.08, .2, -1.6, 1.18, 10.5, 0x4d9078, .1); block(-1.6, 9.4, .9, 3.2);
  for (let i = 0; i < 6; i++) S.ball(.09, -1.6 + rnd() * .16 - .08, 1.4 + rnd() * .15, 10.5 + rnd() * .16 - .08, i % 2 ? 0xf08a8a : 0xf7d154);
  spot('recep', -2.6, 9.4, PI / 2); spot('front', -.5, 9.4, -PI / 2);
  sofa(4.9 + 5, 11.2, PI, 0x8d3036, 3, 'wait'); S.at().box(1.1, .06, .55, 9.9, .38, 9.7, OAK).box(.9, .3, .3, 9.9, .18, 9.7, OAK2); block(9.9, 9.7, 1.1, .55);
  // logo on the reception wall
  const lc = document.createElement('canvas'); lc.width = 1024; lc.height = 300; const l = lc.getContext('2d'); l.font = '800 210px Manrope, sans-serif'; l.textBaseline = 'middle';
  const a = l.measureText('zetta').width, tot = a + l.measureText('b').width, x0 = 512 - tot / 2; l.fillStyle = '#fff'; l.fillText('zetta', x0, 150); l.fillStyle = '#e5484d'; l.fillText('b', x0 + a, 150);
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.23), new THREE.MeshBasicMaterial({ map: lt, transparent: true })); logo.position.set(-3.48, 1.6, 9.4); logo.rotation.y = PI / 2; scene.add(logo);

  // garden: palms and bushes
  S.at();
  for (let i = 0; i < 26; i++) {
    const t = i / 26 * PI * 2 + .12, x = Math.cos(t) * (25 + rnd() * 8), z = Math.sin(t) * (20 + rnd() * 8); if (Math.abs(x - 5) < 4 && z > 0) continue;
    if (i % 2) { const h = 3.4 + rnd() * 2; S.at(x, -.3, z, rnd() * 6).cyl(.2, h, 0, h / 2, 0, 0x8f6b48, .12); for (let j = 0; j < 8; j++) S.add(new THREE.SphereGeometry(1, 8, 5), j % 2 ? 0x4f9a55 : 0x3d8448, Math.cos(j * .785) * 1.05, h - .12, Math.sin(j * .785) * 1.05, 0, -j * .785, -.38, 1.2, .07, .26); }
    else { S.at(x, -.3, z); for (let j = 0; j < 4; j++) S.ball(.8 + rnd() * .5, rnd() * 2 - 1, .5, rnd() * 2 - 1, j % 2 ? 0x5c9c58 : 0x4a8a4e); }
  }

  scene.add(S.mesh(MAT));
  scene.add(L.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false));
  const gm = G.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .2, depthWrite: false }), false); gm.receiveShadow = false; scene.add(gm);
}

// ---- navigation grid ----
const CELL = .25, NW = Math.round(2 * HX / CELL), NH = Math.round(2 * HZ / CELL), RAD = .27;
let GRID;
const cx = x => Math.max(0, Math.min(NW - 1, Math.floor((x + HX) / CELL))), cz = z => Math.max(0, Math.min(NH - 1, Math.floor((z + HZ) / CELL)));
const wx = i => (i + .5) * CELL - HX, wz = j => (j + .5) * CELL - HZ;
function buildGrid() {
  GRID = new Uint8Array(NW * NH);
  for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) { const x = wx(i), z = wz(j); if (BLOCKS.some(b => x > b[0] - RAD && x < b[2] + RAD && z > b[1] - RAD && z < b[3] + RAD)) GRID[j * NW + i] = 1; }
  // drop pockets that cannot be reached from the entrance
  const seen = new Uint8Array(NW * NH), q = [freeCell(5, 11, true)]; seen[q[0]] = 1;
  while (q.length) { const c = q.pop(), i = c % NW, j = c / NW | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b, n = y * NW + x; if (x >= 0 && y >= 0 && x < NW && y < NH && !seen[n] && !GRID[n]) { seen[n] = 1; q.push(n); } } }
  for (let n = 0; n < GRID.length; n++) if (!seen[n]) GRID[n] = 1;
}
function freeCell(x, z) {
  const i = cx(x), j = cz(z); let best = -1, bd = 1e9;
  for (let r = 0; r < 14 && best < 0 || r === 0; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
    const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= NW || J >= NH || GRID[J * NW + I]) continue;
    const d = Math.hypot(wx(I) - x, wz(J) - z); if (d < bd) { bd = d; best = J * NW + I; }
  }
  return best < 0 ? 0 : best;
}
const isFree = (x, z) => !GRID[cz(z) * NW + cx(x)];
function sight(x0, z0, x1, z1) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .1); for (let i = 0; i <= n; i++) if (!isFree(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) return false; return true; }
function findPath(x0, z0, x1, z1) {
  const s = freeCell(x0, z0), e = freeCell(x1, z1), ei = e % NW, ej = e / NW | 0;
  const g = new Float64Array(NW * NH).fill(1e9), shut = new Uint8Array(NW * NH), from = new Int32Array(NW * NH).fill(-1), heap = [[0, s]]; g[s] = 0;
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return top; };
  const push = v => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= v[0]) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
  while (heap.length) {
    const c = pop()[1]; if (c === e) break; if (shut[c]) continue; shut[c] = 1; const i = c % NW, j = c / NW | 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!a && !b) continue; const I = i + a, J = j + b, n = J * NW + I;
      if (I < 0 || J < 0 || I >= NW || J >= NH || GRID[n] || (a && b && (GRID[j * NW + I] || GRID[J * NW + i]))) continue;
      const d = g[c] + Math.hypot(a, b); if (d < g[n]) { g[n] = d; from[n] = c; push([d + Math.hypot(I - ei, J - ej), n]); }
    }
  }
  const raw = []; for (let c = e; c >= 0; c = from[c]) raw.push([wx(c % NW), wz(c / NW | 0)]); raw.reverse();
  const out = [raw[0]]; let k = 0;
  while (k < raw.length - 1) { let m = raw.length - 1; while (m > k + 1 && !sight(...raw[k], ...raw[m])) m--; out.push(raw[m]); k = m; }
  return out;
}
