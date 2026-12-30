# Inventrix search operations

Use this runbook with the owner account. The public checks below are read-only. Verification, submissions, publication and DNS changes are owner actions. No change to an external account is implied by this guide.

## Owner-confirmed status at Phase 4

The owner created the Inventrix URL-prefix property. The domain name provider verified ownership automatically. Sitemap submission succeeded and Search Console discovered one public page. The Google Live URL Test passed with crawling and indexing allowed. Actual Google indexing and rankings remain unconfirmed. Use the existing property for follow-up. The instructions below remain available for recovery and future checks.

## 1. Choose the property

First open [Search Console](https://search.google.com/search-console/) with the account that manages the portfolio. Check the property selector and **Settings → Ownership verification**. Reuse the existing Inventrix property if present. A public Google DNS marker at the parent is only a clue. It cannot identify the account, product or verification status.

| Property | Coverage | Decision |
| --- | --- | --- |
| Domain `rizwi.in` | Portfolio, Inventrix, other subdomains and protocols | Check existing ownership first. Use only if responsible for the whole domain. |
| URL-prefix `https://inventrix.rizwi.in/` | Inventrix HTTPS pages on the canonical host | **Recommended reporting property.** Keeps unrelated portfolio traffic out of product reports. |
| Domain `inventrix.rizwi.in` | All protocols and subdomains below Inventrix | Optional for cross-protocol diagnosis. Avoid a direct TXT record on the current alias. |

If already a verified owner of the parent, use **Add property → URL prefix**, enter the exact HTTPS URL above and continue. Google can automatically verify child properties for a verified parent owner. Confirm ownership in Settings. If only delegated access is available, ask the verified owner for access to the product property. Share only the scope and level needed. See [property coverage](https://support.google.com/webmasters/answer/34592?hl=en) and [verification methods](https://support.google.com/webmasters/answer/9008080?hl=en).

### If verification is still needed

**Parent DNS method.** Only for an authorized owner of the entire domain. Choose **Add property → Domain**, enter `rizwi.in` without protocol or slash, choose TXT and copy the exact value issued by Google for that account. Check the authoritative provider first. If Hostinger manages the zone, open the domain's DNS Zone Editor in hPanel. Add a separate TXT record with Name `@`, the exact issued value and default TTL. Preserve all existing records, including other Google records and email authentication. Wait for propagation, select **Verify**, then return to the product URL-prefix property. Keep the successful record in place. If verification fails, confirm the account, zone and record name before retrying. [Hostinger TXT guide](https://www.hostinger.com/support/1583664-how-to-manage-txt-records-at-hostinger/)

The public check found a CNAME at `inventrix.rizwi.in`. Do not put TXT alongside that CNAME, remove the alias or change nameservers for verification. Recheck the live DNS layout before any edit. [DNS alias rules, section 3.6.2](https://www.rfc-editor.org/rfc/rfc1034.html#section-3.6.2)

**URL-prefix HTML method.** If parent ownership is unavailable, choose **HTML tag** on the product URL-prefix property. Obtain the Google-issued content value. A separately approved implementation could set Next.js homepage `metadata.verification.google` from a deployment setting only when configured. The token would be public in the initial head. Never supply account credentials, invent a value or commit real environment files. After an authorized release, inspect the signed-out homepage source for the exact tag, click **Verify** and retain the tag. No tag is needed when inherited verification succeeds.

## 2. Check the public release

Run in Git Bash before submitting. Compare results with the [phase evidence](PHASE_3D_SEO.md#3d6-search-console-and-external-discovery). These requests require no credentials.

```bash
origin=https://inventrix.rizwi.in
curl -fsS "$origin/robots.txt"
curl -fsS "$origin/sitemap.xml"
curl -fsS "$origin/" | grep -oE '<title>[^<]*|<link rel="canonical"[^>]*>|<meta name="robots"[^>]*>|<h1[^>]*>'
curl -fsS "$origin/auth/signin" | grep -oE '<meta name="robots"[^>]*>'
```

Expect 200 on the homepage, useful HTML, one HTTPS root canonical, indexing allowed and no conflicting X-Robots-Tag. Root URLs with and without the final slash are equivalent. Expect robots to reference the sitemap, one current sitemap entry for the homepage, and noindex on sign-in. Review deployment aliases and [Vercel generated URLs](https://vercel.com/docs/deployments/generated-urls) for unintended indexing before changing any hosting settings. Never submit preview hosts, query variants, credentials, sign-in links, dashboards, supplier documents, API routes or section fragments.

## 3. Submit and inspect

1. Select the exact product property. In [Sitemaps](https://support.google.com/webmasters/answer/7451001?hl=en), check existing submissions. If missing, enter `sitemap.xml` when the origin is already shown, otherwise enter `https://inventrix.rizwi.in/sitemap.xml`. Check the resulting full URL before **Submit**. Record status, last read and discovered URLs. If fetch fails, check status, access challenges, XML and host. A successful read confirms sitemap processing only.
2. Paste `https://inventrix.rizwi.in/` into [URL Inspection](https://support.google.com/webmasters/answer/9012289?hl=en). Record indexed status, last crawl, indexing permission, referring sitemap, user-declared and Google-selected canonical. The selected canonical comes from the indexed report and may be unavailable initially.
3. Run **Test live URL**. Review tested HTML, screenshot and resources for “Inventory, under control.”, the MIRA example, offline instructions, FAQ and public links. Check for a session-only screen or blocked rendering files. A live test cannot predict Google's final canonical choice.
4. If eligible and missing or materially updated, use **Request indexing** once. Recheck later. [Repeated requests do not speed up crawling](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl). Skip resubmission for a current, indexed homepage.
5. Open [Page indexing](https://support.google.com/webmasters/answer/7440203?hl=en). Filter by the submitted sitemap and compare indexed canonical public URLs with the expected set, currently one. Check all known pages separately for accidental exposure. Noindex exclusions on utility pages are intentional. Investigate homepage exclusions, unexpected private entries, soft 404s and alternate canonicals. Compare redirects, internal URLs, sitemap and rendered content before requesting a recrawl. Escalate any actual private exposure immediately.
6. Review [Manual actions](https://support.google.com/webmasters/answer/9044175?hl=en) and [Security issues](https://support.google.com/webmasters/answer/9044101?hl=en) on setup and on alerts. Record the affected scope privately, fix the cause, verify the remediation and request review only when applicable.

## 4. Organic search baseline

Record setup date, release revision if known, property, search type, date range, device, country and classification method. Keep exports in a private location outside Git. Use finalized dates. If history exists, preserve the previous complete 28 days before subsequent edits. Otherwise use the first 28 complete days after setup as baseline and compare the next non-overlapping 28 days. Check crawl issues weekly and compare performance every four weeks. Keep the same filters across periods.

In [Performance → Search results](https://support.google.com/webmasters/answer/7576553?hl=en), select Web, all countries and all devices first. Enable clicks, impressions, average CTR and average position. Save unfiltered totals, then review Queries and Pages separately. Repeat for India and mobile if useful, keeping each comparison separate. Pages show landing URLs receiving Google Search clicks. They do not measure sessions, signups or conversions.

Use the [branded queries filter](https://support.google.com/webmasters/answer/17010961?hl=en) if available and review sample matches. Low-volume sites and sub-properties may lack it. For a reproducible Inventrix-specific alternative, select Queries → Custom (regex) and use `(?i)(inventrix|stoqkify)` with matching and non-matching filters separately. Treat this as a name-match estimate. Review unrelated Inventrix products, developer searches and ambiguous “MIRA” manually. Avoid classifying all MIRA queries as branded. Filtered totals can omit anonymized queries. Never infer non-brand by subtraction. Annotate any classification changes.

Copy this table per comparison. N/A means unknown or unavailable. Only record zero when the report actually shows zero.

| Metric | Baseline | Comparison | Interpretation or next action |
| --- | --- | --- | --- |
| Property, Web filters, dates and release | N/A | N/A | Keep scope consistent |
| Sitemap status, last read, discovered | N/A | N/A | Check fetch failures |
| Indexed intended URLs / expected | N/A / 1 | N/A / 1 | Check each unexpected exclusion |
| Homepage Google-selected canonical | N/A | N/A | Compare with public root |
| Impressions and clicks, all | N/A | N/A | Track absolute changes |
| Branded impressions and clicks | N/A | N/A | Record filter method |
| Non-branded impressions and clicks | N/A | N/A | Group offline, stock and AI intent |
| CTR and average position | N/A | N/A | CTR equals clicks divided by impressions when nonzero. Position varies with query mix |
| Top queries and landing pages | N/A | N/A | Review high-impression, low-CTR pairs by device |
| Mobile field LCP / INP / CLS | N/A | N/A | Record URL group and status |
| Desktop field LCP / INP / CLS | N/A | N/A | Record URL group and status |
| Manual actions, security issues and changes | N/A | N/A | Record review date and owner |

For each important query or page record the exact filter, impressions, clicks, CTR, position and intended next action. Avoid sitewide rank claims from average position. In [Core Web Vitals](https://support.google.com/webmasters/answer/9205520?hl=en), review mobile and desktop separately. Good thresholds at the 75th percentile over 28 days are LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1. Mark insufficient field data as N/A. Keep Phase 3D.5 laboratory results separate.

## 5. Free external discovery plan

Use **Inventrix** consistently and link to [the canonical homepage](https://inventrix.rizwi.in/). A short description for project profiles is “Inventrix is an AI inventory management platform for tracking stock, recording movements offline and reviewing supplier agreements with MIRA.” Use only channels where the owner has publishing rights. No posting or submission is automated.

| Priority | Channel | Owner action and evidence to retain |
| --- | --- | --- |
| 1 | [Portfolio](https://rizwi.in/) | Check the rendered project list first. If absent, add a crawlable “Inventrix inventory management platform” link, brief use case and separate source link. Check the published anchor. |
| 1 | [GitHub](https://github.com/rizzz-altamash/inventrix) | Keep the correct Website field. Consider the description above and relevant topics such as `inventory-management`, `offline-first`, `nextjs`, `langgraph`, `rag`, `mongodb`, `qdrant` and `indexeddb`. Check the public About panel. |
| 1 | Phase 3E README | Replace historical Stoqkify branding and outdated version badges after review. Add Live demo, screenshots, sample-data limits, architecture, evaluation evidence and a link back to the canonical site. Avoid credentials and private screenshots. |
| 2 | Hackathon and LinkedIn | Seek an accurate link on the genuine 2025 event listing if the organizer permits it. Credit the original team and distinguish later MIRA work. Add the project to LinkedIn Featured and share a worked example using fictional data. |
| 2 | Engineering communities | Publish an original article on retrying a 12-unit receipt safely or comparing a 12-day lead time with a 5–10 day range. Explain failure cases, citations and limits. Share a relevant excerpt on DEV or a technical forum only where allowed. |
| 3 | Product and project directories | Consider a single accurate listing on a relevant free directory such as a genuine Product Hunt launch if eligible. Verify rules and free access first. Skip paid placements and reciprocal-link requirements. |

Keep a private log of publication date, public URL, destination and follow-up. Review legitimate links and relevant impressions over time. Avoid purchased links, mass submissions, fake reviews, automated comments, artificial traffic and duplicate articles. See [Google's spam policies](https://developers.google.com/search/docs/essentials/spam-policies).
