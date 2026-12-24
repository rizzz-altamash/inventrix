# Inventrix AI service

Phase 1B adds a signed access check to the Phase 1A probes. No inventory,
chat, model, or database integration is enabled in Python. Keep the service
on loopback with one worker for local testing.

## Windows setup in Git Bash

Run from the repository root. The original development workspace has uv
0.14.0 in the ignored `.tools` directory. On a fresh clone, install
[uv](https://docs.astral.sh/uv/getting-started/installation/) 0.14.0 on PATH.
Use standard Windows x64 CPython, since MSYS2 Python uses a different ABI.

```bash
cd ai-backend
UV=uv
if [ -x .tools/uv.exe ]; then UV=./.tools/uv.exe; fi
export UV_PYTHON_INSTALL_DIR="$(pwd -W)/.tools/python"
export UV_CACHE_DIR="$(pwd -W)/.tools/cache"
export UV_MANAGED_PYTHON=1
"$UV" python install 3.14.11 --no-bin --no-registry
"$UV" sync --locked --no-build
"$UV" run --locked pytest -q
"$UV" run --locked uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

The first sync needs package access. Subsequent syncs can use `--offline`
with a populated cache. Keep the lockfile under version control. Review
dependency changes before regenerating it with `uv lock`. Use
`uv sync --locked --no-dev` for a runtime-only environment.

For the already provisioned workspace, these commands also work directly
from `ai-backend/` without activation or changes to PATH.

```bash
.venv/Scripts/python.exe -m pytest -q
.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

## Manual checks

From another Git Bash terminal, inspect the JSON, response status,
unique X-Request-ID values and Cache-Control headers.

```bash
curl -i http://127.0.0.1:8000/health
curl -i http://127.0.0.1:8000/ready
curl -i -X POST http://127.0.0.1:8000/health
curl -i http://127.0.0.1:8000/missing
```

Expect 200, 200, 405 and 404 respectively. Stop the server with Ctrl+C.
Health reports the process version. Readiness returns 503 outside the active
application lifespan. Neither probe checks external dependencies.
Protected endpoints use the `/v1` prefix.

## Signed access check

Run this opt-in check from the repository root in Git Bash after installing
the Python dependencies. It generates an ephemeral RSA key pair, mocks
membership and session data, starts Uvicorn on an ephemeral loopback port,
and sends the same signed request twice. Expect 204 followed by 401.

```bash
INVENTRIX_TEST_AI=1 node --test tests/security/aiGateway.test.mjs
```

The check requires no real environment files. Without configuration the
access endpoints return 503 and the probes still work. For a separately
authorized integration, Next.js uses server-only INVENTRIX_AI_URL (origin)
and INVENTRIX_AI_PRIVATE_KEY (dedicated RSA private PEM, at least 2048 bits).
FastAPI receives only the matching INVENTRIX_AI_PUBLIC_KEY (SPKI PEM).
Both accept escaped newlines. Replace the key pair together during a
maintenance window. Never reuse the NextAuth secret or expose signing keys
in browser variables.

POST /api/ai/access requires same-origin, a current organization session,
the matching X-Inventrix-Workspace header and an empty request. The gateway
issues a 30-second RS256 assertion for POST /v1/access only. The signed
payload is readable. Use HTTPS outside local development and keep tokens
out of logs. Replay tracking is local to the process and resets on restart.
This grant cannot authorize a business read.

## Configuration and privacy

The service reads process variables only. The placeholder file documents
defaults. No dotenv file is loaded and no keys are needed.

| Variable | Default | Allowed values |
| --- | --- | --- |
| INVENTRIX_AI_ENVIRONMENT | development | development, test, production |
| INVENTRIX_AI_LOG_LEVEL | INFO | DEBUG, INFO, WARNING, ERROR |
| INVENTRIX_AI_DOCS_ENABLED | true | Boolean |
| INVENTRIX_AI_PUBLIC_KEY | empty | RSA public PEM or empty to disable access checks |

Only development mode can expose `/docs` and `/openapi.json`. Swagger UI
loads browser assets from a CDN. Use the JSON endpoint for offline inspection.
Set the environment explicitly outside development.

The service emits JSON request events with a generated ID, HTTP method,
route template, status and duration. Unmatched paths are masked. Request
bodies, headers, query strings and exception details are excluded. Uvicorn
startup messages are separate. Keep raw access logging off in any proxy.
The error envelope contains a stable code, safe message and request ID.
The readiness probe uses a dedicated status response.

See the [roadmap](../docs/RAG_ROADMAP.md) for subsequent approval boundaries.
