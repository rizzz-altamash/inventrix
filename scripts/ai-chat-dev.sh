#!/usr/bin/env bash
# Run from the repository root in Git Bash.
(
  set +x
  set -eu
  unset QDRANT_READ_API_KEY QDRANT_INGEST_API_KEY MONGODB_READONLY_URI GEMINI_API_KEY
  case "${1:-}" in
    gemini)
      read -r -p 'Qdrant cluster HTTPS endpoint> ' QDRANT_URL
      read -rs -p 'Read-only Qdrant key (hidden)> ' QDRANT_READ_API_KEY
      printf '\n'
      read -rs -p 'Gemini key (hidden)> ' GEMINI_API_KEY
      export QDRANT_URL QDRANT_READ_API_KEY GEMINI_API_KEY
      ;;
    inventory)
      read -rs -p 'Dedicated read-only MongoDB URI including database (hidden)> ' MONGODB_READONLY_URI
      export MONGODB_READONLY_URI
      ;;
    *) echo 'Choose gemini or inventory.' >&2; exit 2 ;;
  esac
  printf '\n'
  node scripts/ai-chat-dev.mjs "$1"
)
