import fs from 'node:fs';
const repos = JSON.parse(fs.readFileSync('raw/repos.json','utf8'));
const since = new Date(Date.now() - 1000*60*60*24*200).toISOString();
const headers = {'Accept':'application/vnd.github+json','User-Agent':'eslam-dash'};
if (process.env.GITHUB_TOKEN) headers['Authorization'] = `Bearer ${process.env.GITHUB_TOKEN}`;
let n = 0;
for (const r of repos) {
  const out = `raw/commits-${r.name.replace(/[^A-Za-z0-9_.-]/g,'_')}.json`;
  if (fs.existsSync(out)) { continue; }
  const url = `https://api.github.com/repos/${r.full_name}/commits?per_page=100&since=${since}`;
  const res = await fetch(url, {headers});
  const txt = await res.text();
  fs.writeFileSync(out, txt);
  let info = '';
  try { const j = JSON.parse(txt); info = Array.isArray(j) ? `${j.length} commits` : (j.message||''); } catch(e){ info = 'parse err'; }
  console.log(`${res.status} ${r.name}: ${info}  remaining=${res.headers.get('x-ratelimit-remaining')}`);
  n++;
  await new Promise(s=>setTimeout(s,300));
}
