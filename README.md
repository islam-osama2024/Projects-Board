# Projects Board

A dashboard over my GitHub repositories: what changed today, what changed this week, and a
weekly / monthly report that reads in a minute.

Live page: https://islam-osama2024.github.io/Projects-Board/

Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies, no API token.
Arabic first (RTL) with an English toggle. Checked at 390 / 768 / 1440.

## Views

- **Board** — the week in numbers, the week-over-week delta, a 14-day chart (changes and files
  touched), where the changes went, and one card per repo with the actual changes in plain words.
- **Weekly / Monthly report** — totals, busiest repo, busiest day, per-repo rows, idle repos.
- **Log** — every change, newest first, grouped by day, filterable by project.

## What is in here

`index.html` is the whole page: styles, script, fonts and the cached data are inlined, so it works
as a single static file with no network calls at all. The source project builds it from a
`snapshot.json` cache of the public GitHub API (repos + commits, read-only).

Day, week and month grouping is computed from the commit dates in the browser (Africa/Cairo).

## Notes

- "Files touched" is the number of files each commit changed, summed. A file edited three times
  counts three times.
- Forks and repos with no commits are skipped.
- Only public repositories and their commits are in this page. Nothing private.
- Fonts: IBM Plex Sans Arabic, self-hosted (SIL OFL).

## Deploy

GitHub Pages, branch `main`, folder `/`. There is no build step.
