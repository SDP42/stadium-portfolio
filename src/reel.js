// Highlights: a hands-free tour of the Starting XI that ends with the goal.
// Spoken commentary uses the browser's own voice, and only while stadium sound is on.
import { squad } from './data.js';

const $ = (s) => document.querySelector(s);
const HOLD = 7500; // ms on each player, counted from when the camera sets off

export function createReel({ audio, onFinish }) {
  const bar = $('#reel'), fill = $('#reelFill');
  const stops = squad.map((p) => ({ href: `#/squad/${p.no}`, p }));
  let i = -1, playing = false, elapsed = 0, last = 0, raf = 0;

  const hush = () => window.speechSynthesis?.cancel();
  function speak(p) {
    hush();
    if (!audio.on || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(`Number ${p.no}. ${p.title}. ${p.tagline}`);
    u.lang = 'en-GB'; u.rate = 1.05;
    window.speechSynthesis.speak(u);
  }

  function show(k) {
    i = k; elapsed = 0; last = performance.now();
    fill.style.transform = 'scaleX(0)';
    $('#reelText').textContent = `${i + 1}/${squad.length} · ${stops[i].p.title}`;
    location.replace(stops[i].href); // no history entry per stop: Back leaves the reel
    speak(stops[i].p);
  }
  function next() {
    if (i + 1 < stops.length) { show(i + 1); return; }
    stop();
    location.hash = '#/goal';
    onFinish();
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (playing && !document.hidden) elapsed += Math.min(now - last, 250);
    last = now;
    fill.style.transform = `scaleX(${Math.min(1, elapsed / HOLD)})`;
    if (elapsed >= HOLD) next();
  }
  function setPlaying(on) {
    playing = on;
    $('#reelPause').textContent = on ? 'Pause' : 'Play';
    if (!on) hush();
  }
  function start() {
    cancelAnimationFrame(raf);
    document.body.classList.add('reel-on');
    bar.hidden = false;
    setPlaying(true);
    show(0);
    raf = requestAnimationFrame(tick);
  }
  function stop() {
    if (i < 0) return;
    cancelAnimationFrame(raf);
    i = -1;
    setPlaying(false);
    document.body.classList.remove('reel-on');
    bar.hidden = true;
  }

  $('#reelPause').addEventListener('click', () => setPlaying(!playing));
  $('#reelNext').addEventListener('click', next);
  $('#reelExit').addEventListener('click', stop);
  // going anywhere else by hand ends the reel
  window.addEventListener('hashchange', () => { if (i >= 0 && location.hash !== stops[i].href) stop(); });

  return { start, stop, get on() { return i >= 0; } };
}
