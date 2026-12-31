// The live match: articulated players who jog, press, sprint onto passes and
// kick; a rolling / lofted / bouncing ball; a rival XI, a referee, and the
// penalty shootout mini-game.
import * as THREE from 'three';
import gsap from 'gsap';
import { bodyMat, FIGURE_SCALE } from './people.js';
import { makeFigure as build, setFigureLight, sculptWaiting } from './footballer.js';

const TAU = Math.PI * 2;
export const BALL_R = 0.27;
const UP = new THREE.Vector3(0, 1, 0);

const damp = (rate, dt) => 1 - Math.exp(-rate * dt); // the same feel at any frame rate
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (x, a, b) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// How each position looks: the shapes and styles you would expect of a side like this, not
// portraits of anyone. Keyed by the squad's order: GK RB CB CB LB CDM CM CAM RW LW ST.
const HOME = [
  { skin: 4, hair: '#17100b', style: 0, beard: true, height: 1.96, build: 1.06 }, { skin: 1, hair: '#0c0c0e', style: 4, height: 1.8, boots: '#e8602a' },
  { skin: 0, hair: '#17100b', style: 0, beard: true, height: 1.88, build: 1.05 }, { skin: 4, hair: '#33211a', style: 2, height: 1.86, build: 1.05, boots: '#15171c' },
  { skin: 3, hair: '#17100b', style: 1, height: 1.92, boots: '#d8436f' }, { skin: 4, hair: '#241913', style: 2, height: 1.91, build: 1.02, boots: '#15171c' },
  { skin: 0, hair: '#5d4025', style: 2, height: 1.84, boots: '#a8c92e' }, { skin: 3, hair: '#17100b', style: 1, beard: true, height: 1.77, boots: '#e8602a' },
  { skin: 0, hair: '#33211a', style: 4, height: 1.71, build: 0.97, boots: '#a8c92e' }, { skin: 5, hair: '#0c0c0e', style: 1, height: 1.73, build: 1.03 },
  { skin: 4, hair: '#d6b06a', style: 3, height: 1.95, build: 1.07, boots: '#a8c92e' },
];
const WORLD = [
  { skin: 1, hair: '#17100b', style: 4, height: 1.93, build: 1.05 }, { skin: 2, hair: '#0c0c0e', style: 4, height: 1.81, boots: '#e8602a' },
  { skin: 0, hair: '#5d4025', style: 3, height: 1.94, build: 1.07, boots: '#15171c' }, { skin: 5, hair: '#0c0c0e', style: 0, height: 1.87, build: 1.06 },
  { skin: 3, hair: '#17100b', style: 0, height: 1.83, boots: '#2f94dd' }, { skin: 5, hair: '#0c0c0e', style: 1, height: 1.86, build: 1.04, boots: '#15171c' },
  { skin: 0, hair: '#33211a', style: 2, beard: true, height: 1.74, boots: '#a8c92e' }, { skin: 4, hair: '#5d4025', style: 0, beard: true, height: 1.7, build: 1.02, boots: '#2f94dd' },
  { skin: 3, hair: '#17100b', style: 1, height: 1.8, boots: '#e8602a' }, { skin: 1, hair: '#0c0c0e', style: 4, height: 1.76 },
  { skin: 2, hair: '#0c0c0e', style: 0, height: 1.83, build: 1.04, boots: '#a8c92e' },
];

export class Match {
  constructor(stadium, squad) {
    this.st = stadium;
    this.ball = stadium.ball;
    this.agents = [];
    this.players = [];
    this.time = 0;
    bodyMat.envMap = stadium.envTex; bodyMat.envMapIntensity = 0.35; setFigureLight(stadium.envTex, 0.35);
    const makeFigure = (o) => build({ ...o, fine: !stadium.mobile });

    // our XI (sky blue; the captain wears a gold armband; keeper in charcoal)
    squad.forEach((p, i) => {
      const gold = !!p.captain, keeper = p.pos === 'GK';
      const base = keeper ? '#1d2230' : '#4aa8e4';
      const f = makeFigure({ base, trim: keeper ? '#2a3142' : '#3a98d8', number: p.no, name: p.title.toUpperCase().replace(/[^A-Z0-9 -].*$/, '').split(' ').slice(0, 2).join(' '), socksCol: base, look: HOME[i], seed: i, gloves: keeper ? '#d4ff3a' : null, gold });
      const a = this.addAgent(f, p.at, 'home', i);
      a.data = p;
      a.keeper = p.pos === 'GK';
      this.players.push(a);
    });

    // the rival XI and the referee. Phones get a keeper and three defenders: enough for a game
    {
      squad.forEach((p, i) => {
        const keeper = p.pos === 'GK';
        if (stadium.mobile && !['GK', 'CB', 'CDM'].includes(p.pos)) return;
        const base = keeper ? '#39ff88' : '#c8102e';
        const f = makeFigure({ base, trim: keeper ? '#2bd86f' : '#a00d24', number: p.no, club: 'WORLD XI', name: p.posName.toUpperCase(), shortsCol: '#15171c', socksCol: keeper ? '#39ff88' : '#c8102e', look: WORLD[i], seed: i + 11, gloves: keeper ? '#ffffff' : null });
        const a = this.addAgent(f, [-p.at[0] * 0.92, -p.at[1] * 0.9 + (i % 2 ? 2 : -2)], 'away', i);
        if (keeper) { this.awayKeeper = a; a.keeper = true; }
      });
      if (!stadium.mobile) {
      const rf = makeFigure({ base: '#101216', trim: '#f2d22e', shortsCol: '#101216', socksCol: '#101216', look: { skin: 1, hair: '#241913', style: 4, height: 1.8 } });
      this.ref = this.addAgent(rf, [-6, 14], 'ref', 0);
      }
    }

    this.buildShadows(stadium);

    this.owner = null;      // agent with the ball at their feet
    this.juggler = null;    // active player doing keepy-uppies
    this.flight = null;     // ball in the air / rolling
    // scratch vectors reused every frame (no garbage, no GC stutter)
    this._prev = new THREE.Vector3(); this._mv = new THREE.Vector3(); this._axis = new THREE.Vector3();
    this._foot = new THREE.Vector3(); this._goal = new THREE.Vector3(); this._to = new THREE.Vector3(); this._want = new THREE.Vector3();
    this.control = new THREE.Vector3(); // where the visitor is steering the captain
    this.passId = 0; this.wait = 2;
    this.giveBall(this.players[0]);
  }

  // Under floodlights every player throws four soft shadows, one per corner; the sun
  // throws one. Drawn as stretched silhouettes in a single instanced call.
  buildShadows(stadium) {
    const K = 5, n = this.agents.length * K; // four long shadows and one contact patch
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    const kind = new Float32Array(n); for (let i = 0; i < n; i++) kind[i] = i % K;
    g.setAttribute('kind', new THREE.InstancedBufferAttribute(kind, 1));
    this.shadowAt = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('at', this.shadowAt);
    const u = stadium.uniforms;
    this.shadows = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2,
      uniforms: { uDay: u.uDay, uDusk: u.uDusk, uLights: u.uLights, uRain: u.uRain, uSun: { value: stadium.sunDir } },
      vertexShader: `attribute float kind; attribute vec2 at; uniform float uDay, uDusk, uLights, uRain; uniform vec3 uSun; varying vec2 vP; varying float vA;
        void main(){
          vP = vec2(position.x * 2., position.z);
          float day = smoothstep(.3, .7, uDay);
          vec2 corner = normalize(vec2(kind < .5 || kind > 1.5 && kind < 2.5 ? 1. : -1., kind < 1.5 ? .7 : -.7));
          vec2 sunDir = -normalize(uSun.xz);
          vec2 dir = kind < .5 ? normalize(mix(corner, sunDir, day)) : corner;
          float len = kind < .5 ? mix(2.1, clamp(2.1 * length(uSun.xz) / max(uSun.y, .12), 1., 7.), day) : 2.1;
          vec2 local = vec2(position.x * .95, position.z * len - .12);
          // sunlight only reaches players who are not under the roof's shade
          vec2 hit = abs(at + uSun.xz / max(uSun.y, .05) * 49.) / vec2(72., 53.); hit *= hit;
          float lit = smoothstep(1.12, .9, sqrt(sqrt(dot(hit, hit))));
          vA = kind < .5 ? mix(.42 * uLights, .55 * lit * (1. - uRain * .8), day) : .42 * uLights * (1. - day);
          if (kind > 3.5) { dir = vec2(0., 1.); local = vec2(position.x, position.z - .5) * 1.05; vA = .45; }
          vec2 w = at + dir * local.y + vec2(dir.y, -dir.x) * local.x;
          gl_Position = projectionMatrix * viewMatrix * vec4(w.x, .025, w.y, 1.);
          if (kind > 3.5) vP = vec2(position.x * 2., position.z * 2. + 9.);
        }`,
      fragmentShader: `varying vec2 vP; varying float vA;
        float cap(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - r; }
        void main(){
          float a;
          if (vP.y > 8.) a = 1. - smoothstep(.1, 1., length(vec2(vP.x, vP.y - 10.)));
          else {
            vec2 p = vec2(vP.x, vP.y * 2.);                       // feet at 0, head near 2
            float d = min(cap(p, vec2(-.16, .1), vec2(-.1, .9), .09), cap(p, vec2(.16, .1), vec2(.1, .9), .09));
            d = min(d, cap(p, vec2(0., 1.), vec2(0., 1.45), .2));
            d = min(d, min(cap(p, vec2(-.25, 1.5), vec2(-.42, .95), .06), cap(p, vec2(.25, 1.5), vec2(.42, .95), .06)));
            d = min(d, length((p - vec2(0., 1.78)) * vec2(1., .9)) - .13);
            float blur = .035 + .1 * vP.y;                          // softer the further it falls
            a = (1. - smoothstep(-blur, blur, d)) * (1. - .5 * vP.y);
          }
          gl_FragColor = vec4(0., .015, .01, a * vA);
        }`,
    }), n);
    this.shadows.frustumCulled = false;
    this.shadows.renderOrder = 1;
    stadium.scene.add(this.shadows);
  }

  addAgent(f, at, team, idx) {
    const home = new THREE.Vector3(at[0], 0, at[1]);
    const a = {
      ...f, team, idx, home,
      pos: home.clone(), vel: new THREE.Vector3(), heading: team === 'away' ? -Math.PI / 2 : Math.PI / 2,
      phase: Math.random() * TAU, seed: Math.random() * 100, kick: -1, kickPow: 1, target: null, mode: 'play',
      hover: 0, active: 0,
    };
    f.root.position.copy(a.pos);
    this.st.scene.add(f.root);
    this.agents.push(a);
    return a;
  }

  // ------------------------------------------------------------ ball control
  // Where the ball sits at a player's right (side 1) or left foot. Pass `out` to avoid allocating.
  footOf(a, side = 1, out = new THREE.Vector3()) {
    const s = Math.sin(a.heading), c = Math.cos(a.heading);
    return out.set(a.pos.x + s * 0.52 + c * 0.11 * side, 0, a.pos.z + c * 0.52 - s * 0.11 * side);
  }

  giveBall(a) {
    this.cancelFlight();
    this.passId++; // any pass still being wound up is off
    for (const p of this.players) if (p.mode === 'play') { p.target = null; p.urgent = false; }
    this.owner = a;
    const p = this.footOf(a);
    this.ball.position.set(p.x, BALL_R, p.z);
  }

  placeBall(x, z) {
    this.cancelFlight(); this.passId++;
    this.owner = null; this.juggler = null;
    this.ball.position.set(x, BALL_R, z);
  }

  cancelFlight() { if (this.flight) { this.flight.kill(); this.flight = null; } }

  setActive(i) {
    this.players.forEach((p, k) => { p.activeTarget = k === i ? 1 : 0; });
    this.juggler = i >= 0 ? this.players[i] : null;
  }

  // Kick the ball from the current owner to player i: ground pass or lofted ball.
  passTo(i) {
    const to = this.players[i];
    const from = this.owner || this.nearest(this.ball.position, this.players);
    if (from === to) { this.giveBall(to); return Promise.resolve(); }
    this.juggler = null;
    // receiver steps toward the ball to meet it
    const dir = from.pos.clone().sub(to.home).setY(0).normalize();
    const meet = to.home.clone().addScaledVector(dir, 1.6);
    to.target = meet; to.urgent = true;
    from.heading = Math.atan2(meet.x - from.pos.x, meet.z - from.pos.z);
    this.kickAnim(from, 1);
    const id = ++this.passId;
    return new Promise((res) => {
      setTimeout(() => {
        if (id !== this.passId) return; // something else happened to the ball first
        this.owner = null;
        const start = this.ball.position.clone();
        const end = meet.clone().addScaledVector(dir, 0.6); end.y = BALL_R;
        this.launch(start, end, { lofted: start.distanceTo(end) > 26 }).then(() => {
          to.target = null; to.urgent = false;
          this.giveBall(to);
          this.juggler = to.activeTarget ? to : null;
          res();
        });
      }, 230);
    });
  }

  // Physical-looking ball path. Ground pass decelerates; a lofted ball arcs and bounces.
  launch(start, end, { lofted = false, duration, height } = {}) {
    this.cancelFlight();
    const dist = start.distanceTo(end);
    const dur = duration ?? (lofted ? 0.9 + dist / 32 : 0.45 + dist / 20);
    const h = height ?? (lofted ? Math.min(14, dist * 0.17) : 0);
    const flat = end.clone().sub(start).setY(0);
    const axis = new THREE.Vector3().crossVectors(UP, flat).normalize();
    const s = { t: 0 };
    let last = start.clone();
    this.st.audio?.kick?.();
    return new Promise((res) => {
      this.flight = gsap.to(s, {
        t: 1, duration: dur, ease: 'none',
        onUpdate: () => {
          const t = s.t;
          let k, y;
          if (lofted) {
            // 0..0.8 flight, then two shrinking bounces while still travelling
            k = t < 0.8 ? t / 0.8 * 0.86 : 0.86 + (t - 0.8) / 0.2 * 0.14;
            if (t < 0.8) y = Math.sin((t / 0.8) * Math.PI) * h;
            else if (t < 0.92) y = Math.sin(((t - 0.8) / 0.12) * Math.PI) * h * 0.14;
            else y = Math.sin(((t - 0.92) / 0.08) * Math.PI) * h * 0.04;
          } else {
            k = 1 - (1 - t) * (1 - t); // decelerating roll
            y = 0;
          }
          const p = start.clone().lerp(end, k);
          p.y = BALL_R + y;
          const moved = p.distanceTo(last);
          this.ball.rotateOnWorldAxis(axis, moved / BALL_R);
          this.ball.position.copy(p);
          last = p;
        },
        onComplete: () => { this.flight = null; res(); },
      });
    });
  }

  // ------------------------------------------------------------ open play
  // With nobody selected the home side keeps the ball moving: a touch or two, then a
  // pass to someone who is open, now and then a long switch.
  openPlay(dt) {
    if (this.mode || this.juggler || this.flight || !this.owner || this.owner.team !== 'home' || !this.auto) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 1.6 + Math.random() * 2.2;
    const from = this.owner, far = Math.random() < 0.22;
    const open = this.players.filter((p) => p !== from).map((p) => ({ p, d: p.pos.distanceTo(from.pos) }))
      .filter(({ d }) => (far ? d > 26 : d > 7 && d < 27));
    if (open.length) this.passTo(this.players.indexOf(open[(Math.random() * open.length) | 0].p));
  }

  // ------------------------------------------------------------ kickabout
  startFreePlay(a) {
    this.cancelFlight(); this.passId++;
    this.mode = 'free'; this.owner = null; this.juggler = null; this.driven = a;
    for (const p of this.players) { p.target = null; p.urgent = false; }
    if (this.awayKeeper) this.awayKeeper.faceX = -1;
  }
  endFreePlay() {
    this.mode = null; this.driven = null; this.control.set(0, 0, 0);
    for (const a of this.agents) { a.target = null; a.pace = 0; a.faceX = 0; a.cheer = 0; }
    this.resetKeeper();
    this.giveBall(this.players[this.players.length - 1]);
  }
  resetKeeper() {
    const k = this.awayKeeper; if (!k) return;
    gsap.killTweensOf(k.body.rotation); gsap.killTweensOf(k.body.position);
    gsap.to(k.body.rotation, { x: 0, y: 0, z: 0, duration: 0.35 }); gsap.to(k.body.position, { x: 0, y: 0, z: 0, duration: 0.35 });
  }

  kickAnim(a, pow = 1) { a.kick = 0; a.kickPow = pow; }

  nearest(p, list) {
    let best = null, d = Infinity;
    for (const a of list) { const k = a.pos.distanceToSquared(p); if (k < d) { d = k; best = a; } }
    return best;
  }

  // Tour finale: the striker smashes it into the top corner.
  shootGoal(striker = this.players[this.players.length - 1]) {
    if (this.owner !== striker) this.giveBall(striker);
    this.juggler = null;
    striker.heading = Math.atan2(52.5 - striker.pos.x, 2.4 - striker.pos.z);
    this.kickAnim(striker, 1.4);
    if (this.awayKeeper) this.dive(this.awayKeeper, -1.6, 0.25);
    return new Promise((res) => setTimeout(() => {
      this.owner = null;
      const end = new THREE.Vector3(53.4, 2.0, 2.6);
      this.launch(this.ball.position.clone(), end, { duration: 0.42, height: 1.1, lofted: false }).then(() => {
        this.ball.position.copy(end);
        res(end);
        this.celebrate(striker);
        gsap.to(this.ball.position, { y: BALL_R, x: 53.2, duration: 0.8, ease: 'bounce.out' });
      });
    }, 220));
  }

  // After a goal the home side runs to the scorer, then drifts back to shape
  celebrate(striker = this.players[this.players.length - 1]) {
    const spot = striker.pos.clone();
    striker.cheer = 5;
    for (const a of this.players) {
      if (a === striker || a.keeper) continue;
      a.target = spot.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6));
      a.urgent = true; a.cheer = 4 + Math.random() * 1.5;
    }
    clearTimeout(this._party);
    this._party = setTimeout(() => { for (const a of this.players) { if (a.mode !== 'scripted') { a.target = null; a.urgent = false; } } }, 5200);
  }

  // ------------------------------------------------------------ penalties
  penaltySetup() {
    this.mode = 'penalty';
    const taker = this.players[this.players.length - 1];
    this.taker = taker;
    this.placeBall(41.5, 0);
    taker.mode = 'scripted'; taker.target = new THREE.Vector3(38.6, 0, -1.1); taker.urgent = false;
    if (this.awayKeeper) {
      const k = this.awayKeeper;
      k.mode = 'scripted'; k.target = new THREE.Vector3(52.0, 0, 0); k.faceX = -1;
      gsap.killTweensOf(k.body.rotation); gsap.killTweensOf(k.body.position);
      k.body.rotation.set(0, 0, 0); k.body.position.set(0, 0, 0);
    }
  }

  penaltyEnd() {
    this.mode = null;
    for (const a of this.agents) { if (a.mode === 'scripted') { a.mode = 'play'; a.target = null; a.faceX = 0; } }
    if (this.awayKeeper) { this.awayKeeper.body.rotation.set(0, 0, 0); this.awayKeeper.body.position.set(0, 0, 0); }
  }

  dive(k, z, delay = 0.12) {
    const side = Math.sign(z) || 0;
    const reach = Math.min(Math.abs(z), 2.8) * side;
    gsap.killTweensOf(k.body.rotation); gsap.killTweensOf(k.body.position);
    const tl = gsap.timeline({ delay });
    if (side) {
      // keeper faces -x, so body-local +x is world +z
      tl.to(k.body.rotation, { z: -1.25 * side, duration: 0.35, ease: 'power2.out' }, 0)
        .to(k.body.position, { x: reach / FIGURE_SCALE, y: 0.35, duration: 0.35, ease: 'power2.out' }, 0)
        .to(k.body.position, { y: 0.05, duration: 0.25, ease: 'power2.in' }, 0.35);
    } else {
      tl.to(k.body.position, { y: 0.45, duration: 0.25, yoyo: true, repeat: 1, ease: 'power2.out' });
    }
    return reach;
  }

  // aim: Vector3 on the goal plane. Resolves 'goal' | 'saved' | 'miss'.
  penaltyKick(aim) {
    const taker = this.taker, k = this.awayKeeper;
    return new Promise((res) => {
      taker.target = new THREE.Vector3(40.9, 0, -0.35); taker.urgent = true;
      setTimeout(() => {
        taker.heading = Math.atan2(aim.x - taker.pos.x, aim.z - taker.pos.z);
        this.kickAnim(taker, 1.4);
        // keeper guesses: reads the shot 40% of the time
        const guess = Math.random() < 0.4 ? aim.z : [-2.4, 0, 2.4][(Math.random() * 3) | 0];
        const reach = k ? this.dive(k, guess, 0.1) : 99;
        setTimeout(() => {
          const wide = Math.abs(aim.z) > 3.6 || aim.y > 2.4;
          const saved = !wide && k && Math.abs(aim.z - reach) < (reach ? 1.25 : 0.9) && aim.y < (reach ? 1.9 : 2.1);
          const end = wide ? aim.clone().setX(58) : saved ? new THREE.Vector3(52.0, aim.y, aim.z) : aim.clone().setX(53.3);
          this.launch(this.ball.position.clone(), end, { duration: wide ? 0.6 : 0.4, height: 0.3 }).then(() => {
            if (saved) {
              this.launch(this.ball.position.clone(), new THREE.Vector3(46 + Math.random() * 2, BALL_R, aim.z + (Math.random() - 0.5) * 8), { lofted: true, duration: 0.9, height: 2.5 });
              res('saved');
            } else if (wide) {
              this.ball.position.y = BALL_R; res('miss');
            } else {
              gsap.to(this.ball.position, { y: BALL_R, duration: 0.5, ease: 'bounce.out' });
              res('goal');
            }
          });
        }, 200);
      }, 520);
    });
  }

  penaltyReset() {
    this.placeBall(41.5, 0);
    this.taker.target = new THREE.Vector3(38.6, 0, -1.1); this.taker.urgent = false;
    if (this.awayKeeper) {
      const k = this.awayKeeper;
      gsap.to(k.body.rotation, { z: 0, duration: 0.4 });
      gsap.to(k.body.position, { x: 0, y: 0, z: 0, duration: 0.4 });
    }
  }

  // ------------------------------------------------------------ animation
  // Every joint is computed as a target and then eased towards, so running, standing,
  // juggling, kicking and the keeper's crouch flow into each other with no snapping.
  pose(a, dt, t, speed, run, turn, toBall) {
    const stride = run * Math.min(0.3 + speed * 0.115, 1.02);          // hip swing, radians
    // step rate follows ground speed, so planted feet do not slide
    const step = 2 * 0.9 * FIGURE_SCALE * Math.sin(Math.max(stride, 0.25));
    a.phase += dt * (Math.PI * speed / step) * run;
    const s = Math.sin(a.phase), c = Math.cos(a.phase), breath = Math.sin(t * 1.7 + a.seed), sway = Math.sin(t * 0.6 + a.seed * 3);
    const sprint = smooth(speed, 3, 7);

    const J = (a.joints ||= { hip: [0, 0], knee: [0.06, 0.06], sh: [0, 0], shz: [-0.1, 0.1], el: [-0.3, -0.3], y: 0.93, lean: 0, twist: 0, tilt: 0, wide: 0.085, look: 0, nod: 0 });
    const still = 1 - run;
    const T = this._T ||= { hip: [0, 0], knee: [0, 0], sh: [0, 0], shz: [0, 0], el: [0, 0] };
    // legs: the free leg folds as it swings through, the planted leg stays long
    T.hip[0] = s * -stride - stride * 0.12 - still * 0.03 * sway; T.hip[1] = s * stride - stride * 0.12 + still * 0.03 * sway;
    T.knee[0] = 0.07 + stride * (0.28 + 1.5 * Math.max(0, -c) ** 1.4); T.knee[1] = 0.07 + stride * (0.28 + 1.5 * Math.max(0, c) ** 1.4);
    // arms: opposite the legs, elbows folding with pace
    T.sh[0] = s * stride * 0.85 + still * breath * 0.02; T.sh[1] = -s * stride * 0.85 - still * breath * 0.02;
    T.el[0] = T.el[1] = -0.38 - run * 0.65 - sprint * 0.55;
    T.shz[0] = -0.11 - run * 0.05; T.shz[1] = 0.11 + run * 0.05;
    let y = 0.93 - stride * 0.045 + Math.abs(c) * stride * 0.05 + breath * 0.003, lean = run * 0.07 + sprint * 0.16, wide = 0.085, rate = 22;

    if (this.juggler === a && !this.flight && this.mode !== 'penalty') { // keepy-uppies: the foot meets the ball on the beat
      const b = this.beat(t), tap = Math.exp(-((Math.min(b, 1 - b) / 0.13) ** 2));
      T.hip[1] = -0.2 - tap * 0.55; T.knee[1] = 0.45 - tap * 0.1;
      T.hip[0] = 0.03; T.knee[0] = 0.14;
      T.sh[0] = -0.25; T.sh[1] = 0.1; T.shz[0] = -0.55 - tap * 0.12; T.shz[1] = 0.5 + tap * 0.12;
      lean = 0.1; rate = 18;
    }
    if (a === this.awayKeeper && (this.mode === 'penalty' || this.mode === 'free')) { // ready: low, wide, hands out
      const bob = Math.sin(t * 5) * 0.012;
      T.hip[0] = T.hip[1] = -0.62; T.knee[0] = T.knee[1] = 0.95; y = 0.8 + bob; lean = 0.42; wide = 0.17;
      T.sh[0] = T.sh[1] = -0.7; T.shz[0] = -0.5; T.shz[1] = 0.5; T.el[0] = T.el[1] = -0.75; rate = 9;
    }
    if (a.cheer > 0) {                                                 // arms up after a goal
      a.cheer -= dt;
      T.sh[0] = T.sh[1] = -2.75 + Math.sin(t * 9 + a.seed) * 0.15; T.el[0] = T.el[1] = -0.25; rate = 9;
    }
    if (a.kick >= 0) {                                                 // back-swing, strike, follow-through
      a.kick += dt * 2.6;
      const k = a.kick, back = smooth(k, 0, 0.32), hit = smooth(k, 0.3, 0.62), end = smooth(k, 0.66, 1);
      T.hip[1] = mix(0.8 * back, -1.15 * a.kickPow, hit) * (1 - end);
      T.knee[1] = mix(1.35 * back, 0.08, hit); T.knee[0] = 0.25;
      T.sh[0] = mix(0.3, -0.95, hit) * (1 - end); T.shz[0] = -0.7 * (1 - end); T.sh[1] = 0.6 * hit * (1 - end);
      lean = mix(-0.1, 0.16, hit); rate = 34;
      if (k >= 1) a.kick = -1;
    }

    const e = damp(rate, dt), e2 = damp(7, dt);
    for (const i of [0, 1]) {
      a.legs[i].hip.rotation.x = J.hip[i] += (T.hip[i] - J.hip[i]) * e;
      a.legs[i].knee.rotation.x = J.knee[i] += (T.knee[i] - J.knee[i]) * e;
      a.legs[i].foot.rotation.x = THREE.MathUtils.clamp(-(J.hip[i] + J.knee[i]) * 0.75, -0.35, 0.45); // feet stay near flat, toes trail
      a.arms[i].sh.rotation.x = J.sh[i] += (T.sh[i] - J.sh[i]) * e;
      a.arms[i].sh.rotation.z = J.shz[i] += (T.shz[i] - J.shz[i]) * e2;
      a.arms[i].el.rotation.x = J.el[i] += (T.el[i] - J.el[i]) * e2;
    }
    J.wide += (wide - J.wide) * e2; a.legs[0].hip.position.x = -J.wide; a.legs[1].hip.position.x = J.wide;
    a.pelvis.position.y = J.y += (y - J.y) * e;
    a.pelvis.rotation.x = J.lean += (lean - J.lean) * e2;
    a.pelvis.rotation.z = J.tilt += (-turn * run * 0.16 - J.tilt) * e2;      // lean into turns
    a.pelvis.rotation.y = -s * stride * 0.14;
    a.chest.rotation.y = s * stride * 0.3 + still * sway * 0.04;             // shoulders counter the hips
    // heads stay on the ball, within what a neck allows
    let look = Math.atan2(Math.sin(toBall - a.heading), Math.cos(toBall - a.heading));
    look = Math.abs(look) > 2 ? 0 : THREE.MathUtils.clamp(look, -1.05, 1.05);
    a.head.rotation.y = (J.look += (look - J.look) * damp(6, dt)) - a.chest.rotation.y;
    const b = this.ball.position, near = Math.hypot(b.x - a.pos.x, b.z - a.pos.z);
    const nod = THREE.MathUtils.clamp(Math.atan2(1.95 - b.y, Math.max(near, 0.8)), -0.45, 0.6);
    a.head.rotation.x = (J.nod += (nod - J.nod) * damp(6, dt)) - J.lean * 0.7;
  }

  beat(t) { return (t * 1.25) % 1; } // keepy-uppy clock: 0 and 1 are touches

  // send every visible player's pose to the GPU before the frame is drawn
  sendPoses(renderer) { for (const a of this.agents) if (a.root.visible) a.send(renderer); }

  // ------------------------------------------------------------ frame
  update(dt) {
    this.time += dt;
    sculptWaiting(3);
    this.openPlay(dt);
    const t = this.time;
    const ball = this.ball.position;

    let n = 0;
    for (const a of this.agents) {
      // where do I want to be? (scratch vectors: nothing is allocated per agent per frame)
      const goal = this._goal;
      if (a.target) goal.copy(a.target);
      else if (a.team === 'ref') goal.set(THREE.MathUtils.clamp(ball.x - 7, -45, 45), 0, THREE.MathUtils.clamp(ball.z + 11, -30, 30));
      else {
        const wander = a.activeTarget ? 0.25 : 2.2;
        goal.set(a.home.x + Math.sin(t * 0.23 + a.seed) * wander, 0, a.home.z + Math.cos(t * 0.19 + a.seed * 1.7) * wander);
        // the whole side slides with the ball, except whoever is being looked at
        if (a.team === 'home' && !a.activeTarget && this.mode !== 'penalty') { goal.x += (ball.x - a.home.x) * 0.1; goal.z += (ball.z - a.home.z) * 0.08; }
        if (a.team === 'away') { goal.x += (ball.x - a.home.x) * 0.14; goal.z += (ball.z - a.home.z) * 0.14; } // press the ball
        if (a.keeper) { goal.x = a.home.x; goal.z = THREE.MathUtils.clamp(ball.z * 0.15, -2.8, 2.8); } // keepers shadow the ball along their line
      }
      const to = this._to.copy(goal).sub(a.pos).setY(0);
      const dist = to.length();
      const vmax = a.pace ? a.pace : a.activeTarget ? 4.6 : a.urgent ? 7.5 : a.mode === 'scripted' ? 3.2 : 2.4;
      const want = dist > 0.05 ? this._want.copy(to).multiplyScalar(Math.min(vmax, dist * 1.4) / dist) : this._want.set(0, 0, 0);
      if (a === this.driven) {
        want.copy(this.control);
        if ((a.pos.x > 50 && want.x > 0) || (a.pos.x < -50 && want.x < 0)) want.x = 0;
        if (Math.abs(a.pos.z) > 33 && want.z * a.pos.z > 0) want.z = 0;
      }
      a.vel.lerp(want, damp(a === this.driven ? 7 : a.urgent || a.pace ? 5 : 2.6, dt));
      a.pos.addScaledVector(a.vel, dt);
      const speed = a.vel.length();

      // heading: run direction when moving, otherwise watch the ball
      const run = smooth(speed, 0.35, 0.9);
      let face;
      const toBall = Math.atan2(ball.x - a.pos.x, ball.z - a.pos.z);
      if (a.faceX) face = a.faceX > 0 ? Math.PI / 2 : -Math.PI / 2;
      else if (a.kick < 0 && speed > 0.55) face = Math.atan2(a.vel.x, a.vel.z);
      else face = toBall;
      let turn = 0;
      if (a.kick < 0 || a.kick > 0.6) {
        turn = Math.atan2(Math.sin(face - a.heading), Math.cos(face - a.heading));
        a.heading += turn * damp(a === this.driven ? 11 : a.urgent ? 8 : 4.5, dt);
      }

      this.pose(a, dt, t, speed, run, turn, toBall);

      a.setDetail(this.st.camera.position.distanceTo(a.pos));
      a.root.position.copy(a.pos);
      a.root.rotation.y = a.heading;
      for (let k = 0; k < 5; k++) this.shadowAt.setXY(n++, a.pos.x, a.pos.z);

      // selection highlight
      if (a.team === 'home') {
        const act = a.activeTarget || 0, hov = this.hover === a ? 1 : 0;
        a.active += (act - a.active) * damp(5, dt);
        a.hover += (hov - a.hover) * damp(8, dt);
        a.shirt.emissiveIntensity = a.active * 0.1 + a.hover * 0.25;
      }
    }

    this.shadowAt.needsUpdate = true;

    // ball at feet: dribble touches, or keepy-uppies for the active player
    if (!this.flight && this.mode !== 'free') {
      if (this.juggler && this.mode !== 'penalty') {
        const j = this.juggler;
        const foot = this.footOf(j, 1, this._foot);
        const b = this.beat(t), h = 4 * b * (1 - b) * 0.95;                 // a real parabola between touches
        foot.y = BALL_R + 0.34 + h;
        this.ball.position.lerp(foot, damp(26, dt));
        this.ball.rotation.x -= dt * 6;
      } else if (this.owner) {
        const foot = this.footOf(this.owner, 1, this._foot);
        const prev = this._prev.copy(this.ball.position);
        foot.y = BALL_R;
        this.ball.position.lerp(foot, damp(9, dt));
        const mv = this._mv.copy(this.ball.position).sub(prev);
        if (mv.lengthSq() > 1e-6) this.ball.rotateOnWorldAxis(this._axis.crossVectors(UP, mv).normalize(), mv.length() / BALL_R);
      }
    }
  }
}
