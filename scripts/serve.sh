#!/usr/bin/env bash
# Preview locally: http://localhost:8099  (the page fetches its JSON, so it needs a server)
cd "$(dirname "$0")/.."
python3 -m http.server 8099
