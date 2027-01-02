# Inventrix architecture

## Beta.2 follow-up and evidence boundary

MIRA expands a limited set of unambiguous references from the last successful reply inside the active workspace thread. Only the new question with a validated SKU or the existing PDF selection crosses the request boundary. History, quantities and grants are never accepted as proof of access. The gateway checks current membership and signs fresh requests. FastAPI repeats predicate checks and verifies evidence. An offline or ambiguous reference grants no additional capability. See [Beta.2](BETA_2.md) for the controlled language vocabulary, partial answers and outstanding limitations.

## Independent X3 reconciliation and password recovery

When an unseen movement receipt starts from a different stock balance, the encrypted role snapshot carries a null quantity and a product-specific stockUncertain flag. The same transaction removes the acknowledged edit. Readers suppress provisional stock for that product and dependent FIFO entries. New movements require a reliable balance. A complete validated replacement stream restores the quantity. Daily backups retain their original timestamp and coverage.

Password recovery sends a candidate link before promoting its digest. The promotion checks the account, email, eligibility, prior digest and credential version. SMTP failure preserves the existing link. A concurrent reset invalidates the promotion. See the [independent X3 register](INDEPENDENT_X3.md).

## System and workflow guide

Start with [workspace access](#workspace-access), follow a [stock movement](#movement-commit-and-replay), then compare [report reconciliation](PHASE_4_OFFLINE_REPORTS.md#report-reconciliation) with [MIRA execution](WORKSPACE_CHAT.md#workspace-request-lifecycle). The phase records below preserve earlier design decisions.

~~~mermaid
flowchart TD
    subgraph Browser
      UI[App Router screens] <--> H[Inventory provider]
      H <--> D[Encrypted IndexedDB]
      UI --> C[MIRA dialog]
    end
    H --> W[Next.js route handlers]
    C --> W
    W --> A[Session and membership checks]
    A <-->|Scoped business operations| M[(MongoDB)]
    A -->|Signed AI requests| F[FastAPI workspace]
    F -->|Inventory reads| M
    F --> S[(Security state)]
    F --> G[Gemini]
    F --> L[LangGraph]
    L --> R[Agreement retrieval]
    R --> G
    R --> Q[(Qdrant)]
    F -->|Temporary uploads| Q
~~~

The [inventory provider](../context/InventoryProvider.js) binds the client to the current selection. [Production caching](../next.config.mjs) keeps selected page shells available and sends API requests to the network. The [AI gateway](../lib/aiGateway.js) holds the signing key. [FastAPI](../ai-backend/app/workspace.py) separates read-only business access from security state and optional upload writes. The diagram shows enabled integrations. Hosted AI acceptance remains open.

### Workspace access

~~~mermaid
flowchart TD
    V[Verified registration] --> O{Onboarding choice}
    O -->|Create| A[Approved administrator]
    O -->|Join with valid code| P[Pending staff request]
    P -->|Admin approves| S[Approved staff]
    P -->|Admin rejects| X[No access to this organization]
    A --> L[Credentials sign-in and workspace selection]
    S --> L
    L --> R{Active account, organization and approved membership?}
    R -->|No| X
    R -->|Yes| G{Required permission?}
    G -->|No| X
    G -->|Yes| T[Organization-scoped query and projection]
~~~

An existing user can also request a second membership. A rejected request leaves other approved memberships intact. [Provisioning](../lib/organizationOnboarding.js) and [team review](../lib/team.js) manage these transitions. [Session selection](../lib/membershipSession.js) records the chosen organization on the server. A recovery session without a selection cannot read inventory.

On protected requests, [authorize](../lib/authorization.js) rejects stale workspace headers and checks the current membership ID. [resolveOrganizationAccess](../lib/organizationAccess.js) reloads grants. [inventoryScope](../lib/inventoryScope.js) binds queries, new records and references to the organization. Staff snapshots exclude product cost and movement cost fields.

### Offline session and initial sync

~~~mermaid
sequenceDiagram
    participant T as Active tab
    participant W as Next.js
    participant D as Dexie
    T->>W: Request keys for the selected workspace
    W->>W: Recheck membership and permissions
    W-->>T: Role cache key and optional queue key
    T->>T: Remember tab identity, epoch and expiry
    T->>D: Open user and organization database
    D-->>T: Existing role snapshot and permitted edits
    T->>W: Request inventory after queue replay
    W->>W: Read products and movements in one snapshot
    W-->>T: Ordered frames and final counts
    T->>T: Validate offsets, IDs, limits and totals
    T->>D: Encrypt current snapshot and daily copy if due
    D-->>T: Notify live query subscribers
~~~

This shows a successful online unlock. [readTab](../lib/offlineSession.js) can reuse a valid tab record. A matching epoch, unexpired session and absence of pending logout are required. [SessionProvider](../components/auth/SessionProvider.jsx) locks locally on sign-out and retries server sign-out after reconnection. A changed workspace remounts the provider. Pending edits remain in their owner's database. Offline access cannot discover a remote revocation until contact resumes.

[Snapshot streaming](../app/api/inventory/snapshot/route.js) emits completion after transaction commit. [loadInventory](../lib/workspace.js) rejects interrupted or inconsistent frames before replacement. [openInventory](../lib/db.js) uses AES-GCM with owner and record labels, role-specific current and daily snapshots, and a separate encrypted queue for managers.

### Movement commit and replay

[Product creation](../app/api/products/route.js) checks category ownership, thresholds and reserved SKUs. One transaction inserts the product and its opening balance adjustment. [Catalog edits and archiving](../app/api/products/%5Bid%5D/route.js) use scoped updates. Subsequent quantity changes follow the movement path.

~~~mermaid
sequenceDiagram
    participant T as Inventory tab
    participant D as Dexie
    participant W as Movement API
    participant M as MongoDB
    T->>D: Validate and append encrypted operation
    D-->>T: Project valid queue prefix over cached stock
    T->>T: Acquire Web Lock or database lease
    T->>D: Read first sequence number
    T->>W: Submit operation ID and expected workspace
    W->>W: Authorize stock management
    W->>M: Begin transaction and look up scoped receipt
    alt Matching receipt
        M-->>W: Resolve scoped movement matching receipt and actor
    else New valid movement
        W->>M: Read active product and validate balance
        W->>M: Commit receipt, movement and guarded stock update
    else Changed adjustment or mismatched receipt
        W-->>T: Conflict
        T->>D: Mark first edit for review and stop replay
    end
    opt Valid acknowledgement
        W-->>T: Operation ID, stock and role-filtered movement
        T->>D: Reconcile once and dequeue atomically, await full refresh
    end
~~~

A local acknowledgement checks the movement ID and existing history. A matching prior balance advances to the receipt balance. An unseen mismatched transition marks the stock unavailable until reconciliation. An incomplete update cannot establish an authoritative snapshot. Only a validated, committed stream restores full coverage. A receipt whose movement cannot be resolved returns a retryable failure. Queue projection stops before the first invalid entry and reports the number blocked separately from the rejected head. The daily snapshot remains independent.

[enqueue and drain](../lib/db.js) preserve FIFO order. Absolute counts carry expected stock. A matching retry after a lost response uses the receipt keyed by user, organization and operation ID. The [movement handler](../app/api/inventory/movement/route.js) compares the request digest and captures sale prices inside the transaction. Email delivery runs outside it.

A 400, 404 or 409 marks the head for [review](../components/SyncManager.js). Archiving a reviewed entry retains it separately. A transient failure leaves the entry available for retry. The [sync hook](../hooks/useInventory.js) responds to connectivity and visibility changes. Cross-tab live queries update projections while the server receipt protects against duplicate commits even if a lease expires.

## Phase 3B | MIRA readiness

The browser calls [the readiness route](../app/api/ai/ready/route.js) before initiating a chat, a PDF upload batch, a confirmed revocation or a recruiter preview or activation. The [gateway](../lib/aiGateway.js) checks origin, configuration, authenticated session, workspace, membership, permissions and the dedicated rate limit. It sends one private, uncached GET to the fixed AI origin at /ready. No browser cookies, user identifiers, service assertions or business inputs go to FastAPI on this path. The gateway validates a bounded JSON response and rechecks access before returning 204.

The standard ASGI entry point distinguishes process health from disabled (424), unavailable (503) and ready (200). See [dependency checks](NATIVE_RENDER.md). Temporary multi-file semantic answers compare the selected evidence to the full bounded authorized scan. Missing pages, passages or requested topics downgrade the result. The service quotes source text and does not resolve conflicting clauses by guessing.

The [browser controller](../components/assistant/recovery.js) is the sole retry owner. The existing chat endpoint still authorizes and signs operations independently. The UI supplies its expected membership and selection as a stale-session check. They grant no access. The [phase report](PHASE_3B_REPORT.md) describes timing, abort behavior and the limits of duplicate prevention.

## Phase 2F inventory synchronization

The [snapshot endpoint](../app/api/inventory/snapshot/route.js) authenticates the current workspace and requires inventory read access. A single private, network-only NDJSON response carries 250-row keyset pages ordered by descending ObjectId. A read-only MongoDB snapshot transaction covers scoped active products, movements and their populated references. Staff projections exclude costs. Alert state stays private. The final frame contains both counts and is emitted only after commit. Recheck authorization on every new request. The endpoint also schedules a due alert check.

The [client](../lib/workspace.js) checks offsets, descending unique IDs per list, size limits and final counts, then orders records by creation or movement date with a stable ID tie-break. Missing, interrupted or oversized responses cannot replace a healthy snapshot. The server stops above 20,000 rows per list or 32 MiB combined, or when the page loop exceeds its 40-second budget. The client bounds each sync at 45 seconds. A complete snapshot includes all active products and all movements for that read. This is a portfolio limit. Very large workspaces require a new strategy before rollout. A refresh fetches the full snapshot and is not incremental.

[Dexie](../lib/db.js) saves the encrypted current and due daily snapshot in one transaction. The queue remains separate. Confirmed FIFO entries update local balances as receipts arrive, even if the subsequent refresh fails. New edits overlay the snapshot. An incomplete legacy cache stays readable with a warning. Legacy daily backups are refreshed on the next complete sync. Concurrent tabs serialize through Web Locks or a 60-second lease. A waiting tab may reuse a newer complete snapshot when its queue is empty.

The [hook](../hooks/useInventory.js) checks the refresh deadline every five seconds while mounted. Visible connected clients refresh on startup, visibility return, reconnect, manual request and after queue replay. Default interval is five minutes. Temporary failures preserve the cache, display a stale warning and retry after 5, 10, 20 seconds and so on up to the smaller of the normal interval and 320 seconds. Capacity errors wait for the regular interval. Storage problems require explicit retry. Missing authentication and permissions lock access. Workspace changes require fresh context. Conflict review still pauses later queued edits. A browser opened from an offline-only profile still reauthenticates on reconnect.

## Phase 2E.1 financial and notification corrections

Catalog prices support at most two decimal places. Stock and sale calculations use integer minor units. Unexpected historical precision suppresses unsupported metrics. No records are rewritten. CSV movement columns distinguish signed stock change from an adjustment target. Failed recipients are deferred until the remaining eligible readers have had a turn. After a batch round, unsuccessful recipients become eligible again with bounded delay. Delivery still depends on inventory traffic.

## Phase 4 offline financial reports

The workspace inventory hook refreshes the admin-only reports endpoint after queue processing and inventory refresh. Report retrieval can also run when inventory storage or refresh fails. A report failure leaves inventory synchronization independent. Authorization failures lock access. The browser stores a separate AES-GCM snapshot under reports:admin using the owner label and admin cache key. The store rejects older report timestamps. Report data stays outside inventory backups and service worker API caches.

A valid offline tab can reopen the Reports shell and decrypt the saved report. The original period and sales figures remain fixed. With a complete active catalog and a fully applied, unblocked queue, the UI recalculates only the stock section from the inventory projection. It never reapplies quantities. Blocked queues leave the server report unchanged. The next server response replaces the previous report. See [Phase 4](PHASE_4_OFFLINE_REPORTS.md) for evidence and limitations.

## Phase 2E alerts and financial reporting

For active products, low stock means current quantity at or below minimum, including zero. Zero is the out-of-stock subset. Distinct badges prioritize zero. Use the same predicate in local inventory, MongoDB expressions, AI tools, CSV and reports. The dashboard describes loaded stock including pending edits. The dashboard export uses the synchronized server snapshot. Activities export covers the filtered loaded rows after an online membership and export permission check. The shared serializer allowlists columns, quotes each field, doubles quotes, guards formula prefixes and uses CRLF. Downloads add a UTF-8 BOM. Staff exports exclude financial costs.

[Alert processing](../lib/stockAlerter.js) embeds a hidden pending job in the affected product write. Creation uses a healthy baseline. Threshold changes can create or clear jobs. Healthy to low, healthy to zero and low to zero create events. Same-state writes preserve a pending job. Recovery, partial recovery from zero and archival invalidate stale mail. Restore starts without a job. Public demos are suppressed. Next.js after awaits one claim following the response. The first active product page can drain one due job in the same organization. A two-minute lease protects the claim. Each batch selects up to five active verified accounts with approved opted-in admin or inventory reader memberships. Successful recipient IDs are checkpointed. A failed batch retries after one minute, doubling to one hour. A newer state supersedes old work. Delivery requires traffic and a running invocation. A crash between SMTP acceptance and checkpoint can duplicate a message. Delivery in progress cannot be recalled.

[Financial reporting](../lib/financialReport.js) reads a single organization using a snapshot transaction. Current active units times current selling price and cost yield stock value and inventory cost. Their difference is potential gross profit. Product margin divides unit spread by positive selling price. Period sales cover the preceding 30 times 24 hours, start inclusive and end exclusive, using the movement timestamp. Count only outbound sales, including products archived later. Recorded selling price and unit cost times quantity give gross recorded revenue and COGS. No payment, discount, tax, refund or exchange-rate inference. Gross margin is gross profit as a percent of positive revenue. Missing sale prices, costs or matching currency, or no sales, suppress sales metrics. Returns increase units without a financial reversal and suppress ratios.

Average inventory cost is the mean of opening and closing costs. Reverse the period ledger from closing stock and require continuous quantities and a known stable valuation basis. New products start at zero with an opening adjustment. Cost edits and archive changes invalidate the affected window. Legacy records without a basis block average cost. Divide period COGS and gross profit by positive average cost for turnover and GMROI respectively, both displayed as multiples. Preserve historical currency. See [rollout checks](DATABASE_VERIFICATION.md#phase-2e-rollout).

## Phase 2D inventory integrity

[Product input](../lib/productRules.js) restricts creation and partial edits to typed fields. SKU values normalize to trimmed uppercase ASCII letters, digits and hyphens (1–64). Prices must be finite and nonnegative. Counts are nonnegative safe integers. Minimum must be below maximum. Maximum is a planning threshold, not a physical capacity. The edit endpoint validates the full merged document and matches both prior thresholds on update. Stock and derived counters cannot be assigned by metadata clients.

An opening adjustment (including zero) and its product commit together. The authenticated actor and organization own both records. For all later changes use [stock movements](../app/api/inventory/movement/route.js). [Shared rules](../lib/stockRules.js) apply positive inbound or outbound quantities, directional transfer quantities or an absolute adjustment including zero. The latter requires expectedStock. Only out with sale advances gross sales and lastSold. A customer return is inbound. Transfers have no paired warehouse transaction. Activity labels show the signed balance difference. Raw adjustment quantity remains the target count.

DELETE on a product archives it. PATCH with action restore requires inventory management access, the scoped original category and a valid product. The archive list uses status=archived. SKU uniqueness includes archived products. Active searches, alerts, inventory reports and AI stock reads omit archives. Movement history remains accessible by scoped product ID. Category removal checks archived references as well.

[Dexie](../lib/db.js) validates before insertion, including reference (100), notes (500) and location fields (100 each). An accepted operation receipt still replays after archive. A new request for an archived product returns 404 and pauses FIFO. Previously queued invalid operations remain encrypted. Review the blocked payload and verify stock before explicitly archiving the rejection and entering a replacement. The next item remains in order. No queue rewrite or retroactive balance repair occurs.

## Phase 2C membership and verification

[Login selection](../lib/membershipSession.js) allows a verified non-demo account with no approved active organization and a rejected staff request or no membership to open the organization chooser. This selection has no organization, role, membership ID or grants. An approved switch clears recovery mode. Pending-only accounts await review and suspended memberships require administrator action. Existing approved organizations remain selectable.

[Staff requests](../lib/organizationOnboarding.js) check an active organization accepting the supplied code. A signed-in retry can change only a rejected staff row after 24 hours from review. A conditional update checks the membership version and advances it, clears decision fields and resets request time. A concurrent duplicate cannot notify reviewers twice. The unique membership index covers first applications. A review must use the new version.

New staff registrations store the original organization ID with the code digest. Verification checks the password and unexpired email token before requesting a replacement code. The transaction conditionally touches the organization timestamp to serialize a successful claim with rotation. A failed lookup rolls back verification. Older intents without an organization ID can supply a current valid invitation for a pending application only.

[Resend](../lib/emailVerification.js) reserves a digest and attempt time without replacing the live digest. Only SMTP acceptance within 12 seconds permits promotion, conditional on the same reservation and an active unverified account. Verification removes the entire onboarding record. A timeout can still deliver an inactive message, as can a crash after SMTP acceptance. Retry after 60 seconds within hourly limits. Token expiration is independent of retries. No queue or delivery guarantee.

## Phase 2B login lifetime and recovery

The credentials provider checks the password once, then [records the outcome](../lib/loginAttempts.js) conditionally. A change to the hash or an active lock prevents the pending login from committing. Failed attempts are serialized and the fifth locks the account for 15 minutes. A correct password still requires a valid membership before a workspace can be opened.

The [recovery handler](../lib/passwordRecovery.js) accepts same-origin JSON POSTs. Both operations use MongoDB fixed hourly buckets. Forgot-password limits are 100 globally and five per normalized address. Reset limits are 300 globally and ten per token. Requests return a generic 202 for eligible, unknown, unverified and public accounts within the limit. SMTP runs inline, so response times can differ. Delivery failure logs a generic error and preserves any existing usable link. Only the latest successfully promoted digest is retained. Disable provider link tracking for authentication email. Set NEXTAUTH_URL to the trusted HTTPS origin, or loopback for local testing.

The recovery form clears the URL fragment and holds the token in memory until submission. A new password and version, token removal and lock clearing take effect in one conditional update. Existing selectors without a version are treated as version zero. A reset invalidates earlier selectors on the next server check, including those for other organizations. No membership or offline queue data changes.

New JWTs, the session response, the offline tab unlock and signed AI operations are bounded by the original 24-hour selection. Cookie retention is independent of access. Unsupported old tab unlocks require an online refresh after upgrade. A local reset invalidates tab state via the existing epoch. Previously disconnected devices can still display their cached inventory until expiry or reconnect. A returning user must authenticate again to recover encrypted edits. A browser clock or storage controlled by its owner is not a trusted server authorization source.

## Phase 2A access boundary

The current [stabilization register](PHASE_2_STABILIZATION.md) supersedes historical compatibility notes. NextAuth accepts organization accounts only. A valid login selection, approved membership and active organization are required for inventory. Unselected users can use the existing organization selector. Pending, suspended and rejected memberships grant no inventory access. Registration, verification and membership state transitions still operate independently of inventory ownership.

Online handlers re-resolve access and bind the membership ID to the session. Inventory models require immutable organization IDs. Search, preferences, notifications, offline keys, movement receipts and AI grants use the same tenant boundary. Browser restoration requires a valid user and organization profile with inventory rights. The existing organization database names, keys and queue order remain unchanged. The application never opens inventoryDB or a historical unowned v2 database. A marked old replay is rejected.

The assistant and upload picker explain external processing. Gemini receives questions and may process selected evidence and document text. Encryption of stored upload excerpts cannot hide inputs from the embedding or generation provider. Only synthetic, non-sensitive data is appropriate for the portfolio configuration.

## Temporary PDF chat and source previews

The signed-in chat gateway derives a login binding from the NextAuth selection, rechecks current access before releasing data and signs the exact request body for `/v1/upload` or `/v1/documents`. Only uploads use the larger base64 body allowance. FastAPI extracts page text in a bounded subprocess, checks untrusted text, preserves page and section boundaries and batches up to 16 chunks per Gemini Embedding 2 request. It stores 768-dimensional cosine vectors in `inventrix_chat_uploads_v1`. Names, page numbers and text are AES-GCM protected with a login-scoped key. The owner token, opaque document ID, expiry and vectors remain searchable. Original PDFs are never persisted by the application.

Search requires a match on login, account, membership, role, organization, selected document and unexpired time. Payload authentication also binds the point ID. Up to six retrieved chunks supply passages. Gemini can choose up to three valid passage indexes or abstain. The server renders the text and citations directly. These rules apply to semantic questions. File lists, summaries and comparisons use one bounded, filtered Qdrant scroll of up to 96 validated sections. New encrypted payloads include the section ordinal and expected count. Earlier files remain readable in page order until expiry. The server counts authorized attachments and extracts up to three general highlights per file without calling Gemini. Focused summaries use topic vocabulary, nearby conditions and page-bound excerpts. Each file reports missing topics separately. A ten-source limit and a text budget bound output. English or Hinglish framing identifies the original text. Semantic requests use Gemini passage selection with a topic coverage check.

Singular item questions require one clear code in one authorized attachment. Unresolved references trigger clarification. Order checks accept one explicit unit-based order with at most ten distinct SKU lines. The signed read supplies current stock for every requested SKU. The service checks each quantity, reports uncertainty for incomplete results and has no reservation or order mutation path. A low-stock comparison includes stock at or below minimum. No chat history is sent to the planner.

For ordinary stock requests the gateway sends only the question to the existing workspace planner. For explicit document comparisons Next.js signs an additional five-second `match_document_stock` capability bound to the login, ordered document IDs and question. FastAPI validates identity, role, membership, workspace, purpose, replay and digest. Only after checking the attachments can the service read active stock fields from MongoDB for that organization. The extractor prioritizes explicit codes within 64 distinct references including page evidence. It recognizes whole descriptions and delimited rows with SKU and product headers. The reader sends up to 16 values per active tenant query using canonical SKUs or case-insensitive name equality. A 33rd row in a batch or an invalid candidate withholds the comparison. A missing code, conflicting description or duplicate name cannot authorize a substitute. Reference, result and source truncation produce partial coverage. The server compares literal codes and names, returns up to ten results with document citations, and reports synced stock independently of quantities printed in PDFs. Neither product lists nor matches are sent to Gemini for this operation.

The dedicated upload client has read/write access only to that collection. No in-memory fallback exists. See [setup and retention](WORKSPACE_CHAT.md#temporary-pdf-chats).

## Recruiter demonstration

The sign-in and signup views use `components/auth/DemoAccounts.jsx` and the same public manifest as the operator scripts. The six accounts use NextAuth credentials, normal per-login selections, approved MongoDB memberships, the dashboard and the ordinary offline inventory provider. Each synthetic user is pinned to its seeded organization. Public team access is fixed. Membership decisions, join codes and requests to other organizations are blocked server-side. Writes remain visible to everyone using that demo organization.

Next.js derives the demo budget marker from the resolved organization and signs it with the workspace request. The normal stock path uses organization-bound MongoDB reads. The optional signed-in `/v1/recruiter` action is a separate sample exercise. Sample document IDs always come from the allowlisted catalog. For Juniper, the gateway obtains eight ordered product IDs from the verified public seed marker and binds them into the signed body. FastAPI reads active products by those IDs and scalar organization ownership, checks the expected SKU, name and supplier, and limits workspace summaries to admins. An invalid published relationship blocks the linked read. Without a published mapping the gateway labels fixed reads against `recruiter_products`. User uploads and private supplier documents never enter this picker.

Recruiter hybrid planning deduplicates eligible SKU and supplier pairs. A single delivery embedding serves up to eight independently filtered Qdrant queries per batch. One optional refinement uses the original question for unresolved pairs. Each result must match the eligible point and verified payload at the existing 0.70 threshold. The answer reports coverage, unselected agreements, evidence gaps and uncertain ranges. More than eight display facts use the verified deterministic renderer. The ordinary graph retains six searches. No guest API, cookie or standalone recruiter page participates in login.

The operator publishes Gemini Embedding 2 vectors with 768 dimensions and cosine distance. Historical evaluations use `inventrix_synthetic_ge2_768_v1`, recruiter data uses `inventrix_recruiter_demo_v1` and reviewed organizations share `inventrix_workspace_documents_v1`. The latter two store organization, supplier, SKU list, document, page, version, chunk citation, PDF digest, model and access metadata. Point IDs bind the organization, document, version, content and section. Searches intersect selected documents with current SKU eligibility, supplier, organization, model, access and point IDs, then verify returned payloads. Original PDF sections supply quotes. A cold worker parses the bundled agreements and checks hosted metadata without rebuilding vectors. Missing or inconsistent indexes fail closed. Only test and evaluation fixtures use the local Qdrant engine.

The [demo operator](../scripts/04-restore-demo.mjs) works outside web requests. It verifies an allowlisted organization and team, refuses unexpired logins and replaces only the selected inventory in a transaction. Login and membership identities survive. Old movement requests cannot resolve a replacement product by SKU.

Temporary PDF deletion uses the signed documents route. Next.js supplies login scope. FastAPI checks the owner and document ID in the temporary collection, sets expiry to zero and requests point deletion. The expiry sweep never targets permanent collections. A successful point deletion acknowledges the database operation without certifying disk or backup erasure.

Provider admission reserves attempts atomically in the shared security database using MongoDB server time. A bounded rolling log per operation counts retries and protects a share of capacity for ordinary workspace requests. Embedding events also record input counts. A rejected reservation returns the calculated rolling wait without adding a new event. The [release guide](WORKSPACE_CHAT.md) covers operator permissions and quotas.

## Phase 1K workspace boundary

The [workspace guide](WORKSPACE_CHAT.md) supersedes older preview-only instructions. The authenticated Next.js chat route checks origin, session, selection, current membership and permissions. It signs the question digest for `POST /v1/plan`. FastAPI validates identity and normalized intent, then returns a bounded action and proposed call. Next.js checks the proposal and reauthorizes before signing an exact five-second inventory capability. A separate body-bound assertion covers `POST /v1/assistant`. FastAPI verifies user, membership, organization, role and operation and runs only fixed read queries. Next.js validates the response and current access again before release. No raw database query comes from Gemini.

Supplier access requires an administrator. The operator verifies explicit product links and publishes reviewed PDF bytes and catalog metadata in MongoDB plus vectors and identifiers in the organization partition of the workspace Qdrant collection. Each request loads the current snapshot and checks the revision, active product mapping, applicable dates and authorized chunk IDs and validates supported clauses. Current authorization and verified quotes travel with each answer. Independent expansion toggles render the already released text locally. Subsequent access changes take effect on the next access check. No applicable snapshot yields missing evidence. Each process reuses up to two parsed registries for 60 seconds, keyed by organization, revision, catalog digest and ordered file digests. Expired entries are evicted on access. Signed grants, live product checks, Qdrant verification, final revision checks and index handles stay request-specific.

Production uses a separate TTL-indexed MongoDB security database for signed request IDs, per-user counters and provider budgets. The only additional worker writes are temporary Qdrant uploads and expiry cleanup when configured. Startup pings configured MongoDB databases. Provider calls remain on demand. Previews and evaluation code are excluded from the production entry point. The two-minute offline history policy and existing inventory synchronization remain unchanged.

This document separates the local application observed at `4d0348b` from the planned assistant. See [implementation status](IMPLEMENTATION_STATUS.md) for delivery evidence and [decisions](DECISIONS.md) for unresolved business rules.

## Application at the 0A audit

The repository root contains a JavaScript Next.js App Router application. [Package declarations](../package.json) and the [lockfile](../package-lock.json) identify the installed stack. The [root layout](../app/layout.js) installs session, search and inventory providers. Route handlers under [app/api](../app/api) implement business operations.

| Area | Observed behavior |
| --- | --- |
| Identity | [NextAuth](../app/api/auth/%5B...nextauth%5D/route.js) uses credentials, bcryptjs, a MongoDB adapter and 24-hour JWT sessions. Login checks active status and lockout. Roles are admin and staff. |
| Persistence | [Mongoose connection](../lib/mongodb.js) caches a connection and pending promise. Authentication also initializes a MongoDB client. |
| Inventory | [Movement POST](../app/api/inventory/movement/route.js) reads stock, computes the change, saves the movement, updates the product and calls [stock alerts](../lib/stockAlerter.js). At audit time, alerts used a public email endpoint. |
| Reporting | [Dashboard](../app/api/dashboard/route.js) counts active products with current stock at or below the minimum. [Reports](../app/api/reports/route.js) and alerts include other statuses. Dashboard valuation uses selling price. |
| Offline | [Inventory hook](../hooks/useInventory.js) uses [Dexie](../lib/db.js) for scoped encrypted inventory, daily snapshots and pending stock movements. [SyncManager](../components/SyncManager.js) reports progress and conflicts. [PWA configuration](../next.config.mjs) caches public shells and bypasses API responses. |

### Data relationships

| Model | Relationships and interpretation |
| --- | --- |
| [Product](../models/Product.js) | Unique SKU, category reference, stock thresholds, selling and cost prices, location, status, creator and updater. Supplier name and contacts are embedded and optional. |
| [Category](../models/Category.js) | Unique name and optional parent category reference. |
| [InventoryMovement](../models/InventoryMovement.js) | Product and user references, optional approver, movement type, reason, quantity, previous and new stock, timestamp and optional cost. |
| [User](../models/User.js) | Role, permissions, active status, preferences and sensitive authentication fields. Exclude this collection from assistant inventory access. |

Inventory schemas now include an organization key. A canonical supplier reference and document registry remain pending. Collection names, live indexes, record quality and deployed configuration require separate verification.

### Findings at the 0A audit

- The JWT update callback spreads session updates into the token. Rebuild authoritative identity and permissions from trusted server data. [Registration](../app/api/auth/register/route.js) grants broad permissions and returns fields beyond a minimal public projection.
- Reports and email handlers lack visible session checks. Protect report access and restrict email delivery to controlled server operations. Several read handlers check only the session. Review projections, search patterns, pagination and access policy.
- Local queues lack visible user partitioning. Older installations can still serve cached API data until the [updated worker](../public/sw.js) takes control. Verify upgrades, account switching, logout, replay ownership and cache exclusions in a browser.
- Movement and product writes are separate. Concurrent updates, direct product edits and [product deletion](../app/api/products/%5Bid%5D/route.js) can compromise historical reconstruction. Outbound stock increments sales regardless of reason. Transfers lack a matching destination update in this handler. Confirm zero adjustments and transfer semantics before enabling affected tools.
- Product currency is implicit, movement cost defaults to USD and the [report UI](../app/reports/ReportsClient.jsx) displays INR. Confirm currency and valuation basis before presenting monetary totals.

These findings come from source inspection. No production behavior or exploitability was tested.

## Current changes after Phase 0C.1

The [auth route](../app/api/auth/%5B...nextauth%5D/route.js) delegates to [shared options](../lib/auth.js). The JWT callback keeps only the provider-issued subject as application data. The built-in NextAuth codec uses a new session salt to retire previously mutable subjects. Each session read loads an active account and explicitly selects profile fields. Users must sign in again once after rollout.

[Server authorization](../lib/authorization.js) rejects absent sessions with HTTP 401 and insufficient grants with HTTP 403. Inventory reads require view_inventory. Inventory and category mutations require their respective management permissions. Active admins can access financial reports. Preference changes target the authenticated account. Staff responses omit product and movement costs. New products still require a user-entered cost, while existing cost edits are admin-only.

The public alert route was removed. Authorized movements invoke [internal mail delivery](../lib/mailer.js) for opted-in active admins and inventory readers. Failures are logged without SMTP details and do not turn a saved movement into a failed request. Session logging was removed from layout and notification settings.

At 0C.1 organization isolation was pending. Later milestones below cover server changes. Fresh server authorization cannot retract data already stored offline. Approval notifications and the admin review UI are future work.

## Organization foundation in 0C.2A

[Organization](../models/Organization.js) stores business identity, owner, status, settings and a hidden join-code hash. [Membership](../models/Membership.js) associates one account with one business using a declared unique organization and user pair. Pending staff default to inventory read and management grants. The [permission policy](../lib/membershipPolicy.js) permits additional category and export grants. Financial and admin rights cannot be granted through the staff list.

[Join codes](../lib/organizationCode.js) use a random seed and keyed derivation for new organizations since 0C.2D. A valid hash lookup can identify an active organization accepting requests. It grants no membership.

[Access resolution](../lib/organizationAccess.js) expects an authenticated server subject and a selected organization. It checks active verified identity, approved membership and active organization. Resolve on each request and on organization switches. Use the returned scope with canAccess and organizationFilter. Filters produce BSON identifiers for queries and aggregation. Reconstructed browser objects are rejected. Both membership sessions and inventory authorization use this resolver.

## Registration and membership sessions in 0C.2B

The backend is staged. With `ORGANIZATION_ONBOARDING_ENABLED` absent or different from `true`, registration, verification and resend return HTTP 503. New organization sign-ins and sessions are disabled. Phase 2A also disables sign-in for all unsupported accounts. The previous unrestricted signup path was retired. Both signup modes and the confirmation page are implemented locally. The historical rollout kept the flag off on Vercel. Any future deployment needs it enabled for supported sign-in. No hosted settings were changed.

| Endpoint | Contract |
| --- | --- |
| POST /api/auth/register | Strict JSON with name, email, password and mode. Use `create_organization` with organizationName and businessEmail, or `join_organization` with joinCode and optional department. Passwords require at least eight characters and at most 72 UTF-8 bytes. Eligible and duplicate emails receive a generic 202 response. |
| POST /api/auth/resend-verification | Email only. A 60-second cooldown applies to attempts. Only an accepted resend can rotate the digest. A generic 202 does not guarantee delivery. |
| POST /api/auth/verify-email | Token and registration password, plus a current joining code when requested. The page reads the link fragment and requires confirmation. Owners see the code on success and can reveal it later on the dashboard. Staff verification returns pending status. Never cache these responses or log tokens. |
| GET /api/organizations/mine | Approved, active organizations for the signed-in organization account. |
| GET /api/organizations/current | Selected organization, membership and grants, or 409 if selection is required. |
| POST /api/organizations/switch | Same-origin JSON with organizationId. Revalidate destination membership, update only the current login, then refresh the client session. |
| POST /api/organizations/join-code | Same-origin empty JSON object. An active administrator may reveal only the current organization code while requests are enabled. The response is private and uncached. |
| POST /api/organizations/join | Same-origin JSON with joinCode and optional department. An existing organization account can request another pending membership or retry a declined application after 24 hours. |

[Registration](../lib/registration.js) stores a pending intent and token digest in the user document. [Email delivery](../lib/mailer.js) uses the configured NEXTAUTH_URL and existing SMTP transport. The verification token expires after 30 minutes. [Provisioning](../lib/organizationOnboarding.js) runs in a MongoDB transaction with the conditional token claim. A new owner receives an approved administrator membership in a new organization only. Staff joining codes are checked again at confirmation. Failure aborts the claim and related writes.

[Rate limits](../lib/authRateLimit.js) use shared hourly counters with TTL cleanup. Registration and resend each allow five attempts per email and 100 total per hour. Verification allows ten per token and 300 total per hour. Signed-in joining allows ten attempts per account per hour. These initial ceilings need workload review before rollout.

[Membership sessions](../lib/membershipSession.js) bind a server-generated selector to one login for up to 24 hours. A single approved active organization is selected automatically. Multiple choices yield an identity-only session until selection. Each refresh checks the account, selector, organization and membership. Changes from client session updates cannot set the selection.

## Onboarding UI in 0C.2D

[Signup](../app/auth/signup/page.js) sends only the selected mode's fields. Both account types verify the account email. [Confirmation](../app/auth/verify-email/page.js) removes the fragment from browser history and keeps the token in component state until confirmation. Staff wait for approval. Review notifications run after a verified pending request is saved.

[Signin](../app/auth/signin/page.js) refreshes the session. [Navigation](../lib/authNavigation.js) sends unselected organization sessions to [membership selection](../app/auth/select-organization/page.js). The header opens that page for switching or requesting another membership. A confirmed switch reloads the dashboard. [Workspace mounting](../context/InventoryProvider.js) waits for authenticated access and resets search and inventory when identity or membership changes.

Historical 0C.2 behavior before the isolated 0C.3 implementation skipped shared Dexie synchronization. Legacy movement replay carries a marker rejected by organization sessions. The new PWA rule sends same-origin API GETs to the network. Existing workers and caches remain a rollout concern. See 0C.3 for subsequent partitioning and multi-tab tests.

## Stabilization in 0C.2D.1

- [Workspace requests](../hooks/useWorkspaceFetch.js) send a consistency header with the rendered user, organization, role and grants. Authorization compares it with the freshly resolved session. A mismatch returns 409 with a refresh marker before business operations. Missing headers retain normal authorization for existing clients. Only server session and membership checks establish scope. NextAuth session refreshes notify other tabs. Restoring a page from the back/forward cache reloads it.
- [Inventory loading](../lib/workspace.js) requires valid product and movement arrays. Organization load failures block stock views until retry. Activities show an explicit error and paginate the most recent 100 entries locally. The dashboard exports a summary from its scoped GET endpoint. Detail sections retain the API limits of ten movements, ten low-stock items and five top products.
- [Movement writes](../app/api/inventory/movement/route.js) read scoped stock, insert history and conditionally update the product in one Mongoose transaction. The callback can retry on write conflicts. Optional display lookups and alerts run after commit. Phase 2D requires a separate movement for every subsequent count change. Transactions require a replica set or sharded deployment for stock movements. Current queued writes use idempotency receipts.
- The built worker uses NetworkOnly for same-origin API GETs. The [activation script](../public/retire-api-cache.js) retires the previous apis cache without touching queued actions or offline inventory. A previously installed worker needs to update before these protections apply.

## Team management in 0C.2E

The dashboard shows a pending count and links to [Team](../app/team/page.js). The [organization handler](../lib/organizationApi.js) requires a current administrator membership resolved by the server session callback. All mutations require same-origin JSON. Responses are private and uncached.

| Endpoint | Contract |
| --- | --- |
| GET /api/organizations/team | Filter staff by pending, approved, suspended or rejected status. Return 20 rows per page or use summary=count for a scoped count. Profiles are limited to active verified organization users. |
| POST /api/organizations/team | Supply membershipId, version and action. Approve and permissions require staff grants. Reject accepts an optional reason. Suspend and reactivate retain the grants. |
| POST /api/organizations/join-code/rotate | Explicit confirm=true replaces the seed and hash in one update for the selected active organization accepting requests. The administrator receives the new code. |

[Team logic](../lib/team.js) matches the membership ID, organization, staff role, prior state, version and a different user from the administrator. One conditional update increments the version and records the latest reviewer and time. A failed match returns 409. Membership checks on protected requests apply new permissions or suspension.

After verification commits, or after a signed-in user joins another organization, eligible target administrators receive separate [emails](../lib/mailer.js). Review requires an authenticated Team visit. Decision emails go only to the verified applicant. A failed delivery leaves the stored decision intact. There is no retry queue.

## Inventory isolation in 0C.2C

[Authorization](../lib/authorization.js) resolves current grants and returns an [inventory scope](../lib/inventoryScope.js). Organization accounts require an approved active selection. Phase 2A denies unowned records and requires immutable ownership on every new inventory record.

| Operation | Ownership boundary |
| --- | --- |
| Products and categories | Scope lists, counts, duplicate checks, references, updates and deletes. Product deletion applies the same ownership filter to movement cleanup. |
| Movements | Resolve and update the product with both identifiers. Assign the same ownership to the movement. The movement insert and conditional stock update share one transaction. |
| Dashboard and reports | Filter source documents, aggregation inputs, category joins and populated references. Financial reports require admin access. |
| Search and attribution | Match current approved member IDs before retrieving organization users. Admin search displays membership role and department. |
| Stock alerts | Select low-stock rows and eligible opted-in memberships in the same business. Require active verified organization users. |

Compound indexes are declared with automatic indexing disabled for inventory models. The [database suite](../tests/database/tenancy.test.mjs) verified scoped uniqueness, real aggregation and population, membership lifecycle, concurrent sales and transaction rollback on a disposable MongoDB 8.0.16 replica set. The launcher uses a new temporary data directory and checks the local process and replica set identity. The [index review helper](../scripts/inventory-index-review.mjs) accepts an authorized database handle and performs only metadata reads, counts and duplicate scans. Atlas index enforcement must be verified separately using the [transition guide](DATABASE_VERIFICATION.md). Signup remains disabled by default. See 0C.3 below for browser storage changes.

## Phase 1A local service

The [FastAPI application](../ai-backend/app/main.py) runs independently on loopback port 8000. GET /health reports liveness and GET /ready reflects lifespan initialization. Development documentation is optional. Requests receive generated identifiers, no-store responses and sanitized structured request logs. See [setup and checks](../ai-backend/README.md). The service does not receive browser traffic from Next.js or access inventory. The following assistant flow remains proposed.

## Phase 1B signed access check

The [gateway](../lib/aiGateway.js) handles same-origin POST /api/ai/access with no parameters. It compares the workspace header with the current session, resolves approved membership and inventory access, and uses the existing rate limiter for 30 checks per user per minute. It sends a short-lived signed assertion to a configured origin with redirects disabled and a five-second fetch timeout. A successful response is rechecked against current membership and selection before returning 204. Only authorization records and rate limits are involved.

FastAPI checks POST /v1/access against a pinned RSA public key, validates strict identity and operation claims and consumes the assertion ID once per running worker. It has no independent live revocation lookup. Restart clears replay state. A disabled gateway or verifier returns 503. Health and readiness remain local process checks. See [local verification](../ai-backend/README.md).

## Phase 1C internal inventory tools

The [gateway helper](../lib/aiGateway.js) checks the supplied server session, active membership, workspace and rate limit for each tool request. It signs a strict Zod call as an inventrix-tool+jwt assertion. Python [verifies](../ai-backend/app/security/access.py) the separate token type, operation scope, five-second lifetime and replay ID. A Phase 1B access assertion cannot authorize a tool. A revocation after issuance can still race the read. Any future user-facing gateway must revalidate before delivery.

The [typed contracts](../ai-backend/app/tools/contracts.py) and [dispatcher](../ai-backend/app/tools/inventory.py) apply the role policy before using a server-supplied PyMongo async database. Queries use BSON organization ownership, fixed projections, limited results, a 1,200 ms server query limit and a two-second operation deadline. Movement lookup additionally checks active product ownership and binds both IDs. See [tool contracts and tests](../ai-backend/README.md).

Phase 1J.2E adds an opt-in development inventory endpoint backed by a pooled client. A dedicated least-privilege database account, shared replay tracking and live authorization checks remain prerequisites for production activation.

## Phase 1D synthetic supplier relationships

The [catalog](../ai-backend/app/suppliers/contracts.py) owns one organization snapshot. All nested identifiers belong to that snapshot. The fixture uses canonical supplier IDs for both supplier and vendor labels. Product IDs and SKUs must each be unique within the snapshot. Links reference known product and supplier IDs. Each document belongs to one supplier across all versions. A document version must declare a product list or explicitly cover all verified products of that supplier.

The [resolver](../ai-backend/app/suppliers/resolution.py) accepts a synthetic admin scope for the same organization with an explicit document allowlist. This models authorization for tests only. No live access can be obtained from this object. A future integration must authorize the organization and individual documents before loading records. The Phase 1C inventory grant does not convey document permissions.

1. Resolve a canonical stock SKU within the scoped snapshot. Use the resulting product ID for all subsequent links. Live integration must verify stable product IDs against the authorized inventory source because SKUs can change or be reused.
2. Return separate outcomes for an unknown SKU, missing relationship and pending verification. Preserve each verified supplier. Report pending alternatives and conflicting preferences. Alias lookup uses Unicode NFKC normalization, case folding and whitespace normalization for exact candidate matching only.
3. Consider only allowed, published agreements for the verified supplier, applicable product and explicit business date. Start is inclusive and the optional end is exclusive. Draft, superseded and deleted versions are excluded even for past dates.
4. Return the document ID and version for a single eligible match. Multiple matches require review. Missing and restricted agreements share the same no-evidence outcome. A verified link alone does not establish contract coverage.

The resolver has no public endpoint or supplier database. See the [separate transition review](DATABASE_VERIFICATION.md).

## Phase 1E synthetic PDF ingestion

The [in-memory registry](../ai-backend/app/ingestion/registry.py) takes one validated organization catalog. Every operation checks the fixture administrator, organization, document allowlist and exact version. The catalog determines supplier, document type, version, products and dates. A supplier catalog cannot establish an agreement. The PDF's visible labels must match the fixture metadata. They confer no permissions.

1. Compare a SHA-256 content digest within one registry. Repeated identical inputs are idempotent. Reject reuse under another reference or a change to an indexed version.
2. Extract text with [pypdf in a subprocess](../ai-backend/app/ingestion/pdf_worker.py). Bound input to 2 MiB, 24 physical pages, 12,000 characters per page and eight seconds. Reject malformed, encrypted, blank or unsupported pages. Parser limits and a subprocess do not provide an OS memory sandbox.
3. [Chunk](../ai-backend/app/ingestion/extraction.py) one numbered section per page. Preserve whole clauses when possible. Repeat section and clause labels for continuations and repeat pipe-delimited headers without splitting table rows. Cap each chunk at 800 characters and each file at 256 chunks. Character counts are independent of provider token counts.
4. Record the source version, organization, supplier, product scope, dates, admin access, digest, physical page, section and ordinal. Chunk IDs include the source identity, digest, chunker revision, page and ordinal. Treat all extracted text as untrusted evidence.
5. Stage and verify the complete local batch under a lock before replacement. Failed initial indexing permits retry. Failed re-indexing preserves the last verified batch. Deletion removes the batch and marks its private snapshot version deleted. Read only published, authorized and applicable versions by SKU and business date. Conflicts withhold evidence.

This is a controlled fixture pipeline. Real uploads still require separate design and approval.

## Phase 1F local dense retrieval

The [Gemini encoder](../ai-backend/app/retrieval/gemini.py) validates and normalizes batches of up to 16 vectors. The [index](../ai-backend/app/retrieval/search.py) builds a separate in-memory collection from authorized published versions including historical evidence. It verifies the point count before swapping. Each of up to 512 points has a deterministic UUID, normalized vector and minimal metadata. Source text stays in the registry.

For a supplied SKU and business date the registry derives eligible IDs before query embedding. A supplier restriction can narrow the scope. Requests are limited to 500 characters and five hits. The [Qdrant filter](https://qdrant.tech/documentation/search/filtering/) combines the point allowlist with organization, supplier, model and access checks. Recheck each citation and metadata against the current registry before returning text. Deleted versions become ineligible immediately. Rebuild to remove stale vectors. Missing eligible points cause explicit failure.

Only fixture administrators can use this internal workflow. No live membership integration, public search endpoint, language-based SKU resolution, generation or HNSW server benchmark is included.

## Phase 1J.2F evaluation boundary

The opt-in [trial](../ai-backend/evaluation/gemini_trial.py) reuses the verified application graph with fixed synthetic identities and typed inventory fixtures. It sends only evaluation inputs to the configured Gemini adapters. Qdrant access is read-only. Only the scorer consumes business goals. A separate [integration runner](../ai-backend/evaluation/gemini_replica.py) accepts a loopback port and random replica name from the Node harness and requests one signed grant per inventory operation. It has no production database URI.

The trial checkpoint is local to the evaluation directory and excluded from Git. Its rolling request journal covers planner and composition attempts by the trial and replica commands on this checkout. It cannot observe other clients, project usage or embedding quotas. Neither the application nor the browser reads this file.

## Phase 1J.2E.1 offline chat

The development [chat history provider](../components/assistant/ChatHistory.jsx) sits above the temporary NextAuth loading screen. It scopes the last 12 completed turns to the user, login selection, organization, membership, role and permissions. The dashboard still unmounts during session refresh. Logout, scope changes and page exit discard the conversation. No chat data enters shared storage or the inventory queue.

Browser or inventory disconnection cancels pending chat work. Active temporary PDF and recruiter threads share the workspace grace period. The login expiry and earliest active file expiry take precedence. The first loss sets a 120-second deadline. Timers, visibility, focus, page restoration and session responses check elapsed wall time. A suspended browser can only clear memory when execution resumes. Previously authorized answers are readable during the offline window. Remote revocation cannot be detected while disconnected.

On reconnect the panel hides turns and blocks input while fetching the uncached NextAuth session. Only a current matching grant before the deadline preserves turns. Attached PDFs require a signed verification of unexpired, login-scoped sections. Recruiter sessions repeat selection preparation and check the inventory source. Neither check calls Gemini. Access denial clears history immediately. A transient failure leaves the panel locked with a retry option. Expiry clears chat even while the dashboard is temporarily unmounted. Reconnection after expiry starts fresh.

## Phase 1J.2E application preview

The [launcher](../scripts/ai-chat-dev.mjs) starts a single loopback [FastAPI worker](../ai-backend/app/chat.py) and a Next.js development server using a temporary signing pair. The nonsecret UI setting NEXT_PUBLIC_INVENTRIX_AI_MODE selects the panel and server gateway mode. INVENTRIX_AI_CHAT_MODE selects exactly one Python service. The default application has no chat routes. The gateway and preview factory reject production activation. The gateway checks current access, origin, rate and workspace before forwarding and verifies access again before returning private uncached results.

- Gemini sample mode uses a separate inventrix-gemini+jwt assertion bound to the exact request body. Existing local demo and access assertions cannot authorize this mode. Signed roles select the permitted fixture scope. Admin-only source lookups recheck eligibility and clause format. The shared Gemini planner, composer and Qdrant reader use the Phase 1J.2D controls. External calls cover user questions and synthetic evidence. No organization inventory database is attached.
- Inventory mode signs a five-second single-use inventory grant for an explicit stock, low-stock or administrator summary request. The inventory worker accepts no request body and uses the signed organization and role to execute the allowed read. It returns stock cards or deterministic summaries. It has no Gemini or fixture retrieval flow. The launcher supplies no cloud inference credentials to this worker.

The separate modes prevent sample SKUs from being treated as verified workspace supplier relationships. Live supplier retrieval and cross-source joins require the pending registry migration and a data handling decision. Neither mode changes the offline workflow.

## Phase 1J.2D application guardrails

The [grounded adapter](../ai-backend/app/agents/grounded.py) pins the initial scope for each turn and preserves the existing rolling request window. The graph checks that scope around provider and tool calls. Input filtering covers selected credential formats, control characters, markup, write requests and instruction overrides. The hosted encoder validates each batch before sending it. Synthetic PDF extraction still requires complete reviewed clauses.

Both Gemini stages accept one completed response part of the expected kind. Mixed tool and text or binary content is rejected. Python constructs tool calls, validates the returned tool and row types and rechecks field constraints even on copied Pydantic rows. Authorized citations are checked against the current registry after composition. A separate display check reconstructs the approved language, complete claims and exact citation suffixes from verified evidence. It preserves multiplicity and checks the closing exceptions and coverage warning in order. Failures withhold the evidence. These controls apply to the fixture workflow. They do not establish production identity, distributed rate limits or complete detection of sensitive content.

## Phase 1J.2C constrained composition

The opt-in [smoke command](../ai-backend/evaluation/gemini_answers.py) uses the live planner, the fixture inventory reader and the read-only cloud index. The [answer adapter](../ai-backend/app/agents/grounded.py) keeps the canonical graph result separate from the display text. Refusals, clarification, help, missing inventory and insufficient evidence skip generation. For supported answers, Python derives bilingual sentences from validated stock rows, summary counts and complete approved clauses. Hybrid comparisons remain deterministic. Partial answers require an explicit warning.

The [composer](../ai-backend/app/providers/generation.py) receives a normalized synthetic question and approved sentences in one language. Language selection uses a limited heuristic for English and Hinglish. It receives no raw document, product name, document ID, credentials or executable tools. Its JSON output must contain each required sentence exactly once with the expected multiplicity in one language. Python restores the closing caveats in order and attaches citation position, version and page, then rechecks scope and eligible clauses after generation. On invalid generation, timeout, revoked access or exhausted budget, the adapter returns a generic refusal without evidence. Planning and generation share admission limits and retain separate usage totals. The graph and composition each have a 30-second deadline.

## Phase 1J.2B synthetic cloud retrieval

The opt-in [retrieval runner](../ai-backend/evaluation/gemini_retrieval.py) uses the fixture registry. Ingestion sends authorized synthetic text to Gemini in batches of up to 16 separate inputs. It validates all vectors before creating a dedicated collection. Qdrant receives normalized vectors, point IDs and minimal payloads. The reader verifies the vector configuration, exact count and all IDs and payloads against a fresh registry snapshot before embedding eligible questions. The shared search path retains the scope filters and validates each citation again after ranking. Query vectors are held only for the benchmark replay. The live application remains unchanged.

## Phase 1J.2A Gemini routing boundary

The [Gemini adapter](../ai-backend/app/providers/gemini.py) implements the existing async planner contract. The opt-in smoke runner injects it into LangGraph. The provider gets the normalized question, static instructions and a single function declaration. SDK tool execution, automatic continuation and SDK retries are disabled. The application accepts one completed function call with one allowlisted action. Python retains SKU parsing, typed tool arguments, authorization, retrieval, numerical checks and final rendering. No database, scope, grants, retrieved documents or product rows go into the request.

Transient connection failures and selected server failures allow up to two retries with exponential backoff under the graph deadline. Each attempt consumes budget. A 429 pauses the shared planner for 60 seconds and returns a rate-limited result. Timeouts, rejected credentials and invalid responses stop before reads. Token counters include only responses with usage metadata. No prompt history is retained by the adapter. The default API and local browser harness do not enable hosted inference.

## Proposed assistant

The root application stays independently deployable on Vercel. Render is a candidate for hosting the Python service. The assistant must be independently disableable without interrupting inventory CRUD.

```text
Browser -> Next.js /api/ai/chat -> authenticated HTTPS -> FastAPI /v1/chat
                                                            |
                                                  Policy and LangGraph
                                                     /            \
                                      MongoDB read tools       Qdrant search
                                                     \            /
                                               Authorized evidence
                                                        |
                                         Format or generate with Gemini
                                                        |
                                           Validate and return via Next.js
```

### Phase 1J additional optimization

The [intent checks](../ai-backend/app/agents/guards.py) reconsider uncertain help and clarification labels using explicit SKU, quantity, agreement, threshold and summary cues. They preserve refusal labels. The [graph](../ai-backend/app/agents/workflow.py) applies SKU consistency, threshold and role validation before reads. Compound delivery requests may express a strict seven-day boundary as one week or in Hinglish. Ambiguous comparisons require clarification. For hybrid retrieval the first query targets the delivery clause after the inventory filter. The original question is available for one refinement round. Scope, cutoff and work limits remain unchanged.

### Phase 1J routing evaluation

The graph reconciles a proposed delivery or low-stock action with explicit combined wording before role, SKU and threshold validation. Explicit list requests can correct an overlapping help label. Refusal and clarification actions stay unchanged. The [evaluation runner](../ai-backend/evaluation/trial.py) observes action labels, exact tool calls, page rankings and synthetic answers without activating chat. Its fixture readers are separate from live inventory.

### Phase 1I local chat path

The [layout](../components/Layout/Layout.js) loads an opt-in [panel](../components/assistant/Assistant.jsx) in development. The [Next.js route](../app/api/ai/chat/route.js) accepts only a question or a source identifier with a SKU. The [gateway](../lib/aiGateway.js) checks origin, current session, workspace, membership, inventory permission and a per-user rate counter. It signs a 30-second single-use demo assertion with a digest of the exact forwarded body. Browser credentials stay in Next.js. Recheck membership and role before returning validated, private, uncached JSON.

The separate [FastAPI demo](../ai-backend/evaluation/chat_service.py) verifies the signature, type, action, time, replay ID and body digest. All authorized organizations intentionally see the same synthetic A/B/C inventory. The verified role selects a fixed fixture scope. Staff have no document access. The legacy excerpt endpoint still checks eligibility and admin authorization. The panel now receives quotes in the answer. No real inventory database, external inference or PDF download is involved.

The panel keeps the latest 12 turns in memory. Each request is independent. Closing cancels outstanding work. A new chat, identity change or page exit clears the conversation. Phase 1J.2E.1 supersedes the original immediate offline reset. The existing offline queue and inventory quantities are never merged into the demo. Markdown supports only bold and inline code. React renders remaining content as text.

### Local Phase 1G boundary

The [graph](../ai-backend/app/agents/workflow.py) runs in Python with an injected fixture scope. The model sees the bounded question alone and selects one action. Python binds explicit SKUs and fixed tool arguments. The separate replica harness requests a fresh signed grant and checks organization, role and call before MongoDB reads. Document access comes from synthetic fixtures and requires an admin. Production product identity mapping and live activation remain open.

The workflow can issue one inventory call and six scoped searches in total, with one refinement round for missing clauses. Each query retains the 0.45 cutoff and at most five hits. The graph has a 12-step ceiling and a 30-second async deadline. A running native search can finish after cancellation. Local inference has a 4096-token context, a 12-token output limit and a 20-second HTTP timeout. No checkpointer is configured. Only step names enter the trace. Scope and evidence are checked again before returning answers.

### Phase 1H local application controls

1. Each local agent instance admits 30 requests per rolling minute, including rejected requests. Pydantic validates length before and after Unicode normalization. Reject hidden control characters, selected sensitive patterns, writes and instruction overrides before planning.
2. Check the proposed action against the question and the current scope. Preserve the signed call restrictions and Qdrant filters. Reject suspicious inventory fields and suppress unrecognized agreement clauses. The planner never receives document text or inventory results.
3. Accept complete clauses for the approved topic and version. Preserve exceptions, recheck citations against the eligible registry, and report missing or ambiguous support. Numeric delivery comparisons use the existing deterministic parser.
4. Validate answer types, route and status labels, output limits, structured row serialization, summary count relationships and hybrid SKU membership. Return a generic fallback on validation failure. Treat all returned strings as plain text in future clients.

The local rate window resets when the agent is recreated. Input and content patterns are heuristics. They cannot replace the independent authorization boundary or safe UI rendering.

### Planned request and trust boundaries

1. Next.js checks the authenticated session, reloads active membership and permissions, validates input and enforces rate limits. Ignore browser-supplied identity claims.
2. Send a short-lived signed assertion with subject, authorized scope, issuer, audience and expiry over HTTPS. Keep signing material server-side and separate from NextAuth. FastAPI verifies the assertion and rejects invalid or missing scope before any tool or retrieval call.
3. LangGraph tracks request ID, validated intent, allowed scope, evidence, tool results, attempts and remaining budget. Conditional edges select structured, semantic, hybrid, application help, clarification or refusal. Help uses approved application guidance. Clarification and refusal need no protected retrieval.
4. Fixed MongoDB tools use validated arguments, scoped filters, projections, bounded pagination and timeouts. Use a pooled PyMongo asynchronous client. Initial tools cover product details, stock, low and zero stock, valuation, movements, supplier details and category statistics as their data rules are confirmed.
5. Qdrant performs dense cosine search with authorization, supplier, active version and applicability filters before ranking. Calibrate top-k and thresholds against labeled evidence. Keep document text and tool fields separate from executable instructions.
6. Render deterministic inventory answers directly where possible. For generated explanations, supply only approved evidence. Validate response structure, claims, numbers, units, citations and sensitive fields. Bound retries and return a safe explanation when verification fails.
7. Return status, answer, authorized product cards, citations, warnings and server retrieval time. Keep chat online-only, indicate pending sync, sanitize Markdown and exclude protected responses from caches. Recheck access when opening a citation.

### Document lifecycle

Next.js authorizes uploads and owns registry changes. Keep original PDFs private. For larger files, use scoped, expiring upload grants. Validate file type, size and page limits before resource-bounded extraction. Reject unsupported or unreadable content with a clear status.

Use a workspace-scoped content fingerprint for duplicate detection. Preserve page numbers, clauses, exceptions, numerical values and table headers. Chunk with overlap, embed and index using separate ingestion credentials. Track document ID, version, supplier ID, applicable products, effective dates, access scope, page span, section, chunk ID and embedding configuration.

Publish a version only after verifying its index. Exclude superseded or deleted versions immediately from retrieval. Track removal of vectors, registry entries and original objects with retryable cleanup. Retain a rollback option for index migrations subject to deletion and retention policy.

### Hybrid example

For “Which low-stock products have suppliers whose delivery time exceeds seven days?”, fetch authorized low-stock rows first. Group by verified supplier ID and retrieve applicable agreements for each group. Validate time units, ranges, exceptions and effective versions. Join by ID and product scope, then compare the supported lead time with seven in code.

A 5–10 day range does not establish a guaranteed minimum above seven. Missing IDs, overlapping terms or incomplete retrieval coverage require an explicit unknown or partial result. Name similarity alone cannot establish supplier identity. Cite the governing page for each accepted row and include the stock retrieval time.

### Operations

Separate development and production credentials. Limit connection pools, request deadlines, tool calls, retries and spend. Log request IDs, route, timings, usage and outcome without raw agreements or credentials. Monitor health, dependency readiness and error rates. Rehearse disabling the assistant and restoring a compatible service and index before any authorized release.

## 0C.3 offline inventory

- The [session gate](../components/auth/SessionProvider.jsx) registers the production worker. It precaches public page shells for dashboard, inventory, products, activities, reports and backup. An installed worker and a successful initial online refresh are required. A cached shell does not make server-only features work offline.
- [Offline unlock](../app/api/inventory/offline-key/route.js) requires a current inventory grant, the configured origin and a matching workspace header. MongoDB stores random per-user and per-organization material in offlinekeys. Unowned profiles cannot request keys. Admin and staff snapshots use distinct keys. Only stock managers receive the queue key.
- Dexie databases use inventrix.v2 plus owner IDs. AES-GCM protects snapshot, queue and archive payloads. Database names, keys used for indexing and sequence numbers remain visible. [Tab storage](../lib/offlineSession.js) holds a minimal profile and unlock material until session expiry or invalidation. Logout locks access locally and retries server sign-out online. Offline revocation cannot be immediate. This design trusts the running origin and unlocked tab.
- A queue transaction validates stock including pending edits. A live query redraws inventory and activity. On connection, manual refresh or pending retry, Web Locks or a short IndexedDB lease serialize replay. Each UUID is acknowledged before removal. A permanent validation failure blocks later entries until reviewed and archived. Temporary failures leave the queue intact.
- The [movement endpoint](../app/api/inventory/movement/route.js) stores a scoped receipt in movementreceipts with the stock and history transaction. Replays check the payload digest. Absolute adjustments require the stock observed when queued. This requires MongoDB transaction support.
- Successful refreshes replace the current snapshot and renew the daily snapshot after 24 hours. Coverage is limited to 1,000 active products and 1,000 recent movements. Authorized JSON downloads are plaintext. Current exports list pending and archived edits separately. Browser eviction or clearing site data can destroy unsynced records.

## 0C.3A shared-device checks

When tab storage is available, the inventory hook captures the current workspace generation when unlocking Dexie. It checks the shared generation, pending sign-out and expiry before submitting edits, replay requests, archiving and returning exports. Storage events also invalidate other tabs. Server authorization remains mandatory. Without browser storage, offline reload is unavailable.

An initial IndexedDB open or decryption failure leaves records in place. The sync panel advises checking device storage and permissions. Do not clear site data as a recovery step. An unreadable queue requires investigation with the original workspace and keys.
