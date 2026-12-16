// Everybody in the stadium: sculpted, articulated footballers, the staff round the
// pitch, and the low-poly spectator that fills the stands. All procedural.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
export const FIGURE_SCALE = 1.2; // a touch larger than life so players read from the stands

export const SKINS = ['#e3b48c', '#b5794f', '#7d4f33', '#cf9a6e', '#edc6a3', '#5f3c28'];
const HAIRS = ['#17100b', '#33211a', '#0c0c0e', '#5d4025', '#241913'];
const BOOTS = ['#f4f6f8', '#15171c', '#e8602a', '#a8c92e', '#2f94dd'];

// ------------------------------------------------------------ geometry helpers
const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

function paint(g, hex, shade = 1) {
  const c = new THREE.Color(hex).multiplyScalar(shade), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
// a limb or trunk turned from [radius, height] pairs, bottom to top
const turn = (profile, seg = 12) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const ball = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, w = 12, h = 9) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z);

// One material for everything painted per vertex. The stadium lends it its reflections.
export const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });

// ------------------------------------------------------------ body parts
// Joints sit at the origin of each part; the part hangs down -y. Forward is +z.
const thigh = (shorts, skin) => cached(`th|${shorts}|${skin}`, () => mergeGeometries([
  paint(turn([[0.001, -0.47], [0.05, -0.45], [0.058, -0.4], [0.07, -0.28], [0.082, -0.12], [0.07, 0]]), skin),
  paint(turn([[0.1, -0.27], [0.105, -0.265], [0.104, -0.14], [0.1, 0], [0.07, 0.07], [0.001, 0.09]], 14), shorts),
]));
const shin = (socks, skin, boot) => cached(`sh|${socks}|${skin}|${boot}`, () => mergeGeometries([
  paint(ball(0.053, 0, 0, 0.004), skin),
  paint(turn([[0.036, -0.4], [0.042, -0.33], [0.06, -0.2], [0.064, -0.13], [0.057, -0.05], [0.05, -0.035]]).translate(0, 0, -0.006), socks),
  paint(turn([[0.0605, -0.065], [0.0625, -0.052], [0.0605, -0.04]]).translate(0, 0, -0.006), '#ffffff'),
  // boot: heel, laces, toe and a thin sole
  paint(ball(0.044, 0, -0.415, -0.012, 1, 0.95, 1.1), boot),
  paint(ball(0.045, 0, -0.425, 0.085, 0.98, 0.72, 1.95), boot),
  paint(ball(0.047, 0, -0.452, 0.062, 0.98, 0.26, 2.45), boot === '#15171c' ? '#e8ecf0' : '#15171c'),
]));
const upperArm = (shirt, skin, band) => cached(`ua|${shirt}|${skin}|${band}`, () => mergeGeometries([
  paint(ball(0.058, 0, 0, 0, 1, 1.05, 1), shirt),
  paint(turn([[0.06, -0.17], [0.062, -0.165], [0.059, -0.06], [0.055, 0.01]]), shirt),
  paint(turn([[0.036, -0.28], [0.041, -0.22], [0.045, -0.14]]), skin),
  ...(band ? [paint(turn([[0.069, -0.125], [0.071, -0.12], [0.07, -0.07], [0.067, -0.065]]), '#ffffff')] : []),
]));
const foreArm = (skin, gloves) => cached(`fa|${skin}|${gloves}`, () => mergeGeometries([
  paint(ball(0.038, 0, 0, 0), skin),
  paint(turn([[0.025, -0.235], [0.03, -0.16], [0.039, -0.06], [0.036, 0]]), skin),
  paint(ball(gloves ? 0.05 : 0.036, 0, -0.275, 0.006, 0.62, 1.25, 1), gloves || skin),
  paint(ball(0.016, 0, -0.265, 0.04, 0.8, 1.7, 0.9, 6, 5).rotateX(0.12), gloves || skin),
]));
const hips = (shorts) => cached(`hp|${shorts}`, () => paint(turn([[0.001, -0.09], [0.1, -0.075], [0.15, 0], [0.15, 0.06], [0.142, 0.12]], 16).scale(1, 1, 0.72), shorts));
const neck = (skin) => cached(`nk|${skin}`, () => paint(turn([[0.066, 0.5], [0.052, 0.56], [0.05, 0.66]]), skin));
const trunk = () => cached('trunk', () => turn([[0.148, 0.04], [0.15, 0.07], [0.142, 0.17], [0.158, 0.3], [0.176, 0.41], [0.18, 0.46], [0.16, 0.51], [0.105, 0.55], [0.063, 0.575], [0.06, 0.585]], 22).scale(1, 1, 0.68));

// Head, centred on the top of the neck: jaw, features and one of five haircuts
function head(skin, hair, style, beard) {
  return cached(`hd|${skin}|${hair}|${style}|${beard}`, () => {
    const skull = new THREE.SphereGeometry(0.1, 20, 16);
    const p = skull.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const low = THREE.MathUtils.smoothstep(-y, 0, 0.1);
      x *= 0.86 * (1 - low * 0.3); y *= y < 0 ? 1.28 : 1.1; z *= 1.02 * (1 - low * 0.16);
      if (z > 0) z += low * 0.012;
      p.setXYZ(i, x, y, z);
    }
    skull.computeVertexNormals();
    const parts = [paint(skull, skin)];
    parts.push(paint(new THREE.ConeGeometry(0.014, 0.036, 6).rotateX(-0.35).translate(0, -0.012, 0.102), skin, 0.94));
    for (const s of [-1, 1]) {
      parts.push(paint(ball(0.019, 0.086 * s, -0.008, -0.004, 0.45, 1.15, 0.8, 8, 6), skin, 0.92));
      parts.push(paint(ball(0.0125, 0.033 * s, 0.016, 0.087, 1.15, 0.72, 0.6, 8, 6), '#f5f3ef'));
      parts.push(paint(ball(0.0066, 0.033 * s, 0.016, 0.0945, 1, 1, 0.6, 6, 5), '#1b1210'));
      parts.push(paint(new THREE.BoxGeometry(0.032, 0.0065, 0.012).rotateZ(-0.1 * s).translate(0.034 * s, 0.037, 0.09), hair));
    }
    parts.push(paint(new THREE.BoxGeometry(0.034, 0.0055, 0.01).translate(0, -0.058, 0.0885), skin, 0.55));
    const capOf = (r, theta, tilt, y, z) => new THREE.SphereGeometry(r, 18, 9, 0, TAU, 0, theta).scale(0.89, 1.1, 1.06).rotateX(tilt).translate(0, y, z);
    if (style === 1) { // curls
      parts.push(paint(capOf(0.103, 1.62, -0.42, 0.01, -0.004), hair));
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4, r = Math.sqrt((i + 0.5) / 26) * 1.35;
        const v = new THREE.Vector3(Math.sin(r) * Math.sin(a) * 0.09, Math.cos(r) * 0.116, Math.sin(r) * Math.cos(a) * 0.1).applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.4);
        parts.push(paint(new THREE.IcosahedronGeometry(0.023, 0).translate(v.x, v.y + 0.008, v.z - 0.004), hair, i % 2 ? 1 : 1.35));
      }
    } else if (style === 2) { // quiff
      parts.push(paint(capOf(0.103, 1.5, -0.45, 0.008, -0.005), hair));
      parts.push(paint(ball(0.05, 0.006, 0.107, 0.042, 1.35, 0.6, 1, 10, 7).rotateX(-0.08), hair, 1.2));
    } else if (style === 3) { // tied back
      parts.push(paint(capOf(0.103, 1.7, -0.5, 0.008, -0.005), hair));
      parts.push(paint(ball(0.032, 0, 0.065, -0.118, 1, 1, 1, 8, 6), hair));
    } else if (style === 4) { // close crop
      parts.push(paint(capOf(0.1012, 1.45, -0.42, 0.006, -0.004), hair, 1.1));
    } else { // short back and sides
      parts.push(paint(capOf(0.1045, 1.62, -0.45, 0.01, -0.005), hair));
    }
    if (beard) parts.push(paint(new THREE.SphereGeometry(0.102, 16, 6, 0, Math.PI, 1.78, 0.95).scale(0.79, 1.24, 0.96).translate(0, 0.004, 0.004), hair, 1.25));
    return mergeGeometries(parts.map((g) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); g.deleteAttribute('uv'); return g; }));
  });
}

// ------------------------------------------------------------ shirts
function shirtTexture(base, trim, number) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d'), w = 512, h = 256;
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  x.fillStyle = trim; for (let i = 0; i < 16; i++) x.fillRect(i * 32 + 13, 0, 6, h);       // tonal pinstripe
  // soft folds, so the cloth never looks like plastic
  for (let i = 0; i < 26; i++) {
    const px = Math.random() * w, dark = i % 2;
    const g = x.createLinearGradient(px - 16, 0, px + 16, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, dark ? 'rgba(0,10,30,.13)' : 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(px - 16, 60 + Math.random() * 60, 32, h);
  }
  x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillRect(0, 0, w, 9);                                                                  // collar
  if (number != null) {
    x.font = '900 112px Archivo, Arial, sans-serif'; x.fillText(number, w * 0.5, h * 0.53);   // back
    x.font = '900 30px Archivo, Arial, sans-serif';
    for (const cx of [0, w]) x.fillText('SDP42', cx, h * 0.54);                             // chest, across the seam
    x.beginPath(); x.arc(34, h * 0.35, 9, 0, TAU); x.fill();                                // crest
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ------------------------------------------------------------ articulated footballer
export function makeFigure({ base, trim, number, shortsCol = '#c6d0db', socksCol = base, skin = 0, gloves, gold, look = 0 }) {
  const skinCol = SKINS[skin % SKINS.length], hairCol = HAIRS[look % HAIRS.length];
  const shirt = cached(`shirt|${base}|${trim}|${number}`, () => new THREE.MeshStandardMaterial({ map: shirtTexture(base, trim, number), roughness: 0.82, emissive: base, emissiveIntensity: 0 }));
  shirt.envMap = bodyMat.envMap; shirt.envMapIntensity = bodyMat.envMapIntensity;
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const mesh = (parent, g, m = bodyMat) => { const o = new THREE.Mesh(g, m); parent.add(o); return o; };

  const root = new THREE.Group();
  const body = group(root);               // whole-body lean and dives
  const pelvis = group(body, 0, 0.93);
  mesh(pelvis, hips(shortsCol));
  const boot = BOOTS[(look + skin) % BOOTS.length];
  const legs = [-1, 1].map((s) => {
    const hip = group(pelvis, 0.085 * s, -0.01); mesh(hip, thigh(shortsCol, skinCol));
    const knee = group(hip, 0, -0.43); mesh(knee, shin(socksCol, skinCol, boot));
    return { hip, knee };
  });
  const chest = group(pelvis);            // turns against the hips when running
  mesh(chest, trunk(), shirt); mesh(chest, neck(skinCol));
  const arms = [-1, 1].map((s, i) => {
    const sh = group(chest, 0.176 * s, 0.468); mesh(sh, upperArm(base, skinCol, gold && i === 0));
    const el = group(sh, 0, -0.27); mesh(el, foreArm(skinCol, gloves));
    sh.rotation.z = 0.1 * s;
    return { sh, el };
  });
  const headG = group(chest, 0, 0.72, 0.012);
  mesh(headG, head(skinCol, hairCol, look % 5, look % 4 === 1));
  root.scale.setScalar(FIGURE_SCALE);
  return { root, body, pelvis, chest, head: headG, legs, arms, shirt };
}

// ------------------------------------------------------------ staff: the same body, frozen in a pose
export function staffGeometry({ top, legsCol, skin = 0, look = 0, pose = 'stand', extra }) {
  const sk = SKINS[skin % SKINS.length];
  const P = { stand: { y: 0.93, hip: 0, knee: 0, sh: 0.1, el: -0.3 }, sit: { y: 0.5, hip: -1.5, knee: 1.45, sh: -0.55, el: -0.7 }, crouch: { y: 0.46, hip: -1.75, knee: 2.1, sh: -0.95, el: -1.35 } }[pose];
  const m = new THREE.Matrix4(), out = [];
  const put = (g, ...steps) => { const c = g.clone(); if (!c.index) c.setIndex([...Array(c.attributes.position.count).keys()]); c.deleteAttribute('uv'); for (const s of steps) c.applyMatrix4(s); out.push(c); };
  const rx = (a) => new THREE.Matrix4().makeRotationX(a), rz = (a) => new THREE.Matrix4().makeRotationZ(a), mv = (x, y, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z);
  const up = mv(0, P.y);
  put(hips(legsCol), up); put(paint(trunk().clone(), top), up); put(neck(sk), up);
  put(head(sk, HAIRS[look % HAIRS.length], look % 5, false), mv(0, 0.72, 0.012), up);
  for (const s of [-1, 1]) {
    put(thigh(legsCol, legsCol), rx(P.hip), mv(0.085 * s, 0), up);
    put(shin(legsCol, legsCol, '#15171c'), rx(P.knee), mv(0, -0.43), rx(P.hip), mv(0.085 * s, 0), up);
    put(upperArm(top, top), rx(P.sh), rz(0.12 * s), mv(0.19 * s, 0.47), up);
    put(foreArm(sk), rx(P.el), mv(0, -0.27), rx(P.sh), rz(0.12 * s), mv(0.19 * s, 0.47), up);
  }
  if (extra) extra(put, paint, up);
  m.identity();
  return mergeGeometries(out);
}

// ------------------------------------------------------------ spectator
// About 80 triangles. `part`: 0 torso, 1 head, 2 left arm, 3 right arm.
export function spectatorGeometry() {
  const tag = (g, v) => { g.deleteAttribute('uv'); g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)); return g; };
  const torso = turn([[0.15, 0.02], [0.19, 0.28], [0.2, 0.42], [0.06, 0.56]], 6).scale(1, 1, 0.66);
  const skull = new THREE.SphereGeometry(0.105, 7, 5).scale(0.9, 1.18, 1).translate(0, 0.69, 0.01);
  const arm = (s) => turn([[0.035, -0.4], [0.052, -0.2], [0.06, 0]], 4).translate(0.215 * s, 0.46, 0);
  return mergeGeometries([tag(torso, 0), tag(skull, 1), tag(arm(-1), 2), tag(arm(1), 3)]);
}
