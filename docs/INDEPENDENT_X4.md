# Independent X4 | MIRA local stabilization

This cycle uses the owner-provided X2 findings and the [X3 register](INDEPENDENT_X3.md) at 66a0c88. The older PHASE_X_FINAL report is historical. See the [evaluation protocol](EVALUATION.md) for measurement boundaries.

## Application decisions

- X2-001 and X2-009. Semantic uploads now verify the bounded authorized inventory of chunks for every selection, including a single file. Encrypted document and chunk identities must agree with the search. Missing constraints can displace lower-priority hits within the existing per-file allocation. The model sees at most six chunks and selects at most three passages. Any unreviewed chunk or passage prevents full success. A missing specific condition can remove generic evidence entirely. Topic summaries independently require the qualified text. Text matching cannot establish arbitrary semantic entailment. Unrelated pages can cause conservative partial results.
- X2-002 through X2-004. Validate the predicate around the explicit SKU, normalize request phrasing after the safety gate, and require supported supplier terms. Unknown locations and conditions need clarification. Approval, tool and scope checks still run. Ambiguous unmarked prose and the existing 64-character tool contract remain limits.
- X2-005. The last two targets are 78 and 85 seconds. Probe latency and server retry hints consume the same 90-second budget. Only readiness may repeat. User actions remain necessary after ambiguous dispatch.
- X2-006. Preserve supplied-proposal diagnostics and capture raw question-only planner output separately. No model benchmark or live embedding evaluation was executed.
- X2-007 and X2-012. Lightweight liveness and readiness remain distinct from the release gate below. Hosted evidence is pending Phase X5.
- X2-008. Git treats PDF extensions as binary. Compare each file and archive member to its HEAD blob using git hash-object --no-filters. Before committing the attributes use git archive --worktree-attributes. After committing verify a normal archive of the resulting revision.
- X2-010. Hybrid comparisons remain limited to low stock and standard delivery strictly over seven calendar days. The reviewed clauses preserve ranges, custom-order exclusions and unresolved comparisons. Unsupported comparisons require clarification.
- X2-011. Expiration excludes a document from eligible reads after 24 hours. Revocation marks it unavailable before attempting deletion. The five-minute sweep only runs while the service is active and deletion succeeds. Physical deletion has no guaranteed deadline during inactivity. Require an approved independent scheduler and monitored deletion evidence before promising an erasure SLA.

## Verification record

Use a disposable source copy without real environment files. Follow [X3 reproduction](INDEPENDENT_X3.md#reproduction) with the existing lockfile and offline npm ci, adding `node tests/browser/stock-dialog.mjs .`. In ai-backend use the prepared Python 3.14 environment and a fresh disposable base directory with `python -B -m pytest -q -W error --basetemp=../pytest-x4-final --tb=short`. Run the two offline diagnostics in the evaluation protocol. For the before comparison, transfer the corrective tests and question-only helper into an isolated 66a0c88 archive and omit the unavailable refine import. Only run the portable subset there.

| Check | Baseline | Final local result |
|---|---|---|
| Standard-only selection for custom delivery | Incorrect ok | Insufficient without generic sources |
| Corrective routing and safety subset | 16/33 | 33/33 |
| Supplied-proposal outcomes and routes | 50/50 each | 50/50 each |
| Tools and arguments | 19/19 each | 19/19 each |
| Numeric, citation, supported facts | 29/29, 35/35, 83/83 | 29/29, 35/35, 83/83 |
| Synthetic Precision@5 and Recall@5 | 0.3684 and 1.0 | 0.3684 and 1.0 |
| Python and AI Node entries | 461 and 43 | 501 and 50 |
| SDE security, database, browser | 103, 33, 14 | 103, 33, 14 |

Counts overlap the diagnostic, guardrail and signed fixture scenarios. The guardrail replay passed 28/28 and the separate simulated configuration exercised eight agent cases. All 13 archived PDF blobs matched and 57 pages parsed. Native startup passed with AI disabled and enabled. The first diagnostic exposed over-restriction of legitimate clauses and changed abstention routes. The first full pytest run had three failures and four Windows temporary-directory errors. Corrected wording, fixture handling and isolated pytest directories resolved the failures. An early development fixture emitted webpack and authentication fetch errors while passing. These did not recur in the final run. No dependency or historical evaluation files changed.

## Phase X5 capability acceptance procedure

Run only on an explicitly approved, isolated staging revision with synthetic workspaces. Do not mutate production, connect production credentials or run live provider checks without authorization. Record revision, configuration identifiers without secrets, elapsed times, status codes, request IDs and redacted pass or fail evidence for each capability. Mark untested capabilities pending. Stop release on any missing required capability or cross-scope result.

1. Check the disabled and enabled startup modes. Observe health, readiness, cold boot, wake after idle, a timed-out probe, cancellation, Retry-After and a manual retry. Verify no duplicate chat or upload under ambiguous disconnects. Never call providers from readiness.
2. Verify TLS and effective database privileges with the staging administrator. Check a scoped read and a denied write against a disposable sentinel collection. Confirm the worker has no publication credentials. Verify a separate security-state database, TTL index, atomic replay rejection across two workers and persistence across restart.
3. Verify the workspace and recruiter collections independently against the approved publication manifest, version, model identity, vector dimension, distance, payload filters and authorized document counts. Check the optional temporary upload collection separately. A single existing collection is insufficient for this gate.
4. Use the authenticated Next.js gateway for a signed read, a document question, an authorized hybrid question and a negative membership check. Reject stale assertions, modified requests and replays. Verify a second tenant cannot see another tenant's inventory, documents, source previews or temporary uploads.
5. Check recruiter sample publication and source pages. Upload a synthetic two-page exception PDF, verify both the requested condition and citations, revoke, retest access, then inspect physical deletion and an expiry sweep after idle. Exercise an incomplete retrieval and a malicious document.
6. With separate provider approval verify authorization and availability for the configured generation and embedding model IDs. Check query and document vectors against the publication identity, 768 finite dimensions and the configured distance. Verify bounded quota handling and a known-answer retrieval and generation. Run the independent evaluation protocol only under a separately approved budget.
7. Confirm no-store behavior, redacted logs, timeout and cancellation propagation, per-role denials, incident rollback and disablement. Keep activation on hold until required evidence is reviewed.
