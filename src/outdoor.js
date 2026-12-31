// Lighting for everything outside: one physically based model (GGX) used by the ground,
// buildings, trees, water and the stadium's own cladding, fed by
//   · a real shadow map from the sun, with penumbrae that widen with distance
//   · shadows of the actual clouds in the sky map
//   · ambient occlusion worked out once from a height map of the whole campus
//   · normal maps drawn from procedural height fields
import * as THREE from 'three';
import { SKY_GLSL } from './sky.js';

export const CASTS = 3;            // render layer of everything that throws a shadow
const SPAN = 1300, HSPAN = 1500;   // metres covered by the shadow map and the height map

export const LIGHT_GLSL = `
  uniform vec3 uSunDir, uSunCol, uAmb, uBounce, uCam, uFogC; uniform mat4 uShadowM; uniform sampler2D uShadowMap, uOcc;
  uniform float uShadowOn, uFogD, uLights, uDay, uRain, uTime, uTaps;
  ${SKY_GLSL}
  float ign(){ return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); }
  float sunShadow(vec3 w, vec3 n) {
    if (uShadowOn < .01) return 1.;
    vec3 p = (uShadowM * vec4(w + n * .9, 1.)).xyz; p.z -= .00012;
    vec2 e = abs(p.xy - .5); if (max(e.x, e.y) > .495) return 1.;
    float a = ign() * 6.2832, near = 0., hits = 0.;
    for (float i = 0.; i < 6.; i++) { float r = sqrt((i + .5) / 6.) * .0055, t = i * 2.4 + a; float z = textureLod(uShadowMap, p.xy + r * vec2(cos(t), sin(t)), 0.).x; if (z < p.z) { near += z; hits++; } }
    if (hits < .5) return 1.;
    float wide = clamp((p.z - near / hits) * 3200. * .028 / ${SPAN}., .0003, .0055), s = 0.; // farther from the edge, softer
    for (float i = 0.; i < uTaps; i++) { float r = sqrt((i + .5) / uTaps) * wide, t = i * 2.4 + a; s += step(p.z, textureLod(uShadowMap, p.xy + r * vec2(cos(t), sin(t)), 0.).x); }
    return mix(s / uTaps, 1., smoothstep(.42, .495, max(e.x, e.y)));
  }
  float cloudShade(vec3 w) { return mix(.38, 1., skyAt(normalize(uSunDir * 2200. / max(uSunDir.y, .12) + vec3(w.x, 0., w.z))).a) * (1. - uRain * .75); }
  float occ(vec2 p) { vec2 e = abs(p) / ${HSPAN / 2}.; return max(e.x, e.y) > .99 ? 1. : textureLod(uOcc, vec2(.5 - p.x / ${HSPAN}., .5 + p.y / ${HSPAN}.), 0.).r; }
  // blue light spilling out of the ground at night
  vec3 spill(vec3 w) { return vec3(.1, .24, .38) * uLights * (1. - uDay) * exp(-max(length(w.xz / vec2(1.12, 1.)) - 112., 0.) / 48.) * exp(-max(w.y, 0.) / 45.); }
  vec3 pbr(vec3 alb, float ro, float me, vec3 N, vec3 w, float ao) {
    vec3 V = normalize(uCam - w); float nl = max(dot(N, uSunDir), 0.), nv = clamp(dot(N, V), .04, 1.);
    vec3 F0 = mix(vec3(.04), alb, me), c = vec3(0.);
    if (nl > 0. && uSunCol.r > .01) {
      vec3 sun = uSunCol * nl * sunShadow(w, N) * cloudShade(w), H = normalize(V + uSunDir + 1e-4);
      float nh = clamp(dot(N, H), 0., 1.), a = max(ro * ro, .004), dd = nh * nh * (a * a - 1.) + 1., D = a * a / (3.1416 * dd * dd), k = (ro + 1.) * (ro + 1.) / 8.;
      float G = 1. / ((nl * (1. - k) + k) * (nv * (1. - k) + k)); vec3 F = F0 + (1. - F0) * pow(1. - clamp(dot(V, H), 0., 1.), 5.);
      c += sun * (alb * (1. - me) * (1. - F) + min(D * G * F * .25, vec3(6.)));
    }
    c += alb * (1. - me * .7) * (mix(uBounce, uAmb, N.y * .5 + .5) * ao + spill(w));
    vec3 R = reflect(-V, N); R.y = abs(R.y) + ro * .15;
    c += skyAt(normalize(R)).rgb * (F0 + (max(vec3(1. - ro), F0) - F0) * pow(1. - nv, 5.)) * (1. - ro * .75) * ao;
    return c;
  }
  // air between you and the thing: exponential fog in the colour of the sky behind it
  vec3 aerial(vec3 c, vec3 w) {
    vec3 v = w - uCam; float d = length(v), f = d * uFogD; vec3 air = skyAt(normalize(vec3(v.x, d * .03, v.z))).rgb;
    return mix(mix(air, uFogC, .25), c, exp(-f * f));
  }
  vec3 bend(sampler2D t, vec2 uv, vec3 N, float k) { // lay a normal map over a surface facing N
    vec3 m = texture2D(t, uv).xyz * 2. - 1.; vec3 T = abs(N.y) > .7 ? vec3(1., 0., 0.) : normalize(vec3(-N.z, 0., N.x)), B = abs(N.y) > .7 ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
    return normalize(N + (T * m.x + B * m.y) * k);
  }`;

export const VERT = `
  varying vec3 vW, vN, vC; varying vec3 vM, vLoc; attribute vec3 mrk;
  #ifdef INFO
  attribute vec2 info; varying vec2 vI;
  #endif
  void main() {
    mat4 M = modelMatrix;
    #ifdef USE_INSTANCING
      M = modelMatrix * instanceMatrix;
    #endif
    vec3 s = vec3(dot(M[0].xyz, M[0].xyz), dot(M[1].xyz, M[1].xyz), dot(M[2].xyz, M[2].xyz));
    vec4 w = M * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(M) * (normal / s)); vLoc = position * sqrt(s); vM = mrk; vC = vec3(1.);
    #ifdef USE_COLOR
      vC = color;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vC *= instanceColor;
    #endif
    #ifdef INFO
      vI = info;
    #endif
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

// ---------------------------------------------------------------- procedural normal maps
function normalMap(size, height, strength) {
  const h = new Float32Array(size * size), d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x / size, y / size);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y - 1) - at(x, y + 1)) * strength, l = 1 / Math.hypot(nx, ny, 1);
    d.set([(nx * l * 0.5 + 0.5) * 255, (ny * l * 0.5 + 0.5) * 255, (l * 0.5 + 0.5) * 255, 255], (y * size + x) * 4);
  }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function tile(x, y, n) { // value noise that repeats every n cells
  x *= n; y *= n; const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const w = (a) => ((a % n) + n) % n;
  return (hash(w(i), w(j)) * (1 - f) + hash(w(i + 1), w(j)) * f) * (1 - g) + (hash(w(i), w(j + 1)) * (1 - f) + hash(w(i + 1), w(j + 1)) * f) * g;
}
export const makeNormals = () => ({
  // 4 × 4 paving slabs with worn faces; 8 × 16 courses of brick; choppy water
  uStone: { value: normalMap(256, (u, v) => { const a = (u * 4) % 1, b = (v * 4) % 1, e = Math.min(a, 1 - a, b, 1 - b); return Math.min(e * 14, 1) * 0.6 + hash(Math.floor(u * 4), Math.floor(v * 4)) * 0.25 + tile(u, v, 32) * 0.25; }, 3) },
  uBrick: { value: normalMap(256, (u, v) => { const r = Math.floor(v * 16), a = (u * 8 + (r % 2) * 0.5) % 1, b = (v * 16) % 1; return Math.min(Math.min(a, 1 - a) * 12, Math.min(b, 1 - b) * 6, 1) + tile(u, v, 64) * 0.3; }, 2.2) },
  uRipple: { value: normalMap(256, (u, v) => { const x = u + 0.05 * tile(u, v, 4), y = v + 0.05 * tile(v, u, 4); return tile(x, y, 6) * 1.6 + tile(y, x, 13) * 0.8 + tile(x, y, 29) * 0.35; }, 5) },
});

// ---------------------------------------------------------------- shadow map and occlusion
export class OutdoorLight {
  constructor(renderer, scene, uniforms, mobile) {
    Object.assign(this, { renderer, scene, u: uniforms });
    const S = mobile ? 2048 : 4096;
    this.rt = new THREE.WebGLRenderTarget(S, S, { depthTexture: new THREE.DepthTexture(S, S), generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.cam = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 10, 3210); this.cam.layers.set(CASTS);
    this.solid = new THREE.ShaderMaterial({ side: THREE.DoubleSide,
      vertexShader: 'varying float vY; void main(){ mat4 M = modelMatrix;\n#ifdef USE_INSTANCING\n M = modelMatrix * instanceMatrix;\n#endif\n vec4 w = M * vec4(position, 1.); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(vY, 0., 0., 1.); }' });
    this.last = new THREE.Vector3();
    uniforms.uShadowMap.value = this.rt.depthTexture;
  }

  draw(target, cam) {
    const { renderer: r, scene } = this, env = scene.environment; scene.overrideMaterial = this.solid; scene.environment = null;
    r.setRenderTarget(target); r.clear(); r.render(scene, cam); r.setRenderTarget(null); scene.overrideMaterial = null; scene.environment = env;
  }

  // redrawn only when the sun has moved, so it costs nothing the rest of the time
  due(sun) { return sun.y > 0.03 && this.last.distanceToSquared(sun) >= 1e-6; }
  update(sun) {
    const U = this.u; U.uShadowOn.value = sun.y > 0.03 ? 1 : 0;
    if (!U.uShadowOn.value || this.last.distanceToSquared(sun) < 1e-6) return;
    this.last.copy(sun);
    const c = this.cam; c.position.copy(sun).normalize().multiplyScalar(1500).add(new THREE.Vector3(0, 0, -60)); c.up.set(0, 1, 0); c.lookAt(0, 0, -60); c.updateMatrixWorld();
    U.uShadowM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const held = U.uShadowMap.value; U.uShadowMap.value = null; this.draw(this.rt, c); U.uShadowMap.value = held;
  }

  // ambient occlusion: look out from every point of a height map and see how much sky is left
  bakeOcclusion(mobile) {
    const S = mobile ? 512 : 1024, r = this.renderer;
    const h = new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType }), out = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false });
    const c = new THREE.OrthographicCamera(-HSPAN / 2, HSPAN / 2, HSPAN / 2, -HSPAN / 2, 1, 700); c.layers.set(CASTS); c.position.set(0, 600, 0); c.up.set(0, 0, 1); c.lookAt(0, 0, 0); c.updateMatrixWorld();
    const old = new THREE.Color(); r.getClearColor(old); const oa = r.getClearAlpha(); r.setClearColor(0x000000, 1); this.draw(h, c); r.setClearColor(old, oa);
    const m = new THREE.ShaderMaterial({ depthTest: false, uniforms: { h: { value: h.texture } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D h; void main(){ float s = 0.;
        for (float i = 0.; i < 16.; i++) { float a = i * .3927, m = 0.; vec2 d = vec2(cos(a), sin(a));
          for (float j = 1.; j < 7.; j++) { float r = j * j * 1.15; m = max(m, texture2D(h, vUv + d * r / ${HSPAN}.).r / r); }
          s += m / sqrt(1. + m * m); }
        gl_FragColor = vec4(vec3(1. - .85 * s / 16.), 1.); }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; const sc = new THREE.Scene(); sc.add(q);
    r.setRenderTarget(out); r.render(sc, new THREE.Camera()); r.setRenderTarget(null); h.dispose(); m.dispose();
    this.u.uOcc.value = out.texture;
  }
}
