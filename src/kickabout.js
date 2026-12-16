// Kickabout: the visitor takes over the captain for sixty seconds. Dribble, beat the
// press, shoot past the keeper. The rules live here; Match moves and draws everyone.
import * as THREE from 'three';
import { BALL_R } from './match.js';

const $ = (s) => document.querySelector(s);
const LENGTH = 60;
const START = { x: 6, z: 0 };
const clamp = THREE.MathUtils.clamp;

export function createKickabout({ stadium, audio, onEnd, bestScore }) {
  const keys = new Set(), stick = { x: 0, y: 0, id: null };
  let on = false, running = false, time = LENGTH, goals = 0, charge = -1, dead = 0, lost = 0, said = 0;
  const bv = new THREE.Vector3(), axis = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const move = new THREE.Vector3();
  let mine = true, shotZ = null, dived = false, loose = 0;

  const M = () => stadium.match, me = () => M().players[M().players.length - 1];
  const say = (text, kind = '') => {
    const el = $('#kaSay'); el.textContent = text; el.className = `pen-flash show ${kind}`;
    clearTimeout(said); said = setTimeout(() => el.classList.remove('show'), 1100);
  };
  const paint = () => { $('#kaGoals').textContent = goals; $('#kaTime').textContent = Math.max(0, Math.ceil(time)); $('#kaBest').textContent = Math.max(bestScore(), goals); };

  function kickOff() {
    const m = M(), a = me();
    a.pos.set(START.x, 0, START.z); a.vel.set(0, 0, 0); a.heading = Math.PI / 2;
    m.ball.position.set(START.x + 0.6, BALL_R, 0); bv.set(0, 0, 0);
    mine = true; shotZ = null; dived = false; charge = -1; lost = 1.6; // a moment to get going before anyone can tackle
    if (m.awayKeeper) { m.resetKeeper(); }
  }

  function start() {
    const m = M();
    on = true; running = true; time = LENGTH; goals = 0; dead = 0;
    m.startFreePlay(me());
    $('#kaEnd').classList.remove('show');
    kickOff(); paint();
    audio.whistle([0.5]);
    say('Go!', 'goal');
    stadium.director = follow;
  }
  function stop() {
    if (!on) return;
    on = running = false; keys.clear(); stick.x = stick.y = 0; charge = -1;
    stadium.director = null;
    M().endFreePlay();
  }
  function fullTime() {
    running = false; charge = -1;
    M().control.set(0, 0, 0);
    audio.whistle([0.25, 0.25, 0.7]);
    const was = bestScore();
    onEnd(goals);
    $('#kaResult').innerHTML = `${goals} <em>${goals === 1 ? 'goal' : 'goals'}</em>`;
    $('#kaNote').textContent = goals > was ? 'A new personal best.' : goals ? `Your best is ${Math.max(was, goals)}.` : 'The keeper had your number. Try shooting from closer in.';
    $('#kaEnd').classList.add('show');
    paint();
  }

  // chase camera: behind the striker, opening up towards the goal
  function follow(rig, dt) {
    const a = me(), b = M().ball.position, k = 1 - Math.exp(-dt * 3.2), portrait = innerWidth < innerHeight;
    const px = a.pos.x * 0.8 + b.x * 0.2;
    rig.pos.x += (clamp(px - (portrait ? 13 : 11), -44, 37) - rig.pos.x) * k;
    rig.pos.y += ((portrait ? 7.5 : 5.4) - rig.pos.y) * k;
    rig.pos.z += (a.pos.z * 0.82 - rig.pos.z) * k;
    rig.target.x += (px + 9 - rig.target.x) * k; rig.target.y += (0.9 - rig.target.y) * k; rig.target.z += (a.pos.z * 0.6 + b.z * 0.1 - rig.target.z) * k;
    rig.fov += (52 - rig.fov) * k; rig.drift = 0.15;
  }

  function shoot() {
    if (!running || dead > 0) return;
    const p = clamp(charge, 0.12, 1); charge = -1;
    const a = me(), b = M().ball.position;
    if (!mine) return;
    mine = false; lost = 0.45;
    M().kickAnim(a, 0.8 + p * 0.5);
    // aim where the run points, pulled towards the goal so a decent shot is on target
    const side = move.lengthSq() > 0.05 ? clamp(move.z * 3.3, -3.3, 3.3) : (Math.random() - 0.5) * 3;
    const tx = 52.6 - b.x, tz = side - b.z, d = Math.hypot(tx, tz);
    const v = 17 + p * 15;
    bv.set((tx / d) * v, 0, (tz / d) * v);
    const flight = d / v;
    bv.y = clamp((0.5 + p * p * 2.35 - BALL_R + 0.5 * 9.8 * flight * flight) / flight, 0.5, 12);
    shotZ = side; dived = false;
    audio.boom();
  }

  function scored(at) {
    goals++; dead = 1.9; running = true; mine = false;
    say('Goal!', 'goal'); audio.roar(); stadium.launchFireworks(4);
    stadium.netBulge = 0.9; stadium.netHit = at.clone(); stadium.rig.shake = 0.7;
    stadium.cheer(0.8);
    me().cheer = 1.8;
    paint();
  }

  // called once per frame, before Match moves the agents
  function update(dt) {
    if (!on) return;
    const m = M(), a = me(), b = m.ball.position;
    // ---- input: W/up runs at the goal, D/right runs to the right of the screen
    const ix = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0) + stick.y, iz = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0) + stick.x;
    move.set(ix, 0, iz); const len = move.length(); if (len > 1) move.divideScalar(len);
    if (!running || dead > 0) move.set(0, 0, 0);
    const sprint = keys.has('sprint') || stick.id !== null;
    m.control.copy(move).multiplyScalar(mine ? (sprint ? 7.4 : 5.4) : (sprint ? 8.2 : 6));
    if (charge >= 0) charge = Math.min(1, charge + dt * 1.15);
    $('#kaPower').style.transform = `scaleX(${Math.max(0, charge)})`;

    if (running) { time -= dt; if (time <= 0) { fullTime(); } $('#kaTime').textContent = Math.max(0, Math.ceil(time)); }
    if (dead > 0) { dead -= dt; if (dead <= 0 && running) kickOff(); }
    lost = Math.max(0, lost - dt);
    loose = mine || dead > 0 ? 0 : loose + dt;
    if (loose > 2.8 && running) kickOff(); // nobody is chasing that one

    // ---- ball: at the feet in touches, or free under gravity
    const px = b.x, pz = b.z;
    if (mine) {
      const speed = a.vel.length(), s = Math.sin(a.heading), c = Math.cos(a.heading);
      const lead = 0.5 + Math.min(speed * 0.1, 0.65) * (0.6 + 0.4 * Math.sin(a.phase * 2)), k = 1 - Math.exp(-dt * 11);
      b.x += (a.pos.x + s * lead + c * 0.1 - b.x) * k; b.z += (a.pos.z + c * lead - s * 0.1 - b.z) * k; b.y += (BALL_R - b.y) * k;
      bv.copy(a.vel);
    } else {
      bv.y -= 9.8 * dt; b.addScaledVector(bv, dt);
      if (b.y < BALL_R) { b.y = BALL_R; bv.y = Math.abs(bv.y) > 1.2 ? -bv.y * 0.55 : 0; const f = Math.exp(-dt * 0.9); bv.x *= f; bv.z *= f; }
      if (dead <= 0 && lost <= 0 && b.y < 1.1 && Math.hypot(b.x - a.pos.x, b.z - a.pos.z) < 0.95) { mine = true; shotZ = null; }
      if (Math.abs(b.z) > 35.5) { b.z = Math.sign(b.z) * 35.5; bv.z *= -0.5; }
      if (b.x < -54) { b.x = -54; bv.x *= -0.5; }
      const inGoal = Math.abs(b.z) < 3.6 && b.y < 2.4;
      if (b.x > 52.6 && px <= 52.6 && inGoal && dead <= 0) scored(b);
      else if (b.x > 52.6 && px <= 52.6 && dead <= 0) { say('Wide'); dead = 1.2; }
      if (b.x > 54.2 && Math.abs(b.z) < 3.8) { b.x = 54.2; bv.x *= -0.12; bv.z *= 0.3; }
      if (b.x > 57) { b.x = 57; bv.x *= -0.3; }
    }
    const dx = b.x - px, dz = b.z - pz, d = Math.hypot(dx, dz);
    if (d > 1e-4) m.ball.rotateOnWorldAxis(axis.set(dz, 0, -dx).normalize(), d / BALL_R);

    // ---- the press: the two nearest defenders close down, the rest hold their shape
    const foes = m.agents.filter((f) => f.team === 'away' && !f.keeper).sort((x, y) => x.pos.distanceToSquared(b) - y.pos.distanceToSquared(b));
    foes.forEach((f, i) => {
      if (i < 2 && dead <= 0) {
        f.target = (f.chase ||= new THREE.Vector3()).set(b.x + (i ? 4 : 0.2), 0, b.z * (i ? 0.75 : 1)); f.urgent = false; f.pace = 4.1 + Math.min(goals, 6) * 0.22;
        if (mine && lost <= 0 && f.pos.distanceTo(a.pos) < 1.15 && Math.hypot(f.pos.x - b.x, f.pos.z - b.z) < 0.85) {
          mine = false; lost = 2; dead = 1.15; m.kickAnim(f, 0.5); say('Tackled', 'saved');
          bv.set(-5 - Math.random() * 4, 2.2, (Math.random() - 0.5) * 9);
        }
      } else { f.target = null; f.pace = 0; }
    });

    // ---- the keeper narrows the angle, then dives
    const k = m.awayKeeper;
    if (k) {
      const coming = shotZ !== null && !mine && bv.x > 6 && b.x < 52;
      if (!dived) k.target = (k.chase ||= new THREE.Vector3()).set(51.6, 0, clamp(b.z * 0.16, -2, 2));
      if (coming && !dived && 52 - b.x < bv.x * 0.42) {
        dived = true;
        const t = (51.9 - b.x) / bv.x, at = b.z + bv.z * t, read = Math.random() < 0.6 ? at : at * -0.6;
        k.reach = k.pos.z + m.dive(k, clamp(read - k.pos.z, -2.5, 2.5), 0.02);
      }
      if (coming && dived && b.x + bv.x * dt >= 51.8 && Math.abs(b.z - k.reach) < 0.95 && b.y < 2) {
        say('Saved', 'saved'); audio.boom(); bv.set(-bv.x * 0.28, 3.4, bv.z * 0.4 + (Math.random() - 0.5) * 7); shotZ = null; lost = 0.3; // a rebound is fair game
        setTimeout(() => { if (on && dead <= 0) { m.resetKeeper(); dived = false; } }, 900);
      }
    }
  }

  // ------------------------------------------------------------ controls
  const MAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ShiftLeft: 'sprint', ShiftRight: 'sprint' };
  window.addEventListener('keydown', (e) => {
    if (!on || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey) return;
    if (MAP[e.code]) { keys.add(MAP[e.code]); e.preventDefault(); e.stopImmediatePropagation(); }
    if (e.code === 'Space' && !e.target.closest('button, a')) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && running && mine && dead <= 0) charge = 0; }
  }, true);
  window.addEventListener('keyup', (e) => {
    if (MAP[e.code]) keys.delete(MAP[e.code]);
    if (e.code === 'Space' && on && charge >= 0) shoot();
  });
  window.addEventListener('blur', () => { keys.clear(); charge = -1; });

  const pad = $('#kaPad'), knob = $('#kaKnob');
  const drag = (e) => {
    if (e.pointerId !== stick.id) return;
    const r = pad.getBoundingClientRect(), R = r.width / 2;
    let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    stick.x = x; stick.y = -y; knob.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`;
  };
  const drop = (e) => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerdown', (e) => { stick.id = e.pointerId; pad.setPointerCapture(e.pointerId); drag(e); });
  pad.addEventListener('pointermove', drag); pad.addEventListener('pointerup', drop); pad.addEventListener('pointercancel', drop);
  const btn = $('#kaShoot');
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); if (running && mine && dead <= 0) charge = 0; });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(n, () => { if (charge >= 0) shoot(); });
  $('#kaAgain').addEventListener('click', () => { if (on) start(); });

  return { start, stop, update, get on() { return on; } };
}
