# Tenant database verification and index transition

## Phase X3 relationship checks

Run the tenancy replica suite to verify scoped category counts, cycle and orphan prevention, reciprocal reparenting and concurrent assignment versus deletion. The category list combines a scoped category query with one active-product count aggregation. A category version increment coordinates relationship writes in transactions. Movement queries default to page 1 and 50 rows, cap pages at 100 rows and reject offsets above 100,000. Equal timestamps are ordered by descending movement ID. No new index or migration is required.

## Phase 2G rollout

Review query plans on representative synthetic data before scaling. Check organization, active status and SKU equality, then name equality with English collation at strength 2. Bounded returned rows do not guarantee bounded documents examined. A missing compatible index can increase latency. No hosted index changes were made.

## Phase 2F rollout

Confirm replica-set transaction support and test streaming through the target host before enabling production traffic. Use synthetic workspaces to verify proxy buffering, duration and response size. Pages are 250 rows. Limits are 20,000 active products, 20,000 movements and 32 MiB combined. Do not interpret a size failure as a complete subset. Check refresh latency and database reads for the expected organization size. No database migration is required. No live settings were changed.

Optional Next.js build setting `NEXT_PUBLIC_INVENTORY_REFRESH_SECONDS=300` controls periodic refresh. The allowed range is 60–1800 seconds. Redeploy clients and the endpoint together. Do not clear site storage or downgrade to a first-page client while edits are pending. Verify the [alert index](#phase-2e-rollout) separately.

## Phase 2E rollout

No automatic index creation, historical rewrites or reseeding. Before rollout, separately authorize a review of the organization currency, sale facts, index catalog and query plan. Confirm INR on demo organizations. Preserve legacy USD and unknowns. Existing movements without sale snapshots and products without valuation history can yield unavailable metrics. Do not infer missing historical prices from today's catalog.

If the equivalent partial index is absent, an authorized operator can use this mongosh command in the verified target database. This reduces scans when a first-page request checks for due alerts. Do not drop conflicting indexes automatically.

```js
db.products.createIndex(
  { organizationId: 1, "stockAlert.due": 1 },
  { partialFilterExpression: { "stockAlert.due": { $exists: true } } }
)
```

Verify the hosting runtime supports awaited post-response work and test controlled inbox delivery separately. During rollback, preserve pending jobs and movement facts. Older versions may repeat notifications and omit sale snapshots. Avoid mixed writers.

## Isolated test

Use Node 24.22.1 or a compatible release with synchronous module hooks and disposable temporary directories. Provide a trusted MongoDB Community Server executable on PATH or select its absolute path for this command in Git Bash on Windows.

```bash
INVENTRIX_MONGOD='C:/path/to/mongod.exe' npm run test:db
npm run test:security
```

The [launcher](../tests/database/replica.mjs) starts a new loopback-only single-member replica set with a randomly named temporary directory and set name. It verifies the child identity before initialization. It never accepts a database URI, reads an environment file, starts a system service or resets a pre-existing database. The unauthenticated listener is for isolated development machines with synthetic data only. The process stops and disposes its own temporary directory after the run. A missing binary fails the test.

The [database suite](../tests/database/tenancy.test.mjs) runs the application models, queries, transactions and selected route handlers. SMTP and the NextAuth HTTP boundary are simulated. Browser sign-in, delivery, deployment settings and the Atlas catalog need separate evidence. A single local replica cannot test distributed failover.

## Gross sales reconciliation preview

Phase 2D changes future writes only. Use a separately authorized read-only snapshot or a disposable copy. Do not run repairs against production as part of this review.

1. Select one organization by BSON ID. Include both active and archived products. For each product read movements matching both organizationId and productId, ordered by timestamp and ID. Keep each organization separate.
2. Check for a known opening, complete retention, unambiguous ordering, matching previous and new balances and a final balance equal to currentStock. Flag old direct edits, deleted history, unexplained gaps and malformed or unclassified outbound reasons. Reconcile gaps with independently retained source records. A balanced ledger alone cannot prove completeness.
3. Record the sum of positive whole quantities with type out and reason sale and the latest timestamp of those rows. Exclude returns, transfers, losses and adjustments. Show the recorded sum, latest observed sale, stored totalSold and lastSold side by side with coverage and discrepancies. Missing evidence means unknown lifetime sales. Do not infer a zero balance or fabricate dates.
4. Keep the preview private and read-only. Any correction requires independent evidence, a backup, separate owner authorization and a reviewed migration. No counters were backfilled.

## Read-only review before a separately approved migration

1. Identify the intended deployment and database with the owner. Keep onboarding disabled. Obtain explicit authorization before accessing any remote service. Use a read-only account for review and avoid logging URIs or records.
2. Capture exact collection options and index definitions, including names, key order, uniqueness, collation, partial predicates and sparse settings. Check products, categories, inventory movements, memberships, organizations, users, organization selections and rate-limit buckets. Treat a missing collection as a separate provisioning case.
3. Run [reviewInventoryIndexes](../scripts/inventory-index-review.mjs) only with an already authorized native MongoDB Db handle. This helper performs listIndexes, counts and aggregations. It has no connection or write path. Budget for collection scans. A timeout, permission failure or missing collection is an incomplete review.
4. Stop on malformed keys, invalid ownership, scoped duplicates or conflicting index definitions. Check SKU uppercase and trimmed category names. Missing ownership is unsupported and inaccessible in Phase 2A. Explicit null is invalid and can collide with missing keys in a unique compound index. Independently check that organization IDs resolve, and that category parents, products, movements, creators and memberships agree with their intended organizations. The helper checks BSON types, not referential integrity.
5. Verify unique account email, organization slug, code hash and organization/user membership pair. Verify expiresAt TTL of zero on selection and rate-limit collections, and the sparse verification hash index. Check the movement query indexes against the schema. Record metadata and counts only.

## Future supplier mapping review

Phase 1D used [synthetic relationships](../ai-backend/tests/fixtures/supplier_catalog.json) only. This review is independent of the index transition below. No supplier migration or remote inspection is authorized.

1. Resolve O02 with the owner, including supplier versus vendor identity, multiple suppliers, preferred links, overrides and who verifies mappings. Confirm date boundaries and conflicting agreement policy separately.
2. With separate authorization, inventory embedded supplier fields by organization and product ID. Keep contacts private. Leave legacy, unowned, missing and ambiguous records unresolved. Never merge identities across organizations or derive a verified mapping from a name alone.
3. Review candidate mappings with authorized owners. Preserve source IDs, approval provenance and an explicit unresolved list. Rehearse idempotent staging on a disposable clone. Verify document ownership, scope, version conflicts, tenant isolation, product reassignments and reconciliation counts.
4. Before any live writes, obtain approval for a specific mapping, backup, validation criteria and rollback. Keep embedded fields intact. A rollback must disable the new read path and restore the approved mapping snapshot while preserving subsequent edits. No deletion or automatic backfill is part of this plan.

## Proposed transition

- Leave any historical unowned rows untouched and inaccessible. Do not infer ownership from creation order, email or role. Moving or retiring any records requires a separately reviewed mapping and owner approval.
- Schedule a write pause, including offline replay, and obtain a verified restore point. Recheck duplicate counts and the index catalog after writes stop. If there is no usable backup or write pause, postpone the change.
- With explicit approval, build the unique product index on ordered keys organizationId then sku with simple comparison, and the unique category index on organizationId then name with English collation and strength 2. Keep existing global uniqueness during the build. Check the exact resulting definitions and corresponding query indexes. Avoid blanket syncIndexes or dropIndexes operations.
- Retire only the individually approved global SKU and category name constraints from the captured catalog after verifying replacements. Preserve unrelated indexes. Recheck scoped uniqueness, legacy denial and tenant isolation in a disposable clone before resuming writes. Do not enable onboarding as part of this operation.

## Rollback boundary

Before retiring a global constraint, leave it in place if any check fails. After retirement, keep writes paused and recheck global duplicates under the **original** comparison rules, including partial or sparse predicates. The helper's global duplicate counts use the planned comparison rules and are an early warning only. If clear, recreate the exact original unique definitions and verify them before switching application versions. Keep scoped indexes until their removal is separately approved.

After two organizations reuse a key, restoring a global unique index can fail. Disabling onboarding alone does not undo those writes. Keep scoped constraints, block incompatible application rollback and choose a forward repair or a separately authorized restore with reconciliation of intervening writes. Never merge, rename or discard records automatically.
