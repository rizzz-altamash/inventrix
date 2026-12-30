# Inventrix search discoverability

## 3D.2 metadata and on-page SEO

Started on clean main at `c211828`. Scope covers page titles, descriptions, social previews, icon review and accessible names. No package, session, authorization, database, service worker, theme or animation changes. No deployment. Older entries describe their respective starting points.

| Area | Previous | Current |
| --- | --- | --- |
| Homepage title | Inventrix &#124; Inventory management | Inventrix &#124; AI Inventory Management Software |
| Description | Generic inventory summary | Track stock, queue movements offline and ask MIRA to compare inventory with supplier agreements. Explore Inventrix with a sample workspace. |
| Social metadata | Absent | Homepage Open Graph website and X large image card share one absolute PNG URL and descriptive alternative text |
| Other pages | Generic except Reports | Static route descriptions and titles with the Inventrix suffix. Existing noindex retained |
| Accessibility | Generic preview and portfolio labels | Inventory preview group and developer portfolio link name identify their subjects |

### Implementation and assets

- app/page.js sets the absolute homepage title, summary, Open Graph site identity and X metadata. app/layout.js supplies a title template. The existing app/reports/page.jsx already defines its own title and description. The other client pages use server layouts that return children unchanged. Titles never include query strings, session values or private data.
- Added layout.js under app/activities, app/categories, app/dashboard, app/inventory, app/products, app/search, app/team, app/unauthorized, app/settings/backup, app/settings/notifications and app/auth/{forgot-password,reset-password,select-organization,signin,signup,verify-email}.
- app/LandingPage.jsx changes only two accessible names. The primary headline, supporting copy, heading structure, navigation and decorative SVG remain intact.
- [public/inventrix-share.png](../public/inventrix-share.png) is a static 1200 × 630 rendering using the existing brand mark, stock illustration, Geist fonts and cobalt palette. It uses fictional illustration labels. Refresh manually if branding changes. The existing app/favicon.ico contains branded 16, 32, 48, 64 and 256 pixel entries. No new PWA manifest or installation icons.
- tests/seo/production.mjs extends the production response checks. Documentation covers this file and docs/IMPLEMENTATION_STATUS.md.

### Verification and next steps

3D.0–2 complete locally. Next.js 15.5.31 generated 48 pages. Homepage first load remained 134 kB. The static card is 246,152 bytes. Chrome logged an unrelated default web app installation error during card capture. Verified the saved image visually and checked its PNG signature, dimensions and HTTP content type independently. No CWV or external preview measurements.

Production HTTP assertions passed for 18 unique titles and descriptions, homepage and campaign social tags, icon, canonical, single H1, five H2s, accessible labels, private route exclusions, 404, slash redirect, robots and sitemap. ESLint, git diff --check and all 15 browser suite cases passed. Existing Browserslist, module-format and Git line-ending warnings remain.

Disposable Chromium checks covered both themes at 320, 390, 768, 1024, 1280, 1920 and 3440 px for one H1 and no horizontal overflow. Delayed session, offline preview, MIRA sample, demo dialog, sign-in title and removal of homepage Open Graph tags after navigation, authenticated and anonymous redirects, organization selection, offline lock and locked reload passed with mocked APIs. No runtime or console errors in that flow. No physical device, pixel comparison, live login, live AI, social crawler or Google indexing validation.

Recheck in Git Bash while the local build remains available

```bash
NODE_ENV=production MONGODB_URI=mongodb://127.0.0.1:1/fixture NEXTAUTH_SECRET=local-test-only NEXTAUTH_URL=http://localhost:3128 node tests/seo/production.mjs .next/seo-L5oNuz
```

Review the linked PNG and inspect source on / and /auth/signin. After authorized deployment check the public image URL and actual link previews. Suggested commit `feat(seo): add route metadata and branded Inventrix social previews`. Phase 3D.3 structured data and identity requires approval. 3D.4–7 pending.

## 3D.1 local verification

Approved after 3D.0. Started at `c790fd0506d26e5acc69270d1ec4148f1517347a` on main with this untracked audit document preserved. 3D.0 and 3D.1 are complete locally. 3D.2–7 remain pending. Earlier findings below describe the pre-change baseline.

| Area | Before | Local result |
| --- | --- | --- |
| Initial / HTML | Access screen | One H1, overview, offline and MIRA content, FAQ answers, attribution and links before JavaScript |
| Homepage canonical | Absent | One production root canonical including on the tested campaign variant |
| Search eligibility | No explicit page policy | Home index, follow. All 17 other pages noindex with no canonical |
| Discovery files | Both 404 | robots.txt allows crawling and links to sitemap.xml. XML includes only the HTTPS root, without lastmod |
| Session handling | Homepage blocked on initialization | Public UI remains mounted during initialization. Session destination and offline lock checks remain active |

### Scope and decisions

- app/page.js exports server metadata and renders app/LandingPage.jsx. The original landing return markup matched the starting revision after line-ending normalization. No style, demo timing or copy edits.
- app/layout.js passes the route slot to components/auth/SessionProvider.jsx for the exact homepage path. context/InventoryProvider.js handles signed-in home redirects and avoids rendering a second copy. The lock screen takes precedence once detected. Signed-in users opening / can see public content until the browser resolves their session. This avoids embedding account state in static HTML. No changes to API authorization, persistence, worker code or session credentials.
- app/layout.js defaults to noindex and defines metadataBase. app/robots.js, app/sitemap.js and app/page.js use lib/seo.js for the fixed production URL. Next emits `<link rel="canonical" href="https://inventrix.rizwi.in"/>`. The sitemap adds a root slash. Both parse to the same URL. Future public pages must opt into indexing and sitemap inclusion explicitly.
- tests/seo/production.mjs exercises built HTML over loopback with API requests denied. Documentation changes are docs/IMPLEMENTATION_STATUS.md and docs/PHASE_3D_SEO.md. No package changes.

### Results and limits

- Isolated Next.js 15.5.31 production build passed, 48 generated pages. First load for / reported 134 kB versus the historical 144 kB. No field speed inference. Existing Browserslist and Node module format warnings remain. Initial sandbox font fetch failed and the first isolated copy omitted the MIRA catalog. Retried with font access and the existing sample catalog.
- Production HTTP test passed for /, a campaign URL, all 17 other pages, missing URL (404 with noindex), sign-in slash redirect (308), robots and sitemap. The canonical assertion compares normalized absolute URLs after observing Next's root serialization. Scripts were excluded when inspecting content.
- All 15 cases in tests/browser passed after running Chromium outside the restricted sandbox, including IndexedDB offline behavior. Separate disposable headless Chromium checks used a local production server and synthetic API responses. A delayed session preserved the same H1 node and offline demo step. MIRA sample completion, Try demo dialog, anonymous dashboard redirect, signed-in organization selection and dashboard redirects, offline lock and locked dashboard reload passed. No runtime or console errors in the final flow after correcting the anonymous mock from null to an empty object. Fourteen homepage checks covered both themes at 320, 390, 768, 1024, 1280, 1920 and 3440 px for one H1 and no horizontal overflow. No pixel comparison or physical-device claim.
- ESLint and git diff --check passed. No live credentials, database tests, external inference, production deployment, Search Console, field metrics or external indexing checks in this phase. The prior live audit does not verify these local changes. Preview hosts and alias redirects still need owner review.

Review from Git Bash using the isolated build created in this workspace while it remains available

```bash
NODE_ENV=production MONGODB_URI=mongodb://127.0.0.1:1/fixture NEXTAUTH_SECRET=local-test-only NEXTAUTH_URL=http://localhost:3128 node tests/seo/production.mjs .next/seo-NgyIAd
node --test --test-concurrency=1 tests/browser/*.test.mjs
git diff --check
```

For manual acceptance inspect page source with JavaScript disabled, then enable it and try both demos, sign-in redirects and offline recovery on an isolated device. After a separately authorized release, rerun the anonymous public checks below and inspect host policies. Suggested commit `feat(seo): prerender the public homepage and define crawl and indexing policies`. Next proposed scope is 3D.2 metadata, social previews and semantic review.

## 3D.0 audit and keyword strategy

Started on clean main at `c790fd0506d26e5acc69270d1ec4148f1517347a`. Read-only application and public HTTP inspection. The only new file is this record. No runtime, design, dependency, account or deployment changes. Before and after behavior is identical. 3D.1 awaits approval. Metadata, schema, content, performance, Search Console and final regression work (3D.2–7) remain pending.

Reviewed the tracked tree, project instructions, status, architecture, decisions, roadmap, [UI-11 verification](PHASE_3C_UI_REDESIGN.md#ui-11-final-verification), routing, session boundaries, landing components and PWA configuration. The roadmap introduction still lists 3C as pending. The newer status and UI-11 establish local completion only. The manifest, lock and installed Next.js agree on 15.5.31. No middleware file, custom redirects or rewrites found. Deployment revision and platform overrides are unknown.

### Evidence

Anonymous GETs to inventrix.rizwi.in with redirects disabled, no session, no form submissions. Inspected HTML after excluding scripts. One concurrent sample per URL. Times measure client fetch start to response headers including connection overhead, unsuitable for field or server latency conclusions.

| Request | HTTP | ms | Observation |
| --- | --- | ---: | --- |
| HTTP / | 308 | 1432 | HTTPS / |
| HTTPS / | 200 | 2008 | Access screen, no H1 or FAQ |
| /?utm_source=audit | 200 | 1947 | Same title, no canonical |
| /auth/signin/ | 308 | 1483 | /auth/signin |
| /auth/signin | 200 | 1945 | Access screen |
| /dashboard | 200 | 1928 | Access screen, no inventory observed |
| /robots.txt | 404 | 1812 | HTML with noindex |
| /sitemap.xml | 404 | 1813 | HTML with noindex |
| /inventrix-missing-seo-check | 404 | 1808 | Genuine 404 with noindex |

No X-Robots-Tag observed in these responses. Both redirect targets returned 200. No evidence of a loop on these paths. No alternative marketing route found. Vercel aliases and preview indexing remain unverified.

Locally inspected saved UI-11 production output under `.next/ui11-ELe8ib/.next/server/app/`. Landing page, root layout and session provider source copies matched current files byte for byte. All 18 page documents and the generated error document contained “Checking access”, zero H1s and zero anchor tags outside scripts. Only the error document contained noindex. This is saved build evidence, not a fresh build.

Initial homepage head excerpts

```html
<title>Inventrix | Inventory management</title>
<meta name="description" content="Track products, stock movements and inventory reports with Inventrix."/>
<link rel="icon" href="/favicon.ico" type="image/x-icon" sizes="16x16"/>
```

### Priority and rationale

**Critical — initial content depends on session resolution.** In components/auth/SessionProvider.jsx initial state starts null until a browser effect runs. The root layout wraps every page in this component. Independently, app/page.js returns AccessScreen while useSession loads and redirects users with sessions. Changing only the homepage loading check would leave the first gate intact. A crawler that skips JavaScript misses all marketing copy and links. Google can render JavaScript, so this does not establish exclusion from its index. See [Google rendering guidance](https://developers.google.com/search/docs/javascript/javascript-seo-basics).

**High — separate search eligibility from access control.** Recommend only / for indexing. The six /auth/ pages (signin, signup, forgot-password, reset-password, verify-email and select-organization) are utility routes. Organization selection depends on session state. The other eleven are /dashboard, /inventory, /products, /activities, /categories, /team, /reports, /search, /settings/backup, /settings/notifications and /unauthorized. context/InventoryProvider.js passes / and /auth/ through and gates the rest. lib/authNavigation.js selects sign-in, organization selection or dashboard. A 200 shell is not proof of unauthorized data access. Preserve API authorization and exclude all 27 API handlers from discovery lists. Add initial noindex for all 17 utility and workspace pages. Avoid robots blocks that prevent reading [noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing).

**High — preferred URL and identity.** No metadataBase or canonical found. Use [consistent canonical signals](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) for https://inventrix.rizwi.in/ including campaign variants. Never inherit the homepage canonical on unrelated pages. Keep verified redirects. Check alias policies before any host changes.

**Medium — discovery and presentation.** Missing robots and sitemap do not by themselves prevent crawling. Publish a permissive file pointing to a [one-page sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview) with no invented modification date. app/layout.js supplies generic metadata. Only app/reports/page.jsx overrides title and description. No OG, Twitter cards, JSON-LD, dedicated share image or HTML verification tag found. DNS and account verification unknown. In 3D.2 consider “Inventrix | AI Inventory Management Software” and “Track stock, queue movements offline and ask MIRA to compare inventory with supplier agreements. Explore Inventrix with a sample workspace.” Preserve the headline. In 3D.3 connect WebSite, WebApplication and the named developer using verified links. Keep later MIRA work separate from the 2025 Gold claim. No assumed company, reviews or offers.

**Low — preserve working semantics and review details.** After session resolution, source shows one H1 “Inventory, under control.”, five H2 sections, supporting H3s, header, labelled navigation, skip link, main, sections, articles and footer. Eight native details/summary pairs include answer text. Overview, offline, MIRA, FAQ and main fragment targets exist. Sign-in and signup are links. /auth/signin#demo opens a dialog via AuthLayout JavaScript. The portfolio links to https://rizwi.in. No repository link on the landing page. Preserve the decorative aria-hidden stock SVG and text equivalents. No landing raster image requiring alt found. English language, viewport, focus styles, labelled demo controls and reduced-motion rules exist. Recheck keyboard use, contrast, focus and both themes in browsers. Consider distinguishing the two overlapping offline FAQ questions.

**PWA and performance.** next.config.mjs enables production next-pwa, manual registration from the session provider, five offline shell entries and network-only same-origin API handling. Default XML and same-origin cache rules warrant fresh versus controlled browser checks after deployment. No web app manifest found. Preserve worker registration, lock handling and offline queues. Geist and Geist Mono use next/font. Profile session wait, hydration, inline theme initialization, CSS, font delivery and demo execution before tuning. UI-11 historically measured 144 kB first load for / including 103 kB shared and recorded 266 Chromium viewport checks across both themes, 320–3440 px. No new browser, Lighthouse, field CWV, build, lint, provider or functional test run. No indexing or ranking conclusion.

### Qualitative search research

Public search samples covered brand plus developer, MIRA and BIT Mesra variants, inventory software, offline SME stock tracking, AI supplier questions, RAG and resource scheduling. These samples establish competing intents, not Google positions, volume or difficulty. [Inventrix.io](https://inventrix.io/) already uses the name for live selling and profitability. Pair the name with inventory management, MIRA and Altamash Rizwi. [Zoho Inventory](https://www.zoho.com/inventory/) illustrates broad product intent. [Vyapar coverage](https://www.naestinn.com/services/vyaparapp/inventory-management-software) illustrates offline and sync questions. [Manuka AI](https://www.manuka-ai.co.uk/content-hub/transforming-retail-inventory-management-with-multi-agent-ai-assistants) covers retrieval over supplier policies. [SmartSuite](https://www.smartsuite.com/products/resource-management) illustrates the staffing and capacity intent behind resource management. Avoid implying workforce planning, warehouse automation or unrestricted offline access.

Priorities reflect product fit. Fragments are placements on one URL, never separate sitemap entries.

| Target | Primary | Secondary and variants | Intent | Priority and placement |
| --- | --- | --- | --- | --- |
| / | Inventrix inventory management system | Inventrix, Inventrix AI, AI-powered inventory management, AI inventory management system, inventory management software | Find and evaluate product | P1 title, description, hero support |
| /#overview | stock management software | smart inventory management, inventory tracking software, AI-powered stock management, warehouse inventory management, inventory management for SMEs | Evaluate stock workflows | P2 movement and reporting examples |
| /#offline | offline inventory management software | offline-first inventory management system, inventory management with automatic synchronization, offline stock movement queue | Understand connectivity limits | P1 workflow and reconnect FAQ |
| /#mira | inventory management with AI assistant | Inventrix MIRA, inventory management with supplier document analysis, compare stock with supplier terms | Evaluate evidence and permissions | P1 visible example beside simulation |
| /#faq | multi-tenant inventory management system | role-based stock access, multiple organizations | Evaluate team isolation | P2 membership and privacy answers |
| / footer | Inventrix by Altamash Rizwi | Inventrix BIT Mesra only with verified connection | Identify author | P2 attribution and portfolio |
| Future AI guide | RAG-powered inventory assistant | agentic AI inventory management, agentic RAG inventory management system | Technical evaluation | P2 routing walkthrough |
| Deferred | resource management system | Inventrix resource management system, AI-powered resource management system | Ambiguous | P3 use only with inventory context and query evidence |

For 3D.4 review only, consider /features/ai-inventory-assistant for a worked stock versus contract question, citations and refusal limits, and /features/offline-inventory-management for initial sync, queued edits, conflicts and recovery. Link each from its matching section and back to the demo. Distinct walkthroughs could answer detailed evaluation questions. Maintain against routing and sync changes respectively. Defer if they merely repeat the FAQ. No new route approved.

### Proposed 3D.1 handover

1. Use [Next.js 15 metadata conventions](https://nextjs.org/docs/15/app/getting-started/metadata-and-og-images). In app/layout.js default to noindex. Use a server app/page.js with explicit index and production canonical. Add app/robots.js and app/sitemap.js sharing a fixed origin. No new package.
2. Extract existing home UI to a client component that can prerender. Provide an explicit home-only public fallback during session initialization in components/auth/SessionProvider.jsx and during home session loading. Keep locked state dominant, preserve existing session destination routing, and never pass protected children through the fallback. Check for duplicate mounts, animation restarts and a brief public view before authenticated redirect. Reconsider the boundary if these checks fail. No worker changes.
3. Add isolated HTML and route regression tests under tests/. Check all pages, no-JS content, canonical count, query variants, error codes, robots, XML, absence of private fixture values, hydration, delayed sessions, logout locks, offline reloads, navigation, demo timings and authenticated destinations. Use synthetic sessions, isolated production build, ESLint and whitespace checks. Refresh this record and implementation status. Stop for review.

Owner review after deployment approval should check Vercel host inventory and preview protection, Search Console property access, URL Inspection rendered HTML and selected canonical. Compare branded and non-branded queries by country and device over equal 28-day periods. Validate BIT Mesra association before use. No submission, account operation or external publication performed.

Recheck anonymous evidence from Git Bash

```bash
curl -sS https://inventrix.rizwi.in/ | grep -oE '<title>[^<]*|Checking access|<h1[^>]*>|Common questions'
for path in / /robots.txt /sitemap.xml /auth/signin/ /dashboard /inventrix-missing-seo-check; do
  curl -sS -o /dev/null -w '%{http_code} %{url_effective}\n' "https://inventrix.rizwi.in$path"
done
```

Suggested commit `docs(seo): record Phase 3D.0 crawl audit and keyword strategy`.
