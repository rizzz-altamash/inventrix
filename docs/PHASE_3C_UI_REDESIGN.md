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
| UI-2 | Shared controls, cards, feedback, tables, overlays | Next proposal, awaiting approval |
| UI-3 | Shell, branding, navigation, sync, workspace and profile controls | Preserve permission filters and existing session boundaries |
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
