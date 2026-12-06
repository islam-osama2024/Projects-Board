#!/usr/bin/env bash
# Refresh data/snapshot.json and data/log.json from the public GitHub API (no token, read-only).
# Unauthenticated limit is 60 requests/hour; one refresh costs about 17.
set -euo pipefail
cd "$(dirname "$0")/.."
UA="projects-board"
mkdir -p raw data
echo "1/5 account + repo list"
curl -sf -H "User-Agent: $UA" https://api.github.com/users/islam-osama2024 -o raw/user.json
curl -sf -H "User-Agent: $UA" "https://api.github.com/users/islam-osama2024/repos?per_page=100&sort=pushed&direction=desc" -o raw/repos.json
echo "2/5 commits per repo"; rm -f raw/commits-*.json; node scripts/fetch-commits.mjs
echo "3/5 build snapshot"; node scripts/build-snapshot.mjs
echo "4/5 files per commit (blobless git clone)"; node scripts/enrich-files.mjs
echo "5/5 rebuild the log"; node scripts/build-log.mjs
echo "done. run: npm run build && npm run serve"
