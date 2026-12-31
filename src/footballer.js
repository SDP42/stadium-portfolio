// A footballer as sports games build one: a single continuous body over a 13-bone skeleton,
// so elbows, knees and shoulders bend instead of hinging; one painted texture sheet for skin,
// face and kit; and one material that treats skin, cloth, hair and boots differently.
// Everything is generated. No scans, downloads or likenesses.
import * as THREE from 'three';
import { SKINS, HAIRS, BOOTS, FIGURE_SCALE } from './people.js';

const TAU = Math.PI * 2;
const { smoothstep, lerp, clamp } = THREE.MathUtils;
const SKIN = 0, CLOTH = 1, HAIR = 2, BOOT = 3;
// bones: hips, chest, head, then left and right leg (hip, knee, foot) and arm (shoulder, elbow)
const B = { pelvis: 0, chest: 1, head: 2, hip: [3, 8], knee: [4, 9], foot: [5, 10], sh: [6, 11], el: [7, 12] };
const HIP = 0.93, KNEE = 0.49, ANKLE = 0.09, SHOULDER = 1.398, ELBOW = 1.128;
// texture sheet, in fractions of a 1024 x 512 canvas (v measured from the top)
const SHEET = { shirt: [0, 0, 0.5, 1], face: [0.5, 0, 0.5, 0.62], shorts: [0.5, 0.64, 0.25, 0.36], sock: [0.77, 0.64, 0.12, 0.36], sleeve: [0.91, 0.86, 0.08, 0.13], plain: [0.92, 0.72, 0.04, 0.08] };
const bell = (x, y, x0, y0, sx, sy) => Math.exp(-(((x - x0) / sx) ** 2) - ((y - y0) / sy) ** 2);
const noise = (x, y, z) => Math.sin(x * 1.7 + Math.sin(y * 2.3 + z)) * Math.sin(y * 1.9 + Math.sin(z * 2.1 + x)) * Math.sin(z * 1.6 + Math.sin(x * 1.3 + y));

// ------------------------------------------------------------ mesh builder
class Mesh {
  constructor() { this.p = []; this.uv = []; this.c = []; this.k = []; this.bi = []; this.bw = []; this.ix = []; this.seams = []; this.jobs = []; }
  // a grid of (rows + 1) x (cols + 1) points; at(i, j) gives { p, uv, c, bones: [a, b, weight of b] }
  // parts are only noted here and worked out by step(), so a detailed body can be spread over many frames
  grid(...part) { this.jobs.push(part); return this; }
  step() { if (this.jobs.length) { this.cut(...this.jobs.shift()); return null; } return this.build(); }
  cut(rows, cols, kind, at, { closed = true, patch = SHEET.plain } = {}) {
    const base = this.p.length / 3, mid = new THREE.Vector3();
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const o = at(closed && i === cols ? 0 : i / cols, j / rows, j), u = o.uv ? o.uv[0] ?? i / cols : i / cols, v = o.uv ? o.uv[1] : j / rows;
      this.p.push(...o.p); this.uv.push(patch[0] + patch[2] * (patch === SHEET.plain ? 0.5 : i === cols && closed ? 1 : u), 1 - (patch[1] + patch[3] * (patch === SHEET.plain ? 0.5 : v)));
      this.c.push(...o.c); this.k.push(kind); const [a, b, w] = o.bones; this.bi.push(a, b, 0, 0); this.bw.push(1 - w, w, 0, 0); mid.x += o.p[0]; mid.y += o.p[1]; mid.z += o.p[2];
    }
    mid.divideScalar((rows + 1) * (cols + 1));
    // work out which way round the faces go, so every surface looks outward
    const V = (n) => new THREE.Vector3().fromArray(this.p, n * 3), at0 = (i, j) => base + j * (cols + 1) + i; let vote = 0;
    for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 3) { const a = V(at0(i, j)), n = V(at0(i + 1, j)).sub(a).cross(V(at0(i, j + 1)).sub(a)), axis = new THREE.Vector3(); for (let q = 0; q < cols; q += Math.max(1, cols >> 2)) axis.add(V(at0(q, j))); axis.divideScalar(Math.ceil(cols / Math.max(1, cols >> 2))); vote += Math.sign(n.dot(a.sub(axis))) * n.length(); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = at0(i, j), b = at0(i + 1, j), c = at0(i, j + 1), d = at0(i + 1, j + 1); if (vote > 0) this.ix.push(a, b, c, b, d, c); else this.ix.push(a, c, b, b, c, d); }
    if (closed) for (let j = 0; j <= rows; j++) this.seams.push([at0(0, j), at0(cols, j)]);
  }
  // a tube through rings [y, radius x, radius z, centre x, centre z]; angle 0 faces left, a quarter turn faces front
  tube(rings, cols, kind, { color, bones, bump, patch, power = 2, sub = 2 }) {
    const rows = (rings.length - 1) * sub;
    return this.grid(rows, cols, kind, (u, v, j) => {
      const f = Math.min(j / sub, rings.length - 1.0001), n = Math.floor(f), t = f - n, R = (q) => { const [a, b, c, d] = [rings[Math.max(0, n - 1)], rings[n], rings[n + 1], rings[Math.min(rings.length - 1, n + 2)]].map((r) => r[q] || 0); return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
      const a = Math.PI - TAU * u, cx = Math.cos(a), sz = Math.sin(a), y = R(0), e = 2 / power, g = bump ? bump(cx, sz, y) : 0;
      const p = [R(3) + Math.sign(cx) * Math.abs(cx) ** e * (R(1) + g), y, R(4) + Math.sign(sz) * Math.abs(sz) ** e * (R(2) + g)];
      return { p, uv: [undefined, v], c: color(y, cx, sz, v), bones: bones(y, p[0]) };
    }, { patch });
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setIndex(this.ix); g.computeVertexNormals();
    const n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3();
    for (const [i, j] of this.seams) { a.fromBufferAttribute(n, i).add(b.fromBufferAttribute(n, j)).normalize(); n.setXYZ(i, a.x, a.y, a.z); n.setXYZ(j, a.x, a.y, a.z); }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(this.k, 1));
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.bi, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.bw, 4));
    return g;
  }
}

// ------------------------------------------------------------ the head
// More columns point forward, because that is where the features are.
const turnOf = (s) => TAU * (0.45 * s + 2.2 * s * s * s);
const HEAD = [0, HIP + 0.715, 0.014], BIG = 1.04;
function headPoint(s, v) {
  const a = turnOf(s), f = Math.PI * v, y0 = Math.cos(f), r = Math.sin(f), low = smoothstep(-y0, 0.05, 0.95), front = Math.cos(a);
  let x = Math.sin(a) * r * 0.077 * (1 - low * 0.24), y = y0 * (y0 < 0 ? 0.118 : 0.113), z = front * r * (front > 0 ? 0.09 : 0.1);
  if (front > 0) z *= 1 - low * 0.02; else z *= 1 - low * 0.42;                       // jaw in front, neck tucked in behind
  if (y > 0) x *= 1 + 0.05 * Math.sin(y0 * Math.PI);
  if (front > 0) {
    const m = Math.abs(x), k = smoothstep(front, 0, 0.35);
    z += k * (0.024 * bell(m, y, 0, -0.021, 0.0105, 0.012) + 0.015 * bell(m, y, 0, 0.002, 0.0085, 0.022) + 0.007 * bell(m, y, 0.0115, -0.027, 0.006, 0.007)   // nose
      - 0.0125 * bell(m, y, 0.031, 0.013, 0.015, 0.0105) + 0.0065 * bell(m, y, 0.031, 0.0125, 0.0115, 0.0065)                                              // eyes in their sockets
      + 0.0055 * bell(m, y, 0.026, 0.033, 0.024, 0.0075) + 0.0045 * bell(m, y, 0.046, -0.014, 0.016, 0.014)                                                 // brow and cheekbones
      + 0.0075 * bell(m, y, 0, -0.0515, 0.018, 0.0045) + 0.0075 * bell(m, y, 0, -0.0615, 0.015, 0.005) - 0.004 * bell(m, y, 0, -0.0565, 0.022, 0.002)        // lips
      - 0.004 * bell(m, y, 0, -0.074, 0.02, 0.005) + 0.011 * bell(m, y, 0, -0.095, 0.019, 0.013) - 0.004 * bell(m, y, 0.041, -0.05, 0.014, 0.018));          // chin and cheeks
  }
  return [x, y, z];
}
// where hair starts: forehead in front, over the ears at the sides, the nape behind
const hairline = (a) => { const f = Math.abs(a) / Math.PI; return lerp(lerp(0.064, 0.03, smoothstep(f, 0.2, 0.33)), -0.05, smoothstep(f, 0.4, 0.72)); };

function addHead(m, hair, style, level) {
  const cols = [60, 34, 18][level], rows = [46, 28, 15][level], white = [1, 1, 1], H = new THREE.Color(hair), bone = [B.head, B.head, 0], put = (p) => [p[0] * BIG + HEAD[0], p[1] * BIG + HEAD[1], p[2] * BIG + HEAD[2]];
  m.grid(rows, cols, SKIN, (u, v) => ({ p: put(headPoint(u - 0.5, v)), uv: [undefined, v], c: white, bones: bone }), { patch: SHEET.face });
  const height = [0.009, 0.013, 0.009, 0.007, 0.0035][style], rough = [0.0028, 0.008, 0.0035, 0.0018, 0.0006][style];
  m.grid(Math.round(rows * 0.8), cols, HAIR, (u, v) => {
    const s = u - 0.5, a = turnOf(s), p = headPoint(s, v * 0.76), over = smoothstep(p[1] - hairline(a) + 0.004 * Math.sin(a * 23 + style), -0.004, 0.02), n = noise(p[0] * 95 + style, p[1] * 95, p[2] * 95);
    let lift = lerp(-0.007, height + rough * n, over); if (style === 2) lift += over * 0.02 * bell(p[0], p[2], 0.008, 0.055, 0.05, 0.045) * smoothstep(p[1], 0.05, 0.1);
    if (style !== 1 && style !== 3) lift -= over * height * 0.55 * smoothstep(Math.abs(a), 0.9, 1.5) * smoothstep(-p[1], -0.075, 0);          // shorter at the sides
    const l = Math.hypot(...p) || 1, shade = (style === 4 ? 1.25 : 0.95) + 0.35 * n + 0.15 * smoothstep(p[1], 0.03, 0.12);
    return { p: put(p.map((q) => q * (1 + lift / l))), c: [H.r * shade, H.g * shade, H.b * shade], bones: bone };
  });
  if (style === 3) m.grid(8, 12, HAIR, (u, v) => { const f = Math.PI * v, a = TAU * u; return { p: put([Math.cos(a) * Math.sin(f) * 0.03, 0.058 + Math.cos(f) * 0.03, -0.118 + Math.sin(a) * Math.sin(f) * 0.028]), c: [H.r, H.g, H.b], bones: bone }; });
  return bone;
}

// ------------------------------------------------------------ the body
function sculptBody({ skin, hair, style, boot, gloves, level }) {
  const fine = level === 0, m = new Mesh(), S = new THREE.Color(skin), n = [1, 0.6, 0.36][level], C = (k) => Math.max(6, Math.round(k * n)), sub = [3, 2, 1][level];
  const skinTone = (shade = () => 1) => (...a) => { const k = shade(...a); return [S.r * k, S.g * lerp(1, k, 1.06), S.b * lerp(1, k, 1.08)]; }, cloth = (shade = () => 1) => (...a) => { const k = shade(...a); return [k, k, k]; };
  const flat = (hex) => { const c = new THREE.Color(hex); return (y, x, z) => { const k = 0.82 + 0.18 * smoothstep(z, -1, 0.6); return [c.r * k, c.g * k, c.b * k]; }; };
  const bone = addHead(m, hair, style, level);
  for (const s of [-1, 1]) m.grid(8, C(12), SKIN, (u, v) => { // ears
    const f = Math.PI * v, a = TAU * u, r = Math.sin(f), dish = 1 - 0.55 * bell(Math.cos(a) * r, Math.cos(f), s * 0.9, 0.1, 0.7, 0.6), k = 0.8 + 0.2 * r;
    return { p: [HEAD[0] + s * 0.0765 + Math.cos(a) * r * 0.0085 * dish + s * 0.006 * Math.cos(f) * 0.6, HEAD[1] - 0.004 + Math.cos(f) * (0.029 - 0.004 * Math.sin(a) * r), HEAD[2] - 0.006 + Math.sin(a) * r * 0.0165 - 0.006 * Math.cos(f)], c: [S.r * k, S.g * k * 0.93, S.b * k * 0.92], bones: bone };
  });
  // neck, set between chest and head so it twists between the two
  m.tube([[1.67, 0.048, 0.05, 0, -0.012], [1.6, 0.05, 0.054, 0, -0.012], [1.555, 0.054, 0.058, 0, -0.016], [1.51, 0.061, 0.061, 0, -0.016], [1.46, 0.08, 0.064, 0, -0.014]], C(24), SKIN, {
    color: skinTone((y, x, z) => 0.8 + 0.2 * smoothstep(1.62 - y, -0.02, 0.06) - 0.1 * smoothstep(1.54 - y, 0, 0.05)), bones: (y) => [B.chest, B.head, smoothstep(y, 1.53, 1.64)], sub,
    bump: (x, z, y) => 0.005 * bell(Math.abs(x), y, 0.42, 1.55, 0.2, 0.06) * (z > 0 ? 1 : 0) + 0.004 * bell(x, y, 0, 1.6, 0.25, 0.018) * (z > 0 ? 1 : 0) });
  // the shirt: a loose hem over the shorts, chest, shoulder slope and a collar that turns in
  m.tube([[0.85, 0.15, 0.112, 0, -0.003], [0.8, 0.181, 0.144, 0, -0.004], [0.87, 0.177, 0.137, 0, -0.003], [0.97, 0.166, 0.122, 0, 0.002], [1.07, 0.155, 0.112, 0, 0.006], [1.17, 0.162, 0.115, 0, 0.008], [1.26, 0.177, 0.121, 0, 0.007], [1.335, 0.186, 0.12, 0, 0.002], [1.39, 0.18, 0.111, 0, -0.004], [1.435, 0.152, 0.096, 0, -0.01], [1.464, 0.12, 0.084, 0, -0.013], [1.486, 0.09, 0.077, 0, -0.014], [1.502, 0.073, 0.071, 0, -0.014], [1.488, 0.062, 0.06, 0, -0.014]], C(44), CLOTH, {
    patch: SHEET.shirt, power: 2.25, sub, color: cloth((y, x, z, v) => (v < 0.05 ? 0.45 : 1) * (1 - 0.3 * bell(Math.abs(x), y, 1, 1.27, 0.35, 0.09)) * (v > 0.965 ? 0.55 : 1)),
    bones: (y) => [B.pelvis, B.chest, smoothstep(y, 0.9, 1.12)],
    bump: (x, z, y) => (z > 0 ? 0.009 * bell(Math.abs(x), y, 0.45, 1.31, 0.3, 0.05) : 0.007 * bell(Math.abs(x), y, 0.5, 1.33, 0.28, 0.08) - 0.006 * bell(x, y, 0, 1.2, 0.16, 0.16)) + 0.005 * Math.sin(Math.atan2(z, x) * 7 + y * 9) * smoothstep(1.08 - y, 0, 0.22) });
  // shorts: a seat and two loose legs with an open hem
  m.tube([[1.03, 0.135, 0.094, 0, 0.002], [0.95, 0.143, 0.103, 0, 0], [0.88, 0.152, 0.114, 0, -0.003], [0.82, 0.155, 0.118, 0, -0.005], [0.79, 0.1, 0.08, 0, -0.002]], C(30), CLOTH, { patch: SHEET.shorts, sub, power: 2.2, color: cloth((y) => 0.7 + 0.3 * smoothstep(0.86 - y, -0.02, 0.06)), bones: () => [B.pelvis, B.pelvis, 0] });
  [-1, 1].forEach((s, i) => {
    const hip = (y) => [B.pelvis, B.hip[i], smoothstep(0.835 - y, 0, 0.13)], knee = (y) => [B.hip[i], B.knee[i], smoothstep(KNEE + 0.055 - y, 0, 0.11)], X = 0.085 * s;
    m.tube([[0.9, 0.066, 0.095, X * 0.9, -0.004], [0.84, 0.087, 0.117, X, -0.006], [0.76, 0.093, 0.116, X * 1.06, -0.002], [0.69, 0.097, 0.114, X * 1.1, 0.002], [0.645, 0.1, 0.115, X * 1.12, 0.003], [0.652, 0.094, 0.108, X * 1.12, 0.003], [0.7, 0.078, 0.09, X * 1.05, 0]], C(26), CLOTH, { patch: SHEET.shorts, sub, bones: hip,
      color: cloth((y, x, z, v) => (v > 0.7 ? 0.4 : 1) * (1 - 0.35 * bell(x, y, -s, 0.8, 0.6, 0.12))), bump: (x, z, y) => 0.0055 * Math.sin(Math.atan2(z, x) * 5 + s + y * 14) * smoothstep(0.8 - y, 0, 0.14) });
    // thigh, kneecap and the top of the shin
    m.tube([[0.76, 0.076, 0.086, X * 1.04, 0], [0.68, 0.073, 0.082, X * 1.04, 0.003], [0.6, 0.064, 0.073, X * 1.02, 0.005], [0.54, 0.055, 0.062, X, 0.004], [0.49, 0.053, 0.058, X, 0.004], [0.445, 0.05, 0.053, X, -0.002], [0.4, 0.05, 0.054, X, -0.008]], C(24), SKIN, { sub, bones: (y) => (y > 0.6 ? hip(y) : knee(y)),
      color: skinTone((y, x, z) => 0.72 + 0.28 * smoothstep(0.7 - y, 0, 0.1) - 0.08 * bell(x, y, 0, 0.455, 0.5, 0.02)),
      bump: (x, z, y) => (z > 0 ? 0.008 * bell(x, y, 0, 0.495, 0.42, 0.028) + 0.005 * bell(x, y, -0.45 * s, 0.57, 0.3, 0.04) + 0.004 * bell(x, y, 0.4 * s, 0.6, 0.3, 0.05) : 0.004 * bell(Math.abs(x), y, 0.5, 0.56, 0.25, 0.06)) });
    // sock over the calf, its folded top, and the shin pad underneath
    m.tube([[0.41, 0.048, 0.05, X, -0.007], [0.424, 0.056, 0.0595, X, -0.007], [0.395, 0.0565, 0.06, X, -0.009], [0.37, 0.054, 0.059, X, -0.011], [0.31, 0.054, 0.064, X, -0.014], [0.25, 0.05, 0.059, X, -0.013], [0.18, 0.04, 0.047, X, -0.009], [0.12, 0.034, 0.04, X, -0.007], [0.07, 0.034, 0.042, X, -0.006]], C(22), CLOTH, { patch: SHEET.sock, sub, color: cloth((y, x, z) => 0.86 + 0.14 * smoothstep(z, -1, 0.4)),
      bones: (y) => [B.knee[i], B.foot[i], smoothstep(ANKLE + 0.045 - y, 0, 0.08)], bump: (x, z, y) => (z > 0 ? 0.004 * bell(x, y, 0, 0.27, 0.6, 0.09) : 0.006 * bell(Math.abs(x), y, 0.42, 0.33, 0.3, 0.06)) + 0.0014 * Math.sin(y * 260) * smoothstep(0.15 - y, 0, 0.03) });
    // boot: cross-sections from heel to toe, [z, half width, sole, top]
    const sections = [[-0.068, 0.006, 0.05, 0.07], [-0.06, 0.026, 0.032, 0.1], [-0.035, 0.035, 0.027, 0.118], [0, 0.038, 0.027, 0.112], [0.035, 0.039, 0.028, 0.092], [0.075, 0.044, 0.026, 0.078], [0.115, 0.046, 0.025, 0.067], [0.15, 0.039, 0.028, 0.057], [0.172, 0.022, 0.033, 0.05], [0.18, 0.004, 0.039, 0.044]], bc = new THREE.Color(boot).multiplyScalar(boot === '#f4f6f8' ? 0.62 : 1), sole = new THREE.Color(boot === '#15171c' ? '#d9dee4' : '#1a1c21'), rows = (sections.length - 1) * sub;
    m.grid(rows, C(20), BOOT, (u, v) => {
      const f = Math.min(v * (sections.length - 1), sections.length - 1.001), q = Math.floor(f), t = f - q, e = t * t * (3 - 2 * t), [z, w, lo, hi] = sections[q].map((a, k) => lerp(a, sections[q + 1][k], k ? e : t)), a = TAU * u, sy = Math.sin(a), cx = Math.cos(a);
      const y = sy < 0 ? (lo + hi) / 2 + Math.sign(sy) * Math.abs(sy) ** 0.5 * (hi - lo) / 2 : (lo + hi) / 2 + sy * (hi - lo) / 2, c = sy < -0.62 ? sole : bc, lace = sy > 0.86 && z > 0.02 && z < 0.09 ? 0.75 + 0.5 * (Math.sin(z * 420) > 0) : 1;
      return { p: [X + s * 0.004 * smoothstep(z, 0.05, 0.15) + Math.sign(cx) * Math.abs(cx) ** 0.8 * w, y, z], c: [c.r * lace, c.g * lace, c.b * lace], bones: [B.foot[i], B.foot[i], 0] };
    });
    // sleeve, set into the shirt so the shoulder rolls with the arm
    const arm = (y, x) => [B.chest, B.sh[i], clamp(smoothstep(Math.abs(x), 0.12, 0.2) * smoothstep(1.47 - y, -0.02, 0.09), 0, 1)], elbow = (y) => [B.sh[i], B.el[i], smoothstep(ELBOW + 0.045 - y, 0, 0.09)], A = 0.185 * s;
    m.tube([[1.425, 0.02, 0.04, 0.12 * s, -0.006], [1.424, 0.045, 0.06, 0.14 * s, -0.006], [1.404, 0.058, 0.073, 0.163 * s, -0.004], [1.37, 0.064, 0.077, 0.177 * s, -0.002], [1.31, 0.063, 0.074, A, 0], [1.25, 0.064, 0.072, A * 1.01, 0.001], [1.205, 0.067, 0.074, A * 1.02, 0.002], [1.211, 0.061, 0.068, A * 1.02, 0.002], [1.26, 0.048, 0.054, A, 0]], C(24), CLOTH, { sub, bones: arm, patch: SHEET.sleeve,
      color: cloth((y, x, z, v) => (v > 0.78 ? 0.42 : 1) * (1 - 0.28 * bell(x, y, -s, 1.3, 0.55, 0.1))), bump: (x, z, y) => 0.0035 * Math.sin(Math.atan2(z, x) * 4 + y * 30 + s) * smoothstep(1.36 - y, 0, 0.1) });
    m.tube([[1.3, 0.044, 0.05, A, 0], [1.24, 0.045, 0.052, A, 0.002], [1.18, 0.0405, 0.046, A, 0.001], [1.13, 0.0365, 0.0395, A, -0.002], [1.08, 0.041, 0.0415, A, 0.001], [1.03, 0.038, 0.038, A, 0.003], [0.97, 0.03, 0.031, A, 0.004], [0.915, 0.0235, 0.029, A, 0.005], [0.885, 0.02, 0.03, A, 0.006]], C(20), SKIN, { sub, bones: elbow,
      color: skinTone((y) => 0.74 + 0.26 * smoothstep(1.23 - y, 0, 0.06)), bump: (x, z, y) => (z > 0 ? 0.005 * bell(x, y, 0, 1.225, 0.5, 0.045) : 0.004 * bell(x, y, 0, 1.24, 0.6, 0.05) + 0.004 * bell(x, y, 0, 1.128, 0.4, 0.016)) });
    // hand: palm, four fingers, thumb. Keepers wear padded gloves
    const fat = gloves ? 1.55 : 1, hc = gloves ? flat(gloves) : skinTone((y, x, z) => 0.9 + 0.1 * z), hand = () => [B.el[i], B.el[i], 0], kind = gloves ? CLOTH : SKIN;
    m.tube([[0.905, 0.017 * fat, 0.025 * fat, A, 0.006], [0.875, 0.0165 * fat, 0.033 * fat, A, 0.007], [0.84, 0.016 * fat, 0.041 * fat, A * 0.995, 0.008], [0.805, 0.013 * fat, 0.04 * fat, A * 0.985, 0.008], [0.796, 0.005, 0.03, A * 0.98, 0.008]], C(14), kind, { sub: 2, color: hc, bones: hand });
    const finger = (z, len, r, x0, y0, out) => m.tube([[y0, r * fat, r * fat, x0, z], [y0 - len * 0.45, r * 0.95 * fat, r * 0.95 * fat, x0 - s * 0.004, z + out * 0.4], [y0 - len * 0.85, r * 0.85 * fat, r * 0.85 * fat, x0 - s * 0.015, z + out], [y0 - len, r * 0.3, r * 0.3, x0 - s * 0.02, z + out]], 7, kind, { sub: 1, color: hc, bones: hand });
    if (fine) [[-0.022, 0.056], [-0.002, 0.066], [0.018, 0.07], [0.037, 0.062]].forEach(([z, len]) => finger(z, len, 0.0088, A * 0.985, 0.81, 0)); else finger(0.008, 0.07, 0.024, A * 0.985, 0.815, 0);
    finger(0.036, 0.062, 0.0105, A * 0.985, 0.868, 0.022);
  });
  return m;
}

// ------------------------------------------------------------ the painted sheet
function paintSheet({ club, base, trim, number, name, shorts, socks, skin, hair, beard, gold, seed, size }) {
  const cv = document.createElement('canvas'); cv.width = size; cv.height = size / 2; const x = cv.getContext('2d'), W = 1024, Hh = 512; x.scale(size / W, size / W);
  let q = seed * 7919 + 13; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647); const box = ([a, b, w, h]) => [a * W, b * Hh, w * W, h * Hh];
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, Hh); x.textAlign = 'center'; x.textBaseline = 'middle';
  // shirt. Its rows run from hem to collar, so the top of the sheet is the hem and text is flipped
  { const [, , w, h] = box(SHEET.shirt); x.save(); x.beginPath(); x.rect(0, 0, w, h); x.clip();
    x.fillStyle = base; x.fillRect(0, 0, w, h); x.globalAlpha = 0.55; x.fillStyle = trim; for (let i = 0; i < 32; i++) x.fillRect(i * 16 + 6, 0, 3, h); x.globalAlpha = 1;
    x.fillStyle = '#ffffff'; x.fillRect(0, h * 0.915, w, h * 0.085); x.fillRect(0, h * 0.075, w, 5);
    const write = (s, px, py, f, fill, line) => { x.save(); x.translate(px, py * h); x.scale(1, -1); x.font = f; if (line) { x.lineWidth = 5; x.strokeStyle = line; x.strokeText(s, 0, 0); } x.fillStyle = fill; x.fillText(s, 0, 0); x.restore(); };
    const F = w * 0.25, K = w * 0.75, dark = gold ? '#2b1c00' : '#0d2340';
    if (number != null) { write(number, K, 0.47, '900 128px Archivo, Arial, sans-serif', '#fff', dark); write(name || '', K, 0.685, '800 24px Archivo, Arial, sans-serif', '#fff'); write(club, F, 0.5, '900 34px Archivo, Arial, sans-serif', '#fff'); write(number, F - 30, 0.66, '800 20px Archivo, Arial, sans-serif', '#fff');
      x.fillStyle = '#fff'; const crest = (k, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(F + 32 - 10 * k, 0.66 * h + 10 * k); x.lineTo(F + 32 + 10 * k, 0.66 * h + 10 * k); x.lineTo(F + 32 + 9 * k, 0.66 * h - 5 * k); x.lineTo(F + 32, 0.66 * h - 13 * k); x.lineTo(F + 32 - 9 * k, 0.66 * h - 5 * k); x.fill(); }; crest(1, '#fff'); crest(0.72, dark); }
    else { x.fillStyle = trim; x.fillRect(0, h * 0.44, w, 16); }
    x.restore(); }
  { const [a, b, w, h] = box(SHEET.shorts); x.fillStyle = shorts; x.fillRect(a - 6, b - 6, w + 12, h + 12); x.fillStyle = base; for (const u of [0, 0.5, 1]) x.fillRect(a + u * w - 5, b, 10, h); if (number != null) { x.font = '800 26px Archivo, Arial, sans-serif'; x.fillText(number, a + w * 0.3, b + h * 0.42); } }
  { const [a, b, w, h] = box(SHEET.sleeve); x.fillStyle = base; x.fillRect(a - 6, b - 8, w + 12, h + 16); x.globalAlpha = 0.55; x.fillStyle = trim; for (let i = 0; i < 8; i++) x.fillRect(a + i * 10 + 3, b, 2, h); x.globalAlpha = 1; x.fillStyle = '#fff'; x.fillRect(a - 6, b + h * 0.68, w + 12, h * 0.09); }
  { const [a, b, w, h] = box(SHEET.sock); x.fillStyle = socks; x.fillRect(a - 4, b - 4, w + 8, h + 8); x.fillStyle = '#fff'; x.fillRect(a - 4, b + h * 0.14, w + 8, h * 0.05); x.fillRect(a - 4, b + h * 0.22, w + 8, h * 0.025); }
  // face: x and y here are metres on the head, so paint lands on the sculpted features
  const [fx, fy, fw, fh] = box(SHEET.face), col = new THREE.Color(skin), css = (r, g, bl, al) => `rgba(${r},${g},${bl},${al})`, X = (m) => { const a = Math.asin(clamp(m / 0.077, -1, 1)); let lo = -0.5, hi = 0.5; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (turnOf(mid) < a) lo = mid; else hi = mid; } return fx + (0.5 + lo) * fw; }, Y = (m) => fy + (Math.acos(clamp(m / (m < 0 ? 0.118 : 0.113), -1, 1)) / Math.PI) * fh;
  x.save(); x.beginPath(); x.rect(fx, fy, fw, fh); x.clip(); x.fillStyle = skin; x.fillRect(fx, fy, fw, fh);
  const blob = (mx, my, rx, ry, c) => { const px = X(mx), py = Y(my), a = Math.abs(X(mx + rx) - X(mx - rx)) / 2, b = Math.abs(Y(my + ry) - Y(my - ry)) / 2; x.save(); x.translate(px, py); x.scale(a, b); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, c); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); };
  for (let i = 0; i < 700; i++) { x.fillStyle = rnd() < 0.5 ? css(80, 30, 15, 0.05) : css(255, 220, 190, 0.05); const r = 1 + rnd() * 2.5; x.fillRect(fx + rnd() * fw, fy + rnd() * fh, r, r); } // pores and freckles
  for (const s of [-1, 1]) { blob(0.045 * s, -0.022, 0.024, 0.02, css(200, 70, 50, 0.17)); blob(0.031 * s, 0.014, 0.021, 0.015, css(60, 22, 12, 0.36)); blob(0.055 * s, -0.05, 0.02, 0.03, css(50, 20, 10, 0.16)); blob(0.012 * s, -0.034, 0.0055, 0.0035, css(35, 10, 5, 0.75)); }
  blob(0, -0.02, 0.013, 0.014, css(255, 200, 170, 0.14)); blob(0, -0.04, 0.012, 0.007, css(50, 20, 10, 0.2)); blob(0, -0.075, 0.022, 0.006, css(50, 20, 10, 0.26)); blob(0, 0.05, 0.045, 0.014, css(255, 225, 200, 0.1));
  const h = new THREE.Color(hair).convertLinearToSRGB(), hc = (a) => css(Math.round(h.r * 255), Math.round(h.g * 255), Math.round(h.b * 255), a);
  const stubble = beard ? 0.34 : 0.13; for (let i = 0; i < (beard ? 5200 : 2200); i++) { const mx = (rnd() * 2 - 1) * 0.07, my = -0.115 + rnd() * 0.09, jaw = my < -0.066 || Math.abs(mx) > 0.036 + (my + 0.066) * 0.2 || (my > -0.047 && my < -0.036 && Math.abs(mx) < 0.024); if (!jaw || my > -0.036 && Math.abs(mx) < 0.052) continue; x.fillStyle = hc(stubble); x.fillRect(X(mx), Y(my), 1.4, 2.6); }
  if (beard) { blob(0, -0.093, 0.052, 0.028, hc(0.62)); for (const s of [-1, 1]) blob(0.056 * s, -0.066, 0.026, 0.042, hc(0.6)); blob(0, -0.041, 0.024, 0.005, hc(0.5)); }
  // lips
  { const L = (y0, y1, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(X(-0.023), Y(-0.0568)); x.quadraticCurveTo(X(-0.009), Y(y0), X(0), Y(y0 - 0.001)); x.quadraticCurveTo(X(0.009), Y(y0), X(0.023), Y(-0.0568)); x.quadraticCurveTo(X(0), Y(y1), X(-0.023), Y(-0.0568)); x.fill(); }; const dk = col.r < 0.3; L(-0.047, -0.058, dk ? css(105, 48, 42, 0.8) : css(158, 84, 70, 0.5)); L(-0.056, -0.07, dk ? css(130, 66, 58, 0.75) : css(176, 98, 82, 0.45)); x.strokeStyle = css(50, 14, 10, 0.85); x.lineWidth = 1.6; x.beginPath(); x.moveTo(X(-0.024), Y(-0.0562)); x.quadraticCurveTo(X(0), Y(-0.0585), X(0.024), Y(-0.0562)); x.stroke(); }
  const iris = ['#3b2314', '#2a1a10', '#5a4326', '#1d120c', '#46606e'][seed % 5];
  for (const s of [-1, 1]) {
    const cx = X(0.031 * s), cy = Y(0.0125), w = Math.abs(X(0.0435 * s) - X(0.0185 * s)) / 2, hh = Math.abs(Y(0.0185) - Y(0.0068)) / 2; const lid = () => { x.beginPath(); x.moveTo(cx - w, cy + hh * 0.15); x.quadraticCurveTo(cx - s * w * 0.1, cy - hh * 1.75, cx + w, cy + hh * 0.05); x.quadraticCurveTo(cx, cy + hh * 1.35, cx - w, cy + hh * 0.15); };
    x.save(); lid(); x.fillStyle = '#a3978e'; x.fill(); x.clip(); x.fillStyle = iris; x.beginPath(); x.ellipse(cx, cy - hh * 0.05, w * 0.5, hh * 1.25, 0, 0, TAU); x.fill(); x.fillStyle = '#050304'; x.beginPath(); x.ellipse(cx, cy - hh * 0.05, w * 0.24, hh * 0.6, 0, 0, TAU); x.fill(); x.fillStyle = 'rgba(30,12,8,.4)'; x.fillRect(cx - w, cy - hh * 1.6, w * 2, hh * 0.95); x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(cx + w * 0.1, cy - hh * 0.45, 2, 2); x.restore();
    x.strokeStyle = css(24, 10, 7, 0.9); x.lineWidth = 2; x.beginPath(); x.moveTo(cx - w, cy + hh * 0.15); x.quadraticCurveTo(cx - s * w * 0.1, cy - hh * 1.75, cx + w, cy + hh * 0.05); x.stroke();
    for (let i = 0; i < 90; i++) { const t = rnd(), mx = s * lerp(0.013, 0.05, t), my = 0.0285 + 0.0075 * Math.sin(t * 2.3) - 0.003 * t + (rnd() - 0.5) * 0.0062 * (1 - t * 0.6); x.strokeStyle = hc(0.7); x.lineWidth = 1.3; x.beginPath(); x.moveTo(X(mx), Y(my)); x.lineTo(X(mx + s * 0.0035), Y(my + 0.0016)); x.stroke(); }
  }
  x.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ------------------------------------------------------------ the material
// One shader for every player. Skin lets a little red light through at its edges and shines with
// sweat, cloth is matt with folds that follow the body, hair catches streaks, boots are polished.
const env = { map: null, power: 0.35 };
export const setFigureLight = (map, power) => { env.map = map; env.power = power; };
function material(map, base) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.8, metalness: 0, emissive: base, emissiveIntensity: 0, envMap: env.map, envMapIntensity: env.power });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind; varying float vKind; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = kind; vRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vKind; varying vec3 vRest;
      float fold(vec3 p){ float a = sin(p.y * 34. + sin(p.x * 21. + p.z * 9.) * 1.9 + p.z * 12.), b = sin(p.y * 15. - p.x * 26. + sin(p.y * 24.) * 1.3); return a * .0011 + b * .0016 + sin(p.x * 900.) * sin(p.y * 900.) * .00006; }`)
      .replace('#include <roughnessmap_fragment>', 'float skinK = 1. - step(.5, vKind), clothK = step(.5, vKind) * step(vKind, 1.5), hairK = step(1.5, vKind) * step(vKind, 2.5), bootK = step(2.5, vKind);\nfloat roughnessFactor = skinK * .47 + clothK * .86 + hairK * .5 + bootK * .28;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float h = clothK * fold(vRest) + hairK * sin(atan(vRest.x, vRest.z) * 90. + vRest.y * 60.) * .0005; vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1), near = smoothstep(26., 9., length(vViewPosition));
          normal = normalize(abs(det) * normal - near * sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }
        { float edge = 1. - saturate(dot(normal, normalize(vViewPosition))); diffuseColor.rgb *= mix(vec3(1.), vec3(1.3, .98, .9), skinK * edge * edge); diffuseColor.rgb += clothK * edge * edge * edge * .06; }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= clothK;');
  };
  m.customProgramCacheKey = () => 'footballer';
  return m;
}

// ------------------------------------------------------------ putting one together
// `look` describes a player: skin (index), hair, style (0 short, 1 curls, 2 quiff, 3 tied back,
// 4 cropped), beard, boots, height in metres and build (1 is average).
const shapes = new Map(), waiting = new Map();
const whole = (m) => { let g = null; while (!g) g = m.step(); return g; };
// The close-up bodies are slow to work out and nobody is close at first, so they are made a little at
// a time between frames; a player the camera is heading for goes to the front of the queue.
const sculptNext = (key) => { if (waiting.keys().next().value === key) return; const all = [...waiting], m = waiting.get(key); waiting.clear(); waiting.set(key, m); for (const [k, v] of all) waiting.set(k, v); };
export function sculptWaiting(ms) {
  for (const t = performance.now(); waiting.size && performance.now() - t < ms;) { const [key, m] = waiting.entries().next().value, g = m.step(); if (g) { shapes.set(key, g); waiting.delete(key); } }
}
export function makeFigure({ club = 'SDP42', base, trim, number = null, name, shortsCol = '#eef2f6', socksCol = base, gloves, gold, look, seed = 0, fine = true }) {
  const { skin = 0, hair = HAIRS[0], style = 0, beard = false, boots = BOOTS[0], height = 1.82, build = 1 } = look;
  const nameOf = (level) => [skin, hair, style, boots, gloves, level].join('|'), sculpt = (level) => sculptBody({ skin: SKINS[skin], hair, style, boot: boots, gloves, level });
  const shape = (level) => { const key = nameOf(level); if (!shapes.has(key)) shapes.set(key, whole(sculpt(level))); return shapes.get(key); };
  const names = [0, 1, 2].map(nameOf), far = shape(2);
  for (const level of fine ? [1, 0] : [1]) if (!shapes.has(names[level]) && !waiting.has(names[level])) waiting.set(names[level], sculpt(level));
  const shirt = material(paintSheet({ club, base, trim, number, name, shorts: shortsCol, socks: socksCol, skin: SKINS[skin], hair, beard, gold, seed: seed + 1, size: fine ? 1024 : 512 }), base);
  const bones = [], bone = (i, parent, x, y, z = 0) => { const b = new THREE.Bone(); b.position.set(x, y, z); parent.add(b); bones[i] = b; return b; };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); // body: whole-body lean and dives
  const pelvis = bone(B.pelvis, body, 0, HIP), chest = bone(B.chest, pelvis, 0, 0), head = bone(B.head, chest, 0, 0.72, 0.012);
  const legs = [-1, 1].map((s, i) => { const hip = bone(B.hip[i], pelvis, 0.085 * s, -0.01), knee = bone(B.knee[i], hip, 0, -0.43); return { hip, knee, foot: bone(B.foot[i], knee, 0, -0.4) }; });
  const arms = [-1, 1].map((s, i) => { const sh = bone(B.sh[i], chest, 0.176 * s, SHOULDER - HIP); return { sh, el: bone(B.el[i], sh, 0.009 * s, ELBOW - SHOULDER) }; });
  const mesh = new THREE.SkinnedMesh(far, shirt); root.add(mesh); root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(bones); mesh.bind(skeleton); skeleton.computeBoneTexture();
  // The renderer would upload each skeleton in the middle of drawing, and on tile-based GPUs every
  // such upload makes it store and reload the whole picture. So they are all sent beforehand.
  const pose = skeleton.update.bind(skeleton); skeleton.update = () => {};
  const send = (renderer) => { root.updateMatrixWorld(true); pose(); renderer.initTexture(skeleton.boneTexture); };
  // fixed bounds that cover every pose and a full-length dive, so nothing is recalculated per frame
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 4.5); mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 2.3, 1));
  if (gold) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.07, 0.05, 20, 1, true).scale(0.96, 1, 1.1).translate(-0.009, -0.12, 0), new THREE.MeshStandardMaterial({ color: '#f3c75a', roughness: 0.6, side: THREE.DoubleSide, envMap: env.map, envMapIntensity: env.power })); arms[0].sh.add(band); }
  arms.forEach((a, i) => { a.sh.rotation.z = i ? 0.1 : -0.1; });
  const k = FIGURE_SCALE * (height / 1.8), wide = k * (1 + (build - 1) * 0.8); root.scale.set(wide, k, wide);
  // fewer triangles the further away the camera is; the skeleton is shared, so nothing pops out of pose
  const setDetail = (distance) => { const want = distance > 42 ? 2 : distance > 14 || !fine ? 1 : 0; let level = want; while (!shapes.has(names[level])) level++;
    if (level !== want) sculptNext(names[want]);
    const g = shapes.get(names[level]);
    if (mesh.geometry !== g) mesh.geometry = g; };
  return { root, body, pelvis, chest, head, legs, arms, shirt, setDetail, send };
}
