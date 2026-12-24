# Tenant database verification and index transition

## Isolated test

Use Node 24.22.1 or a compatible release with synchronous module hooks and disposable temporary directories. Provide a trusted MongoDB Community Server executable on PATH or select its absolute path for this command in Git Bash on Windows.

```bash
INVENTRIX_MONGOD='C:/path/to/mongod.exe' npm run test:db
npm run test:security
```

The [launcher](../tests/database/replica.mjs) starts a new loopback-only single-member replica set with a randomly named temporary directory and set name. It verifies the child identity before initialization. It never accepts a database URI, reads an environment file, starts a system service or resets a pre-existing database. The unauthenticated listener is for isolated development machines with synthetic data only. The process stops and disposes its own temporary directory after the run. A missing binary fails the test.

The [database suite](../tests/database/tenancy.test.mjs) runs the application models, queries, transactions and selected route handlers. SMTP and the NextAuth HTTP boundary are simulated. Browser sign-in, delivery, deployment settings and the Atlas catalog need separate evidence. A single local replica cannot test distributed failover.

## Read-only review before a separately approved migration

1. Identify the intended deployment and database with the owner. Keep onboarding disabled. Obtain explicit authorization before accessing any remote service. Use a read-only account for review and avoid logging URIs or records.
2. Capture exact collection options and index definitions, including names, key order, uniqueness, collation, partial predicates and sparse settings. Check products, categories, inventory movements, memberships, organizations, users, organization selections and rate-limit buckets. Treat a missing collection as a separate provisioning case.
3. Run [reviewInventoryIndexes](../scripts/inventory-index-review.mjs) only with an already authorized native MongoDB Db handle. This helper performs listIndexes, counts and aggregations. It has no connection or write path. Budget for collection scans. A timeout, permission failure or missing collection is an incomplete review.
4. Stop on malformed keys, invalid ownership, scoped duplicates or conflicting index definitions. Check SKU uppercase and trimmed category names. Missing ownership is the shared legacy namespace. Explicit null is invalid and can collide with missing keys in a unique compound index. Independently check that organization IDs resolve, and that category parents, products, movements, creators and memberships agree with their intended organizations. The helper checks BSON types, not referential integrity.
5. Verify unique account email, organization slug, code hash and organization/user membership pair. Verify expiresAt TTL of zero on selection and rate-limit collections, and the sparse verification hash index. Check the movement query indexes against the schema. Record metadata and counts only.

## Proposed transition

- Preserve existing test users and inventory in the legacy namespace. Do not infer ownership from creation order, email or role. Moving or retiring any records requires a separately reviewed mapping and owner approval.
- Schedule a write pause, including offline replay, and obtain a verified restore point. Recheck duplicate counts and the index catalog after writes stop. If there is no usable backup or write pause, postpone the change.
- With explicit approval, build the unique product index on ordered keys organizationId then sku with simple comparison, and the unique category index on organizationId then name with English collation and strength 2. Keep existing global uniqueness during the build. Check the exact resulting definitions and corresponding query indexes. Avoid blanket syncIndexes or dropIndexes operations.
- Retire only the individually approved global SKU and category name constraints from the captured catalog after verifying replacements. Preserve unrelated indexes. Recheck scoped uniqueness, legacy access and tenant isolation in a disposable clone before resuming writes. Do not enable onboarding as part of this operation.

## Rollback boundary

Before retiring a global constraint, leave it in place if any check fails. After retirement, keep writes paused and recheck global duplicates under the **original** comparison rules, including partial or sparse predicates. The helper's global duplicate counts use the planned comparison rules and are an early warning only. If clear, recreate the exact original unique definitions and verify them before switching application versions. Keep scoped indexes until their removal is separately approved.

After two organizations reuse a key, restoring a global unique index can fail. Disabling onboarding alone does not undo those writes. Keep scoped constraints, block incompatible application rollback and choose a forward repair or a separately authorized restore with reconciliation of intervening writes. Never merge, rename or discard records automatically.
