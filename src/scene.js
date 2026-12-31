// A night-match digital twin of an Etihad-style football stadium: spiral ramp
// towers, cable-stayed masts, a saddle roof and a sky-blue three-tier bowl,
// plus everything the portfolio needs to fly between.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Match, BALL_R } from './match.js';
import { spectatorGeometry, staffGeometry } from './people.js';
import { createBaker, lightWithBake, BAKED } from './bake.js';
import { Sky, TIMES } from './sky.js';
import { OutdoorLight, LIGHT_GLSL, CASTS, makeNormals } from './outdoor.js';
import { buildCampus } from './campus.js';
import gsap from 'gsap';

const TAU = Math.PI * 2;
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const LIME = new THREE.Color('#d4ff3a');

// Superellipse point at angle t: the plan shape of the bowl, roof and shell.
function se(t, A, B, n) {
  const c = Math.cos(t), s = Math.sin(t);
  const r = Math.pow(Math.pow(Math.abs(c) / A, n) + Math.pow(Math.abs(s) / B, n), -1 / n);
  return [r * c, r * s];
}

// Grid surface: fn(u, v) → [x, y, z], u wraps around the stadium.
function surface(U, V, fn) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= V; j++) {
    for (let i = 0; i <= U; i++) {
      pos.push(...fn(i / U, j / V));
      uv.push(i / U, j / V);
    }
  }
  for (let j = 0; j < V; j++) {
    for (let i = 0; i < U; i++) {
      const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Stand profile: (offset from the front row, height). Three tiers with concourse bands.
const BOWL = { A: 66, B: 47, n: 4 };
const STAND = [[0, 0], [0, 1.4], [17, 12.5], [17, 16], [19, 16.5], [29, 25], [29, 29], [31, 29.5], [44, 44]];
const TIERS = [[1, 2], [4, 5], [7, 8]]; // seating segments of STAND
const ROOF_OPEN = { A: 72, B: 53, n: 4 };
const SHELL = { A: 120, B: 101, n: 4 };
// saddle roof: lower at the ends, higher along the sides
const roofOutY = (t) => 45.5 + 10 * Math.abs(Math.sin(t)) ** 4;
const roofInY = (t) => 47.5 + 3.5 * Math.abs(Math.sin(t)) ** 3;

// Exponential-squared fog for hand-written shaders, matching what three.js does to its own.
// 1 / gl_FragCoord.w is the distance along the view, so no extra varying is needed.
function hazy(material) {
  material.fragmentShader = 'uniform vec3 uFogC; uniform float uFogD;\n' + material.fragmentShader.replace(/\}\s*$/, 'float fd = uFogD / gl_FragCoord.w; gl_FragColor.rgb = mix(uFogC, gl_FragColor.rgb, exp(-fd * fd)); }');
  return material;
}

// Reads the planar reflection (see renderMirror). `blur` is a mip level: grass scatters, puddles do not.
const MIRROR = `
  uniform sampler2D uMirror; uniform mat4 uMirrorM; uniform float uMirrorOn;
  vec3 mirrored(vec3 w, vec2 wobble, float blur) {
    vec4 p = uMirrorM * vec4(w, 1.);
    return min(textureLod(uMirror, clamp(p.xy / p.w + wobble, .002, .998), blur).rgb, vec3(1.6));
  }`;

export class Stadium {
  constructor(canvas, { mobile = false } = {}) {
    this.mobile = mobile;
    this.clock = new THREE.Clock();
    this.time = 0;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1 : 1.25));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x070c15, 0.0005);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.3, 6000);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    this.uniforms = {
      uTime: { value: 0 },
      uLights: { value: 0 },   // 0 → 1 floodlight warm-up
      uWave: { value: 0 },     // Mexican wave head (0..1 around the bowl)
      uHype: { value: 0 },     // crowd excitement
      uDay: { value: 0 },      // 0 night → 1 day
      uDusk: { value: 0 },     // golden-hour tint
      uRain: { value: 0 },     // weather
      uCam: { value: new THREE.Vector3() },
      uFogC: { value: this.scene.fog.color },
      uFogD: { value: this.scene.fog.density },
      uMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 },
    };
    this.sunDir = new THREE.Vector3(...TIMES.night.sun);
    Object.assign(this.uniforms, {
      uSunDir: { value: this.sunDir }, uSunCol: { value: new THREE.Vector3() }, uAmb: { value: new THREE.Vector3(...TIMES.night.amb) }, uBounce: { value: new THREE.Vector3(...TIMES.night.bounce) },
      uAlpen: { value: 0 }, uShadowMap: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uOcc: { value: null }, uTaps: { value: mobile ? 5 : 12 },
      ...makeNormals(),
    });
    this.mirrorGLSL = MIRROR;
    this.shellColor = { a: new THREE.Color('#62c8ff'), b: new THREE.Color('#62c8ff'), chase: 0, power: 0 };

    this.anchors = {};
    this.players = [];
    this.netLines = null;

    this.baker = createBaker({ se, opening: ROOF_OPEN, roofY: roofInY, stand: STAND, bowl: BOWL });
    this.buildSky();
    const before = new Set(this.scene.children);
    this.buildGround();
    // everything on the campus except the ground itself: skipped while the camera is down inside the bowl
    this.campusOnly = this.scene.children.filter((o) => !before.has(o) && o !== this.campus.ground && !o.isLight);
    this.buildPitch();
    this.buildBowl();
    this.buildShell();
    this.buildLights();
    this.buildFixtures();
    this.buildStewards();
    this.buildPhotographers();
    this.buildSubstitutes();
    this.buildBall();
    this.buildTrophy();
    this.buildScreen();
    this.buildConfetti();
    this.buildFireworks();
    // every hand-written surface takes the same fog as the rest
    const seen = new Set();
    this.scene.traverse((o) => { const m = o.material; if (m?.isShaderMaterial && m.uniforms.uFogD && !m.userData.airy && m !== this.sky.dome.material && m.blending === THREE.NormalBlending && !seen.has(m)) { seen.add(m); hazy(m); } });
    this.buildMirror();
    this.buildPost();
    this.light.bakeOcclusion(mobile);

    // Camera rig state: base pose + transient effects
    this.rig = {
      pos: new THREE.Vector3(260, 140, 360),
      target: new THREE.Vector3(0, 20, 0),
      fov: 42,
      drift: 1,          // idle breathing amount
      orbit: 0,          // auto-orbit speed (rad/s) around target
      yaw: 0, yawTarget: 0, pitch: 0, pitchTarget: 0,
      shake: 0,
    };
    this.mouse = new THREE.Vector2();
    this.mouseEase = new THREE.Vector2();
    this.prevCam = new THREE.Vector3();
    this.speed = 0;
    this.raycaster = new THREE.Raycaster();

    this.resize();
    window.addEventListener('resize', () => this.resize());
    // follow the screen's pixel density when the window moves between displays
    const watchDpr = () => matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener('change', () => {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.mobile ? 1 : 1.25));
      this.resize();
      watchDpr();
    }, { once: true });
    watchDpr();
  }

  // ---------------------------------------------------------------- world
  buildSky() {
    this.sky = new Sky(this.renderer, this.scene, this.uniforms, this.mobile);
    this.stars = { material: { get opacity() { return this.u.value; }, set opacity(v) { this.u.value = v; }, u: this.sky.live.stars } };
    this.light = new OutdoorLight(this.renderer, this.scene, this.uniforms, this.mobile);
  }

  buildGround() {
    this.campus = buildCampus(this);
    this.ground = this.campus.ground;
    this.buildSurroundings();
  }

  // the club flag: sky blue and white halves with the initials
  flagTexture() {
    return (this._flag ||= canvasTex(256, 160, (x, w, h) => {
      x.fillStyle = '#5bb8ee'; x.fillRect(0, 0, w, h); x.fillStyle = '#f4f8fc'; x.fillRect(0, h * 0.36, w, h * 0.28);
      x.fillStyle = '#12305c'; x.font = '900 46px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SDP42', w / 2, h / 2 + 2);
    }));
  }

  // Trees, street lamps, fans walking in, traffic, and a city skyline.
  buildSurroundings() {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
    const rnd = (a, b) => a + Math.random() * (b - a);
    // street lamps along the approach path and round the plaza
    const lamps = [];
    for (let al = 160; al < 700; al += 46) for (const side of [-1, 1]) {
      const px = 0.62 * al, pz = 0.78 * al, off = -Math.sin(al * 0.02) * 18 + side * 12;
      lamps.push([px - 0.78 * off, pz + 0.62 * off]);
    }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; lamps.push([Math.cos(a) * 182, Math.sin(a) * 158]); }
    const poleG = new THREE.CylinderGeometry(0.12, 0.16, 7, 6); poleG.translate(0, 3.5, 0);
    const poles = new THREE.InstancedMesh(this.plain(poleG, '#2b3038', 0.5, 0.6), this.outdoorMaterial, lamps.length);
    const heads = new Float32Array(lamps.length * 3);
    lamps.forEach(([x, z], i) => { poles.setMatrixAt(i, m4.makeTranslation(x, 0, z)); heads.set([x, 7.1, z], i * 3); });
    this.scene.add(poles);
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(heads, 3));
    this.lampHeads = new THREE.Points(hg, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uDay; varying float vA; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; gl_PointSize = min(40., 900. / -mv.z); vA = 1. - uDay; }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = (exp(-d*14.) + exp(-d*5.)*.25) * vA; gl_FragColor = vec4(vec3(1., .82, .55) * a * 2., 1.); }`,
    }));
    this.scene.add(this.lampHeads);

    // fans walking in along the path and across the plaza (animated on the GPU)
    const F = this.mobile ? 200 : 500;
    const fanBody = mergeGeometries([new THREE.CylinderGeometry(0.22, 0.2, 1.1, 6).translate(0, 0.95, 0).toNonIndexed(), new THREE.SphereGeometry(0.13, 6, 4).translate(0, 1.65, 0).toNonIndexed()]);
    const fans = new THREE.InstancedMesh(fanBody, null, F);
    const route = new Float32Array(F * 4);
    const fcol = ['#62c8ff', '#ffffff', '#1c3a6b', '#62c8ff', '#2b2f38', '#d9e6f2'];
    for (let i = 0; i < F; i++) {
      fans.setMatrixAt(i, m4.identity());
      fans.setColorAt(i, new THREE.Color(fcol[i % fcol.length]));
      // x: 0 path walker / 1 plaza walker, y: start offset, z: lateral offset, w: speed
      route.set([Math.random() < 0.55 ? 0 : 1, Math.random(), (Math.random() - 0.5) * 16, rnd(0.8, 1.5)], i * 4);
    }
    fanBody.setAttribute('route', new THREE.InstancedBufferAttribute(route, 4));
    fans.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `attribute vec4 route; uniform float uTime, uDay, uLights; varying vec3 vC;
        void main(){
          float t = fract(route.y + uTime * route.w * .004);
          vec3 base;
          vec2 fwd;
          if (route.x < .5) {               // walk the approach path toward the stadium
            float al = mix(690., 175., t);
            float off = -sin(al * .02) * 18. + route.z * .6;
            base = vec3(.62 * al - .78 * off, 0., .78 * al + .62 * off);
            fwd = -vec2(.62, .78);
          } else {                          // stroll round the esplanade
            float a = route.y * 6.2832 + t * 6.2832 * sign(route.z) * .25;
            float r = 141. + abs(route.z) * 1.7;
            base = vec3(cos(a) * r * 1.12, 0., sin(a) * r);
            fwd = normalize(vec2(-sin(a), cos(a)));
          }
          vec3 p = position;
          p.y += abs(sin(uTime * 8. * route.w + route.y * 50.)) * .06;
          float ang = atan(fwd.x, fwd.y);
          p.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p.xz;
          vec4 w = vec4(base + p * 1.5, 1.);
          gl_Position = projectionMatrix * viewMatrix * w;
          vC = instanceColor * (0.18 + .82 * max(uDay, uLights * .5)) * (.6 + .4 * normal.y);
        }`,
      fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.); }`,
    });
    fans.frustumCulled = false;
    this.scene.add(fans);

    // parked cars in the marked bays
    const lots = [[-10, -236, 126, 50], [-10, -236, 126, 50], [262, 60, 46, 62]];
    const carG = mergeGeometries([new THREE.BoxGeometry(1.8, 0.7, 4.2).translate(0, 0.55, 0), new THREE.BoxGeometry(1.55, 0.55, 2.1).translate(0, 1.15, -0.2)]);
    const CARS = this.mobile ? 150 : 420;
    const cars2 = new THREE.InstancedMesh(this.plain(carG, '#ffffff', 0.25, 0.3), this.outdoorMaterial, CARS);
    const paints = ['#e8eaee', '#1a1c22', '#9aa2ad', '#b3202a', '#27406e', '#e8eaee', '#5c636d'];
    for (let i = 0; i < CARS; i++) {
      const [cx, cz, hw, hh] = lots[i % lots.length];
      const x = Math.floor(rnd(cx - hw, cx + hw) / 2.8) * 2.8 + 1.4;
      const z = Math.floor(rnd(cz - hh, cz + hh - 10) / 14) * 14 + (Math.random() < 0.5 ? 2.6 : 7.6);
      cars2.setMatrixAt(i, m4.makeTranslation(x, 0, z));
      cars2.setColorAt(i, new THREE.Color(paints[i % paints.length]));
    }
    cars2.frustumCulled = false; cars2.layers.enable(CASTS); poles.layers.enable(CASTS); poles.frustumCulled = false;
    this.scene.add(cars2);

  }

  buildPitch() {
    const W = 105, H = 68, S = 16; // texture px per metre (16 keeps lines crisp and halves start-up work)
    const tex = canvasTex(W * S + 200, H * S + 200, (x, w, h) => {
      const pad = 100;
      // apron + mowing stripes
      x.fillStyle = '#16451f'; x.fillRect(0, 0, w, h);
      const stripes = 14;
      for (let i = 0; i < stripes; i++) {
        x.fillStyle = i % 2 ? '#1b6a2b' : '#35923f';
        x.fillRect(pad + (i * W * S) / stripes, pad, (W * S) / stripes + 1, H * S);
      }
      // cross-mowing: faint perpendicular bands
      for (let j = 0; j < 12; j++) {
        x.fillStyle = j % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
        x.fillRect(pad, pad + (j * H * S) / 12, W * S, (H * S) / 12 + 1);
      }
      // goalmouth and centre wear
      for (const [cx, cy, r] of [[5, H / 2, 6], [W - 5, H / 2, 6], [W / 2, H / 2, 5], [11, H / 2, 3], [W - 11, H / 2, 3]]) {
        const g = x.createRadialGradient(pad + cx * S, pad + cy * S, 0, pad + cx * S, pad + cy * S, r * S);
        g.addColorStop(0, 'rgba(120,110,60,0.35)'); g.addColorStop(1, 'rgba(120,110,60,0)');
        x.fillStyle = g; x.fillRect(pad + (cx - r) * S, pad + (cy - r) * S, 2 * r * S, 2 * r * S);
      }
      // fine grass grain
      const img = x.getImageData(0, 0, w, h);
      for (let i = 0; i < img.data.length; i += 4) {
        const n = (Math.random() - 0.5) * 16 + (Math.random() < 0.02 ? 12 : 0);
        img.data[i] += n * 0.6; img.data[i + 1] += n; img.data[i + 2] += n * 0.5;
      }
      x.putImageData(img, 0, 0);
      x.strokeStyle = 'rgba(255,255,255,0.92)';
      x.lineWidth = 0.12 * S;
      const m = (v) => pad + v * S;
      x.strokeRect(m(0), m(0), W * S, H * S);
      x.beginPath(); x.moveTo(m(W / 2), m(0)); x.lineTo(m(W / 2), m(H)); x.stroke();
      x.beginPath(); x.arc(m(W / 2), m(H / 2), 9.15 * S, 0, TAU); x.stroke();
      x.fillStyle = '#fff';
      x.beginPath(); x.arc(m(W / 2), m(H / 2), 0.3 * S, 0, TAU); x.fill();
      for (const side of [0, 1]) {
        const dir = side ? -1 : 1, gx = side ? W : 0;
        x.strokeRect(m(side ? W - 16.5 : 0), m(H / 2 - 20.16), 16.5 * S, 40.32 * S);
        x.strokeRect(m(side ? W - 5.5 : 0), m(H / 2 - 9.16), 5.5 * S, 18.32 * S);
        x.beginPath(); x.arc(m(gx + dir * 11), m(H / 2), 0.3 * S, 0, TAU); x.fill();
        x.beginPath();
        const a = Math.acos(5.5 / 9.15);
        if (side) x.arc(m(W - 11), m(H / 2), 9.15 * S, Math.PI - a, Math.PI + a);
        else x.arc(m(11), m(H / 2), 9.15 * S, -a, a);
        x.stroke();
        for (const cy of [0, H]) { x.beginPath(); x.arc(m(gx), m(cy), S, 0, TAU); x.stroke(); }
      }
    });
    this.pitchMat = new THREE.ShaderMaterial({
      uniforms: { ...this.uniforms, map: { value: tex }, uSun: { value: this.sunDir }, uSpot: { value: new THREE.Vector3(0, 0, 0) }, uBake: { value: this.baker.pitch() } },
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform sampler2D map, uBake; ${MIRROR} uniform vec3 uSun, uCam, uSpot; uniform float uLights, uDay, uDusk, uRain;
        float hs(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
        void main(){
          vec3 c = texture2D(map, vUv).rgb;
          // sunlight only reaches the grass through the roof opening
          vec2 hit = abs(vW.xz + uSun.xz / max(uSun.y, .05) * 49.) / vec2(${ROOF_OPEN.A}., ${ROOF_OPEN.B}.);
          hit *= hit;
          float sun = smoothstep(1.12, .9, sqrt(sqrt(dot(hit, hit))));
          // floodlight and open sky come from the bake; the sun moves, so it stays live
          vec3 bk = texture2D(uBake, vec2(vW.x / 116., vW.z / 78.) + .5).rgb;
          float flood = (.07 + uLights * 1.05) * (.2 + .84 * bk.g);
          float dayL = .16 + .62 * bk.r + sun * .72;
          vec3 L = vec3(mix(flood, dayL, uDay)) * mix(vec3(1.), vec3(1.2, .9, .68), uDusk * sun);
          // mown stripes read light or dark depending on which way you look along them
          float stripe = mod(floor(vUv.x * 14.), 2.) * 2. - 1.;
          c *= 1. + .07 * stripe * sign(uCam.x - vW.x);
          // natural turf: calmer green, patchy growth, and blades that appear as you get close
          c = mix(vec3(dot(c, vec3(.3, .6, .1))), c, .74) * vec3(1.04, .95, .86);
          float far = length(uCam - vW);
          float patchy = vn(vW.xz * .11) * .6 + vn(vW.xz * .45) * .4;
          c *= .86 + .26 * patchy;
          float near = 1. - smoothstep(6., 46., far);
          if (near > .01) {
            float blades = vn(vW.xz * vec2(34., 13.)) * .55 + vn(vW.xz * vec2(15., 41.) + 7.) * .45;
            c *= 1. + (blades - .5) * .62 * near;
            c += vec3(.05, .07, .015) * smoothstep(.72, .95, blades) * near;
          }
          c *= L * (1. - uRain * .15);
          c = min(c, vec3(.74, .78, .76)); // painted lines are paint, not neon
          // a watered pitch: the boards and stands smear across it, far more so in the rain
          if (uMirrorOn > .001) {
            float f = pow(clamp(1. - abs(normalize(uCam - vW).y), 0., 1.), 2.2), rip = vn(vW.xz * vec2(5., 5.)) - .5;
            vec3 m = mirrored(vW, vec2(rip * .012, rip * .035) * mix(1.4, .7, uRain), mix(3.6, 2., uRain));
            c = mix(c, m, f * uMirrorOn * mix(.3 * (1. - uDay * .85), .74, uRain));
          } else if (uRain > .01) c += vec3(.5, .55, .65) * pow(clamp(1. - abs(normalize(uCam - vW).y), 0., 1.), 3.) * uRain * .3 * flood;
          if (uSpot.z > .01) c *= mix(1., .55 + .95 * smoothstep(11., 3., length(vW.xz - uSpot.xy)), uSpot.z);
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(W + 10, H + 10), this.pitchMat);
    pitch.rotation.x = -Math.PI / 2;
    this.pitch = pitch;
    this.scene.add(pitch);

    // dark apron out to the stands
    const apron = new THREE.Mesh(
      surface(160, 1, (u, v) => {
        const t = u * TAU;
        const [ax, az] = v ? se(t, BOWL.A + 0.5, BOWL.B + 0.5, BOWL.n) : [Math.cos(t) * 60 * 1.0, Math.sin(t) * 39];
        if (!v) { const k = Math.min(57.5 / Math.abs(Math.cos(t) || 1e-6), 39 / Math.abs(Math.sin(t) || 1e-6)); return [Math.cos(t) * k, -0.02, Math.sin(t) * k]; }
        return [ax, -0.02, az];
      }),
      lightWithBake(new THREE.MeshLambertMaterial({ color: '#7b8078' }), this.uniforms)
    );
    this.bakeInto(apron.geometry, (u, v, p) => this.baker.point(p[0], 0.05, p[2], 0, 1, 0));
    this.apron = apron;
    this.scene.add(apron);
    this.pitchLights = new THREE.HemisphereLight(0xdfe9ff, 0x0b1a10, 0.15);
    this.scene.add(this.pitchLights);
  }

  // Store baked light on a mesh's vertices: fn(u, v, [x, y, z]) → [sky, flood, grass]
  bakeInto(geo, fn) {
    const uv = geo.attributes.uv, p = geo.attributes.position, out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) out.set(fn(uv.getX(i), uv.getY(i), [p.getX(i), p.getY(i), p.getZ(i)]), i * 3);
    geo.setAttribute('baked', new THREE.BufferAttribute(out, 3));
  }

  buildBowl() {
    const pt = (u, d, h) => { const [x, z] = se(u * TAU, BOWL.A + d, BOWL.B + d, BOWL.n); return [x, h, z]; };
    const U = this.mobile ? 180 : 320;

    // seat rows: sky-blue seat backs over concrete risers, tiled along each tier
    const seatTex = canvasTex(256, 64, (x, w, h) => {
      x.fillStyle = '#3a4350'; x.fillRect(0, 0, w, h);           // riser
      x.fillStyle = '#4b5562'; x.fillRect(0, h * 0.62, w, h * 0.38); // tread
      for (let i = 0; i < 8; i++) {
        const sx = i * 32 + 3;
        const g = x.createLinearGradient(0, 6, 0, 40);
        g.addColorStop(0, '#8fd2f7'); g.addColorStop(1, '#4a9ad6');
        x.fillStyle = g;
        x.beginPath(); x.roundRect(sx, 6, 26, 34, 5); x.fill();
        x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(sx, 36, 26, 4);
      }
    });
    seatTex.wrapS = seatTex.wrapT = THREE.RepeatWrapping;
    const { baker } = this;
    const concrete = lightWithBake(new THREE.MeshLambertMaterial({ color: '#38424f', side: THREE.DoubleSide }), this.uniforms);
    this.bowlMat = concrete;
    for (let k = 0; k < STAND.length - 1; k++) {
      const [d0, h0] = STAND[k], [d1, h1] = STAND[k + 1];
      const seating = TIERS.some(([a]) => a === k);
      const steps = seating ? 6 : 1; // enough rows of vertices for the light to fall off up the tier
      const geo = surface(U, steps, (u, v) => pt(u, d0 + (d1 - d0) * v, h0 + (h1 - h0) * v));
      this.bakeInto(geo, (u, v) => baker.stand(u, baker.along(k, v)));
      let mat = concrete;
      if (seating) {
        const t = seatTex.clone(); t.needsUpdate = true;
        const len = Math.hypot(d1 - d0, h1 - h0);
        t.repeat.set(Math.round((2 * (BOWL.A + BOWL.B + d0 + d1)) * 1.6 / 4), Math.round(len / 0.85));
        mat = lightWithBake(new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }), this.uniforms);
      }
      const mesh = new THREE.Mesh(geo, mat);
      this.scene.add(mesh);
    }

    // aisles (vomitory stairs) cutting through every tier
    const aisleMat = lightWithBake(new THREE.MeshLambertMaterial({ color: '#6a7480', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), this.uniforms);
    const aisles = 28, aisleGeos = [];
    for (const [a, b] of TIERS) for (let i = 0; i < aisles; i++) {
      const u0 = (i + 0.5) / aisles, du = 0.0035;
      const strip = surface(2, 6, (u, v) => pt(u0 - du + u * du * 2, STAND[a][0] + (STAND[b][0] - STAND[a][0]) * v, STAND[a][1] + (STAND[b][1] - STAND[a][1]) * v + 0.02));
      this.bakeInto(strip, (u, v) => baker.stand(u0, baker.along(a, v)));
      aisleGeos.push(strip);
    }
    this.scene.add(new THREE.Mesh(mergeGeometries(aisleGeos), aisleMat));

    // vomitories: lit doorways into the concourse with a glowing exit sign over each
    const doorTex = canvasTex(128, 160, (x, w, h) => {
      const g = x.createLinearGradient(0, 40, 0, h); g.addColorStop(0, '#ffe2ae'); g.addColorStop(1, '#7a5426');
      x.fillStyle = '#0a0d12'; x.fillRect(0, 0, w, h); x.fillStyle = g; x.fillRect(12, 42, w - 24, h);
      x.fillStyle = '#2a1c0c'; for (const px of [38, 78]) { x.beginPath(); x.arc(px, 92, 8, 0, TAU); x.fill(); x.fillRect(px - 9, 101, 18, 60); }
      x.fillStyle = '#12e07a'; x.fillRect(30, 8, w - 60, 26); x.fillStyle = '#03210f'; x.font = '900 22px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('EXIT', w / 2, 22);
    });
    const doorSpots = [];
    for (const [k, f] of [[1, 0.5], [7, 0.42]]) for (let i = 0; i < aisles; i += 2) {
      const [d0, h0] = STAND[k], [d1, h1] = STAND[k + 1];
      doorSpots.push(pt((i + 0.5) / aisles, d0 + (d1 - d0) * f, h0 + (h1 - h0) * f));
    }
    const lit = new THREE.MeshStandardMaterial({ color: '#0c0f14', emissive: '#ffffff', emissiveMap: doorTex, emissiveIntensity: 0.6 }), dull = new THREE.MeshLambertMaterial({ color: '#2c343f' });
    const doors = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 2.7, 2.2).translate(0, 1.25, -0.6), [dull, dull, dull, dull, lit, dull], doorSpots.length);
    const dm = new THREE.Matrix4(), dq = new THREE.Quaternion();
    doorSpots.forEach(([x, y, z], i) => doors.setMatrixAt(i, dm.compose(new THREE.Vector3(x, y, z), dq.setFromAxisAngle(Y_AXIS, Math.atan2(-x, -z)), new THREE.Vector3(1, 1, 1))));
    doors.frustumCulled = false;
    this.scene.add(doors);

    // concourse LED ribbons on the tier fronts
    // LED panels with the club's name sliding round the bowl: dark, like the real thing
    for (const [d, y0, y1, bg, fg, words, rep, dir] of [[17, 12.6, 15.9, '#0d4f8f', '#e9f5ff', 'SDP42 FC', 22, 1], [29, 25.1, 28.9, '#0a1220', '#62c8ff', 'DATA SCIENCE · AI', 14, -1]]) {
      const tex = canvasTex(1024, 128, (x, w, h) => {
        const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, bg); g.addColorStop(1, '#050b14'); x.fillStyle = g; x.fillRect(0, 0, w, h);
        x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 66px Archivo, Arial, sans-serif'; x.fillText(words, w / 2, h / 2 + 3);
        x.fillRect(0, h - 7, w, 4);
      });
      tex.wrapS = THREE.RepeatWrapping;
      this.scene.add(new THREE.Mesh(surface(U, 1, (u, v) => pt(u, d - 0.05, v ? y1 : y0)), new THREE.ShaderMaterial({
        uniforms: { ...this.uniforms, map: { value: tex } }, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform float uLights, uTime; void main(){
          vec2 p = vec2(vUv.x * ${rep}. + uTime * .012 * ${dir}., vUv.y);
          float seam = smoothstep(.0, .02, abs(fract(p.x * 6.) - .5) * 2. - .0);
          gl_FragColor = vec4(texture2D(map, p).rgb * (.12 + uLights * .78) * (.82 + .18 * seam), 1.); }`,
      })));
    }

    // crowd: a full house. One spectator per seat on a real row/seat grid,
    // with a two-tier "SDP42" tifo mosaic behind the west goal.
    const geo = spectatorGeometry();

    // tifo bitmap
    const TW = 150, TH = 34;
    const tc = document.createElement('canvas'); tc.width = TW; tc.height = TH;
    const tx = tc.getContext('2d');
    tx.fillStyle = '#2a8fe0'; tx.fillRect(0, 0, TW, TH);
    tx.fillStyle = '#ffffff'; for (let i = 0; i < TW; i += 10) tx.fillRect(i, 0, 3, TH);
    tx.fillStyle = '#0b2a52'; tx.fillRect(16, 4, TW - 32, TH - 8);
    tx.fillStyle = '#ffffff'; tx.font = '900 25px Arial'; tx.textAlign = 'center'; tx.textBaseline = 'middle';
    tx.fillText('SDP42', TW / 2, TH / 2 + 1);
    const tifo = tx.getImageData(0, 0, TW, TH).data;

    const seatW = 0.55, rowD = 0.85;
    const perim = (d) => { let L = 0, prev = se(0, BOWL.A + d, BOWL.B + d, BOWL.n); for (let i = 1; i <= 200; i++) { const q = se((i / 200) * TAU, BOWL.A + d, BOWL.B + d, BOWL.n); L += Math.hypot(q[0] - prev[0], q[1] - prev[1]); prev = q; } return L; };
    const seats = [];
    let tifoRow = 0;
    TIERS.forEach(([a, b], ti) => {
      const len = Math.hypot(STAND[b][0] - STAND[a][0], STAND[b][1] - STAND[a][1]);
      const rows = Math.round(len / rowD);
      for (let r = 0; r < rows; r++) {
        const f = (r + 0.55) / rows;
        const d = STAND[a][0] + (STAND[b][0] - STAND[a][0]) * f;
        const h = STAND[a][1] + (STAND[b][1] - STAND[a][1]) * f;
        const n = Math.floor(perim(d) / seatW);
        const inTifo = ti < 2; // lower + middle tiers carry the mosaic
        const trow = inTifo ? tifoRow++ : -1;
        for (let k = 0; k < n; k++) {
          const u = (k + 0.5) / n;
          if (Math.abs(((u * aisles) % 1) - 0.5) < 0.05) continue; // aisle
          seats.push([u, d, h, trow, ti]);
        }
      }
    });
    const totalRowsTifo = tifoRow;
    const cap = this.mobile ? 9000 : 26000;
    const stride = Math.max(1, seats.length / cap);
    const count = Math.min(cap, seats.length);
    // Split the bowl into sectors so the ones behind the camera are never drawn
    const SECTORS = this.mobile ? 6 : 12;
    const picks = Array.from({ length: SECTORS }, () => []);
    for (let i = 0; i < count; i++) { const seat = seats[Math.floor(i * stride)]; picks[Math.min(SECTORS - 1, Math.floor(seat[0] * SECTORS))].push(seat); }
    const awayPalette = ['#b3122a', '#15171c', '#c8102e', '#e8e8ea', '#7d0c1e'].map((h) => new THREE.Color(h)); // the BUGS FC away end
    const palette = ['#6cabdd', '#1b2330', '#7fb9e6', '#2a3444', '#eef3f8', '#5a9fd6', '#1c3a6b', '#39465a', '#6cabdd', '#8c9098', '#a33b3b', '#4d5b45', '#c9b79a', '#101521'].map((h) => new THREE.Color(h));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), at3 = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    const crowdMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `attribute vec2 phase; attribute vec3 baked; attribute float part; varying vec3 vShirt, vL; varying vec4 vLocal; varying float vLight, vSeed, vFlash;
        uniform float uTime, uWave, uHype, uLights, uDay, uDusk; ${BAKED}
        void main(){
          bool card = phase.y < 0.;
          float seed = card ? fract(phase.x * 91.7) : phase.y, s2 = fract(seed * 57.31), s3 = fract(seed * 913.7);
          float dw = abs(fract(phase.x - uWave + .5) - .5);
          float wave = smoothstep(.06, .0, dw);
          float excited = smoothstep(s2 * .7, s2 * .7 + .25, uHype);
          float up = card ? wave : max(wave, excited);
          vec3 p = position, n = normal;
          if (part > 1.5) {
            // arms rest in the lap, clap, or go up with the wave and the goals
            float side = part > 2.5 ? 1. : -1.;
            float clap = step(.86, s3) * (1. - up);
            float a = mix(-.75 - s2 * .35, -2.75 + sin(uTime * 8. + seed * 40.) * .22, up);
            a = mix(a, -1.45, clap);
            if (side > 0. && s3 > .8 && s3 < .818 && up < .1) a = -2.1 + sin(uTime * .7 + seed * 30.) * .12; // holding a phone up
            vec3 sh = vec3(.215 * side, .46, 0.); vec3 r = p - sh;
            float c = cos(a), s = sin(a);
            r.yz = mat2(c, s, -s, c) * r.yz; n.yz = mat2(c, s, -s, c) * n.yz;
            float in_ = clap * (.55 + .3 * sin(uTime * 11. + seed * 60.)) + (1. - up) * (1. - clap) * .3;
            r.x -= side * in_ * length(r) * .75;
            p = sh + r;
          }
          if (part > .5 && part < 1.5) {           // heads turn to follow play
            float yaw = sin(uTime * .35 + seed * 20.) * .45 * step(.3, s2);
            float c = cos(yaw), s = sin(yaw); p.xz = mat2(c, s, -s, c) * p.xz; n.xz = mat2(c, s, -s, c) * n.xz;
          }
          float bounce = excited * abs(sin(uTime * (5.5 + s2 * 2.) + seed * 6.2832)) * .22;
          p.y += wave * .42 + excited * .2 + bounce;
          p.x += sin(uTime * .9 + seed * 40.) * .02 * p.y; // nobody sits perfectly still
          vec4 w = instanceMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * viewMatrix * w;
          n = normalize(mat3(instanceMatrix) * n);
          vLight = (.34 + .66 * max(dot(n, normalize(vec3(-w.x * .006, 1., -w.z * .006))) * .6 + .4, 0.)) * mix(.45, 1., smoothstep(.0, .45, position.y));
          vL = bakedLight(baked, uDay, uDusk, uLights);
          vShirt = instanceColor * (card ? 1.2 : 1.); vSeed = card ? -1. - seed : seed;
          vLocal = vec4(position, part);
          float f = fract(sin(dot(phase, vec2(12.9898, 78.233)) + floor(uTime * 8.)) * 43758.5453);
          vFlash = card ? 0. : step(.9995 - uHype * .004, f) * step(.5, part) * step(part, 1.5) * (1. - uDay);
        }`,
      fragmentShader: `varying vec3 vShirt, vL; varying vec4 vLocal; varying float vLight, vSeed, vFlash;
        void main(){
          bool card = vSeed < 0.; float seed = card ? -1. - vSeed : vSeed; float s2 = fract(seed * 57.31), s4 = fract(seed * 311.1);
          vec3 skin = s2 < .25 ? vec3(.72, .45, .28) : s2 < .5 ? vec3(.47, .25, .13) : s2 < .75 ? vec3(.24, .11, .055) : vec3(.61, .35, .2);
          vec3 c = vShirt; float part = vLocal.w;
          if (part > 1.5) { if (vLocal.y < .22 && !card) c = skin; }             // sleeve, then bare arm
          else if (part > .5) {
            vec3 h = vLocal.xyz - vec3(0., .69, .01);
            vec3 hair = s4 < .5 ? vec3(.02, .014, .01) : s4 < .74 ? vec3(.07, .04, .02) : s4 < .82 ? vec3(.32, .3, .29) : vec3(.12, .42, .72);
            c = h.y > .035 - h.z * .35 || h.z < -.03 ? hair : skin;               // some wear a club cap
            if (h.z > .05 && abs(h.y - .01) < .012 && abs(abs(h.x) - .035) < .014) c = vec3(.03);
          } else if (s4 > .72 && !card && (vLocal.y > .49 || vLocal.z > .05 && vLocal.y > .2 && abs(abs(vLocal.x) - .07) < .03)) c = fract(vLocal.y * 9.) < .5 ? vec3(.8) : vec3(.12, .42, .72); // scarf
          else if (!card && vLocal.y < .14) c = vec3(.03, .04, .065);             // trousers
          c *= vLight * vL;
          float s3 = fract(seed * 913.7);
          if (!card && part > 2.5 && s3 > .8 && s3 < .818 && vLocal.y < .12) c = vec3(1.7, 1.8, 2.); // phone torch
          gl_FragColor = vec4(mix(c, vec3(8.), vFlash), 1.);
        }`,
    });
    this.crowd = picks.map((list) => {
      // shuffled, so thinning the crowd on slow machines leaves gaps evenly
      for (let i = list.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [list[i], list[j]] = [list[j], list[i]]; }
      const g = new THREE.BufferGeometry(); g.setIndex(geo.index);
      for (const k of ['position', 'normal', 'part']) g.setAttribute(k, geo.attributes[k]);
      const mesh = new THREE.InstancedMesh(g, crowdMat, list.length), phase = new Float32Array(list.length * 2), light = new Float32Array(list.length * 3);
      list.forEach(([u, d, h, trow, ti], k) => {
        const seg = TIERS[ti][0];
        light.set(baker.stand(u, baker.along(seg, (d - STAND[seg][0]) / (STAND[seg + 1][0] - STAND[seg][0]))), k * 3);
        const [x, y, z] = pt(u, d, h);
        q.setFromAxisAngle(yAxis, Math.atan2(-x, -z) + (Math.random() - 0.5) * 0.3);
        const s = (this.mobile ? 1.5 : 1.2) * (0.92 + Math.random() * 0.17);
        mesh.setMatrixAt(k, m4.compose(at3.set(x, y, z), q, sc.set(s * (0.94 + Math.random() * 0.16), s, s)));
        // west stand (u ≈ 0.5) between 0.40 and 0.60 holds up the tifo
        const tu = (u - 0.4) / 0.2;
        if (trow >= 0 && tu >= 0 && tu <= 1) {
          const j = (Math.floor((1 - trow / (totalRowsTifo - 1)) * (TH - 1)) * TW + Math.floor(tu * (TW - 1))) * 4;
          col.setRGB(tifo[j] / 255, tifo[j + 1] / 255, tifo[j + 2] / 255, THREE.SRGBColorSpace);
          phase.set([u, -1], k * 2); // negative = holding a card
        } else {
          const from = u > 0.865 && u < 0.915 ? awayPalette : palette;
          col.copy(from[(Math.random() * from.length) | 0]).multiplyScalar(0.7 + Math.random() * 0.35);
          phase.set([u, Math.random()], k * 2);
        }
        mesh.setColorAt(k, col);
      });
      g.setAttribute('phase', new THREE.InstancedBufferAttribute(phase, 2));
      g.setAttribute('baked', new THREE.InstancedBufferAttribute(light, 3));
      mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 3;
      this.scene.add(mesh);
      return mesh;
    });
    this.seatCount = seats.length;

    // big flags waving from the front rows
    const { cloths, clothMaterial } = this.campus;
    for (let i = 0; i < 12; i++) {
      const u = (i + 0.25) / 12;
      if (u > 0.38 && u < 0.62) continue; // not over the tifo
      const [x, y, z] = pt(u, 4 + (i % 3) * 3, 3.5 + (i % 3) * 2.2);
      const flag = new THREE.Mesh(cloths[i % cloths.length].geometry, clothMaterial);
      flag.scale.setScalar(0.8);
      flag.position.set(x, y + 3.2, z);
      flag.rotation.y = Math.atan2(-x, -z) + Math.PI / 2;
      this.scene.add(flag);
    }
  }

  // Etihad-style exterior, modelled from aerial and interior photos: banded
  // glass-and-metal facade, grey metal roof with a wide glazed inner band,
  // white fascia, drum towers with a spiral stripe, masts and cable stays.
  buildShell() {
    const U = this.mobile ? 160 : 240;
    const facadeGeo = surface(U, 1, (u, v) => {
      const t = u * TAU;
      const [x, z] = se(t, SHELL.A * 0.965, SHELL.B * 0.965, SHELL.n);
      return [x, v * (roofOutY(t) - 1.6), z];
    });
    const roofGeo = surface(U, 8, (u, v) => {
      const t = u * TAU;
      const [ox, oz] = se(t, SHELL.A, SHELL.B, SHELL.n);
      const [ix, iz] = se(t, ROOF_OPEN.A, ROOF_OPEN.B, ROOF_OPEN.n);
      const y0 = roofOutY(t), y1 = roofInY(t);
      return [ox + (ix - ox) * v, y0 + (y1 - y0) * v + Math.sin(v * Math.PI) * 1.1, oz + (iz - oz) * v];
    });
    const fasciaGeo = surface(U, 1, (u, v) => {
      const t = u * TAU;
      const [x, z] = se(t, SHELL.A + 0.05, SHELL.B + 0.05, SHELL.n);
      return [x, roofOutY(t) - v * 2.6, z];
    });

    const common = () => ({
      ...this.uniforms,
      uA: { value: this.shellColor.a }, uB: { value: this.shellColor.b },
      uChase: { value: 0 }, uPower: { value: 0 },
    });
    const vert = `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
    const norm = `float norm(vec2 p){ vec2 q = abs(p) / vec2(${SHELL.A}., ${SHELL.B}.); q *= q; return sqrt(sqrt(dot(q, q))); }`;

    this.shellMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: common(), vertexShader: vert,
      fragmentShader: `varying vec2 vUv; varying vec3 vW; ${LIGHT_GLSL} ${norm}
        uniform vec3 uA, uB; uniform float uChase, uPower;
        void main(){
          vec3 c;
          if (norm(uCam.xz) < norm(vW.xz)) { c = mix(vec3(.03, .035, .045), vec3(.26, .28, .32), uDay); }
          else {
            float y = vW.y;
            float mull = step(.43, abs(fract(vUv.x * 300.) - .5));
            float trans = step(.45, abs(fract(y / 3.5) - .5));
            float glass = 0.;
            float banner = 0.;
            float band = smoothstep(1.2, .9, abs(y - 29.5));
            vec2 sideQ = abs(vW.xz) / vec2(${SHELL.A}., ${SHELL.B}.); float side = step(sideQ.x, sideQ.y); float fin = side * step(.4, abs(fract(vUv.x * 150.) - .5)) * step(15., y);
            float poster = side * step(2., y) * step(y, 14.5) * step(.14, fract(vW.x / 23. + .5)) * step(abs(vW.x), 100.);
            float louvre = step(27., y) * (.5 + .5 * sin(y * 9.));
            glass = side * step(1., y) * step(y, 47.) * (1. - fin) * (1. - poster) + (1. - side) * step(abs(y - 20.), 2.2); banner = poster;
            vec3 led = mix(uA, uB, (.5 + .5 * sin(vUv.x * 37.7 - uTime * 2.)) * uChase);
            // day: grey cladding base, dark glazing with silver mullions, metal top
            vec3 day = vec3(.5, .52, .55) - smoothstep(.03, .0, abs(fract(vUv.x * 120.) - .5) - .47) * .05;
            day = mix(day, mix(vec3(.13, .17, .22), vec3(.6, .64, .68), max(mull, trans)), glass);
            day = mix(day, vec3(.74, .76, .79), fin); if (side < .5 && glass < .5) day = vec3(.6, .62, .65) - .06 * step(.5, fract(y * .7)) - .05 * step(.97, fract(vUv.x * 60.));
            vec2 pb = vec2(fract(vW.x / 23. + .5), y / 14.5); vec3 art = mix(vec3(.16, .5, .78), vec3(.03, .07, .17), step(.5, fract(floor(vW.x / 23. + .5) * .5 + .25))); art = mix(art, vec3(.8, .92, 1.), .75 * step(abs(length((pb - vec2(.57, .52)) * vec2(1.6, 1.)) - .27), .025)); art = mix(art, vec3(.45, .78, .98), step(.86, fract(pb.x * 1.5 + pb.y * .8)) * .5);
            day = mix(day, art, banner);
            // night: lit concourses, glowing banners and a sky-blue crown
            vec3 night = vec3(.03, .035, .05);
            night = mix(night, mix(vec3(.75, .6, .4) * (.12 + .6 * uLights) * (.35 + .65 * smoothstep(46., 12., y)), vec3(.05), max(mull, trans)), glass);
            night = mix(night, vec3(.09, .11, .14), fin);
            night = mix(night, pow(art, vec3(1.5)) * (.35 + .75 * uPower), banner);
            night += led * band * uPower * 1.5;
            // day colours are the cladding's own; light, sky reflections and shadow come from the shared model
            vec2 g = vW.xz / vec2(${SHELL.A}., ${SHELL.B}.); vec3 N = normalize(vec3(g.x * g.x * g.x / ${SHELL.A}., 0., g.y * g.y * g.y / ${SHELL.B}.));
            float pane = glass * (1. - max(mull, trans)) * (1. - banner); N = normalize(N + vec3(0., louvre * .35, 0.) + vec3(-N.z, 0., N.x) * (fract(vUv.x * 300.) - .5) * .05 * pane + vec3(-N.z, 0., N.x) * (fract(vUv.x * 150.) - .5) * .5 * fin);
            c = pbr(pow(day, vec3(1.7)), mix(.5, .07, pane), mix(.35, .1, pane), N, vW, min(occ(vW.xz + N.xz * 3.) + .15, .55 + .45 * smoothstep(0., 14., y))) + night * (1. - uDay);
            c = aerial(c, vW);
          }
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    this.shellMat.userData.airy = true;
    this.roofMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: common(), vertexShader: vert,
      fragmentShader: `varying vec2 vUv; varying vec3 vW; ${LIGHT_GLSL}
        uniform vec3 uA; uniform float uPower, uDusk;
        void main(){
          vec2 q = abs(vW.xz) / vec2(${SHELL.A}., ${SHELL.B}.);
          float ridge = smoothstep(.014, .0, abs(q.x - q.y));
          float glazed = smoothstep(.44, .47, vUv.y) * smoothstep(1., .985, vUv.y);
          float rib = step(.84, abs(fract(vUv.x * 72.) - .5) * 2.);
          float seam = step(.8, abs(fract(vUv.x * 300.) - .5) * 2.);
          float purlin = step(.86, abs(fract(vUv.y * 11.) - .5) * 2.);
          vec3 c;
          if (uCam.y > vW.y) {
            // top: pale metal sheet, glazed panels with a dark grid, corner ridges
            vec3 d = vec3(.6, .615, .63) - seam * .06 + step(q.x, q.y) * .02; d = mix(d, vec3(.86), step(.93, abs(fract(vUv.x * 36.) - .5) * 2.) * (1. - glazed) * .8);
            d = mix(d, mix(vec3(.66, .67, .64), vec3(.5, .51, .5), max(rib * .8, purlin * .5)), glazed);
            d -= ridge * .25;
            vec3 n = mix(vec3(.05, .06, .075) + seam * .01, uA * .14 * uPower + vec3(.03) - max(rib, purlin) * .02, glazed);
            vec3 N = normalize(cross(dFdx(vW), dFdy(vW))); if (N.y < 0.) N = -N; N = normalize(N + vec3(vW.z, 0., -vW.x) / length(vW.xz) * (fract(vUv.x * 300.) - .5) * .12);
            c = aerial(pbr(pow(d, vec3(1.8)), mix(.42, .3, glazed), mix(.55, .1, glazed), N, vW, 1.) + n * (1. - uDay), vW);
          } else {
            // underside: dark steel with heavy ribs; sky glows through the glazing
            vec3 d = mix(vec3(.13, .14, .16), vec3(.82, .88, .94), glazed);
            d = mix(d, vec3(.06, .065, .08), max(rib, purlin * glazed));
            vec3 n = mix(vec3(.018, .02, .028), vec3(.07, .085, .11), glazed) * (1. - max(rib, purlin * glazed) * .7);
            c = mix(n, d, uDay);
          }
          c *= 1. - uRain * .3;
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    this.roofMat.userData.airy = true;
    const fasciaMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: common(), vertexShader: vert,
      fragmentShader: `varying vec3 vW; ${LIGHT_GLSL} uniform float uPower; uniform vec3 uA;
        void main(){ vec2 g = vW.xz / vec2(${SHELL.A}., ${SHELL.B}.); vec3 N = normalize(vec3(g.x * g.x * g.x / ${SHELL.A}., .0, g.y * g.y * g.y / ${SHELL.B}.));
          gl_FragColor = vec4(aerial(pbr(vec3(.68, .7, .72), .4, .2, N, vW, 1.) + (vec3(.05, .06, .08) + uA * .12 * uPower) * (1. - uDay), vW), 1.); }`,
    });
    fasciaMat.userData.airy = true;
    const shell = [new THREE.Mesh(facadeGeo, this.shellMat), new THREE.Mesh(roofGeo, this.roofMat), new THREE.Mesh(fasciaGeo, fasciaMat)];
    shell.forEach((m) => m.layers.enable(CASTS));
    this.scene.add(...shell);

    // drum towers: one instanced mesh, a ramp stripe sheared into a real spiral
    const H = 23, bands = 5, bh = H / bands;
    const dark = [.1, .115, .14], grey = [.5, .52, .56], sky = [.36, .66, .92], white = [.66, .67, .69], disc = [.2, .21, .24];
    const prof = [];
    for (let j = 0; j < bands; j++) {
      const y = j * bh;
      prof.push([11.2, y, dark], [11.2, y + bh * .52, dark], [12, y + bh * .56, grey], [12, y + bh * .64, grey], [12, y + bh * .64, sky], [12, y + bh * .84, sky], [12, y + bh * .84, grey], [12, y + bh * .92, grey], [11.2, y + bh, dark]);
    }
    // a flat rim, a concrete drum, then the cone the mast grows out of
    prof.push([13, H, disc], [13, H + 1, disc], [5.4, H + 1.5, disc], [5.2, H + 1.5, white], [5.2, H + 4.6, white], [6.2, H + 4.8, disc], [6.2, H + 5.3, grey], [1.3, H + 12, disc]);
    const rows = prof.length - 1, SEG = 28;
    const towerGeo = surface(SEG, rows, (u, v) => {
      const [r, y] = prof[Math.round(v * rows)], a = u * TAU;
      const shear = THREE.MathUtils.clamp(y / bh, 0, 1) * (1 - THREE.MathUtils.smoothstep(y, H - bh, H));
      return [Math.cos(a) * r, y + u * bh * shear, Math.sin(a) * r];
    });
    const col = new Float32Array((rows + 1) * (SEG + 1) * 3);
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= SEG; i++) col.set(prof[j][2], (j * (SEG + 1) + i) * 3);
    towerGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));

    // four along each long side, every one carrying a mast
    const spots = [];
    for (const side of [-1, 1]) for (const x of [-76, -26, 26, 76]) spots.push({ x, z: side * (SHELL.B * (1 - (x / SHELL.A) ** 4) ** 0.25 + 15), side });
    const towers = new THREE.InstancedMesh(towerGeo, new THREE.ShaderMaterial({
      uniforms: { ...this.uniforms, uSun: { value: this.sunDir } }, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 color; varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vY;
        void main(){ vC = color; vY = position.y; vW = (instanceMatrix * vec4(position, 1.)).xyz; vN = normalize(mat3(instanceMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vY; ${LIGHT_GLSL}
        void main(){
          vec3 N = normalize(vN); if (dot(N, uCam - vW) < 0.) N = -N;
          vec3 d = pbr(pow(vC, vec3(1.6)), .45, .15, N, vW, .6 + .4 * smoothstep(0., 10., vY));
          float glow = step(.3, vC.b - vC.r);
          vec3 n = vC * (.14 + .2 * exp(-vY / 9.)) + vec3(.3, .62, 1.) * glow * (.15 + 1.1 * uLights);
          gl_FragColor = vec4(aerial(d + n * (1. - uDay) * .9, vW), 1.);
        }`,
    }), spots.length);
    towers.material.userData.airy = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), yA = new THREE.Vector3(0, 1, 0);
    const mastGeo = this.plain(new THREE.CylinderGeometry(.42, 1, 1, 10).translate(0, .5, 0), '#6b737d', 0.35, 0.6), steel = this.outdoorMaterial;
    const struts = [], cables = [];
    const strut = (from, to, r = 1) => struts.push({ from, to, r });
    const edge = (x, side) => [x, roofOutY(Math.atan2(SHELL.B, x)), side * SHELL.B * (1 - Math.min(0.97, Math.abs(x) / SHELL.A) ** 4) ** 0.25];
    spots.forEach((s, i) => {
      const { x, z, side } = s;
      q.setFromAxisAngle(yA, side > 0 ? Math.PI / 2 : -Math.PI / 2);
      towers.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(1, 1, 1)));
      const base = new THREE.Vector3(x, H + 9, z), top = new THREE.Vector3(x * 1.16, H + 57, z + side * 5);
      strut(base, top, 1.25);
      for (let k = -4; k <= 4; k++) cables.push(top.x, top.y - 1, top.z, ...edge(x * 0.96 + k * 7, side));
      for (const o of [-9, 9]) cables.push(top.x, top.y - 1, top.z, x + o, H + 1, z + side * 6);
      const [ix, iz] = [x * 0.62, side * ROOF_OPEN.B]; cables.push(top.x, top.y - 1, top.z, ix, 51, iz); // on to the ring round the opening
    });
    // the north and south stands stand higher, under their own roofs hung from A-frame masts
    const ends = [], tri = (...p) => ends.push(...p.flat()), quad = (a, b, d, e) => tri(a, b, d, a, d, e);
    for (const e of [-1, 1]) {
      const P = (x, y, z) => [e * x, y, z], S = 12;
      const inner = (k) => { const z = -66 + 132 * k; return P(ROOF_OPEN.A * (1 - Math.min(0.985, Math.abs(z) / 70) ** 4) ** 0.25 + 1, 51.5 + 2.5 * Math.sin(k * Math.PI), z); };
      const outer = (k) => P(128 - 13 * Math.abs(2 * k - 1) ** 3, 63 + 4 * Math.sin(k * Math.PI), -80 + 160 * k);
      for (let i = 0; i < S; i++) { const a = i / S, b = (i + 1) / S, foot = (p, y) => [p[0], y, p[2]];
        quad(inner(a), inner(b), outer(b), outer(a)); quad(outer(a), outer(b), foot(outer(b), 0), foot(outer(a), 0)); quad(inner(a), inner(b), foot(inner(b), inner(b)[1] - 2), foot(inner(a), inner(a)[1] - 2)); }
      for (const k of [0, 1]) { const a = inner(k), b = outer(k); const w = [e * 113, 0, b[2]], u = [e * 113, 49, b[2]]; quad(b, [b[0], 0, b[2]], w, u); tri(a, b, u); tri(a, u, [a[0], 49.5, a[2]]); }
      for (const z of [-44, 44]) {
        const top = new THREE.Vector3(e * 119, 98, z * 0.96);
        for (const [dx, dz] of [[-9, -10], [-9, 10], [10, -9], [10, 9]]) strut(new THREE.Vector3(e * (116 + dx), 64, z + dz), top, 1.15);
        for (let k = 0; k <= 6; k++) { const t = z < 0 ? k / 12 : 0.5 + k / 12; cables.push(top.x, top.y, top.z, ...inner(t)); const mid = inner(t).map((v, n) => (v + outer(t)[n]) / 2); cables.push(top.x, top.y, top.z, ...mid); }
      }
    }
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(ends, 3)); eg.computeVertexNormals();
    const endMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...this.uniforms }, vertexShader: 'varying vec3 vW, vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vW, vN; ${LIGHT_GLSL}
        void main(){
          vec3 N = normalize(vN); if (dot(N, uCam - vW) < 0.) N = -N; float top = step(.6, abs(N.y)), rib = fract(vW.z / 1.1), beam = step(.93, fract(vW.z / 11. + .5)); vec3 a, em = vec3(0.); float ro = .4, me = .5;
          if (top > .5 && N.y < 0.) { a = mix(vec3(.1, .105, .115), vec3(.05), beam); me = 0.; }
          else if (top > .5) { float clearRoof = step(abs(vW.x), 88.) * step(fract(vW.z / 5.5), .93); a = mix(mix(vec3(.6, .62, .64), vec3(.8), beam), vec3(.12, .17, .22), clearRoof); ro = mix(ro, .1, clearRoof); N = normalize(N + vec3(0., 0., (rib - .5) * .22 * (1. - clearRoof))); }
          else { float slat = fract((vW.x + vW.z) / 1.7), low = step(vW.y, 26.); a = mix(vec3(.3, .32, .35), vec3(.23, .25, .28), low) * (.9 + .1 * step(.08, fract(vW.y / 2.6))) * (1. - .35 * low * step(slat, .3)); N = normalize(N + vec3(-N.z, 0., N.x) * (slat - .5) * .35 * low); float w = step(abs(vW.y - 42.), 2.) + step(abs(vW.y - 33.), 1.5) + step(abs(vW.y - 52.), 2.4) * step(100., abs(vW.x)); if (w > .5 && fract((vW.x + vW.z) / 2.4) > .1) { a = vec3(.03, .04, .05); ro = .08; em = vec3(1., .78, .5) * .5 * uLights; } }
          gl_FragColor = vec4(aerial(pbr(a, ro, me, N, vW, top > .5 ? 1. : .6 + .4 * smoothstep(0., 12., vW.y)) + em * (1. - uDay), vW), 1.);
        }` });
    endMat.userData.airy = true;
    const endRoofs = new THREE.Mesh(eg, endMat); endRoofs.layers.enable(CASTS); this.scene.add(endRoofs);
    const masts = new THREE.InstancedMesh(mastGeo, steel, struts.length);
    struts.forEach(({ from, to, r }, i) => {
      const dir = to.clone().sub(from), len = dir.length();
      q.setFromUnitVectors(yA, dir.normalize());
      masts.setMatrixAt(i, m4.compose(from, q, new THREE.Vector3(r, len, r)));
    });
    towers.frustumCulled = masts.frustumCulled = false; towers.layers.enable(CASTS); masts.layers.enable(CASTS);
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cables, 3));
    this.scene.add(towers, masts, new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0xc4ccd6, transparent: true, opacity: .75 })));
  }

  buildLights() {
    // floodlight strip hung under the roof's inner edge; switches on sector by sector
    const g = surface(this.mobile ? 160 : 240, 1, (u, v) => {
      const t = u * TAU;
      const [x, z] = se(t, ROOF_OPEN.A + 1 + v * 3, ROOF_OPEN.B + 1 + v * 3, ROOF_OPEN.n);
      return [x, roofInY(t) - .7 + v * .3, z];
    });
    this.lightRing = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...this.uniforms, uDim: { value: 1 } }, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; uniform float uLights, uDim, uDay;
        void main(){
          float lamp = step(abs(fract(vUv.x * 140.) - .5), .3);
          float on = step(floor(vUv.x * 8.) / 8., uLights * 1.12 - .12);
          vec3 c = vec3(1., .96, .88) * (.03 + on * lamp * 2.4 * uDim * (1. - uDay * .8));
          gl_FragColor = vec4(c, 1.); }`,
    }));
    this.scene.add(this.lightRing);

    this.sun = new THREE.DirectionalLight(0xf3f6ff, 0);
    this.sun.position.set(30, 120, 40);
    this.scene.add(this.sun);
    this.fill = new THREE.DirectionalLight(0xffe6d0, 0);
    this.fill.position.set(-40, 90, -60);
    this.scene.add(this.fill);

    // radial roof trusses and a catwalk ring, seen from inside the bowl
    const truss = [], N = 48;
    const at = (j, f) => {
      const t = (j / N) * TAU, [ox, oz] = se(t, SHELL.A, SHELL.B, SHELL.n), [ix, iz] = se(t, ROOF_OPEN.A, ROOF_OPEN.B, ROOF_OPEN.n);
      const y0 = roofOutY(t), y1 = roofInY(t);
      return [ox + (ix - ox) * f, y0 + (y1 - y0) * f - 1.1, oz + (iz - oz) * f];
    };
    for (let i = 0; i < N; i++) truss.push(...at(i, 0), ...at(i, .96), ...at(i, .5), ...at(i + 1, .5));
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(truss, 3));
    this.scene.add(new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: 0x3c444e })));

    // a little floodlight glare (one small draw, kept modest for overdraw)
    const G = this.mobile ? 20 : 36;
    const gp = new Float32Array(G * 3), gu = new Float32Array(G);
    for (let i = 0; i < G; i++) {
      const u = (i + .5) / G, t = u * TAU;
      const [x, z] = se(t, ROOF_OPEN.A + 2.5, ROOF_OPEN.B + 2.5, ROOF_OPEN.n);
      gp.set([x, roofInY(t) - 1, z], i * 3); gu[i] = u;
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(gp, 3));
    gg.setAttribute('u', new THREE.BufferAttribute(gu, 1));
    this.glare = new THREE.Points(gg, new THREE.ShaderMaterial({
      uniforms: { ...this.uniforms, uDim: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float u; uniform float uLights, uDim, uDay; varying float vOn;
        void main(){ vOn = step(floor(u * 8.) / 8., uLights * 1.12 - .12) * uDim * (1. - uDay);
          vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(90., 1200. / -mv.z); }`,
      fragmentShader: `varying float vOn; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1., .97, .9) * (exp(-d * 16.) + exp(-d * 6.) * .2) * vOn, 1.); }`,
    }));
    this.scene.add(this.glare);

    // captain's spotlight: a visible beam; the pool of light is drawn by the pitch shader
    this.spotBeam = new THREE.Mesh(new THREE.CylinderGeometry(.6, 5.5, 48, 20, 1, true), new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; uniform float uA; void main(){ float a = (pow(1. - vUv.y, 2.) * .07 + vUv.y * .008) * uA; gl_FragColor = vec4(vec3(1., .93, .75) * a, a); }`,
    }));
    this.spotBeam.visible = false;
    this.scene.add(this.spotBeam);

    // corner flags
    const poleG = new THREE.CylinderGeometry(.03, .03, 1.6, 6), flagG = new THREE.PlaneGeometry(.5, .35);
    const white = new THREE.MeshLambertMaterial({ color: '#fff' }), sky = new THREE.MeshLambertMaterial({ color: '#62c8ff', side: THREE.DoubleSide });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const pole = new THREE.Mesh(poleG, white); pole.position.set(52.5 * sx, .8, 34 * sz);
      const flag = new THREE.Mesh(flagG, sky); flag.position.set(52.5 * sx + .25, 1.4, 34 * sz);
      this.scene.add(pole, flag);
      (this.flags ||= []).push(flag);
    }
  }

  buildFixtures() {
    // goals with nets
    const post = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.2, roughness: 0.3 });
    const netPts = [];
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      const cyl = (h) => new THREE.CylinderGeometry(0.07, 0.07, h, 10);
      for (const z of [-3.66, 3.66]) { const m = new THREE.Mesh(cyl(2.44), post); m.position.set(0, 1.22, z); g.add(m); }
      const bar = new THREE.Mesh(cyl(7.32), post); bar.rotation.x = Math.PI / 2; bar.position.y = 2.44; g.add(bar);
      g.position.x = side * 52.5;
      this.scene.add(g);
      // net: grid on back, top and sides
      const D = 2.2 * side, X = side * 52.5;
      const add = (a, b) => netPts.push(...a, ...b);
      for (let i = 0; i <= 24; i++) {
        const z = -3.66 + (i / 24) * 7.32;
        add([X, 2.44, z], [X + D, 2.0, z]); add([X + D, 2.0, z], [X + D, 0, z]);
      }
      for (let j = 0; j <= 8; j++) {
        const y = (j / 8) * 2.0;
        add([X + D, y, -3.66], [X + D, y, 3.66]);
        for (const z of [-3.66, 3.66]) add([X, y * 1.22, z], [X + D, y, z]);
      }
      for (let j = 0; j <= 6; j++) { const t = j / 6; add([X + D * t, 2.44 - 0.44 * t, -3.66], [X + D * t, 2.44 - 0.44 * t, 3.66]); }
    }
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.Float32BufferAttribute(netPts, 3));
    this.netBase = Float32Array.from(netPts);
    this.netLines = new THREE.LineSegments(ng, new THREE.LineBasicMaterial({ color: 0xdfe6ee, transparent: true, opacity: 0.5 }));
    this.scene.add(this.netLines);
    this.netBulge = 0;

    // LED advertising boards round the pitch
    const board = canvasTex(2048, 64, (x, w, h) => {
      x.fillStyle = '#05080d'; x.fillRect(0, 0, w, h);
      x.font = '900 40px Archivo, Arial, sans-serif'; x.textBaseline = 'middle';
      const words = ['SDP42 FC', 'DATA → DECISIONS', 'MACHINE LEARNING', 'GENERATIVE AI', 'MUMBAI'];
      let px = 20, i = 0;
      while (px < w) { x.fillStyle = i % 2 ? '#62c8ff' : '#ffffff'; const s = words[i % words.length] + '  ◆  '; x.fillText(s, px, h / 2 + 2); px += x.measureText(s).width; i++; }
    });
    board.wrapS = THREE.RepeatWrapping;
    this.boardTex = board;
    const bm = new THREE.MeshBasicMaterial({ map: board, side: THREE.DoubleSide, toneMapped: false });
    const mkBoard = (len, x, z, ry) => {
      const t = board.clone(); t.repeat.set(len / 40, 1); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.9), bm.clone()); m.material.map = t;
      m.position.set(x, 0.45, z); m.rotation.y = ry; this.scene.add(m); return t;
    };
    this.boardTexes = [mkBoard(100, 0, -40, 0), mkBoard(100, 0, 40, Math.PI), mkBoard(60, -58, 0, Math.PI / 2), mkBoard(60, 58, 0, -Math.PI / 2)];

    // players' tunnel (extendable walkway onto the pitch)
    const tun = new THREE.Group();
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 8, 24, 1, true, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.5, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.05 })
    );
    tube.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    tun.add(tube);
    const mouth = new THREE.Mesh(new THREE.RingGeometry(2.45, 2.75, 24, 1, 0, Math.PI), new THREE.MeshBasicMaterial({ color: LIME, side: THREE.DoubleSide, toneMapped: false }));
    mouth.position.z = -4; tun.add(mouth);
    const dark = new THREE.Mesh(new THREE.CircleGeometry(2.45, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#000' }));
    dark.position.z = 3.9; tun.add(dark);
    tun.position.set(0, 0, 44.5);
    this.scene.add(tun);
    this.anchors.about = new THREE.Vector3(0, 2.4, 40.5);

    // dugouts: glass bubbles either side of the tunnel
    // not `transmission`: one refracting material makes three.js draw every solid object a second time
    const glass = new THREE.MeshStandardMaterial({ color: '#bfe3ff', roughness: 0.05, transparent: true, opacity: 0.24, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
    for (const x of [-12, 12]) {
      const d = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI, 0, Math.PI / 2), glass);
      shell.scale.set(5, 2.2, 2.4); shell.rotation.y = Math.PI; d.add(shell);
      const seats = new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, 1), new THREE.MeshStandardMaterial({ color: '#2a7fc0', emissive: '#62c8ff', emissiveIntensity: 0.25 }));
      seats.position.set(0, 0.5, 1.4); d.add(seats);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(10, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false }));
      strip.position.set(0, 0.05, 0); d.add(strip);
      d.position.set(x, 0, 42.5);
      this.scene.add(d);
    }
    this.anchors.bench = new THREE.Vector3(12, 2, 42.5);

    // press box: a lit glass gallery in the middle tier
    const press = new THREE.Mesh(new THREE.BoxGeometry(30, 3.2, 1.2), new THREE.MeshStandardMaterial({ color: '#0b1520', emissive: '#ffd9a0', emissiveIntensity: 0.0, roughness: 0.2, metalness: 0.4,
      emissiveMap: canvasTex(1024, 128, (x, w, h) => { // a row of lit windows with people at their desks
        x.fillStyle = '#05070b'; x.fillRect(0, 0, w, h);
        for (let i = 0; i < 16; i++) { const g = x.createLinearGradient(0, 14, 0, h); g.addColorStop(0, '#fff0cf'); g.addColorStop(1, '#8a6a3c'); x.fillStyle = g; x.fillRect(i * 64 + 4, 14, 56, 88); x.fillStyle = '#1a1712'; for (const dx of [18, 42]) { x.beginPath(); x.arc(i * 64 + dx, 66, 7, 0, TAU); x.fill(); x.fillRect(i * 64 + dx - 11, 74, 22, 28); } }
      }) }));
    press.position.set(0, 27.1, -(BOWL.B + 28.5));
    this.pressMat = press.material;
    this.scene.add(press);
    const pressFrame = new THREE.LineSegments(new THREE.EdgesGeometry(press.geometry), new THREE.LineBasicMaterial({ color: LIME }));
    pressFrame.position.copy(press.position);
    this.scene.add(pressFrame);
    this.anchors.contact = press.position.clone();
  }

  // Staff round the pitch, instanced: one draw call per group.
  placePeople(geo, spots, scale = 1.2) {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), spots.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    spots.forEach(([x, z, yaw, sy = 1], i) => mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(Y_AXIS, yaw), new THREE.Vector3(scale, scale * sy, scale))));
    this.scene.add(mesh);
    return mesh;
  }

  // Stewards in hi-vis facing the crowd, all round the pitch
  buildStewards() {
    const spots = [];
    for (let x = -54; x <= 54; x += 9) for (const z of [-41.5, 41.5]) { if (z > 0 && (Math.abs(x) < 7 || Math.abs(Math.abs(x) - 12) < 6)) continue; spots.push([x + Math.random() * 2, z, z > 0 ? 0 : Math.PI]); }
    for (let z = -32; z <= 32; z += 9) for (const x of [-59.5, 59.5]) spots.push([x, z + Math.random() * 2, x > 0 ? Math.PI / 2 : -Math.PI / 2]);
    const looks = [0, 1, 2].map((k) => staffGeometry({ top: '#f26a12', legsCol: '#14171d', skin: k * 2, look: k + 2 }));
    looks.forEach((g, k) => this.placePeople(g, spots.filter((_, i) => i % 3 === k)));
  }

  // Photographers crouched behind each goal line, lenses on the pitch
  buildPhotographers() {
    const spots = [];
    for (const side of [-1, 1]) for (const z of [-14, -11, -8, 8, 11, 14]) spots.push([side * 55.8, z + Math.random(), side > 0 ? -Math.PI / 2 : Math.PI / 2]);
    const camera = (put, paint, up) => {
      const at = new THREE.Matrix4().makeTranslation(0, 0.66, 0.3);
      put(paint(new THREE.BoxGeometry(0.15, 0.11, 0.09), '#0b0c0f'), at, up);
      put(paint(new THREE.CylinderGeometry(0.05, 0.045, 0.3, 12).rotateX(Math.PI / 2).translate(0, 0, 0.18), '#e6e6e2'), at, up);
    };
    this.placePeople(staffGeometry({ top: '#23272f', legsCol: '#2c313b', pose: 'crouch', skin: 1, look: 2, extra: camera }), spots);
  }

  // Substitutes sitting in both dugouts: home in sky-blue, away in red
  buildSubstitutes() {
    for (const [dx, kit] of [[12, '#5cc3ff'], [-12, '#c8102e']]) {
      const spots = [];
      for (let i = 0; i < 6; i++) spots.push([dx - 3.6 + i * 1.45, 43.9, Math.PI]);
      for (const k of [0, 1]) this.placePeople(staffGeometry({ top: kit, legsCol: dx > 0 ? '#f1f5fa' : '#15171c', pose: 'sit', skin: k * 2 + (dx > 0 ? 0 : 1), look: k + (dx > 0 ? 0 : 2) }), spots.filter((_, i) => i % 2 === k));
    }
  }

  buildBall() {
    // the classic panels, worked out properly: 12 pentagons and 20 hexagons on a sphere
    const pent = [], P = (1 + Math.sqrt(5)) / 2;
    for (const a of [-1, 1]) for (const b of [-P, P]) pent.push([0, a, b], [a, b, 0], [b, 0, a]);
    const unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
    const five = pent.map(unit), six = [];
    const edge = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > 0.4;
    for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) {
      if (edge(five[a], five[b]) && edge(five[b], five[c]) && edge(five[a], five[c])) six.push(unit([0, 1, 2].map((k) => five[a][k] + five[b][k] + five[c][k])));
    }
    const tex = canvasTex(512, 256, (x, w, h) => {
      const img = x.createImageData(w, h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const th = ((j + 0.5) / h) * Math.PI, ph = (i / w) * TAU, sx = -Math.cos(ph) * Math.sin(th), sy = Math.cos(th), sz = Math.sin(ph) * Math.sin(th);
        let p5 = -1, b1 = -1, b2 = -1;
        for (const c of five) { const d = c[0] * sx + c[1] * sy + c[2] * sz; if (d > p5) p5 = d; }
        for (const c of six) { const d = c[0] * sx + c[1] * sy + c[2] * sz; if (d > b1) { b2 = b1; b1 = d; } else if (d > b2) b2 = d; }
        const seam = p5 < 0.955 && b1 - b2 < 0.012, v = p5 > 0.942 ? 22 : seam ? 120 : 214, k = (j * w + i) * 4;
        img.data[k] = v; img.data[k + 1] = v; img.data[k + 2] = v + 4; img.data[k + 3] = 255;
      }
      x.putImageData(img, 0, 0);
    });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 32, 20), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, envMap: this.envTex, envMapIntensity: 0.4 }));
    this.ball.position.set(0, BALL_R, 0);
    this.scene.add(this.ball);
    this.ballShadow = new THREE.Mesh(new THREE.CircleGeometry(BALL_R * 1.1, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }));
    this.ballShadow.rotation.x = -Math.PI / 2; this.ballShadow.position.y = 0.02;
    this.scene.add(this.ballShadow);
  }

  buildTrophy() {
    const gold = new THREE.MeshStandardMaterial({ color: '#f3c75a', metalness: 1, roughness: 0.22, emissive: '#5a3a00', emissiveIntensity: 0.4, envMap: this.envTex, envMapIntensity: 1.4 });
    const prof = [[0, 0], [0.62, 0], [0.62, 0.12], [0.45, 0.2], [0.42, 0.5], [0.18, 0.62], [0.12, 0.95], [0.16, 1.05], [0.5, 1.25], [0.62, 1.7], [0.6, 2.05], [0.55, 2.05], [0.5, 1.75], [0.0, 1.55]];
    const cup = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 48), gold);
    const t = new THREE.Group();
    t.add(cup);
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 10, 24, Math.PI * 1.2), gold);
      h.position.set(0.66 * s, 1.55, 0); h.rotation.z = s > 0 ? -Math.PI * 0.6 : Math.PI * 1.6; t.add(h);
    }
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 1, 6), new THREE.MeshStandardMaterial({ color: '#0b0f16', metalness: 0.6, roughness: 0.3 }));
    plinth.position.y = -0.5;
    t.add(plinth);
    const halo = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.5, 64), new THREE.MeshBasicMaterial({ color: '#f3c75a', toneMapped: false, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = -0.98;
    t.add(halo);
    t.position.set(0, -2.2, 0); // hidden under the centre spot until called
    t.scale.setScalar(1.2);
    this.trophy = t;
    this.scene.add(t);
    this.anchors.honours = new THREE.Vector3(0, 2.2, 0);
  }

  buildScreen() {
    const c = document.createElement('canvas');
    c.width = 1400; c.height = 600;
    this.screenCanvas = c;
    this.screenTex = new THREE.CanvasTexture(c);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group();
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(28, 12), new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false }));
    const frame = new THREE.Mesh(new THREE.BoxGeometry(29.2, 13.2, 0.8), new THREE.MeshStandardMaterial({ color: '#0a0d12', metalness: 0.7, roughness: 0.4 }));
    frame.position.z = -0.45;
    g.add(frame, scr);
    for (const s of [-1, 1]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 10), new THREE.MeshBasicMaterial({ color: '#222' }));
      cable.position.set(12 * s, 11, -0.4); g.add(cable);
    }
    g.position.set(-80, 34, 0);
    g.rotation.y = Math.PI / 2;
    g.rotation.x = 0;
    this.scene.add(g);
    // second screen at the far end
    const g2 = g.clone();
    g2.position.set(80, 34, 0); g2.rotation.y = -Math.PI / 2;
    this.scene.add(g2);
    this.anchors.skills = new THREE.Vector3(-80, 34, 0);
    this.drawScreen('board');
  }

  drawScreen(mode, data = {}) {
    const x = this.screenCanvas.getContext('2d'), w = 1400, h = 600;
    const bg = x.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0a1020'); bg.addColorStop(1, '#03050a');
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    // LED pixel grid
    x.fillStyle = 'rgba(255,255,255,0.025)';
    for (let i = 0; i < w; i += 6) x.fillRect(i, 0, 1, h);
    for (let j = 0; j < h; j += 6) x.fillRect(0, j, w, 1);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    if (mode === 'player') {
      x.fillStyle = data.captain ? '#b8892a' : '#1e78c8'; x.fillRect(0, 0, w, 90);
      x.fillStyle = '#fff'; x.font = '800 52px Archivo, Arial, sans-serif';
      x.fillText(data.captain ? 'CAPTAIN · PLAYER OF THE MATCH' : 'NOW SCOUTING', w / 2, 47);
      x.fillStyle = '#d4ff3a'; x.font = '900 230px Archivo, Arial, sans-serif'; x.fillText(String(data.no), 260, 330);
      x.textAlign = 'left';
      x.fillStyle = '#ffffff'; x.font = '900 104px Archivo, Arial, sans-serif'; x.fillText(String(data.title).toUpperCase().slice(0, 16), 470, 270);
      x.fillStyle = '#62c8ff'; x.font = '600 40px "JetBrains Mono", monospace'; x.fillText(`${data.pos} · ${data.commits} COMMITS`, 476, 360);
      x.textAlign = 'center';
      x.fillStyle = '#d4ff3a'; x.fillRect(0, h - 16, w, 16);
    } else if (mode === 'resume') {
      x.fillStyle = '#1e78c8'; x.fillRect(0, 0, w, 90);
      x.fillStyle = '#fff'; x.font = '800 52px Archivo, Arial, sans-serif';
      x.fillText('THE CONTRACT · RÉSUMÉ', w / 2, 47);
      x.textAlign = 'left';
      x.fillStyle = '#ffffff'; x.font = '900 96px Archivo, Arial, sans-serif'; x.fillText('SWAYAM PANCHAL', 70, 190);
      x.fillStyle = '#62c8ff'; x.font = '600 34px "JetBrains Mono", monospace'; x.fillText('AI & DATA SCIENCE · DJSCE · CGPA 9.75', 74, 262);
      const lines = ['Hackathon & ideathon winner', 'AI Data Analyst · InAmigos Foundation', 'Secretary · DJS NSDC × Infomatrix', 'Python · ML · DL · NLP · SQL · React'];
      x.font = '500 34px Inter, Arial, sans-serif';
      lines.forEach((l, i) => { x.fillStyle = '#d4ff3a'; x.fillRect(74, 324 + i * 58, 14, 14); x.fillStyle = '#dfe6ef'; x.fillText(l, 108, 332 + i * 58); });
      x.textAlign = 'center';
      x.fillStyle = '#d4ff3a'; x.fillRect(0, h - 16, w, 16);
    } else if (mode === 'photo') {
      const { img } = data, k = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * k, ih = img.naturalHeight * k;
      const [fx, fy] = data.focus.split(' ').map((v) => parseFloat(v) / 100);
      x.drawImage(img, (w - iw) * fx, (h - ih) * fy, iw, ih);
      const g = x.createLinearGradient(0, h * 0.5, 0, h); g.addColorStop(0, 'rgba(3,5,10,0)'); g.addColorStop(1, 'rgba(3,5,10,.95)'); x.fillStyle = g; x.fillRect(0, h * 0.5, w, h * 0.5);
      x.textAlign = 'left'; x.fillStyle = '#f3c75a'; x.font = '800 46px Archivo, Arial, sans-serif'; x.fillText(data.result.toUpperCase(), 46, h - 132);
      x.fillStyle = '#ffffff'; x.font = `900 ${data.title.length > 24 ? 58 : 78}px Archivo, Arial, sans-serif`; x.fillText(data.title, 44, h - 62);
      x.textAlign = 'center';
    } else if (mode === 'goal') {
      x.fillStyle = '#d4ff3a';
      x.font = '900 320px Archivo, Arial, sans-serif';
      x.fillText(data.big || 'GOAL!', w / 2, h / 2 - 20, w - 120);
      x.fillStyle = '#fff'; x.font = '600 48px "JetBrains Mono", monospace';
      x.fillText(data.small || 'SDP42 1 – 0 BUGS', w / 2, h - 70, w - 100);
    } else {
      x.fillStyle = '#1e78c8'; x.fillRect(0, 0, w, 90);
      x.fillStyle = '#fff'; x.font = '800 52px Archivo, Arial, sans-serif';
      x.fillText(mode === 'skills' ? 'MATCH STATS · SWAYAM PANCHAL' : 'SDP42 FC · MATCHDAY', w / 2, 47);
      const stats = data.stats || [['9.75', 'CGPA'], ['5×', 'HACKATHONS'], ['11', 'STARTING XI'], ['58', 'REPOS']];
      stats.forEach(([v, l], i) => {
        const cx = (w / stats.length) * (i + 0.5);
        x.fillStyle = i % 2 ? '#ffffff' : '#d4ff3a';
        x.font = '900 170px Archivo, Arial, sans-serif';
        x.fillText(v, cx, 290);
        x.fillStyle = '#8a97ad'; x.font = '600 34px "JetBrains Mono", monospace';
        x.fillText(l, cx, 430);
      });
      x.fillStyle = '#d4ff3a'; x.fillRect(0, h - 16, w, 16);
    }
    this.screenTex.needsUpdate = true;
  }

  buildConfetti() {
    const n = this.mobile ? 700 : 1800;
    this.confN = n;
    this.confVel = new Float32Array(n * 3);
    const pos = new Float32Array(n * 3).fill(-999);
    const col = new Float32Array(n * 3);
    const pal = ['#7fd4ff', '#ffffff', '#d4ff3a', '#3a9dff', '#f3c75a'].map((h) => new THREE.Color(h));
    for (let i = 0; i < n; i++) { const c = pal[i % pal.length]; col.set([c.r * 2, c.g * 2, c.b * 2], i * 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.confetti = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.5, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
    this.confetti.frustumCulled = false;
    this.confLife = 0;
    this.scene.add(this.confetti);
  }

  buildFireworks() {
    const n = this.mobile ? 1200 : 2600;
    this.fwN = n;
    this.fwVel = new Float32Array(n * 3);
    this.fwNext = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-9999), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('life', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.fireworks = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 color; attribute float life; varying vec3 vC; varying float vL;
        void main(){ vC = color; vL = life; vec4 mv = modelViewMatrix*vec4(position,1.);
          gl_Position = projectionMatrix*mv; gl_PointSize = (1.2 + life*2.2) * 300. / -mv.z; }`,
      fragmentShader: `varying vec3 vC; varying float vL;
        void main(){ vec2 q = gl_PointCoord-.5; float d = dot(q,q); if (d > .25 || vL <= 0.) discard;
          gl_FragColor = vec4(vC * 3. * vL * (1. - d*3.), 1.); }`,
    }));
    this.fireworks.frustumCulled = false;
    this.scene.add(this.fireworks);
  }

  // Shells burst above the roof ring, one after another.
  launchFireworks(count = 10, palette = ['#7fd4ff', '#ffffff', '#d4ff3a', '#3a9dff', '#f3c75a']) {
    for (let k = 0; k < count; k++) {
      setTimeout(() => {
        const t = Math.random() * TAU;
        const [x, z] = se(t, ROOF_OPEN.A + 8, ROOF_OPEN.B + 8, ROOF_OPEN.n);
        const o = new THREE.Vector3(x * 0.8, 70 + Math.random() * 30, z * 0.8);
        const col = new THREE.Color(palette[k % palette.length]);
        const per = Math.floor(this.fwN / 12);
        const p = this.fireworks.geometry.attributes.position.array;
        const c = this.fireworks.geometry.attributes.color.array;
        const l = this.fireworks.geometry.attributes.life.array;
        const speed = 14 + Math.random() * 10;
        for (let i = 0; i < per; i++) {
          const j = this.fwNext; this.fwNext = (this.fwNext + 1) % this.fwN;
          const v = new THREE.Vector3().randomDirection().multiplyScalar(speed * (0.85 + Math.random() * 0.15));
          p.set([o.x, o.y, o.z], j * 3);
          this.fwVel.set([v.x, v.y, v.z], j * 3);
          c.set([col.r, col.g, col.b], j * 3);
          l[j] = 1 + Math.random() * 0.4;
        }
        this.onFirework?.();
      }, k * 260 + Math.random() * 180);
    }
  }

  burstConfetti(origin) {
    const p = this.confetti.geometry.attributes.position.array;
    for (let i = 0; i < this.confN; i++) {
      p.set([origin.x + (Math.random() - 0.5) * 4, origin.y + Math.random() * 2, origin.z + (Math.random() - 0.5) * 8], i * 3);
      const v = new THREE.Vector3().randomDirection();
      v.y = Math.abs(v.y) * 1.6 + 0.4;
      v.multiplyScalar(10 + Math.random() * 18);
      this.confVel.set([v.x - 6, v.y, v.z], i * 3);
    }
    this.confetti.geometry.attributes.position.needsUpdate = true;
    this.confLife = 6;
  }

  // ---------------------------------------------------------------- players
  addPlayers(squad) {
    this.match = new Match(this, squad);
    const numTex = (no, pos, gold) => canvasTex(256, 256, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.fillStyle = 'rgba(5,8,13,0.85)'; x.beginPath(); x.arc(w / 2, h / 2, 118, 0, TAU); x.fill();
      x.lineWidth = 8; x.strokeStyle = gold ? '#f3c75a' : '#7fd4ff'; x.stroke();
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '900 120px Archivo, Arial, sans-serif'; x.fillText(no, w / 2, h / 2 - 8);
      x.fillStyle = gold ? '#f3c75a' : '#7fd4ff'; x.font = '600 34px "JetBrains Mono", monospace'; x.fillText(gold ? 'C · ' + pos : pos, w / 2, h / 2 + 72);
    });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.match.players.forEach((a, i) => {
      const p = a.data, gold = !!p.captain;
      const col = gold ? new THREE.Color('#f3c75a') : new THREE.Color('#7fd4ff');
      // markers live in a group that follows the player but does not rotate with them
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: numTex(p.no, p.pos, gold), transparent: true, depthWrite: false }));
      sprite.scale.setScalar(gold ? 3 : 2.4); sprite.position.y = 3.9; sprite.renderOrder = 10;
      g.add(sprite);
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 7), hitMat);
      hit.position.y = 3; hit.userData.index = i; g.add(hit);
      this.scene.add(g);
      Object.assign(a, { marker: g, ring, sprite, hit });
    });
    this.players = this.match.players;
    this.hitTargets = this.players.map((p) => p.hit);
  }

  // Number tags are for the overview; in close cinematic shots they would fill the lens
  setMarkers(on) { this.markersOn = on; }

  setActivePlayer(i) { this.activePlayer = i; this.match.setActive(i); }
  setHover(i) { this.hoverPlayer = i; this.match.hover = i >= 0 ? this.players[i] : null; }

  pickPlayer(nx, ny) {
    this.raycaster.setFromCamera({ x: nx, y: ny }, this.camera);
    const hit = this.raycaster.intersectObjects(this.hitTargets, false)[0];
    return hit ? hit.object.userData.index : -1;
  }

  // ---------------------------------------------------------------- post
  buildPost() {
    const r = this.renderer;
    // multisampled HDR target so edges stay anti-aliased through bloom/post; its depth drives the motion blur
    const rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, { type: THREE.HalfFloatType, samples: this.mobile ? 0 : 2, depthTexture: new THREE.DepthTexture(window.innerWidth, window.innerHeight) });
    this.composer = new EffectComposer(r, rt);
    // clone() shares the depth texture between both targets; reading one while drawing the other would then fail
    this.composer.renderTarget2.depthTexture = new THREE.DepthTexture(window.innerWidth, window.innerHeight);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.5, 0.42, 0.84);
    this.composer.addPass(this.bloom);
    this.fx = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uAmt: { value: 0 }, uVig: { value: 1 }, uFlash: { value: 0 }, uShutter: { value: 0 }, uShaft: { value: 1 }, uSteps: { value: this.mobile ? 6 : 12 }, uSunDir: this.uniforms.uSunDir, uSunCol: this.uniforms.uSunCol, uCam: this.uniforms.uCam, uLights: this.uniforms.uLights, uDay: this.uniforms.uDay, uRain: this.uniforms.uRain, uTime: this.uniforms.uTime, uInv: { value: new THREE.Matrix4() }, uPrev: { value: new THREE.Matrix4() } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D tDiffuse, tDepth; uniform mat4 uInv, uPrev; uniform float uAmt, uVig, uFlash, uShutter, uShaft, uSteps, uLights, uDay, uRain, uTime; uniform vec3 uSunDir, uSunCol, uCam; varying vec2 vUv;
        float open(vec2 p) { vec2 q = p / vec2(${ROOF_OPEN.A}., ${ROOF_OPEN.B}.); q *= q; return sqrt(sqrt(dot(q, q))); }
        // light hanging in the air: sun shafts through the roof opening, floodlit haze, and the glow above the ground at night
        vec3 shafts(vec3 to) {
          vec3 v = to - uCam; float far = min(length(v), 900.); v = normalize(v);
          vec3 a = (vec3(-112., 0., -93.) - uCam) / v, b = (vec3(112., 105., 93.) - uCam) / v, lo = min(a, b), hi = max(a, b);
          float t0 = max(max(lo.x, max(lo.y, lo.z)), 0.), t1 = min(min(hi.x, min(hi.y, hi.z)), far); if (t1 <= t0) return vec3(0.);
          float ds = (t1 - t0) / uSteps, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), sun = 0., lamp = 0., up = step(.03, uSunDir.y);
          for (float i = 0.; i < uSteps; i++) {
            vec3 p = uCam + v * (t0 + (i + j) * ds); float r = open(p.xz), dust = .75 + .25 * sin(p.x * .11 + uTime * .2 + sin(p.z * .13)) * sin(p.y * .17 - uTime * .12);
            if (p.y < 48.) { sun += up * smoothstep(1.03, .95, open(p.xz + uSunDir.xz / max(uSunDir.y, .05) * (48. - p.y))) * dust; lamp += smoothstep(1.3, .55, r) * (.25 + .75 * p.y / 48.) * dust; }
            else lamp += 1.5 * smoothstep(1.05, .5, r * (1. - (p.y - 48.) * .002)) * exp(-(p.y - 48.) / 15.) * dust;
          }
          return (uSunCol * sun * .00042 + vec3(.72, .86, 1.) * lamp * uLights * (1. - uDay) * .0011) * ds * (1. + uRain * 1.6);
        }
        void main(){
          vec2 c = vUv - .5; float d = length(c);
          vec3 col = texture2D(tDiffuse, vUv).rgb;
          vec4 hit = uInv * vec4(vec3(vUv, texture2D(tDepth, vUv).x) * 2. - 1., 1.); hit /= hit.w;
          // motion blur: find where this point was on screen last frame, and smear along the way
          if (uShutter > .001) {
            vec4 p = uPrev * hit; vec2 v = (vUv - (p.xy / p.w * .5 + .5)) * uShutter;
            float l = length(v); v *= min(1., .035 / max(l, 1e-5));
            if (l > .0007 && p.w > 0.) {
              float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
              for (int i = 1; i < 8; i++) col += min(texture2D(tDiffuse, vUv + v * ((float(i) + n) / 8. - .5)).rgb, vec3(4.));
              col /= 8.;
            }
          }
          if (uShaft > .5) col += shafts(hit.xyz);
          // a thump splits the colours for a moment
          if (uAmt > .05) { vec2 s = c * uAmt * .012 * d; col.r = texture2D(tDiffuse, vUv + s).r; col.b = texture2D(tDiffuse, vUv - s).b; }
          col *= 1. - smoothstep(.55, 1.1, d) * .55 * uVig;
          col += uFlash;
          gl_FragColor = vec4(col, 1.);
        }`,
    });
    const draw = this.fx.render.bind(this.fx);
    this.fx.render = (gl, write, read, ...rest) => { this.fx.uniforms.tDepth.value = read.depthTexture; draw(gl, write, read, ...rest); };
    this.viewProj = new THREE.Matrix4(); this.prevViewProj = new THREE.Matrix4();
    this.motionBlur = 0.6; // share of the frame the shutter stays open
    this.composer.addPass(this.fx);

    // tone mapping, then a colour grade in the same pass: tinted shadows and highlights,
    // a gentle contrast curve, saturation, and a little dither so dark skies never band
    const out = new OutputPass();
    this.grade = { uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uCurve: { value: 0.2 }, uSat: { value: 1 }, uTick: { value: 0 } };
    Object.assign(out.uniforms, this.grade);
    out.material.fragmentShader = out.material.fragmentShader.replace('varying vec2 vUv;', 'varying vec2 vUv; uniform vec3 uLift, uGain; uniform float uCurve, uSat, uTick;').replace(/\}\s*$/, `
      vec3 g = clamp(gl_FragColor.rgb, 0., 1.);
      g = mix(g, g * g * (3. - 2. * g), uCurve);
      float l = dot(g, vec3(.2126, .7152, .0722));
      g = mix(vec3(l), g, uSat);
      g += uLift * (1. - smoothstep(0., .5, l));
      g *= mix(vec3(1.), uGain, smoothstep(.3, .95, l));
      g += (fract(sin(dot(gl_FragCoord.xy + uTick, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .012;
      gl_FragColor = vec4(g, 1.);
    }`);
    this.composer.addPass(out);
    // a light edge-smoothing pass for phones, and for when multisampling has to go
    this.fxaa = new ShaderPass(FXAAShader);
    this.fxaa.enabled = this.mobile;
    this.composer.addPass(this.fxaa);
  }

  // ---------------------------------------------------------------- planar reflection
  // The stadium is drawn a second time from a camera below the ground, at half size,
  // and read back by the pitch and the paving. Fans are left out: they would blur away.
  buildMirror() {
    this.mirrorOK = !this.mobile;
    if (!this.mirrorOK) return;
    this.mirrorRT = new THREE.WebGLRenderTarget(512, 288, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.uniforms.uMirror.value = this.mirrorRT.texture;
    this.mirrorCam = new THREE.PerspectiveCamera();
  }

  renderMirror(dt) {
    const U = this.uniforms, want = this.mirrorOK && U.uLights.value > 0.3 ? Math.max(U.uRain.value, 1 - U.uDay.value * 0.98, this.nearWater ? 1 : 0) : 0;
    U.uMirrorOn.value += (Math.min(1, want * 1.2) - U.uMirrorOn.value) * (1 - Math.exp(-dt * 3));
    if (!this.mirrorOK || U.uMirrorOn.value < 0.04) { if (want < 0.04) U.uMirrorOn.value = 0; return; }
    const cam = this.camera, m = this.mirrorCam, v = (this._mv ||= new THREE.Vector3());
    if (cam.position.y < 0.3) return;
    m.position.set(cam.position.x, -cam.position.y, cam.position.z);
    v.set(0, 1, 0).applyQuaternion(cam.quaternion); m.up.set(v.x, -v.y, v.z);
    m.lookAt(this.smoothTarget.x, -this.smoothTarget.y, this.smoothTarget.z);
    m.updateMatrixWorld();
    m.projectionMatrix.copy(cam.projectionMatrix); m.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    U.uMirrorM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    const hide = (this.unmirrored ||= [...this.campus.flat, this.pitch, this.apron, this.match.shadows, this.ballShadow, ...this.crowd, ...this.players.map((p) => p.marker)]);
    const shown = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; });
    const rain = this.rain?.visible; if (rain) this.rain.visible = false;
    U.uCam.value.y *= -1; U.uMirror.value = null; // the pass must not read what it is writing
    this.renderer.setRenderTarget(this.mirrorRT);
    this.renderer.clear();
    this.renderer.render(this.scene, m);
    this.renderer.setRenderTarget(null);
    U.uMirror.value = this.mirrorRT.texture; U.uCam.value.y *= -1;
    hide.forEach((o, i) => { o.visible = shown[i]; });
    if (rain) this.rain.visible = true;
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (!w || !h) return; // hidden tab / collapsed pane
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.bloom.setSize(w / 2, h / 2); // quarter-resolution glow
    const px = this.renderer.getPixelRatio();
    this.fxaa.uniforms.resolution.value.set(1 / (w * px), 1 / (h * px));
    this.mirrorRT?.setSize(Math.round(w * 0.5), Math.round(h * 0.5));
    this.camera.aspect = w / h;
    // keep framing on portrait screens by widening the lens
    this.aspectFov = w / h < 1 ? 1 + (1 - w / h) * 0.55 : 1;
    this.camera.updateProjectionMatrix();
      }

  // ---------------------------------------------------------------- camera
  // Fly the camera along a swooping curve. Returns a promise.
  flyTo({ pos, target, fov = 42, duration, lift, orbit = 0, drift = 1, ease = 'power2.inOut' }) {
    const r = this.rig;
    const p0 = r.pos.clone(), t0 = r.target.clone(), f0 = r.fov;
    const p2 = new THREE.Vector3(...pos), t2 = new THREE.Vector3(...target);
    const dist = p0.distanceTo(p2);
    const dur = duration ?? THREE.MathUtils.clamp(1.7 + dist / 110, 1.9, 3.6);
    // control point: lift over the action; when crossing the shell go over the roof
    const inside = (v) => Math.abs(v.x) < 100 && Math.abs(v.z) < 85 && v.y < 52;
    const ctrl = p0.clone().lerp(p2, 0.5);
    const crossing = inside(p0) !== inside(p2);
    ctrl.y += lift ?? (crossing ? Math.max(70, dist * 0.35) : Math.min(28, dist * 0.22));
    if (crossing) ctrl.y = Math.max(ctrl.y, 95);
    if (!crossing && inside(p0)) ctrl.y = Math.min(ctrl.y, 44);
    r.orbit = 0;
    if (this.flight) this.flight.kill();
    const s = { t: 0 };
    // ease the yaw/pitch nudges back to zero
    r.yawTarget = 0; r.pitchTarget = 0;
    return new Promise((res) => {
      this.flight = gsap.to(s, {
        t: 1, duration: dur, ease,
        onUpdate: () => {
          const t = s.t, a = 1 - t;
          r.pos.set(
            a * a * p0.x + 2 * a * t * ctrl.x + t * t * p2.x,
            a * a * p0.y + 2 * a * t * ctrl.y + t * t * p2.y,
            a * a * p0.z + 2 * a * t * ctrl.z + t * t * p2.z
          );
          const tt = gsap.parseEase('power2.inOut')(t);
          r.target.lerpVectors(t0, t2, tt);
          r.fov = f0 + (fov - f0) * tt + Math.sin(t * Math.PI) * (crossing ? 9 : 4);
          r.drift = drift * t;
        },
        onComplete: () => { r.orbit = orbit; this.flight = null; res(); },
      });
    });
  }

  setShell(colA, colB = colA, chase = 0, power = 1) {
    gsap.to(this.shellColor.a, { r: new THREE.Color(colA).r, g: new THREE.Color(colA).g, b: new THREE.Color(colA).b, duration: 1.2 });
    gsap.to(this.shellColor.b, { r: new THREE.Color(colB).r, g: new THREE.Color(colB).g, b: new THREE.Color(colB).b, duration: 1.2 });
    gsap.to(this.shellMat.uniforms.uChase, { value: chase, duration: 1.2 });
    gsap.to(this.roofMat.uniforms.uChase, { value: chase, duration: 1.2 });
    gsap.to(this.shellMat.uniforms.uPower, { value: power, duration: 1.2 });
    gsap.to(this.roofMat.uniforms.uPower, { value: power, duration: 1.2 });
  }

  keyLevel() { return (this._key || 1.8) * (this.raining ? 0.55 : 1); }

  // Day ↔ night: sky, sun, fog, exposure, bloom, stars and every light crossfade.
  setDay(on, duration = 2.4) { this.setTime(on ? 'day' : 'night', duration); }

  // Day / golden hour / night: sky, sun, fog, exposure, bloom, stars and lights crossfade.
  setTime(mode, duration = 2.4) {
    const P = {
      day:   { day: 1,    dusk: 0, sun: '#fff1dc', key: 2.6, pos: new THREE.Vector3(...TIMES.day.sun).normalize().multiplyScalar(150), fill: 0.9, hemi: 0.6, fog: '#a9c3da', dens: 0.00034, exp: 0.82, bloom: 0.16 },
      dusk:  { day: 0.55, dusk: 1, sun: '#ffb27a', key: 2.1, pos: new THREE.Vector3(150, 26, 70), fill: 0.7, hemi: 0.5, fog: '#a8755c', dens: 0.00036, exp: 0.9, bloom: 0.36 },
      blue:  { day: 0.06, dusk: 0, sun: '#e9f0ff', key: 1.7, pos: new THREE.Vector3(30, 120, 40), fill: 1.0, hemi: 0.65, fog: '#2a3f68', dens: 0.00036, exp: 1.05, bloom: 0.46 },
      night: { day: 0,    dusk: 0, sun: '#f3f6ff', key: 1.8, pos: new THREE.Vector3(30, 120, 40), fill: 1.1, hemi: 0.7, fog: '#0a101c', dens: 0.0005, exp: 1.05, bloom: 0.5 },
    }[mode];
    this.timeMode = mode;
    this.isDay = mode === 'day' || mode === 'dusk';
    this._key = P.key;
    const U = this.uniforms;
    gsap.to(U.uDay, { value: P.day, duration, ease: 'power2.inOut' });
    gsap.to(U.uDusk, { value: P.dusk, duration, ease: 'power2.inOut' });
    if (U.uLights.value > 0.5) gsap.to(this.sun, { intensity: P.key * (1 - U.uRain.value * 0.45), duration });
    const sc = new THREE.Color(P.sun);
    gsap.to(this.sun.color, { r: sc.r, g: sc.g, b: sc.b, duration });
    gsap.to(this.sun.position, { x: P.pos.x, y: P.pos.y, z: P.pos.z, duration });
    const S = TIMES[mode], live = this.sky.live, to3 = (v, [x, y, z]) => gsap.to(v, { x, y, z, duration });
    to3(this.sunDir, new THREE.Vector3(...S.sun).normalize().toArray()); to3(U.uSunCol.value, S.light); to3(U.uAmb.value, S.amb); to3(U.uBounce.value, S.bounce);
    gsap.to(U.uAlpen, { value: S.alpen, duration }); gsap.to(live.gain, { value: S.gain, duration }); gsap.to(live.cover, { value: S.cover, duration }); gsap.to(live.night, { value: S.night, duration });
    this.skyHurry = duration + 0.6; this.envDue = true;
    gsap.to(this.fill, { intensity: P.fill, duration });
    gsap.to(this.pitchLights, { intensity: P.hemi, duration });
    this._fog = new THREE.Color(P.fog); this._dens = P.dens;
    this.applyFog(duration);
    gsap.to(this.renderer, { toneMappingExposure: P.exp, duration });
    gsap.to(this.bloom, { strength: P.bloom, duration });
    const G = {
      day: { lift: [0, 0.004, 0.012], gain: [1.03, 1.01, 0.96], curve: 0.22, sat: 1.05 },
      dusk: { lift: [0.012, 0, 0.03], gain: [1.07, 0.99, 0.9], curve: 0.26, sat: 1.1 },
      blue: { lift: [0, 0.008, 0.03], gain: [1.05, 1, 0.95], curve: 0.26, sat: 1.1 },
      night: { lift: [0, 0.006, 0.024], gain: [1.02, 1.01, 0.97], curve: 0.3, sat: 1.06 },
    }[mode], g = this.grade;
    gsap.to(g.uLift.value, { x: G.lift[0], y: G.lift[1], z: G.lift[2], duration }); gsap.to(g.uGain.value, { x: G.gain[0], y: G.gain[1], z: G.gain[2], duration });
    gsap.to(g.uCurve, { value: G.curve, duration }); gsap.to(g.uSat, { value: G.sat, duration });
    gsap.to(this.stars.material, { opacity: S.stars * (1 - U.uRain.value), duration });
  }

  applyFog(duration) {
    const r = this.uniforms.uRain.value > 0.5 || this.raining;
    const c = (this._fog || new THREE.Color('#05080d')).clone().lerp(new THREE.Color(this.isDay ? '#9aa3ad' : '#0b0e14'), r ? 0.6 : 0);
    gsap.to(this.scene.fog.color, { r: c.r, g: c.g, b: c.b, duration });
    gsap.to(this.scene.fog, { density: (this._dens || 0.0005) * (r ? 2.2 : 1), duration });
  }

  // Rain: falling streaks around the camera, overcast sky, wet glossy pitch.
  setRain(on, duration = 2) {
    this.raining = on;
    if (!this.rain) { if (!on) return; this.buildRain(); } // built on first use: no cost for visitors who never turn it on
    this.rain.visible = true;
    gsap.to(this.uniforms.uRain, { value: on ? 1 : 0, duration, onComplete: () => { if (!on) this.rain.visible = false; } });
    gsap.to(this.stars.material, { opacity: on ? 0 : TIMES[this.timeMode || 'night'].stars, duration });
    if (this.uniforms.uLights.value > 0.5) gsap.to(this.sun, { intensity: (this._key || 1.8) * (on ? 0.55 : 1), duration });
    this.applyFog(duration);
    this.skyHurry = duration + 0.6; this.envDue = true;
  }

  buildRain() {
    const N = this.mobile ? 1500 : 3500;
    const seed = new Float32Array(N * 2 * 3), end = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const sx = Math.random(), sy = Math.random(), sz = Math.random();
      seed.set([sx, sy, sz, sx, sy, sz], i * 6);
      end.set([0, 1], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
    g.setAttribute('endp', new THREE.BufferAttribute(end, 1));
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 seed; attribute float endp; uniform vec3 uCam; uniform float uTime, uRain, uDay, uLights; varying float vA;
        void main(){
          float B = 110.;
          vec3 p;
          p.xz = uCam.xz + mod(seed.xz * B - uCam.xz, B) - B * .5;
          float fall = 34. + seed.x * 10.;
          p.y = mod(seed.y * 120. - uTime * fall, 120.) + max(uCam.y - 70., 0.);
          vec3 vel = vec3(-3.5, -fall, 1.5) / fall;
          p += vel * endp * -1.1;
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          float dist = -mv.z;
          vA = uRain * (.35 + .35 * uLights * (1. - uDay)) * smoothstep(2., 8., dist) * (1. - smoothstep(60., 110., dist)) * (1. - endp * .7);
        }`,
      fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(vec3(.75, .82, .95) * vA, 1.); }`,
    }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.scene.add(this.rain);
  }

  // Floodlights warm up sector by sector, then the shell glows.
  lightsOn() {
    const tl = gsap.timeline();
    tl.to(this.uniforms.uLights, { value: 1, duration: 2.6, ease: 'steps(8)' }, 0)
      .to(this.sun, { intensity: this.keyLevel(), duration: 2.6, ease: 'steps(8)' }, 0)
      .to(this.fill, { intensity: 1.1, duration: 2.6, ease: 'steps(8)' }, 0)
      .to(this.pitchLights, { intensity: 0.7, duration: 2.6 }, 0)
      .to(this.pressMat, { emissiveIntensity: 0.55, duration: 1 }, 1.5)
      .to(this.shellMat.uniforms.uPower, { value: 1, duration: 1.4, ease: 'power2.out' }, 1.8)
      .to(this.roofMat.uniforms.uPower, { value: 1, duration: 1.4 }, 1.8)
      .to(this.uniforms.uWave, { value: 2, duration: 7, ease: 'none' }, 2.5);
    return tl;
  }

  // ---------------------------------------------------------------- ball
  // ball + match API (the Match owns the physics)
  passTo(i) { return this.match.passTo(i); }
  giveBall(i) { this.match.giveBall(this.players[i]); }
  resetBall(at = [0, 0]) { this.match.placeBall(at[0], at[1]); }

  // Striker shoots: top corner, net bulges, confetti, camera shake.
  async shoot() {
    const end = await this.match.shootGoal();
    this.celebrateGoal(end);
  }

  celebrateGoal(at, result) {
    this.netBulge = 1;
    this.netHit = at.clone();
    this.rig.shake = 1.2;
    this.burstConfetti(new THREE.Vector3(46, 2, 0));
    gsap.fromTo(this.fx.uniforms.uFlash, { value: 0.35 }, { value: 0, duration: 0.8 });
    gsap.to(this.uniforms.uHype, { value: 1, duration: 0.3 });
    gsap.to(this.uniforms.uHype, { value: 0, duration: 3, delay: 6 });
    gsap.fromTo(this.uniforms.uWave, { value: 0 }, { value: 3, duration: 6, ease: 'none' });
    this.drawScreen('goal', result);
  }

  cheer(level = 0.8) {
    gsap.to(this.uniforms.uHype, { value: level, duration: 0.25, overwrite: true });
    gsap.to(this.uniforms.uHype, { value: 0, duration: 2.2, delay: 2.2 });
  }

  // The current frame as a canvas. Drawn and copied in one go, before the browser clears it.
  snapshot() {
    this.composer.render();
    const src = this.renderer.domElement, c = document.createElement('canvas');
    c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
    return c;
  }

  startWave() {
    gsap.to(this.uniforms.uWave, { value: this.uniforms.uWave.value + 2, duration: 7, ease: 'none' });
    gsap.to(this.uniforms.uHype, { value: 0.5, duration: 0.5 });
    gsap.to(this.uniforms.uHype, { value: 0, duration: 2, delay: 6 });
  }

  // penalty shootout
  penaltySetup() { this.match.penaltySetup(); }
  penaltyEnd() { this.match.penaltyEnd(); }
  penaltyReset() { this.match.penaltyReset(); }
  async penaltyKick(aim) {
    const r = await this.match.penaltyKick(aim);
    if (r === 'goal') {
      this.netBulge = 0.8; this.netHit = aim.clone(); this.rig.shake = 0.6;
      gsap.to(this.uniforms.uHype, { value: 0.8, duration: 0.2 });
      gsap.to(this.uniforms.uHype, { value: 0, duration: 2, delay: 2.5 });
    }
    return r;
  }
  // mouse → point on the goal plane (x = 52.5)
  aimAt(nx, ny) {
    this.raycaster.setFromCamera({ x: nx, y: ny }, this.camera);
    const r = this.raycaster.ray;
    if (Math.abs(r.direction.x) < 1e-4) return null;
    const t = (52.5 - r.origin.x) / r.direction.x;
    if (t <= 0) return null;
    const p = r.origin.clone().addScaledVector(r.direction, t);
    p.y = THREE.MathUtils.clamp(p.y, 0.25, 3.2); p.z = THREE.MathUtils.clamp(p.z, -5.5, 5.5);
    return p;
  }

  // Captain moment: the floodlights dim and a single spotlight finds the player.
  spotlight(at) {
    const on = !!at;
    if (on) {
      const top = new THREE.Vector3(at[0] + 10, 48, at[1] - 6), foot = new THREE.Vector3(at[0], 0, at[1]);
      this.spotBeam.position.copy(top).lerp(foot, 0.5);
      this.spotBeam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(foot).normalize());
      this.spotBeam.scale.set(1, top.distanceTo(foot) / 48, 1);
      this.spotBeam.visible = true;
      this.pitchMat.uniforms.uSpot.value.x = at[0]; this.pitchMat.uniforms.uSpot.value.y = at[1];
    }
    const dim = on ? 0.6 : 1, d = on ? 0.6 : 0;
    gsap.to(this.pitchMat.uniforms.uSpot.value, { z: on ? 1 : 0, duration: 1.2, delay: d });
    gsap.to(this.spotBeam.material.uniforms.uA, { value: on ? 1 : 0, duration: 1, delay: d, onComplete: () => { if (!on) this.spotBeam.visible = false; } });
    gsap.to(this.sun, { intensity: this.uniforms.uLights.value ? this.keyLevel() * dim : 0, duration: 1.2, delay: d });
    gsap.to(this.fill, { intensity: this.uniforms.uLights.value ? 1.1 * dim : 0, duration: 1.2, delay: d });
    for (const m of [this.lightRing.material, this.glare.material]) gsap.to(m.uniforms.uDim, { value: on ? 0.35 : 1, duration: 1.2, delay: d });
    gsap.to(this.uniforms.uHype, { value: on ? 0.35 : 0, duration: 1 });
  }

  showTrophy(on) {
    if (on) this.trophy.visible = true;
    gsap.to(this.trophy.position, { y: on ? 1.0 : -3.4, duration: on ? 1.6 : 0.8, ease: on ? 'back.out(1.4)' : 'power2.in', overwrite: true, onComplete: () => { if (!on) this.trophy.visible = false; } });
  }

  // ---------------------------------------------------------------- util
  project(v) {
    const p = (this._proj ||= new THREE.Vector3()).copy(v).project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight, behind: p.z > 1 };
  }

  setMouse(nx, ny) { this.mouse.set(nx, ny); }
  nudge(dx, dy) { this.rig.yawTarget = THREE.MathUtils.clamp(this.rig.yawTarget + dx, -1.2, 1.2); this.rig.pitchTarget = THREE.MathUtils.clamp(this.rig.pitchTarget + dy, -0.25, 0.3); }

  // ---------------------------------------------------------------- frame
  update() {
    // steady the clock: uneven frame times would otherwise show up as tiny jerks
    const raw = Math.min(this.clock.getDelta(), 0.05);
    this.step = this.step ? this.step + (raw - this.step) * 0.25 : raw;
    const dt = this.step;
    this.time += dt;
    const t = this.time;
    const U = this.uniforms;
    U.uTime.value = t;

    // camera rig: base pose + orbit + drag + mouse parallax + breathing + shake
    const r = this.rig;
    r.spin = (r.spin || 0) + ((this.flight ? 0 : r.orbit) - (r.spin || 0)) * (1 - Math.exp(-dt * 1.2)); // drift in and out of the orbit
    if (Math.abs(r.spin) > 1e-5) {
      // orbit pos and target together round the stadium axis so framing holds
      r.pos.applyAxisAngle(Y_AXIS, r.spin * dt);
      r.target.applyAxisAngle(Y_AXIS, r.spin * dt);
    }
    r.yaw += (r.yawTarget - r.yaw) * (1 - Math.exp(-dt * 5));
    r.pitch += (r.pitchTarget - r.pitch) * (1 - Math.exp(-dt * 5));
    if (!this.dragging) { r.yawTarget *= 1 - dt * 0.35; r.pitchTarget *= 1 - dt * 0.35; }
    this.mouseEase.lerp(this.mouse, 1 - Math.exp(-dt * 3));

    const off = (this._off ||= new THREE.Vector3()).copy(r.pos).sub(r.target);
    off.applyAxisAngle(Y_AXIS, r.yaw - this.mouseEase.x * 0.06 * r.drift);
    const len = off.length();
    off.y += (r.pitch + this.mouseEase.y * 0.03 * r.drift) * len;
    const cam = this.camera;
    // critically-damped follow: the rendered camera glides after the rig
    const want = (this._want ||= new THREE.Vector3()).copy(r.target).add(off);
    want.x += Math.sin(t * 0.31) * 0.6 * r.drift;
    want.y += Math.sin(t * 0.47) * 0.35 * r.drift;
    const k = 1 - Math.exp(-dt * 4.5);
    if (!this.smoothPos) { this.smoothPos = want.clone(); this.smoothTarget = r.target.clone(); }
    this.smoothPos.lerp(want, k);
    this.smoothTarget.lerp(r.target, k);
    cam.position.copy(this.smoothPos);
    if (r.shake > 0) {
      r.shake = Math.max(0, r.shake - dt * 1.4);
      const k = r.shake * r.shake;
      // a thump that rings out, not static
      cam.position.x += (Math.sin(t * 47) + Math.sin(t * 31 + 1)) * k * 0.16; cam.position.y += (Math.sin(t * 53 + 2) + Math.sin(t * 29)) * k * 0.16; cam.position.z += Math.sin(t * 41 + 4) * k * 0.2;
    }
    cam.lookAt(this.smoothTarget);
    cam.fov = r.fov * this.aspectFov;
    cam.updateProjectionMatrix();
    U.uCam.value.copy(cam.position);

    // a live camera or the kickabout steers the rig between flights
    if (this.director && !this.flight) this.director(r, dt);

    // speed → chromatic / radial blur
    const v = cam.position.distanceTo(this.prevCam) / Math.max(dt, 1e-3);
    this.prevCam.copy(cam.position);
    this.speed += (Math.min(v / 90, 1.6) - this.speed) * Math.min(1, dt * 6);
    this.fx.uniforms.uAmt.value = r.shake;
    // motion blur works from the camera's last two positions
    cam.updateMatrixWorld();
    this.prevViewProj.copy(this.viewProj);
    this.viewProj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.fx.uniforms.uPrev.value.copy(this.prevViewProj);
    this.fx.uniforms.uInv.value.copy(this.viewProj).invert();
    this.fx.uniforms.uShutter.value = this.frames > 2 ? this.motionBlur * (this.match.mode === 'free' ? 0.5 : 1) : 0;
    this.frames = (this.frames || 0) + 1;
    this.grade.uTick.value = (this.frames * 7.31) % 97;
    U.uFogD.value = this.scene.fog.density;

    // shell colour
    for (const m of [this.shellMat, this.roofMat]) { m.uniforms.uA.value.copy(this.shellColor.a); m.uniforms.uB.value.copy(this.shellColor.b); }

    // LED boards scroll
    this.boardTexes.forEach((tx, i) => { tx.offset.x = (t * (0.04 + U.uHype.value * 0.25)) * (i % 2 ? -1 : 1); });

    // live match + markers following each player
    this.onStep?.(dt);
    this.match.update(dt);
    this.players.forEach((p, i) => {
      p.marker.position.set(p.pos.x, 0, p.pos.z);
      const s = 1 + p.hover * 0.15 + Math.sin(t * 3 + i) * 0.04 * (1 + p.active);
      p.ring.scale.setScalar(s + p.active * 0.35);
      p.ring.material.opacity = 0.3 + p.active * 0.5 + p.hover * 0.3;
      p.sprite.material.opacity = (this.match.mode || this.markersOn === false ? 0 : 1) * (1 - p.active) * (0.6 + p.hover * 0.4) * THREE.MathUtils.smoothstep(cam.position.distanceTo(p.marker.position), 13, 26);
      p.ring.visible = !this.match.mode || (this.match.mode === 'free' && p === this.match.driven);
    });

    // ball shadow + trail
    this.ballShadow.position.set(this.ball.position.x, 0.02, this.ball.position.z);
    this.ballShadow.material.opacity = 0.45 / (1 + this.ball.position.y * 0.3);

    // net bulge
    if (this.netBulge > 0.001) {
      this.netBulge *= 1 - dt * 2.2;
      const a = this.netLines.geometry.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) {
        const bx = this.netBase[i], by = this.netBase[i + 1], bz = this.netBase[i + 2];
        if (bx < 50) continue;
        const d = Math.hypot(by - this.netHit.y, bz - this.netHit.z);
        a[i] = bx + Math.exp(-d * d * 0.5) * this.netBulge * 1.4 * Math.cos(t * 30) ** 2 * ((bx - 52.5) / 2.2);
      }
      this.netLines.geometry.attributes.position.needsUpdate = true;
    }

    // confetti physics
    if (this.confLife > 0) {
      this.confLife -= dt;
      const p = this.confetti.geometry.attributes.position.array, vv = this.confVel;
      for (let i = 0; i < p.length; i += 3) {
        vv[i + 1] -= 14 * dt; vv[i] *= 1 - dt * 0.6; vv[i + 2] *= 1 - dt * 0.6;
        if (vv[i + 1] < -4) vv[i + 1] = -4 + Math.sin(t * 5 + i) * 0.5;
        p[i] += vv[i] * dt; p[i + 1] = Math.max(0.05, p[i + 1] + vv[i + 1] * dt); p[i + 2] += vv[i + 2] * dt + Math.sin(t * 4 + i) * 0.02;
      }
      this.confetti.geometry.attributes.position.needsUpdate = true;
      this.confetti.material.opacity = Math.min(1, this.confLife);
    }

    // fireworks physics
    {
      const p = this.fireworks.geometry.attributes.position.array, l = this.fireworks.geometry.attributes.life.array, v = this.fwVel;
      let alive = false;
      for (let j = 0; j < this.fwN; j++) {
        if (l[j] <= 0) continue;
        alive = true;
        const i = j * 3;
        v[i] *= 1 - dt * 1.4; v[i + 1] = v[i + 1] * (1 - dt * 1.4) - 9 * dt; v[i + 2] *= 1 - dt * 1.4;
        p[i] += v[i] * dt; p[i + 1] += v[i + 1] * dt; p[i + 2] += v[i + 2] * dt;
        l[j] -= dt * 0.55;
      }
      if (alive || this.fwWasAlive) {
        this.fireworks.geometry.attributes.position.needsUpdate = true;
        this.fireworks.geometry.attributes.life.needsUpdate = true;
      }
      this.fwWasAlive = alive;
    }


    // flags flutter
    this.flags?.forEach((f, i) => { f.rotation.y = Math.sin(t * 3 + i) * 0.4; });

    // trophy spin
    this.trophy.rotation.y += dt * 0.5;

    this.bloom.enabled = !this.bloomOff && this.bloom.strength > 0.02;
    if (!document.body.classList.contains('move-rec')) this.adaptQuality(raw); // recording costs frames of its own
    // from outside, the crowd is hidden by the shell: do not draw it
    const outside = Math.hypot(cam.position.x / SHELL.A, cam.position.z / SHELL.B) > 1.05 && (cam.position.y < 85 || cam.position.y < Math.hypot(cam.position.x, cam.position.z) * 0.25);
    if (outside !== this.outside) { this.outside = outside; for (const m of this.crowd) m.visible = !outside; this.hideInside(outside); }
    const bowl = Math.hypot(cam.position.x / SHELL.A, cam.position.z / SHELL.B) < 0.9 && cam.position.y < 44;
    if (bowl !== this.inBowl) { this.inBowl = bowl; for (const o of this.campusOnly) o.visible = !bowl; }
    this.nearWater = outside && cam.position.y < 14 && Math.abs(cam.position.x - this.campus.canalX(cam.position.z)) < 60;
    // the sky repaints a strip per frame, faster while the light is changing
    this.skyHurry = Math.max(0, (this.skyHurry || 0) - dt);
    if (this.frames < 3) this.sky.flush(); else this.sky.update(cam, this.skyHurry > 0);
    this.sky.dome.position.copy(cam.position);
    if (this.envDue && !this.skyHurry) { this.envDue = false; this.sky.bakeEnvironment(); }
    // the campus still has to throw its shadows if the sun moves while the camera is indoors
    if (this.inBowl && this.light.due(this.sunDir)) { for (const o of this.campusOnly) o.visible = true; this.light.update(this.sunDir); for (const o of this.campusOnly) o.visible = false; } else this.light.update(this.sunDir);
    this.campus.update(dt, U.uRain.value);
    this.campus.mist.material.uniforms.uTall.value = this.renderer.domElement.height;
    this.match?.sendPoses(this.renderer);
    this.renderMirror(dt);
    this.composer.render();
    this.onFrame?.();
  }

  // Keep motion fluid: if frames run long, shed cost step by step.
  // players, goals and dugouts sit wholly behind the stands, so they are not drawn from outside either
  hideInside(on) {
    if (!on) { this.tucked?.forEach((o) => { o.visible = true; }); this.tucked = null; return; }
    const box = new THREE.Box3();
    this.tucked = this.scene.children.filter((o) => {
      if (!o.isGroup || !o.visible) return false;
      box.setFromObject(o);
      return !box.isEmpty() && box.min.x > -90 && box.max.x < 90 && box.min.z > -72 && box.max.z < 72 && box.max.y < 40;
    });
    this.tucked.forEach((o) => { o.visible = false; });
  }

  adaptQuality(dt) {
    const q = (this.quality ||= { n: 0, sum: 0, level: 3, wait: 2.5 });
    if (q.level === 0) return;
    if (q.wait > 0) { q.wait -= dt; return; }
    q.sum += dt; q.n++; if (dt > 1 / 48) q.slow = (q.slow || 0) + 1;
    if (q.n < 60) return;
    const avg = q.sum / q.n, slow = (q.slow || 0) / q.n;
    q.n = 0; q.sum = 0; q.slow = 0;
    // recover: after ~4 s of comfortably fast frames, bring resolution back (at most twice)
    if (avg < 1 / 57 && q.level === 1 && (q.ups || 0) < 2) {
      q.good = (q.good || 0) + 1;
      if (q.good >= 6) { q.good = 0; q.ups = (q.ups || 0) + 1; q.level = 2; this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.mobile ? 1 : 1.25)); this.resize(); q.wait = 1; }
      return;
    }
    q.good = 0;
    if (slow < 0.5) return; // a hitch while something loads is not a slow machine
    q.wait = 0.6;
    if (q.level === 3) {               // drop anti-aliasing and glow resolution first
      for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) { t.samples = 0; t.dispose(); }
      this.fxaa.enabled = true;
    } else if (q.level === 2 && this.mirrorOK) { // then the reflections, and look again
      this.mirrorOK = false;
      return;
    } else if (q.level === 2) {        // then render resolution
      this.renderer.setPixelRatio(Math.min(1, window.devicePixelRatio));
      this.resize();
    } else {                           // last resort: no glow, half the crowd
      this.bloomOff = true; this.fx.uniforms.uShaft.value = 0; this.uniforms.uTaps.value = 5;
      for (const m of this.crowd) m.count = Math.floor(m.count * 0.6);
    }
    q.level--;
  }
}
