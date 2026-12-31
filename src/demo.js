// The Move: plays a project as a passing move on the real pitch, like a broadcast replay.
// The 3D players pass and shoot; this file directs them and draws everything a gallery would
// add on top (pass trails, player rings, the pitchside monitor, captions) on one 2D canvas.
// Because the graphics are on a canvas, the same frame can be recorded to a video file.
import * as THREE from 'three';
import { squad, projectDoc } from './data.js';
import { moves } from './moves.js';

const $ = (s) => document.querySelector(s);
const INTRO = 3.8, STEP = 6.8, GOAL = 6.5, STEPS = 4;
const LIME = '#d4ff3a', SKY = '#62c8ff', RED = '#ff5a5f', INK = '#0a1220', SOFT = '#b9c4d4';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - (1 - clamp(t)) ** 3;
const part = (p, i, n, len = 1.6) => ease(p * (n + len) / len - i / len); // progress of item i of n
const font = (w, s) => `${w} ${s}px Archivo, Arial, sans-serif`;

// ------------------------------------------------------------ the monitor's pictures
// Each draws into a 100-wide box, h high; p runs 0..1 and t is seconds.
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
function text(c, s, x, y, size, { color = '#fff', weight = 600, align = 'left', max } = {}) {
  c.font = font(weight, size); c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle';
  c.fillText(s, x, y, max);
}
function wrap(c, s, width) {
  const out = ['']; for (const w of s.split(' ')) { const a = out.at(-1), b = a ? `${a} ${w}` : w; if (c.measureText(b).width > width && a) out.push(w); else out[out.length - 1] = b; } return out;
}
const PICTURES = {
  wave(c, h, p, t, { flag, text: label }) {
    const n = 64;
    for (let i = 0; i < n; i++) {
      const u = i / n, seen = u < p * 1.4, bad = u > flag[0] && u < flag[1];
      const a = (3 + 11 * Math.abs(Math.sin(i * 0.9) * Math.sin(i * 0.23 + 1))) * (0.75 + 0.25 * Math.sin(t * 5 + i));
      c.fillStyle = seen && bad ? RED : seen ? SKY : '#33425a'; c.fillRect(6 + u * 88, h * 0.42 - a, 0.85, a * 2);
    }
    if (p < 0.72) { c.fillStyle = LIME; c.fillRect(6 + Math.min(1, p * 1.4) * 88, h * 0.12, 0.5, h * 0.6); }
    const k = part(p, 3, 4); if (k > 0) { c.globalAlpha = k; c.strokeStyle = RED; c.lineWidth = 0.6; rr(c, 5 + flag[0] * 88, h * 0.12, (flag[1] - flag[0]) * 88 + 2, h * 0.6, 2); c.stroke(); text(c, label, 50, h * 0.87, 4.6, { color: '#ffb3b5', align: 'center' }); c.globalAlpha = 1; }
  },
  chat(c, h, p, t, lines) {
    const gap = h / (lines.length + 0.15);
    lines.forEach(([side, s], i) => {
      const k = part(p, i * 1.2, lines.length * 1.1); if (k <= 0) return;
      const mine = side === 'out'; c.font = font(600, 4.2); const L = wrap(c, s, 62), w = Math.max(...L.map((x) => c.measureText(x).width)) + 8, bh = L.length * 5.1 + 3.6, x = mine ? 95 - w : 5, y = gap * i + (gap - bh) / 2 + (1 - k) * 4 + 1;
      c.globalAlpha = k; c.fillStyle = mine ? '#1e78c8' : '#24324a'; rr(c, x, y, w, bh, 3); c.fill();
      L.forEach((l, j) => text(c, l, x + 4, y + 4.5 + j * 5.1, 4.2)); c.globalAlpha = 1;
    });
  },
  bars(c, h, p, t, { rows }) {
    const gap = h / rows.length;
    rows.forEach(([label, v, note], i) => {
      const k = part(p, i, rows.length), y = gap * (i + 0.5), hot = i === 0;
      text(c, label, 5, y - 3.6, 4.5, { max: 66 }); text(c, note, 95, y - 3.6, 4.5, { color: hot ? LIME : SOFT, align: 'right', weight: 800 });
      c.fillStyle = '#24324a'; rr(c, 5, y + 0.8, 90, 3.6, 1.8); c.fill(); if (k > 0.02) { c.fillStyle = hot ? LIME : SKY; rr(c, 5, y + 0.8, Math.max(3.6, 90 * v * k), 3.6, 1.8); c.fill(); }
    });
  },
  graph(c, h, p, t, { nodes, edges }) {
    const at = ([, x, y]) => [x * 100, 5 + y * (h - 10)];
    edges.forEach(([a, b], i) => {
      const k = part(p, i + 1, edges.length + 1); if (k <= 0) return; const [ax, ay] = at(nodes[a]), [bx, by] = at(nodes[b]);
      c.strokeStyle = nodes[a][3] && nodes[b][3] ? RED : SKY; c.globalAlpha = 0.75; c.lineWidth = 0.7; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k); c.stroke(); c.globalAlpha = 1;
      if (k === 1 || k > 0.98) { const u = (t * 0.6 + i * 0.37) % 1; c.fillStyle = '#fff'; c.beginPath(); c.arc(ax + (bx - ax) * u, ay + (by - ay) * u, 0.9, 0, 7); c.fill(); }
    });
    nodes.forEach((n, i) => {
      const k = part(p, i * 0.8, nodes.length); if (k <= 0) return; const [x, y] = at(n); c.font = font(700, 4.1); const w = c.measureText(n[0]).width + 6.5, X = clamp(x - w / 2, 1, 99 - w);
      c.globalAlpha = k; c.fillStyle = n[3] ? LIME : '#24324a'; rr(c, X, y - 4, w, 8, 4); c.fill(); c.strokeStyle = n[3] ? LIME : '#5f7899'; c.lineWidth = 0.4; c.stroke(); text(c, n[0], X + w / 2, y + 0.2, 4.1, { color: n[3] ? INK : '#fff', align: 'center', weight: 700 }); c.globalAlpha = 1;
    });
  },
  table(c, h, p, t, { head, rows, bad = [], fix }) {
    const rh = h / (rows.length + 1), cw = 90 / head.length;
    c.fillStyle = '#1e78c8'; rr(c, 5, 1, 90, rh - 2, 1.5); c.fill(); head.forEach((s, j) => text(c, s, 8 + j * cw, rh / 2, 4.4, { weight: 800 }));
    rows.forEach((r, i) => {
      const k = part(p, i, rows.length + 2), y = rh * (i + 1); if (k <= 0) return; c.globalAlpha = k;
      c.fillStyle = i % 2 ? '#1b2739' : '#212f45'; c.fillRect(5, y, 90, rh - 0.6);
      r.forEach((s, j) => {
        const key = `${i},${j}`, wrong = bad.includes(key), done = fix?.[key] && p > 0.62, on = p > 0.45;
        if (wrong && on) { c.strokeStyle = done ? LIME : RED; c.lineWidth = 0.7; rr(c, 6 + j * cw, y + 1, cw - 2, rh - 2.6, 1.5); c.stroke(); }
        text(c, done ? fix[key] : s, 8 + j * cw, y + rh / 2, 4.4, { color: wrong && on ? (done ? LIME : '#ffb3b5') : '#fff', max: cw - 5 });
      });
      c.globalAlpha = 1;
    });
  },
  gates(c, h, p, t, items) {
    const gap = h / items.length;
    items.forEach((s, i) => {
      const k = part(p, i, items.length), y = gap * (i + 0.5), last = i === items.length - 1; c.globalAlpha = 0.35 + 0.65 * k;
      if (i) { c.fillStyle = k > 0.5 ? LIME : '#33425a'; c.fillRect(9.6, y - gap + 3.4, 0.8, gap - 6.8); }
      c.fillStyle = k > 0.5 ? LIME : '#24324a'; c.beginPath(); c.arc(10, y, 3.4, 0, 7); c.fill();
      if (k > 0.5) { c.strokeStyle = INK; c.lineWidth = 0.9; c.beginPath(); c.moveTo(8.5, y); c.lineTo(9.7, y + 1.3); c.lineTo(11.7, y - 1.3); c.stroke(); }
      text(c, s, 17, y + 0.2, last ? 5.6 : 4.9, { weight: last ? 800 : 600, color: last && k > 0.5 ? LIME : '#fff', max: 78 }); c.globalAlpha = 1;
    });
  },
  cards(c, h, p, t, items) {
    items.forEach((s, i) => {
      const k = part(p, i, items.length); if (k <= 0) return; const w = 43.5, H = h / 2 - 3, x = 5 + (i % 2) * 46.5, y = 1.5 + (i >> 1) * (H + 3) + (1 - k) * 5;
      c.globalAlpha = k; c.fillStyle = '#212f45'; rr(c, x, y, w, H, 2.5); c.fill(); c.fillStyle = i === items.length - 1 ? LIME : SKY; rr(c, x, y, 1.4, H, 0.7); c.fill();
      text(c, String(i + 1), x + 5, y + H * 0.3, 4.6, { color: SOFT, weight: 800 }); text(c, s, x + 5, y + H * 0.68, 4.9, { weight: 700, max: w - 8 }); c.globalAlpha = 1;
    });
  },
  doc(c, h, p, t, { hot }) {
    c.fillStyle = '#eef2f7'; rr(c, 8, 1, 38, h - 2, 1.5); c.fill(); const n = 9, gap = (h - 8) / n, scan = p * 1.3;
    for (let i = 0; i < n; i++) {
      const y = 5 + i * gap, on = scan > i / n && hot.includes(i), w = 30 - ((i * 7) % 11); c.fillStyle = on ? '#8fb800' : '#a9b6c6'; c.fillRect(12, y, w, gap * 0.42);
      const j = hot.indexOf(i), k = j < 0 ? 0 : clamp((scan - i / n) * 5); if (k > 0) { const Y = (j + 0.5) * (h / hot.length); c.globalAlpha = k; c.strokeStyle = LIME; c.lineWidth = 0.5; c.beginPath(); c.moveTo(12 + w, y + 1); c.bezierCurveTo(50, y, 48, Y, 56, Y); c.stroke(); c.fillStyle = '#212f45'; rr(c, 56, Y - 5, 39, 10, 2); c.fill(); text(c, `Idea ${j + 1}`, 60, Y + 0.2, 4.8, { weight: 700 }); c.globalAlpha = 1; }
    }
    if (scan < 1) { c.fillStyle = SKY; c.fillRect(8, 2 + scan * (h - 4), 38, 0.8); }
  },
  sum(c, h, p, t, { rows }) {
    const total = rows.reduce((a, r) => a + r[1], 0), top = Math.max(total, rows.reduce((a, r) => a + Math.max(0, r[1]), 0)), gap = h / (rows.length + 1); let at = 0;
    [...rows, ['Total', total]].forEach(([s, v], i) => {
      const last = i === rows.length, k = part(p, i, rows.length + 1), y = gap * (i + 0.5), x0 = last ? 0 : at, W = 46; if (!last) at += v;
      text(c, s, 5, y, last ? 5 : 4.4, { weight: last ? 800 : 600, max: 32 }); if (k > 0.02) { c.fillStyle = last ? LIME : v < 0 ? RED : SKY; const a = 38 + (Math.min(x0, x0 + v) / top) * W, w = (Math.abs(v) / top) * W; rr(c, a, y - 2.4, Math.max(1, w * k), 4.8, 1); c.fill(); }
      text(c, `${last ? '' : v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * k)}`, 95, y, last ? 5.6 : 4.6, { align: 'right', weight: 800, color: last ? LIME : '#fff' });
    });
  },
  chart(c, h, p, t, { up, fan, week }) {
    const f = (u) => h * (0.62 - up * u * 0.7) + (week ? 5 * Math.sin(u * 44) : 3.4 * Math.sin(u * 19) + 2.2 * Math.sin(u * 41 + 1)), split = 0.62, X = (u) => 6 + u * 88, end = clamp(p * 1.35);
    c.strokeStyle = '#2b3a52'; c.lineWidth = 0.3; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(6, (h * i) / 5); c.lineTo(94, (h * i) / 5); c.stroke(); }
    const line = (a, b, g) => { c.beginPath(); for (let u = a; u <= b; u += 0.008) c.lineTo(X(u), g(u)); c.stroke(); };
    c.strokeStyle = '#fff'; c.lineWidth = 0.9; line(0, Math.min(end, split), f);
    if (end > split) {
      const w = (u) => (u - split) * h * (fan ? 0.75 : 0.42); c.fillStyle = 'rgba(98,200,255,.24)'; c.beginPath(); for (let u = split; u <= end; u += 0.01) c.lineTo(X(u), f(u) - w(u)); for (let u = end; u >= split; u -= 0.01) c.lineTo(X(u), f(u) + w(u)); c.fill();
      if (fan) { c.strokeStyle = 'rgba(98,200,255,.4)'; c.lineWidth = 0.35; for (let k = -4; k <= 4; k++) line(split, end, (u) => f(u) + w(u) * 0.22 * k + (u - split) * 5 * Math.sin(u * 60 + k * 2)); }
      c.strokeStyle = LIME; c.lineWidth = 1.1; line(split, end, f); c.strokeStyle = SOFT; c.lineWidth = 0.4; c.setLineDash([1.5, 1.5]); c.beginPath(); c.moveTo(X(split), 2); c.lineTo(X(split), h - 2); c.stroke(); c.setLineDash([]);
      text(c, 'forecast', X(split) + 2, h - 4, 4, { color: LIME, weight: 700 });
    }
    text(c, 'known', X(split) - 2, h - 4, 4, { color: SOFT, align: 'right' });
  },
};

export function createDemo({ stadium, audio, frame, mobile, reduced, onGoal }) {
  const cv = $('#moveCanvas'), c = cv.getContext('2d'), bar = $('#moveBar'), end = $('#moveEnd'), live = $('#moveLive'), segs = $('#moveSegs');
  segs.innerHTML = '<i><b></b></i>'.repeat(STEPS + 2);
  let run = 0, p = null, move = null, self = 0, path = [], phase = -1, clock = 0, total = 0, playing = false, last = 0, raf = 0, homeWas = null, rec = null, near = null;
  const at = (i) => stadium.players[i].pos;
  const span = () => (phase === 0 ? INTRO : phase <= STEPS ? STEP : GOAL);
  const chain = () => [p.no === squad[0].no ? 3 : 0, ...path, self];

  function shot(i, home) {
    const [x, z] = home || squad[i].at, side = z > 0 ? -1 : 1;
    return frame([x - 11, 5.2, z + side * 7.5], [x + (mobile ? 0 : 1.5), 1.5, z], 'left', 0.24);
  }
  const fly = (s, fov, duration, orbit = 0.02, lift) => stadium?.flyTo({ ...s, fov, orbit: reduced ? 0 : orbit, duration: reduced ? 0.05 : duration, lift });
  function speak(s) {
    window.speechSynthesis?.cancel();
    if (!audio.on || !window.speechSynthesis || rec) return;
    const u = new SpeechSynthesisUtterance(s); u.lang = 'en-GB'; u.rate = 1.05; window.speechSynthesis.speak(u);
  }
  const advance = () => { if (!stadium) return; const a = stadium.players[self]; if (a.pos.distanceTo(near) > 2) { a.target = near.clone(); a.urgent = true; } };

  function enter(k) {
    phase = k; clock = 0; const id = run;
    if (k > STEPS + 1) { finish(); return; }
    if (k === 0) {
      live.textContent = `${p.title}. ${p.tagline}`; speak(`Number ${p.no}. ${p.title}. ${p.tagline}`);
      if (stadium) { stadium.giveBall(chain()[0]); advance(); fly(frame([-52, 11, 17], [-26, 2, 0], 'center'), 48, 2.4, 0.02, Math.abs(stadium.rig.pos.x) > 100 || Math.abs(stadium.rig.pos.z) > 85 ? undefined : 3); stadium.drawScreen('player', p); }
    } else if (k <= STEPS) {
      const [title, say] = move.steps[k - 1]; live.textContent = `Step ${k} of ${STEPS}: ${title}. ${say}`; speak(`${title}. ${say}`);
      if (stadium) { stadium.passTo(path[k - 1]).then(() => { if (id === run) advance(); }); advance(); fly(shot(path[k - 1]), 44, 2.1, 0.02, 3); }
    } else {
      live.textContent = `Goal: ${move.goal[0]} ${move.goal[1]}.`; speak(`${move.goal[0]}. ${move.goal[1]}.`);
      if (!stadium) { scored(); return; }
      const m = stadium.match, a = stadium.players[self]; if (a.pos.distanceTo(near) > 3) a.pos.copy(near);
      fly({ pos: [22, 7.5, near.z > 0 ? -15 : 15], target: [47, mobile ? 0 : 1.6, 0] }, 46, 1.7, 0, 3);
      stadium.passTo(self).then(() => { if (id !== run) return; return m.shootGoal(a).then((hit) => { if (id !== run) return; stadium.celebrateGoal(hit, { big: move.goal[0], small: move.goal[1] }); stadium.launchFireworks(10); audio.roar(); scored(); }); });
    }
  }
  let goalAt = -1;
  function scored() { goalAt = clock; }

  // ------------------------------------------------------------ graphics
  let W = 0, H = 0, D = 1;
  function size() { W = innerWidth; H = innerHeight; D = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2); cv.width = W * D; cv.height = H * D; }
  const v = new THREE.Vector3();
  const spot = (x, y, z) => { const q = stadium.project(v.set(x, y, z)); return q.behind ? null : [q.x, q.y]; };
  function trail(a, b, k, color, width) {
    c.beginPath(); let open = false; const n = 26;
    for (let i = 0; i <= n * k; i++) { const u = i / n, q = spot(a.x + (b.x - a.x) * u, 0.1, a.z + (b.z - a.z) * u); if (!q) { open = false; continue; } if (open) c.lineTo(...q); else c.moveTo(...q); open = true; }
    c.strokeStyle = color; c.lineWidth = width; c.stroke();
  }
  function ring(pos, r, k) { c.beginPath(); let n = 0; for (let i = 0; i <= 40 * k; i++) { const a = (i / 40) * 6.2832 - 1.2, q = spot(pos.x + Math.cos(a) * r, 0.06, pos.z + Math.sin(a) * r); if (q) { if (n++) c.lineTo(...q); else c.moveTo(...q); } } c.stroke(); }
  function telestrate() {
    const way = chain(), upto = Math.min(phase, STEPS + 1); c.lineCap = 'round';
    for (let i = 1; i <= upto; i++) { const now = i === phase, k = now ? ease(clock / 1.1) : 1, a = at(way[i - 1]), b = at(way[i]); trail(a, b, k, 'rgba(6,12,24,.55)', 9); trail(a, b, k, now ? LIME : 'rgba(98,200,255,.6)', now ? 4.5 : 3); }
    if (phase < 1 || phase > STEPS) return;
    const a = at(way[phase]), k = ease((clock - 0.7) / 0.8); if (k <= 0) return; c.strokeStyle = LIME; c.lineWidth = 4; ring(a, 1.35, k);
    const q = spot(a.x, 2.75, a.z); if (!q) return; c.globalAlpha = k; c.font = font(800, 17); const w = c.measureText(`Pass ${phase}`).width + 24; c.fillStyle = LIME; rr(c, q[0] - w / 2, q[1] - 32, w, 30, 15); c.fill(); text(c, `Pass ${phase}`, q[0], q[1] - 16, 17, { color: INK, align: 'center', weight: 800 }); c.globalAlpha = 1;
  }
  function monitor() {
    const [title, say, kind, data] = move.steps[phase - 1], k = ease((clock - 0.5) / 0.6) * ease((STEP - clock) / 0.3 + 0.2); if (k <= 0) return;
    const w = mobile ? Math.min(W - 24, 560) : clamp(W * 0.42, 380, 640), u = w / 100, ph = Math.min(50, (H * (mobile ? 0.27 : 0.42)) / u), x = mobile ? (W - w) / 2 : W - w - Math.max(24, W * 0.035);
    const fs = clamp(w * 0.036, 15, 22); c.font = font(500, fs); const L = wrap(c, say, w - 36), foot = 30 + fs * 1.5 + L.length * fs * 1.38 + 12, h = 34 + ph * u + 16 + foot, y = mobile ? H - h - 92 : (H - h) / 2 - 24;
    c.save(); c.globalAlpha = k; c.translate(reduced ? 0 : (1 - k) * 40, 0);
    c.fillStyle = 'rgba(8,14,26,.94)'; rr(c, x, y, w, h, 14); c.fill(); c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 1; c.stroke();
    text(c, `${p.title}  ·  ${phase} of ${STEPS}`, x + 18, y + 20, 13, { color: SKY, weight: 700, max: w * 0.6 }); text(c, 'Made-up example', x + w - 18, y + 20, 12, { color: '#9fb0c6', align: 'right', weight: 500 });
    c.save(); c.translate(x, y + 36); c.scale(u, u); PICTURES[kind](c, ph, clamp((clock - 1) / (STEP - 2.6)), reduced ? 0 : total, data); c.restore(); c.globalAlpha = k;
    const ty = y + 34 + ph * u + 16; c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x + 18, ty - 4, w - 36, 1); text(c, title, x + 18, ty + 20, fs * 1.4, { weight: 800, max: w - 36 }); L.forEach((l, i) => text(c, l, x + 18, ty + 26 + fs * 1.5 + i * fs * 1.38, fs, { color: '#dbe3ee', weight: 500 }));
    c.restore();
  }
  function big(a, b, small, k, color) {
    const s = Math.min(W * 0.13, H * 0.2, 150), y = H * (mobile ? 0.66 : 0.68); c.globalAlpha = k; const g = c.createLinearGradient(0, y - s * 1.6, 0, H); g.addColorStop(0, 'rgba(4,8,16,0)'); g.addColorStop(0.5, 'rgba(4,8,16,.8)'); g.addColorStop(1, 'rgba(4,8,16,.92)'); c.fillStyle = g; c.fillRect(0, y - s * 1.6, W, H);
    const x = Math.max(20, W * 0.05) - (reduced ? 0 : (1 - k) * 60); text(c, small, x, y - s * 0.72, clamp(W * 0.014, 14, 20), { color, weight: 700, max: W * 0.9 }); text(c, a, x, y, s, { weight: 900, max: W * 0.9 });
    const fs = clamp(W * 0.02, 17, 28); c.font = font(500, fs); wrap(c, b, Math.min(W * 0.88, 900)).forEach((l, i) => text(c, l, x, y + s * 0.72 + i * fs * 1.35, fs, { color: '#dbe3ee', weight: 500 })); c.globalAlpha = 1;
  }
  function draw() {
    if (cv.width !== Math.floor(innerWidth * D) || cv.height !== Math.floor(innerHeight * D)) size();
    c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); if (!stadium) { c.fillStyle = '#07101f'; c.fillRect(0, 0, W, H); }
    if (stadium && phase > 0) telestrate();
    if (phase === 0) big(p.title, p.tagline, `The Move  ·  No. ${p.no}, ${p.posName}`, ease(clock / 0.7) * ease((INTRO - clock) / 0.4), LIME);
    else if (phase <= STEPS) monitor();
    else if (goalAt >= 0) big(move.goal[0], move.goal[1], `Goal  ·  ${p.title}`, ease((clock - goalAt) / 0.5), LIME);
    if (rec) text(c, `Swayam Panchal  ·  ${location.host}`, 20, 26, 14, { color: 'rgba(255,255,255,.85)', weight: 700 });
  }

  // ------------------------------------------------------------ recording
  const kind = () => ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => window.MediaRecorder?.isTypeSupported(m));
  function record() {
    const type = kind(), src = stadium?.renderer.domElement, k = Math.min(1, 1600 / Math.max(innerWidth, innerHeight) / D) * D, out = document.createElement('canvas'); out.width = Math.round(innerWidth * k / 2) * 2; out.height = Math.round(innerHeight * k / 2) * 2;
    const stream = out.captureStream(30), sound = audio.stream?.(); if (sound) stream.addTrack(sound.getAudioTracks()[0]);
    const r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8e6 }), bits = [], title = p.title; r.ondataavailable = (e) => e.data.size && bits.push(e.data);
    rec = { r, x: out.getContext('2d'), out, src, keep: false };
    const mine = rec; r.onstop = () => { stream.getTracks().forEach((t) => t.stop()); if (!mine.keep) return; const a = document.createElement('a'), url = URL.createObjectURL(new Blob(bits, { type })); a.href = url; a.download = `${title.replace(/[^\w]+/g, '-').toLowerCase()}-the-move.${type.includes('mp4') ? 'mp4' : 'webm'}`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); live.textContent = 'Video saved.'; };
    r.start(1000);
  }
  function stopRecording(keep) { if (!rec) return; const r = rec; rec = null; r.keep = keep; r.r.stop(); document.body.classList.remove('move-rec'); }
  // called straight after the stadium has drawn, while its canvas can still be read
  function tick(now = performance.now()) {
    if (!p) return;
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (playing) { clock += dt; total += dt; }
    if (phase <= STEPS + 1) { draw(); [...segs.children].forEach((s, i) => { s.firstChild.style.transform = `scaleX(${i < phase ? 1 : i > phase ? 0 : clamp(clock / span())})`; }); }
    if (rec) { if (rec.src) rec.x.drawImage(rec.src, 0, 0, rec.out.width, rec.out.height); rec.x.drawImage(cv, 0, 0, rec.out.width, rec.out.height); }
    if (playing && clock >= span() && !(phase === STEPS + 1 && (goalAt < 0 || clock < goalAt + 3.6) && clock < 11)) enter(phase + 1);
  }
  const loop = (t) => { raf = requestAnimationFrame(loop); tick(t); };

  function setPlaying(on) { playing = on; $('#movePause').textContent = on ? 'Pause' : 'Play'; if (!on) window.speechSynthesis?.cancel(); }
  function finish() {
    const saved = !!rec; stopRecording(true); setPlaying(false); c.clearRect(0, 0, cv.width, cv.height); bar.hidden = true;
    const i = squad.indexOf(p), next = squad[(i + 1) % squad.length], doc = projectDoc(p.title);
    end.innerHTML = `<p class="mono">Full time · ${saved ? 'your video has been saved' : p.title}</p><h2>${move.goal[0]} <span>${move.goal[1]}</span></h2>
      <div class="move-links"><a class="btn btn-primary" href="#/move/${next.no}" data-link>Next: ${next.title} <span>▶</span></a>${p.live ? `<a class="btn btn-ghost" href="${p.live}" target="_blank" rel="noopener">Live demo <span>↗</span></a>` : ''}<a class="btn btn-ghost" href="${p.repo}" target="_blank" rel="noopener">Code <span>↗</span></a>${doc ? `<a class="btn btn-ghost" href="${doc}" target="_blank" rel="noopener" data-doc>Read doc <span>↗</span></a>` : ''}
      <button type="button" class="btn btn-ghost" data-move="again">Watch again</button>${kind() ? '<button type="button" class="btn btn-ghost" data-move="save">Save as video</button>' : ''}<a class="btn btn-ghost" href="#/squad/${p.no}" data-link>Player card</a></div>`;
    end.hidden = false; end.querySelector('a').focus({ preventScroll: true }); onGoal(p);
  }
  function reset() {
    run++; window.speechSynthesis?.cancel(); goalAt = -1;
    if (homeWas) { const a = stadium.players[self]; a.home.copy(homeWas); a.target = null; a.urgent = false; homeWas = null; }
  }
  function start(i, saving = false) {
    stopRecording(false); reset(); p = squad[i]; move = moves[p.no]; self = i; total = 0; end.hidden = true; bar.hidden = false; cv.hidden = false; size();
    path = [2, 5, 7, 8, 6].filter((k) => k !== i).slice(0, STEPS).sort((a, b) => squad[a].at[0] - squad[b].at[0]);
    if (stadium) { const a = stadium.players[i]; homeWas = a.home.clone(); near = new THREE.Vector3(34, 0, squad[path.at(-1)].at[1] > 0 ? -5 : 5); a.home.copy(near); stadium.onFrame = tick; }
    else { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
    $('#moveTitle').textContent = p.title; last = performance.now(); setPlaying(true);
    if (saving) { document.body.classList.add('move-rec'); record(); }
    enter(0);
  }
  function stop() {
    if (!p) return; stopRecording(false); reset(); p = null; phase = -1; setPlaying(false); cancelAnimationFrame(raf); if (stadium) stadium.onFrame = null;
    c.clearRect(0, 0, cv.width, cv.height); cv.hidden = bar.hidden = end.hidden = true;
  }
  const next = () => { if (p && phase <= STEPS && !rec) enter(phase + 1); };
  $('#movePause').addEventListener('click', () => setPlaying(!playing));
  $('#moveNext').addEventListener('click', next);
  end.addEventListener('click', (e) => { const b = e.target.closest('[data-move]'); if (b) start(self, b.dataset.move === 'save'); });
  return { start, stop, next, toggle: () => { if (phase <= STEPS + 1) setPlaying(!playing); }, get on() { return !!p; } };
}
