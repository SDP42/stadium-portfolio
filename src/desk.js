// The scouting desk: one dialog to search every project, keep a shortlist,
// compare two starters and read club news. Also draws the match-ticket picker.
import { allProjects, squad, searchWords, THEMES, news, passes, profile, projectDoc } from './data.js';
import { visitor } from './visitor.js';
import { toast } from './game.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const bySlug = Object.fromEntries(allProjects.map((p) => [p.slug, p]));

// ------------------------------------------------------------ search
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const index = allProjects.map((p) => ({
  p,
  title: fold(p.title),
  tags: fold([...p.stack, p.theme, searchWords[p.title] || '', p.event || '', p.posName || 'bench substitute', p.no ? `#${p.no}` : ''].join(' ')),
  body: fold([p.tagline, p.about || '', ...(p.points || [])].join(' ')),
}));
const wordStart = (text, w) => text.startsWith(w) || /[^a-z0-9]/.test(text[text.indexOf(w) - 1] || 'x');

// every word must match somewhere; titles beat tags, tags beat descriptions
export function search(query, theme = '') {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return index
    .filter(({ p }) => !theme || p.theme === theme)
    .map((e) => {
      let score = 0;
      for (const w of words) {
        const s = e.title.includes(w) ? (wordStart(e.title, w) ? 12 : 8)
          : e.tags.includes(w) ? (wordStart(e.tags, w) ? 6 : 3)
            : w.length > 2 && e.body.includes(w) ? (wordStart(e.body, w) ? 2 : 1) : 0;
        if (!s) return null;
        score += s;
      }
      return { p: e.p, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.p);
}

// ------------------------------------------------------------ shared pieces
export function starButton(p) {
  const on = visitor.has(p.slug);
  return `<button type="button" class="star" data-star="${p.slug}" aria-pressed="${on}" aria-label="Shortlist ${p.title}" title="Shortlist"><span aria-hidden="true">${on ? '★' : '☆'}</span></button>`;
}
const row = (p) => `
  <li class="dk-row">
    <a href="${p.href}" data-link>
      <span class="dk-no mono">${p.no || 'SUB'}</span>
      <span class="dk-main"><b>${p.title}</b><small>${p.tagline}</small><i class="mono">${p.theme} · ${p.stack.slice(0, 3).join(' · ')}</i></span>
    </a>
    ${starButton(p)}
  </li>`;
const niceDate = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// ------------------------------------------------------------ the desk
export function createDesk({ scout }) {
  const dlg = $('#desk');
  const input = $('#dkInput');
  const state = { tab: 'projects', theme: '', a: 9, b: 11 };
  const panels = {
    projects() {
      $('#dkThemes').innerHTML = ['', ...THEMES].map((t) =>
        `<button type="button" data-theme-filter="${t}" aria-pressed="${state.theme === t}">${t || 'All'}<span class="mono">${t ? allProjects.filter((p) => p.theme === t).length : allProjects.length}</span></button>`).join('');
      const found = search(input.value, state.theme);
      $('#dkCount').textContent = `${found.length} ${found.length === 1 ? 'project' : 'projects'}`;
      $('#dkResults').innerHTML = found.map(row).join('');
      $('#dkEmpty').hidden = found.length > 0;
    },
    shortlist() {
      const list = visitor.shortlist.map((s) => bySlug[s]);
      $('#dkShortlist').innerHTML = list.map(row).join('');
      $('#dkShortEmpty').hidden = list.length > 0;
      $('#dkShortActions').hidden = !list.length;
    },
    compare() {
      const options = (sel) => squad.map((p) => `<option value="${p.no}" ${p.no === sel ? 'selected' : ''}>#${p.no} ${p.title}</option>`).join('');
      $('#dkA').innerHTML = options(state.a);
      $('#dkB').innerHTML = options(state.b);
      const [a, b] = [state.a, state.b].map((no) => allProjects.find((p) => p.no === no));
      const max = Math.max(a.commits, b.commits);
      const shared = a.stack.filter((t) => b.stack.includes(t));
      const chips = (p) => `<div class="chips sm">${p.stack.map((t) => `<span class="${shared.includes(t) ? 'shared' : ''}">${t}</span>`).join('')}</div>`;
      const bar = (p) => `<span class="vs-bar"><i style="--w:${p.commits / max}"></i></span><b class="vs-num">${p.commits}</b>`;
      const links = (p) => `<a href="${p.href}" data-link>Open card</a><a href="${p.repo}" target="_blank" rel="noopener">GitHub ↗</a>${p.live ? `<a href="${p.live}" target="_blank" rel="noopener">Live demo ↗</a>` : ''}<a href="${projectDoc(p.title)}" target="_blank" rel="noopener" data-doc>Document ↗</a>`;
      const rows = [
        ['Position', a.posName, b.posName],
        ['Theme', a.theme, b.theme],
        ['Built for', a.event, b.event],
        ['Commits', bar(a), bar(b)],
        ['Highlight', a.points[0], b.points[0]],
        ['Stack', chips(a), chips(b)],
        ['See more', `<span class="vs-links">${links(a)}</span>`, `<span class="vs-links">${links(b)}</span>`],
      ];
      $('#dkVersus').innerHTML = `
        <thead><tr><td></td><th scope="col">${a.title}</th><th scope="col">${b.title}</th></tr></thead>
        <tbody>${rows.map(([k, x, y]) => `<tr><th scope="row" class="mono">${k}</th><td>${x}</td><td>${y}</td></tr>`).join('')}</tbody>`;
      $('#dkShared').textContent = a === b ? 'Pick two different starters to compare them.'
        : shared.length ? `Both use ${shared.join(', ')}.` : 'No shared tools listed: these two play very different games.';
    },
    news() {
      const since = visitor.newsRead;
      $('#dkNews').innerHTML = news.map((n) => `
        <li><a href="${n.href}" data-link>
          <span class="mono">${niceDate(n.date)}${n.date > since ? ' <em>NEW</em>' : ''}</span><b>${n.title}</b><small>${n.text}</small></a></li>`).join('');
      visitor.readNews();
    },
  };

  function setTab(tab) {
    state.tab = tab;
    $$('[data-tab]', dlg).forEach((b) => {
      const on = b.dataset.tab === tab;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    $$('[data-panel]', dlg).forEach((p) => { p.hidden = p.dataset.panel !== tab; });
    panels[tab]();
    $('.dk-body', dlg).scrollTop = 0;
    if (tab === 'compare') scout.award('headtohead');
  }

  function renderCounts() {
    const n = visitor.shortlist.length, unread = visitor.unread();
    $('#dkShortCount').textContent = n || '';
    $('#dkNewsDot').hidden = !unread;
    $('#deskDot').hidden = !unread;
    $('#deskBtn').setAttribute('aria-label', `Open the scouting desk: search, shortlist and news${unread ? ` (${unread} new)` : ''}`);
    $$('[data-star]').forEach((b) => {
      const on = visitor.has(b.dataset.star);
      b.setAttribute('aria-pressed', String(on));
      b.firstElementChild.textContent = on ? '★' : '☆';
    });
  }
  visitor.onChange(renderCounts);

  const api = {
    get isOpen() { return dlg.open; },
    open(tab = 'projects') {
      if (!dlg.open) dlg.showModal();
      setTab(tab);
      if (tab === 'projects') { input.focus(); input.select(); }
    },
    close() { if (dlg.open) dlg.close(); },
  };

  // -------- events
  $('#deskBtn').addEventListener('click', () => api.open());
  $('#dkClose').addEventListener('click', () => api.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) { api.close(); return; }                     // backdrop
    const tab = e.target.closest('[data-tab]');
    if (tab) setTab(tab.dataset.tab);
    const theme = e.target.closest('[data-theme-filter]');
    if (theme) {
      state.theme = theme.dataset.themeFilter;
      panels.projects();
      $(`[data-theme-filter="${state.theme}"]`, dlg).focus();          // the chips were redrawn
    }
    if (e.target.closest('a[data-link]')) api.close();
  });
  input.addEventListener('input', () => panels.projects());
  $('#dkA').addEventListener('change', (e) => { state.a = +e.target.value; panels.compare(); });
  $('#dkB').addEventListener('change', (e) => { state.b = +e.target.value; panels.compare(); });

  dlg.addEventListener('keydown', (e) => {
    const tabs = $$('[data-tab]', dlg), onTab = tabs.indexOf(document.activeElement);
    if (onTab >= 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const next = tabs[(onTab + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      setTab(next.dataset.tab); next.focus(); e.preventDefault();
    }
    if (state.tab !== 'projects') return;
    const links = $$('#dkResults a');
    const at = links.indexOf(document.activeElement);
    if (document.activeElement === input && e.key === 'Enter' && links[0]) { e.preventDefault(); links[0].click(); }
    else if (e.key === 'ArrowDown' && (at >= 0 || document.activeElement === input) && links[at + 1]) { e.preventDefault(); links[at + 1].focus(); }
    else if (e.key === 'ArrowUp' && at >= 0) { e.preventDefault(); (links[at - 1] || input).focus(); }
  });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-star]');
    if (!b) return;
    const p = bySlug[b.dataset.star];
    const on = visitor.toggle(p.slug);
    toast({ kind: 'xp', title: on ? 'Added to your shortlist' : 'Removed from your shortlist', text: p.title });
    if (on) scout.award('shortlist');
    if (state.tab === 'shortlist' && dlg.open) { panels.shortlist(); $('[data-tab="shortlist"]', dlg).focus(); }
  });

  const listText = () => visitor.shortlist.map((s) => `• ${bySlug[s].title}: ${location.origin}${location.pathname}${bySlug[s].href}`).join('\n');
  $('#dkEmail').addEventListener('click', () => {
    const body = `Hi Swayam,\n\nI went through your stadium and shortlisted these projects:\n\n${listText()}\n\nI'd like to talk about them.\n`;
    location.href = `mailto:${profile.email}?subject=${encodeURIComponent('Your projects: my shortlist')}&body=${encodeURIComponent(body)}`;
  });
  $('#dkCopy').addEventListener('click', async () => {
    const label = $('#dkCopy');
    try { await navigator.clipboard.writeText(listText()); label.textContent = 'Copied'; }
    catch { label.textContent = 'Copying is blocked here'; }
    setTimeout(() => { label.textContent = 'Copy the list'; }, 1800);
  });

  renderCounts();
  return api;
}

// ------------------------------------------------------------ match tickets
export function createTickets({ onChoose }) {
  const dlg = $('#tickets');
  $('#ticketList').innerHTML = passes.map((p) => `
    <button type="button" class="ticket" data-pass="${p.id}">
      <span class="tk-stub"><small class="mono">GATE</small><b>${p.gate}</b></span>
      <span class="tk-main"><b>${p.name}</b><small>${p.line}</small><i class="mono">${p.plan.length} STOPS</i></span>
    </button>`).join('');
  const mark = () => $$('[data-pass]', dlg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pass === visitor.pass)));
  dlg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pass]');
    if (!b) return;
    visitor.choose(b.dataset.pass);
    dlg.close();
    onChoose(visitor.current());
  });
  $('#ticketSkip').addEventListener('click', () => dlg.close());
  // closing by any means counts as an answer, so the question is asked only once
  dlg.addEventListener('close', () => { if (!visitor.asked) { visitor.asked = true; visitor.save(); } });
  return { open() { mark(); if (!dlg.open) dlg.showModal(); } };
}
