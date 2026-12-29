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
| UI-3 | Shell, branding, navigation, sync, workspace and profile controls | Next proposal, awaiting approval. Preserve permission filters and existing session boundaries. |
| UI-4 | /dashboard | Inventory readers, export permission, offline shell |
| UI-5 | /products | Inventory readers, management and cost restrictions, offline shell |
| UI-6 | /inventory | Inventory readers, authorized stock updates, offline shell |
| UI-7 | /activities, /settings/backup | Offline shells, restricted exports |
| UI-7 | /categories, /team, /reports | Category permission, organization admin, admin respectively |
| UI-7 | /search, /settings/notifications, /unauthorized | Workspace query display, personal preferences, restricted access |
| UI-8 | MIRA within the workspace | Preserve permission-aware prompts, PDFs, evidence and recovery |
| UI-9 | /auth/signin, /auth/signup, /auth/verify-email, /auth/forgot-password, /auth/reset-password | Preserve demo accounts and recovery |
| UI-9 | /auth/select-organization | Authenticated membership and selection flows |
| UI-10 | / | Public landing, evidence-backed claims and working CTAs |
| UI-11 | All 18 routes and fallback states | Full acceptance and performance review |

Explicit offline shells support reload of the access gate. Individual operations still depend on their existing authorization and connectivity requirements. Keep API responses network-only. Preserve warnings about stale snapshots and pending edits. The existing search results page only echoes the query. Functional search expansion needs separate approval.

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

The initial build caught a JSX delimiter error in the focus handler. Early browser checks found narrow activity rows overflowing and a header collision. These were corrected before the final matrix. A browser run started before the static files were ready and another missed the Chromium startup deadline. Both were repeated against the completed build. The floating sync control can still cover content at the viewport edge while scrolling. Review its placement in UI-3. The original category icon choices remain data values. Some older product detail panels and other page-specific colors still require migration. The sample product detail screenshot lacks a lifecycle status because the fixture omitted that field.

Physical devices, Safari, assistive technology, a full write-path walkthrough, the full historical regression suite and live or hosted services were not tested. Browser checks do not establish accessibility conformance. No commit or deployment. Await approval for UI-3.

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
