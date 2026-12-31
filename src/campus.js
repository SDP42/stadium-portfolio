// The Etihad Campus and the city around it, laid out from aerial photographs. The pitch
// runs north to south, so in this world north is -x, south is +x, east is -z and west +z.
//   north  hotel wings and covered square, tram stop, canal, then Co-op Live
//   east   main car park, Alan Turing Way, and the academy beyond it
//   west   athletics arena and sports halls, then the city centre on the skyline
//   south  Ashton New Road and terraces
// Distances are compressed a little and the housing is generated.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIGHT_GLSL, VERT, CASTS } from './outdoor.js';
import { collapse, seeded, TILES } from './wfc.js';
import { Cloth } from './cloth.js';

const TAU = Math.PI * 2, CELL = 44, N = 62;
const canalX = (z) => -288 + 9 * Math.sin(z * 0.006) + 5 * Math.sin(z * 0.017 + 1);
const railX = (z) => canalX(z) + 24;                   // the tram line, beside the canal
const roadX = (z) => 345 + 14 * Math.sin(z * 0.006);   // Ashton New Road
const wayZ = (x) => -345 + 14 * Math.sin(x * 0.004);   // Alan Turing Way
const LAY = `
  float canalX(float z){ return -288. + 9. * sin(z * .006) + 5. * sin(z * .017 + 1.); }
  float railX(float z){ return canalX(z) + 24.; }
  float roadX(float z){ return 345. + 14. * sin(z * .006); }
  float wayZ(float x){ return -345. + 14. * sin(x * .004); }`;
const inTown = (x, z) => !(x > -540 && x < 380 && z > -800 && z < 335) && !(x > 306 && x < 384) && !(x > -332 && x < -232) && !(z > -384 && z < -306) && !(x < -520 && x > -900 && z > -430 && z < 110);
const inWood = (x, z) => x < -540 && x > -880 && z > -410 && z < 90;

export function buildCampus(st) {
  const { scene, uniforms, mobile } = st, rnd = seeded(1894), between = (a, b) => a + rnd() * (b - a);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const put = (x, y, z, a, sx, sy, sz) => m4.compose(v.set(x, y, z), q.setFromAxisAngle(Y, a), s.set(sx, sy, sz)).clone();
  const cast = (o) => { o.layers.enable(CASTS); return o; };
  const material = (frag, extra = {}) => { const m = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: `varying vec3 vW, vN, vC; varying vec3 vM, vLoc; ${LIGHT_GLSL} float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } ${frag}`, ...extra }); m.userData.airy = true; return m; };

  // ---------------------------------------------------------------- streets
  const grid = collapse(N, (i, j) => inTown((i - N / 2 + 0.5) * CELL, (j - N / 2 + 0.5) * CELL), rnd);
  const cells = new Uint8Array(N * N * 4), KIND = { homes: 1, works: 2, park: 3, flats: 4 };
  const houses = [], blocks = [], chimneys = [], trees = [], lights = [];
  const block = (x, z, a, w, h, d, kind, tint) => blocks.push([put(x, 0, z, a, w, h, d), kind, rnd(), tint]);
  const row = (x, z, a, len) => {
    const near = Math.hypot(x, z) < 1000; houses.push([put(x, 0, z, a, len, between(5.2, 6), 8.2), rnd()]);
    if (near) for (let k = -len / 2 + 5.2; k < len / 2; k += 10.4) chimneys.push(put(x + Math.cos(a) * k, 6.5, z - Math.sin(a) * k, a, 1.1, 3.6, 0.8));
  };
  const plant = (x, z, k = between(0.8, 1.5)) => trees.push([x, z, k]);
  grid.forEach((t, c) => {
    if (t < 0) return;
    const { road, kind } = TILES[t], x = ((c % N) - N / 2 + 0.5) * CELL, z = (((c / N) | 0) - N / 2 + 0.5) * CELL;
    cells.set([road, KIND[kind], (rnd() * 255) | 0, 255], c * 4);
    const has = (b) => !!(road & b), NS = has(1) || has(4), EW = has(2) || has(8);
    if (kind === 'park') { for (let i = 0; i < 7; i++) plant(x + between(-19, 19), z + between(-19, 19)); return; }
    if (kind === 'works') {
      if (!road) block(x, z, 0, between(30, 40), between(7, 12), between(26, 40), 1);
      else for (const [sx, sz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) if (rnd() < 0.62) block(x + sx * 13.5, z + sz * 13.5, 0, 15, rnd() < 0.2 ? between(14, 19) : between(5, 9), 15, rnd() < 0.4 ? 4 : 1);
      return;
    }
    if (kind === 'flats') { block(x + (NS ? 14 : 0), z + (EW ? 14 : 0), 0, NS ? 13 : 20, between(22, 46), EW ? 13 : 20, 2); for (let i = 0; i < 3; i++) plant(x - 13 + between(-5, 5), z - 13 + between(-5, 5)); return; }
    if (!road) { if (rnd() < 0.35) block(x, z, 0, 26, between(4, 7), 18, 4); else { row(x, z - 9, 0, 38); row(x, z + 9, 0, 38); } return; }
    // terraces line whichever sides of the cell the road leaves free
    if (NS && !EW && has(1) && has(4)) { row(x + 11, z, Math.PI / 2, 43); row(x - 11, z, Math.PI / 2, 43); } else if (EW && !NS && has(2) && has(8)) { row(x, z + 11, 0, 43); row(x, z - 11, 0, 43); } else for (const [b, dx, dz] of [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]]) {
      const turned = dx ? 0 : Math.PI / 2;
      if (has(b)) for (const side of [-1, 1]) { const free = dx ? !has(side > 0 ? 4 : 1) : true; if (free) row(x + dx * 15 + (dx ? 0 : side * 11), z + dz * 15 + (dx ? side * 11 : 0), turned, 14); }
    }
    if (rnd() < 0.45) plant(x + (rnd() < 0.5 ? 6 : -6) * (NS ? 1 : 0), z + (EW ? 6 : 0) + between(-14, 14) * (NS ? 1 : 0), between(0.55, 0.9));
  });
  const tex = new THREE.DataTexture(cells, N, N); tex.needsUpdate = true; uniforms.uCells = { value: tex };

  // ---------------------------------------------------------------- city centre, to the west
  const tower = (x, z, w, h, d, a = 0.2) => block(x, z, a, w, h, d, 3);
  for (const [x, z, h] of [[585, 2060, 201], [640, 2100, 158], [548, 2130, 141], [612, 2160, 122]]) tower(x, z, 30, h, 30); // Deansgate Square
  tower(470, 1980, 34, 82, 17); block(470, 1980, 0.2, 38, 169, 17.5, 3); // Beetham Tower
  tower(250, 1840, 42, 118, 26, 0); tower(330, 1750, 26, 96, 26); tower(120, 1900, 30, 88, 24); tower(400, 1700, 24, 104, 24);
  for (let i = 0; i < 130; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 430, h = 14 + 62 * rnd() ** 3 * (1.5 - r / 430); block(340 + Math.cos(a) * r, 1840 + Math.sin(a) * r * 0.75, rnd() * 0.5, between(16, 38), h, between(14, 34), rnd() < 0.45 ? 3 : 4); }

  // ---------------------------------------------------------------- instanced buildings
  // one terrace, one metre in each direction: walls to the eaves, then a pitched roof
  const gable = (() => {
    const p = [], n = [], quad = (a, b, c, d, nn) => { p.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) n.push(...nn); }, tri = (a, b, c, nn) => { p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) n.push(...nn); }, R = 1.55, e = 0.5;
    quad([-e, 0, e], [e, 0, e], [e, 1, e], [-e, 1, e], [0, 0, 1]); quad([e, 0, -e], [-e, 0, -e], [-e, 1, -e], [e, 1, -e], [0, 0, -1]);
    quad([e, 0, e], [e, 0, -e], [e, 1, -e], [e, 1, e], [1, 0, 0]); tri([e, 1, e], [e, 1, -e], [e, R, 0], [1, 0, 0]);
    quad([-e, 0, -e], [-e, 0, e], [-e, 1, e], [-e, 1, -e], [-1, 0, 0]); tri([-e, 1, -e], [-e, 1, e], [-e, R, 0], [-1, 0, 0]);
    const l = Math.hypot(0.55, 0.5); quad([-e, 1, e], [e, 1, e], [e, R, 0], [-e, R, 0], [0, 0.5 / l, 0.55 / l]); quad([e, 1, -e], [-e, 1, -e], [-e, R, 0], [e, R, 0], [0, 0.5 / l, -0.55 / l]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
  })();
  const blank = (g) => { g.setAttribute('mrk', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); return g; };
  const built = material(`varying vec2 vI; uniform sampler2D uBrick;
    void main() {
      vec3 N = normalize(vN); float k = vI.x, sd = vI.y, ro = .85, me = 0.; vec3 alb, em = vec3(0.);
      bool longSide = abs(vLoc.x) > 0. && abs(dot(N, vec3(0., 1., 0.))) < .3; vec2 f = vec2(abs(dFdx(vLoc.x)) + abs(dFdy(vLoc.x)) > abs(dFdx(vLoc.z)) + abs(dFdy(vLoc.z)) ? vLoc.x : vLoc.z, vW.y);
      float night = 1. - uDay, far = smoothstep(500., 1100., distance(uCam, vW)), ao = min(occ(vW.xz + N.xz * 2.5) + .1, .45 + .55 * smoothstep(0., 9., vW.y)); // darker towards the pavement
      if (N.y > .3) { // roofs
        alb = k < .5 ? mix(vec3(.105, .11, .125), vec3(.17, .12, .1), step(.72, sd)) * (.85 + .3 * hash(floor(vec2(vLoc.x * 2.5, vLoc.z * 4.)))) : k < 1.5 ? vec3(.36, .39, .42) - .08 * step(.8, fract(vLoc.x * .9)) : vec3(.2); ro = k < 1.5 ? .6 : .9; ao = occ(vW.xz) * .3 + .7;
      } else {
        vec2 sz = k < .5 ? vec2(2.6, 2.75) : k < 1.5 ? vec2(9., 20.) : k < 2.5 ? vec2(3.1, 2.9) : k < 3.5 ? vec2(1.7, 3.5) : vec2(3.6, 3.9);
        vec2 id = floor(f / sz), g = fract(f / sz); bool gableEnd = k < .5 && f.x == vLoc.z;
        float win = step(.24, g.x) * step(g.x, .74) * step(.3, g.y) * step(g.y, .82) * (gableEnd ? 0. : 1.);
        if (k > .5 && k < 1.5) win = 0.; if (k > 2.5 && k < 3.5) win = step(.06, g.x) * step(.14, g.y);
        vec3 brick = mix(mix(vec3(.34, .13, .085), vec3(.42, .2, .13), fract(sd * 7.)), vec3(.5, .46, .4), step(.86, sd));
        alb = k < .5 ? brick : k < 1.5 ? mix(vec3(.33, .37, .41), vec3(.2, .27, .36), step(.6, sd)) : k < 2.5 ? mix(vec3(.55, .53, .5), brick * 1.2, step(.5, sd)) : k < 3.5 ? vec3(.2, .23, .27) : brick * .9;
        if (k < .5 || k > 3.5) { if (far < 1.) N = normalize(mix(bend(uBrick, f / vec2(1.8, 1.2), N, .7), N, far)); alb *= .88 + .24 * hash(floor(f * vec2(4.4, 13.))) * (1. - far); }
        if (k > .5 && k < 1.5) { alb *= .92 + .08 * step(.5, fract(f.x * 1.6)); ro = .5; me = .35; }
        bool door = k < .5 && id.y < .5 && mod(id.x, 2.) < .5 && !gableEnd;
        if (door) { win = 0.; float o = step(.3, g.x) * step(g.x, .66) * step(g.y, .78); alb = mix(alb, .35 * vec3(hash(id + sd), hash(id + sd + 3.), hash(id + sd + 9.)), o); }
        else if (k < 3.5 && win < .5 && step(.19, g.x) * step(g.x, .79) * step(.24, g.y) * step(g.y, .88) > .5 && k < .5 && !gableEnd) alb = vec3(.62, .6, .56); // sills and frames
        float r = hash(id + floor(sd * 97.)), on = step(k < 2.5 ? .52 : k < 3.5 ? .58 : .7, r) * smoothstep(.95, .3, uDay);
        if (win > .5) { alb = vec3(.02, .03, .04); ro = .08; vec3 lampC = mix(vec3(1., .62, .28), vec3(.85, .92, 1.), step(.86, fract(r * 57.)));
          em = lampC * on * (.35 + .9 * fract(r * 31.)) * (k < .5 ? .75 + .25 * g.y : .8) * mix(1., .55, step(2.5, k)); }
        if (k > .5 && k < 1.5) em += vec3(1., .8, .5) * night * .5 * exp(-pow(length(vec2((g.x - .5) * 9., f.y - 4.4)), 2.) * .8);
      }
      vec3 c = pbr(alb, mix(ro, ro * .5, uRain), me, N, vW, ao) + em * (1. - uDay * .9) + alb * vec3(1., .66, .36) * night * .16 * exp(-vW.y / 3.5) * step(N.y, .3);
      gl_FragColor = vec4(aerial(c, vW), 1.);
    }`, { defines: { INFO: '' } });
  const instanced = (geo, mat, list) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => m.setMatrixAt(i, x)); m.frustumCulled = false; scene.add(m); return m; };
  const info = (g, list) => { g.setAttribute('info', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 2)); return blank(g); };
  cast(instanced(info(gable, houses.map((h) => [0, h[1]])), built, houses.map((h) => h[0])));
  cast(instanced(info(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), blocks.map((b) => [b[1], b[2]])), built, blocks.map((b) => b[0])));

  // ---------------------------------------------------------------- one-off structures, merged into a single mesh
  // kind: 0 plain · 1 ribbed cladding · 2 windows · 3 dark ribs with light lines · 4 glows · 5 mesh of glass
  const parts = [];
  const part = (g, col, rough = 0.7, metal = 0, kind = 0, x = 0, y = 0, z = 0, a = 0) => {
    g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.rotateY(a).translate(x, y, z); const n = g.attributes.position.count, c = new THREE.Color(col), cs = new Float32Array(n * 3), ms = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { cs.set([c.r, c.g, c.b], i * 3); ms.set([rough, metal, kind], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cs, 3)); g.setAttribute('mrk', new THREE.BufferAttribute(ms, 3)); parts.push(g);
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
  const sup = (A, B, n, t) => { const c = Math.cos(t), k = Math.sin(t), r = (Math.abs(c / A) ** n + Math.abs(k / B) ** n) ** (-1 / n); return [r * c, r * k]; };
  const ring = (U, rows) => { // stacked outlines: rows of [A, B, n, y]
    const p = [], ix = []; rows.forEach(([A, B, n, y]) => { for (let i = 0; i <= U; i++) { const [x, z] = sup(A, B, n, (i / U) * TAU); p.push(x, typeof y === 'function' ? y((i / U) * TAU) : y, z); } });
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, c = a + U + 1; ix.push(a, c, a + 1, a + 1, c, c + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  };
  // Co-op Live: a black, ribbed arena with a chamfered top
  part(ring(96, [[78, 62, 5, 0], [80, 64, 5, 6], [80, 64, 5, 27], [70, 54, 4, 34], [0.1, 0.1, 2, 36]]), '#14161a', 0.35, 0.5, 3, -405, 0, 60);
  part(ring(96, [[80.6, 64.6, 5, 5.2], [80.6, 64.6, 5, 6]]), '#9fd8ff', 0.5, 0, 4, -405, 0, 60);
  // the hotel: two bent wings of white fins on a red-brick base, with a pale canopy over the square between them
  const wing = (x, z, w, a, h = 30) => { part(box(w, h - 6, 17).translate(0, 6, 0), '#c9ced4', 0.45, 0.3, 6, x, 0, z, a); part(box(w + 6, 6, 22), '#7a3a2c', 0.85, 0, 2, x, 0, z, a); part(box(w - 2, 1.1, 18), '#6f5b47', 0.9, 0, 0, x, h, z, a); for (let k = -w / 2 + 7; k < w / 2 - 4; k += 8.5) part(box(3.4, 1.8, 3), '#aab0b6', 0.5, 0.5, 0, x + Math.cos(a) * k, h + 1, z - Math.sin(a) * k, a); };
  wing(-163, -72, 54, 1.45); wing(-196, -36, 56, 0.32); wing(-190, 54, 84, -0.16);
  { const g = new THREE.PlaneGeometry(74, 62, 24, 12).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = (p.getX(i) + 37) / 74, w = p.getZ(i) / 31; p.setY(i, 11 + 11 * k + 3.2 * (1 - w * w) + 0.5 * Math.abs(Math.sin(k * 31))); } g.computeVertexNormals(); part(g, '#eef2f6', 0.35, 0, 7, -183, 0, 9); }
  // athletics arena: purple track, blue seats, and a white tented canopy all round
  const AX = 8, AZ = 246;
  part(new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2).scale(66, 1, 43), '#33307c', 0.85, 0, 0, AX, 0.06, AZ); part(new THREE.PlaneGeometry(72, 44).rotateX(-Math.PI / 2), '#3c7a34', 0.95, 0, 0, AX, 0.12, AZ);
  const stand = (cx, cz, A, B, from, to, d, h, col) => { const U = 40, p = [], ix = []; for (let j = 0; j < 2; j++) for (let i = 0; i <= U; i++) { const [x, z] = sup(A + j * d, B + j * d, 3, from + ((to - from) * i) / U); p.push(x, j * h + 0.6, z); } for (let i = 0; i < U; i++) ix.push(i, i + U + 1, i + 1, i + 1, i + U + 1, i + U + 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); part(g, col, 0.6, 0, 0, cx, 0, cz); };
  stand(AX, AZ, 68, 46, 0, TAU, 9, 5.5, '#3f8fd0');
  { const wave = (t) => 9 + 1.5 * Math.abs(Math.sin(t * 17)); part(ring(204, [[79, 57, 3, 0], [79, 57, 3, 4], [80, 58, 3, (t) => wave(t) - 1.5], [74, 52, 3, wave], [70, 48, 3, (t) => wave(t) - 1]]), '#f3f5f7', 0.5, 0, 0, AX, 0, AZ); }
  for (const [a, b] of [[62, 34], [-62, 34], [62, -34], [-62, -34]]) { part(new THREE.CylinderGeometry(0.35, 0.6, 30, 8).translate(0, 15, 0), '#9aa1a9', 0.4, 0.7, 0, AX + a, 0, AZ + b); part(new THREE.BoxGeometry(6, 3, 0.6), '#ffffff', 0.5, 0, 4, AX + a, 30, AZ + b, a * b > 0 ? 0.7 : -0.7); }
  // sports halls between the arena and the hotel: one grey barrel roof, one sea-green
  const hall = (x, z, w, d, h, rise, wall, roof) => { part(box(w, h, d), wall, 0.5, 0.3, 1, x, 0, z); const g = new THREE.PlaneGeometry(w + 3, d + 3, 2, 14).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getZ(i) / (d / 2 + 1.5); p.setY(i, h + 0.1 + rise * (1 - k * k)); } g.computeVertexNormals(); part(g, roof, 0.45, 0.5, 1, x, 0, z); };
  hall(-118, 214, 76, 62, 11, 6, '#4a4f55', '#8d9298'); hall(-206, 186, 62, 74, 8, 3, '#3f8f8a', '#7cb8a9');
  // Academy Stadium: a small full bowl under a white roof, with four slim floodlight masts
  stand(215, -640, 56, 38, 0, TAU, 14, 9, '#5aaee0'); part(ring(72, [[71, 53, 3, 0], [71, 53, 3, 11], [73, 55, 3, 12.5], [58, 40, 3, 13.4]]), '#eef1f4', 0.4, 0.2, 1, 215, 0, -640);
  for (const [a, b] of [[78, 60], [-78, 60], [78, -60], [-78, -60]]) { part(new THREE.CylinderGeometry(0.4, 0.7, 34, 8).translate(0, 17, 0), '#c8ced6', 0.4, 0.7, 0, 215 + a, 0, -640 + b); part(new THREE.BoxGeometry(6, 3, 0.6), '#ffffff', 0.5, 0, 4, 215 + a, 34, -640 + b, a * b > 0 ? 0.7 : -0.7); }
  // National Cycling Centre: a silver roof arched like a shell
  part(ring(80, [[72, 52, 2.4, 0], [74, 54, 2.4, (t) => 8 + 4 * Math.abs(Math.cos(t))], [52, 36, 2.2, 19], [24, 16, 2, 23], [0.1, 0.1, 2, 24]]), '#aeb7c0', 0.35, 0.75, 1, -300, 0, -620);
  // footbridge over Alan Turing Way to the academy
  { const g = new THREE.BoxGeometry(5, 0.6, 1, 1, 1, 20).scale(1, 1, 118); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.abs(p.getZ(i)) / 59; p.setY(i, p.getY(i) + 7.6 * (1 - t ** 3)); } g.computeVertexNormals(); part(g, '#d7dde3', 0.5, 0.3, 0, 212, 0.2, -345);
    for (const o of [-2.4, 2.4]) { const r = g.clone(); r.deleteAttribute('color'); r.deleteAttribute('mrk'); r.scale(0.03, 1, 1); part(r, '#62c8ff', 0.4, 0, 4, 212 + o, 1.3, -345); }
    for (const o of [-20, 20]) part(new THREE.CylinderGeometry(0.5, 0.5, 7.4, 8).translate(0, 3.7, 0), '#c5ccd4', 0.5, 0.3, 0, 212, 0, -345 + o); }
  // canal: stone banks, three bridges and a few narrowboats
  for (const side of [-1, 1]) { const p = [], ix = [], n = 260; for (let i = 0; i <= n; i++) { const z = -1380 + (2760 * i) / n, x = canalX(z) + side * 7; p.push(x, -2, z, x, 0.25, z, x + side * 0.9, 0.25, z, x + side * 0.9, -0.1, z); } for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = i * 4 + k; ix.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); part(g, '#6d675d', 0.9); }
  const crossing = (z, a, wide) => { const x = canalX(z); part(new THREE.BoxGeometry(24, 0.7, wide), '#7b7469', 0.85, 0, 0, x, -0.36, z, a); for (const o of [-1, 1]) part(new THREE.BoxGeometry(24, 1.1, 0.5).translate(0, 0.5, (o * wide) / 2), '#8a4a35', 0.85, 0, 0, x, 0, z, a); };
  crossing(14, 0, 17); crossing(-345, 0, 30);
  ['#7d1f24', '#1d4a35', '#22386e', '#7a5a1e'].forEach((c, i) => { const z = [-92, -62, 78, 150][i], x = canalX(z) - 4.8, a = Math.PI / 2; part(box(16, 1.1, 2.1), '#16181c', 0.5, 0.2, 0, x, -1.15, z, a); part(box(11, 1.3, 1.8), c, 0.35, 0.1, 2, x, -0.1, z, a); });
  // tram stop: two platforms with white shelters, and the big cream canopies on the square above them
  for (const o of [-6, 6]) { const z = -34, x = railX(z) + o; part(box(3.4, 0.9, 62), '#9b9ea2', 0.8, 0, 0, x, 0, z); part(box(3, 0.25, 26), '#eef0f2', 0.4, 0.2, 0, x, 4.1, z); for (const k of [-11, 0, 11]) part(new THREE.CylinderGeometry(0.12, 0.12, 4, 6).translate(0, 2, 0), '#3a3f46', 0.5, 0.5, 0, x, 0, z + k); }
  for (const [z, l] of [[-42, 46], [60, 40]]) { const g = new THREE.PlaneGeometry(13, l, 8, 24).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getX(i) / 6.5; p.setY(i, 7.5 + 2.2 * (1 - k * k) + 0.25 * Math.abs(Math.sin((p.getZ(i) / l) * 22))); } g.computeVertexNormals(); part(g, '#e9dfb4', 0.5, 0, 7, -243, 0, z); for (let k = -l / 2 + 4; k < l / 2; k += 9) for (const o of [-5, 5]) part(new THREE.CylinderGeometry(0.16, 0.16, 8, 6).translate(o, 4, 0), '#dfe3e8', 0.4, 0.5, 0, -243, 0, z + k); }
  const odd = material(`void main() {
      vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; float k = vM.z, ro = vM.x, me = vM.y, night = 1. - uDay; vec3 alb = vC, em = vec3(0.);
      vec2 f = vec2(dot(vW.xz, normalize(vec2(-N.z, N.x) + 1e-4)), vW.y); bool wall = abs(N.y) < .5; float ao = min(occ(vW.xz + N.xz * 2.5) + .12, .5 + .5 * smoothstep(0., 8., vW.y)); if (!wall) ao = 1.;
      if (k > .5 && k < 1.5) { float r = fract(f.x * 1.1); N = normalize(N + vec3(-N.z, 0., N.x) * (r - .5) * .22 * step(.5, float(wall))); alb *= .93 + .07 * step(.1, r); }
      if (k > 1.5 && k < 2.5 && wall) { vec2 sz = vec2(3.1, 3.3), g = fract(f / sz), id = floor(f / sz); float w = step(.18, g.x) * step(g.x, .82) * step(.22, g.y) * step(g.y, .86), r = hash(id); if (w > .5) { alb = vec3(.03, .04, .05); ro = .08; em = mix(vec3(1., .68, .36), vec3(.9, .95, 1.), step(.8, fract(r * 17.))) * step(.45, r) * (.4 + .7 * fract(r * 41.)); } }
      if (k > 2.5 && k < 3.5) { float a = atan(vW.z - 60., vW.x + 405.) * 60., r = fract(a), id = floor(a); N = normalize(N + vec3(-N.z, 0., N.x) * (r - .5) * .5); float on = step(.5, hash(vec2(id, 3.))); em = mix(vec3(.25, .6, 1.), vec3(.9, .4, 1.), .5 + .5 * sin(id * .12 + uTime * .5)) * step(.86, r) * on * 1.5 * step(1., vW.y) * smoothstep(34., 20., vW.y + 10. * hash(vec2(id, 8.))); }
      if (k > 3.5 && k < 4.5) em = vC * 1.7;
      if (k > 4.5 && k < 5.5) { vec2 g = abs(fract(vW.xz / 3.) - .5); alb = mix(vec3(.25, .33, .38), vC, step(.45, max(g.x, g.y))); em = vec3(1., .82, .55) * .28; }
      if (k > 5.5 && k < 6.5 && wall) { // white fins that ripple across dark glass, storey by storey
        vec2 sz = vec2(1.55, 3.3); vec2 g = fract(f / sz), id = floor(f / sz); float ripple = .27 + .16 * sin(f.x * .21 + vW.y * .16) * sin(vW.y * .11 + 1.); float fin = step(g.x, ripple + .1), slab = step(g.y, .1), r = hash(id);
        if (fin + slab < .5) { alb = vec3(.035, .045, .055); ro = .1; em = mix(vec3(1., .7, .38), vec3(.9, .95, 1.), step(.8, fract(r * 17.))) * step(.55, hash(floor(f / vec2(4.65, 3.3)))) * (.35 + .5 * fract(r * 41.)); } else N = normalize(N + vec3(-N.z, 0., N.x) * (g.x - .12) * 1.2 * fin); }
      if (k > 6.5) { alb *= .82 + .18 * smoothstep(.0, .12, abs(fract(vW.x / 4.4) - .5)); em = vC * vec3(1., .88, .7) * .42; }
      gl_FragColor = vec4(aerial(pbr(alb, mix(ro, ro * .5, uRain), me, N, vW, ao) + em * night, vW), 1.);
    }`, { vertexColors: true, side: THREE.DoubleSide });
  const landmarks = cast(new THREE.Mesh(mergeGeometries(parts), odd)); landmarks.frustumCulled = false; scene.add(landmarks);
  st.outdoorMaterial = odd;
  const plain = (geo, col, rough, metal) => { const n = geo.attributes.position.count, c = new THREE.Color(col), cs = new Float32Array(n * 3), ms = new Float32Array(n * 3); for (let i = 0; i < n; i++) { cs.set([c.r, c.g, c.b], i * 3); ms.set([rough, metal, 0], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(cs, 3)); geo.setAttribute('mrk', new THREE.BufferAttribute(ms, 3)); return geo; };
  st.plain = plain;
  if (chimneys.length) cast(instanced(plain(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), '#5a2c20', 0.9, 0), odd, chimneys.slice(0, mobile ? 700 : 2600)));

  // ---------------------------------------------------------------- trees
  const lots = [[-10, -236, 128, 52], [262, 60, 50, 66]];
  const clear = (x, z) => { // open ground on the campus itself
    const al = x * 0.62 + z * 0.78, ac = Math.abs(-x * 0.78 + z * 0.62 + Math.sin(al * 0.02) * 18);
    return (x / 214) ** 4 + (z / 190) ** 4 > 1 && !(x > -262 && x < -120 && Math.abs(z) < 130) && !(al > 140 && al < 710 && ac < 15) && x - canalX(z) > 34 - (x < canalX(z) ? 99 : 0) && Math.abs(x - canalX(z)) > 13 && Math.abs(x - roadX(z)) > 16 && Math.abs(z - wayZ(x)) > 20 && Math.hypot((x - 8) / 92, (z - 246) / 70) > 1 && Math.hypot(x + 405, z - 60) > 98 && !(x > -246 && x < -72 && z > 140 && z < 255) && !(z < -510 && x > -250 && x < 320) && Math.hypot(x + 300, z + 620) > 92 && !lots.some(([a, b, w, h]) => Math.abs(x - a) < w && Math.abs(z - b) < h);
  };
  for (let i = 0, k = 0; k < 330 && i < 9000; i++) { const x = between(-530, 385), z = between(-790, 300); if (clear(x, z) && Math.sin(x * 0.021) + Math.cos(z * 0.017 + x * 0.01) > 0.15) { plant(x, z); k++; } }
  for (let i = 0; i < 420; i++) { const x = between(-880, -540), z = between(-410, 90); if (inWood(x, z) && Math.abs(z + 160 + 50 * Math.sin(x * 0.015)) > 12) plant(x, z, between(1, 1.9)); }
  for (let z = -430; z < 430; z += 9) { const x = canalX(z) + 14; if (Math.abs(z) > 125 && Math.abs(z + 345) > 24) plant(x, z + between(-3, 3), between(0.4, 0.75)); }
  for (let x = -130; x < 300; x += 13) plant(x, wayZ(x) + 17, between(0.6, 0.95));
  const lobe = (r, x, y, z) => { const g = new THREE.IcosahedronGeometry(r, mobile ? 0 : 1), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.86 + 0.26 * Math.sin(v.x * 2.3 + 1) * Math.cos(v.z * 2.7 + v.y * 1.9); n.setXYZ(i, v.x / r, v.y / r, v.z / r); p.setXYZ(i, v.x * k, v.y * k * 0.92, v.z * k); } return g.translate(x, y, z); };
  const crown = blank(mergeGeometries([lobe(2.7, 0, 5.6, 0), lobe(2.1, 1.5, 4.7, 0.9), lobe(2, -1.3, 4.9, -1), lobe(1.8, 0.2, 7.6, 0.3)]));
  const some = mobile ? trees.filter((_, i) => i % 2 === 0) : trees;
  const leaf = material(`void main() {
      vec3 N = normalize(vN); float g = hash(floor(vW.xz * 3.) + floor(vW.y * 3.)); N = normalize(N + (vec3(g, hash(floor(vW.zy * 4.)), hash(floor(vW.xy * 4.))) - .5) * .9);
      vec3 c = pbr(vC * (.6 + .7 * g), .8, 0., N, vW, .35 + .65 * smoothstep(3., 9., vLoc.y)) + vC * uSunCol * .22 * pow(max(dot(normalize(vW - uCam), uSunDir), 0.), 3.) * uShadowOn;
      gl_FragColor = vec4(aerial(c, vW), 1.);
    }`);
  const mats = some.map(([x, z, k]) => put(x, 0, z, rnd() * TAU, k, k * between(0.9, 1.25), k));
  const crowns = cast(instanced(crown, leaf, mats)); some.forEach((_, i) => crowns.setColorAt(i, new THREE.Color().setHSL(rnd() < 0.3 ? 0.06 + rnd() * 0.07 : 0.17 + rnd() * 0.11, 0.42, 0.1 + rnd() * 0.07)));
  cast(instanced(plain(new THREE.CylinderGeometry(0.22, 0.38, 4.4, 6).translate(0, 2.2, 0), '#3a2a1e', 0.95, 0), odd, mats));

  // ---------------------------------------------------------------- ground
  const ground = new THREE.Mesh(new THREE.CircleGeometry(3400, 128).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { ...uniforms },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; ${LIGHT_GLSL} ${st.mirrorGLSL} ${LAY} uniform sampler2D uStone, uCells;
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float inBox(vec2 p, vec2 c, vec2 h){ vec2 q = abs(p - c) - h; return step(max(q.x, q.y), 0.); }
      float line(float d, float w){ float a = fwidth(d) + .02; return 1. - smoothstep(w, w + a, abs(d)); }
      void main() {
        vec2 p = vW.xz; float cw = p.x - canalX(p.y); if (abs(cw) < 7. && abs(p.y) < 1380.) discard;
        float d = length(p / vec2(1.12, 1.)), dist = distance(uCam, vW), night = 1. - uDay; vec3 N = vec3(0., 1., 0.), lamp = vec3(0.);
        // grass: patches from noise that is itself warped by noise, so no two lawns repeat
        vec2 wq = p * .018; vec2 w1 = vec2(vn(wq), vn(wq + 5.2)); vec2 w2 = vec2(vn(wq + 3. * w1 + 1.7), vn(wq + 3. * w1 + 9.2)); float g = vn(wq * 2. + 3.5 * w2);
        vec3 alb = mix(vec3(.075, .125, .04), vec3(.16, .185, .07), g) * (.8 + .4 * vn(p * .9)); alb = mix(alb, vec3(.15, .12, .07), smoothstep(.62, .85, w2.x) * .5); float ro = .95, paved = 0.;
        N = normalize(vec3((vn(p * 1.7) - .5) * .5, 1., (vn(p * 1.7 + 9.) - .5) * .5));
        // streets laid out by the wave function collapse
        vec2 cu = p / ${CELL}. + ${N / 2}.; vec2 id = floor(cu), q = (fract(cu) - .5) * ${CELL}.;
        if (min(id.x, id.y) >= 0. && max(id.x, id.y) < ${N}.) {
          vec4 t = texelFetch(uCells, ivec2(id), 0) * 255.; float kind = floor(t.y + .5); int r = int(t.x + .5);
          if (kind > .5) {
            float e = 99.; if ((r & 1) != 0) e = min(e, max(abs(q.x), q.y)); if ((r & 4) != 0) e = min(e, max(abs(q.x), -q.y)); if ((r & 2) != 0) e = min(e, max(abs(q.y), -q.x)); if ((r & 8) != 0) e = min(e, max(abs(q.y), q.x));
            if (kind < 1.5) alb = mix(alb, mix(vec3(.13, .125, .12), vec3(.2, .16, .13), vn(p * .3)), .55 * step(.45, hash(floor(p / 5.2))));
            if (kind > 1.5 && kind < 2.5) { alb = vec3(.2, .2, .195) * (.8 + .4 * vn(p * .4)); ro = .85; }
            if (r > 0) { float kerb = step(e, 6.2), road = step(e, 4.2); alb = mix(alb, vec3(.25, .245, .235), kerb); alb = mix(alb, vec3(.07, .072, .077) * (.85 + .3 * vn(p * 2.)), road); ro = mix(ro, .8, kerb); if (kerb > .5) N = vec3(0., 1., 0.);
              vec2 lq = abs(mod(p, 22.) - 11.); lamp += vec3(1., .66, .34) * exp(-dot(lq, lq) * .045) * smoothstep(9., 3., e) * .75; }
          }
        }
        // campus lawns become football pitches east of Alan Turing Way
        if (p.y < -535. && p.y > -775. && p.x > -205. && p.x < 105.) { vec2 f = mod(p - vec2(-205., -775.), vec2(77.5, 120.)) - vec2(38.75, 60.); vec2 a = abs(f); if (a.x < 32. && a.y < 50.) { alb = vec3(.07, .17, .045) * (1. + .16 * sign(sin(f.y * .63))); N = vec3(0., 1., 0.); float l = max(max(line(a.x - 30., .1), line(a.y - 47., .1)) * step(max(a.x - 30.2, a.y - 47.2), 0.), max(line(f.y, .1) * step(a.x, 30.), line(length(f) - 9., .1))); alb = mix(alb, vec3(.75), l); } }
        // roads
        float r1 = p.x - roadX(p.y), r2 = p.y - wayZ(p.x), rd = min(abs(r1) - 9., abs(r2) - 12.);
        if (rd < 3.) { N = vec3(0., 1., 0.); alb = vec3(.26, .255, .245); ro = .85; if (rd < 0.) { alb = vec3(.065, .067, .072) * (.85 + .3 * vn(p * 1.7)); ro = .75;
            bool first = abs(r1) < 9.; float o = first ? r1 : r2, al = first ? p.y : p.x;
            alb = mix(alb, vec3(.7), step(.5, fract(al / 9.)) * (first ? line(abs(o) - 5.2, .08) : max(line(abs(o) - 6., .08), 0.)));
            if (!first && abs(o) < 1.2) { alb = vec3(.09, .14, .05); } }
          vec2 lq = vec2(mod(abs(r1) - 9. < abs(r2) - 12. ? p.y : p.x, 34.) - 17., rd + 1.); lamp += vec3(1., .8, .56) * exp(-dot(lq, lq) * .012) * .9; }
        float ra = p.x - railX(p.y); if (abs(ra) < 4.2) { alb = mix(vec3(.17, .16, .15) * (.7 + .5 * vn(p * 4.)), vec3(.5, .52, .55), line(abs(abs(ra) - 1.9) - .72, .05)); ro = .9; }
        float tow = smoothstep(12.5, 11.8, abs(cw)); alb = mix(alb, vec3(.24, .21, .17) * (.8 + .4 * vn(p * 3.)), tow);
        // esplanade and the approach path: stone slabs with a normal map
        vec2 dir = normalize(vec2(.62, .78)); float along = dot(p, dir), across = abs(dot(p, vec2(-dir.y, dir.x)) + sin(along * .02) * 18.);
        vec2 pq = p / vec2(208., 184.); pq *= pq; float yard = inBox(p, vec2(-190., 0.), vec2(66., 128.)); paved = max(max(1. - smoothstep(1., 1.03, dot(pq, pq)), yard), step(150., along) * step(along, 700.) * (1. - smoothstep(10., 10.6, across)) * step(0., rd));
        if (paved > .01) { float fade = 1. - smoothstep(60., 260., dist); vec2 sl = floor(p / 1.5); vec3 st = mix(vec3(.3, .295, .285), vec3(.155, .158, .165), uDay) * (.86 + .22 * hash(sl) * fade + .14 * vn(p * .13)); float bandz = step(.94, fract(d / 17.)); st = mix(st, vec3(.17, .175, .19), bandz * (1. - yard)); alb = mix(alb, st, paved); ro = mix(ro, .55, paved);
          N = normalize(mix(N, normalize(mix(vec3(0., 1., 0.), bend(uStone, p / 6., vec3(0., 1., 0.), .55), fade)), paved)); vec2 lq = mod(p, 28.) - 14.; lamp += vec3(1., .8, .52) * (.18 + exp(-dot(lq, lq) * .011) * .5) * paved; }
        float lot = max(inBox(p, vec2(-10., -236.), vec2(126., 50.)), inBox(p, vec2(262., 60.), vec2(48., 64.)));
        if (lot > .5) { alb = vec3(.075, .077, .082); alb = mix(alb, vec3(.6), step(fract(p.x / 2.8), .045) * step(fract(p.y / 14.), .72)); ro = .8; N = vec3(0., 1., 0.); }
        // rain darkens stone and leaves puddles in the low spots
        float hard = max(max(paved, lot), step(rd, 0.)), pool = smoothstep(.42, .6, vn(p * .09)) * hard; alb *= 1. - uRain * .45 * hard; ro = mix(ro, mix(ro * .55, .06, pool), uRain); N = normalize(mix(N, vec3(0., 1., 0.), pool * uRain * .9));
        vec3 c = pbr(alb, ro, 0., N, vW, occ(p)) + alb * lamp * night * 1.6;
        if (uMirrorOn > .001 && d < 460. && hard > .01) {
          float f = pow(clamp(1. - abs(normalize(uCam - vW).y), 0., 1.), 2.); vec2 wob = N.xz * .035 + vec2(sin(p.x * 3. + uTime * 5.), sin(p.y * 3.4 + uTime * 4.)) * .0016 * uRain;
          c = mix(c, mirrored(vW, wob, mix(2.4, .4 + (1. - pool) * 3., uRain)), hard * uMirrorOn * mix(.05 + .26 * f * night, (.14 + .66 * f) * (.35 + .65 * pool), uRain));
        }
        gl_FragColor = vec4(aerial(c, vW), 1.);
      }`,
  }));
  ground.material.userData.airy = true; ground.position.y = -0.05; scene.add(ground);

  // ---------------------------------------------------------------- the canal
  // flow map: which way the water moves, and how fast. Quicker mid-stream, swirling past the bridge piers.
  const FW = 16, FH = 512, flow = new Uint8Array(FW * FH * 4);
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
    const a = (i / (FW - 1)) * 2 - 1, z = -1380 + (2760 * j) / (FH - 1); let fx = 0.12 * Math.sin(z * 0.11) * (1 - a * a), fz = 0.75 * (1 - 0.7 * a * a);
    for (const [bz, dirn] of [[14, 1], [-345, -1]]) { const y = (z - bz - 9) / 9, r = a * a + y * y, k = Math.exp(-r * 1.5) * dirn; fx += -y * k * 1.1; fz += a * k * 1.1; }
    flow.set([(Math.max(-1, Math.min(1, fx)) * 0.5 + 0.5) * 255, (Math.max(-1, Math.min(1, fz)) * 0.5 + 0.5) * 255, 0, 255], (j * FW + i) * 4);
  }
  const flowTex = new THREE.DataTexture(flow, FW, FH); flowTex.magFilter = flowTex.minFilter = THREE.LinearFilter; flowTex.needsUpdate = true;
  const wp = [], wi = [], M = 260; for (let i = 0; i <= M; i++) { const z = -1380 + (2760 * i) / M; for (const o of [-7.1, 7.1]) wp.push(canalX(z) + o, -1, z); } for (let i = 0; i < M; i++) { const a = i * 2; wi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setIndex(wi);
  const water = new THREE.Mesh(wg, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...uniforms, uFlow: { value: flowTex } },
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vW; ${LIGHT_GLSL} ${st.mirrorGLSL} ${LAY} uniform sampler2D uRipple, uFlow;
      void main() {
        float a = (vW.x - canalX(vW.z)) / 7.; vec2 fl = (texture2D(uFlow, vec2(a * .5 + .5, vW.z / 2760. + .5)).xy * 2. - 1.) * .55;
        // ripples ride the flow; two copies half a cycle apart hide the moment each one resets
        float t = uTime * .22, p0 = fract(t), p1 = fract(t + .5), k = abs(p0 - .5) * 2.; vec2 uv = vW.xz * .13;
        vec3 n = mix(texture2D(uRipple, uv - fl * p0).xyz, texture2D(uRipple, uv + .37 - fl * p1).xyz, k) * 2. - 1.; n.xy += (texture2D(uRipple, uv * 3.7 + uTime * .05).xy * 2. - 1.) * (.35 + uRain * 1.2);
        float dist = distance(uCam, vW); vec3 N = normalize(vec3(n.x * .16, 1., n.y * .16) * vec3(1. / (1. + dist * .004), 1., 1. / (1. + dist * .004))), V = normalize(uCam - vW);
        float F = .02 + .98 * pow(1. - clamp(dot(N, V), 0., 1.), 5.); vec3 R = reflect(-V, N); R.y = abs(R.y); vec3 sky = skyAt(R).rgb;
        vec3 refl = uMirrorOn > .001 ? mix(sky, mirrored(vW, N.xz * vec2(.09, .16), 1.2), uMirrorOn) : sky;
        vec3 deep = vec3(.018, .03, .024) * (uAmb * 1.6 + uSunCol * .5 * sunShadow(vW, vec3(0., 1., 0.))) + spill(vW) * .05;
        vec3 H = normalize(V + uSunDir + 1e-4); float sp = pow(max(dot(N, H), 0.), 420.) * 9.;
        vec3 c = mix(deep, refl, clamp(F * 1.25 + .05, 0., 1.)) + uSunCol * sp * sunShadow(vW, vec3(0., 1., 0.)); c = mix(c, uAmb * .5 + .01, smoothstep(.93, 1., abs(a)) * .25);
        gl_FragColor = vec4(aerial(c, vW), 1.);
      }`,
  }));
  water.material.userData.airy = true; water.frustumCulled = false; scene.add(water);

  // ---------------------------------------------------------------- the Pennines, from the north round to the south-east
  const HU = mobile ? 160 : 320, HV = mobile ? 22 : 40, hp = [], hi = [];
  const h2 = (x, y) => { const k = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return k - Math.floor(k); };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (h2(i, j) * (1 - f) + h2(i + 1, j) * f) * (1 - g) + (h2(i, j + 1) * (1 - f) + h2(i + 1, j + 1) * f) * g; };
  const ridge = (x, y) => { let a = 0.55, r = 0; for (let o = 0; o < 6; o++) { const n = 1 - Math.abs(vn(x, y) * 2 - 1); r += a * n * n; x = x * 2.03 + 11; y = y * 2.03 + 7; a *= 0.5; } return r; };
  for (let j = 0; j <= HV; j++) for (let i = 0; i <= HU; i++) {
    const t = i / HU, a = Math.PI * 0.86 + t * Math.PI * 1.18, r = 2050 + (j / HV) * 1250, x = Math.cos(a) * r, z = Math.sin(a) * r, X = x * 0.0016, Z = z * 0.0016;
    const wx = vn(X * 1.3 + 4, Z * 1.3), wz = vn(X * 1.3, Z * 1.3 + 8); // warp the ground plan first, then raise the ridges
    const env = Math.sin(Math.min(1, (j / HV) * 1.35) * Math.PI * 0.5) * Math.sin(Math.min(t, 1 - t, 0.18) / 0.18 * Math.PI * 0.5);
    hp.push(x, -3 + env * (30 + 118 * ridge(X + wx * 1.4, Z + wz * 1.4)), z);
  }
  for (let j = 0; j < HV; j++) for (let i = 0; i < HU; i++) { const a = j * (HU + 1) + i, c = a + HU + 1; hi.push(a, a + 1, c, a + 1, c + 1, c); }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setIndex(hi); hg.computeVertexNormals(); blank(hg);
  const hills = new THREE.Mesh(hg, material(`uniform float uAlpen;
    void main() {
      vec3 N = normalize(vN); if (N.y < 0.) N = -N; float r = hash(floor(vW.xz / 14.)), snow = smoothstep(82., 128., vW.y + 26. * r + 50. * (N.y - .85));
      vec3 alb = mix(mix(vec3(.13, .15, .065), vec3(.15, .105, .075), smoothstep(40., 110., vW.y + 30. * r)), vec3(.8, .84, .9), snow * .7);
      vec3 c = pbr(alb, .95, 0., N, vW, .9);
      // alpenglow: after sunset the western sky still lights the tops, and the earth's shadow climbs from below
      float up = smoothstep(30., 125., vW.y), west = .35 + .65 * max(dot(N, normalize(vec3(.45, .35, .82))), 0.);
      c += (alb * .75 + .1) * vec3(.85, .3, .27) * uAlpen * up * west * (1. - uRain);
      gl_FragColor = vec4(mix(c, aerial(c, vW), .72), 1.);
    }`, { side: THREE.DoubleSide }));
  hills.frustumCulled = false; scene.add(hills);

  // ---------------------------------------------------------------- traffic, trams
  const MOVE = `attribute vec4 trip; uniform float uTime; ${LAY}
    vec3 way(float s, out float turn) { // trip.x: 0 Alan Turing Way, 1 Ashton New Road, 2 tram
      float t = fract(trip.y + uTime * trip.w / 2400.), a = mix(-1200., 1200., t); bool back = trip.x < .5 ? trip.z > 0. : trip.z < 0.; if (back) a = -a; // they drive on the left
      if (trip.x < .5) { turn = back ? 3.1416 : 0.; return vec3(a + s, 0., wayZ(a) + trip.z); }
      turn = trip.z < 0. ? 1.5708 : -1.5708; return vec3((trip.x > 1.5 ? railX(a + s) : roadX(a + s)) + trip.z, 0., a + s); }`;
  const CARS = mobile ? 90 : 220, trips = [];
  for (let i = 0; i < CARS; i++) { const w = rnd() < 0.62 ? 0 : 1, side = rnd() < 0.5 ? 1 : -1; trips.push(w, rnd(), side * (w ? 6.9 : rnd() < 0.5 ? 4 : 8.6), between(9, 14)); }
  const T = 4, tram = []; for (let i = 0; i < T; i++) for (const c of [0, 1]) tram.push(2, i / T + 0.13 + (c * 15) / 2400, i % 2 ? 1.8 : -1.8, 11);
  const mover = (geo, list, frag, vertexColors = true) => {
    geo.setAttribute('trip', new THREE.InstancedBufferAttribute(new Float32Array(list), 4)); const m = new THREE.InstancedMesh(geo, null, list.length / 4); for (let i = 0; i < m.count; i++) m.setMatrixAt(i, m4.identity());
    m.material = new THREE.ShaderMaterial({ uniforms, vertexColors, fragmentShader: `varying vec3 vW, vN, vC, vL; varying float vS; ${LIGHT_GLSL} ${frag}`,
      vertexShader: `${MOVE} varying vec3 vW, vN, vC, vL; varying float vS; void main(){ float a; vec3 b = way(0., a); float c = cos(a), s = sin(a); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vW = b + R * position; vN = R * normal; vC = color; vL = position; vS = fract(trip.y * 91.7); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }` });
    m.material.userData.airy = true; m.frustumCulled = false; scene.add(m); return m;
  };
  const paint = (g, c) => plain(g.toNonIndexed(), c, 0.3, 0.3);
  const carG = mergeGeometries([paint(new THREE.BoxGeometry(4.3, 0.75, 1.8).translate(0, 0.72, 0), '#ffffff'), paint(new THREE.BoxGeometry(2.3, 0.6, 1.55).translate(-0.2, 1.38, 0), '#10151b'), paint(new THREE.BoxGeometry(0.1, 0.22, 1.5).translate(2.16, 0.8, 0), '#fffef0'), paint(new THREE.BoxGeometry(0.1, 0.2, 1.6).translate(-2.16, 0.85, 0), '#ff1408')]);
  mover(carG, trips, `void main(){ vec3 pal = vS < .35 ? vec3(.7) : vS < .55 ? vec3(.03) : vS < .7 ? vec3(.3) : vS < .85 ? vec3(.35, .03, .03) : vec3(.05, .1, .3); vec3 al = vC.r > .99 && vC.b > .99 ? pal : vC;
    vec3 c = pbr(al, .28, .2, normalize(vN), vW, 1.); if (abs(vL.x) > 2.14 && abs(vL.y - .8) < .16) c += (vL.x > 0. ? vec3(4., 3.8, 3.2) : vec3(2.4, .08, .04)) * (1. - uDay * .85); gl_FragColor = vec4(aerial(c, vW), 1.); }`);
  mover(mergeGeometries([paint(new THREE.BoxGeometry(14.2, 2.9, 2.6).translate(0, 2, 0), '#f2c200'), paint(new THREE.BoxGeometry(14.3, 0.8, 2.66).translate(0, 0.7, 0), '#6f747b')]), tram, `void main(){ vec3 al = vC; float w = step(2.1, vL.y) * step(vL.y, 3.05) * step(.12, fract(vL.x / 1.75)) * step(.1, abs(vN.x) + abs(vN.z)); if (w > .5) al = vec3(.02, .025, .03);
    vec3 c = pbr(al, w > .5 ? .1 : .35, .1, normalize(vN), vW, 1.) + vec3(1., .9, .7) * w * .9 * (1. - uDay); gl_FragColor = vec4(aerial(c, vW), 1.); }`);

  // ---------------------------------------------------------------- club flags on tall poles, in verlet cloth
  const cloths = (mobile ? [1] : [1, 2.7, 4.1]).map((k) => new Cloth(5.2, 3, 14, 8, k)), poles = [], hung = cloths.map(() => []);
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + 0.07, x = Math.cos(a) * 172, z = Math.sin(a) * 146; if (x < -132) continue; poles.push(put(x, 0, z, 0, 1, 1, 1)); hung[i % cloths.length].push(put(x, 10.4, z, -0.5 + 0.12 * Math.sin(i * 3), 1, 1, 1)); }
  cast(instanced(plain(new THREE.CylinderGeometry(0.07, 0.12, 12.2, 8).translate(0, 6.1, 0), '#dfe4ea', 0.3, 0.8), odd, poles));
  const cloth = new THREE.ShaderMaterial({ uniforms: { ...uniforms, map: { value: st.flagTexture() } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vW, vN; varying vec2 vUv; void main(){ mat4 M = modelMatrix;\n#ifdef USE_INSTANCING\n M = modelMatrix * instanceMatrix;\n#endif\n vec4 w = M * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(M) * normal); vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW, vN; varying vec2 vUv; uniform sampler2D map; ${LIGHT_GLSL} void main(){ vec3 N = normalize(vN); if (dot(N, uCam - vW) < 0.) N = -N; vec3 a = texture2D(map, vUv).rgb * .8; float in_ = step(length(vW.xz / vec2(1.12, 1.)), 105.);
      vec3 c = pbr(a, .8, 0., N, vW, 1.) + a * uSunCol * .3 * max(-dot(N, uSunDir), 0.) + a * (.55 + .45 * N.y + .25 * N.x) * uLights * mix(.16, .75, in_) * (1. - uDay * .8); gl_FragColor = vec4(aerial(c, vW), 1.); }` });
  cloth.userData.airy = true;
  hung.forEach((l, i) => { const m = new THREE.InstancedMesh(cloths[i].geometry, cloth, l.length); l.forEach((x, k) => m.setMatrixAt(k, x)); m.frustumCulled = false; scene.add(m); });

  // ---------------------------------------------------------------- particles: canal mist, chimney smoke, and birds
  const P = mobile ? 90 : 220, seat = new Float32Array(P * 4); const stacks = chimneys.filter((_, i) => i % 23 === 0);
  for (let i = 0; i < P; i++) { if (i % 2 || !stacks.length) { const z = between(-260, 420); seat.set([canalX(z) + between(-5, 5), -0.4, z, rnd()], i * 4); } else { const e = stacks[(i >> 1) % Math.min(stacks.length, 26)].elements; seat.set([e[12], 10.2, e[14], 1 + rnd()], i * 4); } }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P * 3), 3)); pg.setAttribute('seat', new THREE.BufferAttribute(seat, 4));
  const mist = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { ...uniforms, uTall: { value: 900 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 seat; uniform float uTime, uTall; varying float vA; void main(){ float smoke = step(1., seat.w), t = fract(seat.w * 7.3 + uTime * mix(.035, .07, smoke)); vec3 p = seat.xyz + vec3(-t * mix(5., 11., smoke), t * mix(1.6, 13., smoke), t * mix(9., 4., smoke) + sin(t * 9. + seat.w * 40.)); vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(uTall * .4, uTall * projectionMatrix[1][1] * .5 * mix(3., 1.2, smoke) * (1. + 2.4 * t) / -mv.z); vA = smoothstep(0., .2, t) * (1. - t) * mix(.11, .2, smoke) * smoothstep(3., 14., -mv.z); }',
    fragmentShader: 'varying float vA; uniform vec3 uAmb, uSunCol; uniform float uLights; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uAmb * 1.1 + uSunCol * .25 + vec3(.05, .06, .08) * uLights, vA * smoothstep(1., 0., d)); }' }));
  mist.frustumCulled = false; scene.add(mist);
  const B = 46, bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.35, 0, 0, -0.35, 1.1, 0, -0.1, 0, 0, 0.35, -1.1, 0, -0.1, 0, 0, -0.35], 3));
  bg.setAttribute('who', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: B * 3 }, () => rnd())), 3)); const birds = new THREE.InstancedMesh(bg, null, B); for (let i = 0; i < B; i++) birds.setMatrixAt(i, m4.identity());
  birds.material = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms, fragmentShader: 'uniform vec3 uAmb; void main(){ gl_FragColor = vec4(uAmb * .16, 1.); }',
    vertexShader: 'attribute vec3 who; uniform float uTime, uDay, uRain; void main(){ float t = uTime * .055, a = t + who.x * .55; vec3 c = vec3(cos(a) * (250. + who.y * 50.), 88. + who.z * 22. + sin(a * 3. + who.x * 9.) * 9., sin(a * 1.0) * (230. + who.z * 50.)); float h = -a; vec3 p = position * 1.25; p.y += abs(position.x) * sin(uTime * (7. + who.x * 3.) + who.y * 20.) * .55; p.xz = mat2(cos(h), sin(h), -sin(h), cos(h)) * p.xz; gl_Position = projectionMatrix * viewMatrix * vec4(c + p * step(.05, uDay) * (1. - step(.5, uRain)), 1.); }' });
  birds.material.userData.airy = true; birds.frustumCulled = false; scene.add(birds);

  return { ground, water, canalX, cloths, flat: [ground, water, mist], update: (dt, rain) => { const w = 1 + rain * 0.5; for (const c of cloths) c.update(dt, w); }, clothMaterial: cloth, mist };
}
