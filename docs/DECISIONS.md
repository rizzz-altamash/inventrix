# Architecture decisions

## Phase X4

- D93. Keep Gemini planning and LangGraph orchestration. Check the proposed tool against supported predicates before dispatch and validate again at execution. Unsupported wording can require clarification.
- D94. Bound retrieval and generation independently. Quoting up to three passages cannot establish completeness across longer uploads. Prefer partial status to silently dropping exceptions.
- D95. Cache parsed agreement material only. Never cache live authorization, tool grants, mutable index handles or provider results.
- D96. Separate liveness, readiness and signed business verification. Use native Python on Render and spread readiness retries across the original browser budget. Preserve manual recovery after ambiguous dispatch.
- D97. Preserve benchmark history and version the Cedar correction. Synthetic proposals diagnose the application path. Future generalization claims need fresh held-out evaluation.

## Phase X3

- D88. Preserve receipt identity, digest and actor scope. Reconcile a canonical movement with the encrypted snapshot and queue in one Dexie transaction. Keep full-stream coverage separate from the acknowledgement. Preserve the existing bounded history contract because a truncated window would invalidate full-history exports.
- D89. Bound offline unlock by session expiry and an optional shorter public build setting. Old tab records without verification time require an online unlock. Disconnected devices cannot observe remote revocations in real time.
- D90. Coordinate category assignment, ancestry and deletion with transactional writes on referenced category rows. Reject deletion with children or product references, including archived products. No hierarchy migration or cascading removal.
- D91. Delay the MongoDB adapter factory until a method is invoked. Keep static page caching compatible with inline Next.js hydration and theme startup. Restrict script origins, prohibit inline event handlers and framing, and disable API response caching. Inline script elements still need a separate nonce or hash design for stricter enforcement.
- D92. Keep dependency changes under separate approval. No forced overrides or framework migration.

## Phase 3B

- D86. Repeat only a body-free readiness check. Authenticate each same-origin probe at Next.js and forward an anonymous GET to the configured FastAPI readiness endpoint. Keep a separate per-user probe budget. Generate single-use assertions only when the real operation is dispatched. Do not retry a chat, file operation or plan on ambiguous failure.
- D87. One browser controller owns the initial attempt and up to ten retries. Tie it to the operation and authenticated history lifetime. Keep the 120-second offline deadline and attachment reauthorization separate. No polling outside a user action.

## Phase 3A

- D85. Keep MIRA as a presentation name. Reuse the native dialog, thread provider, role filters and request contracts. Use scoped Inventrix colors with system dark mode and reduced motion. Keep document text and evidence literal. Render supported Markdown with escaped React text and no executable HTML or links.

## Phase 2J

- D82. Retain shared accounts and explicitly warn about shared edits. Reject public demo targets during join lookup and membership creation. Restore only a verified seeded team in one transaction. Preserve identities, receipts and run IDs. Allocate new product IDs to prevent stale offline movements from targeting replacement stock.
- D83. Detach in the UI. On confirmed Delete, expire the scoped temporary points before deleting them. Check access before semantic embedding and after slow work. Retry failed cleanup independently of authorization expiry.
- D84. Reserve each provider attempt in the shared rolling log. Track batch input counts separately. Compute the wait for full windows in the same MongoDB operation. Forward only bounded positive seconds on HTTP 429. No change to configured ceilings.

## Phase 2I

- D79. Keep the active attachment thread and workspace turns above session refresh in React memory. Enforce the earliest applicable deadline. Recheck the login, membership, permissions and attachment scope before redisplay. An attachment check uses existing signed routes with no model calls.
- D80. Retain the ordinary six-search cap. The eight-agreement recruiter catalog supports one delivery vector per round and up to eight filtered searches, with one refinement for unresolved evidence. Reuse verified clauses. Render oversized fact sets deterministically under the same evidence checks.
- D81. Publish an ordered list of eight original product IDs on the seeded Juniper organization. Sign only server-derived links. Revalidate the tenant, product, SKU, name and supplier before reporting current quantities. Keep other organizations on the clearly labeled fixed sample. Never mix the two sets of quantities.

## Phase 2H

- D76. Route from the user question at the signed gateway. Keep ordinary inventory questions on the workspace graph. Determine simple aggregate requests under existing admin permissions. Count available products by subtracting out-of-stock rows from active products.
- D77. Use original page text for summaries and label the presentation separately. Identify coverage per topic per file. Use Gemini for semantic passage selection with server-validated indexes and requested topic checks. No generated contract terms or inferred deadlines.
- D78. Resolve singular references only within one authorized attachment with one clear code. Use explicit unit quantities and an exact signed stock read for order checks. Reject ambiguous order scope and duplicate SKUs. Avoid retaining transcript context or reserving inventory.

## Phase 2G

- D74. Parse labeled and standalone identifiers together. Keep hyphens inside codes. Resolve a name alone only when the entire candidate matches one active product. A conflicting description prevents a positive stock claim. Group repeated products and preserve their cited pages.
- D75. Derive literal lookup values from authorized attachments on the server. Keep the signed comparison capability and fixed read projection. Use bounded equality batches and withhold stock if candidate validation or overflow prevents a reliable choice. Leave ordinary summary limits unchanged.

## Phase 2E.1 and 2F

- D71. Validate catalog precision in the API and model. Use integer minor units and suppress unproven amounts. Export adjustment targets separately. Store failed reader IDs separately from successful deliveries until a notification round finishes.
- D72. Use a single read snapshot with bounded keyset pages and an explicit completion frame. A new complete response replaces the encrypted cache atomically. Avoid joining independent HTTP reads across different database versions.
- D73. Refresh visible connected workspaces on demand and on a configurable schedule. Back off temporary failures. Keep authorization, storage failure and conflict handling distinct. Retain the existing queue, encryption, receipts, locks and workspace boundary.

## Phase 2E | Notifications and reporting

- D68. Use an atomic product job, an expiring claim and awaited Next.js after work. Suppress obsolete states and public demos. Retry on active inventory traffic. Accept the SMTP acknowledgement gap documented in [architecture](ARCHITECTURE.md#phase-2e-alerts-and-financial-reporting).
- D69. Record selling price, cost and organization currency with future sales. Use a rolling 30-day gross sales period with no imputed refunds or historical values. Keep financial metrics private to administrators.
- D70. Count zero once within low stock. Hide trends without evidence and distinguish local loaded balances from server exports. Revalidate online before downloading CSV and omit cost fields.

## Phase 2D | Inventory integrity

- D64. Product creation writes an absolute opening count from zero and the product in one transaction, including zero openings. Later counts require a movement with the previously observed stock. Reject stock and derived fields on metadata edits. Preserve existing tenant and actor receipt identities.
- D65. Archive instead of removing a product. Retain its ID, balance, organization SKU reservation, category and movements. Inventory managers can restore the same record. Past rows reference the current product name and SKU, not an immutable label snapshot.
- D66. Only outbound sales increment gross units sold and update lastSold. A customer return increases stock without reversing gross sales. Do not infer net sales or historic missing movements. A directional transfer records one side only.
- D67. Share stock arithmetic and limits across browser and server. Validate the merged product and guard threshold edits against concurrent changes. Preserve rejected FIFO entries until explicit review. Use partial coverage for bounded low-stock lists with malformed rows and withhold unsafe totals or comparisons.

## Phase 2C | Staff recovery and email verification

- D61. Reuse the organization chooser and existing signed-in join endpoint. Retain one membership per organization and user. Wait 24 hours after rejection before reopening with a new review version. Never reopen suspended memberships.
- D62. Bind new staff intents to the original organization. Keep token and password mandatory on every verification attempt. Revalidate invitations transactionally and ask for a fresh code on failure.
- D63. Use the unverified account as a one-attempt reservation. Keep the original digest until SMTP acceptance and conditional replacement. Bound the wait to 12 seconds. A generic response and the existing attempt limits apply even on failure.

## Phase 2B | Authentication and account recovery

- D58. Serialize password outcomes with a conditional MongoDB update against the checked hash and unlocked account. The fifth consecutive failure starts a 15-minute lock. A failure after expiry starts a new cycle at one. Successful authentication clears the counter. Public demo accounts have the same policy.
- D59. Send an opaque 30-minute reset secret in the URL fragment. Keep only its digest on an active verified organization user. Require a matching password pair with a letter and a number, at least 12 characters and at most 72 UTF-8 bytes for bcrypt. Only the latest link works. Consume it and increment the credential version atomically. Exclude public demo accounts by reserved address and organization binding.
- D60. The login selector owns a fixed 24-hour deadline and credential version. JWT refresh and organization switches cannot extend it. Pass the deadline on the verified member because NextAuth v4 removes top-level expiry in server contexts. Cap AI grants at this deadline. Invalidate tab unlocks without changing the encrypted inventory or queue keys. Offline devices cannot learn of a remote reset until reconnection.

## Phase 2A | Organization-only inventory and AI privacy, 2026-12-28

- D55. Retire the shared inventory namespace, including old sessions and offline unlocks. The owner reports clearing historical Atlas records. This provides no evidence about existing browsers. Preserve both historical stores without opening, converting or replaying their contents. Keep the replay rejection marker. Membership grants remain authoritative even when historical account fields exist.
- D56. Keep authentication, business writes and the private signing key on Next.js. Require explicit production mode on Render, a separate security database for enabled production chat and separate upload and read keys. Operator ingestion credentials stay outside runtime. Only the owner can confirm external privileges and credential rotation.
- D57. Show concise synthetic-data guidance before chat and upload. Encrypted storage and sensitive-content filtering cannot guarantee provider-side privacy. Preserve all provider budgets, guardrails and retrieval decisions.

## Inventory access with attachments, 2026-12-28

- D54 extends D52. Keep up to three active attachments in a chat. Preserve already indexed IDs when adding files. File counts and extractive summaries cover every selected file. Ordinary stock questions use the workspace planner. Explicit cross-checks require a separate, signed, single-use document stock grant. Only exact matches use current stock values. No change to agreement publication, offline inventory, credential scope or provider budgets.

## PDF uploads and chat interaction, 2026-12-27

- D52. Separate login-scoped PDF chat from catalog publication. Bind each file to a verified membership and login, including on shared demo accounts. Limit search to 24 hours. Use an independent collection-scoped credential and retain the read-only client for published agreements. Only non-sensitive text PDFs are supported. Use extractive answers to keep numbers and references traceable.
- D53. Release authorized source text with the answer. The browser may open several already delivered excerpts instantly. A later revocation cannot recall bytes already released. Keep the bounded workspace history and two-minute offline privacy timer. Display the question while the request is pending and restore recoverable drafts.

## Shared full-product demo, 2026-12-27

- D50 supersedes D47 and the temporary session portion of D49. The owner requested six ordinary public accounts across two demonstration organizations. Use existing password authentication, team roles, stock writes and offline sync. Keep memberships fixed. Same-team activity is shared. Retain D48 for the optional signed-in PDF exercise.
- D51. Ship three separate operator scripts. Preserve existing application data by default and require interactive confirmation for a full reset. Never auto-seed during deployment. Apply the shared provider demo budget to both public accounts and the PDF exercise.

## Historical recruiter finalization, 2026-12-27

- D47 supersedes D45. Keep the signed-in picker and add temporary guest access through an isolated cookie and restricted gateway. A guest never joins an organization or receives a NextAuth business session. Start with all eight agreements active.
- D48 supersedes D46. Use persistent Qdrant Cloud collections for recruiter and organization evidence and retain the original evaluation collection. Publish the samples once with temporary credentials, keep originals for citation verification and use dedicated read-only runtime credentials. Keep stock in a separate immutable MongoDB collection. No per-session ingestion.
- D49. Share generation and embedding budgets across production workers using the existing security database. Reserve capacity for business users, cap guest sessions and expire them after 20 minutes. Operator jobs and traffic from other applications require separate monitoring.

## Historical signed-in recruiter demo, 2026-12-27

- D45. Offer the sample gallery only within the authenticated inventory assistant. Permit staff to try the fictional agreements without widening their real permissions. Use only server-bundled PDFs and synthetic stock, reapply selected IDs on every request and clear demo state on exit. The owner chose signed-in access over an anonymous endpoint.
- D46. Use the existing Qdrant local engine in memory for sample vectors. Batch up to three agreements per embedding call and reuse completed sample indexes for the process lifetime. Real organization snapshots keep their existing operator and cloud path.

## Phase 1K release preparation, 2026-12-27

- D42. Supersede the separate user experience in D41 with one workspace assistant. Keep the two isolated development launchers for reproducible tests. Require explicit feature and data approval settings. Keep private signing material in Next.js and provider credentials in FastAPI.
- D43. Reauthorize between planning and execution. Issue short, single-operation stock grants after planning so a slow model cannot use up the grant while classifying. Use a dedicated database for shared replay checks and request counters in production.
- D44. Require explicit reviewed links and controlled agreements. The product supplier display string cannot establish authority. Use one create-only snapshot per organization. Replacing snapshots, automating migrations and publishing real contracts require review. Keep the synthetic collection independent.

The owner approved the architectural direction and Phase 0B documentation on 2026-12-24. Implementation, purchases, migrations and deployments remain separately authorized. See [architecture](ARCHITECTURE.md) and [status](IMPLEMENTATION_STATUS.md).

## Accepted direction

| ID | Decision | Rationale and consequence |
| --- | --- | --- |
| D01 | Keep Next.js at the root and add a separately deployable Python service later. | Existing routes and offline workflows stay intact. A second runtime requires service authentication, deadlines and independent monitoring. |
| D02 | Use Next.js as the authenticated gateway. | Existing identity stays in one application. FastAPI must independently verify short-lived service assertions and enforce allowed actions. |
| D03 | Give the assistant dedicated read-only inventory access. | Fixed PyMongo tools provide predictable projections and calculations. Keep user records and ingestion writes outside this account. |
| D04 | Use Qdrant for document evidence and MongoDB for current inventory. | Live quantities remain queryable at request time. Hybrid answers require stable supplier IDs and applicable document versions. |
| D05 | Use bounded LangGraph routing with layered checks. | Explicit state and conditional edges make multi-step behavior testable. Simple answers can use direct formatting. |
| D06 | Develop with synthetic records and an online-only assistant. | Pending offline operations may change stock after synchronization. Show the server timestamp and sync warning. |
| D07 | Measure before adding advanced retrieval features. | A frozen baseline makes changes in quality, latency and cost attributable to specific changes. |

## Phase 1A implementation decisions

Use uv 0.14.0 with standard CPython 3.14.11 x64 and a project-local environment. Keep the existing MSYS2 interpreter untouched. Track the [dependency lock](../ai-backend/uv.lock) and keep testing packages in the development group. Read only service-prefixed process settings. Use unversioned probes and reserve /v1 for future business operations. Generate request IDs locally and log route templates with safe error codes in responses.

## Phase 1B implementation decisions

- D08. Use a dedicated RS256 key pair and fixed token type, issuer, audience and action for a bodyless access check. The gateway requires a verified organization session and inventory visibility. Legacy sessions are excluded. The assertion grants only access:check. No browser role, model input, session cookie or identity header can extend it.
- D09. Limit assertions to 30 seconds with a unique ID. Reject reused IDs within one FastAPI process and fail closed at capacity. Recheck access after the call. Restart and multiple workers require a shared atomic replay store before deployment. A successful check conveys no ongoing access. Require a fresh decision before every protected retrieval and design operation binding before adding tools.

## Phase 1C implementation decisions

- D10. Issue a distinct five-second, one-use inventory grant per validated call. Sign the exact tool, normalized arguments and current role after a fresh workspace check. Keep the grant inside trusted services. Restrict staff to stock and low-stock lists. Restrict other initial tools to administrators. Omit financial, supplier, user and free-text movement fields for both roles.
- D11. Use the dashboard active-product rule, including equality at minimum stock. Return server retrieval time and explicit partial coverage. Withhold aggregate totals above 1,000 products. Show only recorded movements for active SKUs. O03 remains open for sales, historical reconstruction, currency and valuation.

## Phase 1D implementation decisions

- D12. Keep the supplier model synthetic. A single organization snapshot owns suppliers, product identities, explicit links and agreement versions. A unique name or alias remains a candidate for human verification. Keep all verified relationships visible to the fixture resolver, including non-preferred alternatives. Conflicting preferences require review.
- D13. Use date-only, half-open applicability intervals and document-level grants in fixtures. Require one eligible published version per supplier and product for an unambiguous reference. Multiple eligible versions or documents return a conflict. These conventions leave O02 and O05 open for business approval before permanent adoption.

## Phase 1E implementation decisions

- D14. Use [pypdf](https://pypi.org/project/pypdf/) 7.4.2 (BSD-3-Clause) for controlled text extraction and [ReportLab](https://pypi.org/project/reportlab/) 5.2.0 (BSD) for development fixtures. Keep actual uploads disabled. O06 remains open for storage, retention and confidential processing.
- D15. Keep the index local and in memory. Verify the entire replacement before publication. Preserve numbered clauses, page-local citations, exceptions and table headers. Use character limits with repeated structural labels initially. Recheck token limits and retrieval quality before adopting an embedding configuration.

## Phase 1F implementation decisions

- D16. Use the Apache-2.0 [MiniLM model](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) with pinned revision and verified artifact hashes. Run ONNX Runtime on CPU with Tokenizers and NumPy. Reject inputs above 256 word pieces including special tokens. Use masked mean pooling and normalized 384-dimensional vectors. Changing models requires a fresh index and calibration.
- D17. Use [Qdrant Client local mode](https://github.com/qdrant/qdrant-client) with cosine similarity and a bounded synthetic collection. Preserve raw rankings, calibrate on development cases only and report lost coverage and abstentions. The pilot cutoff is experimental. Hosted inference and real document access remain unapproved.

## Phase 1G local decisions

- D18. Use [LangGraph](https://docs.langchain.com/oss/python/langgraph/graph-api) 1.3.6 with a fresh request graph and tracing disabled. Keep access checks, inventory arguments, evidence validation and arithmetic in Python. Use direct excerpts for semantic answers to avoid introducing unsupported numbers.
- D19. Use [Qwen3 0.6B Q8_0](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF) with [llama.cpp b13710](https://github.com/ggml-org/llama.cpp/releases/tag/b13710) for CPU evaluation. Verify both artifacts against pinned SHA-256 hashes. Restrict the model to one action label. The test runner starts a temporary authenticated loopback server. No hosted model account is needed.

## Phase 1H local decisions

- D20. Keep the previous graph as a recorded baseline with authorization intact. Freeze a local planner decision for each development case to isolate application behavior. Keep the real model and disposable replica demonstration separate. Avoid a runtime switch that could turn controls off.
- D21. Allow only complete reviewed agreement clause formats for extraction. Reject suspicious tool fields and inconsistent totals. Keep all answers plain text and require safe text rendering in a future UI. Apply a rolling 30-request limit per local agent instance. Deployment requires a shared gateway limit tied to a trusted identity.

## Phase 1I local decisions

- D22. Keep chat disabled by default and unavailable in production. Use a separate demo application, a loopback-only upstream and body-bound assertions distinct from inventory grants. Share only synthetic fixtures across demo users. Retain the role boundary and repeat authorization on source requests.
- D23. Keep a maximum of 12 independent turns in the current view. Avoid persistent conversation storage, HTML rendering, remote media and Markdown links. Show the sample data boundary and local sync state separately. Keep the browser integration harness independent of real sessions and databases.

## Phase 1J evaluation decisions

- D24. Compare the original and tuned graph on the same development labels. Keep all authorization checks active. Freeze the candidate before scoring reserved cases. Archive the first holdout results even when targets are missed. Treat the exposed questions as regression cases for subsequent changes.
- D25. Retain the narrow overlap correction for combined stock and delivery intents and explicit low-stock lists. Keep numeric comparisons and permissions independent of planner labels. Defer activation pending improved coverage and another independent evaluation.

## Phase 1J additional optimization decisions

- D26. Preserve the first 150-case results. Reuse those questions for development and regression only. Compare the previous and revised agents against the same 50 newly authored labels and all three sample products. Record regressions and replay stability. Once examined, these questions also become regression material.
- D27. Recover explicit intents before existing access checks and narrow hybrid retrieval to the standard delivery clause first. Preserve the strict calendar-day comparison, model, retrieval threshold, authorization and retry limits. A new exception or unfamiliar phrasing can still require clarification.

## Local model retirement

- D41. Retire the CPU inference paths and local demo grants at the owner's request. This supersedes D37. Use Gemini 3.5 Flash-Lite and Gemini Embedding 2 for inference. Preserve historical reports and deterministic fixtures for offline tests. Workspace inventory remains a distinct read-only mode.

## Phase 1J.2F evaluation

- D39. Run the 50 newly authored questions first and report them separately from the 200 regression questions. Preserve the original hybrid snapshots, fixed labels and application verification. Repeat the 69 former holdout cases and 50 previous fresh cases separately. Do not tune on independent outcomes.
- D40. Use a local SQLite checkpoint with a fingerprint of the evaluation inputs. Record model attempts before dispatch and include rate-limited work in usage. Keep signed replica runs separate from fixture trial metrics. Report unknown billing and unmetered embeddings explicitly. No new dependency or production activation.

## Phase 1J.2E.1 offline chat

- D38. Keep completed answers readable in memory for up to 120 seconds after connectivity loss. Sending and source requests remain online-only. Successful verification of the same session and access before expiry preserves the conversation. Repeated connectivity changes cannot extend the original deadline. The owner accepts the brief visibility of previously authorized answers while offline.

## Phase 1J.2E integration decisions

- D36. Separate the hosted synthetic assistant from workspace inventory reads. Give each mode a separate authorization boundary. Keep activation limited to explicit development sessions. Retain the existing local demo to reproduce earlier results.
- D37. Move ONNX Runtime and Tokenizers to the development dependency group without changing pinned versions. Lazy-load the legacy MiniLM and Qwen adapters only for the original demo. The Gemini preview uses neither model.

## Phase 1J.2D guardrail decisions

- D34. Keep authorization, data checks and final display verification in application code. Validate the composed text against locally bound facts before release, including the source attached to each sentence. Do not add a second model to judge the first.
- D35. Preserve the Phase 1H runner and measurements. Reuse its cases in a separate deterministic simulation and keep the opt-in live check limited to fixed synthetic examples with read-only cloud access. Do not upload the manipulated PDF to the cloud.

## Phase 1J.2C grounded generation decisions

- D32. Preserve the original verified graph answer. Provide [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output) with verified facts in the selected language. Python uses Hindi inventory markers with an English default. Gemini orders the facts. Python places timing exceptions and the coverage warning last. Accept only an exact multiset of complete sentences in one language. Bind references locally and withhold unsupported output. This deliberately limits paraphrasing and applies only to the reviewed synthetic clauses.
- D33. Use the frozen 0.70 cutoff for the opt-in Gemini cloud smoke path. Leave earlier local runs at 0.45. Share the planner's request budget and retry policy while counting generation separately. Use a 768-token answer cap to fit multiple cited claims and coverage warnings.

## Phase 1J.2B synthetic retrieval decisions

- D30. Use [Gemini Embedding 2](https://ai.google.dev/gemini-api/docs/embeddings) with separate document and search query prefixes, 768 dimensions, unit vectors and cosine similarity. Use the existing locked SDKs. Re-embed synthetic chunks in a separate collection. Preserve the historical local baseline.
- D31. Use a temporary [Qdrant database key](https://qdrant.tech/documentation/cloud/authentication/) for create-only ingestion on a dedicated empty cluster and a collection-scoped read-only key for evaluation. No automatic replacement, deletion, production data or application activation. Select the cutoff on development data only.

## Phase 1J.2A Gemini planner decisions

- D28. Pin [google-genai 3.12.0](https://pypi.org/project/google-genai/3.12.0/) and [gemini-3.5-flash-lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite). Use a manual function declaration for intent selection. Reject unexpected arguments, multiple calls, truncated responses and free text. Avoid autonomous tool execution and silent model fallback.
- D29. Use process-only credentials and bounded application retries. Keep hosted inference opt-in for synthetic cases. Check [project limits](https://ai.google.dev/gemini-api/docs/rate-limits), [pricing](https://ai.google.dev/gemini-api/docs/pricing) and [data terms](https://ai.google.dev/gemini-api/terms) before activation. Free-tier availability does not authorize confidential data processing.

## Proposed implementation choices

Additional LangChain components remain candidates. Vercel and Render are hosting targets.

Before adoption, verify current official releases, Windows and hosting compatibility, model lifecycle, data handling and pricing. Record the selected configuration and validation results. Recheck [Gemini models](https://ai.google.dev/gemini-api/docs/models), [pricing](https://ai.google.dev/gemini-api/docs/pricing), [PyMongo Async](https://www.mongodb.com/docs/languages/python/pymongo-driver/current/reference/migration/), [Qdrant search](https://qdrant.tech/documentation/concepts/search/) and [PyMuPDF licensing](https://pypi.org/project/PyMuPDF/).

## Owner choices recorded on 2026-12-24

- O01 resolved in principle. Each business needs isolated users, data and documents. Public signup requests staff membership. The target organization's administrator must approve before access. First-admin provisioning, organization discovery and handling existing accounts still require design.
- O04 approved policy. Staff may view and manage inventory and selling prices, with configurable category and export permissions. Reserve purchasing costs, margins, financial reports, supplier contracts, uploads and user management for admins. Future staff assistant access is limited to authorized stock and application help. Staff contact visibility and history retention remain open.
- Proposed approval notification policy for review in 0C.2. Display pending requests in an authenticated admin dashboard. Optionally notify organization admins once per new request with a link to that dashboard. Require authenticated authorization for the decision. Implemented locally in 0C.2E.

## 0C.2A decisions

Use shared collections with organization ownership on [Atlas M0](https://www.mongodb.com/pricing). Respect the owner's zero-cost constraint. No paid upgrades. [MongoDB's shared collection approach](https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/) requires application-enforced isolation on every query. The free tier has finite storage and throughput shared across organizations.

Use separate membership records, one selected organization per session and configurable INR and Asia/Kolkata defaults. The verified creator becomes the first administrator of a new organization. Staff use joining codes, email verification and admin approval. Dashboard and email notifications and the review workflow were added in 0C.2E. Preserve existing test records until the owner approves their disposition.

## 0C.2B implementation decisions

- Stage organization onboarding behind a server-only opt-in. Remove unrestricted public registration. Keep existing test sign-in working and deny new organization sessions access to legacy shared routes until each operation has a tenant boundary.
- Require the original password and a single-use emailed token. Keep the token in the link fragment until the user confirms. A verification transaction provisions one organization administrator or one pending staff membership. This verifies the account email only. A separately supplied business contact email is unverified.
- Use one expiring database selector per login. Organization switching cannot change another device's selection. Database-backed rate limits and the existing SMTP service avoid new providers.
- Before rollout, confirm unique and TTL indexes, transaction support, mail delivery, scoped APIs and offline isolation. The confirmation UI was added in 0C.2D. Reviewing administrators are notified in 0C.2E.

## 0C.2C implementation decisions

- Keep the original test accounts in a shared legacy namespace limited to records where organizationId is absent. Reject missing organization selection for organization accounts. Explicit null ownership is excluded from both paths.
- Assign ownership on the server, reject client ownership changes and validate category relationships against the same scope. Return 404 for out-of-scope resource IDs. Use membership roles and preferences for organization search and alert delivery.
- Declare compound uniqueness for organization and SKU, and organization and category name. Category comparisons use English case-insensitive collation. Keep automatic index creation disabled for the three inventory models so a server start cannot apply these schema changes. Verify the old indexes, duplicate groups, replacement indexes and rollback plan before any separately approved database changes.

## 0C.2D implementation decisions

- Provide administrator-only joining code reveal on demand. For new organizations derive a 128-bit code from HMAC-SHA256 using NEXTAUTH_SECRET, a versioned purpose, organization ID and a random per-organization seed. Preserve hashed lookup. Exclude the seed and hash from normal queries and JSON. Check the derived code against the stored hash before returning it.
- Existing hash-only codes and a changed server secret cannot reproduce a matching code. Preserve existing hashes. Plan explicit code rotation or reissue before changing the secret. No automatic backfill or rotation.
- Keep organization inventory online-only and retain legacy offline data. Use the existing server-authorized selector and refresh the session after switching. Do not activate onboarding on shared deployments before review, database and browser isolation checks.

## 0C.2D.1 implementation decisions

- Fail closed on inconsistent workspace context. Keep the browser header optional for compatibility and never use it to assign identity or ownership. Refresh stale tabs without automatically replaying a rejected write.
- Stock movements require transactions. Reject insufficient outgoing stock, oversized transfers and non-positive or fractional quantities. Preserve manual count edits with an expected-stock comparison. An old client editing stock must refresh before saving.
- Use the current dashboard API to generate a summary CSV. Show the action for administrators and users with export_data. Keep user search results inline until a directory exists. Use an access-restricted page for permission redirects.
- Retire only the old API response cache on worker activation. Preserve legacy offline queues and defer account-specific offline storage to 0C.3.

## 0C.2E implementation decisions

- Manage staff in the selected organization only. Keep view_inventory as the baseline for approved staff. Inventory management is initially selected. Category management and export are optional. No administrator promotion, account deletion or financial permissions are available here.
- Use versioned transitions for approval, rejection, editing grants, suspension and reactivation. Rejecting a request is final in this UI. Suspension preserves grants and does not deactivate other memberships.
- Send post-commit notifications using existing SMTP. Respect the organization notification setting and individual administrator preferences. Links open Team without granting approval. A rejection reason is shared with the applicant. Email is best effort and the dashboard remains authoritative.
- Regeneration is explicit and can recover an unavailable code. Previous codes and related unverified signups become invalid. Verified pending requests and existing memberships remain intact. Do not automatically rotate codes.

## 0C.2F verification decisions

- Preserve test accounts and unassigned inventory in the legacy namespace until the owner decides otherwise. Do not assign an arbitrary organization, delete rows or infer ownership. Isolate all verification writes in a disposable replica set with synthetic identities.
- Rehearse replacement indexes alongside the old global constraints. Global indexes still prevent cross-tenant reuse until removed. Once different tenants reuse a key, the old unique index can fail to rebuild. Verify the original comparison rules again before rollback.
- Keep the [catalog review](../scripts/inventory-index-review.mjs) read-only. No cloud migration command is wired to the application or its environment. Follow the [transition and rollback guide](DATABASE_VERIFICATION.md) under separate authorization. Keep activation deferred pending review of the actual catalog and browser isolation.

## Open decisions

| ID | Question | Needed before |
| --- | --- | --- |
| O02 | May a product have multiple suppliers? How are supplier identities, aliases, overrides and current agreements confirmed? | Permanent supplier schema and migration |
| O03 | Which currency, rounding, selling or cost basis, product statuses and movement reasons govern reporting? | Financial, sales and historical tools |
| O05 | What do delivery ranges, calendars and conflicting terms mean for the business? | Hybrid answer acceptance |
| O06 | Which PDF license, private storage, retention policy, model data terms and spend limits are acceptable? | Provider adoption and confidential uploads |

When resolving a question, record the owner-approved choice, date, rationale, affected milestones and verification evidence. Preserve previous decisions when superseding them.

## 0C.3 offline decisions

- Keep Dexie and the existing PWA plugin. Register from the App Router and exclude the non-public app build manifest to avoid an aborted worker install. Keep authenticated API responses out of Cache Storage.
- Leave the old shared inventoryDB and dailyBackup untouched. No reliable ownership mapping exists. Review old devices and reconcile outstanding records before rollout. Avoid clearing browser storage.
- Persist every stock change before sending it. Retry only within the same authorized workspace. Do not discard failed submissions or automatically overwrite a changed absolute count. Retain receipts for delayed retries. Monitor collection growth and define a retention policy before purging any receipts.
- Permit same-tab offline reload within session lifetime. Require online authentication to obtain new keys. Protect offlinekeys with the same controls as authentication data. A compromised origin, an unlocked browser or plaintext exports remain risks.

## 0C.3A verification decisions

- Keep offline saves transactional. A quota failure must preserve earlier edits and their projected stock. An acknowledgement missing its operation ID cannot release a queued edit.
- Check worker activation and old cache removal separately. The browser can switch controllers while activation cleanup is still running.
- Continue using synthetic data for Phase 1A. Keep physical device coverage, real worker upgrade rehearsal, provider credentials, production activation and remote index changes separate from local FastAPI scaffolding.
