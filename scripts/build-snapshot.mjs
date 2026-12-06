// Step 2 of the refresh: turn the raw API responses into data/snapshot.json.
// Every commit keeps its real ISO date; the page does the day/week/month maths
// at render time, so new commits land in the right bucket without touching code.
import fs from 'node:fs';

const reposRaw = JSON.parse(fs.readFileSync('raw/repos.json', 'utf8'));
const account = JSON.parse(fs.readFileSync('raw/user.json', 'utf8'));
const key = n => n.replace(/[^A-Za-z0-9_.-]/g, '_');

const repos = [];
const commits = [];
for (const r of reposRaw) {
  if (r.fork) continue;                       // skip forks
  let list = [];
  try { list = JSON.parse(fs.readFileSync(`raw/commits-${key(r.name)}.json`, 'utf8')); } catch (e) {}
  if (!Array.isArray(list) || list.length === 0) { console.log('skip empty repo:', r.name); continue; }

  repos.push({
    name: r.name,
    full_name: r.full_name,
    url: r.html_url,
    pages_url: r.has_pages ? `https://${r.owner.login.toLowerCase()}.github.io/${r.name}/` : null,
    description: r.description || '',
    language: r.language || null,
    stars: r.stargazers_count,
    created_at: r.created_at,
    pushed_at: r.pushed_at,
    default_branch: r.default_branch,
    topics: r.topics || [],
  });

  for (const c of list) {
    commits.push({
      repo: r.name,
      sha: c.sha,
      short: c.sha.slice(0, 7),
      date: (c.commit.author && c.commit.author.date) || c.commit.committer.date,
      subject: c.commit.message.split('\n')[0].trim(),
      files: null,                             // filled by enrich-files.mjs
      bot: /\[bot\]$/.test((c.author && c.author.login) || ''),
      url: c.html_url,
    });
  }
}
commits.sort((a, b) => b.date.localeCompare(a.date));

const snapshot = {
  schema: 1,
  generated_at: new Date().toISOString(),
  source: 'GitHub REST API (public, unauthenticated, read-only)',
  account: {
    login: account.login, name: account.name, avatar_url: account.avatar_url,
    html_url: account.html_url, bio: account.bio, public_repos: account.public_repos,
  },
  repos,
  commits,
};
fs.writeFileSync('data/snapshot.json', JSON.stringify(snapshot, null, 1));
console.log(`snapshot: ${repos.length} repos, ${commits.length} commits`);
