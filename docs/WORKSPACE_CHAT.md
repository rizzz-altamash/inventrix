# Ask MIRA | Workspace chat

## Workspace request lifecycle

[System boundaries](ARCHITECTURE.md#system-and-workflow-guide) · [Routing](#routing-and-grounding) · [Document lifecycle](#document-lifecycle)

The sequence follows a normal workspace question. The browser talks to Next.js. Only the gateway contacts the configured FastAPI origin. The readiness probe carries no business payload.

~~~mermaid
sequenceDiagram
    participant B as Browser
    participant W as Next.js
    participant F as FastAPI
    participant G as Gemini
    loop Initial probe and up to ten retries
        B->>W: POST /api/ai/ready
        W->>W: Check session, workspace and budget
        W->>F: GET /ready
        F-->>W: Readiness state
        W-->>B: Ready or bounded failure
    end
    opt Ready before deadline
        B->>W: POST /api/ai/chat
        W->>W: Validate input, access and rate limits
        W->>F: Signed POST /v1/plan
        F->>F: Verify assertion and normalize question
        F->>G: Request supported action
        G-->>F: Proposed action
        F-->>W: Checked action and optional typed call
        W->>W: Check plan and reload access
        W->>F: Signed POST /v1/assistant with grant if needed
        F->>F: Verify grant, obtain evidence and run workflow
        F-->>W: Answer status, products and sources
        W->>W: Validate schema and recheck current access
        W-->>B: Scoped response
    end
~~~

[probeUntilReady](../components/assistant/recovery.js) exits on success, cancellation, terminal failure or the retry deadline. Only transient readiness failures qualify for retry. Exhaustion leaves the user a manual retry. Readiness says the service initialized. It cannot establish that a particular agreement is indexed.

[workspaceChat](../lib/aiGateway.js) binds each service assertion to the request path and body digest. [AccessVerifier](../ai-backend/app/security/access.py) checks RS256 claims. [authenticate and consume](../ai-backend/app/workspace.py) enforce request binding, expiry and configured replay controls. Production requires separate shared state. A tool grant binds a specific call to the subject, membership, role and organization. Invalid authorization stops the request.

### Routing and grounding

~~~mermaid
flowchart TD
    R[route] -->|Structured or hybrid| I[read]
    R -->|Semantic| D[retrieve]
    R -->|Help, clarification or refusal| F[finish]
    I -->|Structured| F
    I -->|Hybrid| D
    D -->|Missing clause and budget available| D
    D -->|Complete or budget exhausted| F
~~~

These are the four nodes in [Agent.ask](../ai-backend/app/agents/workflow.py). The workspace adapter supplies the checked action and any preauthorized stock result. The graph validates the requested call against that result. In contrast, [Recruiter.respond](../ai-backend/app/recruiter.py) provides its own scoped planner and inventory callback.

| Question | Execution and failure behavior |
| --- | --- |
| Stock for SKU SCN-10 | [Typed tools](../ai-backend/app/tools/inventory.py) project active products within the granted organization. Staff can request stock and low-stock lists. Administrator summaries require additional access. Missing stock records are distinct from a zero balance. |
| What is the return window for SKU SCN-10? | Resolve the SKU to a verified supplier link and an applicable published agreement. Search eligible chunks and require a supported return clause. A name similarity alone cannot establish a link. |
| Which low-stock products have suppliers whose delivery time exceeds seven days? | Read active rows at or below minimum, including zero. Resolve agreements per SKU, search the standard delivery clause first and refine with the original question only if evidence is missing and budget remains. |

**Hybrid evidence path**

~~~mermaid
flowchart TD
    S[Low-stock rows] --> P[Resolve canonical product and supplier IDs]
    P --> V{Applicable version?}
    V -->|No or conflicting| U[Record coverage gap]
    V -->|Yes| Q[Search filtered Qdrant points]
    Q --> E{Original eligible clause verified?}
    E -->|No after bounded search| U
    E -->|Yes| C[Extract calendar day range]
    C --> A[Over, within or uncertain]
    A --> F[Recheck evidence and report coverage]
    U --> F
~~~

[Supplier resolution](../ai-backend/app/suppliers/resolution.py) checks verified links and effective versions. [Dense search](../ai-backend/app/retrieval/search.py) filters candidate identities and checks scores and returned payloads. The workspace uses a 0.70 cutoff and up to five hits per query. The ordinary search budget is six searches across the turn. The recruiter path supports batches of up to eight relationships per pass.

[Clause extraction](../ai-backend/app/agents/evidence.py) binds the quote to SKU, supplier, document, version, page and chunk. A lower bound above seven confirms a match. An upper bound at most seven excludes it. A range spanning seven remains uncertain. Missing coverage can yield partial or insufficient evidence.

[Input guards](../ai-backend/app/agents/guards.py) screen instructions and unsupported writes before planning. [Grounded rendering](../ai-backend/app/agents/grounded.py) checks displayed facts and source references against approved lines. [Workspace execution](../ai-backend/app/workspace.py) rechecks the agreement revision, product mapping and date before returning. A changed scope or failed validation can stop delivery even after retrieval.

### Document lifecycle

~~~mermaid
flowchart TD
    A[Reviewed catalog and text PDFs] --> B[Validate links and parse sections]
    B --> C[Approve exact revision and verify product IDs]
    C --> D[Publish and verify agreement vectors]
    D --> E[Recheck products and store MongoDB snapshot]
    E --> F[Load authorized revision for workspace questions]
    T[Temporary attachment] --> U[Validate and extract text]
    U --> V[Embed chunks and encrypt stored content]
    V --> W[Login-scoped upload collection]
    W --> X[Check visibility and answer]
    W --> Y[Revoke or expire access]
    Y --> Z[Remove expired points]
~~~

- **Reviewed agreements** use an [operator script](../ai-backend/scripts/agreements.py) with separate credentials. Publication spans two stores without a distributed transaction. [Runtime loading](../ai-backend/app/agreements.py) requires administrator access, enabled documents, verified products and a matching published snapshot.
- **Recruiter mode** uses a separate signed request to `/v1/recruiter`. Selected bundled PDFs limit visible evidence. Published Juniper links require eight matching active products. Without those links the dedicated synthetic catalog is a separate source. A changed linked mapping fails verification.
- **Temporary PDFs** use `/v1/upload` and `/v1/documents`. [Uploads](../ai-backend/app/uploads.py) bind ownership to organization, user, membership, role and login. Document requests can use semantic evidence or explicit item references with a separate stock grant. Access expires after 24 hours. Physical cleanup can follow later. These files never enter the reviewed catalog.

[ChatHistory](../components/assistant/ChatHistory.jsx) keeps turns in memory. Reconnection within the two-minute grace period requires session verification and, where relevant, attachment or recruiter selection checks. Expiry clears the thread. New questions require connectivity.

## Phase 3C.UI-1 | Appearance

MIRA inherits the application appearance selector. System follows the OS. Light and Dark override it until changed. The system-only appearance described in the historical Phase 3A notes has been superseded. [Theme verification](PHASE_3C_UI_REDESIGN.md) includes a change during an active chat.

The dashboard has one workspace assistant. Next.js authenticates each turn. FastAPI uses Gemini 3.5 Flash-Lite to choose an operation and compose verified facts. MongoDB supplies stock and totals. Gemini Embedding 2 and Qdrant supply real workspace agreement matches after a separate publication. Six public demonstration accounts use the normal signed-in dashboard. The optional supplier picker uses eight sample agreements with verified linked Juniper stock or explicitly labeled fixed sample quantities. The old loopback launchers are development fixtures.

## Phase 3B | Connecting to MIRA

Independent X4 targets elapsed seconds 0, 3, 7, 12, 18, 25, 33, 45, 60, 78 and 85. A five-second final probe fits within the nominal deadline. Late wakeups can still require manual recovery. Allow at least three seconds after a failure and honor longer Retry-After hints within the 90-second window. Disabled or misconfigured services terminate recovery.

A submitted question stays visible while MIRA connects. The initial check displays “Thinking...” for chat and “Vectorizing...” for PDF uploads and recruiter activation. Only the text blinks. The icon and Cancel stay steady. This is a UI label. Recruiter agreements are already indexed. Once ready, the panel shows the appropriate checking message. Connection messages appear only after a transient failure or timeout. Numbered retries start only when a new check is issued. Cancel stops recovery and restores the draft. An exhausted check offers **Try Again**. This starts a fresh connection window. A response lost after submission may have been processed. Review the result before resubmitting manually.

Uploads check once per batch. A failed connection before deletion leaves the PDF attached. Preview and activation have their own user-initiated checks. Going offline cancels recovery and starts the existing privacy flow. Reconnection requires verification and never resubmits the question automatically. See [operator notes](PHASE_3B_REPORT.md) for local verification and hosting constraints.

## Phase 3A | MIRA

MIRA stands for Multi-source Inventory Retrieval Assistant. Open **Ask MIRA** from the dashboard header. Narrow screens show the Sparkles icon with the same accessible name. The welcome and loading states use the Bot icon. Replies show the recruiter route when supplied. Otherwise the heading describes the returned inventory, agreement or PDF evidence and is omitted when none is present. The loading text defaults to a left-to-right opacity sweep. Set `loadingAnimation` in `components/assistant/Conversation.jsx` to `blink` for a synchronized Bot and text fade. Cancel remains steady in both modes. The left panel follows the system color scheme and reduced-motion preference. The welcome screen adapts to the current mode and role. Attach a PDF before asking for a document comparison. The recruiter picker stays separate from uploaded PDFs. Its deletion example demonstrates a read-only refusal.

The scrollable conversation starts with the provider disclosure in model-enabled modes. The composer remains outside the scroll area. New chat resets the current context according to the existing thread rules. Exit PDFs or Exit demo returns to workspace chat. The offline deadline still applies across contexts. The [Phase 3A report](PHASE_3A_REPORT.md) covers local checks and manual review.

## Phase 2F inventory freshness

The inventory panel now distinguishes a failed refresh from a disconnected browser. An online service error can leave the last encrypted snapshot visible while retry runs. AI tools continue to use authorized server data. Local pending edits and older snapshots may differ. This change does not expand AI tool limits or alter the recruiter dataset.

## Phase 2E stock classification

Compare the same active organization and synchronized snapshot. At minimum 7, quantities 0, 7 and 8 mean two low products including one out of stock. Both English and Hinglish summaries identify the subset. The dashboard can include pending edits. The fixed recruiter dataset and lists with coverage limits are separate. No planner, grant, quota or retrieval changes.

## Phase 2D inventory checks

Only active synchronized products are eligible for workspace stock reads. Archive a synthetic product, refresh and ask for its SKU. Expect no active match. Restore the product under Products and check the unchanged balance. Low-stock results can be partial when individual rows are invalid. An invalid count prevents a trustworthy summary. An incomplete document comparison withholds matches to avoid a false absence or ambiguous name. Historical demo samples are independent.

## Phase 2C selection checks

A rejected applicant can reach the organization chooser. Without an approved selection there is no dashboard assistant, inventory scope or AI grant. The chat gateway returns 409 for the missing workspace. Approval and selection are required before asking a question. Public demo assignments remain fixed.

## Phase 2B session checks

The gateway caps short-lived AI grants at the original login deadline. Password reset invalidates older login selections on their next server check. Reauthenticate after reset or expiry. Old temporary PDF IDs belong to the previous login. Inventory encryption keys and queued movements remain recoverable by the same authorized user and organization.

## Phase 2A owner checklist

Keep credentials out of chat, terminal output, screenshots and version control. Perform these steps privately with separate authorization for deployment changes. Local tests cannot confirm rotation or hosted grants.

1. Revoke previously shared Gemini keys, check usage and issue a fresh restricted key for the worker only. See [Google key guidance](https://ai.google.dev/gemini-api/docs/api-key).
2. In a fresh trusted checkout without an existing key directory, run the Git Bash generator below. Preserve the current local directory. Use a different pair per environment.
3. Update Vercel server secrets with the new private key and Render with the matching public key. Coordinate cutover while chat is disabled. Never expose secrets through NEXT_PUBLIC variables. Use a dedicated NextAuth secret, HTTPS origins, organization onboarding enabled and explicit production mode on Render. Verify a signed synthetic request after cutover and retire the previous pair.
4. Check Atlas roles directly. Limit the AI inventory reader to find on products and, when enabled, ai_agreements and recruiter_products. Keep application writes on Next.js. Restrict the separate worker state identity to security state and its TTL index in a different database. Never grant readAnyDatabase or reuse the application writer.
5. Limit the Qdrant reader to the two permanent agreement collections. Allow a distinct optional upload writer only on inventrix_chat_uploads_v1. Revoke temporary publication credentials. Keep operator keys and ingestion URIs outside both runtimes.

The chat panel and upload picker tell users to submit fictional data only. Keep personal information, credentials, sensitive financial details, confidential business records and private supplier agreements out of questions and files. Storage encryption does not prevent external inference. See [OWASP secret lifecycle guidance](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html).

## Before enabling

Use a disposable organization with non-sensitive data first. Questions, selected inventory facts, SKU values and applicable agreement facts may go to Google. Publication embeds document text. Qdrant receives vectors and identifying metadata. Review [Gemini data terms](https://ai.google.dev/gemini-api/terms) for the actual account. Unpaid services prohibit sensitive, confidential or personal information. Keep approval false until the data and provider arrangement are approved. Revoke any API key shared in chat and use a fresh key.

## Local setup in Git Bash

Use the installed Node 24 and locked Python environment. For a fresh checkout see [service setup](../ai-backend/README.md). From the repository root, generate a dedicated key pair once per environment.

~~~bash
node scripts/ai-keys.mjs
~~~

The script creates an ignored directory and refuses to overwrite it. Copy the single assignment from `.inventrix-keys/web.env` to the root `.env.development.local` in an editor. Copy the assignment from `.inventrix-keys/worker.env` to `ai-backend/.env`. Keep literal escaped newlines intact. Avoid duplicate variable definitions. Never paste key files into chat or commit them.

**Root web app** — keep the existing test database, authentication secret and organization setup. Add or update these values alongside the private key.

~~~dotenv
NEXTAUTH_URL=http://localhost:3000
ORGANIZATION_ONBOARDING_ENABLED=true
NEXT_PUBLIC_INVENTRIX_AI_MODE=workspace
INVENTRIX_AI_ENABLED=true
INVENTRIX_AI_URL=http://127.0.0.1:8000
~~~

**FastAPI** — use [the template](../ai-backend/.env.example) alongside the public key. Use a separate read-only database user with find permission on `products` and, when documents are enabled, `ai_agreements` and `recruiter_products`. Point the URI at the same named database as the web app. Percent-encode credentials in the URI. Never reuse the web app's write credential. The following example assumes approval for non-sensitive test data.

~~~dotenv
INVENTRIX_AI_ENVIRONMENT=development
INVENTRIX_AI_ENABLED=true
INVENTRIX_AI_DATA_APPROVED=true
MONGODB_READONLY_URI=mongodb+srv://reader:replace_me@cluster.example/inventrix
GEMINI_API_KEY=replace_me
INVENTRIX_AI_DOCUMENTS_ENABLED=true
GEMINI_RPM=12
GEMINI_DAILY_LIMIT=450
QDRANT_URL=https://your-cluster.cloud.qdrant.io
QDRANT_READ_API_KEY=replace_me
INVENTRIX_AI_STATE_URI=mongodb+srv://state:replace_me@cluster.example/inventrix_security
~~~

The worker loads its local file when `INVENTRIX_AI_ENVIRONMENT` is absent from the parent shell. Setting that variable in the process selects environment-only configuration. Shell values override files. Restart both processes after editing configuration.

**Terminal 1**

~~~bash
cd /c/RIZWI/Projects/Inventrix/ai-backend
source .venv/Scripts/activate
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
~~~

**Terminal 2**

~~~bash
cd /c/RIZWI/Projects/Inventrix
npm run dev
~~~

Open http://localhost:3000/dashboard with an approved organization login, active selection and inventory permission. Use **Ask MIRA** in the header or the MIRA icon on narrow screens. A personal account or missing membership hides the button. Use the same origin as NEXTAUTH_URL.

## Smoke checks

~~~bash
curl -i http://127.0.0.1:8000/ready
curl -i -X POST http://127.0.0.1:8000/v1/plan
~~~

Expect 200 and 401 respectively. A 404 for the second check means the workspace routes did not load. Readiness reports a completed startup. It does not continuously probe the providers.

1. Ask `List low stock products` and `Stock for SKU ABC` using a real test SKU. Compare with synced active products. An admin can ask `Show inventory summary`. The summary cap is 1,000 active products. Low-stock results are capped at 20.
2. Wait for the request budget if needed. Ask `SKU ABC delivery time?` and `Which low-stock products have suppliers whose delivery time exceeds seven days?`. With no applicable documents expect an evidence gap. With a reviewed match check the version, page, quote and comparison. Seven days is within the threshold.
3. Check staff denial of agreements and summary, workspace reset, suspension, offline send blocking and the two-minute history expiry. Confirm that pending edits stay excluded. Verify no chat response is available from the service worker while offline.

## Temporary PDF chats

The **Upload PDFs** button sits immediately left of **New chat**. Signed-in members with inventory access, including staff and public demo accounts, can ask about their own non-sensitive text PDFs. The same panel can answer document questions, check synced workspace inventory and match items across both. Use **Exit PDFs** to recover the workspace conversation. The recruiter picker and reviewed workspace agreements keep their existing publication and authorization rules.

### One-time setup in Git Bash

Use the existing cluster. Keep `INVENTRIX_AI_DOCUMENTS_ENABLED=true` and the existing `QDRANT_URL` and `QDRANT_READ_API_KEY` in FastAPI. After authorization to create the upload collection, run the following from the repository root. The hidden prompt takes a temporary Qdrant database manage key. The script checks the vector schema and creates missing indexes. It never resets a collection or publishes sample documents.

~~~bash
cd ai-backend
bash scripts/setup_uploads.sh
~~~

Revoke the temporary key after setup. In [Qdrant Cloud](https://qdrant.tech/documentation/cloud/authentication/) create a separate granular database key with read/write permission **only** on `inventrix_chat_uploads_v1`. Verify the grant in the console. The service needs point query, upsert and deletion of expired points. Do not grant collection management or access to other collections. Set the following in `ai-backend/.env` locally and in the Render service when deploying.

~~~dotenv
QDRANT_UPLOAD_API_KEY=replace_with_upload_collection_only_key
~~~

Keep operator credentials out of runtime. No frontend environment changes or MongoDB publishing permissions are needed. Restart FastAPI and run the matching web build. Without the new key uploads return 424, while normal chat and pre-indexed agreements continue working. Disabling uploads also stops automatic cleanup. Plan cleanup of expired points before retiring this key.

### Verification and limits

- Select one to three text PDFs, then click **Upload and chat**. Each file is limited to 2 MiB, 24 pages, 12,000 characters per page and 32 chunks. Select files together or add them one at a time. Use **Manage** to add or detach files while keeping the conversation. Each filename must be distinct. Only queued files upload, one request at a time. Removing a file excludes it from future answers. Earlier turns retain their original citations. Six upload attempts per account per ten-minute window are allowed. A worker processes one upload at a time. Encrypted, scanned, form-enabled, annotated or unsafe documents may be rejected. Do not upload sensitive, personal or confidential information. Text goes to Gemini for embedding and selected passages go to Gemini for relevance ranking.
- Try a synthetic policy with a delivery time on page two. Ask `Delivery kitne din mein hogi?`. Check the page and exact passage in **PDF sources**. Answers quote the document in its original language. Attaching a file never promotes it to an approved supplier agreement.
- In a synthetic PDF include a payment window, delivery time and no cancellation policy. Ask `PDF ke hisaab se delivery kitne din mein hogi?` and verify the page. Ask `Summarize only the payment terms and cancellation conditions.` and check the missing cancellation disclosure. Quotes remain in their source language.
- With attachments active, an admin can ask `How many units do we have?` for workspace totals. Test `Is this available?` with one clear code and again with two codes. Expect clarification for ambiguity.
- In a separate chat attach one text PDF containing just `SKU-100 | 5 units` with seven synced units in a synthetic workspace. Ask `Can we fulfil this order?`. Repeat with eight units and then with unspecified units. Expect sufficient, insufficient and clarification respectively. No stock is reserved.

- Attach two non-sensitive PDFs. Ask `How many PDFs are uploaded?` and `Summarize the PDF info.`. Expect the active file names and up to three cited highlights per file. Neither operation consumes additional Gemini requests.
- Ask `Are the items mentioned in the PDF available in my inventory?`. Check returned counts against synced active products. A labeled SKU with no match differs from zero stock. The comparison checks up to 64 references against active inventory, even in larger catalogs. It reports up to ten results and ten cited sources with a coverage warning on truncation. In an isolated fixture with Blue Pen at seven units, try separate PDFs containing `SKU: SKU-100`, `Blue Pen XL` and `SKU OTHER-2 Blue Pen refill`. Only the first should return seven units. Check each citation against the original page. It does not infer aliases, substitute products or unrecorded items. Unrecognized names may be omitted. Ask `Stock for SKU ABC` with an actual test SKU to check the normal signed inventory path while PDFs remain attached.
- Open multiple sources at once. The verified excerpts arrive with the answer. Check the browser network panel for zero new requests on expansion. Send a question on a slow connection and confirm it leaves the input immediately with progress underneath. Cancelling or failing a request restores the draft when access remains valid.
- Closing the assistant or explicitly leaving the PDF context detaches temporary files. Offline transitions preserve them in memory within the shared two-minute window. An open PDF thread expires at its earliest file deadline. Reopening a detached file requires another upload. The service rejects expired searches after 24 hours. Removing a file with × and applying the selection only detaches it. To revoke access, use Delete and confirm before detaching. This clears the PDF conversation and requests deletion of that file’s temporary records. If storage deletion fails after revocation, access remains blocked. An unconfirmed request guarantees only local detachment. Cleanup runs at startup and every five minutes after each sweep while running. Physical cleanup may occur later while the service sleeps. Cancelling does not undo an upload already processed by the server.

## Public demo accounts

The sign-in and signup cards expose **Try Demo**. Copy an email and its public password, then sign in normally. The signup panel also links to sign-in. The six synthetic addresses use reserved example domains. The public credentials in `lib/demoAccounts.js` are intentionally visible. Never reuse them on private accounts. Set `ORGANIZATION_ONBOARDING_ENABLED=true` in the web server environment, including on Vercel. Keep the usual NextAuth and AI configuration. Rebuild the frontend and restart the matching FastAPI worker for signed demo quota classification.

Use Node 24 from the repository root with a single explicit `MONGODB_URI` in the selected environment file. An already exported shell variable takes precedence, so clear it in the subshell below. Confirm the URI selects the intended application database. The seeding commands require write privileges, index creation and MongoDB transactions. They work with an existing Atlas replica set. Stop traffic while provisioning. No email verification, joining code or manual registration is needed for these six users.

~~~bash
cd /c/RIZWI/Projects/Inventrix
(
  unset MONGODB_URI
  node --env-file=.env scripts/02-create-demo-accounts.mjs &&
  node --env-file=.env scripts/02-create-demo-accounts.mjs --apply &&
  node --env-file=.env scripts/03-seed-demo-inventory.mjs &&
  node --env-file=.env scripts/03-seed-demo-inventory.mjs --apply
)
~~~

Without `--apply` each script previews its operation. The second script creates missing teams with verified bcrypt logins and approved memberships. It checks for conflicts before accepting an existing team. The third seeds six categories, 24 products and 264 movements per organization. A version marker prevents duplicate seeding even after visitors edit inventory. Running it again preserves edits. Review legacy indexes with `scripts/inventory-index-review.mjs` before rollout. The scripts do not remove indexes.

| Team | Example SKU | Roles |
| --- | --- | --- |
| Juniper Retail | SCN-10 | Admin, warehouse staff, sales staff |
| Harborline Supply | HAM-16 | Admin, warehouse staff, sales staff |

Each team shares stock and writes. Changes by another visitor using the same account or team can appear in your session. Use fictional data only. Admins can inspect the team. Demo membership changes, join requests and invitations are blocked to keep the six public accounts available. Both staff can update stock. Warehouse staff can manage categories and sales staff can export subject to ordinary route permissions. The regular assistant reads the selected team's synced inventory. The **I'm a recruiter** picker uses synthetic documents with verified Juniper stock when available and explicitly labeled fixed inventory elsewhere. Demo seed scripts do not publish agreements or populate Qdrant.

For verification, sign in as the Juniper admin. Compare `Stock for SKU SCN-10` with Products, record a small offline stock movement and reconnect. Confirm the updated quantity after synchronization in a second Juniper staff login. Sign in to Harborline in a separate profile and check that SCN-10 is absent from Products and the workspace assistant. Use **I'm a recruiter** for the shared PDF walkthrough below.

### Optional full reset

Seeding does not require a reset. This separate script permanently clears all documents in the selected Inventrix application database, including legacy and active users, private organizations, inventory, agreement snapshots, shared samples and any unrelated collections there. It retains collections and indexes. It does not reset another database, browser IndexedDB or Qdrant. Removing a MongoDB agreement record can orphan vectors. Republish the synthetic samples after a reset if the picker is enabled.

First stop all clients, sync pending changes, take and verify a restorable backup and review the preview. Use a dedicated database and check the cluster in your URI. Only run the second command if every listed document may be deleted. A terminal confirmation matching the database and total is required. If Git Bash does not expose an interactive terminal, use `winpty node` for the reset invocation. The transaction aborts on a changed count. The script refuses administrative databases, unsupported collections and the separate security store.

~~~bash
(unset MONGODB_URI; node --env-file=.env scripts/01-reset-inventrix.mjs)
# Destructive, optional and separately authorized
(unset MONGODB_URI; node --env-file=.env scripts/01-reset-inventrix.mjs --apply)
~~~

## Recruiter publication

Use the existing cluster. Give FastAPI a read-only Qdrant database key scoped to `inventrix_recruiter_demo_v1` and `inventrix_workspace_documents_v1`. Keep `inventrix_synthetic_ge2_768_v1` and its evaluation credentials separate. Use a scoped MongoDB reader rather than `readAnyDatabase`. The state URI selects a different database on the same Atlas cluster and is mandatory in production. Local development without it has process-local generation limits only and must stay private.

Validate the bundled synthetic corpus locally first. This command has no provider or database calls.

~~~bash
cd /c/RIZWI/Projects/Inventrix/ai-backend
.venv/Scripts/python.exe -m scripts.publish_recruiter
~~~

**Only after separate authorization for cloud writes**, run the following once from that directory in Git Bash. Use an operator-only MongoDB URI selecting the same database as the web app with find and insert on `recruiter_products`. The temporary Qdrant credential needs collection and payload index creation plus point read/write access. Use the cluster HTTPS REST endpoint. Never put operator credentials in either runtime or paste keys into commands.

For Git Bash, use the backend `.env` for `QDRANT_URL`, `QDRANT_READ_API_KEY`, `GEMINI_API_KEY` and `MONGODB_READONLY_URI`. The helper asks for the temporary Qdrant manage key and an operator MongoDB URI in hidden prompts. Confirm the operator URI targets the same Atlas cluster and named application database. The script compares database names. Never enter the database password alone.

~~~bash
cd /c/RIZWI/Projects/Inventrix/ai-backend
bash scripts/setup_recruiter.sh
~~~

The final read-only check must print `"ready": true`. To repeat only the check use `.venv/Scripts/python.exe -m scripts.publish_recruiter --check`. A 424 during activation indicates that the agreements or synthetic inventory could not be verified. Check publication, runtime read grants and connectivity. The original PDF preview can still work when activation fails. Scripts 02 and 03 seed dashboard accounts and inventory only.

Expect eight products and 40 verified points, with three document embedding calls on a fresh target. A repeat against identical content inserts zero records and embeds zero documents. The operator also ensures the empty workspace collection exists. Publication can partially finish across systems. Rerun after a transient failure, inspect any conflicting evidence and never clear a collection to retry. Revoke temporary write access afterwards. Runtime permissions must cover collection details, point counts, retrieval and filtered queries. No runtime process creates collections or embeds the PDFs.

## Phase 2J operator restoration

Use only for shared synthetic inventory. Never use the full database clearing script for this operation. Choose a quiet maintenance window, stop new demo sign-ins operationally and resolve pending edits first. The session check is a snapshot, not a lock on new logins. Unexpired selection records may block restoration even after logout.

For a disposable seeded replica set, export MONGODB_URI securely in the operator shell with an explicit database. From the project root in Git Bash run the read-only preview.

```bash
export INVENTRIX_DEMO_SLUG=demo-juniper-retail
export INVENTRIX_RESTORE_ID=demo-check-001
node scripts/04-restore-demo.mjs
```

The other allowed slug is `demo-harborline-supply`. Verify the database, exact slug, counts, zero sessions and team. The command checks the three seeded accounts, roles, owner, demo marker, inventory version and stored INR currency. Use a unique lowercase 6–64 character run ID per operation. After explicit authorization for the target, run `node scripts/04-restore-demo.mjs --apply` in the same shell. This replaces all categories, products and movements of that demo with 6, 24 and 264 rows respectively. It also refreshes Juniper agreement links. The transaction preserves user IDs, membership IDs and movement receipts. Reusing the run ID skips a completed operation. A new run ID authorizes another replacement at the script level.

Refresh connected devices. Unacknowledged movements for retired product IDs should require review. Never automatically replay them by SKU or clear local queues. No scheduled reset or new runtime secret is needed.

## Phase 2I demo inventory links

Use the matched web and FastAPI versions. The existing script can publish eight verified Juniper product IDs without changing balances. New seeds publish the IDs in the inventory transaction. For an existing seed it checks original products, supplier data, creator and the first seeded purchase. A changed or incomplete seed requires owner review. Harborline and private workspaces use fixed stock. No Qdrant republish is needed.

Preview against a disposable database in Git Bash with MONGODB_URI configured for that fixture.

```bash
node scripts/03-seed-demo-inventory.mjs
```

Only after checking both organization results and obtaining write approval, use `node scripts/03-seed-demo-inventory.mjs --apply` with the reviewed target. The same script can populate unseeded demo organizations. Do not run a reset. Confirm reruns report already seeded. Check both roles, the source label, an updated synced quantity, document subsets and all eight agreements. Compare the eight linked products only. The dashboard also contains unrelated inventory.

For each context test a disconnect while a request is pending. Check disabled input, countdown, discarded late reply, an early reconnect, and a separate reconnect after 120 seconds. A failed check must not extend the window. Verify an earlier file deadline, switching account or organization, and permission changes.

## Signed-in recruiter demo

Use an approved organization login with inventory access. The picker requires the published samples and enabled documents. Normal workspace stock queries do not require the samples. Existing workspace roles apply outside the picker.

1. Open **Ask MIRA** in the left panel, then select **I'm a recruiter** to open the centered PDF picker. Preview the SCN-10 PDF and select it. Choose **Activate**. After validation, the picker closes and the original chat input regains focus. Confirm five active sections and ask `How long does standard delivery take for SKU SCN-10?`. Compare the answer with page 2 and expand its citation. Ask about an unselected SKU's agreement to verify missing evidence.
2. Select **Change** beside the PDF count and choose **Add all 8**. A changed selection starts a fresh demo conversation. Canceling the picker keeps the previous selection and answers. Expect 40 sections. All eight products remain available for stock questions regardless of document selection. Try `Stock for SKU SCN-10`. Expect four units on the fixed sample. For linked Juniper check the current synchronized quantity.
3. Ask `Which low-stock products have suppliers whose delivery time exceeds seven days?`. The evidence supports SCN-10 at 12 days. ROL-80 is exactly seven days and BIN-24 takes four. PRT-42 has a five-to-ten-day range, so coverage is uncertain. Check applicable citations. Try a return, warranty or payment question and the blocked delete example.
4. Choose **Exit demo** to restore the previous workspace chat and unsent draft in the same panel. Closing discards the demo conversation. A disconnect keeps completed messages for up to 120 seconds in all three contexts. Reconnect verifies the current session and attachments before restoring messages. Only fictional inputs should be submitted to Gemini.

After publication, ask `SKU SCN-10 ki delivery kitne din mein hogi?`. Restart the worker with read-only credentials and repeat without publishing again. Verify the same 12-day clause and 40 points. Check that no document embedding calls occurred. A worker verifies the bundled PDFs against Qdrant on first use. Missing or conflicting evidence blocks activation. Only search queries need new embeddings.

## Optional agreement publication

Use a separate operator process and an approved, reviewed source. Temporary chat uploads cannot publish reviewed agreements. Do not reuse the synthetic collection. The initial publisher supports one immutable snapshot per organization. Keep inputs outside the web project or under the ignored `ai-backend/private-agreements/` directory. A minimal `catalog.json` has this shape. Replace all example IDs with reviewed 24-character lowercase hex IDs. Product and organization IDs must match active records.

~~~json
{
  "organization_id": "222222222222222222222222",
  "suppliers": [{"supplier_id":"555555555555555555555555","name":"Acme"}],
  "products": [{"product_id":"444444444444444444444444","sku":"ABC"}],
  "links": [{"product_id":"444444444444444444444444","supplier_id":"555555555555555555555555","state":"verified"}],
  "agreements": [{"document_id":"666666666666666666666666","supplier_id":"555555555555555555555555","version":1,"state":"published","effective_from":"2026-01-01","products":["444444444444444444444444"]}]
}
~~~

Name each PDF `<document_id>-v<version>.pdf`. Limits are 12 text PDFs, 2 MiB each, 8 MiB combined, 24 pages per file and 512 indexed chunks overall. The controlled format requires a title such as `SUPPLY AGREEMENT / V1`, exact supplier and coverage lines (`Acme` and `SKU ABC`), one numbered section per page, numbered clauses and a footer such as `INVENTRIX Page 1 of 1`. Use the [exact supported clause patterns](../ai-backend/app/agents/evidence.py) for delivery, returns, warranty or payment. Arbitrary contracts and scans require separate review. Never change contractual meaning to fit a template.

From `ai-backend` preview locally without credentials or external writes.

~~~bash
.venv/Scripts/python.exe -m scripts.agreements private-agreements
~~~

After separate authorization, supply `MONGODB_INGEST_URI` (find products and snapshots, insert snapshots), `GEMINI_API_KEY`, `QDRANT_URL`, temporary `QDRANT_INGEST_API_KEY` and `INVENTRIX_AI_DATA_APPROVED=true` only in the operator's process. Run the same command with `--publish-reviewed <printed-revision>`. Publication fills and verifies the organization partition in `inventrix_workspace_documents_v1` first, then inserts the reviewed catalog, PDFs and revision into `ai_agreements`. A failed publish can leave unreferenced points. Inspect it before any separately approved cleanup. No automatic replacement or deletion occurs.

If an earlier release used `inventrix_workspace_<revision>` collections, run the reviewed publisher with the same authorized catalog bytes and PDFs before switching readers. It accepts a byte-identical enabled MongoDB snapshot and only fills missing points in the new organization partition. A disabled or different snapshot blocks publication. Leave previous collections intact during migration and rollback.

Revoke the temporary write credential. Set `INVENTRIX_AI_DOCUMENTS_ENABLED=true`, `QDRANT_URL` and `QDRANT_READ_API_KEY` on FastAPI with read access to the published collection. Restart and repeat the checks. Unset the upload key and disable documents for a global rollback. An authorized operator can revoke a snapshot by setting its `enabled` field to false. Product or SKU mismatches block use until reviewed.

## Release procedure after separate approval

- Follow the [native Render checklist](NATIVE_RENDER.md). Use /health for process monitoring and /ready for the feature release gate.
- Use new production keys. Supply worker settings directly, including `INVENTRIX_AI_ENVIRONMENT=production`, `INVENTRIX_AI_DOCS_ENABLED=false` and `INVENTRIX_AI_STATE_URI`. This URI must select a separate named security database. Give its dedicated user insert, find, update and TTL index creation access on `ai_security`. No business writes are required. The worker rejects ingestion credentials. Confirm network access to the database and both enabled providers.
- On Vercel retain the correct canonical HTTPS `NEXTAUTH_URL`, set the same web flags, the production signing key and `INVENTRIX_AI_URL=https://your-service.onrender.com`. Deploy the updated Next.js code with the public workspace flag at build time. [Next.js embeds public variables at build time](https://nextjs.org/docs/app/guides/environment-variables). The browser receives no provider secrets. Verify that request deadlines fit the hosting plan, including cold starts.
- Monitor sanitized request IDs, route templates, response codes and duration. Watch 401/403 spikes, 429s, 5xx errors and latency near the 35-second gateway timeout. The web gateway limits chat to 30 attempts per user per minute. Shared security state also caps each signed stage at 30 per user per minute. Each shared demo login allows four questions per fixed minute. In production a shared MongoDB ledger limits planning, composition and retries to 12 attempts per rolling minute and 450 per rolling day across workers. Public demo accounts and signed-in picker requests share a smaller 8/300 allowance within that ceiling. Embeddings have separate global 80/900 and demo 45/650 request caps. Embedding batches record their input counts separately. Attempt limits do not measure tokens. The UI displays a retry delay when the service supplies a valid rolling wait. A new request can still compete for that slot. These limits exclude operator runs and other clients. Monitor [provider project usage](https://ai.google.dev/gemini-api/docs/rate-limits), token limits, cold starts and hosting allowances separately. No additional paid service is required by the code. Free capacity and availability depend on the account.
- To stop chat, set `INVENTRIX_AI_ENABLED=false` on the web server and redeploy. Unset the public flag and rebuild to hide the button. Disable the worker flag and restart to remove the chat routes. Verify ordinary inventory and offline sync separately. Preserve all business data, keys and collections during rollback unless rotation or cleanup is explicitly authorized.
