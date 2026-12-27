#!/usr/bin/env bash
# Git Bash and POSIX terminals. Do not persist operator credentials.
set +x
set -euo pipefail
cd "$(dirname "$0")/.."
python=.venv/Scripts/python.exe
if [[ ! -x "$python" ]]; then python=.venv/bin/python; fi
read -rsp 'Temporary Qdrant manage key (hidden)> ' QDRANT_INGEST_API_KEY
echo
[[ -n "$QDRANT_INGEST_API_KEY" ]] || exit 1
export QDRANT_INGEST_API_KEY
"$python" -m scripts.setup_uploads
