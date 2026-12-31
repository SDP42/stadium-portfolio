import './style.css';
import './desk.css';
import { inject } from '@vercel/analytics';
import * as THREE from 'three';
import gsap from 'gsap';
import { Stadium } from './scene.js';
import { StadiumAudio } from './audio.js';
import { Scout, BADGES, LEVELS, toast } from './game.js';
import { visitor } from './visitor.js';
import { createDesk, createTickets, starButton } from './desk.js';
import { createTrophies, honourLine } from './trophies.js';
import { createKickabout } from './kickabout.js';
import { createMatchday } from './matchday.js';
import { createReel } from './reel.js';
import { createDemo } from './demo.js';
import { allProjects, slugOf, profile, squad, bench, skills, education, honours, roles, interests, projectDoc } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const mobile = matchMedia('(max-width: 820px)').matches || matchMedia('(pointer: coarse)').matches;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const byNo = Object.fromEntries(squad.map((p, i) => [p.no, i]));

// ------------------------------------------------------------ static content
function fillContent() {
  const cap = squad.find((p) => p.captain);
  $('#lineup').insertAdjacentHTML('beforebegin', `
    <a class="captain-pick" href="#/squad/${cap.no}" data-link data-hover-player="${byNo[cap.no]}">
      <span class="cp-badge mono">C · PLAYER OF THE MATCH</span>
      <b>${cap.title}</b><small>${cap.tagline} ${cap.subtitle}.</small>
      <span class="cp-stats">${cap.numbers.map(([v, l]) => `<i><b>${v}</b>${l}</i>`).join('')}</span>
      <span class="cp-go mono">Watch the captain →</span>
    </a>`);
  $('#lineup').innerHTML = squad.map((p) => `
    <li class="${p.captain ? 'is-captain' : ''}"><a href="#/squad/${p.no}" data-link data-hover-player="${byNo[p.no]}">
      <span class="ln-no">${p.no}</span>
      <span class="ln-main"><b>${p.title}${p.captain ? ' <em class="armband">C</em>' : ''}</b><small>${p.tagline}</small></span>
      <span class="ln-pos mono">${p.pos}</span>
    </a></li>`).join('');

  $('#formationDots').innerHTML = squad.map((p) =>
    `<a href="#/squad/${p.no}" data-link style="--x:${(p.at[0] + 52.5) / 105};--y:${(p.at[1] + 34) / 68}" aria-label="#${p.no} ${p.title}"><span>${p.no}</span></a>`
  ).join('') + '<i class="f-goal"></i><i class="f-mid"></i>';

  $('#stats').innerHTML = [['9.75', 'CGPA / 10'], ['5×', 'Hackathon wins'], ['4×', 'Ideathon podiums'], [`${profile.repos}`, 'Public repos']]
    .map(([v, l]) => `<div class="stat"><b data-count="${v}">${v}</b><span class="mono">${l}</span></div>`).join('');
  $('#skills').innerHTML = skills.map((s, i) => `
    <div class="skill" style="--i:${i}"><h4 class="mono">${s.k}</h4><div class="chips">${s.v.map((x) => `<span>${x}</span>`).join('')}</div></div>`).join('');

  $('#eduList').innerHTML = education.map((e) => `
    <li><div class="edu-score"><b>${e.score}</b><span class="mono">${e.unit}</span></div>
      <div><span class="mono small">${e.years}</span><h4>${e.school}</h4><p>${e.detail}</p></div></li>`).join('');

  $('#honoursList').innerHTML = honours.map((h) => `
    <div class="honour"><b>${h.big}</b><h4>${h.label}</h4><p>${h.note}</p></div>`).join('');
  $('#rolesList').innerHTML = roles.map((r) => `
    <li><span class="mono small">${r.when}</span><h4>${r.title} <em>· ${r.org}</em></h4><p>${r.text}</p></li>`).join('');
  $('#interestList').innerHTML = interests.map((x) => `<span>${x}</span>`).join('');

  $('#benchList').innerHTML = bench.map((b, i) => {
    const doc = projectDoc(b.title);
    const go = b.repo
      ? `<a class="sub-go mono" href="${b.repo}" target="_blank" rel="noopener">${b.linkLabel || 'Repo'} ↗</a>`
      : '<span class="sub-go mono">Private</span>';
    const slug = slugOf(b.title);
    return `<article class="sub" id="bench-${slug}" tabindex="-1">
      <span class="sub-no mono">${String(12 + i).padStart(2, '0')}</span>
      <div class="sub-body">
        <div class="sub-top"><h4>${b.title}</h4>${starButton({ slug, title: b.title })}</div>
        <p>${b.tagline}</p>
        ${honourLine(b.title)}
        <div class="chips sm">${b.stack.map((s) => `<span>${s}</span>`).join('')}</div>
        <div class="sub-links">
          ${doc ? `<a class="sub-doc mono" href="${doc}" target="_blank" rel="noopener" data-doc>Read doc ↗</a><a class="sub-doc mono" href="${doc}" download data-doc>Download PDF ↓</a>` : ''}
          ${go}
        </div>
      </div>
    </article>`;
  }).join('');

  $('#mailLink').href = `mailto:${profile.email}`;
  $('#mailText').textContent = profile.email;
  $('#liLink').href = profile.linkedin;
  $('#ghLink').href = profile.github;
  if (profile.showPhone) {
    $('.contact-links').insertAdjacentHTML('beforeend',
      `<a class="clink" href="tel:${profile.phone.replace(/\s/g, '')}"><span class="mono">PHONE</span><b>${profile.phone}</b><i>↗</i></a>`);
  }
  $('#contactForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const body = `${f.get('msg')}\n\n${f.get('name')} · ${f.get('email')}`;
    location.href = `mailto:${profile.email}?subject=${encodeURIComponent('Hello from your portfolio · ' + f.get('name'))}&body=${encodeURIComponent(body)}`;
  });

  const items = ['SDP42 FC take the field', 'CGPA 9.75 / 10', 'Semester 5: a perfect 10 SGPA', '5× hackathon winner', '4× ideathon podiums', "Two podiums in one weekend at IIT Bombay's E-Summit '26", 'JPMC Code for Good',
    'Secretary · DJS NSDC × Infomatrix', 'MIRAGE: 41/42 laundered voice deepfakes caught', 'Learnova: 700+ tests',
    'Elevate 1.0: 700+ registrations', 'OpsDesk: 472 commits', 'VyaparAI: 582 commits, 664 tests', `${allProjects.length} project documents to read or download`, 'MERIDIAN: sixteen agents, five defence layers', 'Transfer window: OPEN', 'Penalty shootout: can you beat the BUGS FC keeper?', 'Scout all 11 to unlock the full report'];
  const row = items.map((t) => `<span>${t}</span><i>◆</i>`).join('');
  $('#ticker').innerHTML = row + row;
}

// ------------------------------------------------------------ player card
function renderCard(i) {
  const p = squad[i];
  const prev = squad[i - 1], next = squad[i + 1];
  const maxC = Math.max(...squad.map((s) => s.commits));
  $('#playerCard').classList.toggle('captain', !!p.captain);
  $('#playerCard').innerHTML = `
    ${p.captain ? '<div class="motm mono"><span>★</span> CAPTAIN · PLAYER OF THE MATCH · BEST PROJECT</div>' : ''}
    <div class="card-top">
      <span class="card-no" aria-hidden="true">${p.no}</span>
      <div class="card-id">
        <span class="mono eyebrow">#${p.no} · ${p.posName.toUpperCase()} · ${i + 1}/11</span>
        <h2 class="card-title" data-scramble>${p.title}</h2>
        <p class="card-event mono">${p.event}</p>
      </div>
      ${starButton({ slug: slugOf(p.title), title: p.title })}
    </div>
    <p class="card-tag">${p.tagline}</p>
    ${honourLine(p.title)}
    <div class="card-links">
      <a class="btn btn-lime" href="#/move/${p.no}" data-link>Watch it play <span>▶</span></a>
      <button class="btn btn-ghost share-btn" type="button" data-share="${p.no}">Share <span>↗</span></button>
      <a class="btn btn-primary" href="${p.repo}" target="_blank" rel="noopener">View on GitHub <span>↗</span></a>
      ${p.live ? `<a class="btn btn-ghost" href="${p.live}" target="_blank" rel="noopener">Live demo <span>↗</span></a>` : ''}
      ${projectDoc(p.title) ? `<a class="btn btn-ghost" href="${projectDoc(p.title)}" target="_blank" rel="noopener" data-doc>Read doc <span>↗</span></a><a class="btn btn-ghost" href="${projectDoc(p.title)}" download data-doc>Download PDF <span>↓</span></a>` : ''}
    </div>
    ${p.subtitle ? `<p class="card-sub mono">${p.subtitle}</p>` : ''}
    ${p.numbers ? `<div class="card-numbers">${p.numbers.map(([v, l]) => `<div><b>${v}</b><span class="mono">${l}</span></div>`).join('')}</div>` : ''}
    <p class="card-about">${p.about}</p>
    ${p.deep ? `<div class="card-deep">${p.deep.map(([h, t], k) => `<details ${k === 0 ? 'open' : ''}><summary><span class="mono">0${k + 1}</span>${h}</summary><p>${t}</p></details>`).join('')}</div>` : ''}
    <ul class="card-points">${p.points.map((x) => `<li>${x}</li>`).join('')}</ul>
    <div class="chips">${p.stack.map((x) => `<span>${x}</span>`).join('')}</div>
    <div class="card-meter mono"><span>Commits</span><i style="--w:${Math.max(0.06, Math.log1p(p.commits) / Math.log1p(maxC))}"></i><b>${p.commits}</b></div>
    <div class="card-nav">
      ${prev ? `<a href="#/squad/${prev.no}" data-link class="pass prev"><span class="mono">← Pass back</span><b>#${prev.no} ${prev.title}</b></a>` : '<span></span>'}
      ${next
        ? `<a href="#/squad/${next.no}" data-link class="pass next"><span class="mono">Pass to →</span><b>#${next.no} ${next.title}</b></a>`
        : `<a href="#/goal" data-link class="pass next shoot"><span class="mono">Final third</span><b>Take the shot ⚽</b></a>`}
    </div>`;
  $$('#formationDots a').forEach((a, k) => a.classList.toggle('on', k === i));
  scramble($('#playerCard [data-scramble]'));
}

// ------------------------------------------------------------ text scramble
const glyphs = '01#%&/<>[]{}=+*?ABCDEFGHJKLMNPRSTUVWXYZ';
function scramble(el) {
  if (!el || reduced) return;
  const final = el.dataset.final || el.textContent;
  el.dataset.final = final;
  let f = 0;
  const total = 22;
  cancelAnimationFrame(el._raf);
  const tick = () => {
    f++;
    el.textContent = [...final].map((ch, i) => (ch === ' ' || i < (f / total) * final.length ? ch : glyphs[(Math.random() * glyphs.length) | 0])).join('');
    if (f < total) el._raf = requestAnimationFrame(tick);
    else el.textContent = final;
  };
  tick();
}

// ------------------------------------------------------------ boot
inject();
fillContent();
let stadium;
try {
  // quality follows the device (touch = phone/tablet GPU), not the window width
  stadium = new Stadium($('#stage'), { mobile: matchMedia('(pointer: coarse)').matches });
  stadium.addPlayers(squad);
  if (reduced) stadium.motionBlur = 0;
  if (import.meta.env.DEV) {
    window.__stadium = stadium;
    if (location.search.includes('nolag')) gsap.ticker.lagSmoothing(0); // headless screenshot runs
  }
} catch (e) {
  console.error(e);
  document.body.classList.add('no-webgl');
}

// Camera framing: put `focus` on the side opposite the panel (or above a mobile sheet).
const UP = new THREE.Vector3(0, 1, 0);
function frame(pos, focus, side = 'center', amount = 0.22) {
  const P = new THREE.Vector3(...pos), F = new THREE.Vector3(...focus);
  const dist = P.distanceTo(F);
  const dir = F.clone().sub(P).normalize();
  const right = dir.clone().cross(UP).normalize();
  const T = F.clone();
  if (mobile) T.add(UP.clone().multiplyScalar(-dist * 0.2 * (side === 'center' ? 0.3 : 1)));
  else if (side === 'left') T.add(right.multiplyScalar(dist * amount));   // focus appears left
  else if (side === 'right') T.add(right.multiplyScalar(-dist * amount)); // focus appears right
  return { pos: [P.x, P.y, P.z], target: [T.x, T.y, T.z] };
}

function playerShot(i) {
  const [x, z] = squad[i].at;
  const a = -z / 42;
  return frame([x - Math.cos(a) * 8.4, 3.1, z + Math.sin(a) * 8.4 + 2.6], [x, 1.35, z], 'left', 0.2);
}

const VIEWS = {
  home:    { shot: () => frame([150, 74, -318], [0, mobile ? 34 : 22, 0], 'right', 0.3), fov: 40, orbit: 0.03, shell: ['#62c8ff', '#62c8ff', 0], hot: true, parent: null, crumb: 'Outside the arena' },
  stadium: { shot: () => ({ pos: [56, 38, 30], target: [-12, 3, -6] }), fov: 56, orbit: 0.022, shell: ['#62c8ff', '#ffffff', 1], hot: true, parent: 'home', crumb: 'Inside the arena' },
  squad:   { shot: () => frame([0, 118, 52], [0, 0, 0], 'left', 0.2), fov: 44, shell: ['#62c8ff', '#ffffff', 0.6], parent: 'stadium', crumb: 'The pitch · Starting XI' },
  player:  { fov: 46, shell: ['#62c8ff', '#d4ff3a', 0.5], parent: 'squad' },
  goal:    { shot: () => ({ pos: [40, 6, -22], target: [52.5, 1.5, 1] }), fov: 40, shell: ['#d4ff3a', '#62c8ff', 1], parent: 'stadium', crumb: 'Final third' },
  skills:  { shot: () => frame([-26, 20, 6], [-80, 33, 0], 'right', 0.2), fov: 44, shell: ['#62c8ff', '#b8ecff', 0.6], parent: 'stadium', crumb: 'The big screen · Skills' },
  about:   { shot: () => frame([5, 4.5, 26], [0, 2.6, 44.5], 'left', 0.18), fov: 46, shell: ['#b8ecff', '#ffffff', 0.3], parent: 'stadium', crumb: "Players' tunnel · About" },
  honours: { shot: () => frame([8, 3.2, 8], [0, 2.4, 0], 'left', 0.2), fov: 44, shell: ['#f3c75a', '#62c8ff', 1], parent: 'stadium', crumb: 'Centre spot · Trophy room' },
  bench:   { shot: () => frame([24, 5, 29], [12, 1.5, 42.5], 'left', 0.2), fov: 46, shell: ['#62c8ff', '#d4ff3a', 0.4], parent: 'stadium', crumb: 'The dugout · Bench' },
  resume:  { shot: () => frame([-40, 22, 4], [-80, 33, 0], 'right', 0.26), fov: 42, shell: ['#62c8ff', '#ffffff', 0.4], parent: 'stadium', crumb: 'Big screen · Résumé' },
  penalty: { shot: () => ({ pos: [33.2, 2.5, 0], target: [52.5, 1.3, 0] }), fov: 38, shell: ['#62c8ff', '#d4ff3a', 1], parent: 'stadium', crumb: 'Penalty spot · Shootout' },
  kickabout: { shot: () => ({ pos: [-5, 5.4, 0], target: [15, 0.9, 0] }), fov: 52, shell: ['#f3c75a', '#62c8ff', 1], parent: 'stadium', crumb: 'On the pitch · Kickabout' },
  move:    { shell: ['#d4ff3a', '#62c8ff', 1], parent: 'squad', crumb: 'The Move' },
  contact: { shot: () => frame([8, 7, -26], [0, 24, -75], 'right', 0.2), fov: 44, shell: ['#62c8ff', '#ffffff', 1], parent: 'stadium', crumb: 'Press box · Contact' },
};

// Hotspots: clickable zone markers projected from 3D.
// Scene cards: what each camera stop is, in the broadcast lower-third.
const SCENES = {
  home: ['Outside the arena', 'An Etihad-style twin: spiral ramp towers, cable-stayed masts, a saddle roof. The light band changes colour with every section.'],
  stadium: ['Inside the arena', 'Every glowing marker is a section. Click one and the camera flies you there.'],
  squad: ['The pitch · 4-3-3', 'Eleven projects line up as a starting XI. Click any player.'],
  player: ['Player cam', 'Each project is a player. “Pass to” sends the ball, and the camera, to the next one.'],
  move: ['The Move', 'A project, played out as four passes and a goal.'],
  goal: ['Final third', 'The striker shoots. Watch the net.'],
  skills: ['West big screen', 'The toolkit, shown as match stats.'],
  about: ["Players' tunnel", 'Where every match starts. Profile and education.'],
  honours: ['Centre spot', 'The trophy rises: every podium, with photos, then leadership and roles.'],
  bench: ['The dugout', 'Substitutes: earlier-stage projects warming up.'],
  contact: ['Press box', 'The transfer window is open. Get in touch.'],
  resume: ['The contract', 'The big screen switches to the résumé. Download it or read it here.'],
  kickabout: ['Kickabout', 'You are the captain. Sixty seconds, one keeper, ten defenders.'],
  penalty: ['Penalty shootout', 'Five kicks against the BUGS FC keeper. Aim with the mouse, click to shoot.'],
};
let sceneNo = 0;
function showScene(view) {
  const [t, x] = SCENES[view] || [];
  if (!t) return;
  sceneNo++;
  $('#scNo').textContent = String(sceneNo).padStart(2, '0');
  $('#scTitle').textContent = t;
  $('#scText').textContent = x;
  const c = $('#sceneCard');
  c.classList.remove('show'); void c.offsetWidth; c.classList.add('show');
  clearTimeout(showScene.t);
  showScene.t = setTimeout(() => c.classList.remove('show'), 4200);
}

const HOTSPOTS = [
  { view: 'squad', href: '#/squad', title: 'The Pitch', sub: 'Projects · Starting XI', at: () => new THREE.Vector3(-26, 1, -12) },
  { view: 'honours', href: '#/honours', title: 'Centre Spot', sub: 'Trophy room & roles', at: () => new THREE.Vector3(0, 1.5, 0) },
  { view: 'about', href: '#/about', title: "Players' Tunnel", sub: 'About & education', at: () => stadium.anchors.about },
  { view: 'skills', href: '#/skills', title: 'Big Screen', sub: 'Skills & stats', at: () => stadium.anchors.skills },
  { view: 'bench', href: '#/bench', title: 'The Dugout', sub: 'More projects', at: () => stadium.anchors.bench },
  { view: 'penalty', href: '#/penalty', title: 'Penalty Spot', sub: 'Play the shootout', at: () => new THREE.Vector3(41.5, 1, 0) },
  { view: 'kickabout', href: '#/kickabout', title: 'Kickabout', sub: 'Play as the captain', at: () => new THREE.Vector3(18, 1, -24) },
  { view: 'contact', href: '#/contact', title: 'Press Box', sub: 'Contact me', at: () => stadium.anchors.contact },
];
const HOME_HOT = [{ view: 'stadium', href: '#/stadium', title: 'Enter', sub: 'Step inside the arena', at: () => new THREE.Vector3(0, 46, -20) }];
const hotWrap = $('#hotspots');
const hotEls = [...HOTSPOTS, ...HOME_HOT].map((h, i) => {
  const a = document.createElement('a');
  a.href = h.href; a.dataset.link = ''; a.className = 'hotspot';
  a.innerHTML = `<span class="hs-dot"><i></i></span><span class="hs-label"><b>${h.title}</b><small class="mono">${h.sub}</small></span>`;
  a.style.setProperty('--d', `${i * 0.07}s`);
  hotWrap.appendChild(a);
  return { ...h, el: a, home: i >= HOTSPOTS.length };
});

// ------------------------------------------------------------ router
let current = { view: null, i: -1 };
let firstEntry = false;
let penaltyActive = false;
const scout = new Scout({ onChange: renderHud });
const audio = new StadiumAudio();
if (stadium) stadium.onFirework = () => audio.boom();
let busy = false;
const matchday = createMatchday({ stadium, scout, reduced, inStadium: () => ['stadium', 'honours'].includes(current.view) });
const kick = stadium ? createKickabout({ stadium, audio, bestScore: () => scout.kickBest, onEnd: (goals) => {
  if (goals) { scout.add(goals * 15, `${goals} in the kickabout`); scout.award('kickabout'); }
  if (goals >= 5) scout.award('poacher');
  if (goals > scout.kickBest) { scout.kickBest = goals; scout.save(); }
} }) : null;
if (stadium) { stadium.onStep = kick.update; stadium.wideShot = { ...VIEWS.stadium.shot(), fov: VIEWS.stadium.fov, orbit: reduced ? 0 : VIEWS.stadium.orbit }; }
const desk = createDesk({ scout });
const tickets = createTickets({ onChoose: (pass) => { renderPlan(); navigate(pass.plan[0][0]); } });
createTrophies();
const demo = createDemo({ stadium, audio, frame, mobile, reduced, onGoal: (p) => { scout.scout(p.no, squad.length); scout.award('move'); } });
const reel = createReel({ audio, onFinish: () => scout.award('highlights') });
$('#ticketBtn').addEventListener('click', () => tickets.open());
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-reel]')) reel.start();
  const d = e.target.closest('[data-desk]');
  if (d) desk.open(d.dataset.desk);
});

function parse() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const v = parts[0] || 'home';
  if (v === 'squad' && parts[1] && byNo[parts[1]] !== undefined) return { view: 'player', i: byNo[parts[1]] };
  if (v === 'move') return { view: 'move', i: byNo[parts[1]] ?? squad.findIndex((p) => p.captain) };
  if (v === 'bench' && parts[1]) return { view: 'bench', i: -1, slug: parts[1] };
  return { view: VIEWS[v] ? v : 'home', i: -1 };
}

function hrefFor(r) { return r.view === 'move' ? `#/move/${squad[r.i].no}` : r.view === 'player' ? `#/squad/${squad[r.i].no}` : r.view === 'home' ? '#/' : `#/${r.view}`; }

async function go(route) {
  const prev = current;
  current = route;
  if (route.view === 'home') markView('orbit');
  const cfg = VIEWS[route.view];
  document.body.dataset.view = route.view;
  document.title = route.view === 'home' ? 'Swayam Panchal · Data Science & AI'
    : `${route.view === 'player' ? squad[route.i].title : (SCENES[route.view] || [cfg.crumb])[0]} · Swayam Panchal`;

  // UI out
  $$('.view').forEach((el) => el.classList.toggle('active', el.dataset.view === route.view));
  $$('.nav a').forEach((a) => {
    const on = a.dataset.view === route.view || (route.view === 'player' && a.dataset.view === 'squad');
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  $('#crumbs').classList.toggle('show', route.view !== 'home');
  $('#trail').textContent = route.view === 'player' ? `The pitch / #${squad[route.i].no} ${squad[route.i].title}` : cfg.crumb;
  document.body.classList.remove('menu-open');
  if (route.view === 'player') renderCard(route.i);
  if (route.view !== 'goal') $('#goal').classList.remove('show');
  $$(`.view[data-view="${route.view}"] [data-scramble]`).forEach(scramble);
  if (route.view === 'skills') countUp();
  // load the PDF preview only when someone actually opens the résumé
  if (route.view === 'resume') { const f = $('.cv-frame iframe'); if (!f.src) f.src = f.dataset.src; }

  if (route.slug) showSub(route.slug);
  if (visitor.visit(route.slug ? `#/bench/${route.slug}` : hrefFor(route))) scout.award('route');
  renderPlan();

  if (route.view !== 'move') demo.stop(); else demo.start(route.i);
  if (route.view !== 'move') showScene(route.view);
  if (!stadium) return;
  // cinematic dressing for the move: stinger wipe between worlds, letterbox for every flight
  const crossing = prev.view && ((prev.view === 'home') !== (route.view === 'home') || ['goal', 'penalty', 'kickabout', 'move'].includes(route.view));
  if (crossing && !reduced) stinger();
  if (prev.view && !reduced && route.view !== 'move') {
    $('#lbText').textContent = `CAM ${String(sceneNo).padStart(2, '0')} → ${(SCENES[route.view] || [''])[0].toUpperCase()}`;
    $('#lbSub').textContent = route.view === 'player' ? `#${squad[route.i].no} ${squad[route.i].title} · ${squad[route.i].posName}` : (SCENES[route.view] || ['', ''])[1];
    document.body.classList.add('in-flight');
  }
  if (route.view !== prev.view || route.i !== prev.i) audio.whoosh(route.view === 'player' && prev.view === 'player' ? 1.1 : 1.8);
  if (route.view === 'player' && prev.view !== 'player') audio.whistle();
  if (route.view === 'stadium' && !firstEntry) { firstEntry = true; setTimeout(() => stadium.launchFireworks(9), 1400); }
  matchday.stopCamera();
  if (route.view !== 'kickabout') kick.stop();
  stadium.match.auto = !['goal', 'penalty', 'kickabout', 'move'].includes(route.view);
  stadium.setMarkers(!['goal', 'penalty', 'kickabout', 'move'].includes(route.view));
  stadium.showTrophy(route.view === 'honours');
  stadium.setActivePlayer(route.view === 'player' ? route.i : -1);
  const isCaptain = route.view === 'player' && squad[route.i].captain;
  stadium.spotlight(isCaptain ? squad[route.i].at : null);
  if (isCaptain && !(prev.view === 'player' && prev.i === route.i)) setTimeout(() => stadium.launchFireworks(8, ['#f3c75a', '#7fd4ff', '#ffffff']), 1600);
  if (['player', 'move'].includes(route.view)) stadium.drawScreen('player', squad[route.i]);
  else stadium.drawScreen(route.view === 'skills' ? 'skills' : route.view === 'resume' ? 'resume' : 'board');
  const [a, b, chase] = isCaptain ? ['#f3c75a', '#7fd4ff', 1] : cfg.shell;
  stadium.setShell(a, b, chase);

  // the ball follows the story
  if (prev.view === 'penalty' && route.view !== 'penalty') { stadium.penaltyEnd(); penaltyActive = false; }
  if (route.view === 'player') {
    const fromPlayer = prev.view === 'player';
    if (!fromPlayer) { stadium.giveBall(route.i); scout.streak = 0; }
    else {
      stadium.passTo(route.i);
      if (++scout.streak >= 5) scout.award('tikitaka');
    }
    scout.scout(squad[route.i].no, squad.length);
    if (squad[route.i].captain) scout.award('captain');
  } else if (route.view !== 'move' && ['goal', 'move'].includes(prev.view)) {
    stadium.giveBall(0);
  }
  if (route.view !== 'player') scout.streak = 0;
  if (['about', 'squad', 'skills', 'resume', 'honours', 'bench', 'contact', 'stadium'].includes(route.view)) scout.visit(route.view);
  if (route.view === 'stadium') scout.award('kickoff');
  if (route.view === 'honours') scout.award('trophy');
  if (route.view === 'contact') scout.award('transfer');
  if (route.view === 'skills') scout.award('analyst');
  if (route.view === 'resume') scout.award('cv');

  if (route.view === 'move') { document.body.classList.remove('in-flight'); return; } // the demo has its own cameras
  const shot = route.view === 'player' ? playerShot(route.i) : cfg.shot();
  busy = true;
  const flight = stadium.flyTo({ ...shot, fov: cfg.fov, orbit: reduced ? 0 : cfg.orbit || 0, duration: reduced ? 0.6 : undefined });
  if (route.view === 'goal') {
    if (prev.view !== 'player' || prev.i !== squad.length - 1) stadium.giveBall(squad.length - 1);
    await flight;
    document.body.classList.remove('in-flight');
    await new Promise((r) => setTimeout(r, 250));
    if (current.view !== 'goal') { busy = false; return; }
    await stadium.shoot();
    audio.roar();
    stadium.launchFireworks(14);
    celebrate();
    scout.award('golazo');
  } else if (route.view === 'kickabout') {
    await flight;
    document.body.classList.remove('in-flight');
    if (current === route) kick.start();
  } else if (route.view === 'penalty') {
    stadium.penaltySetup();
    await flight;
    document.body.classList.remove('in-flight');
    startShootout();
  } else {
    await flight;
  }
  if (current === route) document.body.classList.remove('in-flight');
  busy = false;
}

// bring one substitute into view when a link names it
function showSub(slug) {
  const el = document.getElementById(`bench-${slug}`);
  if (!el) return;
  $$('.sub.found').forEach((x) => x.classList.remove('found'));
  el.classList.add('found');
  const box = el.closest('.panel-inner');
  box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - 24;
}

// the visitor's route: the next stop travels with them in the breadcrumb row
function renderPlan() {
  const pass = visitor.current(), next = visitor.nextStop(), a = $('#planNext');
  a.hidden = !pass || !next;
  if (next) {
    a.href = next[0];
    a.innerHTML = `<span class="mono">${visitor.done.size}/${pass.plan.length}</span> Next: ${next[1]} →`;
  }
  $('#ticketBtn').textContent = pass ? `Gate ${pass.gate} ticket: ${pass.name}. Change` : 'Choose your match ticket';
}

function navigate(href) {
  if (href === location.hash || (href === '#/' && !location.hash)) { go(parse()); return; }
  location.hash = href;
}
// a link followed while the loader is up is picked up when it finishes
window.addEventListener('hashchange', () => { if (document.body.classList.contains('ready')) go(parse()); });

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-link]');
  if (!a) return;
  e.preventDefault();
  navigate(a.getAttribute('href'));
});
$('#backBtn').addEventListener('click', zoomOut);
$('#moveExit').addEventListener('click', zoomOut);
$('.menu-btn').addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  $('.menu-btn').setAttribute('aria-expanded', String(open));
});

document.addEventListener('click', (e) => { if (e.target.closest('[data-doc]')) scout.award('deepdive'); });

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-share]');
  if (!b) return;
  const p = squad[byNo[b.dataset.share]];
  const url = `${location.origin}${location.pathname}#/squad/${p.no}`;
  try {
    if (navigator.share) await navigator.share({ title: `${p.title} · Swayam Panchal`, text: p.tagline, url });
    else { await navigator.clipboard.writeText(url); toast({ kind: 'xp', title: 'Link copied', text: p.title }); }
  } catch { /* share sheet dismissed */ }
});

$('#copyMail').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(profile.email); toast({ kind: 'xp', title: 'Email copied', text: profile.email }); }
  catch { location.href = `mailto:${profile.email}`; }
});

$('#soundBtn').addEventListener('click', () => {
  const on = audio.toggle();
  $('#soundBtn').setAttribute('aria-pressed', String(on));
  $('#soundBtn').classList.toggle('on', on);
  $('#soundLabel').textContent = on ? 'SOUND ON' : 'SOUND OFF';
  if (on) { audio.whistle([0.5]); scout.award('ultras'); }
});

// day / night
function setTime(mode, animate = true) {
  document.body.classList.toggle('is-day', mode === 'day' || mode === 'dusk');
  document.body.dataset.time = mode;
  $$('.timectl [data-time]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.time === mode)));
  stadium?.setTime(mode, animate ? 2.6 : 0.01);
  try { localStorage.setItem('sdp42fc.time', mode); } catch { /* ignore */ }
}
function setRain(on, animate = true) {
  document.body.classList.toggle('is-rain', on);
  $('#rainBtn').setAttribute('aria-pressed', String(on));
  stadium?.setRain(on, animate ? 2 : 0.01);
  audio.rain(on);
  try { localStorage.setItem('sdp42fc.rain', on ? '1' : '0'); } catch { /* ignore */ }
}
$$('.timectl [data-time]').forEach((b) => b.addEventListener('click', () => {
  if (document.body.dataset.time === b.dataset.time) return;
  setTime(b.dataset.time);
  audio.whoosh(2.2);
  scout.award('daynight');
}));
$('#rainBtn').addEventListener('click', () => setRain(!document.body.classList.contains('is-rain')));
try {
  setTime(localStorage.getItem('sdp42fc.time') || (localStorage.getItem('sdp42fc.day') === '1' ? 'day' : 'blue'), false);
  if (localStorage.getItem('sdp42fc.rain') === '1') setRain(true, false);
} catch { setTime('blue', false); }

// views of the campus from the opening screen. The long lens is what stacks the skyline behind the ground.
const OUTSIDE = {
  tele:  { shot: () => frame([-40, 95, -1250], [0, mobile ? 62 : 44, 0], 'right', 0.24), fov: 17 },
  hills: { shot: () => frame([300, 70, 820], [0, mobile ? 52 : 36, 0], 'right', 0.24), fov: 18 },
  canal: { shot: () => frame([-287, 1.6, 132], [-190, mobile ? 24 : 17, -20], 'right', 0.2), fov: 54 },
  walk:  { shot: () => frame([-120, 2.6, -168], [-20, mobile ? 40 : 28, -70], 'right', 0.2), fov: 58 },
  air:   { shot: () => frame([-330, 230, -260], [-10, mobile ? 30 : 5, 30], 'right', 0.24), fov: 46 },
};
const viewButtons = $$('#viewRow [data-out]'), markView = (n) => viewButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.out === n)));
viewButtons.forEach((b) => b.addEventListener('click', () => {
  if (!stadium) return;
  const n = b.dataset.out, v = OUTSIDE[n]; markView(n); audio.whoosh(2.2); scout.award('director');
  stadium.flyTo(v ? { ...v.shot(), fov: v.fov, orbit: 0, lift: 150, duration: reduced ? 0.6 : 3.2 } : { ...VIEWS.home.shot(), fov: VIEWS.home.fov, orbit: reduced ? 0 : VIEWS.home.orbit, lift: 150, duration: reduced ? 0.6 : 3.2 });
}));

$('#waveBtn').addEventListener('click', () => {
  stadium?.startWave();
  audio.roar();
  scout.award('wave');
});

// scout HUD + badge cabinet
function renderHud() {
  const l = scout.level();
  $('#hudLevel').textContent = l.name.toUpperCase();
  $('#hudBar').style.transform = `scaleX(${l.pct})`;
  $('#hudXp').textContent = scout.xp;
  $('#hudScout').textContent = scout.scouted.size;
  $('#hudBadges').textContent = scout.badges.size;
  $('#cabLevel').textContent = `${l.name} · ${scout.xp} XP${l.next ? ` · ${l.next.xp - scout.xp} XP to ${l.next.name}` : ' · max level'} · ${scout.badges.size}/${BADGES.length} badges`;
  $('#cabGrid').innerHTML = BADGES.map((b) => `
    <div class="badge ${scout.badges.has(b.id) ? 'got' : ''}"><span>${b.icon}</span><b>${b.name}</b><small>${b.hint}</small></div>`).join('');
}
renderHud();
const cabinet = $('#cabinet');
const openCab = (on) => { cabinet.classList.toggle('open', on); cabinet.setAttribute('aria-hidden', String(!on)); };
$('#hud').addEventListener('click', () => openCab(true));
$('#cabClose').addEventListener('click', () => openCab(false));
cabinet.addEventListener('click', (e) => { if (e.target === cabinet) openCab(false); });
$('#cabReset').addEventListener('click', () => { if (confirm('Reset all scouting progress?')) scout.reset(); });

// ------------------------------------------------------------ penalty shootout
const pen = { kick: 0, goals: 0, results: [], busy: false, aim: null };
function startShootout() {
  Object.assign(pen, { kick: 0, goals: 0, results: [], busy: false });
  penaltyActive = true;
  $('#penEnd').classList.remove('show');
  renderPen();
}
function renderPen() {
  $('#penKick').textContent = Math.min(pen.kick + 1, 5);
  $('#penBest').textContent = scout.best;
  $('#penDots').innerHTML = [0, 1, 2, 3, 4].map((k) => `<i class="${pen.results[k] || ''}"></i>`).join('');
}
function penFlash(text, kind) {
  const f = $('#penFlash');
  f.textContent = text; f.className = `pen-flash show ${kind}`;
  clearTimeout(penFlash.t); penFlash.t = setTimeout(() => f.classList.remove('show'), 1300);
}
async function shootPenalty() {
  if (!penaltyActive || pen.busy || pen.kick >= 5 || !pen.aim || busy) return;
  pen.busy = true;
  audio.whistle([0.25]);
  const r = await stadium.penaltyKick(pen.aim.clone());
  pen.results[pen.kick] = r;
  pen.kick++;
  if (r === 'goal') { pen.goals++; penFlash('GOAL!', 'goal'); audio.roar(); stadium.launchFireworks(4); scout.add(30, 'Penalty scored'); scout.award('spot'); }
  else if (r === 'saved') { penFlash('SAVED!', 'saved'); audio.boom(); }
  else { penFlash('WIDE!', 'miss'); }
  renderPen();
  await new Promise((res) => setTimeout(res, 1500));
  if (pen.kick >= 5) {
    scout.best = Math.max(scout.best, pen.goals); scout.save();
    if (pen.goals >= 3) scout.award('hattrick');
    if (pen.goals === 5) scout.award('perfect');
    $('#penResult').innerHTML = `${pen.goals} <em>/ 5</em> · ${['Keep training', 'Bench warmer', 'Squad player', 'Hat-trick hero', 'Ice cold', 'Perfect. Legend.'][pen.goals]}`;
    $('#penEnd').classList.add('show');
    renderPen();
  } else stadium.penaltyReset();
  pen.busy = false;
}
$('#penAgain').addEventListener('click', () => { stadium.penaltyReset(); startShootout(); });


function zoomOut() {
  if (current.view === 'move') { navigate(`#/squad/${squad[current.i].no}`); return; }
  const p = VIEWS[current.view]?.parent;
  if (p) navigate(hrefFor({ view: p }));
}

// Linear story for scroll / keys
const STORY = ['home', 'stadium', ...squad.map((_, i) => ({ view: 'player', i })), 'goal'].map((s) => (typeof s === 'string' ? { view: s, i: -1 } : s));
function storyStep(dir) {
  const idx = STORY.findIndex((s) => s.view === current.view && s.i === current.i);
  if (idx < 0) return false;
  const next = STORY[idx + dir];
  if (!next) return false;
  navigate(hrefFor(next));
  return true;
}

let wheelLock = 0;
const modal = () => !!$('dialog[open]');
window.addEventListener('wheel', (e) => {
  if (modal()) return;
  if (e.target.closest('.panel-inner, .card')) return;
  const now = performance.now();
  if (now < wheelLock || Math.abs(e.deltaY) < 12) return;
  if (storyStep(e.deltaY > 0 ? 1 : -1)) wheelLock = now + 1300;
}, { passive: true });

window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!modal()) desk.open(); return; }
  if (modal() || e.target.closest('input, textarea')) return; // an open dialog handles its own keys
  if (e.key === '/') { e.preventDefault(); desk.open(); return; }
  if (e.key === 'Escape' && reel.on) { reel.stop(); return; }
  if (e.key === 'Escape') {
    if (document.body.classList.contains('menu-open')) { document.body.classList.remove('menu-open'); $('.menu-btn').setAttribute('aria-expanded', 'false'); }
    else if (cabinet.classList.contains('open')) openCab(false);
    else zoomOut();
  }
  if (current.view === 'move') {
    if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); demo.toggle(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); demo.next(); }
    return;
  }
  if (e.key === ' ' && current.view === 'penalty') { e.preventDefault(); shootPenalty(); }
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') { if (storyStep(1)) e.preventDefault(); }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') { if (storyStep(-1)) e.preventDefault(); }
});

// touch: swipe up/down on the stage walks the story
let touchY = null;
window.addEventListener('touchstart', (e) => { touchY = modal() || e.target.closest('.panel-inner, .card') ? null : e.touches[0].clientY; }, { passive: true });
window.addEventListener('touchend', (e) => {
  if (touchY == null) return;
  const dy = touchY - e.changedTouches[0].clientY;
  if (Math.abs(dy) > 60 && ['home', 'stadium', 'goal'].includes(current.view)) storyStep(dy > 0 ? 1 : -1);
  touchY = null;
}, { passive: true });

function stinger() {
  const s = $('#stinger');
  s.classList.remove('run'); void s.offsetWidth; s.classList.add('run');
}

// ------------------------------------------------------------ goal
function celebrate() {
  const g = $('#goal');
  g.classList.add('show');
  $('#scoreHome').textContent = '1';
  gsap.fromTo('.goal-word span', { yPercent: 120, rotate: () => gsap.utils.random(-25, 25), opacity: 0 },
    { yPercent: 0, rotate: 0, opacity: 1, stagger: 0.05, duration: 0.7, ease: 'back.out(2.5)' });
  gsap.fromTo('.goal-sub, .goal-cta', { y: 20, opacity: 0 }, { y: 0, opacity: 1, delay: 0.6, stagger: 0.1 });
  document.body.classList.add('shake');
  setTimeout(() => document.body.classList.remove('shake'), 700);
}

// ------------------------------------------------------------ stat count-up
function countUp() {
  $$('#stats b').forEach((b) => {
    const raw = b.dataset.count, n = parseFloat(raw), suffix = raw.replace(/[\d.]/g, ''), dec = raw.includes('.') ? 2 : 0;
    const o = { v: 0 };
    gsap.to(o, { v: n, duration: 1.4, ease: 'power3.out', onUpdate: () => { b.textContent = o.v.toFixed(dec) + suffix; } });
  });
}

// ------------------------------------------------------------ pointer: hover, drag, pick
let hoverIdx = -1, down = null;
let lastPick = 0;
window.addEventListener('pointermove', (e) => {
  if (!stadium) return;
  const nx = (e.clientX / innerWidth) * 2 - 1, ny = -(e.clientY / innerHeight) * 2 + 1;
  stadium.setMouse(nx, ny);
  if (down && ['home', 'stadium'].includes(current.view)) {
    stadium.dragging = true;
    if (stadium.director) matchday.stopCamera();
    stadium.nudge(-(e.clientX - down.x) * 0.004, (e.clientY - down.y) * 0.0015);
    down.x = e.clientX; down.y = e.clientY; down.moved = true;
  }
  const onStage = e.target === $('#stage');
  if (current.view === 'penalty') {
    pen.aim = stadium.aimAt(nx, ny);
    const r = $('#reticle');
    if (pen.aim) {
      const p = stadium.project(pen.aim);
      r.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
      const off = Math.abs(pen.aim.z) > 3.6 || pen.aim.y > 2.4;
      r.classList.toggle('off', off);
    }
  }
  // raycast at most once per frame, however fast the mouse fires events
  const now = performance.now();
  if (now - lastPick > 16) { lastPick = now; hoverIdx = onStage && ['stadium', 'squad', 'player'].includes(current.view) ? stadium.pickPlayer(nx, ny) : -1; }
  const linkHover = e.target.closest('[data-hover-player]');
  if (linkHover) hoverIdx = +linkHover.dataset.hoverPlayer;
  stadium.setHover(hoverIdx);
  $('#stage').style.cursor = !onStage ? '' : current.view === 'penalty' ? 'crosshair' : hoverIdx >= 0 ? 'pointer' : ['home', 'stadium'].includes(current.view) ? 'grab' : '';
});
$('#stage').addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, moved: false }; });
window.addEventListener('pointerup', (e) => {
  if (stadium) stadium.dragging = false;
  if (down && !down.moved && e.target === $('#stage') && stadium && current.view === 'penalty') {
    const nx = (e.clientX / innerWidth) * 2 - 1, ny = -(e.clientY / innerHeight) * 2 + 1;
    pen.aim = stadium.aimAt(nx, ny);
    shootPenalty();
  } else if (down && !down.moved && e.target === $('#stage') && stadium) {
    const i = stadium.pickPlayer((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    if (i >= 0) navigate(`#/squad/${squad[i].no}`);
  }
  down = null;
});

// ------------------------------------------------------------ loop
const clockEl = $('#clock');
let lastSecond = -1;
const t0 = performance.now();
function loop() {
  requestAnimationFrame(loop);
  const s = Math.floor((performance.now() - t0) / 1000);
  if (s !== lastSecond) {
    lastSecond = s;
    clockEl.textContent = `${String(Math.min(90, Math.floor(s / 60))).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }
  if (!stadium) return;
  stadium.update();
  // hotspots follow their 3D anchors
  const showHot = ['stadium', 'home'].includes(current.view) && !busy && !stadium.director;
  hotEls.forEach((h) => {
    const visible = showHot && (h.home ? current.view === 'home' : current.view === 'stadium');
    if (!visible) { if (h.shown) { h.el.classList.remove('show'); h.shown = false; } return; } // skip the projection math entirely
    const p = stadium.project(h.at());
    const off = p.behind || p.x < -50 || p.x > innerWidth + 50 || p.y < 40 || p.y > innerHeight - 40;
    if (h.shown !== !off) { h.el.classList.toggle('show', !off); h.shown = !off; }
    h.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
  });
}

// ------------------------------------------------------------ loader → lights → first view
async function start() {
  const pct = { v: 0 };
  const pctEl = $('#loadPct'), bar = $('#loadBar');
  const fonts = document.fonts?.ready || Promise.resolve();
  const tw = gsap.to(pct, { v: 92, duration: 1.4, ease: 'power2.out', onUpdate: () => { pctEl.textContent = String(Math.round(pct.v)).padStart(2, '0'); bar.style.transform = `scaleX(${pct.v / 100})`; } });
  await fonts;
  if (stadium) {
    // redraw canvases that used web fonts, then warm up shaders
    stadium.drawScreen('board');
    // compile shaders off the main thread where the browser supports it, so the loader keeps animating
    await stadium.renderer.compileAsync(stadium.scene, stadium.camera);
  }
  await tw;
  await gsap.to(pct, { v: 100, duration: 0.3, onUpdate: () => { pctEl.textContent = String(Math.round(pct.v)).padStart(2, '0'); bar.style.transform = `scaleX(${pct.v / 100})`; } });
  loop();
  $('#loader').classList.add('done');
  document.body.classList.add('ready');
  if (stadium) stadium.lightsOn();
  const first = parse();
  go(first);
  // ask once, and only people who arrive at the front door (shared links go straight in)
  if (first.view === 'home' && !visitor.asked) setTimeout(() => { if (current.view === 'home' && !modal()) tickets.open(); }, 1500);
}
start();
