# Native Render release checklist

This is a preparation guide. Deployment, account changes, real data and provider traffic require separate approval. Keep public MIRA disabled until the release checks pass.

## Service settings

Create a native Python [web service](https://render.com/docs/web-services) rooted at `ai-backend`. Keep `uv.lock` there. Set [PYTHON_VERSION](https://render.com/docs/python-version) to `3.14.11` and [UV_VERSION](https://render.com/docs/uv-version) to `0.14.0`. Confirm Linux interpreter and wheel availability in a clean staging build. Avoid changing the lock as part of deployment.

Build command

~~~bash
uv sync --locked --no-dev --no-install-project
~~~

Start command

~~~bash
.venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port "$PORT" --workers 1 --no-access-log --no-proxy-headers
~~~

Use `/health` for process health, including during deliberate disablement. Require `/ready` and an authorized synthetic smoke check before enabling the web entry point. One worker limits duplicated Python, NumPy, SDK, PDF and vector memory. Measure resident and peak memory under concurrent cold starts, parsing, embeddings, index verification and cancellation. The local Windows run does not establish a safe Render instance size. Leave room for two cached snapshots, up to 12 PDFs and 8 MiB of input per snapshot, decompression and concurrent tasks. Async cancellation cannot stop an already running blocking SDK call.

## Trust and configuration

- Render requires `INVENTRIX_AI_ENVIRONMENT=production`. Use `INVENTRIX_AI_DOCS_ENABLED=false`, `INVENTRIX_AI_LOG_LEVEL=INFO` and initially `INVENTRIX_AI_ENABLED=false`. Production hides OpenAPI and docs. Never ship .env files.
- Enable only after processing approval with `INVENTRIX_AI_DATA_APPROVED=true`. Set `INVENTRIX_AI_PUBLIC_KEY` to the verification PEM. Keep `INVENTRIX_AI_PRIVATE_KEY` exclusively on the Next.js server. Use a separate NextAuth secret. Verify matching keys with short-lived body-bound assertions, rejected replays and tenant checks. Rotate while disabled.
- Use a dedicated `MONGODB_READONLY_URI` with read-only rights to required application collections. Supply a different named database via `INVENTRIX_AI_STATE_URI` with rights to read, write and create the TTL index on ai_security. Check effective privileges, allowed network origins, TLS and cross-worker replay and quota persistence. A ping cannot attest grants. Never supply ingestion credentials to the worker.
- Supply `GEMINI_API_KEY` only to the service. Verify regional access, approved billing and data processing terms, model availability, token and request limits before any authorized live trial. See [provider terms](https://ai.google.dev/gemini-api/terms). Use fictional documents only. Search sends text for embedding and selected passages and questions may reach generation. Deletion in Qdrant cannot undo external processing.
- Keep `INVENTRIX_AI_DOCUMENTS_ENABLED=false` until publication is verified. Enabling requires `QDRANT_URL` and collection-scoped `QDRANT_READ_API_KEY` for published evidence. For temporary uploads add a distinct `QDRANT_UPLOAD_API_KEY` with access limited to the temporary collection. Check each enabled collection, dimension, schema, filtered reads, expiry and deletion separately. Provision outside the runtime using the [operator guide](WORKSPACE_CHAT.md).
- On Vercel configure the HTTPS `INVENTRIX_AI_URL`, private signing secret and server flag `INVENTRIX_AI_ENABLED`. Build with `NEXT_PUBLIC_INVENTRIX_AI_MODE=workspace` only when approved. Keep organization onboarding and authenticated workspace authorization in force. Never put credentials in browser configuration.

## Operational checks

Production readiness checks startup state, planner and generator presence, inventory and configured state database connectivity, and, in document mode, existence of a published collection and configured upload collection. It does not perform inference or verify all datasets, provider quotas, document permissions or model availability. Probe budget is two seconds inside FastAPI, four at the gateway and five in the browser. Disabled returns 424, transient failure 503, ready 200 mapped to authenticated 204. Verify production-origin checks, provider outages, malformed splash pages, revocation during a request and a cold boot. [Free services](https://render.com/docs/free) can sleep after 15 idle minutes and take about a minute to wake. No wake time is guaranteed. Only readiness retries. Service calls have a 32-second handler budget and a 35-second gateway budget for workspace chat. Check web platform route limits and cancellation separately.

Monitor sanitized route templates, status, request IDs, timing, worker exits, memory, quotas, retry exhaustion and cleanup failures. Inspect platform logs for query strings, secrets and request bodies before release. Verify expired or revoked PDF access fails immediately on the next check. The startup and five-minute sweeps can lag during sleep or outages. Verify delayed deletion after restart.

Emergency stop by disabling the web server flag, removing the public mode and rebuilding, then disabling the worker flag and restarting. Verify 424 and absent chat routes, ordinary sign-in, offline edits and sync. Preserve keys, state, pending edits and collections. For rollback restore a known-compatible web and service revision together while disabled. Repeat staging checks before reactivation.
