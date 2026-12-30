# Phase 3C UI redesign

## Scope and approvals

UI-0 was a read-only audit. UI-1 was approved at `89f976b` on a clean main branch. The five reference images were unavailable. The owner's written palette and mobile-first specification guide the work. Later phases require separate approval.

## Foundation

- [Tokens](../app/styles/tokens.css) define the white and cobalt and midnight navy and indigo palettes. Tailwind v4 uses inline semantic aliases. Use canvas, surface, elevated, heading, content, secondary, muted, edge, accent and selected for ordinary content. Use brand with on-brand for primary actions. Dark action fill uses #5659DF for white text contrast. Status pairs include a soft background. Convey status in words as well as color.
- Geist Sans and Geist Mono use the existing Next font integration and system fallbacks. Use numeric for tabular digits. Keep currency, quantities and units unchanged. The spacing base is 4px. Gutters progress from 16 to 24 to 32px, panel padding from 16 to 20 to 24px. Controls start at 44px. Control, panel and dialog radii are 8, 12 and 16px. Motion tokens use 120, 180 and 220ms and become zero for reduced motion.
- [Root layout](../app/layout.js) remains a Server Component. The static head script resolves appearance before hydration. The stable [provider](../components/theme/ThemeProvider.jsx) handles changes and cross-document storage events. Only light or dark is stored under `inventrix.theme`. System removes the key and follows the OS. Blocked storage falls back to in-memory changes. The resolved value lives on the HTML element. No workspace keys, cookies or authentication refreshes participate.
- [Global styles](../app/globals.css) include transitional dark utilities scoped to legacy workspace and auth surfaces. Migrate these incrementally to semantic utilities and review remaining callers before any removal. The access screen, toast styling, landing navigation, auth card and workspace header use the foundation. A native [appearance selector](../components/theme/ThemeSelector.jsx) provides keyboard and touch access. A narrow KPI wrapping fix accommodates Geist in the existing dashboard grid.
- [MIRA styles](../components/assistant/mira.css) inherit the same theme. Keep the native dialog, per-workspace memory lifetime, offline deadline, both loading animations and readiness-only retry controller intact. The standalone chat fixture imports tokens and switches appearance during a pending operation. The NextAuth fixture includes tokens for the auth styles.
- No new dependencies, backend changes, worker policy changes, storage schema changes or live service operations. Existing Google font downloads still require build-time access or a suitable cache.

## Route inventory and sequence

| Phase | Surfaces | Boundaries |
|---|---|---|
| UI-1 | Theme foundation | See verification below |
| UI-2 | Shared controls, cards, feedback, tables, overlays | See shared component handover below |
| UI-3 | Shell, branding, navigation, sync, workspace and profile controls | See application shell handover below. |
| UI-4 | /dashboard | See dashboard handover below |
| UI-5 | /products | See products handover below |
| UI-6 | /inventory | See inventory handover below |
| UI-7 | /activities, /settings/backup | Offline shells, restricted exports |
| UI-7 | /categories, /team, /reports | Category permission, organization admin, admin respectively |
| UI-7 | /search, /settings/notifications, /unauthorized | Workspace query display, personal preferences, restricted access |
| UI-8 | MIRA within the workspace | Preserve permission-aware prompts, PDFs, evidence and recovery |
| UI-9 | /auth/signin, /auth/signup, /auth/verify-email, /auth/forgot-password, /auth/reset-password | Preserve demo accounts and recovery |
| UI-9 | /auth/select-organization | Authenticated membership and selection flows |
| UI-10 | / | Public landing, evidence-backed claims and working CTAs |
| UI-11 | All 18 routes and fallback states | Full acceptance and performance review |

Explicit offline shells support reload of the access gate. Individual operations still depend on their existing authorization and connectivity requirements. Keep API responses network-only. Preserve warnings about stale snapshots and pending edits. The existing search results page only echoes the query. Functional search expansion needs separate approval.

## UI-11 final verification

Started from clean main at `94f8bd1`. The approved objective was final local acceptance of the UI redesign. The audit found no visual defect requiring an application change. Preserved the landing simulation timing of 2700, 3500 and 2000 ms. No new dependency, styling, runtime, API, authentication, database schema or infrastructure changes. Extended tests/ai/chat-next.test.mjs with an independent non-demo administrator sign-in and explicit role, workspace and demo checks. Documentation changes cover this handover and IMPLEMENTATION_STATUS.md.

### Route and visual evidence

Chromium used isolated production assets, synthetic sessions and local mock APIs. Checked all 18 routes and the generated 404 in light and dark at 320, 390, 768, 1024, 1280, 1920 and 3440 px. No horizontal overflow detected on the inspected page containers, no unexpected redirects and no console or hydration warnings. These 266 viewport checks are separate from the runner totals. Short screens scroll vertically. The contact sheets show initial viewports, not every interaction.

| Width | Light | Dark |
| --- | --- | --- |
| 390 | [Mobile](screenshots/ui-11/light390.png) | [Mobile](screenshots/ui-11/dark390.png) |
| 768 | [Tablet](screenshots/ui-11/light768.png) | [Tablet](screenshots/ui-11/dark768.png) |
| 1280 | [Desktop](screenshots/ui-11/light1280.png) | [Desktop](screenshots/ui-11/dark1280.png) |

Read each row left to right. Landing, sign-in, signup. Forgot password, reset, verification. Organization selection, dashboard, products. Inventory, activities, categories. Team, reports, backup. Notifications, search, access denied. The 404 was checked separately.

### Acceptance results

- 172 cases across 26 Node test files plus both NextAuth integration cases passed, with zero failures or skips. The additional run of workspace=false verified the new admin assertion and is counted once. Tests used disposable MongoDB replicas, local Chromium and simulated providers. No live provider accuracy conclusions.
- Real local credentials callbacks covered regular admin and staff plus all six seeded demo users. Database and browser fixtures covered tenant boundaries, approved switching, rejection, restricted staff, product changes, archival, restoration, movement history and transactions. Read-only staff had restricted Reports and Team, no inventory row controls and two disabled backup buttons.
- Dashboard and Activities generated non-empty CSV blobs with .csv filenames. The browser intercepted downloads. Checked all three stock alert dialogs, mobile navigation, Escape focus return, workspace search and inventory filtering to one match. An unsaved quantity preview stayed at 23 after switching themes. A delayed snapshot finished in dark mode. Offline reload showed all 14 fixture products with the selected theme.
- IndexedDB and browser suites covered pending persistence, reconnect, duplicate handling, cross-tab synchronization, cache behavior and session isolation. MIRA coverage included active theme changes, typed routes, structured, semantic and hybrid rendering, PDF selection and deletion, citations, cancellation, readiness retries, Try Again, simulated 120-second expiry, permission changes and workspace clearing. The local landing preview completed through a theme switch.
- Isolated Next.js production build passed with 46 generated pages. First load for / was 144 kB, with 103 kB shared. Reports had the largest page-manifest JavaScript payload at approximately 285 KiB gzip excluding layout-only assets. Consider profiling charts on real low-end hardware before optimizing. No field performance or Core Web Vitals claims. ESLint and git diff --check passed. Existing Node module-format and Browserslist age warnings remain.

Reproduce from Git Bash with INVENTRIX_BROWSER and INVENTRIX_MONGOD pointing at the installed test executables and the existing local Python environment available. Use only isolated fixtures.

```bash
node --test --test-concurrency=1 tests/{ai,browser,database,security}/*.test.mjs
node node_modules/eslint/bin/eslint.js --ext .js,.jsx,.mjs app components hooks context lib models scripts tests --no-cache
git diff --check
```

### Manual acceptance and boundaries

On test accounts, review the mobile menu and dialogs with a hardware keyboard and screen reader. Switch organizations, verify inventory and MIRA history isolation, then queue a test movement offline and reconnect on an installed mobile PWA. Review report charts and saved CSV contents on the target devices. Physical devices, Safari, Firefox, assistive technology, hosted email, hosted AI and the historical live evaluation were not run. Chromium checks do not establish full accessibility compliance.

No real environment files, credentials, production data or cloud configuration changed. No commit, push or deployment. Suggested commit `test(ui): verify administrator login and document Phase 3C acceptance`. Phase 3C ends here pending owner review. No next implementation phase is authorized.

## UI-10.2 interactive MIRA preview

- app/MiraShowcase.jsx connects only the chat card and existing routing highlight. app/MiraDemo.jsx reuses Welcome, PromptIcon, Response and the existing composer, blink and sweep styles. app/landing.module.css scopes sizing to the preview. Production chat, session controls, guardrails and other landing sections are unchanged.
- app/miraDemoData.js uses the synthetic recruiter catalog and page-specific excerpts checked against its agreements. The eight prompts cover two structured English queries, two semantic queries, one hybrid comparison, one PDF summary, one help question and one structured Hinglish question. The sample has 319 units across eight products. Four are at or below minimum. The 5-10 day printer delivery range cannot establish a definite delay over seven days.
- Selecting a prompt fills the editable input. Send or Enter starts simulated processing. Help and fallback have no active retrieval path. Custom input stays in React memory. The preview supports only predefined matches and variants. It does not upload files, call inference services or run readiness checks. No new dependencies.
- Isolated build generated 46 pages (144 kB first load for /). Full ESLint and 15 existing chat, recovery and theme cases passed. Browser checks used temporary Chromium fixtures and local production assets. Tested 320, 360, 390, 430, 640, 768, 1024, 1280, 1440, 1920, 2560 and 3440 px in both themes without observed overflow or composer overlap.
- Verified routing, Enter, send, edits, duplicate prevention, blink and sweep, reduced motion, switching theme mid-response, scrolling, citations, cancel, reset and timer cleanup on navigation. The fallback opened /auth/signin#demo. No requests were observed during the simulated exchanges, and no console or hydration errors were observed.
- Manual review: select a suggestion, edit it, submit and cancel. Send a supplier question, expand the citation and reset with the plus button. On-screen keyboards on physical phones, other browser engines and screen readers were not tested. No live AI or real uploads were used.
- Captures: [Light](screenshots/ui-10-2/welcome-light.png), [Dark](screenshots/ui-10-2/welcome-dark.png), [Thinking](screenshots/ui-10-2/thinking.png), [Stock](screenshots/ui-10-2/structured.png), [Agreement](screenshots/ui-10-2/semantic.png), [Hybrid](screenshots/ui-10-2/hybrid.png), [PDF](screenshots/ui-10-2/pdf.png), [Fallback](screenshots/ui-10-2/fallback.png), [Mobile](screenshots/ui-10-2/mobile.png).
- Suggested commit `feat(ui): add editable MIRA landing demo with eight simulated questions`. No commit or deployment. UI-11 was subsequently approved.

## UI-10.1 landing refinement

The two static workflow cards are now separate sections. The stock simulation comes first. It shows a delivery of 12 units, a pending local change from 36 to 48, reconnection, acknowledgment and replay. The MIRA preview lets visitors select four fictional examples, see the matching route and expand sample document evidence. The demos use local React state and do not persist changes. Neither demo invokes the production workflow.

- app/page.js preserves session routing, overview, CTA destinations and native FAQ behavior. Added four questions, updated the original project award, linked Altamash Rizwi's portfolio and added the current year.
- app/StockIllustration.jsx and app/landing.module.css preserve geometry, animations and light palette. Dark mode uses navy surfaces and indigo faces. Theme transitions and step effects respect reduced motion.
- app/OfflineShowcase.jsx and app/MiraShowcase.jsx use the existing shared Card and Lucide icons. No new dependencies, service, permission, database, offline or assistant changes.
- Documentation changes are confined to this handover, IMPLEMENTATION_STATUS.md and the captures below.

### Browser captures

| View | Light | Dark | Mobile |
| --- | --- | --- | --- |
| Full page | [Light](screenshots/ui-10-1/landing-light.png) | [Dark](screenshots/ui-10-1/landing-dark.png) | |
| Hero | [Light](screenshots/ui-10-1/hero-light.png) | [Dark](screenshots/ui-10-1/hero-dark.png) | |
| Offline | [Light](screenshots/ui-10-1/offline-light.png) | [Dark](screenshots/ui-10-1/offline-dark.png) | [Pending](screenshots/ui-10-1/offline-mobile.png) |
| MIRA | [Light](screenshots/ui-10-1/mira-light.png) | [Dark](screenshots/ui-10-1/mira-dark.png) | [Expanded evidence](screenshots/ui-10-1/mira-mobile.png) |
| FAQ and footer | [FAQ](screenshots/ui-10-1/faq.png) and [attribution](screenshots/ui-10-1/achievement.png) | | |

### Evidence and review

- Final isolated Next.js build passed with 46 pages and 139 kB first load for /. ESLint and whitespace checks passed. All 53 existing theme, authorization, registration, membership, organization and onboarding navigation tests passed. Existing Browserslist age and Node module-format warnings remain.
- Separate automated Chromium checks against built assets with synthetic sessions covered light and dark at 320, 360, 390, 430, 640, 768, 1024, 1280, 1440, 1536, 1920, 2560 and 3440 px. No horizontal overflow, console errors or hydration warnings observed. Fixed wrapping guardrail numbers after screenshot inspection and verified text height on rerun.
- Checked all demo states, zero network requests during demo interactions, keyboard citation expansion, reduced motion, mobile anchors, Escape focus restoration, eight FAQ disclosures, signup, signin, Try demo and dashboard redirect. The portfolio opened a new browsing context with the expected URL and rel protections. External site loading was blocked for this check.
- Manual follow-up: test touch interaction on a phone, keyboard navigation with a screen reader and the live portfolio destination. Other browser engines, physical devices and live integrations were not exercised.
- Suggested commit `feat(ui): refine landing page with offline and MIRA demos`. No commit or deployment. UI-10.2 was subsequently approved.

## UI-10 landing handover

- Replaced the public home in app/page.js. Added app/StockIllustration.jsx for the original isometric carton SVG and app/landing.module.css for typography and limited entrance motion. No new packages, runtime assets, backend changes or changes to session destinations, metadata or indexing.
- Removed unsupported adoption, uptime and forecasting claims. Stock, activity, selling value and read-only MIRA examples use labeled fictional data. Offline guidance explains initial sync, session constraints and review after reconnecting. The award history comes from the owner brief and distinguishes later MIRA development.
- Passed the isolated 46-page production build (home route 10.5 kB, 134 kB first load), full ESLint and 53 existing theme, navigation, membership, registration, organization and authorization tests. Existing stale Browserslist and Node module format warnings remain.
- Local Chromium with fixture sessions checked both themes at 320, 360, 390, 430, 640, 768, 1024, 1280 and 1440 px. No page overflow or runtime errors observed. Verified preview changes, four FAQ disclosures, mobile navigation and Escape focus, reduced motion on load, signup, signin, opening the demo panel and redirecting a signed-in member to the dashboard.
- Manual follow-up: open / signed out, switch appearance, compare the three demo views, follow Try demo, then test keyboard and screen reader navigation on target devices. Physical devices, other browser engines, hosted sign-in and full regression were not exercised in UI-10.
- Suggested commit `feat(ui): introduce Inventrix landing page and interactive inventory preview`. No commit or deployment. UI-10.1 was subsequently approved.

## UI-9 authentication handover

- Updated AuthLayout, DemoAccounts and RecoveryForm in components/auth plus the signin, signup, verify-email and select-organization pages. Both recovery routes use RecoveryForm. Shared fields now include labeled password visibility buttons, visible focus, semantic notices and larger controls. The organization picker identifies the current workspace and retains the reapplication form. Access denied was covered in UI-7.
- Preserved authentication, validation, token handling, membership requests, resend limits, demo disclosures and clipboard behavior. No new dependencies, roles, routes or backend changes.
- Extended tests/ai/demo.html with password visibility and create/join switching checks. Passed 53 registration, organization, membership, navigation, authorization and theme tests plus both tests/ai/chat-next.test.mjs integrations using local NextAuth, Chromium and disposable MongoDB. The walkthrough checked 12 copy buttons on each demo panel, sign-in, dashboard access and password recovery.
- Chromium with synthetic responses covered all six routes, pending approval and reapplication at 320, 390, 768, 1280 and 1440 px in both themes. Desktop-to-mobile resizing exposed temporary overflow. Limited the sliding transition to desktop and rebuilt. Rechecked sign-in, signup, joining, both demo panels, Escape focus restoration and invalid recovery and verification links without horizontal overflow or console errors.
- Final isolated build generated 46 pages. ESLint initially picked up a temporary test webpack runtime and passed after fixture cleanup. git diff --check passed. Existing Node module-format and Browserslist age warnings remain.
- Manual follow-up in a test workspace: verify inbox links and resend timing, pending and rejected requests, switching memberships and mobile password autofill. No real mail delivery, physical devices or other browser engines were tested.
- Suggested commit `feat(ui): refresh authentication, onboarding and demo account panels`. No commit or deployment. UI-10 was subsequently approved.

## UI-8 MIRA handover

- Updated Conversation.jsx, Mira.jsx, Response.jsx, Connection.jsx, PdfUpload.jsx, RecruiterDemo.jsx and mira.css under components/assistant. The workspace theme already propagated to MIRA. Replaced local palette overrides with shared semantic surfaces, text, borders, focus, actions, notices and shadows. Button targets use the shared control height.
- Kept the native dialogs, prompt filtering, Markdown and literal evidence rendering, thread lifetime, sweep and blink animations, privacy countdown, readiness recovery and cancellation. No request, provider, ingestion, permission or dependency changes.
- Extended tests/browser/chat.jsx to verify actual message, surface, citation and status colors plus horizontal overflow when switching dark, light and system preferences with a request pending. The existing checks also assert the request stays active without replay.
- Passed all 15 cases in tests/browser/chat.test.mjs, tests/browser/theme.test.mjs and tests/ai/recovery.test.mjs. Full ESLint, git diff --check and isolated Next.js build passed (46 pages). Existing Browserslist age and Node module-format warnings remain.
- Headless Chromium with a simulated workspace checked welcome and three queued PDF selections in both themes at 320x640, 390x844, 768x1024, 1280x800 and 740x360. No horizontal overflow or console errors observed. Escape returned focus to Ask MIRA. Short screens use internal scrolling for the header and upload dialog.
- Manual follow-up: on a phone, check keyboard resizing, scroll to the PDF controls, then verify focus, citations and reduced motion with fictional test data. Physical devices, other browser engines and hosted AI services were not exercised.
- Suggested commit `feat(ui): integrate MIRA with workspace design tokens`. No commit or deployment. UI-9 was subsequently approved.

## UI-7 operational pages handover

- Activities and Categories use shared controls, responsive summaries and dialogs. Movement details retain signed changes and sync status. Categories wait for access and offer retry on load failure.
- Team and components/organizations/JoiningCode.jsx retain organization checks, read-only demo restrictions, membership confirmations and code rotation. ReportsClient.jsx keeps the existing financial definitions and admin guard. Wide charts scroll locally and the low-stock card opens a dialog.
- Backup and notification settings retain export restrictions, privacy warnings and preference saving. Unauthorized links back to the dashboard. Search passes the displayed query to the existing dialog via the trigger in components/Layout/WorkspaceSearch.jsx. No new results API, role, route or dependency.
- Review the page files for the eight UI-7 routes above alongside the two shared components. Keep earlier uncommitted UI-6 changes separate when staging.

### UI-7 verification

- Isolated Next.js production build generated 46 pages. Removed an unused Activities lint directive and trailing whitespace after the source copy. Final full ESLint and git diff --check passed. The build reported stale Browserslist data. No dependency updates.
- 55 focused browser, recovery, authorization, reporting and stock tests passed. Another 22 passed with a disposable MongoDB replica.
- Local Chromium with mock APIs checked 320, 390, 768, 1280 and 1440 px in both themes on all eight routes. No page overflow or runtime errors observed. Inspected activity filters and detail, category creation, team rejection confirmation, report chart and low-stock dialog, search prefill and match. Activities and Backup reloaded offline. Staff without export access saw no CSV action, disabled downloads and restricted Team and Reports.
- Manual follow-up in a test workspace: verify category edits, code rotation and membership approval, CSV and JSON contents, preference persistence and chart touch scrolling. No live writes, real email delivery, physical devices or cross-browser verification.
- Suggested commit `feat(ui): redesign operational pages and workspace settings`. No commit or deployment. UI-8 was subsequently approved.

## UI-6 inventory handover

Approved on clean main at `2d9a7de`. Implementation is limited to `app/inventory/page.js`. Installed Next 15.5.31, Tailwind 4.1.11 and Lucide 0.525.0 match the lockfile. No dependency or configuration changes.

- Four metrics retain the loaded totals and selling-price valuation. Stock levels use the shared compact table and product status component. Zero takes priority over the inclusive minimum. Search remains local to product names and SKUs. Read-only users have no update column. The panels stack below 1280px and scroll independently to keep movement history accessible with long catalogs.
- The existing shared modal presents four movement types, allowed reasons, quantity, warehouse, reference, notes and a live balance preview. Transfers affect only the recorded direction. Adjustments accept an absolute count including zero and still submit the observed balance as expected stock. The existing stockAfter, saveMovement, receipt, replay and conflict handling paths are unchanged.
- History retains the latest-first order, actor, timestamp, reason, reference and notes. Each row labels the movement and shows the signed delta, before and after counts and pending sync state. No changes to server permissions, databases, offline storage, worker, AI or other screens.

### UI-6 verification

Run from Git Bash with local Chromium, the Python test environment and a disposable MongoDB binary configured for the replica fixture.

```bash
node --test --test-concurrency=1 tests/browser/ui.test.mjs tests/browser/theme.test.mjs tests/browser/offline.test.mjs tests/ai/recovery.test.mjs tests/security/authorization.test.mjs tests/browser/chat.test.mjs tests/browser/navigation.test.mjs tests/browser/dashboard.test.mjs tests/security/stockRules.test.mjs tests/security/reporting.test.mjs tests/browser/products.test.mjs
node --test tests/database/tenancy.test.mjs
node node_modules/eslint/bin/eslint.js --ext .js,.jsx,.mjs app components hooks context lib models scripts tests --no-cache
git diff --check
```

All 55 focused cases and 22 MongoDB replica runner cases passed. Coverage includes stale adjustments, competing sales, rollback, idempotent retries, transfers and tenant isolation. ESLint and the 46-page isolated Next production build passed. The build used a disposable local database, generated credentials and the existing Geist downloads. Node module-type and Browserslist age warnings remain.

- Chromium used synthetic inventory and locally served production output. Both themes were checked at 16 viewport sizes from 320 to 3440px. The dialog was checked at 320, 390, 740 landscape, 768 and 1440px. Early inspection caught wrapping Update labels in the stock table. The fix prevents shrinking and wrapping and reduces table padding. The post-fix rerun on a fresh production build checked 14 Update buttons at each of 16 widths in both themes. All 448 labels occupied one line and stayed inside their table cells. The sampled first button measured 71 by 44 CSS pixels through 740px and 71 by 36 from 768px. No measured page overflow, console errors or hydration warnings. Empty inventory and retry after a simulated 503 also passed. Local screenshots in `.next/ui6-inventory/` are ignored build artifacts.
- Checked SKU filtering, clearing an empty search, keyboard focus return and an unsaved zero adjustment across theme changes. From 18 units, the preview showed 21 for a purchase of three, 15 for a sale of three, invalid quantity for a sale of 20, 20 and 16 for transfers of two in each direction and zero for a count of zero.
- A read-only fixture had no Update controls. A staff manager queued nine units on a zero-stock product while disconnected. Offline reload retained the new balance, pending marker, reference and notes. Appearance switching preserved the pending movement.
- For manual review, use isolated accounts to compare read-only and management access. Check a long SKU, movement preview, transfer warning and adjustment to zero. Queue an offline update, reconnect and verify one confirmed movement. Browser testing did not replay this specific fixture against a live server. No physical device, Safari, screen reader or complete historical suite run. No real environment files, credentials, persistent databases, cloud resources or deployment settings changed.
- No commit. Suggested commit `feat(ui): redesign inventory stock levels, movement history and update dialog`. UI-7 was subsequently approved.

## UI-5 products handover

Approved on clean main at `3b1d84d`. The change covers the Products interface. No new dependencies. Installed Next 15.5.31, Tailwind 4.1.11 and Lucide 0.525.0 match the lockfile.

- `app/products/page.js` uses one, two, three and four columns at the base, 640px, 1152px and 1440px widths. Name and SKU wrap. Search still matches loaded names and SKUs. Changing either filter resets pagination to the first page. The placeholder no longer advertises description search. The category list still comes from the existing online request. Archived products use a separate paginated dialog. The native confirmation still warns about reserved SKUs, preserved history and pending movements.
- `components/ProductStock.jsx` and `components/stockPresentation.js` share stock labels, the current-to-maximum bar and selling-price values across cards and details. Zero stock takes priority. Equality at minimum is low. Missing or invalid quantities and nonpositive maximums suppress the bar. Only its visual width is capped. The loaded count and underlying inventory remain unchanged.
- `components/ProductDetailModal.js` retains keyboard tabs for overview, stock and supplier data. Only administrators see existing costs and potential gross margin. Read-only users keep product viewing. Creation, editing, archive and restore controls require administrator or inventory management access. Authorized creation retains the required initial cost field. Staff edits omit cost. All edits omit current stock and direct adjustments to Inventory. Shared dialogs use the existing focus handling and controls.
- No server, authorization, API, schema, offline queue, service worker, provider or MIRA changes. The existing product schemas and workspace fetch helper still control requests.

### UI-5 verification

Run in Git Bash with the existing Chromium and Python test setup.

```bash
node --test --test-concurrency=1 tests/browser/ui.test.mjs tests/browser/theme.test.mjs tests/browser/offline.test.mjs tests/ai/recovery.test.mjs tests/security/authorization.test.mjs tests/browser/chat.test.mjs tests/browser/navigation.test.mjs tests/browser/dashboard.test.mjs tests/security/stockRules.test.mjs tests/security/reporting.test.mjs tests/browser/products.test.mjs
node node_modules/eslint/bin/eslint.js --ext .js,.jsx,.mjs app components hooks context lib models scripts tests --no-cache
git diff --check
```

The 55 focused cases passed. Three new `tests/browser/products.test.mjs` cases cover threshold equality, zero, missing values, invalid limits and above-maximum quantities. Full ESLint passed. The first Windows build resolved a similarly named helper instead of the JSX component. The helper now has a distinct name and both JSX imports are explicit. A clean isolated Next.js production build generated 46 pages using disposable MongoDB and existing Geist downloads. Node module type and Browserslist age warnings remain.

Chromium inspected production output with temporary profiles, synthetic records and local API fixtures. The first pass caught a two-column desktop layout caused by mixed breakpoint units and a gap below the sticky form actions. The final grid uses rem breakpoints. A page-local positioning context contains the screen-reader pagination label inside the scrolling area. The grid was measured at 16 sizes from 320 to 3440 pixels in both themes. Create and detail dialogs were checked at 320, 390, 768 and 1440 pixels. Local screenshots under `.next/ui5-products/` are ignored build artifacts.

- Exercised name and SKU search, pagination, empty results, category filtering, reset, details, keyboard tab navigation, product editing and creation. Captured PUT, POST, DELETE and restore PATCH in the local fixture. Cancelling archive issued no request. An inventory manager's edit omitted both cost and stock. Neither staff role showed saved cost or margin. A read-only account saw view controls only. A worker-controlled offline reload allowed name search, appearance change and product viewing.
- Manual review should use isolated accounts and a disposable database. Confirm keyboard and touch navigation, validate thresholds, create a unique SKU, change supplier details and verify persistence. Cancel then confirm archive, restore from Archived products and confirm the original SKU. Compare admin, inventory manager and read-only staff. Verify offline product viewing and reconnect before category requests or writes.
- The visual fixture captured requests without persisting changes to a real database. No physical phone, Safari, screen reader, hosted service or full historical suite was exercised. No real credentials, environment files, persistent databases, cloud services or deployment settings changed. No commit.
- Suggested commit `feat(ui): redesign product cards, details and management dialogs`. UI-6 was subsequently approved.

## UI-4 dashboard handover

Approved on clean main at `4ea2d30`. Only the dashboard and its organization controls were redesigned. UI-5 was subsequently approved.

- `app/dashboard/page.js` renders the shared page header, loading state, retry surface and permission-gated CSV action. The loaded snapshot includes pending edits. Export still calls the existing server summary endpoint with the workspace-aware fetch helper. Staff require `export_data`. The existing server CSV reports movements in its seven-day window while the screen counts all loaded movements.
- `app/dashboard/summary.js` derives the view synchronously from the provider's products with the same stock rules. This removes the initial render with placeholder zeros. Low stock includes zero and equality at minimum. The half-minimum group includes equality and overlaps both other groups. Ranking preserves the original selling-price calculation, four-item limit and provider ordering for ties. No cost or historical trend data was introduced.
- `app/dashboard/Overview.jsx` uses the UI-1 tokens, UI-2 surfaces and installed Lucide icons. The metric grid switches from two columns with a full-width final card to five columns at 768px. Expandable alerts preview up to five loaded matches per group with an Inventory link. Activity shows the first four loaded movements with signed changes, timestamps, available actor names and pending labels. Top products show units and selling-price value. No chart existed on the dashboard. Navigation targets the existing Inventory, Activities and Products pages.
- `components/organizations/JoiningCode.jsx` keeps private reveal, copy, hide, team navigation and pending counts for eligible admins. Demo admins retain the fixed-access notice. Regeneration stays on Team. No change to server authorization, provider lifetime, inventory calculations, queue, storage, worker, API or dependency configuration.
- `tests/browser/dashboard.test.mjs` adds three cases for alert boundaries, ranking and unavailable valuation. `tests/security/reporting.test.mjs` checks all three dashboard source files after extraction.

### UI-4 verification

Run from Git Bash using the existing local Chromium, Python and disposable MongoDB test setup.

```bash
node --test --test-concurrency=1 tests/browser/ui.test.mjs tests/browser/theme.test.mjs tests/browser/offline.test.mjs tests/ai/recovery.test.mjs tests/security/authorization.test.mjs tests/browser/chat.test.mjs tests/browser/navigation.test.mjs tests/browser/dashboard.test.mjs tests/security/stockRules.test.mjs tests/security/reporting.test.mjs
node node_modules/eslint/bin/eslint.js --ext .js,.jsx,.mjs app components hooks context lib models scripts tests --no-cache
node --test --test-concurrency=1 tests/ai/chat-next.test.mjs
git diff --check
```

All 52 focused runner cases passed, including Chromium offline and shared controls, stock rules, reporting, permissions and assistant recovery. Both NextAuth chat integration cases passed, giving 54 passing tests overall. Full ESLint, git diff checks and the isolated Next.js 15.5.31 production build passed with 46 generated pages. The build used disposable local MongoDB, generated test configuration and the existing Geist font downloads. Existing Browserslist age and Node module-type warnings remain.

- Local Chromium used production output, temporary profiles and synthetic API responses. Checked both themes at 320, 360, 375, 390, 430, 540, 740 (landscape), 768, 820, 1024, 1280, 1366, 1440, 1920, 2560 and 3440 CSS pixels. No measured horizontal overflow or observed console or hydration errors in the final matrix. The first fixture used ascending movement IDs within a descending snapshot and was correctly rejected. Corrected the fixture only. Early tablet inspection led to tighter KPI spacing and aligned alert rows.
- Verified Enter expands an alert and theme changes preserve it. Checked admin reveal and hide with a test code, demo restrictions, staff visibility with and without export permission, CSV blob and filename interception, delayed loading, empty inventory and a simulated 503 followed by successful Retry. No physical CSV file was saved. A worker-controlled offline reload retained 14 products and four movements. In a separate offline fixture, adding nine units to a zero-stock item changed the low count from two to one, out of stock from one to zero and movements from four to five. The pending label and updated figures survived a theme switch and offline reload.
- The 19 local screenshots under `.next/ui4-dashboard/` include `dashboard-1440-light.png`, `dashboard-1024-dark.png`, `alerts.png`, `mobile-lists.png`, `pending.png`, `loading.png`, `empty.png` and `error.png`. These ignored artifacts may be replaced on rebuild.
- Manual verification with isolated accounts should compare stock at zero and at the minimum, open overlapping groups by keyboard, compare movement signs and ranking, check CSV permissions and inspect the downloaded file. Verify private code handling and demo restrictions, then queue an offline movement, reload, switch appearance and reconnect. Physical devices, Safari, screen readers, live services and the complete historical regression suite were not exercised. No real environment, credential, persistent database, cloud or deployment changes. No commit.
- Suggested commit `feat(ui): redesign dashboard metrics, stock alerts and movement summaries`. Next proposed scope is UI-5 for the product grid, filters, details and forms with management and cost permissions preserved.

## UI-3 application shell and branding

Approved on clean main at `ab59012`. The dashboard body and other page redesigns remain separate milestones.

- `components/Brand.jsx` supplies the original segmented cube and wordmark to the sidebar, drawer, public page, AuthLayout and AccessScreen. Root metadata and the 16/32/48/64/256 px favicon use Inventrix. The icon was rendered from the mark with the existing Sharp installation. No new package, public manifest, worker configuration or identifier migration.
- `components/Layout/Layout.js`, `Sidebar.js` and `navigation.js` group links by workspace and management. Reports require admin, matching the handler even with a stale staff grant. Team also requires an organization account. Categories require category management or admin. The profile menu keeps the existing sign-out handler. Server checks remain authoritative.
- Desktop starts at 1024 CSS pixels. The 248px sidebar collapses to 72px with focus and hover labels. Only a 0 or 1 is saved under `inventrix.sidebar.collapsed`. Storage events update other tabs and failures leave in-memory state usable. The mobile drawer uses Radix Dialog. Below 640px it also holds Appearance. OrganizationSwitcher retains the selection route and exposes the full name in the accessible label and account menu.
- `WorkspaceSearch.jsx` uses the existing online SearchContext for desktop and mobile, including Ctrl/Cmd+K and the ten-match limit. The dedicated search route still echoes the query. No new search API, directory or offline search. The bell retains the personal preference form and the existing workspace-aware POST. MIRA retains its flag, native dialog and recovery flow.
- `components/SyncManager.js` and `components/syncStatus.js` move the floating control into the header to keep stock actions accessible. Compact mode shows the icon and pending count. Details retain stale and storage warnings, timestamps, estimates, refresh and confirmation before archiving rejected edits. Review takes priority over sync success. The saved rejection reason distinguishes conflicts from other rejections. No queue, encryption, snapshot, authorization, session or AI behavior changes.

### UI-3 verification

Run in Git Bash with the existing test environment, local Chromium and a disposable MongoDB binary configured as in prior phases.

```bash
node --test --test-concurrency=1 tests/browser/ui.test.mjs tests/browser/theme.test.mjs tests/browser/offline.test.mjs tests/ai/recovery.test.mjs tests/security/authorization.test.mjs tests/browser/chat.test.mjs tests/browser/navigation.test.mjs
node --test --test-concurrency=1 tests/ai/chat-next.test.mjs
node node_modules/eslint/bin/eslint.js --ext .js,.jsx,.mjs app components hooks context lib models scripts tests --no-cache
git diff --check
```

The seven focused suites passed 39 cases including three new navigation, storage and sync presentation tests in `tests/browser/navigation.test.mjs`. An isolated Next 15.5.31 production build using disposable local MongoDB, generated test settings and the existing Geist downloads passed lint/type validation and generated 46 pages. Browserslist data age and Node module type warnings remain. A concurrent ESLint run included the NextAuth fixture's generated Webpack files and reported seven errors. Both NextAuth chat cases passed with workspace mode off and on, giving 41 passing cases overall. After fixture cleanup the same full ESLint command passed.

Chromium used locally served production output with synthetic sessions, search results, inventory and workspace data. The dashboard shell showed no horizontal overflow or visible header controls smaller than 44px in either theme at widths 320, 360, 375, 390, 430, 540, 768, 820, 1024, 1280, 1366, 1440, 1920, 2560 and 3440. Landing and sign-in branding were checked at 320, 768 and 1440 in both themes. Initial checks led to a larger MIRA hit area, two-line mobile organization labels and tighter drawer spacing. The 25 local screenshots in `.next/ui3-previews/` are ignored build artifacts and may disappear on rebuild.

- Verified collapse persistence across navigation and theme changes, keyboard tooltip dismissal, Ctrl+K focus and a product match, mobile search, notification and sync dialogs, MIRA launch, mobile account menu and Escape focus return. Also inspected a 740 by 320 landscape drawer with reduced motion.
- Staff with inventory read access had six links, no Team, Reports or Categories and all 14 stock actions disabled. The worker-controlled offline reload retained 14 fixture rows, showed offline status and accepted an appearance change. No console errors, warnings or hydration exceptions were observed during the online walkthrough.
- Manual review should use isolated accounts. Repeat keyboard navigation and long-name truncation, switch organizations, confirm sign-out and save preferences. Check a pending movement while toggling appearance, reconnect, then review a rejected fixture movement before archiving. Verify desktop and mobile in both themes. The visual pass did not submit real writes, archive a rejection, verify actual workspace switching or test Safari, physical devices or assistive technology. Full regression and landing content review remain later milestones.
- No credentials, real environment files, persistent databases, cloud settings, deployments or remote repositories changed. No commit. Suggested commit `feat(ui): unify Inventrix branding and responsive workspace navigation`. UI-4 was subsequently approved.

## UI-2 shared component handover

UI-2 was approved at `bcb585b` on a clean main branch. The following components use UI-1 tokens and the existing React, Tailwind, Lucide, Radix Dialog, Radix Dropdown Menu and React Hot Toast dependencies. No package or lockfile changes.

| Module | Contract and first uses |
|---|---|
| [Button](../components/ui/Button.js) | Existing sizes, variants and native form behavior. Loading disables activation and marks the control busy. IconButton takes an accessible label and defaults to a non-submit button. |
| [Input](../components/ui/Input.js) | Input, SearchInput, Select and Textarea associate generated or supplied IDs with labels, hints and errors. Checkbox and Switch keep native change events. The workspace notification menu and settings page retain their original preference handlers. |
| [Surface](../components/ui/Surface.jsx) | Card, MetricCard, Badge, StatusBadge, Avatar and headings. Activities, categories and inventory still supply their existing counts. The inventory page still computes the stock states and passes the original selling-price value and currency. |
| [Data](../components/ui/Data.jsx) | Scrollable table region with an optional four-cell mobile layout, keyboard tabs and bounded pagination. Products and activities show up to five number buttons and a direct jump field. Filtering products temporarily clamps the visible page to the last available result page without clearing the stored page. |
| [Overlays](../components/ui/Overlays.jsx) | Category editing and product details use controlled modals. Activity filters use a drawer. Radix manages focus containment and Escape. Focus returns to a connected opener. The account dropdown retains the sign-out handler. Archive help supplements a named button. |
| [Feedback](../components/ui/Feedback.jsx) | Loading skeletons, empty states and retry feedback through the existing LoadError interface. The root toaster uses semantic icon and surface colors. |

The first integrations touch the workspace header, product details, products, categories, inventory, activities, notification settings and backup. The existing product detail console dump was removed. Keep role checks, read-only controls and confirmation handlers at the call sites. There are no changes to AI operations, auth grants, synchronization, data models, PWA cache policy or environment files. The MIRA dialogs stay separate. Page-specific layouts and the remaining custom forms and overlays belong to their later approved phases.

### UI-2 verification

| Check | Local result |
|---|---|
| Focused automated tests | 36 passes, no failures or skips. Includes 19 authorization, 11 recovery, 3 theme and one each for Chromium shared controls, IndexedDB and MIRA. External providers were simulated. |
| Shared control regression | [Chromium fixture](../tests/browser/ui.jsx) and [runner](../tests/browser/ui.test.mjs) verify labels, described errors, refs, input and switch state, loading, bounded pagination, tab focus wrap, announcements and retry. The theme test now includes control borders. |
| Build and lint | ESLint and diff checks passed. The isolated Next.js production copy generated 46/46 pages using a disposable MongoDB replica and the workspace flag. Browserslist age and Node module-type warnings remain. |
| Browser checks | Production client assets with same-origin fixture responses for categories, activities, inventory, products, notifications and backup. Also checked category modal, filter drawer and product details. At all 15 UI-1 widths in both themes, document, main and open dialog widths fit their containers. The tab strip scrolls locally. No console errors or hydration warnings observed in the final matrix. |
| Interactions | Category and filter focus entry, Escape and return to opener, account menu keyboard access, product details arrow navigation, archive tooltip by Tab and hover, Escape dismissal, next page, filtering from page two, switch persistence through theme changes and a simulated save toast. Read-only Staff had all 14 stock update actions disabled. Worker-controlled offline inventory reload retained the 14 synthetic rows in Dark, then switched to Light. |
| Evidence | 60 local screenshots in `.next/ui2-previews` including 320, 768 and 1440px examples. Temporary ignored files may be cleared by the next local build. |

The initial build caught a JSX delimiter error in the focus handler. Early browser checks found narrow activity rows overflowing and a header collision. These were corrected before the final matrix. A browser run started before the static files were ready and another missed the Chromium startup deadline. Both were repeated against the completed build. The floating sync control can still cover content at the viewport edge while scrolling. UI-3 moved this control to the header. The original category icon choices remain data values. Some older product detail panels and other page-specific colors still require migration. The sample product detail screenshot lacks a lifecycle status because the fixture omitted that field.

Physical devices, Safari, assistive technology, a full write-path walkthrough, the full historical regression suite and live or hosted services were not tested. Browser checks do not establish accessibility conformance. No commit or deployment. UI-3 was subsequently approved.

### UI-2 reproduction

Run from Git Bash with local Chromium and the existing Python test environment.

```bash
node --test --test-concurrency=1 tests/browser/ui.test.mjs tests/browser/theme.test.mjs tests/browser/offline.test.mjs tests/ai/recovery.test.mjs tests/security/authorization.test.mjs tests/browser/chat.test.mjs
node node_modules/eslint/bin/eslint.js --ext .js,.jsx,.mjs app components hooks context lib models scripts tests --no-cache
git diff --check
```

Manual review with synthetic data should include category creation without submitting, Escape and focus return, activity filters, jumping pages, narrowing search on a later page, product detail tab navigation, stock actions as read-only Staff, unsaved notification changes across theme switches and offline inventory reload. Verify all four stock fields remain accessible on narrow screens.

## UI-1 verification

Final local results on 2026-12-29

| Check | Result |
|---|---|
| Theme | 3 passes covering initial resolution, invalid and blocked storage, and selected foreground/background contrast pairs |
| Recovery and browser workflows | 11 readiness passes, 1 Chromium MIRA pass and 1 Chromium IndexedDB pass. The MIRA test exercises light, dark and system while a chat is pending and checks the request count, cancellation signal and mounted status. |
| NextAuth | 2 passes using disposable local replicas, simulated AI and the existing browser demo fixture. Its simplified root omits the appearance selector. |
| ESLint and diff | Passed. The dashboard received a follow-up lint check after the narrow alert fix. |
| Isolated production build | 46/46 pages with disposable local MongoDB and workspace mode. Existing Browserslist age and Node module-type warnings remain. |
| Chromium visual checks | Local production output with synthetic session and inventory responses. Tested /, /auth/signin and /dashboard at 320, 360, 375, 390, 430, 540, 768, 820, 1024, 1280, 1366, 1440, 1920, 2560 and 3440px in both themes. No final document or main horizontal overflow detected. Local screenshots at 320, 390, 768 and 1440px in .next/ui1-previews are temporary and untracked. |
| State checks | Unsaved sign-in field, reload persistence, same-origin frame storage event, OS changes, keyboard selection, one held snapshot without resubmission, worker-controlled offline dashboard reload in Dark and subsequent offline Light selection passed. No console errors or hydration warnings observed in the final visual run. |

Initial sandbox runs blocked font downloads and Chromium fixture cleanup. Repeats used the existing tools outside that sandbox. A first build used an unreachable loopback MongoDB address and emitted connection warnings. The final build used a disposable replica. The original chat storage assertion caught an unnecessary stored System value. The implementation now removes that key and the assertion remains intact. Dashboard alerts and KPI content overflowed at narrow sizes during review. Wrapping and icon visibility were adjusted without changing values.

The 18 runner cases exclude the separate visual checks. No physical-device, screen-reader, Safari, live provider, hosted acceptance or full historical-suite run. Browser emulation and selected token checks do not establish WCAG conformance. Full page colors, older branding, marketing claims and remaining component states still need their assigned phases.

Run from the project root in Git Bash with the existing Python environment. Set INVENTRIX_BROWSER and INVENTRIX_MONGOD to the local Chromium and mongod executables for the disposable NextAuth fixtures.

```bash
node --test tests/browser/theme.test.mjs
node --test --test-concurrency=1 tests/ai/recovery.test.mjs tests/browser/chat.test.mjs tests/browser/offline.test.mjs
node --test --test-concurrency=1 tests/ai/chat-next.test.mjs
node node_modules/eslint/bin/eslint.js --ext .js,.jsx,.mjs app components hooks context lib models scripts tests --no-cache
git diff --check
```

Manual review should cover keyboard selection and visible focus, reload and OS changes, a second tab, an unsaved form, network loss, a pending sync, open MIRA and organization switching. Use isolated accounts and synthetic data. Check portrait and landscape at mobile, tablet and desktop sizes in both themes.
