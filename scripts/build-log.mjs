// Builds data/log.json from data/snapshot.json: one entry per commit, grouped by project in the page.
// Commits only. Nothing hand-written is ever added to this file.
import fs from 'node:fs';
const snap = JSON.parse(fs.readFileSync('data/snapshot.json', 'utf8'));
const TZ = 'Africa/Cairo';
const dayKey = iso => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const entries = snap.commits.map(c => ({
  id: 'c-' + c.short, date: dayKey(c.date), ts: c.date, project: c.repo, project_kind: 'repo',
  text: c.subject, ar: null, en: null, source: 'commit', refs: [c.url],
})).sort((a, b) => b.ts.localeCompare(a.ts));
const prev = JSON.parse(fs.readFileSync('data/log.json', 'utf8'));
fs.writeFileSync('data/log.json', JSON.stringify({ schema: 1, private: false, about: prev.about, fields: prev.fields, entries }, null, 1));
console.log('log entries', entries.length);
