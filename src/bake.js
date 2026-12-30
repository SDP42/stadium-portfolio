// Baked lighting. At start-up, rays are cast once from points on the stands and the
// pitch, and the answers are kept in small textures and per-seat values:
//   r  how much open sky the point sees past the roof (daylight)
//   g  light arriving from the ring of floodlights, 1 = the centre spot
//   b  how much of its view is grass, for the green light that bounces off the pitch
import * as THREE from 'three';

const TAU = Math.PI * 2;

export function createBaker({ se, opening, roofY, stand, bowl }) {
  // cosine-weighted directions about +y, spread evenly (golden-angle spiral)
  const RAYS = 72, dirs = [];
  for (let i = 0; i < RAYS; i++) { const r = Math.sqrt((i + 0.5) / RAYS), a = i * 2.39996; dirs.push([r * Math.cos(a), Math.sqrt(1 - r * r), r * Math.sin(a)]); }
  // the lamps, each aimed at a point well inside the pitch
  const lamps = [];
  for (let i = 0; i < 48; i++) {
    const t = (i / 48) * TAU, [x, z] = se(t, opening.A + 2.5, opening.B + 2.5, opening.n), y = roofY(t) - 1;
    const ax = x * 0.25 - x, ay = -y, az = z * 0.25 - z, l = Math.hypot(ax, ay, az);
    lamps.push([x, y, z, ax / l, ay / l, az / l]);
  }
  const inside = (x, z) => (x / opening.A) ** 4 + (z / opening.B) ** 4 < 1;

  // light at a point with a unit normal
  function sample(px, py, pz, nx, ny, nz) {
    // build a basis around the normal
    let tx = ny, ty = -nx, tz = 0; let l = Math.hypot(tx, ty, tz);
    if (l < 1e-3) { tx = 1; ty = 0; tz = 0; l = 1; } tx /= l; ty /= l; tz /= l;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    let sky = 0, grass = 0;
    for (const [a, b, c] of dirs) {
      const dx = tx * a + nx * b + bx * c, dy = ty * a + ny * b + by * c, dz = tz * a + nz * b + bz * c;
      if (dy > 1e-3) { const t = (48 - py) / dy; if (inside(px + dx * t, pz + dz * t)) sky++; }
      else if (dy < -1e-3) { const t = -py / dy; if (Math.abs(px + dx * t) < 55 && Math.abs(pz + dz * t) < 37) grass++; }
    }
    let flood = 0;
    for (const [x, y, z, ax, ay, az] of lamps) {
      const dx = x - px, dy = y - py, dz = z - pz, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2);
      const n = (dx * nx + dy * ny + dz * nz) / d; if (n <= 0) continue;
      const cone = Math.max(0, -(dx * ax + dy * ay + dz * az) / d); // away from the beam's middle
      flood += (n * cone * cone) / d2;
    }
    return [sky / RAYS, flood, grass / RAYS];
  }
  const unit = sample(0, 0, 0, 0, 1, 0)[1];
  const at = (...p) => { const s = sample(...p); s[1] /= unit; return s; };

  const texture = (w, h, fn) => {
    const data = new Uint16Array(w * h * 4), half = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const [r, g, b] = fn(i, j), k = (j * w + i) * 4; data[k] = half(r); data[k + 1] = half(g); data[k + 2] = half(b); data[k + 3] = half(1); }
    const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  };

  // ---- the stands, unrolled: across = round the bowl, up = along the stand profile
  const lengths = [0];
  for (let i = 1; i < stand.length; i++) lengths.push(lengths[i - 1] + Math.hypot(stand[i][0] - stand[i - 1][0], stand[i][1] - stand[i - 1][1]));
  const total = lengths.at(-1);
  const along = (k, f = 0) => (lengths[k] + (f ? (lengths[k + 1] - lengths[k]) * f : 0)) / total;
  const Q = 25, V = 48; // the bowl is symmetric both ways, so a quarter is enough
  const grid = [];
  for (let j = 0; j < V; j++) {
    const s = ((j + 0.5) / V) * total; let k = 0; while (k < stand.length - 2 && s > lengths[k + 1]) k++;
    const f = (s - lengths[k]) / (lengths[k + 1] - lengths[k]), [d0, h0] = stand[k], [d1, h1] = stand[k + 1];
    const d = d0 + (d1 - d0) * f, h = h0 + (h1 - h0) * f, l = Math.hypot(d1 - d0, h1 - h0), rise = (h1 - h0) / l, run = (d1 - d0) / l;
    for (let i = 0; i < Q; i++) {
      const [x, z] = se((i / (Q - 1)) * (Math.PI / 2), bowl.A + d, bowl.B + d, bowl.n), r = Math.hypot(x, z);
      grid.push(at(x, h + 0.4, z, (-x / r) * rise, run, (-z / r) * rise));
    }
  }
  const lookup = (u, v) => { // u round the bowl 0..1, v along the profile 0..1
    let q = (((u % 1) + 1) % 1) * 4; q = q % 2; if (q > 1) q = 2 - q;
    const x = q * (Q - 1), y = Math.min(V - 1, Math.max(0, v * V - 0.5)), i = Math.min(Q - 2, x | 0), j = Math.min(V - 2, y | 0), fx = x - i, fy = y - j;
    const a = grid[j * Q + i], b = grid[j * Q + i + 1], c = grid[(j + 1) * Q + i], d = grid[(j + 1) * Q + i + 1];
    return [0, 1, 2].map((n) => (a[n] * (1 - fx) + b[n] * fx) * (1 - fy) + (c[n] * (1 - fx) + d[n] * fx) * fy);
  };

  return {
    along,
    point: at,
    stand: lookup,
    // the pitch and its surround, 116 × 78 m
    pitch: () => texture(58, 39, (i, j) => at((i / 57 - 0.5) * 116, 0.05, (j / 38 - 0.5) * 78, 0, 1, 0)),
  };
}

// GLSL shared by everything lit by the bake: v = vec3(sky, floodlight, grass)
export const BAKED = `
  vec3 bakedLight(vec3 v, float day, float dusk, float lights) {
    vec3 night = vec3(1., .985, .95) * (.13 + .87 * lights) * (.3 + .95 * v.g) + vec3(.05, .16, .05) * v.b * lights;
    vec3 sun = mix(vec3(.96, 1., 1.06), vec3(1.12, .86, .74), dusk) * (.46 + .95 * v.r) + vec3(.05, .14, .04) * v.b;
    return mix(night, sun, day);
  }`;

// Light a standard three.js material from baked values stored on its vertices
export function lightWithBake(material, uniforms) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uDay: uniforms.uDay, uDusk: uniforms.uDusk, uLights: uniforms.uLights });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 baked; varying vec3 vBaked;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBaked = baked;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vBaked; uniform float uDay, uDusk, uLights;${BAKED}`)
      .replace('#include <opaque_fragment>', 'outgoingLight *= bakedLight(vBaked, uDay, uDusk, uLights);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'baked';
  return material;
}
