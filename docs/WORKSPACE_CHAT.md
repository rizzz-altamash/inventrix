# Ask Inventrix | Phase 1K

The dashboard has one workspace assistant. Next.js authenticates each turn. FastAPI uses Gemini 3.5 Flash-Lite to choose an operation and compose verified facts. MongoDB supplies stock and totals. Gemini Embedding 2 and Qdrant supply agreement matches only after a separate publication. The old loopback launchers are development fixtures.

## Before enabling

Use a disposable organization with non-sensitive data first. Questions, selected inventory facts, SKU values and applicable agreement facts may go to Google. Publication embeds document text. Qdrant receives vectors and identifying metadata. Review [Gemini data terms](https://ai.google.dev/gemini-api/terms) for the actual account. Unpaid services prohibit sensitive, confidential or personal information. Keep approval false until the data and provider arrangement are approved. Revoke any API key shared in chat and use a fresh key.

## Local setup in Git Bash

Use the installed Node 24 and locked Python environment. For a fresh checkout see [service setup](../ai-backend/README.md). From the repository root, generate a dedicated key pair once per environment.

~~~bash
node scripts/ai-keys.mjs
~~~

The script creates an ignored directory and refuses to overwrite it. Copy the single assignment from `.inventrix-keys/web.env` to the root `.env.development.local` in an editor. Copy the assignment from `.inventrix-keys/worker.env` to `ai-backend/.env`. Keep literal escaped newlines intact. Avoid duplicate variable definitions. Never paste key files into chat or commit them.

**Root web app** — keep the existing test database, authentication secret and organization setup. Add or update these values alongside the private key.

~~~dotenv
NEXTAUTH_URL=http://localhost:3000
NEXT_PUBLIC_INVENTRIX_AI_MODE=workspace
INVENTRIX_AI_ENABLED=true
INVENTRIX_AI_URL=http://127.0.0.1:8000
~~~

**FastAPI** — use [the template](../ai-backend/.env.example) alongside the public key. Use a separate read-only database user with find permission on `products` and, when enabled, `ai_agreements`. Point the URI at the same named database as the web app. Percent-encode credentials in the URI. Never reuse the web app's write credential. The following example assumes approval for non-sensitive test data.

~~~dotenv
INVENTRIX_AI_ENVIRONMENT=development
INVENTRIX_AI_ENABLED=true
INVENTRIX_AI_DATA_APPROVED=true
MONGODB_READONLY_URI=mongodb+srv://reader:replace_me@cluster.example/inventrix
GEMINI_API_KEY=replace_me
INVENTRIX_AI_DOCUMENTS_ENABLED=false
~~~

The worker loads its local file when `INVENTRIX_AI_ENVIRONMENT` is absent from the parent shell. Setting that variable in the process selects environment-only configuration. Shell values override files. Restart both processes after editing configuration.

**Terminal 1**

~~~bash
cd /c/RIZWI/Projects/Inventrix/ai-backend
source .venv/Scripts/activate
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
~~~

**Terminal 2**

~~~bash
cd /c/RIZWI/Projects/Inventrix
npm run dev
~~~

Open http://localhost:3000/dashboard with an approved organization login, active selection and inventory permission. Use **Ask Inventrix** in the header or the sparkles icon on narrow screens. A personal account or missing membership hides the button. Use the same origin as NEXTAUTH_URL.

## Smoke checks

~~~bash
curl -i http://127.0.0.1:8000/ready
curl -i -X POST http://127.0.0.1:8000/v1/plan
~~~

Expect 200 and 401 respectively. A 404 for the second check means the workspace routes did not load. Readiness reports a completed startup. It does not continuously probe the providers.

1. Ask `List low stock products` and `Stock for SKU ABC` using a real test SKU. Compare with synced active products. An admin can ask `Show inventory summary`. The summary cap is 1,000 active products. Low-stock results are capped at 20.
2. Wait for the request budget if needed. Ask `SKU ABC delivery time?` and `Which low-stock products have suppliers whose delivery time exceeds seven days?`. With no applicable documents expect an evidence gap. With a reviewed match check the version, page, quote and comparison. Seven days is within the threshold.
3. Check staff denial of agreements and summary, workspace reset, suspension, offline send blocking and the two-minute history expiry. Confirm that pending edits stay excluded. Verify no chat response is available from the service worker while offline.

## Optional agreement publication

Use a separate operator process and an approved, reviewed source. There is no public upload endpoint. Do not reuse the synthetic collection. The initial publisher supports one immutable snapshot per organization. Keep inputs outside the web project or under the ignored `ai-backend/private-agreements/` directory. A minimal `catalog.json` has this shape. Replace all example IDs with reviewed 24-character lowercase hex IDs. Product and organization IDs must match active records.

~~~json
{
  "organization_id": "222222222222222222222222",
  "suppliers": [{"supplier_id":"555555555555555555555555","name":"Acme"}],
  "products": [{"product_id":"444444444444444444444444","sku":"ABC"}],
  "links": [{"product_id":"444444444444444444444444","supplier_id":"555555555555555555555555","state":"verified"}],
  "agreements": [{"document_id":"666666666666666666666666","supplier_id":"555555555555555555555555","version":1,"state":"published","effective_from":"2026-01-01","products":["444444444444444444444444"]}]
}
~~~

Name each PDF `<document_id>-v<version>.pdf`. Limits are 12 text PDFs, 2 MiB each, 8 MiB combined, 24 pages per file and 512 indexed chunks overall. The controlled format requires a title such as `SUPPLY AGREEMENT / V1`, exact supplier and coverage lines (`Acme` and `SKU ABC`), one numbered section per page, numbered clauses and a footer such as `INVENTRIX Page 1 of 1`. Use the [exact supported clause patterns](../ai-backend/app/agents/evidence.py) for delivery, returns, warranty or payment. Arbitrary contracts and scans require separate review. Never change contractual meaning to fit a template.

From `ai-backend` preview locally without credentials or external writes.

~~~bash
.venv/Scripts/python.exe -m scripts.agreements private-agreements
~~~

After separate authorization, supply `MONGODB_INGEST_URI` (find products and snapshots, insert snapshots), `GEMINI_API_KEY`, `QDRANT_URL`, temporary `QDRANT_INGEST_API_KEY` and `INVENTRIX_AI_DATA_APPROVED=true` only in the operator's process. Run the same command with `--publish-reviewed <printed-revision>`. Publication creates and verifies a new `inventrix_workspace_<revision>` collection first, then inserts the reviewed catalog, PDFs and revision into `ai_agreements`. A failed publish can leave an unreferenced collection. Inspect it before any separately approved cleanup. No automatic replacement or deletion occurs.

Revoke the temporary write credential. Set `INVENTRIX_AI_DOCUMENTS_ENABLED=true`, `QDRANT_URL` and `QDRANT_READ_API_KEY` on FastAPI with read access to the published collection. Restart and repeat the checks. Disable documents for a global rollback. An authorized operator can revoke a snapshot by setting its `enabled` field to false. Product or SKU mismatches block use until reviewed.

## Release procedure after separate approval

- Build a [Render web service](https://render.com/docs/web-services) with root directory `ai-backend` and the included Dockerfile. It installs locked runtime dependencies, runs one non-root Uvicorn worker and binds `0.0.0.0` on `PORT`. Use `/ready` as the health check. Verify the base image tags and build in staging first.
- Use new production keys. Supply worker settings directly, including `INVENTRIX_AI_ENVIRONMENT=production`, `INVENTRIX_AI_DOCS_ENABLED=false` and `INVENTRIX_AI_STATE_URI`. This URI must select a separate named security database. Give its dedicated user insert, find, update and TTL index creation access on `ai_security`. No business writes are required. The worker rejects ingestion credentials. Confirm network access to the database and both enabled providers.
- On Vercel retain the correct canonical HTTPS `NEXTAUTH_URL`, set the same web flags, the production signing key and `INVENTRIX_AI_URL=https://your-service.onrender.com`. Deploy the updated Next.js code with the public workspace flag at build time. [Next.js embeds public variables at build time](https://nextjs.org/docs/app/guides/environment-variables). The browser receives no provider secrets. Verify that request deadlines fit the hosting plan, including cold starts.
- Monitor sanitized request IDs, route templates, response codes and duration. Watch 401/403 spikes, 429s, 5xx errors and latency near the 35-second gateway timeout. The web gateway limits chat to 30 attempts per user per minute. Shared security state also caps each signed stage at 30 per user per minute. Gemini planning and composition share a process-local default of five attempts per minute and 50 per rolling day. Retries count. Embeddings are separate. Restarting resets the local budget. Keep a single worker and monitor project usage independently.
- To stop chat, set `INVENTRIX_AI_ENABLED=false` on the web server and redeploy. Unset the public flag and rebuild to hide the button. Disable the worker flag and restart to remove the chat routes. Verify ordinary inventory and offline sync separately. Preserve all business data, keys and collections during rollback unless rotation or cleanup is explicitly authorized.
