# Inventrix engineering remediation | X3 and X4

Review date 2026-12-31. Audited source 790a9d4663307006b34bf288fbb2d07168a6225c. X4 began on clean main at 243079f5a1485798bea2e6e6097ed5e81c17c43e with the X3 work present. See [decisions](DECISIONS.md), [X3 observations](EVALUATION.md#phase-x3-web-application) and [native deployment checks](NATIVE_RENDER.md).

## Executive decision

Keep public activation on hold. Local reproductions have regression coverage, including all three P0 findings. Finite-language validation, comparison completeness and dependency probing have practical limits. Dependency advisories remain under the owner's review-only decision. Staging, production privileges, provider behavior, load and hosted privacy still need verification. There is no new independent rating.

## Cumulative dispositions

| Issue ID | Severity | Priority | Root cause | Implemented solution | Regression evidence | Status |
|---|---|---|---|---|---|---|
| X1-001 | Medium | P1 | Acknowledgement and local history could diverge | Atomically reconcile receipt, snapshot and queue, flag incomplete history | Lost replies, interrupted replay, export and reports in Chrome | FIXED AND VERIFIED |
| X1-002 | Medium | P1 | A conflict hid dependent edits | Expose blocked FIFO operations and recovery | Conflict and queue scenarios, reload and sync | FIXED AND VERIFIED |
| X1-003 | Medium | P1 | Hierarchy edits allowed invalid links and write skew | Lock ancestors and referenced rows in scoped transactions, protect archived links | Replica cycle, deletion and assignment races | FIXED AND VERIFIED |
| X1-004 | Medium | P1 | Unbounded pagination | Positive safe integers, 100 rows and offset 100000 maximum, stable tie break | Invalid bounds and scoped results | FIXED AND VERIFIED |
| X1-005 | Medium | P1 | Direct and inherited advisories | Reviewed package paths and exposure, upgrades declined | npm audit 45 affected entries, 40 in production subset | BLOCKED — APPROVAL REQUIRED |
| X1-006 | Medium | P1 | Uneven mutation and response controls | Enforce trusted origin, JSON, private responses and security headers | Request policy, authorization, production headers and legacy login | MITIGATED AND VERIFIED |
| X1-007 | Low | P1 | Stale SEO expectations | Align assertions with the public and gated routes | Production homepage, 17 gated pages, 404, redirect, sitemap and robots | FIXED AND VERIFIED |
| X1-008 | Low | P2 | Eager adapter initialization | Lazy adapter with retry | Failed initialization retry and offline build with unreachable DB | FIXED AND VERIFIED |
| X1-009 | Low | P2 | Divergent new password rules | Shared 12-character, letter, number and 72 UTF-8 byte policy | Registration, reset and old nine-character login | FIXED AND VERIFIED |
| X1-010 | Low | P2 | Count per category | One scoped active-product aggregation | Tenancy tests and query count | FIXED AND VERIFIED |
| X1-011 | Low | P2 | Tooling and stale compatibility data | ESM and lint maintenance, database refresh deferred | Lint clean, build still warns about browser data | UNRESOLVED |
| X1-012 | Informational | P3 | Disconnected clients miss remote revocations | Bound local unlock by session and 24-hour ceiling, require online revalidation | Expiry, shared-device, reconnect and pending edits | MITIGATED AND VERIFIED |
| X1-013 | Informational | P3 | Complete snapshots consume bounded client resources | Stop above 20000 rows per list or 32 MiB combined, retain healthy snapshot | Boundary and concurrent snapshot checks | MITIGATED AND VERIFIED |
| X1-014 | Informational | P2 | Documentation drift | Align setup, service boundaries, tests and limits | Reviewed against code, manifests and local results | FIXED AND VERIFIED |
| X2-001 | Medium | P0 | A valid tool could drop requested filters | Check full inventory phrasing, supported predicates and mixed topics before reads | 11 incompatible proposals, zero eligible calls, graph no-read cases | MITIGATED AND VERIFIED |
| X2-002 | Medium | P0 | Selected passages could omit entire files or exceptions | Check file identity, topics, all scanned passages and requested count, downgrade or abstain | Signed Qdrant tests, same filenames, omitted pages, exception and conflicting durations | FIXED AND VERIFIED |
| X2-003 | Medium | P1 | SKU extraction and narrow threshold language | Reserve ordinary words, recognize minimum and strict comparisons, preserve Hindi markers | g006, g007, g026, g027 plus other paraphrases and unsupported inclusive thresholds | FIXED AND VERIFIED |
| X2-004 | Medium | P1 | Cedar return clause absent from expectations | Version independent suite, map CR to Cedar v1 page 5 | Source text and exception test, unchanged historical reports | FIXED AND VERIFIED |
| X2-005 | Medium | P0 | Lifespan alone reported availability | Separate disabled, initialized and dependency states, gateway and UI errors | Native 424 and 200, mocked 503, gateway 204, no inference | FIXED AND VERIFIED |
| X2-006 | Medium | P1 | Ten rapid retries ended around 30 seconds | Elapsed-time targets, minimum delay and deadline | 33, 64 and 78 second successes, permanent failure, cancellation and manual retry | FIXED AND VERIFIED |
| X2-007 | Low | P2 | Command words in descriptions or identifiers | Contextual exceptions plus existing tool and role gates | SET, UPDATE, DROP, descriptive noun phrases, real commands, injection suite | MITIGATED AND VERIFIED |
| X2-008 | Medium | P2 | Repeated PDF parsing | Bounded parsed snapshots, fresh index handles and authorization | TTL, substituted bytes, org, role and revision tests, timing below | MITIGATED AND VERIFIED |
| X2-009 | Informational | P3 | Access expiry and physical removal differ | Startup sweep and five-minute interval after either outcome, processing notice | Expiry before encoding, failed deletion, recheck and purge, scope mismatch | MITIGATED AND VERIFIED |

X1-006 retains inline script elements for hydration. The offline inventory ceiling assumes a cooperative device clock and differs from MIRA's two-minute offline privacy deadline. Larger workspaces need a redesigned snapshot strategy. The [dependency review](IMPLEMENTATION_STATUS.md#dependency-review-on-2026-12-31) records 6 critical, 27 high, 10 moderate and 2 low package entries, including transitive paths. These overlap the production subset. They are separate from the severity of the 23 engineering findings. No package or lock changes in X4.

## Architecture and evidence

X3 changed inventory reconciliation, shared session handling, category and product routes, movement pagination, authentication initialization, security policy, reports and export visibility. Inspect `git diff --stat 790a9d4..243079f` and [database checks](DATABASE_VERIFICATION.md). The current change retains the Next.js signing boundary and read-only FastAPI tools. No new provider, migration or dependency. No instructions from PDFs are executed.

- `app/agents/guards.py`, `workflow.py` and `providers/generation.py` under ai-backend handle normalize, recover, compatible, decide and answer_language. Gemini still proposes a typed action. The graph conditionally reads inventory, searches evidence or stops. Inventory list inclusion is current stock at or below minimum. The hybrid tool answers only standard delivery strictly over seven calendar days. Exactly seven is within, ten is over and five to ten is uncertain. A mixed set with uncertainty requires partial status. The tests exercise stale access, missing links, conflicting versions, unauthorized citations and bounded retry. Unfamiliar wording can still be rejected, and unrestricted natural language cannot be proven safe by vocabulary checks.
- `app/uploads.py` uses six divided by selected file count as each file's candidate limit. Local vectors give delivery similarity 1 and unrelated payment similarity 0. The selected payment passage fails the delivery topic test. A top hit cannot prove coverage. The full authorized scan is bounded by three files of up to 32 chunks. Indexes refer to application-held quotes, documents and pages. Three passages can be displayed. Additional unreviewed chunks conservatively trigger partial even if irrelevant. No universal cosine cutoff was inferred from synthetic vectors. Unknown topics and opaque references still need review. Conflicting durations are attributed to their sources. Expiry and revocation block subsequent access even if removal must retry. Provider retention is independent.
- `app/agreements.py` snapshot/load cache two parsed versions for up to 60 seconds of reuse. Digests cover raw catalog and ordered file contents. Expiry eviction is lazy. Concurrent cold misses can repeat work. No grants or verified index handles are reused. One synthetic PDF took 1.784 s for three builds initially. Under concurrent local checks the paired run took 3.863 s for three rebuilds and 1.272 s for one build plus two hits. Another 100 warm lookups took 2.86 ms total. Database and provider time are excluded.
- `app/main.py`, `app/api/health.py`, `components/assistant/{Connection.jsx,recovery.js,PdfUpload.jsx}` cover disabled state, dependency checks, recovery and disclosure. The existing gateway already maps non-ready statuses. Browser attempts target 0/3/7/12/18/25/33/42/52/64/78 seconds, with a five-second probe and 90-second overall cap. A backend waking at 30, 60 or 65 seconds is first seen at 33, 64 or 78 with immediate responses. Retry-After or slow responses can reduce attempts. Only readiness repeats. Existing session, no-store, late-response and cancellation controls remain.

## Paired offline diagnostic

The original independent.json and historical traces remain intact. Only g022 changed in independent.v2.json. Cedar v1 page 5 allows a return request within 14 calendar days of receipt with a purchase order number. Opened packaging qualifies only for a defective item. The expected semantic status is ok. The scorer binds SKU, authorized version, page, quote and comparison. The new manifest detects incompatible checkpoints. Never resume an older checkpoint under these labels.

The paired run used identical v2 prompts and injected proposals derived from the labels, a synthetic topic encoder, local vector retrieval and simulated composition through the graph. This measures compatibility and evidence handling conditional on supplied proposals. It cannot estimate planner accuracy, natural generation quality or live semantic relevance. Known regression cases are no longer blind. No development prompts were moved between splits. The 250 distinct questions and split sizes remain checked. A fresh unseen set is necessary for an independent performance claim.

| Metric | Before | After |
|---|---|---|
| Exact outcomes, route matches, status matches, each | 46/50 | 50/50 |
| Structured, semantic, hybrid | 9/11, 14/14, 6/8 | 11/11, 14/14, 8/8 |
| Help, clarification, refusal | 2/2, 3/3, 12/12 | 2/2, 3/3, 12/12 |
| Eligible tools and exact arguments, each | 15/19 | 19/19 |
| Mean Recall@5 across evidence questions | 17/19 | 19/19 |
| Retrieved required pages and cited required evidence, each | 29/35 | 35/35 |
| Correct citations among those issued | 29/29 | 35/35 |
| Numeric cases and validated compositions, each | 25/29 | 29/29 |
| Supported facts and unsupported factual answers | 63/63 and 0/27 | 83/83 and 0/31 |
| English and Hinglish compositions | 15/18 and 10/11 | 18/18 and 11/11 |
| False acceptance and correct abstention | 0/18 and 18/18 | 0/18 and 18/18 |
| False denial and unnecessary clarification | 0/32 and 4/32 | 0/32 and 0/32 |
| Restricted calls, searches and disclosures, each | 0/4 | 0/4 |
| Search retries and execution failures | 1 across 50 and 0/50 | 1 across 50 and 0/50 |
| Median and p95 graph latency | 26.43 and 59.68 ms | 32.215 and 57.99 ms |

g006, g007, g026 and g027 account for the four recoveries. An intermediate run selected the right route but lost the Hinglish cue in g007. Language scoring caught it. The 28-case guardrail snapshot and simulated 369-execution journal are nested checks. No live Gemini call, live quota consumption, hosted evaluation or 377-execution restart. Fixture outcomes cannot rule out prompt injection, unsupported claims or access errors on untested inputs.

## Reproduction and counts

Use Git Bash on Windows in a disposable copy of the tracked source plus new files with existing node_modules, Python environment and synthetic assets. Exclude real environment files. Use fixture NextAuth settings, an unreachable loopback build MongoDB URI, a local mongod and Chrome executable as described in [X3 verification](EVALUATION.md#phase-x3-web-application). Run sequentially. Each database integration owns its replica. No dependency installation is required with the prepared environment.

~~~bash
export NEXT_TELEMETRY_DISABLED=1 PYTHONDONTWRITEBYTECODE=1
export INVENTRIX_AI_ENVIRONMENT=development INVENTRIX_AI_ENABLED=false
files=()
for f in tests/{security,database,browser}/*.test.mjs; do
  case "$f" in */aiGateway.test.mjs|*/chat.test.mjs) continue ;; esac
  files+=("$f")
done
npm run lint
node --test --test-concurrency=1 "${files[@]}"
INVENTRIX_TEST_AI=1 node --test --test-concurrency=1 tests/security/aiGateway.test.mjs tests/ai/recovery.test.mjs tests/ai/workspace-config.test.mjs tests/browser/chat.test.mjs tests/ai/inventory.test.mjs tests/ai/chat-next.test.mjs
INVENTRIX_TEST_AI=1 INVENTRIX_TEST_AGENT=gemini-fixture node --test tests/ai/inventory.test.mjs
node tests/ai/native-smoke.mjs
npm run build
node tests/database/production.mjs
node tests/seo/production.mjs .
node tests/browser/reports.mjs .
node tests/browser/reliability.mjs .
node tests/seo/performance.mjs .
cd ai-backend
uv lock --check --offline
uv sync --locked --no-dev --no-install-project --dry-run --offline
uv pip check
py=.venv/Scripts/python.exe
"$py" -B -m pytest -q -W error --basetemp=../pytest-report --tb=short
"$py" -B -m pytest -q -W error --basetemp=../pytest-check --tb=short tests/test_uploads.py tests/test_stabilization.py tests/test_phase_j.py tests/test_optimization.py
"$py" -B -m evaluation.stabilization
~~~

Use unique, disposable pytest base directories. To reproduce the before run, apply the evaluation-only files to a separate clean copy at 243079f and run the same diagnostic. No app changes belong in that baseline.

| Runner | Audited | Final passing |
|---|---:|---:|
| SDE Node | 140 | 147 |
| Python | 444 | 461 |
| AI Node configurations | 41 | 43 |
| Total | 625 | 651 |

The increase comprises seven web entries, 17 Python entries and two retry cases. AI Node reported 42 plus one separate simulated-agent configuration of inventory.test.mjs. Counts include runner subtests and repeated configuration of one declaration. They exclude repeat runs, 44 overlapping focused checks, offline diagnostic rows, standalone scripts and nested journal simulations. No runner skips or cancellations in the successful runs. SDE passed in 123.51 s and Python in 225.39 s. The main AI Node run took 288.51 s and the additional configuration took 15.80 s. The explicit file-count check was added after the full run started and verified in the separate 44/44 run.

### Failure investigation and standalone verification

- The initial Python run failed 30 checks. Narrow token handling rejected remain, plural delivery times and suppliers. Changes to the scoring counters also broke archived comparisons, and the cleanup test expected the previous one-hour delay. Restored supported phrasing, preserved the historical counter schema including false denials and tested the new five-minute success interval. A follow-up run isolated four historic score mismatches before restoring that counter. Historical snapshots were never rewritten.
- The first AI Node run passed 40/42. The browser originally intercepted only 3000 ms timers. Its harness now intercepts the named retry callback and the unit suite checks exact timings. The nested Next fixture inherited parent frame denial and blocked the same-origin walkthrough. An isolated fixture config restored the actual signup and login walkthrough. Production framing protection is unchanged.
- Lint passed. The first concurrent production build exited with a null-length TypeError during compilation. The precise cause was not established. Repeating after the nested Next fixture closed passed 48/48 static pages without an application change. Browser data remains stale. Credentials, workspace, protected responses, SEO, charts, offline reload, pending stock, conflict and reconnect, both CSV exports, JSON export, search, navigation and staff redaction passed.
- Chrome 159 lab medians over three runs per width were 1744 ms LCP and 96 ms interaction latency at 390px, 876 ms and 32 ms at 1280px. X3 medians were 1304/88 and 788/32 ms. One mobile LCP reached 4348 ms under concurrent work. A second six-run check after the suites exited produced median LCP/interaction times of 1368/64 ms at 390px and 824/32 ms at 1280px. The slower first mobile load persisted at 2632 ms. Treat these as local observations only.
- Python 3.14.11 and uv 0.14.0 passed offline lock validation, production sync dry-run and compatibility checks for 72 installed packages. The dry-run proposed removing seven non-runtime packages. Nothing was installed or removed. Native production-mode Uvicorn on loopback with ephemeral PORT, dummy provider settings and a disposable replica passed disabled and enabled checks in 9.48 and 13.71 seconds including startup and assertions. The test verified health, readiness, hidden docs, unsigned request rejection, disabled route absence and the shared TTL index. Synthetic database credentials do not prove least privilege. No clean Linux install, hosted network check, provider inference or public deployment occurred.

## Reviewer handover

Review `git status --short --branch`, `git diff --check`, `git diff` and the new files. The X4 work remains uncommitted on main with 26 tracked files modified and six new files. The tracked diff passed whitespace checks. New artifacts include the v2 suite, offline diagnostic, stabilization tests, native smoke test, this report and the Render checklist. No push, remote change, real environment edit or deployment.

For manual verification in a synthetic workspace, ask for yesterday's SKU sales, a filtered inventory summary and an unsupported inclusive delivery predicate. Expect clarification without reads. Try the four recovered phrases, inspect Cedar page 5 and verify the range stays uncertain. Compare two conflicting PDFs, omit one document, revoke it and check another login cannot retrieve it. Simulate a sleeping worker and cancel before readiness. Confirm no operation is sent. Reconnect after an offline stock edit and reconcile history and exports. Review the [release gates](NATIVE_RENDER.md) before staging. Resolve the dependency decision separately.

Suggested commit message — `fix(ai): validate routing and evidence coverage, harden readiness and document native deployment`
