// Enrich snapshot.json with per-commit "files touched" counts.
// Source: blobless git clone of each public repo (no login, read-only). Optional:
// the page still works if `files` is null, it just shows commits only.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const snap = JSON.parse(fs.readFileSync('data/snapshot.json','utf8'));
const dir = '/tmp/gh-clones';
fs.mkdirSync(dir, {recursive:true});
const counts = new Map();
for (const r of snap.repos) {
  const path = `${dir}/${r.name}`;
  if (!fs.existsSync(path)) {
    try { execFileSync('git',['clone','--filter=blob:none','--no-checkout','--quiet',`${r.url}.git`,path],{stdio:'pipe'}); }
    catch(e){ console.log('clone failed', r.name); continue; }
  } else {
    try { execFileSync('git',['-C',path,'fetch','--quiet','--filter=blob:none','origin'],{stdio:'pipe'}); } catch(e){}
  }
  let out = '';
  try { out = execFileSync('git',['-C',path,'log','--all','--name-only','--pretty=format:@@%H'],{maxBuffer:1024*1024*200}).toString(); }
  catch(e){ console.log('log failed', r.name); continue; }
  let sha = null, n = 0;
  const flush = () => { if (sha) counts.set(sha, n); };
  for (const line of out.split('\n')) {
    if (line.startsWith('@@')) { flush(); sha = line.slice(2).trim(); n = 0; }
    else if (line.trim()) n++;
  }
  flush();
  console.log(r.name, 'parsed');
}
let filled = 0;
for (const c of snap.commits) { if (counts.has(c.sha)) { c.files = counts.get(c.sha); filled++; } }
snap.files_source = 'git log --name-only over a blobless clone (public, no login)';
fs.writeFileSync('data/snapshot.json', JSON.stringify(snap, null, 1));
console.log('filled', filled, 'of', snap.commits.length, 'still null', snap.commits.filter(c=>c.files===null).length);
