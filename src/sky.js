// The sky: single scattering through air, haze and ozone, with ray-marched clouds.
// It is far too heavy to run per pixel per frame, so it is painted into a small HDR
// map a strip at a time and the newest two maps are crossfaded. Everything outdoors
// then reads that map: the dome, reflections, water, distance haze and PBR highlights.
import * as THREE from 'three';

// How each time of day looks. sun = direction, light/amb/ground = linear light colours.
export const TIMES = {
  day:   { sun: [0.62, 0.6, -0.42],  gain: 1.0, light: [2.75, 2.55, 2.25],  amb: [0.5, 0.68, 0.98],   bounce: [0.2, 0.2, 0.15],   alpen: 0,    stars: 0,    cover: 0.37,  night: 0 },
  dusk:  { sun: [0.84, 0.13, 0.52],  gain: 1.0, light: [3.5, 1.55, 0.62], amb: [0.4, 0.4, 0.56],    bounce: [0.2, 0.13, 0.09],  alpen: 0.55, stars: 0,    cover: 0.42, night: 0 },
  blue:  { sun: [0.8, -0.085, 0.59], gain: 22.0, light: [0, 0, 0],         amb: [0.13, 0.21, 0.42],  bounce: [0.03, 0.035, 0.05], alpen: 1,    stars: 0.3,  cover: 0.42, night: 0.5 },
  night: { sun: [0.6, -0.5, 0.62],   gain: 1.0, light: [0, 0, 0],         amb: [0.03, 0.042, 0.075], bounce: [0.012, 0.012, 0.014], alpen: 0, stars: 0.9,  cover: 0.36, night: 1 },
};

const NOISE = `
  float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

// Shared lookup: direction → sky radiance (a = how much of the sun and stars shows through)
export const SKY_GLSL = `
  uniform sampler2D uSkyA, uSkyB; uniform float uSkyT;
  vec4 skyAt(vec3 d) {
    vec2 uv = vec2(atan(d.z, d.x) * .1591549 + .5, sqrt(clamp(asin(clamp(d.y, 0., 1.)) * .6366198, 0., 1.)));
    uv.y = clamp(uv.y, .004, .996);
    return mix(textureLod(uSkyA, uv, 0.), textureLod(uSkyB, uv, 0.), uSkyT);
  }`;

export class Sky {
  constructor(renderer, scene, uniforms, mobile) {
    this.renderer = renderer; this.mobile = mobile;
    const W = mobile ? 512 : 1024, H = mobile ? 192 : 384;
    this.W = W; this.H = H; this.strips = mobile ? 32 : 32;
    const rt = () => { const t = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping }); t.texture.generateMipmaps = false; return t; };
    this.maps = [rt(), rt(), rt()];
    this.strip = 0;
    this.live = { gain: { value: 1 }, cover: { value: 0.4 }, night: { value: 1 }, alpen: uniforms.uAlpen, stars: { value: 0.9 } };
    this.u = uniforms;
    Object.assign(uniforms, { uSkyA: { value: this.maps[0].texture }, uSkyB: { value: this.maps[1].texture }, uSkyT: { value: 0 } });

    this.paint = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { uSun: { value: new THREE.Vector3(0, 1, 0) }, uGain: { value: 1 }, uCover: { value: 0.4 }, uNight: { value: 1 }, uTime: { value: 0 }, uRain: { value: 0 }, uCity: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vUv; uniform vec3 uSun; uniform float uGain, uCover, uNight, uTime, uRain, uCity; ${NOISE}
        const float R0 = 6371e3, R1 = 6451e3;
        const vec3 BR = vec3(5.8e-6, 13.5e-6, 33.1e-6), BO = vec3(.65e-6, 1.881e-6, .085e-6);
        const float BM = 3.2e-6;
        float exitAt(vec3 o, vec3 d, float r){ float b = dot(o, d), c = dot(o, o) - r * r; return -b + sqrt(max(b * b - c, 0.)); }
        bool ground(vec3 o, vec3 d){ float b = dot(o, d), c = dot(o, o) - R0 * R0; return b < 0. && b * b > c; }
        vec3 dens(float h){ return vec3(exp(-h / 8000.), exp(-h / 1200.), max(0., 1. - abs(h - 25000.) / 15000.)); }
        vec3 thin(vec3 t){ return exp(-(BR * t.x + BM * 1.1 * t.y + BO * t.z)); }
        vec3 sunAt(vec3 p){ // sunlight that survives the trip to p
          if (ground(p, uSun)) return vec3(0.);
          float L = exitAt(p, uSun, R1) / 6.; vec3 t = vec3(0.);
          for (int i = 0; i < 6; i++) t += dens(length(p + uSun * L * (float(i) + .5)) - R0) * L;
          return thin(t);
        }
        float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * n3(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
        // cloud density: the noise is looked up at a place that is itself pushed about by noise
        float cloud(vec3 p, float detail){
          float hh = (p.y - 1400.) / 1700.; if (hh < 0. || hh > 1.) return 0.;
          vec3 q = p * .00042 + vec3(uTime * .006, 0., uTime * .003);
          vec3 w = vec3(n3(q * .7), 0., n3(q * .7 + 31.)) * 1.5;
          float c = fbm(q + w) - .13 * detail * n3(q * 9. + w);
          float cov = mix(uCover, .86, uRain);
          return smoothstep(1. - cov, 1.16 - cov, c + .12) * smoothstep(0., .18, hh) * smoothstep(1., .45, hh);
        }
        void main(){
          float az = (vUv.x - .5) * 6.2831853, el = vUv.y * vUv.y * 1.5707963;
          vec3 d = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az)), o = vec3(0., R0 + 120., 0.);
          float mu = dot(d, uSun), pr = .0596831 * (1. + mu * mu), g = .78, pm = .1193662 * (1. - g * g) * (1. + mu * mu) / ((2. + g * g) * pow(1. + g * g - 2. * g * mu, 1.5));
          float L = exitAt(o, d, R1), t0 = 0.; vec3 od = vec3(0.), sr = vec3(0.), sm = vec3(0.);
          for (int i = 0; i < 18; i++) { // steps grow with distance: detail is needed near the ground
            float f = (float(i) + 1.) / 18., t1 = L * f * f, ds = t1 - t0; vec3 p = o + d * (t0 + ds * .5); t0 = t1;
            vec3 k = dens(length(p) - R0) * ds; od += k;
            vec3 a = thin(od) * sunAt(p); sr += a * k.x; sm += a * k.y;
          }
          vec3 col = (sr * BR * pr + sm * BM * pm) * 20.;
          col += (sr * BR + sm * BM) * .28; // light that has bounced more than once
          col *= uGain;
          // the rest of the multiple scattering, fitted by eye: it is what keeps a real horizon from going brown
          vec3 ms = mix(vec3(.2, .085, .1), vec3(.075, .16, .33), smoothstep(.1, .45, uSun.y)) * smoothstep(-.03, .08, uSun.y) + vec3(.03, .075, .2) * smoothstep(-.3, -.1, uSun.y) * smoothstep(.05, -.02, uSun.y);
          col = col * vec3(.76, .79, .97) + ms * (1.25 - .75 * sqrt(sin(el)));
          // night: airglow, and the orange-and-blue haze of the city to the west
          float hz = exp(-el * 7.);
          col += uNight * (vec3(.0055, .0085, .02) * (1. - .55 * el) + hz * mix(vec3(.012, .02, .035), vec3(.075, .05, .034), .5 + .5 * d.z) * uCity);
          float clear = 1.;
          if (d.y > .015) {
            float a = 1400. / d.y, b = min(3100. / d.y, a + 14000.), n = 22., ds = (b - a) / n, T = 1.; vec3 c = vec3(0.);
            float jit = h31(vec3(gl_FragCoord.xy, 7.));
            vec3 sunC = sunAt(vec3(0., R0 + 2400., 0.)) * uGain * mix(1., .35, step(3., uGain)), amb = col * .55 + uNight * vec3(.012, .014, .02) * uCity + vec3(.09, .12, .17) * clamp(uSun.y * 3., 0., 1.);
            float hg = .35 + 1.6 * pow(max(mu, 0.), 8.) + .3 * pow(max(mu, 0.), 2.);
            for (int i = 0; i < 22; i++) {
              vec3 p = d * (a + ds * (float(i) + jit)); float k = cloud(p, 1.);
              if (k > .005) {
                float s = 0.; vec3 sd = normalize(uSun + vec3(0., .08, 0.));
                for (int j = 1; j < 4; j++) s += cloud(p + sd * 210. * float(j), 0.);
                float powder = 1. - exp(-k * 5.);
                vec3 li = sunC * hg * (exp(-s * 1.5) + .25 * exp(-s * .35)) * mix(.6, 1., powder) * 1.15 + amb * (.7 + .6 * (p.y - 1400.) / 1700.);
                float al = 1. - exp(-k * ds * .0034); c += T * al * li; T *= 1. - al;
              }
              if (T < .02) break;
            }
            float far = exp(-a / 11000.); // distant cloud sinks into the haze
            T = mix(1., T, far); col = col * T + c * far; clear = T;
          }
          float grey = dot(col, vec3(.3, .55, .15)); col = mix(col, vec3(grey) * vec3(.92, .97, 1.06) * .8, uRain * .75);
          gl_FragColor = vec4(max(col, 0.), clear);
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.paint); this.quad.frustumCulled = false;
    this.pScene = new THREE.Scene(); this.pScene.add(this.quad); this.pCam = new THREE.Camera();

    // the dome follows the camera, so it can never be reached or clipped
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(4200, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...uniforms, uStars: this.live.stars },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vP; uniform vec3 uSunDir, uSunCol; uniform float uStars, uTime, uRain; ${SKY_GLSL} ${NOISE}
        void main(){
          vec3 d = normalize(vP); vec4 s = skyAt(d); vec3 c = s.rgb;
          float mu = dot(d, uSunDir), lit = step(-.01, uSunDir.y) * s.a * s.a * (1. - uRain);
          c += uSunCol * lit * (smoothstep(.99985, .99993, mu) * 14. + pow(max(mu, 0.), 1400.) * 1.2);
          if (uStars > .01 && d.y > 0.) {
            vec3 q = d * 150., id = floor(q); float r = h31(id);
            if (r > .985) { vec3 j = vec3(h31(id + 3.), h31(id + 7.), h31(id + 11.)) * .6 + .2; float b = smoothstep(.13, .0, length(fract(q) - j));
              c += b * mix(vec3(.75, .85, 1.), vec3(1., .85, .7), h31(id + 5.)) * (.35 + 1.6 * fract(r * 971.)) * (.8 + .2 * sin(uTime * 2. + r * 900.)) * uStars * s.a * s.a * smoothstep(0., .2, d.y); }
          }
          gl_FragColor = vec4(c, 1.);
        }`,
    }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    scene.add(this.dome);
    // image-based light for three.js's own PBR materials, taken from this same sky
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.scene = scene;
  }

  freeze() { // one map is painted from one moment, however many frames it takes
    const p = this.paint.uniforms, u = this.u;
    p.uSun.value.copy(u.uSunDir.value).normalize(); p.uGain.value = this.live.gain.value; p.uCover.value = this.live.cover.value; p.uNight.value = this.live.night.value;
    p.uTime.value = u.uTime.value; p.uRain.value = u.uRain.value; p.uCity.value = 0.35 + 0.65 * u.uLights.value;
  }

  step(n) {
    if (this.strip === 0) this.freeze();
    const r = this.renderer, t = this.maps[2], h = this.H / this.strips, was = r.autoClear;
    r.autoClear = false;
    t.viewport.set(0, 0, this.W, this.H); t.scissorTest = true; t.scissor.set(0, this.strip * h, this.W, h * n);
    r.setRenderTarget(t); r.render(this.pScene, this.pCam); r.setRenderTarget(null); r.autoClear = was;
    this.strip += n;
    if (this.strip >= this.strips) {
      this.strip = 0; const [a, b, c] = this.maps; this.maps = [b, c, a];
      this.u.uSkyA.value = this.maps[0].texture; this.u.uSkyB.value = this.maps[1].texture;
    }
    this.u.uSkyT.value = this.strip / this.strips;
  }

  // paint everything now (first frame, and before a photo)
  flush() { this.strip = 0; this.step(this.strips); this.strip = 0; this.step(this.strips); }

  update(cam, hurry) { this.dome.position.copy(cam.position); this.step(hurry ? 8 : 1); }

  bakeEnvironment() {
    const s = new THREE.Scene(), was = this.dome.position.clone();
    this.dome.position.set(0, 0, 0); s.add(this.dome);
    const old = this.env; this.env = this.pmrem.fromScene(s, 0, 1, 6000);
    this.scene.add(this.dome); this.dome.position.copy(was);
    this.scene.environment = this.env.texture; old?.dispose();
  }
}
