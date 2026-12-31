# Phase 4 | Offline financial reports

## X3 coverage clarification

Only a completed stream establishes full coverage at its timestamp. Acknowledged movements are deduplicated by ID and pending changes stay separate. If a refresh fails after reconciliation, current JSON explicitly reports incomplete coverage and requires confirmation. Activity CSV requires a complete local history and online permission verification. The daily backup retains its own timestamp. At the row ceiling, further acknowledged movement history must be obtained from the server. No partial window is promoted to a complete report. A blocked queue never contributes a partial stock projection to financial reports.

## Report reconciliation

An administrator sees two time horizons on one screen. Inventory reflects the latest usable stock projection. Sales describe the saved server window. Their refreshes can finish at different times.

~~~mermaid
flowchart TD
    A[Authorized report request] --> B[Read products and 30 days of movements in one snapshot]
    B --> C[Calculate confirmed report]
    C --> D[Save encrypted admin snapshot]
    D --> E[Read saved report offline]
    E --> H{Complete inventory and all pending edits applied without issues?}
    I[Local inventory projection] --> H
    H -->|Yes, with pending edits| P[Replace stock values and charts only]
    H -->|No pending edits or unsafe projection| K[Keep saved report values]
    P --> S[Preserve confirmed window, sales and ratios]
    K --> S
~~~

[The reports API](../app/api/reports/route.js) uses a half-open interval ending at request time. [financialReport](../lib/financialReport.js) uses unit prices and costs recorded on sales, including sales of subsequently archived products. Missing evidence can leave figures unavailable. Returns count physical units without inferring a refund.

**Example** · A pending sale reduces four scanners to three. With a complete projection, [withPendingStock](../lib/financialReport.js) recomputes selling value, inventory cost, potential profit, stock counts and related charts. It cannot add revenue or COGS to the saved window. A blocked queue leaves the saved figures intact.

On reconnect, [useInventory](../hooks/useInventory.js) attempts ordered replay and requests a fresh report independently, including after a failed sync attempt. A fresh report alone cannot confirm that every queued movement was accepted. [ReportsClient](../app/reports/ReportsClient.jsx) exposes stale, offline and provisional states. See [movement reconciliation](ARCHITECTURE.md#movement-commit-and-replay) for acknowledgement and conflict handling.

**Local acceptance passed** on isolated fixtures starting from 2e2d4bd. Phase 3D stays closed. Phase 3E was pending at acceptance. No deployment or live database verification.

## 4A | Audit and accuracy

The Reports API already enforces admin access and organization scope in a MongoDB snapshot transaction. All four charts, the low-stock list and KPIs used real data. No dummy trends or report-specific exports or interactive date filters were found. The rolling 30-day interval includes the start and excludes the end.

Active stock uses selling price and unit cost separately. Potential profit is their valuation difference. Realized gross profit uses recorded sale prices less recorded costs, including sales of subsequently archived products. Purchases, transfers and adjustments affect stock. Returns restore units without assuming refunds. Missing cost, price or currency evidence leaves unsupported sales metrics unavailable. Opening ledger checks still gate turnover and GMROI.

Fixed floating-point margin classification at exact boundaries using integer minor units. Added explicit no-sales, missing evidence, empty chart and low-stock states.

## 4B | Offline behavior and safeguards

An admin's online inventory refresh triggers a separate authorized report request. The encrypted Dexie snapshot preserves the server cutoff. The same unlocked tab can reload the precached shell offline after successful synchronization. A missing snapshot prompts online synchronization. Pending movements affect provisional stock KPIs, product charts and low-stock rows only when the complete inventory projection includes every pending edit. Historical sales and ratios remain confirmed as of the displayed cutoff. Queue entries lack authoritative sale-time pricing.

Existing FIFO replay, acknowledgements and conflict review remain in charge. Reconnection revalidates access and refreshes the report. A blocked queue suppresses provisional changes. Admin-only snapshot methods, separate role keys, user and organization labels, session expiry, workspace invalidation and sign-out locking protect access. API requests remain network-only. Offline revocation waits for reconnect or session expiry. An unlocked tab requires a trusted device.

## Files and dependencies

- app/reports/ReportsClient.jsx and lib/financialReport.js implement presentation, precision and stock projection.
- hooks/useInventory.js and lib/db.js refresh and encrypt reports. context/InventoryProvider.js and next.config.mjs enable offline navigation and reload.
- app/LandingPage.jsx and app/OfflineShowcase.jsx clarify connectivity. Existing metadata and structured data required no changes.
- tests/security/reporting.test.mjs, tests/browser/scenarios.mjs and tests/browser/reports.mjs cover the changes.
- docs/ARCHITECTURE.md, docs/IMPLEMENTATION_STATUS.md and docs/SEARCH_CONSOLE.md record current behavior and owner verification.

No new dependencies, schema migration, environment file changes or MIRA changes.

## 4C | Evidence and limits

- 14 reporting and stabilization Node tests passed, including exact margin boundaries, missing history, empty data, pending stock, reconciliation, time boundaries and existing CSV checks.
- Chromium IndexedDB regression passed with encrypted report reopen, older response protection, role and owner isolation, expiry, logout invalidation and queue recovery.
- Production Chromium with synthetic sessions and intercepted APIs passed online charts, offline page reload, dark 390 px and light 1280 px chart presence and horizontal fit. Stock value moved from 70 confirmed to 100 provisional. One accepted purchase and one conflict reconciled to 80. Staff access was denied and the offline lock cleared tab credentials.
- Isolated Next production build generated 48 pages. The initial sandbox blocked font downloads. The successful retry reported expected unavailable loopback MongoDB fixture warnings and outdated Browserslist data. Chromium also required a sandbox retry. Targeted ESLint including JSX and the production SEO suite passed.
- Browser checks cover layout and chart presence, without pixel comparison. No live accounts, real MongoDB transactions, physical devices, full historical evaluations or external indexing checks. Each visible admin synchronization adds a report read. Inventory and report queries have separate cutoffs.

## Owner verification

1. Use an isolated admin workspace and wait for a successful report sync. Record the cutoff, sales and stock.
2. Disconnect, reload Reports in the same tab and queue a stock change. Confirm provisional stock and unchanged sales.
3. Reconnect and verify the movement appears once. Check another workspace, staff access and offline sign-out.

Suggested commit `feat(reports): support encrypted offline reports and provisional stock valuations`.

## Phase 4D | Backup, export and search reliability

Phase 4D builds on the uncommitted Phase 4A–4C work. No change to financial calculations, encryption, MIRA, production data, credentials or dependencies.

### 4D.1 | Downloads

| Action | Contract and evidence |
| --- | --- |
| Backup settings, current JSON | Latest decrypted owner snapshot. Active products and historical movements, including separate pending and reviewed edits when queue access is available. Tested online and offline. |
| Backup settings, daily JSON | Last successful daily copy. Excludes queued edits. Tested offline. |
| Dashboard CSV | Online server summary with scoped counts, category totals, 10 latest movements, 10 lowest stocks and five top valuations. Confirmed 1,050 active products and INR 75,337.50 selling valuation. |
| Activities CSV | Online permission check, then all confirmed matching rows across pages. Verified full and single-row filtered files. Eleven columns retain signed change and adjustment target. Notes are searchable and included in JSON, outside the CSV contract. |

These JSON files are readable exports. No import or system restore action exists. Product archive restoration is separate. The recruiter demo's sample agreement PDF is an asset download outside inventory exports and was left untouched. Reports has no export button.

Existing AES-GCM snapshots, scope checks and formula-safe CSV serialization were retained. Raw JSON could carry movement request metadata. Added a file field allowlist, owner checks and staff cost redaction. Clarified coverage and download messages. Fixed UTC versus IST date boundaries and excluded optimistic movements from confirmed CSV. A rapid double click reproduced duplicate Dashboard requests. Added synchronous request guards and cancellation on unmount to all three screens.

### 4D.2 | Search inventory

| Surface | Contract, changes and verification |
| --- | --- |
| Products | Full cached catalog before pagination. Trimmed name and SKU matching, category text and selector, cached category choices and selected-result routing. Checked duplicate names, literal punctuation, Unicode, clear and no-match states. |
| Inventory | Trimmed name and SKU matching over local inventory. Verified offline partial SKU and result count. |
| Recent activities | Filter before pagination. Product, SKU, actor and reference, plus type and notes. Verified reference, notes, SKU, offline lookup and an IST date filter combined with CSV export. |
| Categories | Management page has no standalone search box. Verified the list and active category name lookup through workspace search. No description search added. |
| Shared navbar | Online scoped products, categories and admin-only approved users. Retained 300 ms debounce. Cleared obsolete results, guarded late responses, added arrow navigation and Enter selection. Product and category links now apply their destination filters. User results remain inline. |
| Dedicated search | The query URL used to require a second click. It now opens the same search dialog for a valid query. Verified mobile category selection at 390 px with dark theme. |
| APIs | Both /api/search and /api/products retain literal escaping and organization scope. Trimmed queries and bounded inputs. Workspace lookup excludes archived products and staff directory results. The separate products API supports description search and explicit archive status. |

The workspace modal requires connectivity. Local search uses the existing inventory projection and freshness indicators. No offline category-management or directory cache was introduced.

### Verification and handover

The browser harness starts a disposable local MongoDB replica. It uses real snapshot, dashboard, category, report and search handlers with synthetic session, membership-response and offline-key boundaries. No live accounts or external database. The fixture includes 1,050 products, 1,050 movements, a second tenant and an archived product. Current and daily JSON were compared by record ID, linked product, prices, stock, timestamps and movement fields. Checked filenames, MIME types, UTF-8 BOM, escaped quotes, commas, Unicode and a multiline formula-like reference. Python parsed both CSV files. LibreOffice Calc opened both. Converted workbooks contained no formula cells and Activities retained 1,051 rows including its header.

Affected files include app/settings/backup/page.js, app/dashboard/page.js, app/activities/page.js, lib/inventoryExport.js, app/products/page.js, app/inventory/page.js, app/search/page.js, components/Layout/WorkspaceSearch.jsx, context/SearchContext.js, app/api/products/route.js, app/api/search/route.js, tests/browser/reliability.mjs, tests/security/inventoryExport.test.mjs and the Phase 4 and implementation status documents.

### Results and remaining limits

- 26 focused Node tests passed for export scope, financial and CSV rules, refresh, dashboard, navigation and product displays. The existing disposable MongoDB tenancy suite passed all 22 tests, including workspace switching, role changes, scoped search and history.
- Isolated Next production build generated 48 pages. Expected unavailable loopback database messages and the existing Browserslist warning appeared. Targeted ESLint and Git whitespace checks passed.
- Chromium exercised repeated clicks, offline JSON, staff cost redaction, export permission denial and scoped results. Two immediate Dashboard clicks issued one request after the fix. A combined IST start date and notes query produced one correct activity row. Product pagination, clearing a filter, delayed response suppression, Ctrl+K, simulated Meta+K, ArrowDown, Enter, Escape, focus restoration, mobile trigger and category navigation passed. Three rapid queries issued one request. Offline global search explained connectivity.
- No native macOS, physical device or Excel run. No exhaustive per-route shortcut matrix, 20,000-record limit test, simultaneous live workspace switch during a download, or fresh browser expiry and sign-out sequence in 4D. The Phase 4C browser evidence covers the shared lock and expiry mechanisms. Empty and pending snapshots used unit fixtures. Offline projected search with an actual queued edit was not independently exercised in 4D. Membership and key responses in the browser are simulated. No claim of live deployment or Search Console indexing.

Manual review in an isolated workspace: download current and daily JSON, compare pending sections, then filter Activities by IST date and export. Open workspace search, select a product using the keyboard, disconnect and check local SKU search. Repeat with a staff account without export permission.

Suggested commit `fix(inventory): safeguard snapshot downloads and correct workspace search navigation`.

**Readiness.** Phase 4D.1 and Phase 4D.2 passed local acceptance for the existing inventory export and search surfaces. Phase 3E remains pending.
