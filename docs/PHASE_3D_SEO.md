# Inventrix search discoverability

## 3D.7 final acceptance

Started on clean main at `f72271bca5885a95bcefb0880e3ff3323c20088c`. Phase 3D.0–7 local verification is complete. This is a technical acceptance record. Search Console ownership, Google indexing, Google-selected canonical, rankings, field performance and external rich-result eligibility remain unverified. No release, account action or new public pages.

### Scope and open finding

The final pass changed tests/seo/production.mjs, docs/IMPLEMENTATION_STATUS.md and this record. No runtime, design, package, schema or service changes. The HTTP suite now isolates MongoDB startup, checks for a reflected synthetic cookie marker, conflicting homepage HTTP indexing directives, heading jumps, missing image alt attributes, required destinations and the sitemap namespace. This marker check supplements the access tests and cannot prove absence of every possible leak.

**Open content issue.** The owner is considering offline-first Reports. The current offline introduction says only MIRA needs connectivity. The FAQ and app/reports/ReportsClient.jsx still require an online no-store request to load financial reports. Retained the owner's wording pending a decision. Until offline reports are implemented, the accurate description is “Reports and MIRA need internet access.” Future work needs separate approval and checks for administrator permissions, workspace switching, freshness and sign-out. Do not interpret the landing copy as implementation evidence.

### Evidence by environment

| Check | Outcome |
| --- | --- |
| Local production | Next.js 15.5.31 matched manifest and lockfile. Isolated build generated 48 pages. Homepage 19.4 kB route, 134 kB first load, 103 kB shared. No new performance claims beyond 3D.5. |
| Local HTTP suite | Root and campaign variant passed. One H1, five H2s, eight FAQ entries, valid fragment targets, 16 decorative carton references, canonical, title, description, social preview and favicon. All 17 other pages returned the access shell with noindex and unique metadata, without homepage social tags, canonical or JSON-LD. Genuine 404, 308, robots and single-entry sitemap passed. |
| Structured data | One graph, four linked entities, both supplied developer profiles. Local domain and range checks passed for 29 values against the saved 3D.3 Schema.org vocabulary. No external validator submission. |
| Public website | Anonymous requests to the canonical host and campaign variant returned 200 with the same root canonical, index/follow, H1, FAQ, X card marker and four graph nodes. Robots, sitemap, PNG, favicon, portfolio and GitHub returned 200. HTTP and sign-in trailing slash returned 308 to their expected targets. Missing route returned 404 with noindex. All 17 gated pages returned 200 shells with noindex and no homepage canonical, OG or JSON-LD. Search and notification settings passed on retry after initial timeouts. No authenticated production calls or API writes. |
| Node | 174 passed across 27 files, zero failed, cancelled or skipped. Includes disposable replica credentials, six seeded demo accounts, tenant and role isolation, products and stock workflows, Chromium IndexedDB, recovery and gateway behavior. Both NextAuth workspace configurations passed. |
| Python | 88 passed with warnings treated as errors across access, inventory, chat, guardrails and Gemini guardrail fixtures. This was a targeted backend run. No live Gemini, Qdrant or hosted cold-start measurements. |
| Chromium | JavaScript-disabled DOM included the H1, offline, MIRA, FAQ and skip link. With scripting enabled, both themes at 320, 390, 768, 1024, 1280, 1920 and 3440 px passed single-H1 and overflow checks. Keyboard menu opening, tab focus, Escape and focus return passed after supplying the missing Enter text in the test driver. Reduced motion disabled carton animation. All three preview tabs, offline replay, FAQ jumps, hybrid MIRA simulation, Try demo, metadata removal, mock redirects and locked offline reload passed. No runtime or console errors in the final flow. |
| Code quality | ESLint and Git whitespace checks passed. Existing Browserslist age, Node module-format and Git line-ending warnings remain. |

### Visual comparison

The 167 compared application, configuration and catalog files matched the optimized 3D.5 build byte for byte. Expanded FAQ screenshots matched at 390 px in both themes. Normal-motion 1280 px full-page captures differed only in the moving top carton region, including after a longer wait. Repeating both desktop comparisons with reduced motion yielded identical decoded pixels. These checks cover the sampled states only. Temporary PNGs are under the isolated build directories, outside Git.

### Reviewer reproduction

From Git Bash with a trusted disposable MongoDB binary and Chrome set via INVENTRIX_MONGOD and INVENTRIX_BROWSER, use the existing test environment. The production HTTP command uses the temporary local build while available.

```bash
node --test --test-concurrency=1 tests/{ai,browser,database,security}/*.test.mjs
(cd ai-backend && .venv/Scripts/python.exe -m pytest -q -W error --tb=short --show-capture=no tests/test_{access,inventory,chat,guardrails,gemini_guardrails}.py)
NODE_ENV=production NEXTAUTH_SECRET=local-test-only NEXTAUTH_URL=http://localhost:3128 node tests/seo/production.mjs .next/seo-final-x6G9Ab
node node_modules/eslint/bin/eslint.js --ext .js,.jsx,.mjs app components hooks context lib models scripts tests --no-cache
git diff --check
```

Manually check both themes on a phone, keyboard and screen-reader navigation, offline replay and sample questions. Use isolated accounts for workspace checks. Physical devices, Safari, Firefox and assistive technology were not verified in this pass. Follow the [Search Console runbook](SEARCH_CONSOLE.md) for owner verification, submission and the 28-day baseline. Phase 3E and offline Reports remain separate decisions. Suggested commit `test(seo): strengthen production checks and record final acceptance`.

## 3D.6 Search Console and external discovery

Started on clean main at `7d65928`. Added [the owner runbook, baseline and external discovery plan](SEARCH_CONSOLE.md) and updated this register and docs/IMPLEMENTATION_STATUS.md. No source, configuration, dependency, DNS, account or publication changes. Earlier “not deployed” notes describe prior sessions. Public responses now exhibit the updated SEO features. The deployed revision and deployment date are unknown.

### Public evidence on 2026-12-30

Anonymous GETs used no account or session. Compared with the initial 3D.0 public audit.

| Check | Earlier evidence | Current observation |
| --- | --- | --- |
| [Homepage](https://inventrix.rizwi.in/) | Access screen, no canonical | 200 HTML with H1, Platform title, index and follow, production root canonical, JSON-LD and reusable carton markup. No Google verification tag observed. |
| [Robots](https://inventrix.rizwi.in/robots.txt) | 404 | 200 text with production sitemap reference |
| [Sitemap](https://inventrix.rizwi.in/sitemap.xml) | 404 | 200 XML with one loc for the canonical homepage |
| [Sign-in](https://inventrix.rizwi.in/auth/signin) | No explicit exclusion | 200 HTML with noindex and no canonical or JSON-LD observed |
| [Social image](https://inventrix.rizwi.in/inventrix-share.png) | Absent | 200 image/png |

No X-Robots-Tag observed on the sampled URLs. A Google verification marker exists in the parent DNS TXT set. The Inventrix host uses a CNAME. No TXT content was logged. Neither observation verifies owner access. Check existing parent ownership before any DNS edit, then add the HTTPS product URL-prefix property if absent. No app token mechanism justified at present.

The public [repository](https://github.com/rizzz-altamash/inventrix) already has the canonical Website field and an AI inventory platform description. The public API returned an empty topics list. The README retains Stoqkify and a Next.js 14 badge despite installed Next.js 15.5.31. Defer that correction to Phase 3E. No Inventrix link was found in the [portfolio](https://rizwi.in/) initial HTML or the first four same-origin script checks. Dynamically loaded projects remain unverified. Confirm the rendered list before adding a link.

No authenticated reports, Google-selected canonical, rankings, traffic, ownership, security status or field metrics were available. The baseline remains N/A pending verified access. No verification, submission, indexing request, outreach or publication performed. No browser regression or build rerun for documentation-only changes. Phase 3D.0–6 local work complete. Owner setup remains outstanding. Phase 3D.7 final regression verification requires approval.

Suggested commit `docs(seo): add Search Console setup and organic discovery monitoring`.

## 3D.5 performance and Core Web Vitals

Started on clean main at `b8d1c42`. Built both variants from the current source because the earlier artifact used different hero copy, offline copy and homepage title. Preserved the owner's current wording and adjusted the stale title expectation in tests/seo/production.mjs to “Inventrix | AI Inventory Management Platform”. One content issue remains outside this performance change. The offline introduction says only MIRA requires internet. The FAQ and app/reports/ReportsClient.jsx show that loading financial reports also needs a network request with no-store. Recommend “Reports and MIRA need internet access.”

### Scope and result

app/StockIllustration.jsx now defines two carton drawings in SVG defs and references them at all 16 original positions. This removes repeated markup and React hydration nodes. Browsers still paint all 16 cartons. The animated carton retains its dedicated transform and reduced-motion CSS. tests/seo/production.mjs checks the decorative SVG, definitions and references. tests/seo/performance.mjs is a standalone local measurement harness. Documentation changes cover this file and docs/IMPLEMENTATION_STATUS.md. No packages, instrumentation in the app, session logic, service worker, storage, theme, font settings, demo timings or assets changed.

| Production build evidence | Baseline | Optimized |
| --- | ---: | ---: |
| Hero SVG descendants in document DOM | 212 | 88 |
| Inline SVG characters | 14,444 | 4,906 |
| Initial HTML bytes on disk | 81,999 | 72,461 |
| HTML encoded response bytes | 15,176 | 15,009 |
| JS encoded body bytes over 4 s | 206,651 | 206,700 |
| Next route size / first load | 19.3 / 134 kB | 19.4 / 134 kB |

Three blocking resources, 14,988 encoded CSS bytes and two WOFF2 font requests totaling 52,396 encoded bytes in both builds. JS resource totals include browser requests during the observation period and differ from Next's first-load estimate. The HTML transfer saving was 167 bytes. Keep the change for the smaller document tree. The timing sample cannot establish causality.

### Local lab measurements

Chrome 159.0.8154.113 against isolated Next.js 15.5.31 production builds on loopback. Three paired viewport rounds per build, baseline first. Mobile used 390 × 844, 4× CPU slowdown, 80 ms latency and 500,000 bytes/s download. Desktop used 1280 × 900, native CPU, 20 ms and 2,500,000 bytes/s. Both used DPR 1, disabled HTTP cache, cleared origin storage and bypassed worker interception through DevTools. API calls and MongoClient.connect were mocked only in the test process. An initial collector error and exploratory run with a refused local MongoDB connection were excluded. Both final runs used the same corrected harness.

Next's bundled web-vitals collector ran only in the test browser. Four seconds of page load preceded pointer interactions with the inventory preview, offline demo and FAQ. INP describes these three scripted interactions. Session request start is an observable client startup marker, not an isolated React hydration duration. Values below are medians in milliseconds except unitless CLS.

| Metric | Mobile before | Mobile after | Desktop before | Desktop after |
| --- | ---: | ---: | ---: | ---: |
| TTFB | 84.3 | 83.8 | 23.6 | 22.8 |
| FCP | 776 | 628 | 332 | 312 |
| LCP | 1492 | 1232 | 816 | 776 |
| INP | 64 | 48 | 32 | 32 |
| CLS | 0 | 0 | 0.00087 | 0.00087 |
| Last font response | 944 | 863 | 228 | 200 |
| Script execution | 786 | 704 | 162 | 160 |
| Longest startup task | 473 | 434 | 89 | 70 |
| Session request start | 2804 | 2403 | 559 | 521 |

LCP was the H1 throughout. Mobile LCP samples were 2236 / 1300 / 1492 before and 2488 / 1176 / 1232 after. Desktop samples were 816 / 800 / 828 before and 796 / 776 / 764 after. The slowest mobile run worsened and approached 2.5 s. A 434 ms median longest task still deserves profiling on physical hardware. Do not infer a field pass or a percentage speedup. No field data, Lighthouse score, production latency or indexing result was measured.

Local cache headers showed one year immutable caching for sampled hashed JS, CSS and font files, s-maxage=31536000 on public HTML and max-age=0 on the share PNG. Hosted CDN behavior remains unverified.

### Verification and reproduction

Both builds generated 48 pages. Production HTTP regression suite and ESLint passed. Chromium fixture checks passed for both themes at 320, 390, 768, 1024, 1280, 1920 and 3440 px, one H1, no horizontal overflow, rendered carton bounds, reduced motion, expanded FAQs, fragment links, hybrid MIRA preview, Try demo, redirects and offline lock/reload. No runtime or console errors in that flow. Compared four settled first-view PNG pairs at 390 and 1280 px. Both desktop themes and mobile dark matched exactly. Mobile light differed in 7,055 pixels by at most one level per RGB channel. No full animation comparison, physical-device, screen-reader, live login or live AI test.

Git Bash commands while the isolated builds remain available. Run serially with other workloads idle. The harness writes perf.json, screenshots and a disposable browser profile inside each build directory. It uses the installed Next web-vitals bundle and Chrome DevTools, which should be rechecked after upgrades.

```bash
export NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
export MONGODB_URI=mongodb://127.0.0.1:1/fixture NEXTAUTH_SECRET=local-test-only NEXTAUTH_URL=http://localhost:3128
node tests/seo/performance.mjs .next/perf-Mnqdve
node tests/seo/performance.mjs .next/perf-45brIV
node tests/seo/production.mjs .next/perf-45brIV
```

All 15 browser suite cases passed. Git whitespace checks passed with existing line-ending warnings. Existing Node module-format and Browserslist warnings remain. Review both themes, the moving carton and reduced motion on a phone. After authorized deployment compare field data when available. Suggested commit `perf(landing): reuse SVG carton drawings and measure homepage performance`. Phase 3D.6 Search Console preparation requires approval. No account, DNS or deployment actions taken.

## 3D.4 content and internal linking

Started on clean main at `a868216`. The owner had added LinkedIn to the Person identity. Preserved lib/structuredData.js unchanged. tests/seo/production.mjs now expects both supplied profiles regardless of order and checks landing content, all eight disclosures, repository destination and unique fragment targets. The LinkedIn URL is owner-provided. Link ownership and external reachability were not independently retested.

### Content decisions

- app/LandingPage.jsx keeps “Inventory, under control.” and the section order. The hero now describes a concrete low-stock question. Overview copy covers inclusive low-stock thresholds, movement history and administrator reports. Inventory management remains the primary intent. General resource planning would suggest unsupported staff scheduling capabilities.
- app/OfflineShowcase.jsx connects the initial online sync to a 12-notebook delivery and describes retry protection in everyday language. FAQ answers separate offline prerequisites from conflict handling on reconnect. Reports and MIRA still require connectivity.
- app/MiraShowcase.jsx puts an actual seven-day delivery question above the simulation. This explains how the AI inventory assistant compares stock with supplier agreements without requiring interaction. Existing Agentic RAG and guardrail details remain visible.
- FAQ answers link directly to #offline and #mira. The routing answer links to the public source repository. The existing footer portfolio, developer attribution and award remain unchanged. No added navigation items, CSS, timing, demo logic, account changes, dependencies, public routes or sitemap entries. Documentation changes cover this record and docs/IMPLEMENTATION_STATUS.md.

### Local verification

Next.js 15.5.31 generated 48 pages with 134 kB first load for the homepage. Production HTTP tests passed on the homepage, campaign variant, 17 gated routes, 404, redirect, discovery files and assets. Initial HTML included the new copy, eight FAQ summaries, both profile URLs in the graph and unique targets for every fragment link. ESLint, git diff --check and all 15 existing browser cases passed. Existing Node module, Browserslist and line-ending warnings remain.

Disposable Chromium opened all eight answers and checked one H1 and no horizontal overflow across 320, 390, 768, 1024, 1280, 1920 and 3440 px in both themes. Inspected light 1280 and dark 390 screenshots. Both FAQ jumps, the simulated hybrid scanner answer, delayed session, offline preview, Try demo, sign-in metadata, redirects, offline lock and locked reload passed with mock APIs and no runtime or console errors. No pixel comparison, physical device, live AI, external ranking, field performance or deployment verification.

Recheck from Git Bash while this build is available

```bash
NODE_ENV=production MONGODB_URI=mongodb://127.0.0.1:1/fixture NEXTAUTH_SECRET=local-test-only NEXTAUTH_URL=http://localhost:3128 node tests/seo/production.mjs .next/seo-ihtWLZ
```

Open both FAQ demo links using the keyboard and try the seven-day question in the sample chat. Suggested commit `feat(seo): clarify inventory workflows and link FAQs to interactive demos`. 3D.0–4 complete locally. 3D.5 performance measurement awaits approval. 3D.6–7 pending.

### Public page assessment

No new pages approved or created. Priorities are qualitative product-fit judgments. Start with the first two only if the owner approves original walkthroughs. Search Console data after deployment can help decide which to prioritize.

| Proposed URL | Target and intent | Original content and expected value | Links and maintenance |
| --- | --- | --- | --- |
| /features/ai-inventory-assistant | AI inventory assistant, evaluate evidence | Compare a 12-day scanner lead time with a 5–10 day range. Show citations, uncertainty and why MIRA cannot place an order. High value for detailed product evaluation. | From Ask MIRA, back to the sample prompt and demo. Recheck when sample agreements, routing or permissions change. |
| /features/offline-inventory-management | Offline inventory management software, learn recovery | Walk through initial sync, a delivery from 36 to 48 units, duplicate retries and a conflicting adjustment. High value for warehouse connectivity questions. | From Offline and reconnect FAQ, back to workflow. Retest against queue and session changes. |
| /features/inventory-management | Stock management software, compare capabilities | Follow one item through receipt, sale, low-stock alert and administrator valuation. Moderate value only with a distinct worked example. | Link from Overview to the walkthrough and back to demo. Recheck reporting rules. |
| /features/multi-tenant-workspaces | Multi-tenant inventory management system, assess access | Show fictional admin and staff invitations, independent permissions and workspace switching. Moderate value for team onboarding. | Link from membership FAQ to guide and back to account setup. Maintain with role and onboarding changes. |
| /about | Inventrix by Altamash Rizwi, identify project | Original hackathon system, later MIRA milestones, verified credits and sources. Defer until a sourced timeline adds to the footer. | Footer to about, then portfolio, repository and home. Maintain milestone dates. |
| /features | Inventory management features, navigate comparisons | Defer until several guides exist. Organize by stock, connectivity, access and evidence without repeating home. | Link from Overview and each guide. Maintain every destination as guides evolve. |

## 3D.3 structured data and identity

Started on clean main at `1bacc4e`. Previously no JSON-LD was present. The initial homepage now includes one static Schema.org graph. No visible UI, metadata title, authorization, runtime dependency, worker or service changes.

- app/page.js emits the graph before the landing component. lib/structuredData.js links WebSite → WebApplication, both to Person, and SoftwareSourceCode → WebApplication via targetProduct. Stable IDs are independent of host and campaign parameters. Serialization escapes less-than characters per [Next.js guidance](https://nextjs.org/docs/15/app/guides/json-ld). No request or session inputs.
- The [portfolio](https://rizwi.in/) returned 200 with the developer name and GitHub profile link. GitHub confirmed the [repository](https://github.com/rizzz-altamash/inventrix) is public. The README still uses the historical Stoqkify name, pending Phase 3E. The award follows the owner and visible footer, scoped to the original 2025 system before MIRA. No independent organizer verification.
- The site image uses the existing brand favicon. The application image uses the social PNG. [Logo](https://schema.org/logo) does not list WebApplication as a domain. Browser requirements describe actual storage and sync constraints. The action opens the demo account selector. No claim of registration-free access to private data.
- Omitted Organization without evidence, BreadcrumbList without visible breadcrumbs and FAQPage because the general product FAQ adds little to this identity graph. No invented price, review or rating. The [Google software app rich result](https://developers.google.com/search/docs/appearance/structured-data/software-app) requires additional evidence. No eligibility or ranking claim.
- tests/seo/production.mjs checks JSON parsing, graph references, scope, exclusions and escaping. Documentation changes are docs/PHASE_3D_SEO.md and docs/IMPLEMENTATION_STATUS.md.

### Local evidence

Isolated Next.js 15.5.31 build passed with 48 pages, 134 kB homepage first load. Production HTTP suite passed for the homepage and campaign variant, 17 non-marketing pages, missing page, slash redirect, social metadata, assets, robots and sitemap. Only home contained JSON-LD. A disposable check compared 28 emitted property values, inherited domains and ranges against the [Schema.org vocabulary](https://schema.org/version/latest/schemaorg-current-https.jsonld). This was a local vocabulary check. No upload to external validators.

Chromium with mock APIs confirmed one graph on home and removal at sign-in, both themes at seven widths from 320 to 3440 px, no horizontal overflow, delayed session, offline preview, MIRA sample, Try demo, destination redirects, offline lock and locked reload. No runtime or console errors in that flow. ESLint and whitespace checks passed. Existing Browserslist, Node module-format and line-ending warnings remain. No full historical suite, physical devices, live AI, production deployment, external rich results test or indexing check.

Recheck from Git Bash while this isolated build is available

```bash
NODE_ENV=production MONGODB_URI=mongodb://127.0.0.1:1/fixture NEXTAUTH_SECRET=local-test-only NEXTAUTH_URL=http://localhost:3128 node tests/seo/production.mjs .next/seo-bKEqfw
```

After authorized release inspect source on / and /auth/signin. Check the public URL in Schema Markup Validator and Google Rich Results Test separately. Preserve the distinction between vocabulary validity and rich result eligibility. Suggested commit `feat(seo): link Inventrix, its developer and public source in homepage JSON-LD`. 3D.0–3 complete locally. 3D.4 content and internal linking awaits approval. 3D.5–7 pending.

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
