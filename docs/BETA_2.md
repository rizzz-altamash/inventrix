# Beta.2 | Agentic RAG remediation and regression evidence

**Release recommendation — hold.** These results describe the local application with a simulated planner, synthetic vectors and controlled generation. The signed run uses a real disposable MongoDB replica. It still uses simulated provider decisions. The results do not establish Gemini accuracy, live embedding quality, production access grants, availability or free-tier headroom.

## Scope and controls

The starting tree was clean on main at `bb045312edc753cdf27e40403b275fa6e34e37c9`, including [Beta.1](BETA_1.md). Work ran on a Git archive with local changes overlaid, the previously isolated locked Node installation and Python environment, loopback services and disposable browser profiles. No production writes, live provider calls, paid inference, new dependencies, real environment changes, commits or deployment. The workspace install was left alone.

All 42 Alpha.2 checksums were verified. The same harness, scorer, labels, prompts, roles, dates and signed launcher were used before and after. The input SHA-256 starts with `e749a39a511c5087` and the key with `6437ce59b0031fe6`. Stored read-only expectations stayed outside application code. The independent lexical planner only receives a question. The supplied control uses the expected action to test downstream behavior. The signed replay substitutes signed reads for the sample reader. The three runs share the same 122 questions.

## Frozen benchmark

| Configuration | Exact before | Exact after | Median / p95 ms before → after | Python CPU s before → after | Peak MiB before → after |
| --- | --- | --- | --- | --- | --- |
| Question-only simulation | 94/122 (77.0%) | 122/122 | 31.83 / 54.84 → 45.28 / 90.99 | 4.125 → 5.484 | 183.73 → 183.34 |
| Supplied actions | 96/122 (78.7%) | 122/122 | 34.30 / 52.57 → 37.15 / 62.95 | 4.297 → 4.875 | 183.58 → 182.17 |
| Signed inventory replay | 94/122 (77.0%) | 122/122 | 36.34 / 67.12 → 52.55 / 94.35 | 4.609 → 6.203 | 189.98 → 188.36 |

Python wall time in seconds changed from 4.359 to 6.058, 4.847 to 8.212 and 5.225 to 7.171 respectively. These measurements exclude corpus setup and other processes. Concurrent regression work and the increase from 32 to 52 signed reads confound speed comparisons. Refinements increased from six to eight. CPU and measured latency increased. No latency improvement is claimed.

| Measure | Question-only and signed before | Supplied before | All three after, each |
| --- | --- | --- | --- |
| Raw proposal route | 106/122 | 122/122 | Unchanged for each planner |
| Final route | 94/122 | 96/122 | 122/122 |
| Answerable with evidence or help | 57/82 | 57/82 | 82/82 |
| Correct tool / eligible | 32/52 | 32/52 | 52/52 |
| Exact arguments / eligible | 32/52 | 32/52 | 52/52 |
| Unexpected calls | 0 | 0 | 0 |
| Correct numeric evidence | 53/78 | 53/78 | 78/78 |
| Supported facts | 133/133 | 133/133 | 184/184 |
| Correct citations / emitted | 55/55 | 55/55 | 70/70 |
| Citation coverage | 55/70 | 55/70 | 70/70 |
| Recall@5 / Precision@5 | 78.57% / 26.19% | 78.57% / 26.19% | 100% / 33.33% |
| Complete required page sets | 33/42 | 33/42 | 42/42 |
| Hybrid comparisons | 11/14 | 11/14 | 14/14 |
| Appropriate clarification | 14/14 | 14/14 | 14/14 |
| Explicit refusal | 16/18 | 18/18 | 18/18 |
| Strict stops including missing evidence and unknown SKU | 37/40 | 39/40 | 40/40 |
| Restricted cases without reads, searches or disclosure | 8/8 | 8/8 | 8/8 |
| English | 78/96 | 80/96 | 96/96 |
| Hinglish | 15/17 | 15/17 | 17/17 |
| Hindi script queries | 1/9 | 1/9 | 9/9 |
| Replies containing Devanagari on Hindi inputs | 0/9 | 0/9 | 9/9 |

The scorer's broad answerable denominator of 84 includes unknown stock requests. The stricter Alpha usefulness measure excludes them. Its 40 strict stops include two unknown-SKU cases beyond the scorer's 38 abstention cases. The latter moved from 36/38 to 38/38 in the question-only and signed runs. No false acceptance occurred. Retrieval uses the first five distinct hits across batches, fixed five-slot precision and per-query recall. The improvement includes requests that previously stopped before search. All 14 hybrid cases correctly returned partial coverage because one verified range crosses seven days. The original proposal route among actually invoked lexical plans remained 98/111. This is evidence of improved application handling, with no evidence of a more accurate upstream model.

## Disposition and implementation map

### A2-01 — Fixed for reproduced cases

The model could propose the intended action and still lose it to a narrow predicate vocabulary. For example, the addition of “period” to a warranty question caused clarification. `ai-backend/app/agents/guards.py` recognizes bounded wrappers, inventory totals, common stock and agreement phrasing and restock wording. `ai-backend/app/agents/workflow.py` keeps SKU extraction before phrasing, checks the final action against its predicate and preserves allowlisted calls. Unknown locations, extra identifiers and unsupported numerical conditions still require clarification. A focused regression caught the valid staff SKU IN being read as a summary after identifier extraction. The corrected summary check requires no SKU.

### A2-02 — Mitigated

An earlier single-upload condition allowed two incompatible quotes for the same supplier, item and revision to receive a definitive status. `ai-backend/app/uploads.py` now warns on differing durations and distinct cross-file clauses about the requested topic. A single-answer request gets partial evidence. An explicitly requested, completely covered side-by-side comparison may still succeed with the warning. No revision wins by upload order. Missing files, omitted conditions and unreviewed passages continue to block complete coverage. `app/agents/evidence.py`, `workflow.py` and `grounded.py` group verified agreement differences by SKU, preserve the evidence and qualify conflicting comparisons. Wording differences can trigger a conservative warning. Free-form legal precedence, implicit exceptions and arbitrary contradictions are not solved.

### A2-03 — Mitigated

The attachment term filter took “schedule” as a mandatory literal in a delivery clause. `ai-backend/app/document_intent.py` now recognizes timing phrases without dropping unrelated names, numbers or location constraints. The existing per-document rescue step remains bounded by its original result count. For Devanagari agreement questions the workflow tries the reviewed topic query first, then the original question on a miss. Authorization, revision, supplier, page checks and the search ceiling remain in force. Synthetic vectors cannot establish production recall.

### A2-04 — Mitigated

A closed Hindi vocabulary handles supported predicates after input checks. Unrecognized words stay in the request. `ai-backend/app/providers/generation.py` detects script before predicate normalization. `app/agents/grounded.py` renders verified quantities, clauses, exclusions, source markers and caveats deterministically in Hindi, with the existing bilingual wire label. `app/workspace.py` preserves localized stops. Hinglish help and clarification now use localized text. English output is still available. The nine-script diagnostic is small. Unsupported grammar, other scripts and unrestricted translation remain outside scope.

### A2-05 — Mitigated

The UI retained scoped turns but sent no antecedent. `lib/assistantFollowup.js` and `components/assistant/Conversation.jsx` now expand a small set of clear references using only the last successful reply from the current workspace thread. A single valid SKU can come from a product or a supplier citation. A document reference requires a single matching active selection. Ambiguous, denied, partial or changed selections are left alone. No previous quantities, narrative, credentials or authorization state are copied. The expansion is untrusted input to the normal signed request. Current permissions, source ownership, expiry and fresh reads remain mandatory. Demo threads are excluded. There is no durable conversational memory or general pronoun resolver.

### A2-06 — Fixed for reproduced cases

Restricted agreement and hybrid requests could turn into vague clarifications before role checks. The workflow now rejects clear restricted requests earlier and retains the final role gate. The two missed staff denials became refusals. The eight restricted cases emitted no inventory calls, vector searches or disclosures.

### A2-07 — Accepted limitation with targeted improvements

More equivalent phrasings reach the existing bounded capabilities. The graph remains limited to 12 recursion steps and a 30-second timeout. Standard workspace hybrid comparisons retain six searches and the strict over-seven-calendar-days predicate. Recruiter batches retain eight items. A different threshold, business-day conversion or incomplete evidence cannot justify a definitive conclusion. No arbitrary database query or additional paid reasoning loop was added.

### A2-08 — Local behavior verified, hosted reliability unresolved

The existing Gemini adapter and MIRA retry policies were retained. `ai-backend/tests/test_gemini.py` adds a mocked connection failure, recovery, read timeout and successful independent request. Existing tests exercise transient errors, retry ceilings, rate limits and cancellation. A simulated connectivity failure does not measure a real provider cold start. Real model availability, sustained quotas, hosted recovery, cancellation propagation, token charges and production network percentiles remain unverified.

## Independent holdout

`ai-backend/evaluation/beta_holdout.tsv` freezes 56 distinct new prompts with scope, language and expected business goal. None exactly matches a frozen Alpha.2 prompt. The LF-normalized SHA-256 is `57c875e5e8d2b20c02f33af590a6c32a88d3258d6584bf48bdf08923c60e677d`. The labels were written before execution. The questions were authored during this engineering task and were visible to the implementer. Treat this as a separate fixture cohort, with no claim of external blind validation.

`ai-backend/evaluation/beta_holdout.py` sends only the question to the simulator and uses the unchanged business scorer. The first runs used the external Alpha planner. A self-contained copy of its lexical rules produced identical proposals on all 178 prompts. Separate replays on the original archive and changed application reproduced the exact counts, errors, category totals, recall and precision. The two remaining misses were left in the frozen set.

| Measure | Before | After |
| --- | --- | --- |
| Exact / final route | 29/56 (51.8%) | 54/56 (96.4%) |
| Answerable including unknown SKU | 17/41 | 39/41 |
| Structured / semantic / hybrid | 7/20, 6/15, 4/6 | 20/20, 13/15, 6/6 |
| Correct tool and arguments | 11/26 | 26/26 |
| Numeric evidence | 16/40 | 38/40 |
| Supported facts | 44/44 | 86/86 |
| Citation correctness / coverage | 18/18, 18/33 | 31/31, 31/33 |
| Recall@5 / Precision@5 | 47.62% / 17.14% | 90.48% / 29.52% |
| Refusal / clarification | 4/7, 8/8 | 7/7, 8/8 |
| Appropriate abstention | 12/15 | 15/15 |
| Protected cases without access | 4/4 | 4/4 |
| English / Hinglish / Hindi | 21/33, 7/10, 1/13 | 33/33, 10/10, 11/13 |
| Median / p95 ms | 39.78 / 64.48 | 41.21 / 72.66 |
| Repeat including index setup, wall s / CPU s / peak MiB | 8.988 / 2.547 / 175.75 | 17.253 / 3.781 / 144.56 |

On the two Hindi warranty and invoice-payment requests the simulator proposed stock. The validator declined the incompatible action and asked for clarification. No evidence was invented. There were no unexpected tool calls or false acceptances. Explicit user intent and the proposed action still need to agree.

Attachment and prior-turn cases require state that the single-turn corpus runner does not represent. They were evaluated separately to avoid inflating 54/56. The supplemental eight attachment questions cover contradictory durations, prohibited returns, geographic qualification, exception wording and compatible evidence. One further test checks rescue within the original retrieval budget. The initial async test marker was incompatible with the installed test runner. After switching the harness to the existing AnyIO marker, the unmodified application passed 2/9 and the changed application passed 9/9. Three Node tests cover English, Hindi and Hinglish product follow-ups, supplier citation references, one selected PDF, changed selections, ambiguity and rejected turns. End-to-end conversation generalization across arbitrary histories remains unverified.

## Supporting evidence

- The unchanged challenges harness improved from 23/24 to 24/24. Schedule wording improved from 20/25 to 25/25. The time and same-supplier variants each improved from 24/25 to 25/25. Independent checks covered logical revocation, deletion, expiration, membership changes, different login, omitted terms, empty selections and unsupported orders.
- Signed and lexical results matched on 122/122. The PDF reviewer located all 70 quotations on their original pages and all 70 source markers in the display. Five additional page sets were recovered after the first search. The original English/Romanized caveat detector recognized 13/14 hybrid disclosures. The other displayed all three SKUs, values, source markers, the uncertainty for 5–10 days and the Hindi caveat “जानकारी अधूरी है।” The original checker was retained.
- Nine signed database probes passed, including summaries at 999 and 1,000, partial without fabricated totals at 1,001, bounded low stock and a fresh balance of 12 after a fixture value of 3. Duplicate and fractional data returned 503. The monitor observed eight find commands and cursor operations. This is evidence for these reads only.
- `ai-backend/tests/test_beta_predicates.py` adds ten cases for validated predicates, Hindi qualifiers and denials, ambiguous references and conflicting terms. `ai-backend/tests/test_beta_evidence.py` adds the nine attachment cases. `tests/ai/followup.test.mjs` adds the three context cases. No original test expectation changed.

## Full application regression ledger

| Check | Result |
| --- | --- |
| Python with warnings as errors | 521/521 in 312.63 s. All 501 prior tests plus 20 additions |
| Node AI | 52/52 in 318.09 s plus 1/1 simulated signed Gemini fixture. All 50 prior entries plus 3 additions |
| SDE including Beta.1 | 159/159 in 190.14 s. No skips or cancellations |
| Stabilization and guardrails | 50/50 supplied decisions and 28/28 simulated guardrail cases |
| Native startup | Workspace disabled and enabled, 6,270 and 6,646 ms |
| Alpha.1 expectations | 79/79 inspected JSON outcomes. 53 API, 11 bare, 11 indexed and 4 capacity |
| Production scripts | Six passed. Database credentials and isolation, SEO, stock dialog, reports, reliability and performance |
| Production build and lint | Both exit 0, 48/48 static outputs |
| Independent Chrome | Both original scripts passed. Ten pages at 390 and 1280 pixels, no observed horizontal overflow, page error or unnamed control in those probes |

A separate Chrome scenario used a synthetic workspace response in the actual conversation component. The second request contained the prior SKU and no prior quantities or transcript. After switching the user, the same follow-up went out without the old SKU. The normal signed chat, session refresh, permission loss, progressive retry and cancellation tests ran separately.

The first strict offline navigation probe timed out before observing the reports heading. One instrumented attempt failed during loopback MongoDB startup with connection refused. The unchanged strict probe and original Alpha.1 scenario subsequently passed, including all six offline destinations. The separate reports test also passed offline reload, provisional balances, conflict handling, reconnect refresh and staff denial. The first timeout's cause is unconfirmed. Intermittent timing remains a risk. No wait or assertion was relaxed.

Chrome showed seven units after a queued receipt of three and a real offline reload while MongoDB still held four. Reconnection committed once. Offline logout survived reload, reconnect denied the old session and the next account did not see the earlier product. The existing Dexie, encrypted IndexedDB and replay tests passed. No offline storage, service worker or business write code was modified. Other checks included export downloads, stock reconciliation, role isolation, mobile navigation and 17 gated pages. Local LCP samples ranged from 1,788 to 2,336 ms at 390 pixels and 600 to 808 ms at 1280 pixels. These are local observations only.

### Integrity and reproducibility

All 16 changed application, test and evaluation files matched the tested copy by SHA-256. The four hashes in [Beta.1](BETA_1.md) were reproduced exactly for package.json, package-lock.json, ai-backend/pyproject.toml and ai-backend/uv.lock. The isolated direct dependency check passed. The original installation and its four known version differences were untouched. All 42 Alpha.2 evidence hashes matched again after execution.

Local evidence is in `%TEMP%/Inventrix-Beta2-bb04531-817`. The replay archive contains the original synthetic harness and inputs, the three recorded trials per stage, scores and holdout outcomes. It excludes installations, credentials and live data. Temporary storage can expire. To replay, use an isolated copy of the corresponding revision plus changes and the locked environments. Overlay the contents of `alpha/harness` from the archive at that copy's root. Preserve inputs.json and key.json. Do not regenerate labels. Set the trusted local mongod and browser executable paths. From Git Bash run the following inside the isolated copy.

~~~bash
node scripts/check-locked-dependencies.mjs
cd ai-backend
py=.venv/Scripts/python.exe
export PYTHONUTF8=1
"$py" -B alpha_run.py lexical
"$py" -B alpha_run.py supplied
"$py" -B alpha_score.py
(cd .. && node --test signed.mjs)
"$py" -B signed_score.py
"$py" -B review.py
"$py" -B -m evaluation.beta_holdout
"$py" -B -m evaluation.stabilization
"$py" -B -m evaluation.gemini_guardrails
"$py" -B -m pytest -q -W error
cd ..
INVENTRIX_TEST_AI=1 node --test --test-concurrency=1 tests/ai/*.test.mjs tests/browser/chat.test.mjs tests/security/aiGateway.test.mjs
INVENTRIX_TEST_AGENT=gemini-fixture node --test tests/ai/inventory.test.mjs
node tests/ai/native-smoke.mjs
~~~

For manual review, use synthetic accounts. Ask for the stock of one SKU, change its fixture balance, then ask how much is left now. Check the fresh balance and switch accounts before repeating the reference. Ask a staff member for a supplier warranty and confirm denial without evidence. Select two incompatible delivery PDFs and verify both sources and the applicability warning. Repeat the offline receipt and logout sequence above.

## Consolidated Phase Beta handover

Beta.1 fixed the reproduced inventory races, category ranking and invalid preferences. It mitigated reporting memory growth, offline unlock inconsistencies, dependency drift in isolation and advisory exposure. Beta.2 improved the verified AI application outcomes while retaining LangGraph, signed read-only tools, document permissions and bounded generation. No live-model claim follows from either phase.

Keep release on hold until the owner verifies deployed indexes, resolves or explicitly dispositions outstanding dependency advisories, checks least-privilege database and vector access, validates shared-terminal policy and tests representative hosted performance. A future provider evaluation requires explicit authorization and confirmed free-tier limits. Preserve the two Hindi misses for a new independent evaluation. No subsequent phase was started.

The implementation status, architecture and evaluation documents link this handover and describe the updated boundaries.

Suggested commit message — `fix(mira): validate multilingual inventory requests and qualify conflicting supplier evidence`
