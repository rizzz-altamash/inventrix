# Implementation status

## Beta.2 | Agentic RAG on bb04531

The [Beta.2 report and consolidated Beta handover](BETA_2.md) cover scoped query validation, multilingual answers, attachment conflicts, follow-up references and local provider recovery. All three frozen configurations reached 122/122. The fresh simulated holdout reached 54/56. Two Hindi requests still clarified. Hosted reliability and live inference accuracy remain unverified. Production remains on hold, including the outstanding [Beta.1 prerequisites](BETA_1.md). Further work requires owner approval.

## Beta.1 | Local software engineering remediation on d4b742d

See the [remediation report and release prerequisites](BETA_1.md). Inventory key writes now serialize inside each tenant. Scoped unique indexes still require explicit provisioning. Search, preference validation, offline access checks and report processing have targeted regression coverage. Release remains on hold for deployed index verification, dependency exposure and hosted validation. No production changes or AI remediation were authorized. Beta.2 requires separate approval.

## Independent X4 | Local AI verification at 66a0c88

See [the X4 register and X5 acceptance procedure](INDEPENDENT_X4.md) and [evaluation boundaries](EVALUATION.md). The single-PDF exception defect reproduced on the baseline and passed with scoped coverage checks. The final isolated run passed 501 Python, 49 Node AI plus one simulated integration configuration, 150 SDE entries, lint, a 48-page build, six production scripts and two local native startup modes. The supplied-proposal diagnostic retained 50/50 exact outcomes. No live model, cloud data or hosted deployment was tested. X5 requires explicit authorization.

## X3.2 | Stock dialog review (X3.1-001)

The inventory page resolves the selected ID from current inventory. A changed or uncertain balance, missing product or lost management access discards the draft. Reopening requires a new quantity. Storage, replay and server transactions are unchanged.

In an isolated production build, `node --test tests/browser/stock-dialog.mjs` reproduced the stale draft before the fix and passed twice afterward with two authenticated users and a temporary MongoDB replica set. Interrupted replay and snapshot recovery produced 11 units. The next receipt previewed and committed 12. A subsequent refresh to 15 discarded the open draft and a new +2 preview showed 17. All 54 targeted checks, the browser reports scenario, lint and the 48-page production build passed. Verification was local only.

## Independent X3 | Baseline 31ec62a

See [independent remediation and verification](INDEPENDENT_X3.md) for the current web application decisions and [advisory inventory](INDEPENDENT_X3_ADVISORIES.md) for the dependency review. This cycle covers offline receipt mismatches, product ordering, exact search, password recovery, install metadata and targeted dependencies. The isolated SDE run passed 150 entries, lint, a 48-page build and five production checks. The 43 MIRA entries and native smoke passed with the fixture diagnostics documented in the register. The local dependency directory still reflects the preceding lockfile. Deployment remains on hold for dependency and configuration review. The X4 and X3 sections below describe earlier work.

## Phase X4 | Local stabilization

Review the [consolidated findings and evidence](PHASE_X_FINAL.md) and [native Render guide](NATIVE_RENDER.md). The 651 passing entries include 147 SDE, 461 Python and 43 AI Node configurations. The corrected 50-case simulation exercises application decisions with supplied model proposals. Public activation remains on hold. No live provider evaluation, package update or deployment was performed. Next decisions cover dependency risk and separate staging authorization.

## Phase X3 | Web application stabilization

The web application now reconciles authorized movement receipts, exposes blocked FIFO edits, labels incomplete history, bounds offline unlock and enforces category relationships. See [architecture](ARCHITECTURE.md), [report coverage](PHASE_4_OFFLINE_REPORTS.md) and [verification](EVALUATION.md#phase-x3-web-application). No database migration, package installation or live deployment was performed. All 147 SDE runner entries, lint, production build, credentials, SEO, reports and export checks passed locally. Browser compatibility data and dependency upgrades remain pending by owner decision. The owner subsequently approved X4.

### Dependency review on 2026-12-31

The owner selected review only. Both installed packages and the lockfile are unchanged. The full npm audit reported 45 affected package entries (6 critical, 27 high, 10 moderate, 2 low). The production dependency graph reported 40 (4 critical, 25 high, 9 moderate, 2 low). These sets overlap and include inherited findings. Production dependency classification includes some build tooling. No exploit was confirmed.

- Authentication uses credentials and JWT sessions. The NextAuth email and OAuth provider advisories have limited relevance to this configuration. NextAuth 4.24.15 requires Nodemailer 7 as a peer. Neither 7.0.13 nor the current 6.10.1 clears the full advisory range. The application uses a configured SMTP transport, single structured recipients, and disabled URL and file loading. Review the [address parser advisory](https://github.com/advisories/GHSA-2x7j-588g-ccc2) before extending mail inputs.
- Mongoose 8.16.4 and MongoDB drivers 5.9.2 and 6.17.0 have reported advisories. Keep queries, projections and options server-controlled. No application code sets timeoutMS. Verify that deployed connection strings also omit it per the [driver advisory](https://github.com/advisories/GHSA-77w5-j825-v4qm). Deployment secrets were not inspected. Mongoose 8.24.15 is a same-major candidate with residual advisory exposure. Check driver and adapter compatibility together before upgrading.
- Review Zod 4.6.7 for validation, Browserslist 4.30.0 for compatibility data and eligible transitive fixes separately. Remaining groups include Next/PostCSS, Sharp, Webpack/Workbox, Babel, ESLint helpers, Tailwind installation tooling, Socket.IO and its transport chain, and utility packages. Registry proposals involving a Next major upgrade or an older next-pwa version require separate compatibility work. No forced fixes were applied.

## Sign-in and signup background

Security Scanner is now the default. Set `AUTH_BACKGROUND` in `components/auth/AuthLayout.jsx` to `'network'` to restore Hexagonal Network or `'scanner'` for the static SVG in `AuthScannerBackground.jsx`. Its CSS module places the arcs above and below the form at widths up to 640px. The original network files remain unchanged. Both variants passed isolated render checks for both forms and the inbox fallback. Scanner previews passed the same Chrome checks described below. Focused ESLint passed. No new dependencies.

### Earlier Hexagonal Network implementation

`AuthLayout` selects the static SVG in `AuthNetworkBackground.jsx` and its CSS module for the sign-in and signup forms. Other views retain the shared background. No new dependencies. Isolated Chrome previews covered both forms at 1280×800 and 390×844 in both themes with the theme selector and external actions mocked. The inbox fallback render, focused ESLint and diff checks passed. Full build and live authentication were not tested. Next review the forms with Try Demo expanded in the running app.

## Phase 5 | Access and authentication backgrounds

[Visual polish report](PHASE_5_VISUAL_POLISH.md) includes 14 captures, local Chromium verification and bundle comparisons. Access screens use a reduced-motion-aware pulse. Authentication forms use a static grid. Production builds, project lint, focused checks and SEO HTML checks passed. The four-second performance probe failed on both builds. Ten-second samples completed with zero layout shift and variable mobile script time. Pending visual review on a physical phone. No deployment.

## Phase 3E.2 | Architecture and workflow diagrams

[Workflow handover](PHASE_3E_RECRUITER_READINESS.md#3e2-handover) records nine locally rendered diagrams and source links. Hosted acceptance remains open. Phase 3E.3 awaits approval.

## Phase 3E.1 | Recruiter README

[README handover](PHASE_3E_RECRUITER_READINESS.md) records four local Chromium captures, diagram rendering, focused checks and open verification items. Hosted AI acceptance remains pending. Phase 3E.2 was subsequently approved.

## Phase 4D | Backup, export and search reliability

[Phase 4D evidence](PHASE_4_OFFLINE_REPORTS.md#phase-4d--backup-export-and-search-reliability) covers four inventory downloads, the scoped search APIs, local filtering and workspace navigation. Isolated production Chromium, disposable MongoDB, Calc import, 26 focused tests, 22 tenancy tests, lint and build checks passed. JSON remains a readable inventory export without system restore. Workspace search and CSV downloads require connectivity. Categories has no separate search field. See the report for fixture boundaries and unverified scenarios. Phase 3D stays closed and Phase 3E awaits owner approval. No deployment.

## Phase 4 | Offline financial reports

[Phase 4 acceptance](PHASE_4_OFFLINE_REPORTS.md) completed locally from clean main at 2e2d4bd. Admin reports now use encrypted snapshots and provisional stock derived from validated pending movements. Recorded sales retain their confirmed period. Local fixture, Chromium, build, SEO and lint checks passed. See [Search Console](SEARCH_CONSOLE.md) for owner-confirmed setup. Indexing and rankings remain unknown. No deployment. Phase 3D remains closed and Phase 3E awaits separate approval.

## Phase 3D.7 | Final SEO acceptance

The [final handover](PHASE_3D_SEO.md#3d7-final-acceptance) closes local Phase 3D verification at starting revision f72271b. Both public and isolated checks covered 18 page routes. The 48-page production build, 174 Node cases, 88 targeted Python cases, SEO suite, Chromium checks, ESLint and whitespace checks passed. No application changes or deployment. The owner is considering offline-first Reports. The current introduction overstates offline coverage because financial reports still need a network request. Search Console ownership, indexing and rankings remain unverified. Use the [owner runbook](SEARCH_CONSOLE.md) for external setup. Phase 3E and offline Reports require separate approval.

## Phase 3D.6 | Search Console and external discovery

The [public evidence](PHASE_3D_SEO.md#3d6-search-console-and-external-discovery) and [owner runbook](SEARCH_CONSOLE.md) cover the live canonical homepage, sitemap, DNS verification options, organic baseline and external profile actions. Check existing parent ownership first. The product hostname uses a CNAME. No external changes or submissions made. Search Console access, indexing and rankings remain unknown. Phase 3D.7 awaits approval.

## Phase 3D.5 | Performance and Core Web Vitals

The [performance handover](PHASE_3D_SEO.md#3d5-performance-and-core-web-vitals) records 12 local lab navigations and a reduction from 212 to 88 hero SVG descendants. Both 48-page builds, production HTTP checks, 15 browser cases, responsive and motion checks, ESLint and whitespace checks passed. Timing varied, especially on mobile. Field metrics and external validation remain pending. The offline introduction conflicts with the network requirement for financial reports. Phase 3D.6 requires separate approval.

## Phase 3D.4 | Landing content and internal links

The [content handover](PHASE_3D_SEO.md#3d4-content-and-internal-linking) covers the landing examples, FAQ links, owner-supplied LinkedIn assertion and six proposed routes. No public pages added. Isolated build, production SEO suite, 15 browser tests, 14 Chromium viewport checks, ESLint and whitespace checks passed. No deployment. Phase 3D.5 requires approval.

## Phase 3D.3 | Structured data and identity

The [structured data handover](PHASE_3D_SEO.md#3d3-structured-data-and-identity) records the homepage graph, repository verification and award scope. The 48-page isolated build, vocabulary checks, production HTTP suite, Chromium fixture checks, ESLint and whitespace checks passed. No release or Google eligibility claim. Phase 3D.4 requires approval.

## Phase 3D.2 | Metadata and on-page SEO

The [metadata handover](PHASE_3D_SEO.md#3d2-metadata-and-on-page-seo) records 18 distinct page titles and descriptions, homepage social metadata, the static preview and two accessible name refinements. Isolated build (48 pages), production HTTP assertions, 15 browser tests, 14 Chromium viewport checks, mocked navigation and offline checks, lint and whitespace checks passed. External previews and indexing are unverified. No release. Phase 3D.3 awaits approval.

## Phase 3D.1 | Technical SEO and crawlability

The [SEO handover](PHASE_3D_SEO.md#3d1-local-verification) records the public homepage rendering change, canonical, default noindex, robots and sitemap. Isolated Next.js build generated 48 pages. Production HTTP checks, 15 browser suite cases, Chromium fixture checks, ESLint and whitespace checks passed. A signed-in visitor can briefly see the public homepage before session resolution. No deployment or indexing claim. Phase 3D.2 requires approval.

## Phase 3C.UI-11 | Final local verification

The [final handover](PHASE_3C_UI_REDESIGN.md#ui-11-final-verification) records the route matrix, Chromium screenshots and acceptance limits. All 174 distinct Node runner cases passed across 27 files. The isolated Next.js build generated 46 pages. ESLint and whitespace checks passed. Added a non-demo administrator login assertion. No application or service changes were needed. Phase 3C is complete locally. Owner review and physical device checks remain. No release or subsequent phase authorized.

## Phase 3C.UI-10.2 | MIRA landing demo

The [interactive preview handover](PHASE_3C_UI_REDESIGN.md#ui-102-interactive-mira-preview) documents eight editable prompts, route highlighting and nine screenshots. The isolated 46-page build, ESLint and 15 existing tests passed. No commit or deployment. UI-11 was subsequently approved.

## Phase 3C.UI-10.1 | Landing page refinement

The [refinement handover](PHASE_3C_UI_REDESIGN.md#ui-101-landing-refinement) includes 12 screenshots. The isolated build generated 46 pages. ESLint, 53 existing tests and Chromium checks across 13 widths in both themes passed. The interactive examples use only local state. No release action. UI-10.2 was subsequently approved.

## Phase 3C.UI-10 | Public landing page

The [landing handover](PHASE_3C_UI_REDESIGN.md#ui-10-landing-handover) covers the public home page, original SVG and illustrative previews. The isolated build generated 46 pages. All 53 focused tests, ESLint and local Chromium checks passed. No release action. UI-10.1 was subsequently approved.

## Phase 3C.UI-9 | Authentication and onboarding

The [auth handover](PHASE_3C_UI_REDESIGN.md#ui-9-authentication-handover) covers all six auth routes and Try Demo. 55 tests passed, including both NextAuth integrations. Final ESLint and isolated production build passed. No release action. UI-10 was subsequently approved.

## Phase 3C.UI-8 | MIRA theme integration

The [MIRA handover](PHASE_3C_UI_REDESIGN.md#ui-8-mira-handover) covers shared theme tokens and the browser regression test. All 15 focused tests, ESLint and the isolated production build passed. Chromium verified two themes across five viewport sizes. No release action. UI-9 was subsequently approved.

## Phase 3C.UI-7 | Operational pages

The [operational pages handover](PHASE_3C_UI_REDESIGN.md#ui-7-operational-pages-handover) covers eight routes. The isolated build generated 46 pages, 77 tests passed and final ESLint was clean. Chromium covered both themes, staff restrictions and offline reloads with synthetic data. No release action. UI-8 was subsequently approved.

## Phase 3C.UI-6 | Inventory management

The [inventory handover](PHASE_3C_UI_REDESIGN.md#ui-6-inventory-handover) covers stock levels, movement history and update dialogs. All 77 runner cases, ESLint and the isolated 46-page build passed. The final Chromium rerun verified Update button sizing at 16 widths in both themes, movement previews, retry and offline persistence. UI-6 is complete locally. UI-7 was subsequently approved. No release action.

## Phase 3C.UI-5 | Products

The [UI-5 handover](PHASE_3C_UI_REDESIGN.md#ui-5-products-handover) covers product cards, threshold display, filters, detail tabs, creation, editing, archive and restore. The isolated build generated 46 pages. All 55 focused tests and ESLint passed. Chromium used synthetic inventory and mock write endpoints. No release action. UI-6 was subsequently approved.

## Phase 3C.UI-4 | Dashboard

The [dashboard handover](PHASE_3C_UI_REDESIGN.md#ui-4-dashboard-handover) covers the five loaded metrics, overlapping alert previews, recent movements, selling-price ranking, joining controls and export permissions. The isolated build generated 46 pages, ESLint passed and 52 focused tests plus both NextAuth integration cases passed. Chromium checked 16 viewport sizes in both themes and retained a pending movement through an offline reload. No release action. UI-5 was subsequently approved.

## Phase 3C.UI-3 | Application shell and branding

The [UI-3 handover](PHASE_3C_UI_REDESIGN.md#ui-3-application-shell-and-branding) records the Inventrix identity, responsive navigation, workspace controls, search and sync presentation. The isolated production build generated 46 pages. All 39 focused tests and both NextAuth chat integration cases passed. Full ESLint passed after fixture cleanup. Chromium checked both themes at 15 dashboard widths with simulated data and verified offline inventory reload. No changes to server permissions, sync logic or MIRA behavior. No release action. UI-4 was subsequently approved.

## Phase 3C.UI-2 | Shared UI components

The [UI-2 handover](PHASE_3C_UI_REDESIGN.md#ui-2-shared-component-handover) records the shared components, initial integrations, test commands and limitations. Local checks passed with 36 focused runner cases, ESLint and 46 generated pages in the isolated production build. Chromium exercised six routes and three open overlay states in both themes. Shell, branding and synchronization placement followed in UI-3. No release action.

## Phase 3C.UI-1 | Theme foundation

The [redesign tracker](PHASE_3C_UI_REDESIGN.md) records the UI-0 audit and approved UI-1 work. Shared light, dark and system appearance, MIRA theme integration and responsive checks passed locally. The focused suites passed 18 cases. The isolated build generated 46 pages. Page-specific redesigns remain pending. Stop for approval before UI-2. No release action.

## Phase 3B | MIRA cold-start recovery

[Local report](PHASE_3B_REPORT.md) and [verification](EVALUATION.md#phase-3b-local-verification). One browser retry loop checks readiness before submitting work. The operation itself is never retried automatically. Local fixture checks passed with 38 Node and 45 Python cases, ESLint and an isolated 46-page production build. Hosted recovery and deployment settings remain unverified. No release action. Stop before Phase 3C.

## Phase 3A | MIRA frontend

See the [completion report](PHASE_3A_REPORT.md) for scope, verification and release limits. The workspace assistant now uses MIRA branding and a responsive panel. Model routing, permissions, quota handling, retention and inventory synchronization remain unchanged. No live environment or release action. Phase 3B requires separate approval.

## Phase 2K.2 | Local acceptance complete

[Final report](PHASE_2_FINAL_REPORT.md) and [verification](EVALUATION.md#phase-2k2-local-verification). The combined total is 591 final passes across both parts. One earlier synthetic PDF timeout did not recur. The isolated web build passed. Docker, hosted privileges, mail delivery, deployment configuration, Juniper links and live service behavior remain unverified. The owner reported credential updates. No runtime change or deployment. Stop pending separate release authorization.

## Phase 2K.1 | Core application acceptance

Base d39fc2b. [Partial report](PHASE_2_FINAL_REPORT.md) covers acceptance checks 1–20. The owner reports updating previously exposed credentials. Issue 10 still needs hosted confirmation of revoked access and effective privileges. No runtime changes. Leave the AI and release checks for 2K.2.

## Phase 2J | Shared demo operations, temporary uploads and quotas

Base c8effdd. Issues 09, 34 and 35 are verified locally. See the [register](PHASE_2_STABILIZATION.md), D82–D84, [evidence](EVALUATION.md#phase-2j-local-verification) and [restore procedure](WORKSPACE_CHAT.md#phase-2j-operator-restoration). No runtime configuration changes, new dependencies, live restoration or link publication. Existing Juniper links still require separate verification. Issue 10 awaits the owner. Final regression requires approval for 2K.

## Phase 2I | Chat privacy and recruiter coverage

Starting revision 4bf6577. Issues 24, 30 and 32 cover memory-only reconnect, scoped hybrid batches and published demo product identities. See [register](PHASE_2_STABILIZATION.md), D79–D81, [local evidence](EVALUATION.md#phase-2i-local-verification) and [operator steps](WORKSPACE_CHAT.md#phase-2i-demo-inventory-links). No new dependency, environment setting or Qdrant publication. Existing databases have no verified link list until the operator publishes it. Issue 10 still needs owner confirmation. Stop before 2J.

## Phase 2H | Question routing and summaries

Started from 7d0e749. Issues 27–29 cover attachment routing, cited topic summaries, scoped evidence and read-only order checks. See the [register](PHASE_2_STABILIZATION.md), D76–D78 and [local evidence](EVALUATION.md#phase-2h-local-verification). No dependency, migration or environment changes. Live provider accuracy and hosted performance remain unverified. Stop before 2I.

## Phase 2G | PDF inventory matching

Starting revision 996a3ba. Issues 25, 26 and 31 cover single-pass identifiers, exact descriptions and bounded active stock queries. See [register](PHASE_2_STABILIZATION.md), D74–D75 and [local evidence](EVALUATION.md#phase-2g-local-verification). No migration, new dependency or environment change. Hosted query performance remains unverified. Issue 10 still requires owner confirmation. Stop before 2H.

## Phase 2E.1 and Phase 2F | Local verification

Started from 541cfdc with the uncommitted 2E work preserved. Three hardening changes cover monetary precision, alert batch fairness and signed CSV deltas. Issues 20–22 cover paginated snapshot delivery, inventory freshness and temporary recovery. Review [architecture](ARCHITECTURE.md#phase-2f-inventory-synchronization), decisions D71–D73, [evidence](EVALUATION.md#phase-2f-local-verification), [rollout](DATABASE_VERIFICATION.md#phase-2f-rollout) and the [register](PHASE_2_STABILIZATION.md). No new dependency, migration or required environment setting. Production streaming, email delivery, index and credential checks remain external. Stop before 2G.

## Phase 2E | Alerts, analytics and exports

Clean starting revision 541cfdc. Local changes cover 07 and 16–19. See the [register](PHASE_2_STABILIZATION.md), [architecture](ARCHITECTURE.md#phase-2e-alerts-and-financial-reporting), D68–D70, [test evidence](EVALUATION.md#phase-2e-local-verification) and [rollout checks](DATABASE_VERIFICATION.md#phase-2e-rollout). Existing credentials, currency values, hosted delivery and indexes remain unverified. No new dependencies or environment changes. The snapshot limit and refresh policy remain open for 2F. Stop for review before 2F.

## Phase 2D | Inventory integrity

Clean baseline 984fe89. Local scope covers 11–15 and 23. See [register](PHASE_2_STABILIZATION.md), [architecture](ARCHITECTURE.md#phase-2d-inventory-integrity), decisions D64–D67, [tests](EVALUATION.md#phase-2d-local-verification) and [counter review](DATABASE_VERIFICATION.md#gross-sales-reconciliation-preview). No new dependency, migration or environment setting. Retain the organization SKU index and transaction support. Refresh clients together before use. Old direct stock edits are rejected. Do not roll back to destructive deletion against archived data. Historical counters are unverified. Issue 10 remains with the owner. Stop before 2E.

## Phase 2C | Membership and verification

Clean starting revision deb3f54. Issues 03, 05 and 06 are implemented locally. See [tracking](PHASE_2_STABILIZATION.md), [architecture](ARCHITECTURE.md#phase-2c-membership-and-verification), decisions D61–D63 and [verification](EVALUATION.md#phase-2c-local-verification). No dependency, environment or migration changes. Existing replica transactions and unique membership indexes remain required. Verify real inbox delivery separately. Prior credential rotation remains an owner action. Stop before 2D.

## Phase 2B | Authentication and recovery

Starting revision 171da14, clean. Issues 01, 02 and 04 are locally implemented. See [tracking](PHASE_2_STABILIZATION.md), decisions D58–D60, [architecture](ARCHITECTURE.md#phase-2b-login-lifetime-and-recovery) and [tests](EVALUATION.md#phase-2b-local-verification). The earlier 2A approval boundary is historical. Stop for approval before 2C.

No new service, dependency, environment variable or data migration. Keep existing onboarding, NEXTAUTH_URL, SMTP and authentication settings. Refresh online once after upgrade for the new offline unlock record. Encrypted databases and pending edits remain untouched. Actual inbox delivery and provider tracking settings require separate owner verification. Earlier credential rotation remains outstanding. Avoid rolling back to a version that ignores credential versions while pre-reset sessions exist.

## 2026-12-28 | Phase 2A organization access, credentials and AI privacy

Phase 2A is implemented locally from the clean 35e0a7f baseline. [The register](PHASE_2_STABILIZATION.md) assigns all 35 issues to gates 2A–2K. Earlier entries are historical. The owner reports clearing old MongoDB records. No live verification or device cleanup was performed.

NextAuth, membership resolution, inventory scopes and models require organization ownership. The old account fallback is gone from preferences, directory, notifications, offline unlock and receipts. Existing organization database names and FIFO semantics remain intact. Old tab profiles and replay markers fail closed. Onboarding still supports pending accounts and multiple organization selection. Keep ORGANIZATION_ONBOARDING_ENABLED=true for supported sign-in.

The worker now rejects ambiguous credentials and non-production Render configuration. Chat and upload surfaces identify external processing. No dependencies, secrets, quotas or data migrations changed. See [evidence](EVALUATION.md#phase-2a-local-verification) and the [owner checklist](WORKSPACE_CHAT.md#phase-2a-owner-checklist). Rotation and hosted privileges remain unverified. Wait for explicit authorization before 2B.

## 2026-12-28 | Multiple attachments and PDF inventory checks

The owner confirmed external uploads work. The earlier PDF-only flow replaced previous selections and treated file counts, summaries and inventory comparisons as passage search. The updated `PdfUpload.jsx` and `Conversation.jsx` keep an editable selection. The gateway and chat contract route inventory questions separately. FastAPI `uploads.py`, `document_answers.py`, workspace, security and inventory modules validate the selected files, extract cited highlights and match items against authorized synced stock. See [verification](WORKSPACE_CHAT.md#verification-and-limits).

No dependency, environment, collection or reindexing change is required. Restart both local services with matching code. A live cloud check of the new behavior and production deployment remain pending. No real credentials or cloud records were changed.

## 2026-12-27 | Temporary PDF chat and source previews

All six requested changes are implemented locally. `components/assistant/PdfUpload.jsx` opens from the existing left chat panel. `Conversation.jsx` renders a pending question immediately, restores recoverable drafts and omits the static workspace notice and history footer. `Response.jsx` expands multiple authorized excerpts locally. The workspace and development response contracts include verified quotes.

The Next.js chat route, `lib/aiGateway.js`, `lib/chatContract.js` and FastAPI workspace verifier bind uploads and questions to current access. `app/uploads.py` handles temporary evidence, scoped Qdrant storage, Gemini passage selection and expiry. Existing dependencies suffice. See the [operator setup and limitations](WORKSPACE_CHAT.md#temporary-pdf-chats) and [local evidence](EVALUATION.md). Cloud provisioning, a restricted upload key, a live non-sensitive smoke test and production deployment remain pending. No real environment files were edited.

## 2026-12-27 | Picker readiness

The signed-in picker now checks both hosted agreements and synthetic inventory on activation. After initial diagnostics found missing data, the owner ran [publication](WORKSPACE_CHAT.md#recruiter-publication) and reported eight products, 40 verified points, a successful read check and working activation. These existing samples require no republishing for temporary chat uploads.

## 2026-12-27 | Full Inventrix demo through regular sign-in

- The [public demo guide](WORKSPACE_CHAT.md#public-demo-accounts) replaces the standalone guest session instructions. Sign-in and signup offer six copyable logins in `components/auth/DemoAccounts.jsx`. Normal NextAuth, dashboard, organization selection, Dexie and signed workspace chat remain in use. The guest page, API routes and cookie helper were removed at the owner's request. Existing guest cookies have no consumer. The separate signed-in PDF picker remains available.
- `lib/demoAccounts.js` defines public samples for Juniper Retail and Harborline Supply. Each team has an admin and two staff. The approved seed scripts create verified organization accounts and inventory in the selected database when explicitly run. They do not require a reset. Team membership is fixed for demo identities. Edits are visible to anyone using that team. Only use fictional data. See D50 and D51.
- No new dependencies or real environment edits. No existing database was cleared or populated. No deployment, commit or live AI run was performed. The optional reset affects all application documents in the selected database and requires explicit operator confirmation. Preserve an independent backup.
- Next step is an authorized seed using scripts 02 and 03, followed by the two-team smoke check. Set `ORGANIZATION_ONBOARDING_ENABLED=true` on the web server. The normal assistant needs both updated services. The shared PDF walkthrough still needs the separate hosted sample publication. See [local checks](EVALUATION.md).

## Historical recruiter finalization before shared account sign-in

- [Setup, one-time publication and smoke checks](WORKSPACE_CHAT.md#recruiter-publication). The sign-in page opens a 20-minute, revocable guest session. The same left-hand assistant supports guests and organization users, with a centered pre-indexed agreement picker. Guest questions use only the signed synthetic endpoint. The guest table comes from the bundled manifest. Stock tools read the matching MongoDB seed.
- Review `app/auth/signin`, `app/auth/recruiter`, `app/api/recruiter`, `lib/recruiterSession.js`, `lib/aiGateway.js`, `components/assistant`, `ai-backend/app/{workspace,recruiter,agreements}.py`, provider budgets, retrieval and publication scripts. No dependency or lockfile changes. See [architecture](ARCHITECTURE.md), D47-D49 and [targeted evidence](EVALUATION.md).
- The previous signed-in-only and in-memory demo descriptions below are historical. New runtime reads require the published recruiter collection, `recruiter_products` and read permissions. Existing organization publications using revision-specific collections require a separately authorized backfill. Production requires the shared security database. No real dotenv edits, remote writes, credential changes, deployment, commit or extended trial were performed.
- Next proposed step is authorized synthetic publication and hosted smoke testing. Check the configured model, data terms, quotas, scoped keys, production container, Render cold start, Vercel web build and actual retrieval after restart. Block public rollout until verified.

## Earlier verification before cloud and guest changes

**2026-12-27 - Shared chat panel.** The centered recruiter dialog now handles only PDF selection, preview and indexing. Both add actions return to the original left-side Conversation panel. Demo and workspace histories and drafts remain separate. No backend or environment changes in this UI revision. The Chrome regression with Tailwind and Strict Mode passed for admin and staff fixtures, including layout, focus, cancellation, citations and workspace restoration. ESLint and diff checks passed. Demo responses were simulated.

**2026-12-27 - Recruiter dialog opening fix.** React Strict Mode replayed the nested dialog's setup and cleanup. Its queued close event reached the parent assistant and cleared the demo. The assistant now handles only its own close events. The Chrome test reproduced the failure before the fix and passed afterward with admin and staff fixtures. It checks modal visibility and focus after two animation frames, preview, ingestion controls and return to the assistant. No live credentials or provider calls were used for this check.

**2026-12-27 - Signed-in recruiter demo verified locally. Deployment pending.**

- [Recruiter walkthrough](WORKSPACE_CHAT.md#signed-in-recruiter-demo). The workspace assistant opens a separate dialog for eight fictional Juniper Retail products and supplier agreements. No public link, cloud ingestion, live inventory access from the demo, or new dependencies. Sample indexes live in worker memory.
- Changes cover `components/assistant/RecruiterDemo.jsx`, `Conversation.jsx`, `lib/aiGateway.js`, `lib/chatContract.js`, the signed FastAPI recruiter endpoint, `app/recruiter_assets`, Docker context, the PDF generator, tests and service settings. The owner approved enabling documents locally and increasing the local limits to 12 requests per minute and 450 per rolling day. No other local settings changed.
- See [test evidence](EVALUATION.md). Next, verify the demo with a fresh provider key and a signed-in test organization before release. Review Atlas collection privileges, staging secrets and hosting separately. Real supplier publication remains optional and independently authorized.

**2026-12-27 - Phase 1K implemented and verified locally. Production activation pending.**

- [Setup and release checklist](WORKSPACE_CHAT.md). Use one workspace assistant with signed Next.js planning and execution, read-only stock, Gemini composition and optional operator-reviewed Qdrant evidence. The legacy split launchers are development fixtures. This supersedes the December 26 local startup guidance.
- Scope covers `app/api/ai/chat`, `lib/aiGateway.js`, dashboard and history gates, `ai-backend/app/main.py`, `factory.py`, `workspace.py`, `agreements.py`, shared workflow, access, inventory, parser and index adapters, operator scripts, Docker packaging and tests. No dependency or lockfile changes.
- [Verification](EVALUATION.md) covers 342 Python tests, 87 security tests, opt-in loopback, disposable NextAuth/MongoDB integration, Chrome regression, temporary configuration, a locked runtime import and an isolated 40-page production build.
- No real dotenv files, secrets, remote settings, live business data or hosted services changed. The agreement publisher is create-only. No automatic vendor mapping or arbitrary contract parser. No production image build, cloud smoke, provider billing check or completion of the skipped live evaluation. The workspace flow has only fixture evidence.
- Next proposed step is a separately approved staging release with non-sensitive test data, a reviewed provider arrangement and dedicated access. Verify the image, service credentials, limits, signed requests, Qdrant collection, membership changes and rollback before enabling users. Updating the Vercel deployment is required alongside Render.

**2026-12-26 - Gemini-only inference for local development. Phase 1J.2F closed with partial live evidence. Production activation deferred.**

## 2026-12-26 - Local model retirement

- Removed the original local planner, encoder, fetch scripts, local model files, development inference dependencies and demo assertion path. Preserved historical evidence, fixture cases and the old trial checkpoint. The current runtime fingerprint differs from the old trial. Do not append new results to that checkpoint.
- The [launcher instructions](../ai-backend/README.md) cover hidden prompts and the optional Node environment file. Real environment files were left untouched. Gemini uses synthetic data. Workspace mode uses fixed inventory requests. Combining live products and supplier documents remains pending.

The owner describes Vercel as a test deployment with approximately one or two test users and two or three products. Counts and Atlas tier were not checked remotely. Keep development free of paid services. Gemini chat reads the verified synthetic Qdrant Cloud index. The separate inventory preview uses deterministic MongoDB reads. Supplier migration and production activation remain pending.

## 2026-12-26 - Phase 1J.2F handover

- Added the [Gemini trial](../ai-backend/evaluation/gemini_trial.py), [signed replica evaluation](../ai-backend/evaluation/gemini_replica.py), 50 new labels, hosted scoring, local resumable budgets and regression tests. The shared trial and scorer retain historical CPU behavior. No dependency, real environment file or production configuration changes.
- All 339 Python tests passed with warnings treated as errors in 225.14 seconds. An initial change to the historical guardrail runner broke its pinned checksum. Restoring the original runner fixed the replay without changing saved evidence. The fixture run exercised 250 primary and 119 repeat cases. All eight signed replica fixture cases, two database integrations, the Chrome assistant regression and 86 Node security tests passed. The locked non-development environment imported the two new live runners without local inference packages.
- The owner completed g001 through g003 with three exact passes and chose to skip the remaining live runs due to elapsed time. The preserved checkpoint belongs to the pre-cleanup revision. Its fingerprint prevents resuming on changed code. Overall accuracy, stability, live signed replica behavior, provider billing and production performance remain unverified. Carry these limitations into Phase 1K. Release preparation and deployment require separate approval.

## 2026-12-26 - Phase 1J.2E.1 handover

- Replaced the immediate offline reset with a 120-second in-memory countdown in the development assistant. The inventory provider keeps the scoped history above the temporary session loading screen. No new dependencies, credentials, storage, backend changes or deployments.
- Reconnection requires a matching current session before chat resumes. Session verification time counts toward expiry. Offline revocation cannot be detected until reconnect. See [D38](DECISIONS.md) and [test coverage](EVALUATION.md).
- Live browser reconnect and live multi-organization checks remain unverified. Follow the [manual steps](../ai-backend/README.md). Phase 1J.2F requires separate approval.

## 2026-12-26 - Phase 1J.2E handover

- The owner approved application integration. Added a [development launcher](../scripts/ai-chat-dev.sh), two explicit [FastAPI worker modes](../ai-backend/app/chat.py), separate signed Gemini assertions, inventory-only grants, gateway routing and mode-specific assistant labels. The default service and production UI remain disabled for chat. No real environment file, live inventory, account or deployment changes.
- The Gemini sample worker uses the verified cloud collection and synthetic inventory. Workspace mode supports three deterministic requests with signed MongoDB reads. It never links real products to sample agreements. Verified supplier mapping and a hosted data policy remain prerequisites for combining those paths.
- Kept MiniLM and Qwen for earlier evaluations and the legacy development demo. Moved the two local inference packages to the development group without version changes. The Gemini application imported in an isolated locked environment without ONNX Runtime or Tokenizers.
- The NextAuth integration test passed with isolated inventory, including staff restrictions and session access loss after suspension. See [test evidence](EVALUATION.md) and [Git Bash instructions](../ai-backend/README.md). Owner screenshots confirm all three sample answers with citations for delivery and hybrid comparisons. The owner confirmed staff restrictions and offline reset. Chrome verified chat isolation with simulated organization changes. Live multi-organization switching remains unverified. Do not activate production. Phase 1J.2F requires separate approval.

## 2026-12-26 - Phase 1J.2D handover

- The owner approved guardrail integration. Extended input and embedding checks, pinned the initial scope, revalidated copied inventory rows, restricted provider response parts and independently checked the final display against eligible evidence. No dependency, real environment, live data, UI or deployment changes.
- The [simulated replay](../ai-backend/evaluation/guardrails_1j2d.json) passed all 28 cases. The full suite passed 328 tests with warnings treated as errors in 124.67 seconds, including [20 new tests](../ai-backend/tests/test_gemini_guardrails.py). The historical Phase 1H replay remains intact. Git Bash syntax and rejection of a dummy invalid endpoint were verified.
- The owner ran the [read-only guardrail check](../ai-backend/README.md). The [live report](../ai-backend/evaluation/guardrails_1j2d_live.json) passed 11/11 cases. Case IDs, statuses, call counts and token totals were checked offline against the runner. See [evaluation limits](EVALUATION.md). Application integration requires separate Phase 1J.2E approval.

## 2026-12-26 - Phase 1J.2C handover

- The owner repeated the Phase 1J.2B evaluation with a reported read-only key. Results matched including the known h06 miss. The owner authorized the next phase. Added [constrained composition](../ai-backend/app/providers/generation.py), [evidence validation](../ai-backend/app/agents/grounded.py), shared planner admission and separate usage totals, a configurable retrieval cutoff and an opt-in [synthetic check](../ai-backend/evaluation/gemini_answers.py). No new dependencies, real inventory, dotenv, UI or deployment changes.
- All 308 offline tests passed in 114.37 seconds with warnings treated as errors, including [29 generation tests](../ai-backend/tests/test_gemini_answers.py). Git Bash syntax and rejection of a dummy invalid endpoint were verified.
- The first live run passed two cases. After local language selection and footer placement, the owner's [live rerun](../ai-backend/evaluation/gemini_answers_live.json) passed all three, including the expected partial hybrid answer. [Evaluation](EVALUATION.md) records the 1,506 reported planner and composition tokens and missing embedding counts. The [answers command](../ai-backend/README.md) uses synthetic inventory and controlled sentences. Phase 1J.2D guardrail integration requires separate approval.

## 2026-12-26 - Phase 1J.2B handover

- The owner approved Gemini Embedding 2 and Qdrant Cloud integration. Added [embedding](../ai-backend/app/retrieval/gemini.py) and [cloud](../ai-backend/app/retrieval/cloud.py) adapters, shared the existing authorization and citation path, and added a [runner](../ai-backend/evaluation/gemini_retrieval.py), Git Bash helper, placeholder settings and [tests](../ai-backend/tests/test_gemini_retrieval.py). Kept google-genai 3.12.0 and qdrant-client 1.21.0. No dependency, real environment, browser or deployment changes.
- The full offline suite passed 279 tests with warnings treated as errors in 115.54 seconds. Git Bash syntax and a dummy invalid-endpoint run verified the helper's rejection path.
- The owner ran live ingestion and evaluation. The [recorded results](../ai-backend/evaluation/gemini_retrieval_live.json) show 17 verified points and 22 consistent threshold replays. Offline rescoring reproduced the 0.70 development cutoff and both splits. One held-out answer was withheld. See [evaluation](EVALUATION.md). Token usage was unavailable.
- For a repeat, use only the [read-only evaluation command](../ai-backend/README.md). Temporary key revocation and collection permissions were not independently verified. Phase 1J.2C grounded generation requires owner approval.

## 2026-12-26 - Phase 1J.2A handover

**Live verification.** The owner ran the [Git Bash smoke command](../ai-backend/README.md) with `--check`. Metadata access and all three synthetic cases passed with three generation attempts, zero retries and 952 total tokens. See [evaluation evidence](EVALUATION.md).

**Diagnostics and resolution.** After earlier credential errors, metadata access succeeded but basic generation returned HTTP 400 INVALID_ARGUMENT even without instructions or tools. The SDK serialized the eight-second local timeout as X-Server-Timeout. Removing the SDK timeout option preserved the local asyncio and HTTPX limits. The next live run passed. This supports the deadline diagnosis without isolating it conclusively. Regression tests check that the header stays absent. The CLI also supports staged probes and sanitized error labels.

- Owner approved Gemini planner integration from 27447aa. Preserved the existing change to the example configuration. Added [provider modules](../ai-backend/app/providers), a [synthetic smoke runner](../ai-backend/evaluation/gemini_smoke.py) and [tests](../ai-backend/tests/test_gemini.py). Updated graph rate handling, Python manifest, lock and documentation. The Google SDK 3.12.0 resolution moved tenacity from 9.2.1 to 9.1.4.
- The SDK initially chose httpx2, bypassing test interception. The explicit HTTPX async transport exercises serialized requests with simulated responses. All 72 targeted Gemini and agent tests passed. The full Python suite passed all 261 tests in 95.76 seconds with warnings treated as errors.
- Hosted inference is limited to the opt-in synthetic CLI. Retrieval still uses local MiniLM and Qdrant. No browser activation, live inventory access, deployment or cloud configuration changes. Seek approval for Phase 1J.2B before implementing Gemini Embedding 2 and a separate Qdrant Cloud collection.

## 2026-12-25 - Phase 1J additional optimization handover

- Owner authorized further optimization from 199f3f5. Updated agent guards, workflow, trial runner and scoring. Added [50 new questions](../ai-backend/evaluation/fresh.json), six synthetic runs, [comparison](../ai-backend/evaluation/compare.py), [report](../ai-backend/evaluation/round2.json) and [tests](../ai-backend/tests/test_optimization.py). Updated service README and project records. No package or environment changes.
- Fresh exact passes improved from 31/50 to 44/50. Ten Hinglish examples passed, up from five. The repeat matched 50/50 records excluding time. All 150 earlier cases passed after correcting a help regression. Python passed 224 tests with warnings treated as errors. See [metrics and six misses](EVALUATION.md) and [Git Bash replay](../ai-backend/README.md).
- The graph used synthetic rows, local Qwen, MiniLM and Qdrant. No live data, external inference, browser activation, remote changes or deployment. The new cases share the existing corpus. Do not use these exposed questions as a new blind set. Review remaining clarification errors, numeric omissions and latency before considering Phase 1K. Release work requires separate approval.

## 2026-12-25 - Phase 1J handover

- Owner approved evaluation and tuning from 84b8790 and explicitly postponed chatbot activation. Added [150 cases](../ai-backend/evaluation/suite.json), [trial runner](../ai-backend/evaluation/trial.py), [scorer](../ai-backend/evaluation/score.py), three synthetic traces, [results](../ai-backend/evaluation/results.json) and [tests](../ai-backend/tests/test_phase_j.py). Updated workflow validation and documentation. No dependency or environment changes.
- Development passes rose from 58/81 to 70/81. The frozen candidate passed 52/69 held-out cases. A repeat matched all 69 records excluding timings. Python passed 210 tests with warnings treated as errors. See [limitations and errors](EVALUATION.md) and [Git Bash commands](../ai-backend/README.md).
- Used real local inference and retrieval with isolated stock fixtures. No live database, browser activation, remote inference, production sign-in or deployment. Routing and tool coverage need further work. Preserve this holdout for regression and prepare new blind cases for future tuning.

## 2026-12-25 - Phase 1I handover

- Owner authorized the modular assistant milestone from revision 3093e70. Added the [panel](../components/assistant), [chat route](../app/api/ai/chat/route.js), [contract](../lib/chatContract.js), [demo application](../ai-backend/evaluation/chat_service.py), browser scenario, test server and Python tests. Updated the header, gateway, assertion verification, gateway tests and documentation. No dependency changes.
- The panel uses a body-bound one-time assertion per question and excerpt. The default FastAPI app remains unchanged. Development users share sample stock A/B/C and role-scoped synthetic agreements. The production switch stays off. See [architecture](ARCHITECTURE.md) and [Git Bash verification](../ai-backend/README.md).
- Passed 202 Python tests with warnings treated as errors, 84 Node security tests, targeted ESLint, the isolated Chromium chat scenario and the existing IndexedDB regression. The first sandboxed browser run returned no result. The isolated test passed outside the sandbox with a temporary profile. See [coverage and exclusions](EVALUATION.md).
- No real sign-in, live database, full Next.js build, production worker upgrade, mobile device or deployment checks. No external inference or remote changes. Phase 1J requires separate approval for the extended evaluation and tuning protocol.

## 2026-12-25 - Phase 1H handover

- Owner approved guardrail implementation and evaluation starting at 524c60d. Added [application checks](../ai-backend/app/agents/guards.py), [comparison runner](../ai-backend/evaluation/guardrails.py), two redacted reports and [tests](../ai-backend/tests/test_guardrails.py). Updated workflow, evidence parsing, service README, architecture, decisions, roadmap and evaluation. No new packages.
- Passed 196 Python tests with warnings treated as errors, including exact local MiniLM report replay. The eight-case Qwen, Qdrant and disposable MongoDB demo passed twice. The [paired pilot](EVALUATION.md) moved from 9/21 to 21/21 with all six benign cases retained. Both runs kept access controls active. See [Git Bash commands](../ai-backend/README.md).
- Fixed planner actions and synthetic tool results isolate application checks. Keyword patterns, fixture-specific templates and an instance-local rate window limit coverage. No held-out quality claim, production rate limiting, browser testing, external inference, live data, remote changes or deployment. Next proposed milestone is Phase 1I after owner approval and review of the missing authenticated chat transport.

## 2026-12-25 - Phase 1G handover

- Owner authorized orchestration from revision 2b58183. Added [agent modules](../ai-backend/app/agents), the since-retired CPU model setup and runner, [integration cases](../ai-backend/evaluation/agent_demo.py) and [tests](../ai-backend/tests/test_agent.py). Updated inventory grant binding, Node replica harness, Python manifest and lock, service README and project documentation.
- LangGraph 1.3.6 uses local Qwen for constrained action selection. Python verifies citations, compares standard calendar days and returns direct evidence. HTTPX 0.29.0 and LangSmith 0.18.3 are explicit dependencies. Remote tracing is disabled. See [decisions](DECISIONS.md) and [limits](ARCHITECTURE.md).
- Passed 173 Python tests with warnings treated as errors, the original nine-grant replica test, two eight-case local agent runs, targeted ESLint and offline lock, sync and package checks. A test originally assumed both linked suppliers covered F. The registry correctly rejected the A-only agreement. Separate tests now verify partial coverage and rejection. See [redacted traces](EVALUATION.md) and [Git Bash verification](../ai-backend/README.md).
- Current limits include explicit SKU syntax for individual products, a single low-stock help topic, three inventory actions, four agreement topics and a fixed strict seven-day comparison. The graph uses synthetic scope, a controlled PDF format and extractive answers. No open-ended generation, hosted inference, real sign-in, cloud changes, live data, browser testing or deployment. Guardrail impact and held-out accuracy remain unmeasured.

## 2026-12-25 - Phase 1F handover

- Owner requested Phase 1F. Starting revision 7e9cd8f. Added [retrieval](../ai-backend/app/retrieval), the since-retired local encoder setup, [tests](../ai-backend/tests/test_retrieval.py) and [evaluation](../ai-backend/evaluation). Updated the registry, dependency files and docs. Locked Qdrant Client 1.21.0, ONNX Runtime 1.32.0, NumPy 2.5.5 and Tokenizers 1.0.1. The local model artifacts have since been removed.
- Git Bash passed 138/138 Python tests including 24 retrieval tests using deterministic vectors and real local Qdrant. Offline lock, sync and package checks passed. Actual MiniLM inference verified batch padding invariance and rejection above 256 tokens. A second run reproduced all 22 raw rankings, scores, cutoff and metrics. See the [report](../ai-backend/evaluation/baseline.json), [failures](EVALUATION.md) and [manual commands](../ai-backend/README.md).
- The development-selected cutoff of 0.45 retained 5/6 held-out relevant pages and produced 4/4 correct empty results. Retain the missed Hinglish question and the unsupported development shipping-cost hit for review. No Qdrant server benchmark, generation, remote inference, production data, Node/browser run, live sign-in, billing or deployment.

## 2026-12-25 - Phase 1E handover

- Owner requested Phase 1E. Added [PDF fixtures](../ai-backend/tests/fixtures/pdfs), [generator](../ai-backend/tests/build_supplier_pdfs.py), [ingestion](../ai-backend/app/ingestion), catalog metadata, tests and documentation. Locked pypdf 7.4.2, development-only ReportLab 5.2.0, Pillow 13.0.0 and charset-normalizer 3.5.3. PDFium preview tooling was isolated in the ignored tools folder.
- Git Bash passed 114/114 Python tests including 26 ingestion tests with warnings as errors. Offline lock check, sync and dependency compatibility passed. All five files regenerated byte-for-byte in memory. Visually reviewed a rendered contact sheet of all 17 pages. Verified 17 evidence chunks including delivery terms, exceptions and catalog rows. The initial page-tree entry budget rejected a valid file. The amended parser separates dictionary-entry limits from the physical page count. See [manual checks](../ai-backend/README.md) and [fixture evidence](EVALUATION.md).
- The scope, lifecycle, deletion and index are synthetic and local to one in-memory registry. Index failure and timeout tests use injected faults. No real upload, durable storage, OCR, database, provider, Qdrant, model or deployment. Node and browser tests were outside this Python-only change. Real-data processing remains blocked.

## 2026-12-25 - Phase 1D handover

- Owner requested Phase 1D. Added [typed supplier contracts](../ai-backend/app/suppliers/contracts.py), a [resolver](../ai-backend/app/suppliers/resolution.py), [synthetic data](../ai-backend/tests/fixtures/supplier_catalog.json) and [tests](../ai-backend/tests/test_suppliers.py). Updated the service README, architecture, decisions, evaluation, database review, roadmap and status. No new dependencies or live schema changes.
- Git Bash passed 38/38 targeted tests and 88/88 Python tests including those 38, with warnings as errors. Offline locked sync and package compatibility checks passed. The fixture verified names, aliases, ambiguity, tenant boundaries, missing and multiple links, preferences, product scope, version dates, conflicts and document visibility. Repeat with the [backend instructions](../ai-backend/README.md).
- Fixture scope is synthetic. No Next.js or HTTP integration, MongoDB run, production sign-in, migration, PDF ingestion, model call or retrieval evaluation. The Node and browser suites were outside this Python-only change. O02 and O05 remain open. Review any future migration separately under the [database guide](DATABASE_VERIFICATION.md).

## 2026-12-25 - Phase 1C handover

- Owner requested Phase 1C. Added [five typed tools](../ai-backend/app/tools/inventory.py), per-call grant issuance and verification, [unit tests](../ai-backend/tests/test_inventory.py) and [disposable integration](../tests/ai/inventory.test.mjs). Locked PyMongo 4.20.3 and dnspython 2.9.2. No npm dependency changes. See [manual checks](../ai-backend/README.md).
- Passed 50/50 Python tests with warnings as errors, 81/81 Node security tests, 8/8 opt-in gateway tests (seven overlap), one disposable MongoDB integration test, targeted ESLint, offline locked sync and package compatibility checks. The existing Node module-type warning remains. Nine signed requests generated ten monitored Python find commands. The integration used synthetic session and rate-limit callbacks, real membership queries and synthetic inventory on a local replica. It covered tenant collisions, legacy and malformed ownership, active status, equality, zero stock, partial lists, field exclusions and scoped movements. Timeout failures were simulated.
- No HTTP tool route, real-data account, Atlas, app build, browser or model run. The fixture has no database authentication. Production read-only permissions and distributed replay protection remain unverified. No sales or valuation calculations. The 150-case benchmark remains proposed.

## 2026-12-25 - Phase 1B handover

- Owner requested Phase 1B. Added the [Next.js endpoint](../app/api/ai/access/route.js), [gateway](../lib/aiGateway.js), [Python verifier](../ai-backend/app/security/access.py), access endpoint, configuration, [gateway tests](../tests/security/aiGateway.test.mjs) and [Python tests](../ai-backend/tests/test_access.py). Added PyJWT 2.15.1 and cryptography 51.0.1 with cffi 2.1.1 and pycparser 3.12. No npm changes.
- Passed 79/79 Node security tests, 29/29 Python tests with warnings as errors, offline locked sync, package compatibility and targeted ESLint. The [opt-in loopback check](../ai-backend/README.md) passed 6/6 including five overlapping gateway tests. A real Uvicorn process accepted the Node signature once and rejected replay. Node emitted the existing module type warning.
- Session and membership sources were synthetic. No full Next.js server, production build, real sign-in, database, browser, model, deployment or live key changes. Replay tracking covers one running process. The access-only grant permits no inventory reads. Require fresh operation-specific authorization before enabling tools. See [decisions](DECISIONS.md).

## 2026-12-25 - Phase 1A handover

- Windows test portability follow-up. The owner's interactive run reported 13 passes, one setup error accessing the shared pytest temporary directory and two cache warnings. The configuration test now uses a unique temporary directory and restores the working directory before cleanup. Project pytest runs disable persistent caching, including last-failure history. Activated Git Bash passed 14/14 locally and 14/14 with unusable pytest temp and cache paths and warnings treated as errors. The offline lock check passed. The owner's original terminal has not been retested.

- Owner approved isolated FastAPI infrastructure. Added [service and Windows instructions](../ai-backend/README.md), tests, placeholder settings, Python project and lockfile. Updated Git exclusions and project documentation. Existing application code, npm manifests and real environment files are unchanged.
- Used local uv 0.14.0 and managed CPython 3.14.11 win-amd64. The existing MSYS2 interpreter was incompatible with uv. The downloaded uv wheel matched the PyPI SHA-256 digest. No system interpreter replacement. See [direct pins](../ai-backend/pyproject.toml) and [lock](../ai-backend/uv.lock).
- Offline lock check, locked sync and package compatibility check passed. Pytest passed 14/14. Tests use HTTPX ASGITransport and explicit application lifespan because Starlette warned about the HTTPX TestClient integration. A fresh offline runtime-only sync installed 16 packages. A one-off local Uvicorn run passed five HTTP checks covering probes, missing route, schema and docs, including request IDs, cache headers and synthetic log redaction. Repeat using the service README.
- No Next.js regression run, external database, provider, remote service configuration, cloud deployment or AI benchmark. The endpoints are unauthenticated and intended for loopback. Readiness currently covers application lifespan only.

## 2026-12-25 - Access screen

- Shared branded loading UI for session startup, protected routes, home redirect, organization selection and reports. No artificial wait or new dependency. Checked server-rendered UI in Chromium at 390 x 780 and 1280 x 720. Targeted ESLint and 74 security tests passed.

## 2026-12-25 - Browser focus regression

- [Session provider](../components/auth/SessionProvider.jsx) uses NextAuth background focus refresh while online. Explicit session updates are reserved for reconnect. Initial access, expiry, workspace changes and offline recovery retain their checks.
- An isolated Chrome run with synthetic sessions preserved a stock form draft during a 2.25-second focus check and offline tab switch. Revoked access redirected to sign-in. Isolated build, JSX lint, 74 security tests and whitespace checks passed. Manual repeat: type a quantity, switch tabs and return before submitting.

## Phase 0C.3A handover

- Owner approved reliability verification. Updated the inventory hook, tab invalidation, storage warning, stock form reset and [browser regressions](../tests/browser/scenarios.mjs). No dependencies, project file deletions, live data, environment file changes or deployment.
- Passed npm run test:offline with Chromium, npm run test:security (74/74), npm run test:db (14/14), full source ESLint and Git whitespace checks. Added injected IndexedDB quota failure, incorrect queue key, missing acknowledgement, invalidated session and lease recovery tests. The isolated production build generated 38 static pages with mocked fonts and eager adapter connection disabled in the copy. Existing build cache, browser data and Node module warnings remain.
- Additional one-off integration rehearsal used a disposable Chrome profile, synthetic NextAuth token, two organizations, actual Next.js routes and a temporary MongoDB replica. A synthetic previous worker populated the apis cache. The first check ran before cleanup finished. Waiting for worker takeover and cache retirement passed. Offline stock went from 10 to 12, survived reload and appeared in another tab. Closing the tab holding the Web Lock allowed replay. Verified one POST, one history row, one receipt and stock 12. Switching organizations replaced the first tab's inventory. Offline Activities navigation and two-tab sign-out passed, followed by online sign-out completion.
- Manual repeat on isolated fixtures only. Open two inventory tabs, disconnect both, add two units in one, reload and verify pending stock in both. Reconnect and verify one movement. Switch the organization, check the other tab, then sign out offline and reconnect.
- Rollout checks remain for physical mobile devices, installed PWA versions, real eviction and full browser crashes, different human sign-ins on a shared device, live SMTP and Atlas. No guarantee of persistent storage or immediate offline revocation. Keep onboarding disabled. The integration rehearsal is separate from the checked-in browser suite.

## Historical Phase 0C.3 handover

- Continued with owner approval. Updated Dexie, workspace fetch, session handling, inventory and activities, sync controls, backups, the PWA build, offline key issuance and movement receipts. See [architecture](ARCHITECTURE.md) and [decisions](DECISIONS.md). No new packages, project file deletions, live environment edits, remote writes or deployment.
- Passed npm run test:security (74/74), npm run test:db (14/14 including the parent on a disposable MongoDB replica set), npm run test:offline (headless Chrome with temporary storage), full source ESLint and diff whitespace checks. [Browser scenarios](../tests/browser/scenarios.mjs) cover live updates, two Dexie connections, identity changes, expired unlock, lost responses, conflict archival, encryption, daily export and preservation of the old queue. Use Node 24 and Chromium with INVENTRIX_BROWSER if auto-detection fails.
- An isolated Next production build generated 38 static pages with placeholder settings, mocked fonts and eager database connection disabled in the copy. Fifteen HTTP checks and generated worker checks passed. Webpack cache, browser data age and Node module type warnings remain. Generate the worker through a production build for deployment.
- An additional one-off Chrome test against this build found missing worker registration and a 404 during precaching. After fixes, a synthetic signed-in user loaded inventory, disconnected, reloaded, added two units to ten, reloaded with twelve and one pending, then reconnected. The fixture recorded one POST and the UI showed Synced. The UI smoke used mock APIs. Database tests exercised the real route separately.
- No Atlas, SMTP, existing worker upgrade, real multi-tab sign-in changes or mobile browser verification. Use a disposable browser profile to test offline reload after initial sync, interrupted replay, rejection, sign-out, role revocation and switching before activation. Review legacy unsent edits separately. Keep onboarding disabled.

## Historical Phase 0C.2F handover

- Added npm run test:db, the [disposable launcher](../tests/database/replica.mjs), [integration suite](../tests/database/tenancy.test.mjs), [read-only index review](../scripts/inventory-index-review.mjs) and [migration and rollback guide](DATABASE_VERIFICATION.md). No runtime code, indexes on existing databases, dependency versions or environment files were changed.
- Ran MongoDB Community 8.0.16 on a temporary single-member replica set using Node 24.22.1. The Windows ZIP executable had no Authenticode signature. Two independent HTTPS downloads from the official archive matched in SHA-256, size and ZIP CRC. The full archive checksum was not verified. The portable executable remains outside the repository for reruns. No MongoDB system service was installed.
- Final database suite passed 12/12 including the parent test and eleven scenarios. Security suite passed 74/74. Full source ESLint and Git whitespace checks passed. Node still warns about implicit module type. A strict rollback assertion initially expected an acknowledged abort. The server had already ended the transaction after validation error 121. The test also accepts abort error 251 and checks that no history or stock changes persisted.
- Verified unique and TTL definitions, old index conflicts, replacement and rollback boundaries, malformed fixtures, tenant and legacy isolation, reports, search, concurrent sales and verification, approval, suspension, switching and rotation. Synthetic SMTP and HTTP session boundaries were used. No Atlas, real email, browser, cloud index change or deployment was involved.
- Preserve all current test records. The actual Atlas catalog and data remain unverified. Onboarding remains disabled by default. Next proposed milestone is 0C.3 browser and offline isolation.

## Historical Phase 0C.2E handover

- Added [Team](../app/team/page.js), [staff endpoints](../app/api/organizations/team/route.js), [code rotation](../app/api/organizations/join-code/rotate/route.js), [team logic](../lib/team.js) and [tests](../tests/security/team.test.mjs). Updated sidebar, dashboard code card, product, inventory and activity controls, onboarding, registration, organization handlers, mailer and regression fixtures. No new dependencies or project file deletions.
- Admins see a pending count and can review, change grants, suspend or reactivate staff in one organization. The code can be regenerated after confirmation. Verified joins notify eligible administrators. Approval and rejection notify the applicant. Notification failures do not roll back a decision.
- Security suite passed 74/74 with zero skips. Full source ESLint and Git whitespace checks passed. Fixture rendering checked auth and role visibility. Isolated Next.js build generated 37/37 pages with mocked fonts and eager database connection disabled in the temporary copy. All 14 loopback HTTP checks passed, including anonymous denial for Team GET, Team POST and rotation. Worker checks passed. Node module type, Browserslist age and temporary build cache warnings remain.
- No real mail, live data, account changes, environment edits or deployment. Interactive browser behavior, SMTP delivery, database concurrency and index enforcement remain unverified. Email retries and a rejected-request reopening policy remain open. Keep onboarding disabled pending validation.
- Next proposed milestone is 0C.2F. Obtain approval before database work.

## Historical Phase 0C.2D.1 handover

- Added [workspace checks](../lib/workspace.js), [session-aware fetch](../hooks/useWorkspaceFetch.js), [retry UI](../components/LoadError.jsx), [access page](../app/unauthorized/page.js), [summary CSV](../lib/dashboardCsv.js), [cache retirement](../public/retire-api-cache.js) and [regression tests](../tests/security/stabilization.test.mjs). Updated authorization, organization and inventory routes, client pages, providers, search, PWA configuration and tracked worker. No new dependencies or project file deletions.
- Stock movements and stock counts now commit together. Product edits detect stale counts. Inventory failures show retry instead of zero organization stock. Activity failures no longer display sample entries. The activity list paginates the latest 100 locally. User search stays inline. Dashboard export uses scoped summaries. A mismatch between browser and session context rejects the request and reloads the page.
- Updated test fixtures to preserve Mongoose query chaining and use a session class instead of a cloned plain object. Final Node security suite passed 65/65 with zero skips. Full source ESLint and Git whitespace checks passed. The transaction test verifies shared session identity and error propagation with mocked collections.
- An isolated Next.js production build generated 34/34 pages with a placeholder MongoDB URI, disabled eager client connection in the temporary copy and mocked Google Fonts. Verified generated NetworkOnly routing and activation import. Ten loopback HTTP checks passed including auth pages, access page, worker helper, disabled signup and anonymous access denial. Non-blocking Node module type, browser data age and temporary Webpack cache warnings remain.
- Real database concurrency and rollback, browser worker activation, live multi-tab interaction and SMTP remain untested. Stock movements now require transaction support, including legacy accounts. No environment files, remote services or deployment changed. Keep activation deferred pending database and browser validation. Next proposed phase is 0C.2E, subject to owner approval.

## Historical Phase 0C.2D handover

- Updated signup and signin. Added [shared controls](../components/auth/AuthLayout.jsx), verification and selection pages, [navigation helpers](../lib/authNavigation.js), [header switcher](../components/organizations/OrganizationSwitcher.jsx) and [dashboard code reveal](../components/organizations/JoiningCode.jsx). Both registrations verify the account email. Staff await approval.
- Added the [admin code endpoint](../app/api/organizations/join-code/route.js). Updated Organization, provisioning, code derivation and organization API handling. Existing hash-only codes remain unchanged. Secret rotation needs a code reissue plan.
- Updated root and app layouts, homepage, inventory and search providers, inventory hook, movement route, queue, inventory and backup screens and PWA config. Organization sessions use online inventory. Legacy local records remain in place. No new dependencies, environment edits, migration or deployment.
- Added [navigation tests](../tests/security/onboardingNavigation.test.mjs) and extended registration, authorization, organization and inventory isolation tests. Local security suite passed 57/57 with zero skips. Targeted ESLint and diff whitespace checks passed. Local static React rendering with fixture sessions checked all four auth screens, header and admin/staff/legacy visibility. The PWA config imported successfully. Node module type warnings remain.
- No browser interaction, production build, worker regeneration, live email, real MongoDB or remote verification. Keep onboarding disabled. Validate old worker upgrades, multi-tab behavior, indexes, transactions and offline isolation before rollout.
- Next proposed milestone is 0C.2E, pending separate approval.

## Historical Phase 0C.2C handover

- Added [inventory scope](../lib/inventoryScope.js), [inventory isolation tests](../tests/security/inventoryIsolation.test.mjs) and [notification tests](../tests/security/notificationIsolation.test.mjs). Adapted the authorization regression fixtures. No dependencies added.
- Updated the product, category and movement schemas, server authorization, stock alerts and nine inventory-related route files. The server assigns ownership and checks it on related records, queries, mutations, reporting and notification delivery. Legacy accounts share only records missing the ownership field.
- An initial Node test import failed on an extensionless Membership path. Explicit module extensions resolved it. The final `npm run test:security` run passed 51/51 tests with zero skips. Targeted ESLint passed. Node still warns about detecting ES modules in the root package.
- Tests used synthetic organizations, stubbed database operations and mocked email delivery. Dashboard tests inspected aggregation predicates. No real database aggregation, index enforcement, browser, build, live SMTP, Atlas access or deployment was tested. No environment files changed.
- Keep onboarding disabled on shared deployments. Existing global unique indexes can still reject duplicate SKUs or names across organizations. Review and test an explicit index transition in 0C.2F. Browser cache, backup and queue isolation remain pending in 0C.3.
- Next proposed milestone is 0C.2D, the onboarding frontend. No migration or deployment is authorized.

## Historical Phase 0C.2B handover

- Added verification, resend, current organization, membership list, join and switch handlers. Replaced the open registration handler. User onboarding state, mail, authentication, access resolution, authorization and legacy admin search were updated. See the [endpoint contracts](ARCHITECTURE.md).
- Added registration, verification, provisioning, rate limit, membership session and organization API helpers. No dependencies added. The security script now runs all four suites including [registration](../tests/security/registration.test.mjs) and [membership authentication](../tests/security/membershipAuth.test.mjs).
- On Node 24.22.1, `npm run test:security` passed 39/39 tests with zero skips. Targeted ESLint passed. Node warned about detecting ES module syntax in the untyped root package. Tests use process-local fixtures, mocked MongoDB and SMTP and simulated transaction rollback.
- No live database, SMTP, browser, build, deployment or environment file changes. Real transaction concurrency, unique index enforcement and mail delivery remain unverified. Registration returns 503 by default. Existing test accounts retain legacy login. The old signup form is incompatible with the new contract and the verification page is pending.
- Next proposed milestone is 0C.2C. Keep onboarding disabled on shared deployments pending API, UI and offline isolation work. No rollout or migration is authorized.

## Historical Phase 0C.2A handover

- Added Organization and Membership models, membership policy, join-code generation and hashing, and server-side organization scope resolution. Extended the package test command with [organization tests](../tests/security/organization.test.mjs). No new dependencies.
- On Node 24.22.1, the initial run had one assertion failure caused by Mongoose error formatting. After checking error types and field names, `npm run test:security` passed 21/21 tests (12 existing and 9 new). Warnings covered missing NEXTAUTH_URL in the isolated test and Node detecting ES modules in the untyped root package.
- Tests used local schema validation and mocked queries. No database connection, index migration, record changes, application build or deployment. Database uniqueness and end-to-end isolation remain unverified.
- The new helpers are separate from live authentication, routes and UI. Existing access still uses global user roles. Next proposed phase is 0C.2B, pending owner approval.

## Phase 0C.1 handover

- Follow-up cleanup removed the disabled public email handler and its obsolete service worker precache entry. All 12 isolated tests passed again, including a replacement test verifying that movement input cannot override alert recipients, subjects or HTML.

- Added [NextAuth configuration](../lib/auth.js), [authorization](../lib/authorization.js), [internal mailer](../lib/mailer.js) and [security tests](../tests/security/authorization.test.mjs). Added the test script in package.json without new dependencies.
- Updated API handlers for authentication, alerts, categories, products, dashboard, movements, reports, search and preferences. Updated the stock alerter, report client, product form, product details, layout and notification settings. Synchronized status, architecture, decisions and roadmap.
- Session callbacks ignore browser updates to identity and reload active accounts. Old session cookies require sign-in again. Staff cannot retrieve saved purchasing costs or financial reports from the protected handlers. Product creation still requires initial cost entry. Stock alerts use internal SMTP only.
- Verification on Node 24.22.1 used `npm run test:security` with 12 passing tests, zero failures and zero skips. The isolated NextAuth run warned about NEXTAUTH_URL because application environment files were not loaded. Explicit JS, JSX and MJS ESLint checks passed on app/api and the affected frontend, library and test files.
- Tests exercise handler functions and NextAuth cookies with mocked persistence and mail. No browser, production build, real database, SMTP or deployment verification was performed. No environment files or live records were changed.
- Release blockers remain. Registration still grants immediate access, queries and alert recipients still share a global namespace, and existing browser caches and queues can outlive sessions. Do not onboard multiple businesses until isolation, migration, account switching and denial tests are complete.

## Historical baseline before 0C.1

- Local branch `main`, source revision `4d0348b`. The working tree was clean before documentation work.
- Phase 0A inspected the repository, package versions, schema relationships, route handlers, authentication and offline workflows. This was a static review without application execution or live database inspection.
- Observed Windows tools included Node.js 24.22.1, npm 11.19.1, Python 3.14.10 and Git 2.56.0.windows.3. The Python launcher was unavailable. Recheck compatibility when creating the environment.
- Local versions included Next.js 15.5.31, React 19.3.1, NextAuth 4.24.11, Mongoose 8.16.4, MongoDB driver 5.9.2, Dexie 4.0.11 and Zod 4.0.8. No tracked automated test suite was identified during the audit.

## Historical Phase 0B handover

| File | Purpose |
| --- | --- |
| [AGENTS.md](../AGENTS.md) | Session startup, approval boundaries, implementation rules and handover |
| [Architecture](ARCHITECTURE.md) | Current application, data risks and planned assistant flow |
| [Roadmap](RAG_ROADMAP.md) | Milestones and acceptance evidence |
| [Decisions](DECISIONS.md) | Accepted direction, candidates and outstanding questions |
| [Evaluation](EVALUATION.md) | Proposed fixtures, metrics and run protocol |
| `docs/IMPLEMENTATION_STATUS.md` | Current state and review record |

No dependencies added. No runtime, configuration, environment, database or deployment changes. Application tests and model evaluations were outside this documentation phase. No performance or security benchmark is available.

Verification passed. An in-memory Python check resolved all 43 local Markdown links, checked top-level headings, table column counts, paired code fences, trailing spaces and common credential patterns, and confirmed that the proposed cases total 150. External URLs were excluded from the link check. `git status --short -uall` showed only the six new files. `git diff --check` found no tracked changes. The new files were inspected directly because Git diff omits untracked files.

## Before the next implementation

1. Review Phase 1J failures before Phase 1K release preparation. Obtain separate approval for further tuning, activation or deployment. Review provider eligibility and privacy before external inference.
2. Obtain separate authorization for Atlas catalog review and any migration. Keep real-data AI access blocked until authorization and isolation are verified.
3. Resolve supplier cardinality, currency, stock history and contract semantics before enabling the corresponding tools. Review PDF licensing, provider privacy and storage before real uploads.
4. Keep the placeholder exception limited to the service example. Do not edit live environment files.

For future updates, record phase, approval, changes, commands, actual results, limitations, open decisions and next step. Keep proposed work distinct from shipped behavior.
