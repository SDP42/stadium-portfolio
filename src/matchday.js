// Matchday extras for the stadium view: broadcast cameras that follow play, podium
// photos on the big screens, and a souvenir photo with the visitor's name on it.
import { wins } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// Each camera eases the rig towards a pose worked out from the ball: [position, target, fov]
const CAMERAS = {
  tv: (b) => [[b.x * 0.35, 25, 59], [b.x * 0.75, 0, b.z * 0.5 - 2], 34],
  seat: (b) => [[-30, 12.5, 59], [b.x * 0.6, 1, b.z * 0.6], 50],
  goal: (b) => [[60, 4.2, 9], [b.x * 0.5 + 8, 1, b.z * 0.6], 46],
  drone: (b, t) => [[b.x * 0.5 + Math.cos(t * 0.12) * 46, 34, b.z * 0.4 + Math.sin(t * 0.12) * 34], [b.x * 0.7, 0, b.z * 0.7], 50],
  ball: (b, t) => [[b.x + Math.cos(t * 0.1) * 11, 4.2, b.z + Math.sin(t * 0.1) * 11], [b.x, 0.8, b.z], 46],
};

export function createMatchday({ stadium, scout, inStadium, reduced }) {
  // ---------------------------------------------------------------- cameras
  const buttons = $$('#camRow [data-cam]');
  const mark = (name) => buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cam === name)));
  function stopCamera() { if (stadium && stadium.director?.tag === 'cam') stadium.director = null; mark('wide'); }
  function startCamera(name) {
    const pose = CAMERAS[name], ball = { x: 0, z: 0, first: true };
    let t = 0, speed = reduced ? 8 : 0;
    const direct = (rig, dt) => {
      const b = stadium.ball.position, k = ball.first ? 1 : ease(1.6, dt);
      ball.x += (b.x - ball.x) * k; ball.z += (b.z - ball.z) * k; ball.first = false;
      if (!reduced) { t += dt; speed = Math.min(2.2, speed + dt * 1.6); } // ease off the mark, then settle in
      const [p, q, f] = pose(ball, t), e = ease(speed, dt);
      rig.pos.x += (p[0] - rig.pos.x) * e; rig.pos.y += (p[1] - rig.pos.y) * e; rig.pos.z += (p[2] - rig.pos.z) * e;
      rig.target.x += (q[0] - rig.target.x) * e; rig.target.y += (q[1] - rig.target.y) * e; rig.target.z += (q[2] - rig.target.z) * e;
      rig.fov += (f - rig.fov) * e; rig.drift = 0.3;
    };
    direct.tag = 'cam';
    stadium.flight?.kill(); stadium.flight = null; stadium.rig.orbit = 0;
    stadium.director = direct;
    mark(name);
    scout.award('director');
  }

  // ---------------------------------------------------------------- big screens
  let slide = -1;
  const pics = {};
  setInterval(() => {
    if (!stadium || document.hidden || !inStadium()) { slide = -1; return; }
    slide = (slide + 1) % (wins.length + 1);
    if (slide === wins.length) { stadium.drawScreen('board'); return; }
    const w = wins[slide], img = (pics[w.id] ||= Object.assign(new Image(), { src: `/wins/${w.id}.webp` }));
    const put = () => { if (inStadium()) stadium.drawScreen('photo', { img, ...w }); };
    if (img.complete && img.naturalWidth) put(); else img.onload = put;
  }, 5200);

  // ---------------------------------------------------------------- souvenir photo
  const dlg = $('#photoBox'), out = $('#photoOut'), nameIn = $('#photoName');
  let shot = null, file = null;
  function compose() {
    const W = 1600, H = 1000, x = out.getContext('2d');
    out.width = W; out.height = H;
    const k = Math.max(W / shot.width, H / shot.height), w = shot.width * k, h = shot.height * k;
    x.drawImage(shot, (W - w) / 2, (H - h) / 2, w, h);
    const g = x.createLinearGradient(0, H * 0.5, 0, H); g.addColorStop(0, 'rgba(5,8,13,0)'); g.addColorStop(1, 'rgba(5,8,13,.94)');
    x.fillStyle = g; x.fillRect(0, H * 0.5, W, H * 0.5);
    const name = (nameIn.value.trim() || 'You').toUpperCase();
    x.fillStyle = '#d4ff3a'; x.beginPath(); x.arc(110, H - 130, 50, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#05080d'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 38px Archivo, Arial, sans-serif'; x.fillText('SP', 110, H - 128);
    x.textAlign = 'left'; x.fillStyle = '#ffffff';
    let size = 104; do { x.font = `900 ${size}px Archivo, Arial, sans-serif`; size -= 4; } while (x.measureText(name).width > W - 290 && size > 34);
    x.fillText(name, 196, H - 158);
    x.fillStyle = '#62c8ff'; x.font = '700 34px Archivo, Arial, sans-serif';
    x.fillText(`at SDP42 FC, ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, 198, H - 82);
    x.textAlign = 'right'; x.fillStyle = '#c9d2e0'; x.font = '500 26px Archivo, Arial, sans-serif'; x.fillText(location.host, W - 56, H - 80);
    out.toBlob((b) => { file = b && new File([b], 'sdp42fc-matchday.jpg', { type: 'image/jpeg' }); $('#photoShare').hidden = !(file && navigator.canShare?.({ files: [file] })); }, 'image/jpeg', 0.92);
  }
  function openPhoto() {
    if (!stadium) return;
    shot = stadium.snapshot();
    compose();
    dlg.showModal(); nameIn.focus();
    scout.award('photo');
  }
  $('#photoBtn').addEventListener('click', openPhoto);
  nameIn.addEventListener('input', compose);
  $('#photoForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!file) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  $('#photoShare').addEventListener('click', () => { navigator.share({ files: [file], title: 'Matchday at SDP42 FC' }).catch(() => {}); });
  $('#photoClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  buttons.forEach((b) => b.addEventListener('click', () => {
    if (!stadium) return;
    if (b.dataset.cam === 'wide') { stopCamera(); stadium.flyTo(stadium.wideShot); } else startCamera(b.dataset.cam);
  }));
  mark('wide');
  return { stopCamera };
}
