#!/usr/bin/env bash
# Run from ai-backend in Git Bash. Keep credentials inside this subshell.
(
  set +x
  set -eu
  unset GEMINI_API_KEY QDRANT_INGEST_API_KEY QDRANT_READ_API_KEY QDRANT_URL
  case "${1:-}" in
    local) ;;
    ingest|evaluate|answers)
      read -r -p 'Qdrant cluster HTTPS endpoint> ' QDRANT_URL
      export QDRANT_URL
      if [[ "$1" == ingest ]]; then
        read -rs -p 'Temporary Qdrant manage key (hidden)> ' QDRANT_INGEST_API_KEY
        export QDRANT_INGEST_API_KEY
      else
        read -rs -p 'Qdrant read-only key (hidden)> ' QDRANT_READ_API_KEY
        export QDRANT_READ_API_KEY
      fi
      printf '\n'
      ;;
    *) echo 'Choose local, ingest, evaluate or answers.' >&2; exit 2 ;;
  esac
  read -rs -p 'Gemini API key (hidden)> ' GEMINI_API_KEY
  printf '\n'
  export GEMINI_API_KEY
  if [[ "$1" == answers ]]; then
    .venv/Scripts/python.exe -m evaluation.gemini_answers
  else
    .venv/Scripts/python.exe -m evaluation.gemini_retrieval "$1"
  fi
)
