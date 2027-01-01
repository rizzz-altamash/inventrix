# Independent X3 review | 2027-01-01

Baseline 31ec62a7d9d027bcc1af42b771171baaf541249f. This register uses the independent X1 numbering. Historical milestones in PHASE_X_FINAL.md keep their original meaning.

## Decisions and boundaries

| Finding | Decision | Evidence and residual risk |
| --- | --- | --- |
| X1-001 | Fixed | Chromium reproduced a cached 15 after an unseen 10 to 8 receipt and a failed refresh with zero pending edits. The encrypted role snapshot now stores null and stockUncertain for that product in the queue acknowledgement transaction. A later receipt cannot use a null balance. A full validated stream replaces the snapshot. An already recorded receipt preserves newer history. The FIFO still stops optimistic projection at an unsafe edit. The server validates previously queued movements. |
| X1-002 | Fixed | Order by descending creation time and ID. Single positive decimal parameters, limit up to 1,000 and offset up to 100,000. Tied records are stable on unchanged data. Inserts, archives and deletes between requests can still shift offsets. |
| X1-003 | Fixed | Active tenant match, literal case-insensitive SKU and name ranking, ID tie-break and bounded results precede scoped category population. Directory access remains admin-only. Broad substring searches can scan the scoped catalog. |
| X1-004 | Mitigated | See the dependency decisions below and the [advisory ledger](INDEPENDENT_X3_ADVISORIES.md). |
| X1-005 | Fixed | Root-scoped standalone launch at /dashboard with a public manifest and 192 and 512 pixel PNG icons. Keep the existing public shell and network-only API policy. |
| X1-006 | Accepted limitation | Persistent encrypted records require the authorized workspace keys. A fresh browser launch without the original tab unlock requires online authentication. Browsers may restore existing tabs. The session deadline and logout epoch still apply. |
| X1-007 | Accepted limitation | An offline client has no immediate revocation channel. Local expiry and logout bound access. Server handlers recheck membership and permissions when contacted. |
| X1-008 | Accepted limitation | Retain 20,000 rows per collection and 32 MiB per complete stream. Over-capacity refreshes retain the earlier snapshot. Truncation would change exports and reports. Plan a separate history contract before raising the limit. |
| X1-009 | Accepted limitation | Durable stock alerts use leases, recipient tracking and retries on eligible requests. No delivery deadline is possible without traffic. A separate scheduler requires an operational decision. |
| X1-010 | Fixed | Browserslist 4.30.0 and caniuse-lite 1.0.30001835. No stale data warning in the fresh production build. |
| X1-011 | Deferred with justification | Three 390 px runs at 4x CPU throttling recorded 729, 704 and 670 ms of JavaScript execution. Three 1280 px runs recorded 167, 126 and 132 ms. Timing depends on the host and browser. Avoid speculative changes to hydration or the authenticated shell without representative traces. |
| X1-012 | Fixed | SMTP must accept the recipient before the digest changes. A conditional update checks account identity, eligibility, email, credential version and the prior digest. A concurrent successful claim or promotion wins. Delivery and MongoDB are separate systems. A losing email may contain an unusable link. |

## Dependency decisions

The full npm audit fell from 45 affected packages (6 critical, 27 high, 10 moderate, 2 low) to 17 (3 critical, 8 high, 6 moderate). The overlapping production graph fell from 40 (4 critical, 25 high, 9 moderate, 2 low) to 10 (3 critical, 7 high). Counts include ancestors. The ledger records version-specific advisory IDs and affected ranges, including newly applicable ranges after updates.

| Path | Application exposure and decision |
| --- | --- |
| MongoDB adapter 1.1.3 and MongoDB 5.9.2, Mongoose 8.24.15 and MongoDB 6.20.0 | Mongoose 8.16.4 was upgraded for query, projection and object handling fixes. Both drivers retain the critical SRV validation finding. The adapter permits driver 4 or 5 and Mongoose pins ~6.20.0. SRV validation requires 7.8.0 or later. Verify that affected deployments avoid SRV resolution using an approved explicit host list or upgrade the drivers before rollout. TLS alone cannot address [the SRV advisory](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c). The [6.x timeout advisory](https://github.com/advisories/GHSA-77w5-j825-v4qm) requires 6.22.0 or later on that branch. The application sets no timeoutMS. Confirm the URI also omits it. No OIDC callback is configured in code. The OIDC advisory requires 7.9.0 or later. Plan a coordinated adapter and ODM migration. Deployment settings were outside scope. |
| NextAuth 4.24.15 and Nodemailer 7.0.13 | Credentials and JWT sessions use the patched NextAuth line. No OAuth or email provider. The peer requires ^7.0.7. One configured SMTP transport sends structured recipients. The application supplies no raw MIME, arbitrary envelope size, list headers, OAuth2 transport, JSON transport, DKIM input or dynamic SMTP hosts. File and URL access are disabled. Address parser, domain interpretation, reply processing and DNS reuse risks remain conditional on inputs and transport trust. Keep strict single-address validation and trusted SMTP. The full advisory set requires at least 10.1.4 and a compatible authentication dependency strategy. |
| Next 15.5.31, Sharp and PostCSS | Next stays pinned. Its optional Sharp range permits 0.35.6, which removes reported image decoder findings. The scoped PostCSS 8.5.35 override replaces 8.4.31 for stylesheet and source map issues. Review the override on framework upgrades. Only repository styles are built. |
| next-pwa 5.6.0, workbox-webpack-plugin and workbox-build 6.6.0, rollup-plugin-terser 7.0.2, serialize-javascript 4.0.0 | Production dependency classification includes the worker compiler. Build-time serialization of executable values is a risk for untrusted build inputs. Tenant data does not configure the compiler. The plugin requires ^4.0.0. A replacement supporting 7.1.3 or later needs worker update and offline continuity tests. |
| Tailwind Oxide and tar 7.5.24 | Development dependency. Archive traversal, link handling, framing and resource exhaustion risks apply to archive operations. No application archive extraction endpoint. Use trusted build sources. The remaining ranges extend through 8.2.0, outside the parent range. |
| ESLint Next config, TypeScript ESLint and minimatch 9.0.9 | Development-only glob handling, with five inherited TypeScript ESLint entries. No user-provided runtime patterns. Upgrade the lint chain to support minimatch beyond 11.0.7. |
| Zod 4.6.7 and other resolved paths | Zod validates public inputs and clears the reported oversized-input issue. Compatible lock updates address Engine.IO, WebSocket, parser, utility and build chain findings. No Socket.IO listener was found in application source. Keep package updates under normal regression review. |

No production connection, cloud configuration, live provider request, database migration or deployment was part of verification. The residual critical driver exposure requires an owner release decision after configuration review.

## Local results

Node 24.22.1, npm 11.19.1, Chrome 159.0.8154.113, disposable MongoDB 8.0.16 replica sets. The final runner totals were 103 security and application, 33 database and 14 browser entries. All 150 passed with zero failures, cancellations or skips. The previous split was 102, 31 and 14. The 2,300 arithmetic cases are one runner entry.

ESLint and the 48-page production build passed. Next warned about the enclosing temporary copy's lockfile. The tested application source and package lock matched the workspace. The five separate production scripts passed for credentials, public and private routing, offline reports, search and exports, and performance. The generated worker contained network-only same-origin API handling. Chromium found no /api/ request URLs in Cache Storage and loaded the locked dashboard shell when the origin stopped responding. Manifest checks covered launch URL, display, theme and PNG dimensions. No OS installation was attempted.

The baseline interrupted-stock test failed as expected after correcting the fixture's variable scope and stream ordering. The first implementation run exposed an outdated aggregation stub and raw fixture inserts with string IDs. The replacement stub checks the scoped match and stage order. The real database test uses BSON IDs. Page-only network emulation allowed the signed-in fixture shell to reappear on a new navigation. The full outage test also disconnects the HTTP fixture and retains the lock assertion.

The local MIRA regression run passed 42 entries plus one simulated Gemini inventory configuration. Both native smoke configurations passed. The workspace development fixture emitted two static-path diagnostics for the NextAuth catch-all route and one CLIENT_FETCH_ERROR. Their cause remains unverified. The production sign-in check and both end-to-end chat configurations passed. No live inference ran.

The dependency install was confined to disposable copies. Automatic approval review declined a workspace install. The local node_modules directory still reflects the baseline. Use the lockfile in a clean install for review.

## Reproduction

Use Git Bash on Windows in a disposable byte-for-byte copy of the source, including new files, with no real environment files. Build output includes generated public worker files. Use a prepared Python environment under ai-backend/.venv for the gateway checks. Supply local Chrome and disposable MongoDB executable paths through INVENTRIX_BROWSER and INVENTRIX_MONGOD.

~~~bash
export NEXTAUTH_URL=http://127.0.0.1:3000 MONGODB_URI=mongodb://127.0.0.1:1/fixture
export NEXTAUTH_SECRET="$(node -p 'crypto.randomUUID()')"
export NEXT_TELEMETRY_DISABLED=1 PYTHONDONTWRITEBYTECODE=1
export INVENTRIX_AI_ENVIRONMENT=development INVENTRIX_AI_ENABLED=false
npm install --ignore-scripts --no-audit --no-fund --prefer-offline --fetch-retries=1
npm ls postcss sharp --depth=1
npm audit --json --fetch-retries=1
npm audit --omit=dev --json --fetch-retries=1
for group in security database browser; do
  files=()
  for f in tests/"$group"/*.test.mjs; do
    case "$f" in */aiGateway.test.mjs|*/chat.test.mjs) continue ;; esac
    files+=("$f")
  done
  node --test --test-concurrency=1 "${files[@]}"
done
npm run lint
npm run build
node tests/database/production.mjs .
node tests/seo/production.mjs .
node tests/browser/reports.mjs .
node tests/browser/reliability.mjs .
node tests/seo/performance.mjs .
export INVENTRIX_TEST_AI=1
node --test --test-concurrency=1 tests/security/aiGateway.test.mjs tests/ai/recovery.test.mjs tests/ai/workspace-config.test.mjs tests/browser/chat.test.mjs tests/ai/inventory.test.mjs tests/ai/chat-next.test.mjs
INVENTRIX_TEST_AGENT=gemini-fixture node --test tests/ai/inventory.test.mjs
node tests/ai/native-smoke.mjs
~~~

Audit commands return a nonzero status for known advisories. Use the JSON counts. The database suites start their own replicas. Do not point the fixtures at a shared database.

For a manual check, install the local production build from Chromium after an authorized inventory refresh. Verify that the dashboard opens offline in an unlocked session and that a fresh session without keys remains locked. With two authorized fixture clients, queue a sale while offline, change the same balance elsewhere, reconnect and interrupt only the snapshot response. The acknowledged edit should leave the queue once. Check the affected item, an independent item and the dashboard before and after a complete refresh.
