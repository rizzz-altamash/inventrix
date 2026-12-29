# Phase 2 stabilization

Baseline main at 35e0a7f on 2026-12-28. The prior audit's 456 passing tests are historical. The owner reports removing old MongoDB records. Device storage is independent. No historical records may be opened, migrated, replayed or deleted. Scope covers issues 01–35 only.

## Execution and handover

Phase 2K ran in two parts. See the [final local report](PHASE_2_FINAL_REPORT.md). Obtain explicit approval for each later phase. Start with AGENTS.md, current status and revision, architecture, decisions, roadmap, evaluation and source. Recheck each reported cause before editing. Preserve local changes. Use disposable fixtures and no paid dependencies. Keep real environment files, credentials, cloud services, live data, Git history and deployment untouched. No real mail, live Gemini calls or extended evaluation. Request separate approval before deleting a file. Finish each phase with regressions, lint, isolated build, evidence, limitations, owner steps and a stop for review. Keep the owner report in Hinglish and repository documentation in English.

## Phase 2K.2 handover

Tested 3b03268 with the same application as 2K.1. [Verification](EVALUATION.md#phase-2k2-local-verification) yielded 591 combined final passes. One initial extraction timeout did not recur in the complete standalone rerun. Review [release conditions and rollback](PHASE_2_FINAL_REPORT.md#release-decision-and-external-checks). Issue 10 has owner confirmation of updates. Hosted permissions and old-key revocation require external verification. No Docker CLI, new dependency, runtime change or deployment. Stop after 2K.

## Phase 2K.1 handover (historical)

The owner confirmed updating previously disclosed credentials. Hosted privilege checks and retirement of old keys remain external. See [local verification](EVALUATION.md#phase-2k1-local-verification). The original issue IDs differ from the acceptance checklist numbers. Stop after checks 1–20. Resume the remaining integration and build work in 2K.2.

## Phase 2J handover

Clean base c8effdd. Review D82–D84, [operator procedure](WORKSPACE_CHAT.md#phase-2j-operator-restoration), [restore](../scripts/04-restore-demo.mjs), [temporary files](../ai-backend/app/uploads.py) and [provider reservations](../ai-backend/app/providers/quota.py). 34 locally verified. Issue 10 awaits owner action. No live restoration or quota increase. Stop before 2K.

## Phase 2I handover

Clean base 4bf6577. D79–D81 cover the [history provider](../components/assistant/ChatHistory.jsx), [hybrid planner](../ai-backend/app/agents/workflow.py), [recruiter reads](../ai-backend/app/recruiter.py) and [demo seed](../scripts/03-seed-demo-inventory.mjs). See [operator checks](WORKSPACE_CHAT.md#phase-2i-demo-inventory-links). No new dependency or secret. Existing Juniper data uses the fixed sample until the owner authorizes and publishes links. 31 verified locally, issue 10 awaiting owner action and three pending. Stop before 2J.

## Phase 2H handover

Clean base 7d0e749. Review D76–D78, the [gateway](../lib/aiGateway.js), [attachment intents](../ai-backend/app/document_intent.py), [answers](../ai-backend/app/document_answers.py), [order checks](../ai-backend/app/document_order.py) and [development cases](../ai-backend/tests/test_document_routing.py). The authorized attachments provide bounded context. No history store, new dependencies or configuration. 28 locally verified, issue 10 awaiting owner action and six pending. Stop before 2I.

## Phase 2G handover

Clean base 996a3ba. Review D74–D75, the [extractor](../ai-backend/app/document_items.py), [comparison](../ai-backend/app/document_answers.py), [read tool](../ai-backend/app/tools/inventory.py) and [fixtures](../ai-backend/tests/test_document_items.py). Authorized upload evidence supplies the keys. The existing signed grant controls the stock read. No dependency, migration or environment change. 25 verified locally, issue 10 awaiting owner action and nine pending. Stop before 2H.

## Phase 2E.1 and 2F handover

Base 541cfdc with local 2E changes preserved. D71–D73 cover minor-unit validation, fair alert retry, signed exports and [snapshot delivery](../app/api/inventory/snapshot/route.js). Review the [reader](../lib/workspace.js), [Dexie store](../lib/db.js), [refresh hook](../hooks/useInventory.js), coverage warnings, [test results](EVALUATION.md#phase-2f-local-verification) and [rollout checks](DATABASE_VERIFICATION.md#phase-2f-rollout). No new dependency or required configuration. 22 verified locally, 1 awaiting owner action and 12 pending. Stop before 2G.

## Phase 2E handover

Clean starting revision 541cfdc. Decisions D68–D70 cover [alerts](../lib/stockAlerter.js), [reports](../lib/financialReport.js) and [CSV](../lib/dashboardCsv.js). Review the product and movement writes, dashboard, reports, activities, workspace currency and [fixtures](../tests/security/reporting.test.mjs). No new dependencies or environment changes. Check the [partial index and hosted prerequisites](DATABASE_VERIFICATION.md#phase-2e-rollout) before rollout. Nineteen verified locally, one awaiting owner action and 15 pending. Stop before 2F.

## Phase 2D handover

Clean starting revision 984fe89. Decisions D64–D67 cover opening balances, movement-only stock edits, archival, gross sales and validation. Review [shared arithmetic](../lib/stockRules.js), [product schemas](../lib/productRules.js), products and movement routes, models, Dexie, the inventory forms and Python tool contracts. The [preview procedure](DATABASE_VERIFICATION.md#gross-sales-reconciliation-preview) requires separate authorization for live reads or changes. No new dependencies or environment variables. Refresh clients to pick up the new adjustment and archive behavior. Verify the compound SKU index before rollout. Fourteen issues verified locally, one awaiting owner action and 20 pending. Stop before 2E.

## Phase 2C handover (historical)

Clean starting revision deb3f54. Decisions D61–D63 cover the restricted chooser, retry after 24 hours, fresh code entry and SMTP reservation. Review lib/membershipSession.js, organizationOnboarding.js, registration.js, emailVerification.js and the verification and selection pages. Use [isolated test instructions](DATABASE_VERIFICATION.md#isolated-test). Verify inbox behavior separately. No environment changes, migrations, live data access or new dependencies. Eight verified locally, one owner action and 26 pending. Stop before 2D.

## Phase 2B handover (historical)

The clean starting revision was 171da14. See decisions D58–D60. Login accounting uses conditional single-document updates. The two new recovery pages and POST endpoints use the existing mailer and MongoDB rate buckets. Old selectors default to credential version zero. Tab unlocks now require the v2 session record, leaving inventory databases and queue keys intact. Reconnect online after upgrading. Owner-only checks remain for real SMTP and separately authorized deployment. No new variables or dependencies. Stop before 2C.

## Phase 2A handover (historical)

Local work covers authentication and membership, inventory models and scope, offline identity and receipts, search, preferences, notification recipients, worker configuration and assistant disclosures. No dependencies or database migrations. Verified 08 and 33 locally. Issue 10 remains open for the [owner checklist](WORKSPACE_CHAT.md#phase-2a-owner-checklist). Review [test evidence](EVALUATION.md#phase-2a-local-verification) and decisions D55–D57. No cloud actions, secrets, data deletion, commits or deployment. Phase 2B was subsequently authorized. Do not infer authorization from this document.

Regression references below are relative to tests or ai-backend/tests. Key files include [auth](../tests/security/authorization.test.mjs), [isolation](../tests/security/inventoryIsolation.test.mjs), [replica](../tests/database/tenancy.test.mjs), [offline](../tests/browser/scenarios.mjs), [chat](../tests/browser/chat.jsx), [gateway](../tests/security/aiGateway.test.mjs), [startup](../tests/ai/workspace-config.test.mjs) and [worker](../ai-backend/tests/test_workspace.py).

## Roadmap and acceptance gates

| Phase | Issues | Work and verification |
| --- | --- | --- |
| 2A | 08, 10, 33 | Require organization ownership, reject unsupported identities and preserve historical device records. Check credentials, provider notices, session switching, isolation, demo and chat. Owner verifies rotation. |
| 2B | 01, 02, 04 | Atomic five-failure lock for 15 minutes with fresh cycles. Normal account reset with generic responses, rate limits and single-use expiring hashed tokens. Exclude public demos. Test concurrency, credential changes and consistent 24-hour selection, AI and offline expiry across tabs. Preserve encrypted edits. |
| 2C | 03, 05, 06 | Reapplication or organization change without suspension bypass or duplicates. Require valid fresh invitations after rotation. Simulate failed and concurrent resend, cooldown, timeout, expiry and single use with previous link recovery. |
| 2D | 11–15, 23 | Centralize opening stock and movements, archive products with history and SKU policy, define returns and count genuine sales only. Validate full product updates, 64-character SKUs, thresholds, prices and offline fields. Test 100 to 60, zero, transfers 50 to 60 or 40, sales 10 plus damage 5 and expiry 3, rollback, duplicate receipts, archives, invalid input and FIFO recovery. |
| 2E | 07, 16–19 | Deliver deduplicated, durable transition alerts to eligible recipients. Remove invented trends, separate realized and potential amounts, report period ratios only with evidence. Check currency before INR display. Include zero in low stock. Verify CSV quoting, formula handling and permissions against calculated fixtures. |
| 2F | 20–22 | Stable bounded pagination, explicit history coverage, stale indicators, foreground, periodic, manual and reconnect refresh with bounded retry. Test 1,500 products, over 1,000 movements, partial failures, multiple users and tabs, lost acknowledgements, encrypted backups, leases, logout and storage errors in Chromium and MongoDB. |
| 2G | 25, 26, 31 | Prioritize exact identifiers, deduplicate variants and preserve page citations. Use bounded signed tenant lookups. Test SKU-100 at seven units, Blue Pen XL, conflicting OTHER-2, duplicates, tables, archived and zero stock, large catalogs and repeated SKUs across tenants. |
| 2H | 27–29 | Multilingual routing, topic-aware cited summaries, missing clauses and bounded authorized references. Test delivery versus file count, mixed inventory, quantities and fulfilment, ambiguity, indirect instructions and unsupported claims. Report targeted accuracy only. |
| 2I | 24, 30, 32 | Preserve memory-only messages across all three modes for 120 seconds with expiry, cancellation and reauthorization. Test sleep, tabs and unstable connections. Improve bounded coverage across eight agreements. Use synchronized demo stock only via verified relationships, label fixed samples explicitly. Check all six accounts and permissions. |
| 2J | 09, 34, 35 | Protect shared identities and implement demo-only idempotent restoration with preview and stale queue protection. Separate detachment, 24-hour access expiry and eventual cleanup. Test delayed cleanup, session isolation, concurrent budgets and retries. Keep 12/450 generation, 8/300 demo generation and 80/900 embedding bounds unless separately authorized. |
| 2K | 01–35 | Recheck all issues across identity, email, tenancy, stock, analytics, browser recovery, RAG, citations, guardrails and quotas. Run full local Python, Node, replica, browser and gateway suites plus lint, dependency, links, whitespace, isolated build and Docker if available. Record overlap, outstanding external checks, rollback and readiness in docs/PHASE_2_FINAL_REPORT.md. No deployment. |

## Audit register

Statuses are Pending, In progress, Implemented, Verified, Already resolved, Blocked and Awaiting owner action. Pending causes reflect the historical audit. Dashes indicate no Phase 2 evidence yet.

| Issue | Original observation | Phase | Priority | Root cause | Status | Regression tests | Verification evidence | Remaining limitations |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 01 | Account lockout cycle | 2B | High | Non-atomic counters survive expiry | Verified | database/recovery, security/authorization | Ten concurrent attempts, five counted, new cycle and successful reset | Shared logins retain one shared lock |
| 02 | Forgot password | 2B | High | No reset flow | Verified | database/recovery, ai/chat-next | Local email capture, browser form, expiry, single use, demo restrictions and session revocation | Hosted delivery and link tracking unverified |
| 03 | Rejected staff cannot retry | 2C | High | Rejected state has no recovery transition | Verified | security/membershipAuth, database/tenancy, ai/chat-next | Restricted login, competing requests, stale reviews, approval and suspension | Current code required, 24 hours after decline |
| 04 | Session expiry mismatch | 2B | Medium | Rolling session versus fixed selection | Verified | security/authorization, membershipAuth, aiGateway, browser/offline | Fixed deadline across refresh and switches, capped AI grant and offline queue recovery | Remote changes require connectivity or expiry |
| 05 | Rotated joining code blocks verification | 2C | High | Stored invitation digest becomes invalid | Verified | database/tenancy, security/registration | Old and foreign codes rejected, fresh same-organization code creates one pending request | Earlier intents lack a stored organization ID |
| 06 | Resend failure invalidates usable links | 2C | High | Token replaced before SMTP success | Verified | database/tenancy, security/registration | Failure, timeout, expiry, cooldown, successful rotation and concurrent verification | SMTP acceptance cannot guarantee inbox delivery |
| 07 | Repeated low-stock messages | 2E | High | Full alert scan per movement | Verified | database/tenancy, security/authorization, security/notificationIsolation, security/reporting | Concurrent claim, replay, recovery, permissions and failed delivery retry | Traffic required for retries. SMTP acceptance gap |
| 08 | Shared legacy inventory access | 2A | High | Account roles and missing ownership fallback | Verified | security/authorization, inventoryIsolation, organization, aiGateway, database/tenancy, browser/offline | Old sessions denied, scoped switching and both historical queues verified locally | Devices and Atlas were not inspected |
| 09 | Shared demo changes persist | 2J | High | Public accounts share editable fixtures | Verified | database/tenancy, security/team | Scoped preview, active session refusal, fresh inventory IDs and repeat protection | Operator maintenance window required |
| 10 | Previously disclosed credentials | 2A | High | Prior disclosure and unverified rotation | Awaiting owner action | ai/workspace-config, security/aiGateway, test_workspace | Key separation, ignore checks and local configuration failures verified | Owner confirmed updates. Old-key revocation and hosted permissions not independently checked |
| 11 | Product edits bypass history | 2D | High | Separate direct quantity update | Verified | database/tenancy, security/inventoryIsolation | Opening transaction, 100 to 60, stale count and rollback | Prior unaudited edits remain unknown |
| 12 | Product deletion erases movements | 2D | High | Destructive cascade | Verified | database/tenancy, ai/inventory, browser/scenarios | History retained, SKU reserved, queued request refused, restore and active AI filter | Historical labels use current product reference |
| 13 | Losses counted as sales | 2D | High | Every out increments sold | Verified | database/tenancy | 10 sales, 5 damage and 3 expiry yield 10 sold and 18 removed. Return preserves last sale | Historical totals need evidence |
| 14 | Transfer in reduces stock and zero adjustment fails | 2D | High | Type-only sign and positive minimum | Verified | security/stockRules, database/tenancy, browser/scenarios | 50 to 60 or 40 and 10 to zero verified | One side of a transfer only |
| 15 | Incompatible product validation | 2D | High | Model, forms and tool constraints differ | Verified | security/stockRules, database/tenancy, test_inventory.py | Boundaries, partial edits, conflicting thresholds, malformed list rows | Incomplete aggregates withheld |
| 16 | Fabricated dashboard trends | 2E | High | Literal display values | Verified | security/reporting, database/tenancy | Removed fabricated trends and sales proxies. Checked stock value | Loaded snapshot only |
| 17 | GMROI and turnover inaccurate | 2E | High | Unsold margins and lifetime counters | Verified | security/reporting, database/tenancy, security/authorization | Gross sales, snapshot cost, period multiples, currency and archive checks | Unproven historical metrics unavailable |
| 18 | Different low-stock totals | 2E | Medium | Zero excluded inconsistently | Verified | security/reporting, test_inventory.py | 0, 7 and 8 at threshold 7 yield two low including one zero | Requires matching snapshots |
| 19 | Activities CSV misalignment and formula risk | 2E | High | Unescaped cells | Verified | security/reporting, security/authorization | Eleven-column CSV round trip, no costs, guarded formulas and export permission | Online grant check. Spreadsheet UI pending |
| 20 | Incomplete snapshots | 2F | High | Only first 1,000 rows fetched | Verified | database/tenancy, browser/scenarios, security/stabilization | 1,500 products and 1,500 movements under a concurrent update. Interrupted stream preserves cache | 20,000 per list and 32 MiB combined |
| 21 | Other users' changes remain stale | 2F | High | No periodic healthy refresh | Verified | browser/sync-hook, security/stabilization | Deadlines, foreground, manual and reconnect refresh | Visible online polling, no real-time updates |
| 22 | Transient sync failure persists | 2F | High | Retry conditions exclude cached idle users | Verified | browser/sync-hook, browser/scenarios, security/stabilization | 503 recovery without reload, separate windows, FIFO, logout and lease recovery | Storage and identity failures need intervention |
| 23 | Invalid offline edits block FIFO | 2D | Medium | Validation happens too late | Verified | browser/scenarios, security/stockRules, database/tenancy | Invalid edits leave queue unchanged. Archive refusal blocks the head until review | Older incompatible operations require manual review |
| 24 | Inconsistent offline chat grace | 2I | Medium | Attachment threads cleared immediately | Verified | browser/chat, test_uploads | Three contexts retain completed turns until the original deadline or earlier expiry | Sleeping tabs enforce deadlines on resume |
| 25 | Contradictory SKU results | 2G | High | Overlapping identifier matches | Verified | test_document_items, test_uploads | One SKU-100 result with seven units and a page citation | Requires extractable text |
| 26 | Wrong variant matched | 2G | High | Name fallback ignores conflicting identifiers | Verified | test_document_items, ai/inventory | Variants, conflicts and duplicate names withhold uncertain stock | Exact names only |
| 27 | Hinglish delivery treated as file count | 2H | High | Broad count classifier | Verified | test_document_routing, test_uploads | Hinglish delivery uses semantic search. File counts use authorized attachments | Vocabulary and provider relevance limits |
| 28 | Generic PDF highlights | 2H | High | Sentence selection ignores question topic | Verified | test_document_routing, test_uploads | Per-file clauses with original text, missing evidence and page citations | Extractive summaries and ten source limit |
| 29 | PDF mode misroutes inventory questions | 2H | High | Limited routing and reference resolution | Verified | aiGateway, test_document_routing, test_uploads | Workspace totals, references, low stock, order quantities and ambiguous evidence | One explicit order, no conversation history |
| 30 | Partial hybrid coverage | 2I | Medium | Six-search bound | Verified | test_recruiter, aiGateway | Eight selected agreements in a shared query batch with per-SKU validation | One refinement and bounded evidence |
| 31 | PDF comparison caps inventory at 1,000 | 2G | Medium | Full catalog scan | Verified | test_document_items, inventory_replica, ai/inventory | Two targeted reads with 1,500 filler rows and isolated tenants | 64 references and ten results. Check hosted query plans |
| 32 | Recruiter stock differs from dashboard | 2I | High | Independent fixed dataset | Verified | database/demo, test_recruiter, aiGateway | Verified Juniper links use synced balances. Other workspaces show a fixed sample | Owner publication required for existing seeds |
| 33 | External Gemini processing privacy | 2A | High | Incomplete disclosure across submission surfaces | Verified | browser/chat and test_uploads | Chromium checked workspace, recruiter, attached files and upload notices | Only fictional data approved for portfolio use |
| 34 | Physical deletion lags expiry | 2J | Medium | Periodic cleanup depends on runtime | Verified | test_uploads, browser/chat | Scoped revocation and retry after failure | Sleeping workers delay storage cleanup |
| 35 | Provider quota uncertainty | 2J | Medium | Attempts, batches and token quotas differ | Verified | workspace_server, test_gemini, aiGateway | Concurrent admissions and numeric wait hints | Project token limits remain external |
