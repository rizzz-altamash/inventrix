#!/usr/bin/env bash
# Run from ai-backend in Git Bash. Keep credentials inside this subshell.
(
  set +x
  set -eu
  unset GEMINI_API_KEY QDRANT_INGEST_API_KEY QDRANT_READ_API_KEY QDRANT_URL
  case "${1:-}" in
    local) ;;
    ingest|evaluate|answers|guardrails)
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
    *) echo 'Choose local, ingest, evaluate, answers or guardrails.' >&2; exit 2 ;;
  esac
  read -rs -p 'Gemini API key (hidden)> ' GEMINI_API_KEY
  printf '\n'
  export GEMINI_API_KEY
  if [[ "$1" == answers || "$1" == guardrails ]]; then
    .venv/Scripts/python.exe -m evaluation.gemini_answers "$1"
  else
    .venv/Scripts/python.exe -m evaluation.gemini_retrieval "$1"
  fi
)
