# Phase 3A | MIRA branding and chat experience

## Reviewer handover

MIRA means Multi-source Inventory Retrieval Assistant. This frontend phase keeps the left-side native dialog, server authorization, mode flags and memory-only history. It changes no backend code, environment values, data, dependencies or service configuration. There is no cold-start retry, deployment or repository publication.

| Area | Previous experience | Phase 3A |
| --- | --- | --- |
| Identity | Generic sparkle and inventory assistant title | Lucide Sparkles on the launcher and header, Bot on welcome and loading, route or evidence headings on replies |
| First question | Basic prompt list | Context and role-specific introduction, icon cards and an explicit label for the recruiter's read-only refusal example |
| Conversation | Inline bold and code | Escaped bold and inline code plus fenced code and simple pipe tables with local scrolling. PDF-backed text and citation excerpts stay literal |
| Feedback | Plain text statuses | Distinct partial, missing, denied and clarification labels, error styling, animated pending mark, cancellation and existing server retry guidance |
| Documents | Light-only controls | Theme-aware file status rows, selection states, preview controls, product cards and expandable citations |
| Layout | Fixed-width cap and viewport height | 30rem maximum width, visual viewport sizing, safe-area padding, independently scrollable history, focus and reduced-motion styles |

The application has no active global theme switch in the inspected sources. MIRA follows the system color preference using Inventrix's indigo and slate palette. The provider warning remains at the start of the model-enabled conversation. Connectivity and countdown information stay outside that scroll area. The panel retains the existing 500-character question limit, 12-turn history and 120-second offline privacy deadline.

## Files

- Added `components/assistant/Mira.jsx`, `components/assistant/mira.css` and this report.
- Updated `components/assistant/Conversation.jsx`, `Response.jsx`, `PdfUpload.jsx` and `RecruiterDemo.jsx` for presentation. `app/globals.css` imports the scoped styles. `components/auth/DemoAccounts.jsx` changes only the name in the existing notice.
- Updated `tests/browser/chat.jsx`, `tests/browser/chat.test.mjs` and `tests/ai/demo.html` for branding, style loading and new assertions.
- Updated `ai-backend/README.md` and the workspace chat, decision, roadmap, implementation status and evaluation documents in `docs/`.

## Local verification

| Check | Result |
| --- | --- |
| Chromium chat workflow | 1 pass. Admin and staff actions, recruiter preview and selection, eight agreements, PDF management, independent citations, structured, semantic and hybrid replies, cancellation, reset, access loss, reconnect, expiry, isolation, unsafe markup, table and code rendering, refusal, insufficient evidence and 429 guidance |
| NextAuth chat route | 2 passes. Both modes used disposable MongoDB. Workspace mode included six seeded demo accounts and the sign-in browser fixture |
| Inventory agent fixture | 1 pass with eight simulated cases, including partial evidence and refusal |
| Workspace configuration | 1 pass |
| AI gateway security | 20 passes |
| ESLint | Passed across app, components, hooks, context, lib, models, scripts and tests |
| Production build | Isolated Next.js 15.5.31 build with synthetic settings and workspace mode, 45 pages generated |

The 25 Node passes count each runner case once. They do not repeat the historical 591-test Phase 2 acceptance suite. The browser fixture stubs file operations. The separate workspace integration exercises signed routes. No live Gemini, database or vector service was used.

The first sandboxed browser run returned no result. An isolated rerun exposed a vertical entrance animation shifting the recruiter picker during its centering check. Removing the picker translation restored the existing assertion. The initial sandboxed build could not fetch the existing Geist fonts. The isolated build with font access succeeded. Node module-type and stale Browserslist warnings remain.

Inspected synthetic Chrome renders at 1366×768, 768×1024, 390×844, 375×680, 360×740 and 320×400 across light and dark settings. The panel, conversation and composer had no measured horizontal overflow in those checks. Narrow placeholder sizing was adjusted after inspection. Chrome confirmed Tab focus between header actions, Enter submission, Escape closure and suppressed welcome animation with reduced motion. These checks do not cover real mobile software keyboards, installed PWA behavior, screen readers, Safari or live hosted responses.

## Icon and reply heading revision

Removed the custom mark and repeated assistant name. The recruiter route takes priority. Other headings describe available evidence without inferring a route from the prompt. Re-ran the Chromium chat workflow with icon, loading and three reply heading checks. It passed. Explicit JSX lint passed and light welcome and dark combined-answer screenshots were inspected. The full build and broader regression counts above predate this follow-up.

## Manual review

1. Use an isolated workspace with test accounts and provider doubles. Open Ask MIRA from the header as admin and staff. Check that inventory summary is absent for workspace staff and that an account without inventory access has no launcher.
2. Switch system appearance and reduced motion. Check the welcome screen, Tab order, Enter, Escape, narrow landscape layouts, an installed PWA and a real on-screen keyboard.
3. Try stock, agreement and comparison fixtures. Expand several citations and scroll a wide table and code block. Check that the composer remains reachable.
4. Attach up to three fictional text PDFs. Compare items, remove a file and verify the separate confirmation for deletion in disposable storage. Preview one recruiter agreement, activate all eight and exit back to workspace history.
5. Cancel a delayed request and check the restored draft. Check a simulated 429, reset the conversation, then disconnect after a reply. Verify reauthorization before restoration and clearing after 120 seconds offline.

Suggested commit message

`feat(chat): introduce MIRA branding and responsive inventory assistant UI`

Stop after Phase 3A. Phase 3B requires owner approval.
