# Phase 2 acceptance report

**Interim checkpoint 2K.1** · 2026-12-29 · main at d39fc2b

The owner requested two separate runs. The first covers acceptance checks 1–20. The audit numbers below identify the original issues, which use a different numbering system. Release approval remains open.

## Results

[Reproduction and counts](EVALUATION.md#phase-2k1-local-verification) · [Original issue register](PHASE_2_STABILIZATION.md)

| Acceptance checks | Evidence | Boundary |
| --- | --- | --- |
| 1–7 | Login counters, registration, reset races, resend failure, membership retry, switching and scoped grants passed. | Local MongoDB and simulated SMTP. Hosted delivery and the full NextAuth browser path remain separate. |
| 8–12 | Product creation and edits, failed opening history, competing sales, delayed replay, stale adjustments, rollback and demo restore passed. | Disposable replica set. No Atlas data or index changes. |
| 13–14 | Financial fixtures distinguish sales from losses. Export checks cover permission, quoting, formula prefixes and cost exclusion. | Spreadsheet UI and historical valuations remain unverified. |
| 15–20 | Real Chromium and Dexie exercised pending edits across reloads, two windows committing once, logout, lease expiry and 503 recovery. A separate replica test streamed 1,500 products and 1,500 movements during a write. | Browser network and session fixtures are synthetic. No inspection of user devices. |

144 Node runner passes, zero failures and zero skips. The 114 security/configuration, 29 replica/inventory and one offline workflow results overlap in subject matter only. Do not add the same files again during final aggregation. No application regression reproduced. The tracker’s old ten-column export description was corrected after an independent eleven-column round trip.

## Original issue matrix

For 01–23 the evidence column summarizes the relevant local behavior. Test references follow the register and can include earlier complementary integration coverage. Issue 10 is owner-reported. Rows 24–35 carry forward historical evidence only and require a new run in 2K.2.

| ID | Original behavior | Acceptance state | Main file | Correction and evidence | Test references | Limit |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | Account lockout cycle — Non-atomic counters survive expiry | Core local pass | `lib/loginAttempts.js` | Ten concurrent attempts, five counted, new cycle and successful reset | database/recovery, security/authorization | Shared logins retain one shared lock |
| 02 | Forgot password — No reset flow | Core local pass | `lib/passwordRecovery.js` | Local email capture, browser form, expiry, single use, demo restrictions and session revocation | database/recovery, ai/chat-next | Hosted delivery and link tracking unverified |
| 03 | Rejected staff cannot retry — Rejected state has no recovery transition | Core local pass | `lib/organizationOnboarding.js` | Restricted login, competing requests, stale reviews, approval and suspension | security/membershipAuth, database/tenancy, ai/chat-next | Current code required, 24 hours after decline |
| 04 | Session expiry mismatch — Rolling session versus fixed selection | Core local pass | `lib/membershipSession.js` | Fixed deadline across refresh and switches, capped AI grant and offline queue recovery | security/authorization, membershipAuth, aiGateway, browser/offline | Remote changes require connectivity or expiry |
| 05 | Rotated joining code blocks verification — Stored invitation digest becomes invalid | Core local pass | `lib/organizationOnboarding.js` | Old and foreign codes rejected, fresh same-organization code creates one pending request | database/tenancy, security/registration | Earlier intents lack a stored organization ID |
| 06 | Resend failure invalidates usable links — Token replaced before SMTP success | Core local pass | `lib/emailVerification.js` | Failure, timeout, expiry, cooldown, successful rotation and concurrent verification | database/tenancy, security/registration | SMTP acceptance cannot guarantee inbox delivery |
| 07 | Repeated low-stock messages — Full alert scan per movement | Core local pass | `lib/stockAlerter.js` | Concurrent claim, replay, recovery, permissions and failed delivery retry | database/tenancy, security/authorization, security/notificationIsolation, security/reporting | Traffic required for retries. SMTP acceptance gap |
| 08 | Shared legacy inventory access — Account roles and missing ownership fallback | Core local pass | `lib/inventoryScope.js` | Old sessions denied, scoped switching and both historical queues verified locally | security/authorization, inventoryIsolation, organization, aiGateway, database/tenancy, browser/offline | Devices and Atlas were not inspected |
| 09 | Shared demo changes persist — Public accounts share editable fixtures | Core local pass | `scripts/04-restore-demo.mjs` | Scoped preview, active session refusal, fresh inventory IDs and repeat protection | database/tenancy, security/team | Operator maintenance window required |
| 10 | Previously disclosed credentials — Prior disclosure and unverified rotation | Owner confirmed update | `scripts/ai-keys.mjs` | Key separation, ignore checks and local configuration failures verified | ai/workspace-config, security/aiGateway, test_workspace | Owner confirmed updates. Old-key revocation and hosted permissions not independently checked |
| 11 | Product edits bypass history — Separate direct quantity update | Core local pass | `app/api/products/[id]/route.js` | Opening transaction, 100 to 60, stale count and rollback | database/tenancy, security/inventoryIsolation | Prior unaudited edits remain unknown |
| 12 | Product deletion erases movements — Destructive cascade | Core local pass | `app/api/products/[id]/route.js` | History retained, SKU reserved, queued request refused, restore and active AI filter | database/tenancy, ai/inventory, browser/scenarios | Historical labels use current product reference |
| 13 | Losses counted as sales — Every out increments sold | Core local pass | `app/api/inventory/movement/route.js` | 10 sales, 5 damage and 3 expiry yield 10 sold and 18 removed. Return preserves last sale | database/tenancy | Historical totals need evidence |
| 14 | Transfer in reduces stock and zero adjustment fails — Type-only sign and positive minimum | Core local pass | `lib/stockRules.js` | 50 to 60 or 40 and 10 to zero verified | security/stockRules, database/tenancy, browser/scenarios | One side of a transfer only |
| 15 | Incompatible product validation — Model, forms and tool constraints differ | Core local pass | `lib/productRules.js` | Boundaries, partial edits, conflicting thresholds, malformed list rows | security/stockRules, database/tenancy, test_inventory.py | Incomplete aggregates withheld |
| 16 | Fabricated dashboard trends — Literal display values | Core local pass | `app/dashboard/page.js` | Removed fabricated trends and sales proxies. Checked stock value | security/reporting, database/tenancy | Loaded snapshot only |
| 17 | GMROI and turnover inaccurate — Unsold margins and lifetime counters | Core local pass | `lib/financialReport.js` | Gross sales, snapshot cost, period multiples, currency and archive checks | security/reporting, database/tenancy, security/authorization | Unproven historical metrics unavailable |
| 18 | Different low-stock totals — Zero excluded inconsistently | Core local pass | `lib/stockRules.js` | 0, 7 and 8 at threshold 7 yield two low including one zero | security/reporting, test_inventory.py | Requires matching snapshots |
| 19 | Activities CSV misalignment and formula risk — Unescaped cells | Core local pass | `lib/dashboardCsv.js` | Eleven-column CSV round trip, no costs, guarded formulas and export permission | security/reporting, security/authorization | Online grant check. Spreadsheet UI pending |
| 20 | Incomplete snapshots — Only first 1,000 rows fetched | Core local pass | `app/api/inventory/snapshot/route.js` | 1,500 products and 1,500 movements under a concurrent update. Interrupted stream preserves cache | database/tenancy, browser/scenarios, security/stabilization | 20,000 per list and 32 MiB combined |
| 21 | Other users' changes remain stale — No periodic healthy refresh | Core local pass | `hooks/useInventory.js` | Deadlines, foreground, manual and reconnect refresh | browser/sync-hook, security/stabilization | Visible online polling, no real-time updates |
| 22 | Transient sync failure persists — Retry conditions exclude cached idle users | Core local pass | `hooks/useInventory.js` | 503 recovery without reload, separate windows, FIFO, logout and lease recovery | browser/sync-hook, browser/scenarios, security/stabilization | Storage and identity failures need intervention |
| 23 | Invalid offline edits block FIFO — Validation happens too late | Core local pass | `lib/db.js` | Invalid edits leave queue unchanged. Archive refusal blocks the head until review | browser/scenarios, security/stockRules, database/tenancy | Older incompatible operations require manual review |
| 24 | Inconsistent offline chat grace — Attachment threads cleared immediately | Pending 2K.2 | Pending review | Three contexts retain completed turns until the original deadline or earlier expiry | browser/chat, test_uploads | Sleeping tabs enforce deadlines on resume |
| 25 | Contradictory SKU results — Overlapping identifier matches | Pending 2K.2 | Pending review | One SKU-100 result with seven units and a page citation | test_document_items, test_uploads | Requires extractable text |
| 26 | Wrong variant matched — Name fallback ignores conflicting identifiers | Pending 2K.2 | Pending review | Variants, conflicts and duplicate names withhold uncertain stock | test_document_items, ai/inventory | Exact names only |
| 27 | Hinglish delivery treated as file count — Broad count classifier | Pending 2K.2 | Pending review | Hinglish delivery uses semantic search. File counts use authorized attachments | test_document_routing, test_uploads | Vocabulary and provider relevance limits |
| 28 | Generic PDF highlights — Sentence selection ignores question topic | Pending 2K.2 | Pending review | Per-file clauses with original text, missing evidence and page citations | test_document_routing, test_uploads | Extractive summaries and ten source limit |
| 29 | PDF mode misroutes inventory questions — Limited routing and reference resolution | Pending 2K.2 | Pending review | Workspace totals, references, low stock, order quantities and ambiguous evidence | aiGateway, test_document_routing, test_uploads | One explicit order, no conversation history |
| 30 | Partial hybrid coverage — Six-search bound | Pending 2K.2 | Pending review | Eight selected agreements in a shared query batch with per-SKU validation | test_recruiter, aiGateway | One refinement and bounded evidence |
| 31 | PDF comparison caps inventory at 1,000 — Full catalog scan | Pending 2K.2 | Pending review | Two targeted reads with 1,500 filler rows and isolated tenants | test_document_items, inventory_replica, ai/inventory | 64 references and ten results. Check hosted query plans |
| 32 | Recruiter stock differs from dashboard — Independent fixed dataset | Pending 2K.2 | Pending review | Verified Juniper links use synced balances. Other workspaces show a fixed sample | database/demo, test_recruiter, aiGateway | Owner publication required for existing seeds |
| 33 | External Gemini processing privacy — Incomplete disclosure across submission surfaces | Pending 2K.2 | Pending review | Chromium checked workspace, recruiter, attached files and upload notices | browser/chat and test_uploads | Only fictional data approved for portfolio use |
| 34 | Physical deletion lags expiry — Periodic cleanup depends on runtime | Pending 2K.2 | Pending review | Scoped revocation and retry after failure | test_uploads, browser/chat | Sleeping workers delay storage cleanup |
| 35 | Provider quota uncertainty — Attempts, batches and token quotas differ | Pending 2K.2 | Pending review | Concurrent admissions and numeric wait hints | workspace_server, test_gemini, aiGateway | Project token limits remain external |

## Handover for 2K.2

Recheck the revision and any changes since this run. Complete acceptance checks 21–35 and the matrix. Run the full applicable Python suite, both chat-next configurations, Chromium chat, dependency and link checks, lint, whitespace, isolated production build and Docker if available. Record skipped optional paths and avoid counting repeated tests. Keep the extended evaluation and live quota disabled.

Before release, verify old credentials are retired, deployed secrets and privileges are correct, SMTP links arrive, Atlas prerequisites and Juniper links are present, and hosted retrieval works with authorized synthetic data. No live tests were performed. No runtime change requires rollback in 2K.1. Preserve queues and receipts and avoid destructive database restoration. Complete the release and rollback assessment in 2K.2.
