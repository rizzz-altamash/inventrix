# Beta.1 software engineering remediation

**Recommendation — hold production release.** Local evidence covers the application under the locked dependency set. No deployed index inventory, provider configuration, real mail delivery, hosted resource limits or live AI service was verified. No records, dependencies or credentials in the owner's environment were migrated. Beta.2 remains outside this work.

## Baseline and isolation

On 2027-01-02 the starting branch was clean on main at `d4b742df02f8739f7d1ce45ba7b078f99c3f5934`. Windows 10.0.26200, Node 24.22.1, npm 11.19.1, Python 3.14.11, MongoDB 8.0.16 and headless Chrome 159.0.8154.113 were used. Next 15.5.31, React 19.3.1, Dexie 4.0.11 and next-pwa 5.6.0 were locked. Alpha at this revision established 501 Python and 49 + 1 Node AI entries. The pre-edit SDE rerun passed 150/150 in 147.186 s.

The test tree was a Git archive with the working changes overlaid. The isolated install used npm ci offline with lifecycle scripts disabled (793 packages). Python used the isolated Alpha environment. Tests used disposable single-node replicas, loopback services, synthetic accounts and temporary Chrome profiles. Real environment files were excluded. Local logs are under `%TEMP%/Inventrix-Beta1-d4b742d-315` and may expire. They are outside version control.

## Findings and changed files

### A1-01 — Fixed in the application, deployment verification pending

The former read before insert allowed two transactions to observe a free key. The unindexed reproduction accepted 8/8 product requests and 2/8 category requests. With scoped unique indexes the baseline accepted one of each. Both post-change runs accepted exactly one of eight for each resource, with seven HTTP 400 responses and zero scoped duplicate groups. See `bare.log`, `indexed.log`, `after-matrix.log` and `after-indexed.log`.

- `lib/inventoryKeys.js` increments the active organization's version inside the same transaction as a key change. Concurrent attempts contend on this write and the retried transaction repeats the scoped lookup. This adds contention for simultaneous catalog edits in one organization. Stock movements do not acquire this lock.
- `app/api/products/route.js` and `app/api/products/[id]/route.js` check normalized SKUs including archived products. `lib/categoryRelations.js`, `app/api/categories/route.js` and `app/api/categories/[id]/route.js` check trimmed names with English strength-2 collation. Edits exclude their own ID. Duplicate writes return a client error.
- `scripts/inventory-index-review.mjs` shares the definitions and handles absent collections. `scripts/provision-inventory-indexes.mjs` previews by default. It blocks both builds on legacy or malformed data, incompatible definitions, global uniqueness or scoped duplicates. It creates only missing unique indexes on organizationId plus sku (simple) or name (English strength 2), then verifies again. Cross-tenant reuse is valid. Summary output omits record identifiers and business keys.

Database uniqueness remains essential for independent writers. Before rollout, have an authorized operator review the preview on a protected copy, investigate blocked rows and plan any cleanup separately. Schedule writes around index builds. Builds are separate operations, so interruptions can leave one index built. Recheck before retry. No automatic drop, merge or record correction is implemented. Existing conflicts require a separate owner decision.

### A1-02 — Mitigated, advisories unresolved

The lock-only registry audit returned 17 entries overall (3 critical, 8 high, 6 moderate) and 10 production entries (3 critical, 7 high). Counts include inherited findings. See `all.json`, `prod.json` and the [advisory paths](INDEPENDENT_X3_ADVISORIES.md). No package was patched. No exploit or production disclosure was established.

- Both MongoDB drivers (5.9.2 and nested 6.20.0) are in the [SRV advisory range](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c). The nested driver is also affected by the [client timeout advisory](https://github.com/advisories/GHSA-77w5-j825-v4qm). No explicit application timeoutMS option was found. Deployed URI options are unknown.
- `lib/mongoPolicy.js` rejects URI timeoutMS, including mixed-case and encoded option names. `lib/mongodb.js`, `lib/auth.js` and `scripts/demo-db.mjs` enforce it for Mongoose, the authentication adapter and operator scripts. After verifying provider support, use explicit provider seed hosts with TLS and certificate validation, confirm failover, then enable `INVENTRIX_REQUIRE_SEED_LIST=true` to reject SRV. It is opt-in for compatibility. TLS alone on SRV does not remove the DNS dependency. Review independent clients separately. Other driver advisories remain open.
- Nodemailer and NextAuth remain flagged. Structured recipients, disabled file and URL loading and a controlled SMTP transport narrow exposure. No user-selected transport, raw messages, DKIM or OAuth mail flow was identified. Keep mail configuration trusted and restrict outbound access. These controls cannot establish safety against all parser or SMTP issues.
- The Workbox, next-pwa, terser and serialize-javascript chain runs in the build. Restrict build configuration and inputs to reviewed sources. Keep lint tooling on trusted inputs. Review patched versions under separate authorization before release and repeat the affected suites.

### A1-03 — Fixed

`app/api/search/route.js` ranks literal, case-insensitive exact category matches before limiting candidates and uses a deterministic ID tie-breaker. It counts additional authorized matches only when a candidate window fills. This can add count queries for broad searches. Admin-only directory access and product ranking remain in place. With two earlier partial hits and limit 1, the baseline returned a partial title and total 1. Both post-change matrices returned Bright and total 3. The replica test also uses mixed case.

### A1-04 — Fixed

`app/api/user-preferences/route.js` handles JSON parse failure and null before reading the boolean. Null changed from HTTP 500 to 400. Empty, malformed, array and scalar inputs receive 400 without a write. A valid false still returns 200 and persists only for the signed-in membership.

### A1-05 — Mitigated

The existing capacity contract worked. `app/api/inventory/snapshot/route.js` now checks both counts before loading product pages. Limits remain 20,000 per collection, 32 MiB combined and a 40-second page-loop deadline. HTTP 200 can end in a capacity frame. Only a complete terminal frame authorizes snapshot replacement.

`app/api/reports/route.js` iterates the ordered movement cursor in the snapshot transaction. `lib/financialReport.js` tracks each product's opening and closing balances, continuity and monetary totals in minor units. This removes the full history arrays and keeps one chain per distinct product plus the cursor batch. Catalog materialization, sorting, scan time and transaction duration still grow. There is no measured heap reduction or hosted latency guarantee.

| Local scenario | Before | After |
| --- | --- | --- |
| 20,000 products | Complete, 7,101,220 bytes, 1,580 ms | Same bytes, 2,763 ms |
| 20,001 products | Capacity, 21 bytes, 47 ms | Same frame, 80 ms |
| Report values at those sizes | 40,000 and 40,002 in 408 and 347 ms | Same values in 675 and 699 ms |
| One product and 20,001 recent sales | Additional stress case | Capacity only, 21 bytes. Report in 1,566 ms, 20,001 sales, revenue 40,002 and average cost 10,000.50 |

See `capacity.log`, `after-capacity.log` and `heavy.log`. Reruns overlapped other suites. Do not infer a speedup or a production budget from single runs. Check eligible row counts, bytes, memory and transaction deadlines on representative infrastructure before higher-volume use. No infrastructure or limit increase was made.

### A1-06 — Mitigated, original workspace drift unresolved

`scripts/check-locked-dependencies.mjs` compares direct installed versions against lock entries without writing. The isolated install matched all 34 direct versions. The original installation still fails the check. Replacing it would violate the isolated-install restriction. Use the locked isolated tree for verification. This direct check alone does not attest transitive contents.

| Package | Owner installation | Locked and tested |
| --- | --- | --- |
| mongoose | 8.16.4 | 8.24.15 |
| next-auth | 4.24.11 | 4.24.15 |
| nodemailer | 6.10.1 | 7.0.13 |
| zod | 4.0.8 | 4.6.7 |

SHA-256 values matched before and after.

| Path | SHA-256 |
| --- | --- |
| package.json | 2F19BE41F4D808FEC7973E7FB4C0F89A8F5FC96FD6D094B1208A36A7051C63F4 |
| package-lock.json | ABC895DC1D5718689E051FEA59E0A9150DB43F9AB214766ED093AF1AA830461B |
| ai-backend/pyproject.toml | 975DB1BF5CA3053B609CC005A9635E6D3EC8958D5C852EC16DEDB52E4A6FE82A |
| ai-backend/uv.lock | 8647957299B9F4EED03090BDE5F0205BF3F6FEE6A4D0B50BC78C89D22FF5330D |

### A1-07 — Mitigated, disconnected revocation is an accepted limitation

`lib/offlineSession.js` rechecks the stored authorization and original generation, verification time, expiry and keys when the running tab checks access. Previously a removed unlock or a clock moved before verification could leave the running callback true while reload denied access. Both paths now deny those cases. This does not provide a trusted clock or instant remote revocation. Existing encrypted records can remain for authorized recovery. Same-origin scripts can access unlocked keys. Inline hydration scripts, browser session restore and unattended terminals remain risks.

Use separate browser profiles, explicit logout and a shorter build-time `NEXT_PUBLIC_OFFLINE_AUTH_HOURS` for shared devices where appropriate. Default 24 hours is bounded by session expiry and the maximum is 168 hours. Test background tabs and restored sessions under actual device policies. Evaluate stricter script CSP separately.

## Verification and reviewer handover

All 24 changed source, script and test files matched the isolated tree by SHA-256. This report records evidence and decisions. `docs/IMPLEMENTATION_STATUS.md` links the handover. No AI source, UI component, offline database schema, service worker policy, manifest or lockfile changed.

| Check | Final evidence |
| --- | --- |
| SDE | 159/159, 0 skipped or cancelled, 189.268 s in final-suite.log. Includes all 150 original entries and 9 additions |
| Python AI | 501 passed in 464.63 s with warnings treated as errors, python.log |
| Node AI | 49/49 in ai.log plus 1/1 simulated Gemini integration in fixture.log, 0 skips |
| Native AI smoke | Disabled and enabled workspace startup passed, 7,425 and 8,560 ms in native.log |
| Independent checks | Alpha 71/79 to Beta 79/79. HTTP and persistence 53/53, no indexes 11/11, indexed 11/11, capacity 4/4. Verified each JSON pass field |
| Build and ESLint | Exit 0, 48/48 static outputs, build.log and final-lint.log |
| Six production scripts | 6/6 exit 0. Database login and private scope, SEO and 17 gated pages, concurrent stock dialog, reports, reliability and performance. See outcomes.txt and after-tests-* logs |
| Independent Chrome | Both scripts passed. Ten routes at 390 and 1280 pixels each showed no reported overflow or page errors. See after-pages.log, after-offline-final.log and confirmed.log |
| Provisioning CLI | Missing-index preview exited 1, bad flag rejected, two applies and final preview succeeded on an empty disposable replica in cli.log |

The replica suite covers scoped reads and writes, role changes, transaction rollback, overselling, replay, reconciliation and notification recovery. Browser checks exercised private exports, both CSV downloads, mobile navigation, staff redaction and denied export, report charts, optimistic updates and conflicts. An initial focused run stalled on a disconnected Mongoose mock. The mock now exposes cursor methods and disables buffering for that stub. The isolated test and full suite subsequently passed. No original assertion was removed.

In Chrome a queued receipt of three survived a real offline reload with seven visible and four in MongoDB. Reconnection applied it once. Logout survived an offline reload and completed on reconnect. A separate account saw its own data. The first fixed-delay observation for products still showed the dashboard. A repeat waited for the requested URL and heading and checked the path and absence of the previous item on all six offline routes. Inventory, dashboard, products, activities, reports and backup passed. This establishes eventual navigation in the tested profile. It does not establish a fixed navigation time.

A lower-load repeat measured 2,228 and 59 ms for the two catalog snapshots and 547 and 486 ms for the two catalog reports. The movement-heavy report repeated in 752 ms with identical results. A separate deterministic comparison of 1,000 generated histories against the original financial function returned identical objects. Local mobile LCP ranged from 1,824 to 7,544 ms under shared load and 1,220 to 2,556 ms on repeat. Repeat desktop LCP ranged from 820 to 840 ms. See repeat-* logs. No performance threshold is certified.

### Regression file map

- `tests/database/tenancy.test.mjs` adds five cases for preview and idempotence, duplicate blocking, exact category search, oversized movement history and unindexed API races. Index removal in the last test is confined to the test-owned replica.
- `tests/security/authorization.test.mjs` adds one preference case. `tests/security/inventoryIsolation.test.mjs` adapts scoped aggregation, tenant version and cursor mocks.
- `tests/security/beta.test.mjs` adds three cases for MongoDB options, package drift and movement history including gaps and overflow.
- `tests/browser/scenarios.mjs` adds running-tab assertions to the existing browser entry.

### Manual verification in Git Bash

From a clean, disposable copy containing these edits, no real environment files and only fixture configuration, use the following commands. The offline install requires a populated npm cache. Use the existing local MongoDB executable and Chrome for replica and browser tests.

~~~bash
npm ci --offline --ignore-scripts --no-audit --no-fund
node scripts/check-locked-dependencies.mjs
node --test --test-concurrency=1 tests/database/tenancy.test.mjs tests/security/{authorization,inventoryIsolation,beta}.test.mjs
npm run lint
NEXT_TELEMETRY_DISABLED=1 MONGODB_URI=mongodb://127.0.0.1:1/fixture npm run build
~~~

1. With an explicitly selected disposable application database, run `node scripts/provision-inventory-indexes.mjs`. A missing or blocked index exits 1. Review the counts. Only on a clean fixture run the same command with `--apply` twice and preview again. Expect verified indexes. Never run the fixture sequence on live data.
2. Create two partial Bright matches before Bright. Search with limit 1 and check the exact title and total 3. Send JSON null to preferences as a signed-in fixture user and verify 400. Toggle notifications off and reload.
3. In a synthetic organization repeat the offline four-to-seven receipt, refresh, reconnect, confirm one movement and sign out offline. Reopen while disconnected, reconnect and switch accounts. Check exports and reports for the current tenant only.
4. Before release verify deployment indexes, driver and mail exposure, a trusted locked build, hosted memory and latency, and shared-device policy. Review outstanding advisories with the owner. No deployment, commit, push or Beta.2 work was performed.

Suggested commit message — `fix(inventory): enforce scoped keys and protect search, reports and offline sessions`
