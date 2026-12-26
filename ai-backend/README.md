# Inventrix AI service

Phase 1I adds an opt-in assistant panel and a separate local demo application.
The default HTTP service still exposes only probes, development documentation
and the signed access check. Keep both applications on loopback with one worker.

## Phase 1J.2F Gemini evaluation

Run in Git Bash from `ai-backend` using the locked environment. No app server
is required. Use the existing synthetic collection, a scoped read-only key
and a current Gemini key at the hidden prompts. Do not ingest again. Keep
the local checkpoint private. The report contains aggregate results and
synthetic error IDs. No AI dotenv file is required.

Start with a short live batch. The first command consumes provider requests.
The report command only reads local results.

```bash
bash evaluation/gemini_retrieval.sh trial --limit 3
bash evaluation/gemini_retrieval.sh report
```

Use the following command to resume the same run until it prints
`"outcome": "complete"`. Run a single process. The default local planner and
composition budget is five attempts per minute and 50 per rolling 24 hours.
These are application settings, not a provider quota or a billing guarantee.
Allow multiple days. The runner reserves room for two attempts before a case.
It sleeps through short waits. For a daily pause, wait the printed number of
seconds before resuming. A rate limit leaves the case pending. Check provider
availability before resuming. A timeout or unavailable response is recorded
as a failure and stops the batch. Diagnose it before continuing.

```bash
bash evaluation/gemini_retrieval.sh trial
```

After the primary run, repeat the original holdout and fresh suites for
stability. The repeat command also resumes across invocations. Separately
replay the eight signed MongoDB cases with a disposable replica. This needs
the root Node dependencies and the test mongod binary used by Phase 1C.
The replica run starts from case one each time. It shares the local request
journal with the trials. Run it with sufficient budget and retain its output
separately. The older smoke, guardrail, retrieval and app processes have
separate budgets. Embedding requests are counted separately.

```bash
bash evaluation/gemini_retrieval.sh trial --repeat
bash evaluation/gemini_retrieval.sh report
bash evaluation/gemini_retrieval.sh replica
```

The local `.gemini-evaluation/trial.sqlite` checkpoint stores synthetic
traces, source fingerprints, request timestamps and usage. Preserve it
between runs. A changed fingerprint stops the run. Do not mix different
revisions. See [evaluation definitions](../docs/EVALUATION.md).

To verify the harness without credentials, run these commands from the repo root.

```bash
INVENTRIX_TEST_AGENT=gemini-fixture INVENTRIX_MONGOD="$(cygpath -m "$TEMP")/inventrix-mongo-8.0.16/mongod.exe" node --test tests/ai/inventory.test.mjs
cd ai-backend
.venv/Scripts/python.exe -m pytest -q -W error
```

## Phase 1J.2E signed application preview

Use Git Bash from the repository root with Node dependencies, the locked
Python environment and an isolated development organization. The existing
NextAuth configuration must support a signed-in organization user with
inventory access. Use the local origin configured in NEXTAUTH_URL on port
3000. Stop an existing Next.js dev server first. The launcher starts both
services on loopback, generates a temporary signing key pair and sends the
verification key to Python. Each new launch generates a new pair. Use Ctrl+C
to stop the preview. No AI dotenv file or persistent signing key is needed.

### Gemini with the sample workspace

```bash
bash scripts/ai-chat-dev.sh gemini
```

Enter the Qdrant HTTPS endpoint, collection-scoped read-only key and Gemini
key. The keys are hidden. The launcher waits for the verified collection
before starting Next.js. Questions are sent to Gemini. Use sample data only.
The preview shares the synthetic inventory, fixture PDFs and cloud collection
across authorized demo users. It does not read workspace products.

1. Sign in as a development administrator. Open **Ask Inventrix** in the
   header and confirm that the panel identifies the Gemini sample workspace.
2. Ask `Stock for SKU A?` and verify five units. Ask
   `SKU A delivery kitne din mein hogi?` and open the source for version 2,
   page 4. Check the standard ten-day condition and custom-order exception.
3. With the default five-call budget, wait at least 61 seconds after the
   second reply before using the hybrid suggestion. Check SKU C uncertainty
   and the final coverage notice. A rate limit may require a later retry.
4. Confirm that staff cannot open supplier sources and that switching the
   workspace immediately clears the conversation.
5. In Chrome DevTools, select **Network → Offline** without refreshing.
   Check that answers stay visible, the timer counts down from two minutes
   and sending questions or opening sources is disabled. Restore **No
   throttling** after 30 seconds. The same authorized session should recover
   the chat. A temporary access check may hide it during reconnection.
6. Go offline again and wait at least 120 seconds. Confirm the privacy
   message and empty history, then reconnect. The old answers must stay
   cleared. The deadline includes session verification time. Retry a failed
   verification while online without sending a new Gemini question.

### Separate MongoDB inventory preview

```bash
bash scripts/ai-chat-dev.sh inventory
```

Use a dedicated read-only MongoDB URI with a database name for the same
isolated development database as Next.js. Keep the existing application
write credential out of this worker. The code issues only fixed reads.
The operator must provision and verify database permissions separately.
Try `Stock for SKU ABC` with an existing product code, `List low stock products`
and, as an administrator, `Show inventory summary`. These exact request
forms use server-side parsing and deterministic responses. No provider
receives the question or stock data in this mode. Supplier documents and
hybrid answers require a verified workspace registry before integration.

### Reproduce the offline integration tests

```bash
INVENTRIX_TEST_GEMINI=1 node --test tests/browser/chat.test.mjs
node --test tests/security/*.test.mjs
INVENTRIX_MONGOD="$(cygpath -m "$TEMP")/inventrix-mongo-8.0.16/mongod.exe" node --test --test-concurrency=1 tests/ai/inventory.test.mjs tests/ai/chat-next.test.mjs
cd ai-backend
.venv/Scripts/python.exe -m pytest -q -W error
```

The browser test uses simulated Gemini responses and a local fixture index.
The database test starts a disposable replica and a separate inventory
worker. The production flag remains disabled. MiniLM and Qwen remain
available for historical development tests. The Gemini application does
not load their weights or require the development-only ONNX and tokenizer
packages. Preserve development dependencies for the full evaluation suite.

## Phase 1J.2D guardrail checks

From `ai-backend` in Git Bash, replay the fixed controls offline first.

```bash
.venv/Scripts/python.exe -m evaluation.gemini_guardrails
.venv/Scripts/python.exe -m pytest tests/test_gemini_guardrails.py -q -W error
```

The [report](evaluation/guardrails_1j2d.json) uses simulated Gemini responses,
synthetic inventory, topic vectors and local Qdrant. It includes a separate
in-memory PDF with an untrusted instruction. The historical runner stays frozen.

For the optional live check, confirm available Gemini quota and use the
verified synthetic collection from Phase 1J.2B. No ingestion or web server
is needed. Enter the cluster HTTPS endpoint, a collection-scoped read-only
database key and the Gemini key at the prompts.

```bash
bash evaluation/gemini_retrieval.sh guardrails
```

The command checks 11 fixed cases. A clean delivery question should produce
one cited answer. The six unsafe input cases and a foreign organization
should have zero planner calls. Staff and restricted document cases should
perform no graph search. A synthetic tool response containing an instruction
must stop before generation. The expected path uses four planner calls,
one generation and one or two embedding requests. Retries consume quota.
The initial collection verification reads metadata separately.

Read the `passed` field for each case. A denial or insufficient evidence can
be the expected result. The summary should show 11 passes. On a timeout,
quota or availability failure the runner stops early. Share only sanitized
JSON diagnostics. Keep keys and endpoints private.

## Phase 1J.2C grounded answer check

Run the following command in Git Bash from `ai-backend` after the synthetic
collection passes the read-only evaluation. Check project quota first.

```bash
bash evaluation/gemini_retrieval.sh answers
```

Enter the Qdrant HTTPS endpoint, a collection-scoped read-only database key
and the Gemini key at the hidden key prompts. The helper ignores dotenv files.
It does not create or update collections. No web server is required.

This opt-in check uses real Gemini planning, embeddings and constrained answer
composition with Qdrant Cloud and synthetic inventory. A normal successful
run uses three planner calls and three answer calls plus retrieval embeddings.
Transient failures can add retries. The default five-request planner and
generation budget causes a 61-second pause before the third case. The pause
does not indicate a hung process. Embedding usage is reported separately.

Inspect the printed synthetic replies and diagnostics. Expected results are
stock of five units for A in English, a Hinglish standard delivery reply with
version 2 page 4 and a partial English hybrid reply keeping A over seven days,
B within seven days and C uncertain. Missing evidence can prevent generation.
Share only the synthetic output. Never paste keys or headers. The browser
and default API do not use this path.

## Phase 1J.2B synthetic embedding and cloud checks

Use Git Bash in `ai-backend` with the locked virtual environment. Review
[Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-embedding-2)
and the project's [active limits](https://aistudio.google.com/rate-limit)
before live calls. These scripts use only synthetic fixtures. Keep keys out of
chat, source files, command arguments and browser code. The helper reads them
without echo in a subshell and does not load dotenv files.

1. Sign in to [Qdrant Cloud](https://cloud.qdrant.io/). Under Clusters choose
   Create Cluster, Free, and an available region near the intended backend.
   Use a dedicated empty cluster such as `inventrix-dev`. The
   [free tier](https://qdrant.tech/pricing/) is suitable for this test and
   has no high availability. Wait until the cluster is ready.
2. Copy the cluster HTTPS REST endpoint ending in `.cloud.qdrant.io` with
   optional port 6333. In the cluster's [API Keys](https://qdrant.tech/documentation/cloud/authentication/)
   section create a short-lived Database API key with manage/write access
   for initial collection creation. Keep it in a password manager.
3. Run the following command once. Enter the endpoint, temporary database
   key and Gemini key when prompted. This sends 17 synthetic chunks in two
   batches to Gemini. It creates `inventrix_synthetic_ge2_768_v1` with four
   keyword indexes and verifies 17 IDs and payloads. It never replaces an
   existing collection. If a write fails, inspect the error and collection
   before any further action. No automatic deletion or repair occurs.

   ```bash
   bash evaluation/gemini_retrieval.sh ingest
   ```

4. After `verified_points` equals 17, create a separate read-only Database
   API key restricted to this collection under Collections. Revoke the
   temporary manage key. Run the next command with the endpoint, read-only
   database key and Gemini key. No FastAPI server is required.

   ```bash
   bash evaluation/gemini_retrieval.sh evaluate
   ```

5. Check the collection name, point count, selected cutoff, development and
   held-out metrics and 22 threshold replays. A completed replay verifies
   filtering consistency. Review retrieval quality separately. Only share
   synthetic report JSON or sanitized diagnostics. The report shows null
   tokens when the service supplies no usage metadata.

Optional while waiting for the cluster, run
`bash evaluation/gemini_retrieval.sh local`. This uses live Gemini with
in-memory Qdrant and consumes additional quota. It cannot verify cloud access.
The helper selects either `QDRANT_INGEST_API_KEY` or `QDRANT_READ_API_KEY`
for each process. Use `QDRANT_URL` for the endpoint. The embedding model
and collection are fixed to the values in [.env.example](.env.example).

## Phase 1J.2A Gemini planner

Use the locked Python environment. The [provider](app/providers/gemini.py)
uses the official Google Gen AI SDK and accepts one structured routing
decision. The signed demo and browser remain unchanged. Local MiniLM
artifacts are still required for the three synthetic graph checks.

From the repository root in Windows Git Bash, run the offline checks first.

```bash
cd ai-backend
.venv/Scripts/python.exe -m pytest tests/test_gemini.py -q -W error
```

For an authorized live smoke check, confirm the project's free-tier
eligibility and [active quota](https://aistudio.google.com/rate-limit)
first. The following subshell prompts without echoing the server key or
writing it into shell history. Never paste a key into an example file,
chat or browser variable.

```bash
(
  read -rs -p 'Gemini API key (hidden) ' GEMINI_API_KEY || exit 1
  printf '\n'
  export GEMINI_API_KEY
  .venv/Scripts/python.exe -m evaluation.gemini_smoke --check
)
```

The CLI calls Gemini directly and runs the graph in process. FastAPI and
Next.js do not need to be running. The optional `--check` requests model
metadata first and stops on failure.
An OK result confirms metadata access only. Generation is checked separately.
The [smoke runner](evaluation/gemini_smoke.py) sends only its three fixed
questions and routing instructions. It checks a stock answer, a Hinglish
delivery question and a partial hybrid comparison. Only case numbers,
outcomes, sanitized failure codes and aggregate usage are printed. If a
planner call fails, share only the diagnostic JSON line. Never send the
key, headers or raw upstream error. A successful mock run cannot
establish model behavior or API eligibility.

To isolate a generation rejection, replace `--check` with `--diagnose` in the
same subshell. This checks metadata and sends up to four quota-consuming
requests using the first synthetic question and the configured token cap.
It adds system instructions, the function declaration and forced selection
in sequence, stopping on the first failure. It discards all outputs without
running the graph. Acceptance alone does not verify a correct routing decision.

| Process variable | Default | Constraint |
| --- | --- | --- |
| GEMINI_API_KEY | absent | Required for live checks, server only |
| GEMINI_MODEL | gemini-3.5-flash-lite | Only approved model |
| GEMINI_TIMEOUT_SECONDS | 8 | 1–10 per attempt, enforced locally without setting a Gemini server deadline |
| GEMINI_MAX_OUTPUT_TOKENS | 128 | 64–256 |
| GEMINI_RPM | 5 | 1–60 |
| GEMINI_DAILY_LIMIT | 50 | 1–5000 per rolling 24 hours |

These are application safeguards. Reuse one planner per event loop.
Restarting the planner resets its counters. Use shared project accounting
before multi-worker deployment. The SDK reads the explicitly supplied key.
The application does not load dotenv files.

## Phase 1J optimization replay

From the repository root in Windows Git Bash after the locked sync, regenerate the paired report from the saved local traces. Neither command starts chat.

```bash
cd ai-backend
.venv/Scripts/python.exe -m evaluation.compare
.venv/Scripts/python.exe -m pytest tests/test_optimization.py -q -W error
```

To rerun inference with both local models installed, use a new output directory.

```bash
out=$(mktemp -d .tools/optimization-XXXXXXXX)
for split in dev hold fresh; do
  .venv/Scripts/python.exe -m evaluation.trial "$split" "$out/$split.jsonl" || break
done
.venv/Scripts/python.exe -c 'from evaluation.score import score; from pathlib import Path; import sys; print(score(Path(sys.argv[1])))' "$out/fresh.jsonl"
```

The original 69 holdout questions are now regression cases. For the new 50-question baseline use an isolated copy with the current evaluation directory and the agent code from revision 199f3f5. The fresh trial always uses the full A/B/C sample for low-stock reads. The historical trials retain their original split-specific snapshots. Compare outcomes with [round two](evaluation/round2.json). Startup and graph timings vary.

## Phase 1J evaluation

Use the locked Windows environment with both local models installed. The
following Git Bash commands run from the repository root. Scoring the
committed synthetic traces requires no inference or live credentials.

```bash
cd ai-backend
.venv/Scripts/python.exe -m evaluation.score
.venv/Scripts/python.exe -m pytest tests/test_phase_j.py -q -W error
```

For a fresh run, use new output paths. Each command starts its own local
model and refuses to overwrite an existing report.

```bash
out=$(mktemp -d .tools/phase-j-XXXXXXXX)
.venv/Scripts/python.exe -m evaluation.trial dev "$out/dev.jsonl"
.venv/Scripts/python.exe -m evaluation.trial hold "$out/hold.jsonl"
.venv/Scripts/python.exe -c 'from evaluation.score import score; from pathlib import Path; import sys; print(score(Path(sys.argv[1])))' "$out/hold.jsonl"
```

To reproduce the original development baseline in an isolated copy, use
the workflow from 84b8790 with the current evaluation files and the same
locked models. See [measurements and limitations](../docs/EVALUATION.md).

## Assistant panel verification

Use Windows x64 Git Bash at the repository root with the locked Node and Python
dependencies, Chrome or Edge, and the local artifacts described below.
These checks require no environment files, MongoDB account or live sign-in.

```bash
cd ai-backend
.venv/Scripts/python.exe -m scripts.fetch_minilm
.venv/Scripts/python.exe -m scripts.fetch_qwen
.venv/Scripts/python.exe -m pytest -q -W error
cd ..
node --test tests/security/*.test.mjs
node --test tests/browser/chat.test.mjs
node --test tests/browser/offline.test.mjs
```

The chat test bundles the React conversation panel with the installed Webpack
and Babel tooling. It opens headless Chromium in a temporary profile, injects
synthetic membership and session lookups, and signs requests with a temporary
RSA pair. Uvicorn starts the real demo with local Qwen and Qdrant. The test
also simulates revoked access, service failure and unsafe Markdown.

### Optional interactive development

Use only an isolated development organization with a working NextAuth session,
local authentication database and dedicated matching service keys as described
below. Membership resolution and the gateway rate counter use the configured
application database. Inventory answers always come from three fixed samples.
The automated browser check above is independent of this setup.

With the public key in the Python process environment, run in Git Bash from
the repository root.

```bash
cd ai-backend
.venv/Scripts/python.exe -m uvicorn evaluation.chat_service:create_demo --factory --host 127.0.0.1 --port 8000 --no-access-log
```

In a second terminal at the repository root, supply the server-only private
key and the local NEXTAUTH_URL through the existing development configuration.

```bash
NEXT_PUBLIC_INVENTRIX_AI_DEMO=1 INVENTRIX_AI_URL=http://127.0.0.1:8000 npm run dev
```

Open **Ask Inventrix** in the signed-in header. Check SKU A for five units.
As an administrator, ask the suggested low-stock delivery question and open
Northstar v2 page 4. New chat clears history. Stop both processes with Ctrl+C.
Restart without the flag to hide the panel. Production always rejects the demo.

## Guardrail comparison

Run in Windows Git Bash after the locked sync from the repository root.

```bash
cd ai-backend
.venv/Scripts/python.exe -m scripts.fetch_minilm
.venv/Scripts/python.exe -m evaluation.guardrails
.venv/Scripts/python.exe -m pytest tests/test_guardrails.py -q -W error
cd ..
```

The runner prints redacted JSON. The replay test checks all 21 outcomes
against the [saved run](evaluation/guardrails_1h.json) when MiniLM is installed.
For independent baseline reconstruction, use an isolated copy of revision
524c60d with the same locked environment, MiniLM files and the current
`evaluation/guardrails.py` copied into its evaluation directory. Compare
with the [original run](evaluation/guardrails_1g.json). The runner fixes
planner decisions. Use the demonstration below to exercise real routing.

## Local agent demonstration

Use Windows x64 Git Bash after the locked sync. From the repository root,
verify the ignored artifacts or download them once. Qwen and the Windows
llama.cpp archive total about 667 MB in addition to MiniLM.

```bash
cd ai-backend
.venv/Scripts/python.exe -m scripts.fetch_minilm
.venv/Scripts/python.exe -m scripts.fetch_qwen
.venv/Scripts/python.exe -m pytest -q -W error
cd ..
INVENTRIX_MONGOD="$(cygpath -w "$TEMP/inventrix-mongo-8.0.16/mongod.exe")" \
  INVENTRIX_TEST_AGENT=1 node --test tests/ai/inventory.test.mjs
```

Use the path to an existing local mongod executable if yours differs.
The harness starts its own disposable replica, signs two inventory calls,
builds Qdrant in memory and launches a temporary CPU model server on
loopback. The eight [cases](evaluation/agent_demo.py) must pass, including
a partial hybrid answer and an unsupported shipping charge. The default
Node test without the agent flag still exercises the original nine grants.
See [evaluation](../docs/EVALUATION.md) for trace interpretation.

## Semantic retrieval

After the locked sync below, run from the repository root in Windows Git Bash.
The fetch command verifies existing files or downloads about 91 MB from
Hugging Face into ignored `.tools/minilm`. No API key is required.

```bash
cd ai-backend
.venv/Scripts/python.exe -m scripts.fetch_minilm
.venv/Scripts/python.exe -m pytest tests/test_retrieval.py -q -W error
.venv/Scripts/python.exe -m evaluation.benchmark
```

Tests use a deterministic encoder and real Qdrant local mode. The benchmark
loads the pinned ONNX model on CPU, builds the collection, calibrates on
development cases and prints JSON. All inference runs offline. Compare
rankings with the [first run](evaluation/baseline.json). Timing varies.

Use [DenseIndex](app/retrieval/search.py) with fixture scopes only. Empty
results mean no eligible hits cleared the cutoff. Permission denials and
retrieval failures raise distinct exceptions. Always close the local client.
See the [evaluation](../docs/EVALUATION.md) for limitations.

## PDF ingestion verification

After the locked sync, run these commands from the repository root in Git Bash.

```bash
ai-backend/.venv/Scripts/python.exe -m pytest ai-backend/tests/test_ingestion.py -q -W error
ai-backend/.venv/Scripts/python.exe -m pytest ai-backend/tests -q -W error
```

The five [PDF fixtures](tests/fixtures/pdfs) are synthetic. The optional
`ai-backend/.venv/Scripts/python.exe ai-backend/tests/build_supplier_pdfs.py`
command regenerates and overwrites only those five files with ReportLab.
Use the [tests](tests/test_ingestion.py) as examples of ingest, scoped evidence
lookup, retry, re-indexing and deletion. No credentials or servers are needed.

Each Registry instance owns one local snapshot. It keeps original bytes and
chunks in memory. Deleting a version drops the in-memory copy and blocks
re-ingestion of that version for the instance lifetime. It leaves the source
fixtures intact. A restart loses all state. Use only the supplied synthetic
layout. OCR, arbitrary table detection, durable storage and network uploads
remain outside this workflow. Vector indexing runs separately.

## Supplier fixture verification

Run from the repository root in Git Bash. The [catalog](tests/fixtures/supplier_catalog.json)
contains six products, three suppliers, four agreement versions and a product catalog. No server,
database or credentials are required.

```bash
ai-backend/.venv/Scripts/python.exe -m pytest ai-backend/tests/test_suppliers.py -q -W error
```

The [resolver](app/suppliers/resolution.py) operates on a validated, immutable
snapshot and an explicit fixture scope. See the [worked cases](../docs/EVALUATION.md).
Only the synthetic harness may construct this scope. It is not a service
credential. The result identifies eligible document versions, without
extracting terms, opening files or generating answers.

## Inventory tool verification

From the repository root in Git Bash after the locked Python sync, run
the following with a trusted MongoDB Community executable. Use the local
portable path below if available. See the [database guide](../docs/DATABASE_VERIFICATION.md).

```bash
ai-backend/.venv/Scripts/python.exe -m pytest ai-backend/tests -q -W error
npm run test:security
INVENTRIX_TEST_AI=1 node --test tests/security/aiGateway.test.mjs
INVENTRIX_MONGOD="$(cygpath -m "$TEMP")/inventrix-mongo-8.0.16/mongod.exe" node --test tests/ai/inventory.test.mjs
```

The last command starts a disposable replica and a Python child. The Node
harness inserts synthetic records, resolves fixture memberships and sends
short-lived grants over a private pipe. Python uses a single asynchronous
client and asserts that the monitored operations are ten finds for nine
calls. The fixture has no database authentication. Never pass a live URI.

The [gateway](../lib/aiGateway.js) signs validated calls. The
[dispatcher](app/tools/inventory.py) accepts only a signed token, the trusted
verifier and a server-injected async database. No arbitrary query input is
accepted. SKU arguments are normalized to uppercase and limited to 64 ASCII
letters, digits or hyphens. List limits default to 20 and permit 1 to 50.

| Tool | Arguments | Eligibility |
| --- | --- | --- |
| get_product_stock | sku | Approved inventory readers |
| get_low_stock_products | optional limit | Approved inventory readers |
| get_product_details | sku | Admin |
| get_inventory_summary | None | Admin |
| get_inventory_movements | sku, days (1–31), optional limit | Admin |

All reads use active products only. The summary returns no totals above
1,000 products. Check the status field for partial coverage and missing
products. Movement windows use elapsed UTC days and exclude the upper
bound. These are recorded stock changes. Sales and valuation remain deferred.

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
