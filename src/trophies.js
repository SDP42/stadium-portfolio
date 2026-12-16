// The trophy room: a wall of podium photos with a filter, and a viewer that steps
// through them. Also the one-line honour shown on a project's own card.
import { wins, allProjects } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;
const hrefOf = (title) => allProjects.find((p) => p.title === title).href;

export function honourLine(title) {
  return wins.filter((w) => w.project === title).map((w) =>
    `<button type="button" class="honour-line p${w.place}" data-win="${w.id}"><i aria-hidden="true">${w.place}</i>${w.result}, ${w.title}${w.prize ? ` · ${rupees(w.prize)}` : ''}</button>`).join('');
}

export function createTrophies() {
  const wall = $('#winWall'), dlg = $('#winBox');
  let kind = '', shown = wins, at = 0;

  function draw() {
    shown = wins.filter((w) => !kind || w.kind === kind);
    wall.innerHTML = shown.map((w) => `
      <li><button type="button" class="win p${w.place}" data-win="${w.id}">
        <img src="/wins/${w.id}-small.webp" alt="" loading="lazy" decoding="async" style="object-position:${w.focus}" />
        <span class="win-place">${w.result}</span>
        <b>${w.title}</b><small>${w.host}</small>
      </button></li>`).join('');
  }
  const total = wins.reduce((n, w) => n + (w.prize || 0), 0);
  $('#winSum').textContent = `${wins.length} podiums with Team Outliers and ${rupees(total)} in team prizes. Tap a photo for the story.`;
  $('#winFilter').innerHTML = [['', 'All'], ['Hackathon', 'Hackathons'], ['Ideathon', 'Ideathons']].map(([k, l]) =>
    `<button type="button" data-kind="${k}" aria-pressed="${k === ''}">${l}<span class="mono">${wins.filter((w) => !k || w.kind === k).length}</span></button>`).join('');
  $('#winFilter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-kind]');
    if (!b) return;
    kind = b.dataset.kind;
    $$('#winFilter button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  });

  function show(k) {
    at = (k + shown.length) % shown.length;
    const w = shown[at], img = $('#winPhoto');
    img.src = `/wins/${w.id}.webp`; img.alt = w.alt;
    $('#winBody').innerHTML = `
      <p class="win-place p${w.place}">${w.result}</p>
      <h2>${w.title}</h2>
      <p class="win-meta">${[w.host, w.when, w.prize ? `${rupees(w.prize)} team prize` : ''].filter(Boolean).join(' · ')}</p>
      <p>${w.text}</p>
      ${w.built ? `<p class="win-built">Built: <b>${w.built}</b> ${w.project ? `<a href="${hrefOf(w.project)}" data-link>Open the project</a>` : `<a href="${w.code}" target="_blank" rel="noopener">See the team's code ↗</a>`}</p>` : ''}`;
    $('#winAt').textContent = `${at + 1} of ${shown.length}`;
    [1, -1].forEach((d) => { new Image().src = `/wins/${shown[(at + d + shown.length) % shown.length].id}.webp`; });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-win]');
    if (!b) return;
    if (!shown.some((w) => w.id === b.dataset.win)) $('#winFilter button').click(); // opened from a card: show everything
    show(shown.findIndex((w) => w.id === b.dataset.win));
    if (!dlg.open) dlg.showModal();
  });
  $('#winPrev').addEventListener('click', () => show(at - 1));
  $('#winNext').addEventListener('click', () => show(at + 1));
  $('#winClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('a[data-link]')) dlg.close(); });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') show(at + 1);
    if (e.key === 'ArrowLeft') show(at - 1);
  });
  draw();
}
