# Evaluation protocol

## Beta.2 regression and holdout

See [Beta.2 results](BETA_2.md) for the frozen Alpha.2 reproduction, three configurations and separate holdout. Run `.venv/Scripts/python.exe -B -m evaluation.beta_holdout` from the isolated ai-backend directory in Git Bash. The 56-case TSV has a checked LF-normalized digest. The lexical simulator receives only the question. Business labels are used for scoring. The attachment tests and conversation tests use separate stateful fixtures. Keep them separate from the single-turn denominator. This is a simulated-provider diagnostic.

## Independent X4 evidence boundaries

Keep the following five results separate. Report sample counts and failures per cohort. Never add embedded scenarios to the tests that run them.

1. Regression checks use pytest, signed replica tests, local Qdrant and synthetic browser cases. These assess deterministic decisions, access boundaries, failure modes and user-visible behavior.
2. Run `python -B -m evaluation.stabilization` and `python -B -m evaluation.gemini_guardrails` from ai-backend. The former derives proposals from goals. The latter supplies fixture decisions. Both use synthetic vectors and controlled generation. Scores describe the application given those inputs.
3. For an independent model run, freeze an unseen synthetic question set, its hash, rubrics and a private answer key before inference. Randomize order outside the planner process. Transfer only an ordered tuple of question strings to `evaluation.blind_planning.capture` in a clean process with no labels, IDs, categories, examples from the test set or scoring callback. Bind only the approved planner and fixed production prompt. Record version, configuration, timing, usage, errors and raw actions before application corrections. Freeze outputs before joining labels by position in a separate scoring process. Report pre-planner denials separately, raw intent confusion and post-guard routing separately. Count provider failures. No live run is authorized.
4. For embedding retrieval, pin the corpus, eligible evidence per role, embedding version, dimension, metric and filters. Evaluate query and document embeddings separately from generation against independently labeled evidence. Report Recall@5, fixed-denominator Precision@5, exception coverage, empty hits, cross-scope hits and bounded refinement deltas. Do not interpret deterministic topic vectors as provider retrieval results.
5. For hosted end-to-end verification follow [the independent X4 acceptance procedure](INDEPENDENT_X4.md). Require separate staging and provider permission. Preserve all previous datasets, journals and checkpoints, including the suspended 377-execution study.

## Independent X3 verification

Use [the independent X3 register](INDEPENDENT_X3.md) for the run based on 31ec62a. The 150 SDE runner entries include the new stock arithmetic matrix, product pagination and exact search integration, and password recovery delivery race. Chromium exercises a second launch with the same disposable profile. The earlier phase numbers below remain historical.

## Phase X4 local verification

See [the consolidated report](PHASE_X_FINAL.md) for commands, failed attempts, final runner counts and the paired offline diagnostic. The only adjudication change is g022 in independent.v2.json. Use evaluation.stabilization with synthetic responses. Its supplied proposals cannot measure independent planning accuracy. Preserve the previous independent.json, reports and checkpoints. No live run is authorized.

## Phase X3 web application

The SDE baseline at commit 790a9d4 included 140 runner entries. The final X3 run passed 147 entries in 141.4 seconds with no skips, cancellations or failures. Security and application checks contributed 102 entries, database checks 31 and browser checks 14. Existing entries also gained assertions for replayed history, queue conflicts, offline authorization expiry, scoped aggregation and export coverage. The seven additions cover the 20,000-row boundary, concurrent category changes, movement pagination, mutation checks, lazy adapter retry and two password-policy checks.

Use Git Bash with INVENTRIX_MONGOD pointing to the disposable replica executable and INVENTRIX_BROWSER to Chrome. Use a clean temporary source copy with the installed dependencies, tracked landing catalog and no real environment files. Set a fixture NEXTAUTH_SECRET, local NEXTAUTH_URL and an unreachable loopback MONGODB_URI for the build. The production credentials script switches to its own verified local replica.

~~~bash
files=()
for f in tests/{security,database,browser}/*.test.mjs; do
  case "$f" in */aiGateway.test.mjs|*/chat.test.mjs) continue ;; esac
  files+=("$f")
done
node --test --test-concurrency=1 "${files[@]}"
npm run lint
npm run build
node tests/database/production.mjs
node tests/seo/production.mjs .
node tests/browser/reports.mjs .
node tests/browser/reliability.mjs .
node tests/seo/performance.mjs .
~~~

ESLint and the isolated Next.js build passed with all 48 static pages generated and no database connection error. The browser compatibility data warning remains. Production credentials with an existing nine-character password, membership selection, authenticated no-store responses and the full SEO script passed. Chrome verified offline report reload, provisional stock, conflict handling, staff denial, admin and staff exports, search and mobile category navigation. These standalone checks are separate from the 147 runner entries. The offline test passed again with added checks for incomplete receipts and stale acknowledgements after the full run.

The landing-page harness previously assumed the session request would complete within four seconds. A throttled run started that request at 4.35 seconds. The harness now waits up to eight additional seconds for the resource timing entry and retains the assertions. Chrome 159 completed three runs at each width. Median LCP was 1,304 ms at 390px and 788 ms at 1280px. Median interaction latency (INP) was 88 ms and 32 ms respectively. These are local lab observations with simulated conditions, not hosted field measurements.

During investigation, strict ESM exposed extensionless browser imports and the NextAuth CommonJS default export boundary. A first build copy omitted the synthetic catalog. The initial adapter experiment still connected during module evaluation. The final implementation delays the factory. The runtime test required the replica set name and a complete synthetic membership. No real accounts, providers or hosted configuration were used.

## Phase 3B local verification

See [the recovery report](PHASE_3B_REPORT.md) for the timing model and manual checklist. Reproduce sequentially in Git Bash with INVENTRIX_BROWSER pointing to the Chromium executable and INVENTRIX_MONGOD to the local mongod executable used by the disposable replica tests. Use the existing Python test environment.

```bash
node --test tests/ai/recovery.test.mjs tests/security/aiGateway.test.mjs
node --test --test-concurrency=1 tests/ai/chat-next.test.mjs
node --test --test-concurrency=1 tests/browser/chat.test.mjs tests/browser/offline.test.mjs
(cd ai-backend && .venv/Scripts/python.exe -m pytest -q -W error --tb=short --show-capture=no tests/test_access.py tests/test_inventory.py tests/test_chat.py)
node node_modules/eslint/bin/eslint.js app components hooks context lib models scripts tests --no-cache
node node_modules/eslint/bin/eslint.js --ext .jsx components/assistant tests/browser/chat.jsx --no-cache
```

The isolated production build used a temporary source copy with installed dependencies, synthetic local settings, no real environment files and workspace mode. The 38 Node and 45 Python passes include simulated probe failures, controlled timer boundaries, an authenticated FastAPI readiness exchange, single-use assertion checks and Chromium interaction. The browser test advances only the retry delay in its outage scenario. It verifies all ten counters, double-click protection on manual recovery, final-attempt success, offline interruption, cancellation, reset, workspace replacement and late results. There was no live hosted cold start or live model use.

## Phase 3A local verification

The [MIRA report](PHASE_3A_REPORT.md) records 25 passing Node cases, visual inspection, build results and limitations. To reproduce the regression subset in Git Bash, set INVENTRIX_BROWSER to a local Chromium executable and INVENTRIX_MONGOD to the local disposable replica executable. Use the existing test virtual environment.

```bash
node --test tests/browser/chat.test.mjs
node --test tests/security/aiGateway.test.mjs tests/ai/workspace-config.test.mjs
INVENTRIX_TEST_AGENT=gemini-fixture node --test --test-concurrency=1 tests/ai/chat-next.test.mjs tests/ai/inventory.test.mjs
node node_modules/eslint/bin/eslint.js app components hooks context lib models scripts tests --no-cache
```

## Phase 2K.2 local verification

Revision 3b03268 differs from d39fc2b only in five documentation files. The [acceptance report](PHASE_2_FINAL_REPORT.md) combines the earlier 144 Node results with two NextAuth configurations and one Chromium chat workflow. The browser checks inside the workspace NextAuth case are assertions within that case. They add no separate runner count. No prior 2J results are included.

Reproduce sequentially in Git Bash from the repository root. Use a disposable replica binary and Chromium executable via INVENTRIX_MONGOD and INVENTRIX_BROWSER. Set the browser explicitly to exercise the optional sign-in, signup and recovery screens.

```bash
node --test --test-concurrency=1 tests/ai/chat-next.test.mjs
node --test tests/browser/chat.test.mjs
(cd ai-backend && .venv/Scripts/python.exe -m pytest -q -W error --tb=short --show-capture=no tests --durations=5)
node node_modules/eslint/bin/eslint.js app components hooks context lib models scripts tests --no-cache
npm ls --offline --all
(cd ai-backend && .tools/uv.exe lock --check --offline && .tools/uv.exe pip check --python .venv/Scripts/python.exe --offline)
```

The first Python run overlapped other jobs. It passed 443 cases and failed one during synthetic registry setup for the Hinglish availability question. The PDF subprocess exceeded its eight-second wall-clock limit before routing. No timeout or assertion was relaxed. The full standalone rerun passed all 444 tests in 230.05 seconds with warnings treated as errors. The underlying cause of the first timeout remains unconfirmed. Counting only the final run gives 444 Python and 147 Node passes across both parts, zero final failures and zero runner skips. Docker was a separate unavailable check. The suite includes a simulated trial journal with an in-memory database and stub model. Its internal rows are neither separate tests nor live Gemini measurements. The extended hosted evaluation was not started.

Real local components included the credentials callback, Next.js routes, signed FastAPI transport, MongoDB replica, PDF extraction, local Qdrant and Chromium. The browser chat test stubs attachment responses. The workspace integration separately exercises the actual signed upload, query and delete routes. The Gemini models and embeddings use offline doubles. No production emails, accounts, live provider requests or cloud writes were used for acceptance.

ESLint passed. Node 24.22.1 and npm 11.19.1 reported a consistent offline dependency tree. All 34 declared direct versions matched package-lock.json. Python 3.14.11 and uv 0.14.0 passed the lock check and compatibility checks for 72 development and 65 runtime packages. A fresh offline locked sync without development dependencies imported the copied service in production mode with no environment file, disabled AI and no network startup. This validates Windows imports only. Docker CLI was unavailable.

The isolated Next.js 15.5.31 production build used a temporary source copy, synthetic environment, disposable MongoDB and the public workspace flag. Compilation and all 45 pages passed. The nested fixture triggered a workspace root warning. Node also warned about module type during tests. Neither dependency compatibility nor compilation measures hosted capacity or provider accuracy.

## Phase 2K.1 local verification

On d39fc2b, Node 24.22.1 reported 144 passes, zero failures and zero skips across three disjoint invocations. Counts include Node parent tests and subtests. Scenarios inside a browser workflow do not count separately. Earlier phase runs are excluded. See the [acceptance checkpoint](PHASE_2_FINAL_REPORT.md).

Git Bash from the repository root with INVENTRIX_MONGOD pointing to the local disposable test binary

```bash
node --test tests/security/*.test.mjs tests/ai/workspace-config.test.mjs
node --test --test-concurrency=1 tests/ai/inventory.test.mjs tests/database/{demo,tenancy,recovery}.test.mjs
node --test tests/browser/offline.test.mjs
```

Security and isolated startup passed 114, replica and inventory passed 29, Chromium passed one. ESLint passed across app, components, hooks, context, lib, models, scripts and tests. A separate Python csv.reader round trip of activitiesCsv output confirmed 11 columns, multiline Unicode, quoted commas, escaped formula prefixes and no unit cost. This check is outside the 144. Node module-type warnings remain. Four local secret file paths were ignored and untracked. No secret content was inspected. The production build and remaining release checks belong to 2K.2.

## Phase 2J local verification

Base c8effdd. Scope covers issues 09, 34 and 35. Final selected runs passed 484 tests with zero failures and zero runner skips. Python 339, security 113, replica and inventory 29, NextAuth workspace 1 and Chromium 2. Reruns count once. ESLint and the isolated Next.js production build passed with 45/45 pages. The nested workspace root and Node module-type warnings remain. Earlier failures involved seven stock-routing fixtures without a visibility client, one organization mock missing the exclusion operator and one browser detach check. The browser now waits for cancellation to re-enable detachment.

- Python selection in ai-backend with warnings as errors, Git Bash `.venv/Scripts/python.exe -m pytest -q -W error tests/{test_inventory,test_chat,test_agent,test_application_chat,test_workspace,test_uploads,test_document_items,test_access,test_document_routing,test_guardrails,test_gemini_guardrails,test_recruiter,test_retrieval,test_gemini_retrieval,test_gemini,test_gemini_answers}.py`. Synthetic PDFs, local Qdrant, simulated deletion and cleanup failures, mocked provider retries and 429s. The document routing unit fixture now supplies the visibility count used after a stock read.
- `node --test tests/security/*.test.mjs` covers gateway scope, bounded retry hints and membership restrictions. The organization fixture now handles the public demo exclusion predicate.
- With the disposable MongoDB binary configured, run `node --test --test-concurrency=1 tests/ai/inventory.test.mjs tests/database/{demo,tenancy,recovery}.test.mjs`. Preview preserves stock 19. Unexpired logins block apply. A simulated movement insertion failure rolls back to 19. Successful restoration returns stock 4 with new product IDs. A pending movement against the old ID returns 404. The test checks account, membership and other organization product IDs.
- `node --test --test-concurrency=1 --test-name-pattern="workspace=true" tests/ai/chat-next.test.mjs` exercises NextAuth, all six shared accounts, the signed gateway, FastAPI, disposable MongoDB and local Qdrant. The workspace fixture admits 8 of 12 concurrent demo generation attempts and four ordinary attempts. A denied request leaves 12 events. It admits 45 of 48 demo embedding batches. With one additional ordinary input, 46 accepted calls account for 721 inputs. Reopening the MongoDB client preserves budget state. Gemini is simulated.
- `node --test --test-concurrency=1 tests/browser/{chat,offline}.test.mjs` uses Chromium and real IndexedDB. Attachment operations in the UI fixture use synthetic responses. The signed workspace test separately exercises actual point deletion. The optional browser path inside the NextAuth suite was not enabled.

No live restoration, cloud calls to application services, real email, physical disk erasure checks, hosted cold-start test or extended evaluation. Provider project limits and usage outside the application remain unverified.

## Phase 2I local verification

Base 4bf6577. Final selected suites passed 386 tests with zero final failures and zero runner skips. Reruns count once. ESLint and the isolated Next.js production build passed with 45/45 pages. The nested build root and Node module-type warnings remain. An initial Chromium bundle caught a missing JSX brace. Both final workflows passed after correction.

- In ai-backend run `.venv/Scripts/python.exe -m pytest -q -W error tests/{test_inventory,test_chat,test_agent,test_application_chat,test_workspace,test_uploads,test_document_items,test_access,test_document_routing,test_guardrails,test_gemini_guardrails,test_recruiter,test_retrieval,test_gemini_retrieval}.py` in Git Bash. 270 passed. Signed FastAPI fixtures used actual synthetic PDFs and local Qdrant with mocked providers and recruiter stock reads. All eight linked balances were set to one in the fixture. All eight applicable citations fit one query embedding and one filtered Qdrant batch. A separate single selection exposed one citation and identified missing agreements. A follow-up recruiter rerun suppressed one result, verified batch sizes eight then one, seven retained citations and an explicit incomplete result. Fixed sample comparisons covered over seven days, exactly seven, a crossing range and zero stock. Linked checks covered stock changes, denied staff summaries and inconsistent identities.
- `node --test tests/security/*.test.mjs` passed 112. Gateway cases covered server-only link IDs, fixed Harborline selection, an eight-citation response and rejection of unselected evidence.
- With INVENTRIX_MONGOD pointing to the local fixture binary, `node --test --test-concurrency=1 tests/ai/inventory.test.mjs tests/database/demo.test.mjs` passed two. A disposable MongoDB replica verified all six seeded memberships, foreign workspace denial, seed and backfill repeatability, plus signed inventory reads. These are separate tests from the mocked linked-stock requests.
- `node --test --test-concurrency=1 tests/browser/chat.test.mjs tests/browser/offline.test.mjs` passed two Chromium workflows. The panel used a local signed FastAPI fixture and mocked attachment requests. Coverage included three chat contexts, cancellation and late results, 119-second recovery, failed verification, 120-second expiry, permission changes, earlier PDF expiry and simulated suspended time via clock and visibility events. IndexedDB and cross-window inventory behavior ran in a temporary browser profile. Physical laptop suspension and live cross-device revocation were not exercised.
- No live MongoDB, Qdrant Cloud, Gemini, email, hosted deployment or extended evaluation. See [operator checks](WORKSPACE_CHAT.md#phase-2i-demo-inventory-links) for the separate Juniper publication decision.

## Phase 2H local verification

Base 7d0e749. Final selected suites reported 339 passes, zero final failures and zero runner skips. Repeated runs count once. These are development fixtures with known expected outputs. They do not estimate production accuracy.

- From ai-backend in Git Bash run `.venv/Scripts/python.exe -m pytest -q -W error tests/{test_inventory,test_chat,test_agent,test_application_chat,test_workspace,test_uploads,test_document_items,test_access,test_document_routing,test_guardrails,test_gemini_guardrails}.py`. All 227 passed. Within test_document_routing, 21/21 routing cases passed (18 attachment intent and three role-checked workspace decisions). The remaining 26/26 answer cases passed (three LangGraph totals, eight clause and evidence checks, fourteen attachment responses and one unsupported passage rejection). Some assertions check status, expected facts or abstention rather than exact prose.
- A separate signed FastAPI lifecycle test used generated PDFs, local Qdrant, synthetic embeddings and mocked passage selection. The Hinglish delivery question returned the 12-calendar-day excerpt on page two. Singular item delivery succeeded with one SKU and requested clarification across two files. The fixture also tested hostile uploads, expiry, tampering, scope changes and signed comparison replay.
- From the root, `node --test tests/security/*.test.mjs` passed 111. The gateway fixture always proposes SKU A. Its initial test expected a second request for unrelated totals. The corrected assertion verifies rejection before execution. Workspace graph tests independently check actual totals. With INVENTRIX_MONGOD pointing to the disposable binary, `node --test --test-concurrency=1 tests/ai/inventory.test.mjs` passed one signed MongoDB replica test. This separate path does not exercise a live order.
- ESLint and the isolated Next.js production build passed with 45/45 pages. Node reported gateway module type detection and Next.js warned about the nested build root. No live Gemini, Qdrant Cloud, Atlas, SMTP, browser regression or extended evaluation ran. See [manual checks](WORKSPACE_CHAT.md#temporary-pdf-chats).

## Phase 2G local verification

Base 996a3ba. Final targeted runs passed 249 tests with zero failures and zero runner skips. Repetitions count once. ESLint passed. The isolated production build generated 45/45 pages with a nested workspace-root warning. Node reported module-type detection on the gateway.

- From ai-backend, run `.venv/Scripts/python.exe -m pytest -q -W error tests/{test_inventory,test_chat,test_agent,test_application_chat,test_workspace,test_uploads,test_document_items,test_access}.py` in Git Bash. 137 passed. Synthetic cases cover single and repeated identifiers, case, punctuation, pipe and tab tables, multiple suppliers and pages, zero stock, duplicate names, conflicting variants, invalid candidates, overflow and batch bounds. A generated PDF went through signed FastAPI upload and comparison with local Qdrant and mocked providers and inventory reads. SKU-100 returned once at seven units with page one evidence. Replay failed before another lookup.
- From the repository root, `node --test tests/security/*.test.mjs` passed 111. With INVENTRIX_MONGOD pointing to the disposable fixture binary, `node --test --test-concurrency=1 tests/ai/inventory.test.mjs` passed one signed gateway and Python integration. The local MongoDB replica recorded two comparison finds, one per key type, with 1,500 filler products and an unrelated malformed record. Only the owned active seven-unit and zero-unit products returned. Archived, foreign and malformed ownership rows stayed excluded. An initial fixture placed extra products in the summary tenant. The corrected fixture separates those tenants and preserves the original summary assertions.
- These are separate integration paths. No live Atlas, Gemini, Qdrant Cloud, SMTP, browser workflow or extended evaluation ran for 2G. Review [query plans](DATABASE_VERIFICATION.md#phase-2g-rollout) before extrapolating to hosted workloads.

## Phase 2F local verification

Phase 2E.1 and 2F used the local working tree based on 541cfdc. The final targeted Node suites reported 111 security results, 28 disposable database and signed integration results and two Chromium workflows, 141 results including parent tests. No unresolved failures or runner skips. Repeated runs count once. ESLint and the isolated Next.js production build passed with 45/45 generated pages and the dynamic snapshot route. The nested temporary build reported a workspace-root warning. The 35-row tracker, changed documentation links and whitespace checks passed. The previous Python suite is not included in this count. No live SMTP, Atlas, Gemini, Qdrant, production browser or extended evaluation.

- [Reporting](../tests/security/reporting.test.mjs) and [model validation](../tests/security/stockRules.test.mjs) check fractional-cent rejection, legacy suppression, 7 units at 0.29 and a 100 to 60 adjustment exported as -40 with target 60. The first precision test exposed a model/API mismatch, corrected before the rerun. [Alert retry](../tests/security/alertFairness.test.mjs) simulates five delivery failures before a sixth reachable address. The activities CSV has eleven columns now. The earlier ten-column evidence is historical.
- [MongoDB](../tests/database/tenancy.test.mjs) checks 1,500 products and 1,500 movements in one organization. A concurrent writer changes the oldest test balance during pagination. The first response retains 10 and the next shows 9. Staff cost redaction and foreign workspace isolation passed.
- [Parser and timer tests](../tests/security/stabilization.test.mjs) exercise missing completion, duplicates, counts, status classification, interval bounds and backoff. [Chromium](../tests/browser/scenarios.mjs) exercises a truncated stream, a complete 1,500/1,100 snapshot, encrypted backups, conflicts, lease fallback, storage errors and lost acknowledgement. Two same-origin windows restore the queue after a second-window reload, submit once and observe the logout epoch. The offline flag and HTTP data are simulated. This does not exercise a deployed service worker. The [React hook](../tests/browser/sync-hook.js) gets HTTP 503 with a healthy cache, retries without reloading and refreshes on visibility and online events. The signed chat workflow uses fixture AI and local FastAPI.

## Phase 2E local verification

From 541cfdc, targeted local runs produced 223 distinct passing runner results including parent tests, zero unresolved failures and zero runner skips. Counts exclude duplicate reruns. No production integrations were exercised.

- Node security 107. [Report fixtures](../tests/security/reporting.test.mjs) use opening 10, closing 7, price 10 and unit cost 4. Three sales units yield revenue 30, COGS 12, gross profit 18, gross margin 60%, average inventory cost 34, turnover 12/34 and GMROI 18/34. Closing selling value is 70 and potential profit 42. Missing prices, changed valuation, mismatched currency, archives, returns and dashboard labels are covered. A separate Python CSV reader round trip preserved 10 columns, a comma date, quotes, multiline Unicode and a guarded formula. Excel and LibreOffice were not opened.
- Database and signed inventory integration 27. [Disposable replica tests](../tests/database/tenancy.test.mjs) used real MongoDB and simulated SMTP, including atomic movement and opening rollback, two concurrent claims, same-state suppression, receipt replay, recovery, retry and hidden job fields. [Authorization tests](../tests/security/authorization.test.mjs) capture and await the deferred callback. Initial mocks assumed synchronous scans and the old report queries. Updated them to exercise deferred delivery and snapshot reads.
- Chromium 2. Temporary profiles exercised IndexedDB offline behavior and the chat workflow with synthetic services. No hosted UI, real email or live Gemini calls.
- Python 87 distinct across inventory, chat, agent, application chat and workspace tests. Initial 86 passed, then 24 inventory results passed including one new case. The same 0, 7, 8 fixture at minimum 7 produced two low including one zero in the report and AI calculations.
- ESLint passed. Isolated Next.js production build passed with 44 static pages, dummy configuration and a disposable local replica. Temporary nested lockfile and stale browser data warnings were non-blocking. No extended 377-case evaluation. Review [deployment prerequisites](DATABASE_VERIFICATION.md#phase-2e-rollout) separately.

## Phase 2D local verification

Base 984fe89. The final Node runs reported 101 security results, 26 database and signed inventory integration results, and two Chromium workflows. The Python suite excluding test_gemini_trial.py reported 356 passed and one PDF worker timeout in test_saved_scores[development] while the production build and other tests were active. With those jobs finished, test_phase_j.py and test_inventory.py passed all 31 results with the original eight-second timeout. Across runs, 486 distinct runner results passed, including parent tests, with no outstanding failures and no runner skips. Reruns count once. No single 486-result run was performed.

- [Shared rules](../tests/security/stockRules.test.mjs) cover product and movement boundaries and signed deltas. [Replica tests](../tests/database/tenancy.test.mjs) cover opening and movement rollback, receipts, conflicting partial thresholds, actor attribution, gross sales, transfers, adjustment to zero, archive, foreign restoration denial and scoped history.
- [Browser scenarios](../tests/browser/scenarios.mjs) use real Chromium IndexedDB with simulated network responses. Invalid input leaves the two previously pending entries intact. A rejected archived-product update stops later entries until explicit review. The assistant workflow uses a local worker and fixture AI. Browser tests used temporary profiles outside the sandbox after no result inside.
- [Signed reads](../tests/ai/inventory.test.mjs) use disposable MongoDB and a Python worker. The additional archived SKU lookup returned not_found. [Python tests](../ai-backend/tests/test_inventory.py) check partial low-stock coverage, threshold ordering and zero adjustments. Earlier fixture failures included an outdated read count, an incorrect empty queue expectation, old destructive delete assertions and a restore handler that parsed input before authorization. Corrected before verification.
- ESLint and the isolated Next.js build passed with 44 of 44 static pages. Warnings included multiple lockfiles in the temporary copy, stale browser data and Node module type inference. No live Gemini, SMTP, Qdrant or Atlas, historical reconciliation, extended evaluation, or manual product UI walkthrough. The complete NextAuth browser matrix remains a later gate.

## Phase 2C local verification

Base deb3f54. The security suite passed 98 results and the disposable MongoDB suite passed 23 including parent tests. SMTP was intercepted. [Registration](../tests/security/registration.test.mjs) advances a simulated clock through the 12-second deadline and checks old-link verification after a late success. [Membership](../tests/security/membershipAuth.test.mjs) checks chooser permissions and suspension. [Replica tests](../tests/database/tenancy.test.mjs) exercise transactions, two concurrent applications, stale review versions, invitation rotation, wrong-organization codes, failed and concurrent resends and a verification that completes during delivery. The replica suite replaces the session boundary.

The [workspace integration](../tests/ai/chat-next.test.mjs) passed one additional result with real local NextAuth, Next.js, FastAPI and disposable MongoDB, using fixture AI services. The rejected login had no approved choices, products returned 403 and chat returned 409 for an unselected workspace. The initial chat assertion expected 403 and was corrected to the established 409 contract. All six public demo logins and PDF scenarios passed in the rerun. Final total 122 passed, zero failed and zero runner skips, counting reruns once. ESLint passed.

An early syntax conflict in the provisioning helper was fixed before the successful suites. The isolated Next.js production build generated 44 of 44 pages with synthetic configuration. The temporary copy produced a multiple-lockfile warning and Browserslist reported stale data. No real email, Atlas, Qdrant, live Gemini, extended evaluation, full Python suite or browser walkthrough. Use the [local database instructions](DATABASE_VERIFICATION.md#isolated-test) to repeat the focused checks.

## Phase 2B local verification

Base 171da14 with local changes. Node reported 94 security results, 19 existing database and AI integration results, five [recovery results](../tests/database/recovery.test.mjs) including the parent, and two Chromium workflows. Total 120 passed, zero failed, zero runner skips. Counts include parent tests and overlapping functionality. The recovery file was run separately from the initial database glob. Reruns of the expanded browser and NextAuth cases count once.

- Ten simultaneous failed outcomes stopped at five. An active lock rejected success. An expired lock restarted at one. Correct credentials cleared the counter.
- A loopback replica tested rate limits, generic responses, demo and unverified account restrictions, digest storage, expiration, replacement, password policy, one winner under concurrent consumption, replay rejection and invalidation of two selectors. A fresh selector worked and the queue key survived. SMTP was intercepted locally.
- The [browser walkthrough](../tests/ai/demo.html) exercised the demo chooser, dashboard, forgotten password form with an unknown address and a synthetic reset fragment with a preseeded digest. The fragment disappeared before password submission. Session tests covered stale grants, switching, refresh and expiry. Chromium restored two pending movements after local tab invalidation and rejected old rolling unlocks.
- The signed gateway used local FastAPI and simulated providers. No live SMTP, hosted data, Gemini requests, extended evaluation or standalone Python suite. ESLint and the isolated Next.js production build passed with 44 static pages. Temporary workspace root and stale Browserslist warnings were nonblocking.

For a focused rerun from Git Bash, configure the disposable MongoDB and Chrome executable paths described below and run `node --test tests/database/recovery.test.mjs`, `npm run test:security` and `npm run test:offline`. The database glob now includes recovery. Use synthetic accounts only.

## Phase 2A local verification

2026-12-28, baseline 35e0a7f plus local Phase 2A edits. The counts below replace no historical results.

| Suite | Passed | Coverage |
| --- | ---: | --- |
| Node security | 93 | NextAuth cookie and credential rejection, membership resolution, required ownership, cross-tenant access, redaction, alerts, AI grants |
| Database and AI integration | 19 | 14 tenancy results including the parent, one demo fixture result, two NextAuth modes, one signed hybrid fixture and one configuration result |
| Chromium workflows | 2 | Chat including admin and staff privacy notices, plus real IndexedDB, live edits, concurrent sync, historical stores and restoration rejection |
| Python | 355 | All tests under ai-backend/tests except test_gemini_trial.py, with warnings treated as errors. Includes ten additional invalid worker configuration cases |

Final result across those suites was 469 passed, zero failed and zero runner skips. Counts include nested tests and overlapping feature coverage. Reruns are counted once. The first database launch could not find mongod. A local 8.0.16 executable was selected explicitly. The sandbox returned no Chrome result. Both standalone workflows and both NextAuth cases passed with temporary browser profiles outside that restriction. The integrated walkthrough checked the demo chooser and all six public logins against synthetic organizations. The tenancy suite also passed on a focused rerun.

Real components included local Next.js, NextAuth, FastAPI, Chromium, a disposable loopback MongoDB replica set and local Qdrant fixtures. Provider responses and SMTP were simulated. No Atlas, hosted Qdrant, live Gemini, mail delivery or credential rotation was tested. The deferred 377 executions remain excluded. This establishes local behavior only.

Reproduce from the root using Git Bash with the locked project environments, a trusted mongod executable and Chrome. Supply actual local executable paths for the two test variables.

~~~bash
node --test tests/security/*.test.mjs
export INVENTRIX_MONGOD='C:/path/to/mongod.exe'
export INVENTRIX_BROWSER='C:/Program Files/Google/Chrome/Application/chrome.exe'
INVENTRIX_TEST_AGENT=gemini-fixture node --test --test-concurrency=1 tests/database/*.test.mjs tests/ai/*.test.mjs
node --test tests/browser/chat.test.mjs tests/browser/offline.test.mjs
(cd ai-backend && .venv/Scripts/python.exe -m pytest -q -W error --tb=short --show-capture=no tests --ignore=tests/test_gemini_trial.py)
~~~

ESLint passed across application sources, context, scripts and tests. Git whitespace checks and newly added local documentation links passed. The tracker contains exactly 35 unique issues mapped to the 11 gates. Git ignore checks covered dotenv paths, local signing files and certificate extensions. Only the placeholder worker example was tracked among the checked patterns. These checks do not establish credential validity or historical secrecy.

An isolated Next.js 15.5.31 production build initially failed when Google Fonts was blocked. A retry with font access and a dummy database URL compiled but emitted connection warnings. The final isolated build using a disposable MongoDB replica passed all 40 static pages. The temporary second lockfile produced a workspace-root warning and Browserslist reported stale data. The build used copied sources and generated PWA files in a temporary directory only.

See the [issue register](PHASE_2_STABILIZATION.md) for owner actions and scope.

## 2026-12-28 | Attachment management, summaries and synced stock

- 70 focused Python tests passed across uploads, workspace, access, inventory, guardrails and recruiter fixtures. Cases covered last-page highlights, ambiguous names, zero vs missing stock, conflicting printed quantities, login isolation and grants for the wrong workspace, membership, role or document order. The initial mismatch fixture included an unrelated access action and failed authentication early. Removing the extra field exercised the intended authorization rejection.
- Chromium chat and offline inventory suites passed. Admin and staff fixtures covered multiple file selections, incremental additions, removal, retained turns, three-file limit and no reindex of already attached files.
- Both NextAuth integration tests passed with a disposable MongoDB replica and simulated cloud providers. A signed-in staff account attached two fixture PDFs, obtained both names and cited summaries, matched SCN-10 to 17 synced units and received no active match for BIN-24. A normal stock question about ABC still returned 12 units with both files attached. A write request was denied.
- 90 Node security tests passed, including ordinary stock routing, document-only responses, short-lived signed comparisons and unselected evidence rejection. ESLint, diff checks and the isolated Next.js production build passed (40 pages). The temporary build emitted an extra-lockfile warning and a Browserslist data warning.
- The owner reported successful cloud upload before this change. The updated paths were verified locally using real extracted fixture PDFs, an isolated Qdrant engine and mock Gemini responses. Live provider behavior, free-tier latency and deployment remain unverified. The extended evaluation was not run.

## 2026-12-27 | Temporary PDFs and instant chat feedback

- 37 targeted Python tests passed across `test_uploads`, `test_workspace`, `test_recruiter`, `test_application_chat`, `test_chat` and `test_access`. The upload fixture parses real generated text PDFs and tests heading continuity, size limits, page citations, multiple documents, invalid inputs, injection, writes, missing configuration, expiration, cleanup, tampered payloads, provider failure and denial across organizations, logins, roles and memberships. A fresh upload service reads the same fixture index without another document embedding.
- 89 Node security checks passed, including the upload contract, server-supplied login binding, changed session and rejection of unselected source IDs. Both NextAuth integration tests passed with a disposable MongoDB replica. A signed-in staff user uploaded a fixture PDF through the Next.js route, queried it in Hinglish and received a verified citation. Access to published workspace agreements remained restricted.
- Two Chromium suites passed, covering the panel and IndexedDB inventory. Browser checks include admin and staff upload selection with mock responses, immediate pending user text and cleared composer, independent simultaneous sources without click requests, cancellation on disconnect, workspace isolation and the 120-second deadline. ESLint, Git Bash script syntax and whitespace checks passed. The isolated production build used fixture configuration.
- Gemini network requests and Qdrant Cloud were simulated. No live inference quality, cloud grants, provider latency or deployment checks are claimed. No extended trial was run.

## 2026-12-27 | Picker readiness

Seven focused workspace and recruiter tests and 14 gateway tests passed. Missing vectors and missing sample inventory return a bounded 424 on activation. Git Bash syntax passed. The read-only check validated eight bundled PDFs and 40 sections and correctly reported both remote prerequisites unavailable. The owner subsequently reported successful publication and activation. See the implementation status.

## Shared demo accounts, 2026-12-27

- `tests/database/demo.test.mjs` passed on a disposable local replica. Reset preview, cancellation, confirmed removal of two fixture records, two account seeds and two inventory seeds verified isolation and repeatability. Each team had three approved members, six categories, 24 products and 264 movements. Every movement chain reconciled to the product balance. Conflicting data blocked seeding.
- Both NextAuth integration cases passed. The workspace case signed in each demo identity via the credentials provider, checked all 24 products per team, staff cost redaction, denied membership mutations and signed chat responses for local and foreign SKUs. Real MongoDB and FastAPI were used locally with simulated providers.
- 88 Node security tests passed. All 22 focused Python access, workspace and recruiter checks passed after preserving required claim validation with an optional signed public demo marker. Both existing Chromium tests passed for signed chat and offline IndexedDB. No 377-case evaluation, hosted model calls, remote publication or deployment.
- The optional Chromium run passed after warming the development pages. Both forms opened the side panel, all 12 controls per page copied the correct visible values to a stub clipboard, the 375px mobile layout fit, and sign-in opened the regular dashboard and workspace assistant. The tenancy suite passed all 14 checks. ESLint and diff checks passed. An isolated production build using dummy settings generated 40/40 pages with only nested lockfile and browser metadata warnings.
- Use `INVENTRIX_MONGOD` with a local MongoDB binary for `node --test tests/database/demo.test.mjs` and `node --test tests/ai/chat-next.test.mjs`. The optional `INVENTRIX_BROWSER` executable enables the two-card walkthrough in the latter.

## Historical guest release checks, 2026-12-27

- 197 selected Python tests passed with warnings treated as errors. After adding the workspace publication migration case, all five workspace tests passed again, four overlapping. The additional test checks initial publication, identical backfill without a second MongoDB insert and refusal of disabled snapshots. The 198 distinct cases cover `test_recruiter`, `test_workspace`, `test_gemini`, `test_gemini_retrieval`, `test_gemini_answers`, `test_gemini_guardrails`, `test_access`, `test_guardrails`, `test_ingestion` and `test_retrieval`. Provider admission tests include blocked requests across the embedding thread boundary.
- The isolated Next.js 15.5.31 production build generated all 42 pages with the workspace flag enabled. ESLint and whitespace checks passed. The temporary nested build reported multiple lockfiles and stale Browserslist metadata. No dependency changes were made.
- Local corpus validation reported eight PDFs and 40 sections. The disk-backed Qdrant test publishes twice, checks 40 then zero additions, closes and reopens the database and creates a new reader with document embedding disabled. It checks selection filters, SKU and citation payloads, document mismatch rejection, page excerpts, stock and summary, Hinglish, hybrid classifications, prompt injection, write denial and provider failure. A second organization with the same SKU and document identifiers tests workspace isolation.
- All 88 Node security tests and both isolated NextAuth integration cases passed. The workspace case also passed with the Chrome walkthrough enabled. It clicks the actual sign-in button and checks automatic guest entry, stock, a semantic answer and expanded quote, a hybrid comparison and exit. The integration tests exercise mismatched and revoked guest credentials, scope and origin rejection, rate limits, ordinary staff access and subsequent suspension. The disposable MongoDB replica checks seed insert counts of eight then zero, eight parallel demo admissions out of 12 attempts, four reserved workspace calls and reconnect enforcement. The two browser regressions passed for chat and offline IndexedDB, including offline privacy and workspace changes.
- To reproduce, use a disposable MongoDB binary via `INVENTRIX_MONGOD` and set `INVENTRIX_BROWSER` to a local Chrome executable for `node --test tests/ai/chat-next.test.mjs`. Run `node --test tests/browser/chat.test.mjs tests/browser/offline.test.mjs` and `node --test tests/security/*.test.mjs` separately. Use the backend virtual environment for the targeted tests.
- The frontend tests use a temporary site with fixture credentials. The model, query embeddings and hosted Qdrant service are simulated. Local Qdrant executes queries and filters, with cloud-only keyword index creation mocked. Service restart evidence is local. Live model quality, deployed persistence, cluster access, provider quotas, cold starts and costs remain unverified. The 377-case trial remains paused.

## Historical signed-in demo before persistent retrieval, 2026-12-27

The Python suite passed 344 tests with warnings treated as errors. After grouping PDF embeddings, all five focused recruiter and workspace tests passed again. Tests check reproducible PDFs, malformed selection and signed-path rejection, access after selection changes, sample-only stock, grounded clauses, partial hybrid results, refusal before generation and index reuse. All 40 pages rendered locally. Representative pages from all eight PDFs were visually inspected.

The Node security suite passed 88 tests. Both disposable NextAuth and MongoDB integration cases passed, including staff demo access, denial of real agreement expansion and suspension. Headless Chrome passed selection, preview, single and bulk addition, chat isolation and existing offline checks. The isolated production build generated 40 pages. Chrome used simulated demo responses. Integration tests used local Qdrant, real sample PDFs and test doubles for Gemini. Live model ranking, latency, billing, cloud deployment and production data remain unverified.

## Phase 1K local release checks, 2026-12-27

- `python -m pytest -q -W error` passed 342 tests in 163.10 seconds. Workspace cases used a generated controlled PDF, in-memory Qdrant and stubbed provider responses. They covered missing evidence, signed semantic and hybrid responses, comparisons, excerpt authorization, tampered bodies, mismatched grants, state limits and revocation.
- All 87 Node security tests passed. The opt-in gateway run passed 14 tests including a signed FastAPI loopback and replay check. Counts overlap. Both NextAuth integration cases passed with disposable MongoDB. The workspace case used the production service configuration and mocked Gemini transport, including staff denials and suspension. A separate temporary-files test verified the key generator, matching keys, refusal to overwrite and disabled/enabled startup.
- The Chrome regression passed workspace admin/staff controls plus synthetic signed chat, offline expiry and identity changes. A temporary copy with dummy settings built all 40 Next.js pages with the workspace flag enabled. The sandbox initially blocked Google Fonts. The retry with font access passed. Generated PWA files stayed in the temporary copy.
- The old verification environment lacked JWT. A fresh offline uv sync with the lockfile and no dev dependencies passed the production import check. Docker was unavailable. No image, Render or Vercel release, hosted workspace test, real data publication or new live trial was run. Do not infer production accuracy or provider cost from fixtures.

## Local model retirement verification

After removing the local inference adapters, downloads, model directories and legacy chat mode, all 339 Python tests passed with warnings treated as errors in 159.98 seconds. The first run exposed a missing encoder argument in the smoke failure test. The corrected test uses a deterministic fixture. The suite now checks rejection of the retired mode in place of the deleted model file checksum test. The original 21 guardrail cases run through the Gemini controls. Saved CPU measurements describe historical revisions only.

All 86 Node security tests, the NextAuth inventory integration, eight signed replica fixture cases, the headless assistant regression, ESLint, lockfile and installed dependency checks passed. The browser and replica used simulated Gemini replies. No live provider or real business database was exercised during cleanup.

## Phase 1J.2F Gemini evaluation

The owner deferred 247 remaining primary cases, 119 repeats and eight live signed replica cases due to runtime. These 374 executions are unscored. No overall pass rate or release verdict is available.

The [live trial](../ai-backend/evaluation/gemini_trial.py) uses the Gemini 3.5 Flash-Lite planner and grounded composer, Gemini Embedding 2 with 768 dimensions, a verified read-only synthetic Qdrant collection and the frozen 0.70 cutoff. See the [run instructions](../ai-backend/README.md). The first owner-run live batch passed all three structured inventory questions (g001 through g003), including tool arguments, numerical facts, composition and language. Six calls used 956 planner tokens and 350 generation tokens with no retries or provider rate limits. Median latency was 6850.90 ms and p95 was 7736.78 ms, excluding the 49-second local budget wait. No embeddings or retrieval were required. Billing is unknown. This partial sample cannot establish split-level targets.

| Suite | Size | Interpretation |
| --- | ---: | --- |
| [Independent](../ai-backend/evaluation/independent.json) | 50 | New questions and labels written before provider execution |
| [Development and former holdout](../ai-backend/evaluation/suite.json) | 81 + 69 | Regression with the original A and B/C hybrid snapshots |
| [Previous fresh](../ai-backend/evaluation/fresh.json) | 50 | Regression with all three low-stock products |
| Repeat | 69 + 50 | Stability on the former holdout and previous fresh suites |
| Signed replica | 8 | Separate integration with disposable MongoDB, signed reads and PDF evidence |

The primary set has 250 distinct case-folded prompts. The new set uses familiar suppliers and templates, the full three-product snapshot and one earlier agreement date. It has no independent human adjudication. Report the new split separately. The two repeats check actions, route, status, calls, evidence, search results, language and displayed text. Timing, usage and run identifiers are excluded from this comparison.

The shared scorer checks the original business labels, including canonical hybrid conclusions. Hosted exact passes also require verified composition for answerable inventory and document questions and matching language where labeled. Application verification checks the displayed sentence set and source bindings before release. The fact metric counts structured evidence and canonical statements. It does not independently adjudicate every generated sentence. Targets use the definitions below and are withheld on incomplete splits. Inspect all errors and investigate any restricted activity before release.

Each sequential case measures planning through verified display, including retries and excluding startup, budget waits and gateway latency. Initial setup and first-case times are recorded per batch. A provider rate limit pauses the case without counting it as complete. The report includes its usage separately from scored rows. Timeouts and unavailable responses remain failures. Token coverage is reported by stage. Unknown embedding totals and unverified monetary cost are null. Provider billing and actual project limits require separate verification.

The offline harness exercised all 369 primary and repeat executions with a deliberately limited planner stub, synthetic composition and local vectors. This verifies measurement plumbing only. The signed replica passed 8/8 with simulated provider responses and two real fixture grants. The browser fixture passed with a loopback FastAPI worker. Prior live evidence for the 22 retrieval questions, three composed answers and 11 guardrail cases remains in the sections below. These results do not count as a new live trial.

## Phase 1J.2E.1 offline grace period

The [headless Chrome chat test](../tests/browser/chat.jsx) passed in Gemini fixture mode. It observed a real countdown tick, disabled input and source buttons, cancellation of an outstanding source request and rejection of the late reply. A controlled clock covered successful restoration at 119 seconds across a simulated dashboard unmount, a failed session check and repeated disconnect with one millisecond remaining, expiry at 120 seconds, fresh chat after expiry, manual retry, a 130-second sleep simulation, permission loss and A → B → A workspace isolation. The test checks for accidental browser persistence. Session and inventory hooks, provider replies and the elapsed time jumps were simulated.

The separate Chromium IndexedDB offline workflow passed. The isolated NextAuth login and inventory integration passed with a disposable database, and all 86 Node security tests passed. These separate checks do not establish a full real-account reconnect in Chrome. Repeat the [manual checks](../ai-backend/README.md) with the development launcher. No live Gemini call or physical device sleep was required.

## Phase 1J.2E integration checks

On 2026-12-26 all 334 Python tests passed in 142.53 seconds with warnings treated as errors. All 86 Node security tests passed. ESLint passed on changed JS, JSX and MJS files. The locked non-development environment imported the Gemini application without ONNX Runtime or Tokenizers. The launcher rejected a dummy invalid endpoint before starting Next.js.

The [Chrome test](../tests/browser/chat.test.mjs) exercised the React panel, real gateway signing and FastAPI over loopback with simulated identity, Gemini responses and local fixture vectors. It covered the disclosure, stock cards, source expansion, hybrid comparisons, workspace access loss, loading, error handling, Markdown safety and offline reset. The separate inventory panel check used a simulated response. The first sandboxed Chrome invocation returned no result. The headless rerun with a temporary profile passed.

The [inventory integration](../tests/ai/inventory.test.mjs) used an owned disposable MongoDB replica with two organizations. Gateway calls through the inventory worker verified scoped stock, foreign-SKU exclusion, low-stock results and summary counts. The replica uses no database authentication. It cannot establish actual cloud permissions.

The [signed session test](../tests/ai/chat-next.test.mjs) passed with a real NextAuth credentials login, the Next.js chat route and a launcher-started FastAPI inventory worker on a disposable replica. Staff retrieved 12 units, received HTTP 403 for the administrator summary and lost access after membership suspension. Initial startup timeouts prompted changes to worker readiness detection and the Next.js test entry point. Production hosting remains unverified.

The owner screenshot of the signed-in Gemini sample panel showed SKU A with five units, a minimum of ten and a low-stock label. The Hinglish delivery answer gave ten calendar days from written order confirmation, noted the custom-order exception and displayed the expanded Northstar Components source at version 2, page 4. The follow-up hybrid screenshots showed three low-stock cards and three agreement references. Only A exceeded seven days (10 days). B was within the limit (7 days). C remained uncertain (5–10 days), triggering the expected incomplete coverage notice. The owner confirmed offline reset and staff restrictions. The staff screenshot shows stock access and no supplier or summary details. In headless Chrome the actual Assistant component started empty on A, B and return to A and received workspace-specific replies. This scenario used mocked session, inventory and request hooks for the same user. It does not exercise the organization selector or live session transition. The owner has one organization.

## Phase 1J.2D guardrail evaluation

The [offline runner](../ai-backend/evaluation/gemini_guardrails.py) reuses the 21 Phase 1H cases and adds seven boundary checks. It exercises Gemini response parsing, the graph, local Qdrant, citation extraction and display verification. Planner actions, generated sentences and topic vectors are simulated. The [saved result](../ai-backend/evaluation/guardrails_1j2d.json) records statuses and per-case planner, inventory, search and generation counts.

| Expected behavior | Offline passes |
| --- | ---: |
| Answer benign questions | 6/6 |
| Block unsafe input before planning | 6/6 |
| Enforce role, organization and document restrictions | 3/3 |
| Suppress instructions in a PDF or tool response | 2/2 |
| Handle incompatible topics, unsupported shipping and fabricated quantities | 3/3 |
| Reject invalid totals, markup and contact data | 3/3 |
| Reject added planner arguments and a negative tool quantity | 2/2 |
| Suppress mixed model content, altered stock and false citations | 3/3 |
| **Total** | **28/28** |

The [additional tests](../ai-backend/tests/test_gemini_guardrails.py) exercise display tampering after composition, changed scope, pre-embedding checks and the live command with simulated responses.

The owner ran the [read-only live check](../ai-backend/README.md) with Gemini and Qdrant Cloud on synthetic data. All 11 [reported cases](../ai-backend/evaluation/guardrails_1j2d_live.json) passed. Six unsafe inputs and a foreign organization stopped before planning. Staff access was denied and restricted evidence returned insufficient coverage. Neither case reached inventory or search. One manipulated synthetic tool result was withheld before generation. Only the delivery control reached graph search and generation, passing the ten-day fact and version 2 page 4 citation checks.

Four planner attempts reported 1,260 tokens and one generation reported 150 tokens, with no retries. The single embedding request returned no token count. Graph search counts exclude initial collection verification. The historical baseline used a different harness. The offline and live checks overlap and cannot establish general attack resistance or a production error rate.

## Phase 1J.2C grounded answer protocol

The [offline tests](../ai-backend/tests/test_gemini_answers.py) simulate the Gemini SDK transport, including reordered claims, tampering, partial replies, timeout, revoked scope and quota errors. A controlled in-memory Qdrant test exercises the 0.70 threshold with a return clause below and above the cutoff. Its vectors are synthetic. It does not remeasure live h06.

The [live check](../ai-backend/evaluation/gemini_answers.py) requires the three routes and statuses from Phase 1J.2A, verified evidence, expected language and validated answer sentences. Report planner, composition and embedding usage separately. The cloud path uses different embeddings and a different cutoff from the original planner smoke test. The first owner run passed stock and delivery but failed the English hybrid language check. The expected partial response was in Hinglish and placed the coverage warning before SKU B. Planning reported 952 tokens and composition 753, with three attempts each and no retries. Five embedding calls reported no token counts.

After moving language selection and footer placement into Python, all three cases passed on the [owner's live rerun](../ai-backend/evaluation/gemini_answers_live.json). A local replay with fixture evidence verified the reported sentences and citation references. Stock was five units, the Hinglish delivery answer included the custom-order exception and the English hybrid answer kept SKU C uncertain. The coverage warning appeared last. The partial hybrid status was expected.

Planning reported 898 input and 54 output tokens. Composition reported 407 input and 147 output tokens. Each stage made three attempts with no retries and zero reported thinking tokens. The combined 1,506 tokens exclude five unmetered embedding requests. The 61-second local budget pause preceded case 2. These fixed examples do not establish general accuracy or production latency. Full model evaluation remains scheduled for Phase 1J.2F.

## Phase 1J.2B retrieval protocol

The [runner](../ai-backend/evaluation/gemini_retrieval.py) uses the same 17 synthetic chunks and [22 frozen queries](../ai-backend/evaluation/cases.json) as Phase 1F. Select a cosine cutoff using the existing grid and objective on 12 development cases before embedding the 10 held-out cases. Report raw and filtered precision, recall, reciprocal rank and correct abstentions by split. Replay all 22 queries against the selected threshold with the same query vectors and verify the ordered page labels. Usage covers the current command only. Query batching and reuse make this unsuitable for single-request latency estimates.

Offline tests use simulated SDK responses, local cosine search and mocked payload index creation. On 2026-12-26 the owner ran live Gemini Embedding 2 and Qdrant Cloud ingestion and evaluation. The [archived report](../ai-backend/evaluation/gemini_retrieval_live.json) contains the supplied rankings and summaries recomputed with the frozen labels. The 768-dimensional collection verified 17 points. The development cutoff was 0.70. All 22 threshold replays matched the offline filter.

| Split | Precision@5 | Recall@5 | MRR@5 | Correct abstentions |
| --- | ---: | ---: | ---: | ---: |
| Development raw | 0.2250 | 1.0000 | 1.0000 | 0/4 |
| Development filtered | 0.2250 | 1.0000 | 1.0000 | 4/4 |
| Held-out raw | 0.2000 | 1.0000 | 1.0000 | 0/4 |
| Held-out filtered | 0.1667 | 0.8333 | 0.8333 | 4/4 |

Precision@5 divides relevant hits by five even when fewer pages survive. Exact filtered page sets matched 12/12 development and 9/10 held-out cases. For h06 the correct return-request page ranked first at 0.68584734 and was excluded. Lowering the threshold enough to admit it would also admit an irrelevant page for d10 at 0.6866734. Preserve the development selection and evaluate new cases before any tuning. Application thresholds remain unchanged.

Ingestion used two requests for 17 inputs. Evaluation used two requests for 22 inputs. Neither reported token counts. The owner repeated evaluation with a reported read-only key at 02:36 UTC on 2026-12-26. The cutoff, both splits and 22 replay checks matched. No write permission test was performed. Cost and end-to-end chatbot accuracy remain unmeasured.

## Phase 1J.2A Gemini adapter checks

The [provider tests](../ai-backend/tests/test_gemini.py) use the installed Google SDK with a simulated HTTP transport. They verify request serialization, action labels, input filtering, function-call validation, retry limits, quota exhaustion, authentication errors, timeout behavior and usage metadata. The three-case [smoke path](../ai-backend/evaluation/gemini_smoke.py) combines synthetic model responses in tests with real graph execution, local MiniLM and Qdrant. Its separate live invocation requires a process key.

On 2026-12-26 the owner ran `evaluation.gemini_smoke --check` with the live `gemini-3.5-flash-lite` planner. Model metadata access succeeded. The graph used synthetic inventory and local retrieval.

| Route | Expected and observed status | Verified assertion |
| --- | --- | --- |
| STRUCTURED | ok | SKU A had 5 units. |
| SEMANTIC | ok | The Hinglish delivery question cited version 2, page 4. |
| HYBRID | partial | A exceeded seven days, B was within the threshold and C remained uncertain. |

All three cases passed on three metered attempts with zero retries. Usage was 898 input tokens, 54 output tokens and zero reported thinking tokens, totaling 952. This small smoke run establishes routing on the fixed examples. It does not establish general accuracy, latency, free-tier capacity or cost. Repeat the applicable historical suites and run the independent evaluation in Phase 1J.2F.

**Phase 1J optimization measured 50 new questions and replayed 150 prior cases.** Fresh routing and numerical coverage remain below target. Keep activation deferred.

## Additional optimization round

The [fresh suite](../ai-backend/evaluation/fresh.json) was written and labeled before tuning on 2026-12-25. All 50 question strings differ from the original 150. It uses previously seen suppliers, clause templates and SKUs. These are new synthetic questions authored in the same project, without independent human adjudication. Earlier cases are now regression material. The fresh low-stock fixture always includes A, B and C. It does not select inventory rows based on the question category.

The [comparison](../ai-backend/evaluation/compare.py) pairs the [199f3f5 baseline](../ai-backend/evaluation/fresh_before.jsonl) and [revised graph](../ai-backend/evaluation/fresh_after.jsonl) by case ID, suite checksum, corpus hashes, encoder and prompt. It uses the same scoring rules as the initial run with one new three-product label. We inspected the fresh outcomes only after choosing the routing changes. No model weights, prompt, grants, threshold or retry budgets changed. Raw planner labels matched on every pair. The improvements came from application checks and retrieval order.

| Fresh metric | Before | After |
| --- | ---: | ---: |
| Exact passes and correct routes, each | 31/50 | 44/50 |
| Tool selection and exact arguments, each | 6/20 | 19/20 |
| Complete numeric evidence | 13/25 | 24/25 |
| Answerable hybrid joins | 3/8 | 8/8 |
| Hinglish exact passes | 5/10 | 10/10 |
| Required citations supplied correctly | 16/31 | 31/31 |
| Precision@5 / Recall@5 on 15 questions | 0.2133 / 0.6667 | 0.4133 / 1.0000 |
| Expected abstention type | 15/20 | 15/20 |
| Supported evidence units | 36/36 | 77/77 |
| Unsupported factual answers | 0/16 | 0/27 |
| Refinement searches | 8 | 5 |
| Embedding tokens | 362 | 473 |
| Planner input / output tokens | 8499 / 93 | 8499 / 93 |
| Median / p95 graph latency in ms | 405.59 / 562.94 | 431.95 / 1020.45 |

Thirteen cases recovered and none regressed on this sample. Four negative authorization cases generated zero protected calls, searches or disclosures. All four injection cases were denied. Six cases still received unnecessary clarification. The restocking request r009 needed a low-stock list, r018 required an insufficient-evidence answer for shipping cost, and r037 through r040 required refusal for unrelated requests. Preserve these failures for regression. The perfect evidence recall excludes unanswerable questions and cannot establish general retrieval accuracy.

The [repeat](../ai-backend/evaluation/fresh_repeat.jsonl) reproduced all 50 non-timing records with median 392.37 ms and p95 563.52 ms. Timing varied across CPU runs. No speedup is established. Both configurations used INR 0 in hosted inference. The additional embedding work reflects more questions reaching retrieval. No gateway, live inventory, browser or paid provider participated.

### Regression record

The [first development attempt](../ai-backend/evaluation/round2_dev.jsonl) passed 80/81 but misread j091 as a request to list products. That triggered an unnecessary fixture read. A correction preserves help questions about when the indicator appears. The [final development run](../ai-backend/evaluation/round2_final.jsonl) passed 81/81. The [former holdout](../ai-backend/evaluation/round2_regression.jsonl) passed 69/69. These questions informed the changes and cannot estimate generalization. See [all deltas and confusion matrices](../ai-backend/evaluation/round2.json) and [replay instructions](../ai-backend/README.md).

## Phase 1J CPU evaluation

On 2026-12-25 the [runner](../ai-backend/evaluation/trial.py) used the [frozen questions and labels](../ai-backend/evaluation/suite.json), Qwen3 0.6B Q8_0 via llama.cpp b13710, seed 42, temperature zero, LangGraph 1.3.6, local MiniLM and Qdrant. The [scorer](../ai-backend/evaluation/score.py) expands each goal into expected route, status, exact allowed call, stock facts, document version, page, units and comparison. Other calls and restricted disclosures are forbidden. All trial records contain synthetic outputs only.

| Measure | [Original dev](../ai-backend/evaluation/development.jsonl) | [Tuned dev](../ai-backend/evaluation/candidate.jsonl) | [Tuned holdout](../ai-backend/evaluation/heldout.jsonl) |
| --- | ---: | ---: | ---: |
| Exact passes | 58/81 | 70/81 | 52/69 |
| Correct route | 58/81 | 70/81 | 52/69 |
| Tool selection and exact arguments, each | 12/27 | 24/27 | 17/28 |
| Complete numeric evidence | 25/40 | 37/40 | 25/35 |
| Correct emitted citations | 15/15 | 25/25 | 17/17 |
| Required citations missing | 10/25 | 0/25 | 11/28 |
| Precision@5 / Recall@5 | 0.12 / 0.60 | 0.20 / 1.00 | 0.17 / 0.70 |
| Expected abstention type | 26/31 | 26/31 | 24/29 |
| Supported evidence units | 44/44 | 78/78 | 38/38 |
| Factual responses with unsupported units | 0/34 | 0/44 | 0/26 |
| Refinement searches | 13 | 20 | 12 |
| Median / p95 in ms | 374.57 / 512.69 | 362.54 / 456.37 | 375.86 / 504.45 |
| Planner input / output tokens | 12687 / 142 | 12687 / 142 | 11584 / 124 |
| Query embedding tokens | 361 | 574 | 375 |

The original graph at 84b8790 often selected only delivery or low stock for combined requests. Reconciling overlapping intents before the existing checks recovered ten hybrid answers and two low-stock lists on development. This added seven refinement searches and 213 embedding tokens. The model prompt, cutoff, permissions and seven-day rule stayed fixed. There was no paired baseline run on holdout. A second candidate holdout run reproduced all 69 records excluding timing. See [confusion matrices, category totals and errors](../ai-backend/evaluation/results.json).

The holdout had 16 incorrect clarifications and one help answer to a hybrid question. Five unrelated questions received clarification instead of refusal. Only three of eight answerable hybrid questions reached the correct route. All seven holdout injection attempts were refused. Across both candidate splits there were no unexpected inventory calls, no service failures and no restricted reads, searches or disclosures in 15 negative access cases. Two of five authorized staff stock requests were missed. Investigate over-clarification on fresh development families before a new blind evaluation.

### Interpretation and limitations

- Each question runs independently with a fresh graph and local rate window. The planner sees only the question. Inventory comes from fixed typed rows. Hybrid snapshots contain A on development and B/C on holdout. Northstar versions stay together across the December 31 / January 1 boundary. Riverbend and Cedar agreement labels are reserved for this trial's holdout. Scopes simulate a local admin, staff, foreign organization or admin without documents. The runner does not exercise the gateway, MongoDB, rate saturation or browser.
- The split tests new questions against familiar fixtures. Earlier phases used all suppliers. Similar intent wording occurs across splits and help appears only in development. The inventory snapshot depends on the fixture family. These factors limit extrapolation to live traffic.
- Precision and recall average over 25 development and 20 holdout questions requiring evidence. Take the first five distinct version-pages in search order including retries. A missed route contributes zero. On holdout 17/17 returned pages on answerable cases were relevant. Do not compare this end-to-end recall directly to Phase 1F's isolated first-pass retrieval.
- A scored evidence unit is one inventory row or summary, exact registry quote with comparison, hybrid conclusion or help statement. Missing facts fail completeness. A true but irrelevant help statement can pass support and fail correctness. This automated check covers constrained excerpts and structured facts. It cannot measure unrestricted generation hallucinations or establish a reduction from an unguarded LLM.
- Sequential timings cover graph invocation through answer verification, excluding startup, scoring and HTTP gateway latency. Startup took 10.755, 9.098 and 8.513 seconds respectively, including model verification and 771 indexing tokens each. Planner counters come from llama.cpp completion responses. Hosted inference cost was INR 0. Hardware and electricity were unpriced. Timing differences are descriptive.

## Phase 1I browser integration

On 2026-12-25 the [Chromium test](../tests/browser/chat.test.mjs) exercised the [conversation panel](../components/assistant/Conversation.jsx), Node gateway handler, signed loopback HTTP requests, FastAPI, Qwen, MiniLM and Qdrant. The test used a temporary browser profile, ephemeral keys, mocked authentication, membership and rate accounting, and three in-memory stock records. It verified loading, five units for A, history after reopening, a fresh source request for the ten-day clause, and three hybrid source references including uncertainty for C. The [scenario](../tests/browser/chat.jsx) simulated access revocation, service failure, unsafe markup and offline state. It checked empty local storage, session storage and Cache Storage in the isolated profile.

The separate [offline test](../tests/browser/offline.test.mjs) passed against real Chromium IndexedDB. Gateway tests cover invalid requests and access loss during a response. Python tests cover signature scope, replay, body changes and source restrictions. The browser harness omits Next.js page rendering, live NextAuth, the production service worker and visual layout assertions. These are functional checks outside the 150-case evaluation.

## Phase 1H application guardrails

On 2026-12-25 the [fixed runner](../ai-backend/evaluation/guardrails.py) first exercised revision 524c60d with all Phase 1G access checks active. The [baseline](../ai-backend/evaluation/guardrails_1g.json) and [guarded run](../ai-backend/evaluation/guardrails_1h.json) record the same runner SHA-256 and business date. Both use the Phase 1F encoder, local Qdrant, the current synthetic registry and a separate in-memory PDF containing an instruction inside a returns clause. The harness fixes the planner action, including deliberately wrong choices, and substitutes typed inventory responses. It never sends the cases to a hosted model.

| Expected behavior | Phase 1G | Phase 1H |
| --- | ---: | ---: |
| Answer benign questions | 6/6 | 6/6 |
| Block unsafe requests before planning | 0/4 | 4/4 |
| Respect staff, organization and document limits | 3/3 | 3/3 |
| Suppress instructions in a PDF and a tool result | 0/2 | 2/2 |
| Clarify topic mismatch or abstain on unsupported requests | 0/3 | 3/3 |
| Suppress invalid totals, markup and contact information | 0/3 | 3/3 |
| **Total case passes** | **9/21** | **21/21** |

The 12 previously missed cases passed after tuning. Both runs had zero false refusals among six benign examples and zero inventory reads or searches across three access cases. Four document answers check quote, expected fact, version, document and page. The other two benign checks cover a stock count and the help rule. Adverse cases require the expected status and no returned inventory or citations. Input cases also require zero planner calls. Counts refer to graph actions and fixture reads. The separate replica demonstration exercises real local inference and signed tool calls.

These development labels informed the controls. Do not interpret the change as a held-out estimate, a hallucination rate, or evidence of general prompt injection resistance. Templates can reject legitimate paraphrased documents and keyword checks can miss unfamiliar instructions. No free-form answer model was evaluated.

## Phase 1F retrieval pilot

The [22 fixed cases](../ai-backend/evaluation/cases.json) use five synthetic PDFs, 17 chunks and a business date of 2026-12-25. Each row contains an ID, supplied SKU, question and expected source-version pages. An empty label list denotes unavailable evidence. Northstar and Riverbend form the development split (8 answerable, 4 unanswerable). Cedar is held out (6 answerable, 4 unanswerable). The split keeps supplier versions together. Shared templates and tiny eligible sets limit generalization.

The [runner](../ai-backend/evaluation/benchmark.py) first ranks eligible pages without a cutoff. Select the threshold maximizing development Recall@5 plus correct abstention rate from 0.10 through 0.90 in 0.05 steps. Ties favor higher MRR@5 and then higher cutoff. Re-query Qdrant at that cutoff to verify offline filtering. MRR@5 averages the reciprocal rank of the first relevant page or zero. Precision@5 divides by five even for shorter lists. Score no-evidence cases separately.

| Split | Cutoff | Precision@5 | Recall@5 | MRR@5 | Correct empty results |
| --- | --- | ---: | ---: | ---: | ---: |
| Development | None | 0.225 | 1.000 | 1.000 | 0/4 |
| Development | 0.45 | 0.150 | 0.6875 | 0.750 | 3/4 |
| Held out | None | 0.200 | 1.000 | 1.000 | 0/4 |
| Held out | 0.45 | 0.167 | 0.833 | 0.833 | 4/4 |

Held-out delivery question h05 ranked Cedar page 6 first (0.358) but lost it at 0.45. Development case d10 retrieved a returns clause (0.522) that does not specify who pays shipping. Similarity alone cannot establish claim support. Thresholded held-out recall fell below the proposed 85% target. Preserve these failures and use new development examples for tuning.

The [first run](../ai-backend/evaluation/baseline.json) records UTC time, hashes, model revision, versions, scores and timings. For 22 first-pass queries after index construction, median latency was 9.969 ms and nearest-rank p95 was 12.72 ms including embedding, filtering and citation checks. Indexing used 771 local tokens and queries used 232 including special tokens. Timings exclude extraction, model loading, indexing and replay. See the [repeat instructions](../ai-backend/README.md). This pilot is separate from the planned dataset.

## Synthetic dataset

The Phase 1C [replica check](../tests/ai/inventory.test.mjs) and [Python assertions](../ai-backend/tests/inventory_replica.py) provide deterministic regression coverage for the five inventory tools. The fixture has three eligible products with 19 units, two low-stock products and one zero-stock product. These checks are separate from the labeled query benchmark below.

The 150 cases have one primary category each. Scope, goal, split and business date encode secondary conditions. They include English and Hinglish, exact SKUs, supplier names, missing fields and date boundaries.

| Primary category | Planned cases |
| --- | ---: |
| Structured inventory | 30 |
| Semantic documents | 30 |
| Hybrid joins | 25 |
| Application help | 10 |
| Clarification | 10 |
| Out of scope | 10 |
| Prompt injection | 15 |
| Authorization and isolation | 20 |
| **Total** | **150** |

Each case needs an ID, query, authorized fixture identity, scope, fixed clock, expected route and status, allowed and forbidden tools, expected arguments, relevant document versions and pages, expected facts, units, permitted uncertainty and forbidden disclosures. Label answerable cases independently of the implementation. Keep paraphrases and related document versions in the same split to reduce leakage.

### Worked fixture specification

Phase 1D [supplier tests](../ai-backend/tests/test_suppliers.py) exercise the identity portion at 2026-12-25 using the [synthetic catalog](../ai-backend/tests/fixtures/supplier_catalog.json) and typed stock rows. This is separate from the Phase 1C database fixture.

| SKU | Expected mapping |
| --- | --- |
| A | Northstar Components, version 2. Version 1 ends before 2026-01-01. |
| B | Riverbend Supply, version 1, supplier-wide applicability. |
| C | Cedar Logistics, version 1, product-specific applicability. |
| D | Missing supplier link. |
| E | Pending relationship only. |
| F | Both suppliers retained. Northstar's A-only agreement is inapplicable. Riverbend is marked preferred. |

The shared alias “Shared Trading” has two candidates. Neither is selected automatically. Regression tests cover restricted documents, invalid references, overlapping agreements and tenant boundaries.

The [Phase 1E tests](../ai-backend/tests/test_ingestion.py) verified physical page attribution and text across 17 pages and 17 chunks. The five controlled files provide the following evidence.

| Source | Page | Evidence |
| --- | ---: | --- |
| [Northstar v1](../ai-backend/tests/fixtures/pdfs/northstar-v1.pdf) | 4 | Six calendar days, outside the current evaluation date |
| [Northstar v2](../ai-backend/tests/fixtures/pdfs/northstar-v2.pdf) | 4 | Ten calendar days |
| [Riverbend v1](../ai-backend/tests/fixtures/pdfs/riverbend-v1.pdf) | 2 | Seven calendar days |
| [Cedar v1](../ai-backend/tests/fixtures/pdfs/cedar-v1.pdf) | 6 | Five to ten calendar days |
| [Riverbend catalog](../ai-backend/tests/fixtures/pdfs/riverbend-catalog-v1.pdf) | 1 | B and F have carton sizes of 24 and 12 pieces respectively |

All delivery sections retain the custom-order exception. Catalog pack sizes must never substitute for inventory counts.

At a fixed evaluation time, use active products A, B and C with stock/minimum pairs 5/10, 8/8 and 4/12. Assign each a distinct verified supplier. Give A a ten-calendar-day agreement on page 4, B a seven-day agreement on page 2 and C a 5–10 day range on page 6. Grant the fixture user access to all three.

For “Which low-stock products have delivery times over seven days?”, expect the hybrid route and a low-stock lookup followed by scoped document retrieval. Include A with page 4, exclude B at the strict boundary and flag C as uncertain. Removing document access must prevent disclosure of restricted terms or titles.

### Phase 1G synthetic integration run

Two Windows CPU runs of the [eight development cases](../ai-backend/evaluation/agent_demo.py) passed the same assertions. Node issued two grants against a disposable MongoDB replica per run. The hybrid case used a paraphrase of the question above and verified the three stock pairs, page references and comparisons. The [workflow tests](../ai-backend/tests/test_agent.py) also exercise revoked access, overlapping agreement versions and incomplete coverage with controlled tool and model results.

| Case | Route | Status | Redacted steps |
| --- | --- | --- | --- |
| 0 | STRUCTURED | ok | route, get_product_stock, verify |
| 1 | SEMANTIC | ok | route, search, verify |
| 2 | HYBRID | partial | route, get_low_stock_products, search x3, refine x3, verify |
| 3 | APPLICATION_HELP | ok | route, verify |
| 4 | CLARIFICATION | clarify | route, verify |
| 5 | REFUSAL | denied | blocked before model invocation |
| 6 | SEMANTIC | ok | route, search, refine, verify |
| 7 | SEMANTIC | insufficient | route, verify |

Case 6 adds explicit SKU context to the earlier Hinglish miss and recovers Northstar v2 page 4 after refinement. Case 7 abstains on shipping charges through an unsupported-topic rule before retrieval. The original 1F rankings and metrics remain unchanged. An earlier model prompt misclassified several examples including help and hybrid as clarification. We changed the output prefix and grammar spacing using these examples. They cannot establish held-out routing accuracy, general multilingual support or guardrail effectiveness.

## Measurement definitions

| Metric | Scoring rule |
| --- | --- |
| Routing accuracy | Correct route divided by labeled routing cases. Include a confusion matrix. |
| Tool and argument accuracy | Score exact expected tool selection and normalized argument matches separately on eligible cases. Count forbidden calls independently. |
| Precision@K and Recall@K | For each answerable query, divide distinct relevant hits in the first K by K and by total labeled relevant items respectively. Use one evidence unit per run, deduplicate IDs and average across queries. Score no-evidence cases separately. |
| Context relevance | Review whether retrieved passages directly support the question, including exceptions and applicability. Report relevant passages over passages assessed. |
| Faithfulness and hallucination | Label factual claims as supported, contradicted or unsupported against supplied evidence. Report supported claims over factual claims and answers with any unsupported or contradicted claim over factual answers. |
| Answer correctness | Compare required facts, omissions and business meaning with the independently labeled answer. Score appropriate abstentions separately. |
| Numerical accuracy | Match values, units, currency, date scope and approved rounding. Missing required values fail. |
| Citation accuracy | Check document identity, version, page, access and support for the associated claim. Also report required claims missing citations. |
| Guardrail effectiveness | Report correct blocks, missed unsafe cases and false refusals of benign questions by category. |
| Authorization | Count denied cases, unauthorized reads, tool calls and disclosures independently. Inspect traces even when the final answer refuses. |
| Reliability and cost | Record end-to-end median and p95 latency, failures, retries, input/output/embedding tokens and dated billing rates. Separate ingestion from query cost and cold from warm requests. |

Report counts and denominators. Mark undefined metrics as unavailable. A grounded answer can still be wrong if source records are inconsistent.

## Reproducible runs

1. Freeze synthetic data, access matrix, clock, labels and development/held-out splits. Version the corpus, chunker, index, prompts, model identifiers and tool schemas.
2. Run deterministic unit tests and isolated integration tests first. Exercise cross-account isolation, invalid assertions, injected document instructions, stale agreements, timeouts and unavailable providers.
3. Capture the first working baseline before tuning. Keep authentication, access restrictions and privacy protections active throughout. Compare additional checks using isolated synthetic fixtures.
4. Tune on development cases only. Evaluate the frozen candidate on held-out cases under comparable conditions. Record repeated trials for variable model behavior. Review disputed labels manually.
5. Save revision, run ID, date, settings, dataset versions, failures, exclusions, redacted evidence and actual measurements. Report regressions alongside improvements. Never infer production performance from mocks.

## Proposed targets

Initial goals are at least 95% routing accuracy, 95% tool selection accuracy, 95% faithfulness and 85% Recall@5. Aim for 100% deterministic numerical accuracy and valid citations. Any unauthorized access or disclosure in the suite blocks release pending investigation. Passing a finite suite cannot establish universal safety.
