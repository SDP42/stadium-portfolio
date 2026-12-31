// Checks src/data.js before every build: required fields, matching description lengths
// (the site's cards are designed around them) and a project document for every project.
import { squad, bench, projectDoc, THEMES, allProjects, passes, news, wins } from '../src/data.js';
import { moves } from '../src/moves.js';
import { existsSync } from 'node:fs';

const errors = [];
const need = ['no', 'pos', 'title', 'repo', 'commits', 'tagline', 'about', 'points', 'stack'];
const range = (name, values, min, max) => values.forEach(([title, v]) => { if (v < min || v > max) errors.push(`${title}: ${name} is ${v} characters (want ${min}-${max})`); });

if (squad.length !== 11) errors.push(`Starting XI has ${squad.length} players, not 11`);
if (new Set(squad.map((p) => p.no)).size !== squad.length) errors.push('Shirt numbers must be unique');
squad.forEach((p) => need.forEach((k) => { if (p[k] == null) errors.push(`${p.title || '?'}: missing ${k}`); }));
range('tagline', squad.map((p) => [p.title, p.tagline.length]), 55, 68);
range('about', squad.map((p) => [p.title, p.about.length]), 180, 200);
range('point', squad.flatMap((p) => p.points.map((x) => [p.title, x.length])), 52, 70);
range('bench tagline', bench.map((b) => [b.title, b.tagline.length]), 76, 88);
[...squad, ...bench].forEach((p) => {
  const doc = projectDoc(p.title);
  if (!doc) errors.push(`${p.title}: no project document mapped`);
  else if (!existsSync(new URL(`../public${doc}`, import.meta.url))) errors.push(`${p.title}: ${doc} is missing`);
});

const KINDS = ['wave', 'chat', 'bars', 'graph', 'table', 'gates', 'cards', 'doc', 'sum', 'chart'];
squad.forEach(({ no, title }) => {
  const m = moves[no];
  if (!m || m.steps.length !== 4 || m.goal?.length !== 2) { errors.push(`${title}: The Move needs four steps and a goal`); return; }
  m.steps.forEach(([name, say, kind]) => { if (!KINDS.includes(kind) || say.length > 100) errors.push(`${title}, "${name}": unknown picture, or a caption of ${say.length} characters (at most 100)`); });
});

const routes = new Set(['#/stadium', '#/squad', '#/goal', '#/skills', '#/about', '#/honours', '#/bench', '#/resume', '#/penalty', '#/kickabout', '#/contact', '#/', ...squad.map((p) => `#/move/${p.no}`), ...allProjects.map((p) => p.href)]);
allProjects.forEach((p) => { if (!THEMES.includes(p.theme)) errors.push(`${p.title}: no valid theme`); });
if (new Set(allProjects.map((p) => p.slug)).size !== allProjects.length) errors.push('Project slugs must be unique');
passes.forEach((v) => v.plan.forEach(([href]) => { if (!routes.has(href)) errors.push(`${v.name} pass: ${href} is not a route`); }));
news.forEach((n, i) => {
  if (!routes.has(n.href)) errors.push(`News "${n.title}": ${n.href} is not a route`);
  if (Number.isNaN(Date.parse(n.date)) || (i && n.date > news[i - 1].date)) errors.push(`News "${n.title}": dates must be valid and newest first`);
});

if (new Set(wins.map((w) => w.id)).size !== wins.length) errors.push('Win ids must be unique');
wins.forEach((w) => {
  if (![1, 2, 3].includes(w.place) || !['Hackathon', 'Ideathon'].includes(w.kind) || !w.alt) errors.push(`${w.title}: needs a place from 1 to 3, a kind and alt text`);
  if (w.project && !allProjects.some((p) => p.title === w.project)) errors.push(`${w.title}: no project called ${w.project}`);
  [`${w.id}.webp`, `${w.id}-small.webp`].forEach((f) => { if (!existsSync(new URL(`../public/wins/${f}`, import.meta.url))) errors.push(`${w.title}: public/wins/${f} is missing`); });
});

if (errors.length) { console.error('data check failed:\n  ' + errors.join('\n  ')); process.exit(1); }
console.log(`data check passed: ${squad.length} starters, ${bench.length} on the bench, ${squad.length + bench.length} project documents`);
