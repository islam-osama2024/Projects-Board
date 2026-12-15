#!/usr/bin/env bash
# Refresh data/snapshot.json and data/log.json from the GitHub API (read-only).
# Uses GITHUB_TOKEN when set (Actions passes secrets.GITHUB_TOKEN), which lifts
# the rate limit far above the unauthenticated 60 requests/hour shared per IP;
# one refresh costs about 17 requests. Without a token it still works locally.
set -euo pipefail
cd "$(dirname "$0")/.."
UA="projects-board"
AUTH=()
if [ -n "${GITHUB_TOKEN:-}" ]; then
  AUTH=(-H "Authorization: Bearer $GITHUB_TOKEN")
fi
mkdir -p raw data
echo "1/5 account + repo list"
curl -sf ${AUTH[@]+"${AUTH[@]}"} -H "User-Agent: $UA" https://api.github.com/users/islam-osama2024 -o raw/user.json
curl -sf ${AUTH[@]+"${AUTH[@]}"} -H "User-Agent: $UA" "https://api.github.com/users/islam-osama2024/repos?per_page=100&sort=pushed&direction=desc" -o raw/repos.json
echo "2/5 commits per repo"; rm -f raw/commits-*.json; node scripts/fetch-commits.mjs
echo "3/5 build snapshot"; node scripts/build-snapshot.mjs
echo "4/5 files per commit (blobless git clone)"; node scripts/enrich-files.mjs
echo "5/5 rebuild the log"; node scripts/build-log.mjs
echo "done. run: npm run build && npm run serve"
