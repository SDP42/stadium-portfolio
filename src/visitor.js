// What this visitor chose: their match ticket, how far along its route they are, a
// shortlist of projects and the last news they read. Kept in their own browser only.
import { passes, news, allProjects } from './data.js';

const KEY = 'sdp42fc.visitor.v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const d = load();
const slugs = new Set(allProjects.map((p) => p.slug));
const listeners = [];

export const visitor = {
  pass: passes.some((p) => p.id === d.pass) ? d.pass : null,
  asked: !!d.asked,
  done: new Set(d.done || []),
  shortlist: (d.shortlist || []).filter((s) => slugs.has(s)),
  newsRead: d.newsRead || '',

  onChange(fn) { listeners.push(fn); },
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ pass: this.pass, asked: this.asked, done: [...this.done], shortlist: this.shortlist, newsRead: this.newsRead }));
    } catch { /* private mode: everything still works for this visit */ }
    listeners.forEach((fn) => fn(this));
  },

  choose(id) { this.asked = true; if (id !== this.pass) { this.pass = id; this.done = new Set(); } this.save(); },
  current() { return passes.find((p) => p.id === this.pass) || null; },
  // a stop counts once visited, in any order
  visit(href) {
    const p = this.current();
    if (!p || this.done.has(href) || !p.plan.some(([h]) => h === href)) return false;
    this.done.add(href);
    this.save();
    return p.plan.every(([h]) => this.done.has(h));
  },
  nextStop() { const p = this.current(); return p ? p.plan.find(([h]) => !this.done.has(h)) || null : null; },

  has(slug) { return this.shortlist.includes(slug); },
  toggle(slug) {
    const on = !this.has(slug);
    this.shortlist = on ? [...this.shortlist, slug] : this.shortlist.filter((s) => s !== slug);
    this.save();
    return on;
  },

  unread() { return news.filter((n) => n.date > this.newsRead).length; },
  readNews() { if (this.newsRead !== news[0].date) { this.newsRead = news[0].date; this.save(); } },
};
