# Projects Board

A dashboard over my GitHub repositories: what changed today, this week and this month, a weekly
and monthly report, and a log of every change grouped by project. Arabic first (RTL) with an
English toggle. Mobile first, checked at 390 / 768 / 1440.

Live: https://islam-osama2024.github.io/Projects-Board/

![Projects Board dashboard](screenshot.png)

TypeScript source, compiled to plain ES modules. No framework, no bundler, no runtime dependency.
The only dev dependency is `typescript`.

## Layout

```
index.html            page shell, loads dist/js/main.js
src/
  types.ts            Snapshot, Repo, Commit, LogEntry and the computed day/week/month groups
  i18n.ts             all visible text, Arabic and English
  main.ts             grouping, rendering, chart tooltip, tabs
assets/css/           style.css, fonts.css
assets/fonts/         IBM Plex Sans Arabic (SIL OFL), self-hosted
data/snapshot.json    cached copy of the public GitHub API: repos and commits
data/log.json         the log, one entry per commit
dist/js/              compiled output (committed so GitHub Pages can serve it)
scripts/              refresh scripts
tsconfig.json
```

## Build and run

```bash
npm install          # installs typescript
npm run build        # src/*.ts -> dist/js/*.js
npm run serve        # http://localhost:8099 (the page fetches JSON, so it needs a server)
```

## Refresh the data

```bash
npm run update       # fetch from the GitHub API, rebuild snapshot.json and log.json
npm run build
```

Public API only, no token. The limit is 60 requests per hour and a refresh uses about 17. The page
never calls the API; it reads the cached JSON, so it works when the API is rate limited.

## How the numbers work

Today, this week and this month are computed in the browser from the commit dates (Africa/Cairo),
so new commits land in the right bucket with no code change. "Files touched" is the sum of files
changed per commit, so a file edited three times counts three times. Commits cover the last 200
days, up to 100 per repo. Forks and empty repos are skipped.

## Deploy

GitHub Pages, branch `main`, folder `/`. Commit `dist/js` after building.
