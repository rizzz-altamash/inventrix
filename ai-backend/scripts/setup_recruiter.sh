#!/usr/bin/env bash
# Interactive operator command. Never persist the temporary credentials.
set +x
set -euo pipefail
cd "$(dirname "$0")/.."
python=.venv/Scripts/python.exe
if [[ ! -x "$python" ]]; then python=.venv/bin/python; fi
"$python" -m scripts.publish_recruiter
(
  read -rsp 'Temporary Qdrant manage key (hidden)> ' QDRANT_INGEST_API_KEY
  echo
  read -rsp 'Temporary MongoDB URI with find + insert on recruiter_products (hidden)> ' MONGODB_INGEST_URI
  echo
  [[ -n "$QDRANT_INGEST_API_KEY" && -n "$MONGODB_INGEST_URI" ]] || exit 1
  export QDRANT_INGEST_API_KEY MONGODB_INGEST_URI
  "$python" -m scripts.publish_recruiter --publish
)
"$python" -m scripts.publish_recruiter --check
