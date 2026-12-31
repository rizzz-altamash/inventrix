<div align="center">

# Inventrix

**Keep stock moving offline. Check supplier commitments against live inventory when connected.**

[Try the demo](https://inventrix.rizwi.in/auth/signin#demo) · [Open Inventrix](https://inventrix.rizwi.in/) · [Architecture](#system-architecture) · [Local setup](#local-development) · [Developer portfolio](https://rizwi.in/)

![Next.js](https://img.shields.io/badge/Next.js-15-161b22?style=flat-square)
![FastAPI](https://img.shields.io/badge/FastAPI-Python-087f77?style=flat-square)
![LangGraph](https://img.shields.io/badge/LangGraph-Agentic_RAG-5145cd?style=flat-square)
![IndexedDB](https://img.shields.io/badge/IndexedDB-AES--GCM-235aa6?style=flat-square)

</div>

![Inventrix dashboard in dark mode with stock alerts, recent movements and product values](docs/assets/readme/dashboard.png)

*Administrator dashboard · Synthetic inventory in an isolated Chromium session*

Inventrix helps retail and warehouse teams track products, record stock movements and review sales across separate organizations. A warehouse can keep recording changes through a connection outage. When deciding what to reorder, a manager can ask **MIRA** to check which low-stock products also have long supplier lead times.

**Availability** · The [web application](https://inventrix.rizwi.in/) is public. The separate AI service has local implementation and evaluation evidence. Hosted AI deployment and end-to-end acceptance are pending. The [interactive preview](https://inventrix.rizwi.in/#mira) uses scripted examples.

## Engineering highlights

| Decision | Why it matters |
| --- | --- |
| [Dynamic query routing](#mira) | A stock lookup needs a database read. A delivery comparison also needs the applicable supplier agreement. |
| [Layered guardrails](#guardrails) | The model proposes an action. Application code controls access, checks evidence and verifies the resulting claims. |
| [Encrypted offline storage](#offline-inventory) | Inventory stays available in an authorized browser tab, with separate administrator and staff snapshots. |
| [Ordered replay](#offline-inventory) | A lost acknowledgement can be retried without applying the same movement twice. Conflicting counts stop for review. |
| [Organization isolation](#system-architecture) | The server reloads membership and permissions before granting access to workspace resources. |
| [Financial evidence](#financial-reports) | A pending sale changes projected stock while recorded revenue stays tied to confirmed transactions. |

## Explore the demo

1. Open [Try Demo](https://inventrix.rizwi.in/auth/signin#demo). Copy both fields from **one row** and sign in as the **Juniper Retail administrator**. Find `SCN-10` in Products and compare it with Inventory.
2. Open **Reports** to compare selling value, cost and recorded gross profit. Try **Harborline Supply** in a separate browser profile to see a different catalog.
3. Compare the staff experiences. Both teams have an administrator, warehouse staff and sales staff. Both staff accounts can manage stock. Warehouse staff can manage categories and sales staff can export data. Reports and cost information are restricted to administrators.
4. After an online sync, keep the tab open and switch the browser offline. Review saved stock and filters. Use a private fixture for the [movement walkthrough](#offline-inventory) if you want to avoid changing shared records.
5. Once the AI service is available, open **MIRA → I'm a recruiter**. Preview a supplier PDF, choose **Add all 8** and try the questions below. Check the inventory source label and open a citation.

**Shared demo** · All six accounts use synthetic data. Other visitors can see changes. Avoid entering personal information or uploading confidential files. The eight sample agreements can use published Juniper product links or a separate synthetic catalog. They cover a subset of the inventory.

<details>
<summary>View the product catalog</summary>

![Synthetic catalog with searchable SKU cards, categories and stock levels](docs/assets/readme/products.png)

Products can be archived and restored online. An archived SKU stays reserved and its movement history is retained. Low-stock transitions can trigger email for eligible subscribers outside public demo workspaces.

</details>

## MIRA

**Multi-source Inventory Retrieval Assistant** uses a bounded LangGraph workflow to answer individual questions. It has no inventory write tools.

| Try asking | Route | Evidence |
| --- | --- | --- |
| Stock for SKU SCN-10 | Structured | Active product in MongoDB |
| What is the return window for SKU SCN-10? | Semantic | Applicable supplier clause in Qdrant, checked against the original text |
| Which low-stock products have suppliers whose delivery time exceeds seven days? | Hybrid | Stock rows joined to verified product, supplier and agreement identities |

![Scripted MIRA preview showing a delivery question, sample sources and route selection](docs/assets/readme/mira.png)

*Landing-page simulation with sample answers. No provider call is made in this preview.*

### Dynamic routing

Gemini proposes a supported action. The gateway validates the plan and issues a narrowly scoped grant when a database read is required. In the regular workspace path, FastAPI executes that read before invoking the graph. The graph's `read` node consumes the validated result.

~~~mermaid
flowchart TD
    R[route] -->|Stock or hybrid| A[read]
    R -->|Agreement| D[retrieve]
    R -->|Help, clarify or refuse| F[finish]
    A -->|Stock| F
    A -->|Hybrid| D
    D -->|Missing evidence, budget available| D
    D -->|Verify coverage| F
~~~

[Graph implementation](ai-backend/app/agents/workflow.py) · [Workspace execution](ai-backend/app/workspace.py) · [Recruiter path](ai-backend/app/recruiter.py)

### How the seven-day comparison works

The following sequence follows an administrator's workspace question with published agreements. Hybrid here means combining database records with dense vector retrieval.

~~~mermaid
sequenceDiagram
    participant W as Next.js
    participant A as FastAPI
    participant M as MongoDB
    participant Q as Qdrant
    W->>A: Signed planning request
    A-->>W: Hybrid action and low-stock call
    W->>W: Recheck access and sign tool grant
    W->>A: Execute authorized action
    A->>M: Read active low-stock items and agreement catalog
    M-->>A: Stock, verified identities and source material
    A->>A: Resolve applicable supplier versions
    A->>Q: Filtered delivery clause search
    Q-->>A: Candidate evidence
    A->>A: Verify quotes and compare day ranges
    A->>M: Recheck revision and product mapping
    A-->>W: Answer, citations and coverage
    W->>W: Validate response and current access
~~~

Active products qualify when current stock is at or below minimum, including zero. For standard orders, **8–10 calendar days** is over seven, **5–7** is within seven and **6–9** is uncertain. These illustrative ranges show how [deterministic comparison](ai-backend/app/agents/evidence.py) handles ambiguity. Missing links, conflicting versions or retrieval limits can yield partial or insufficient evidence.

### Guardrails

| Stage | Controls |
| --- | --- |
| Input | Normalize up to 500 characters, check hidden characters and screen for unsafe instructions or writes. |
| Tools | Validate typed calls, enforce role and organization scope, bound reads and use predefined queries. |
| Retrieval | Resolve verified relationships and eligible published versions. Check returned chunks against authorized originals. |
| Grounding | Extract supported clauses, compare numeric ranges in code and allow one refinement pass within the search budget. |
| Output | Check generated lines against approved facts and citations. Clarify, decline or disclose incomplete coverage when checks fail. |

These checks reduce unsupported claims. Review the cited agreement before ordering. Normal workspace agreement questions and inventory summaries require administrator access. Staff with inventory access can ask for stock and low-stock lists.

**Documents** · Reviewed agreements use a separate publication process. Temporary uploads accept up to three text PDFs, each up to 2 MB and 24 pages. Evidence is login-bound, revocable and expires after 24 hours. Uploads do not publish supplier policy. [Document lifecycle](ai-backend/app/uploads.py)

**Connection recovery** · MIRA keeps history in memory with a two-minute offline grace period and revalidates access on reconnect. A user action can retry readiness up to ten times within 90 seconds. The retry loop only probes readiness. [Recovery design](docs/PHASE_3B_REPORT.md)

## Offline inventory

![Offline inventory showing one pending barcode scanner movement in Chromium](docs/assets/readme/offline_inventory.png)

*Isolated browser fixture · One queued stock-out is visible before server acknowledgement.*

Sign in and complete the first sync online. The production service worker caches selected page shells. API requests remain network-only. A streamed MongoDB snapshot must pass ordering and completeness checks before the browser saves it.

Dexie stores AES-GCM encrypted snapshots and movement payloads in IndexedDB per user and organization. Role-specific cache keys separate staff and administrator data. A distinct queue key is issued to stock managers. Tab expiry, workspace changes and sign-out lock access. Remote permission changes require reconnection to detect. The offline unlock expires at the earlier of the session deadline and the configured allowance after online key issuance. Set NEXT_PUBLIC_OFFLINE_AUTH_HOURS before building to shorten the default 24 hours. Offline reloads never renew the deadline. Sign back in online to recover authorized encrypted edits.

~~~mermaid
sequenceDiagram
    participant U as Inventory UI
    participant D as Dexie
    participant W as Next.js
    participant M as MongoDB
    U->>D: Validate and enqueue movement
    D-->>U: Project pending stock
    Note over U,W: Connection returns
    U->>D: Coordinate tabs and read oldest change
    U->>W: Submit with operation ID
    W->>M: Check receipt and current stock
    alt Accepted or matching retry
        M-->>W: Committed or prior result
        W-->>U: Confirm operation and stock
        U->>D: Reconcile and remove acknowledged entry
        U->>W: Refresh after replay
    else Conflicting adjustment
        W-->>U: Review required
        U->>D: Keep blocked operation and pause replay
    end
~~~

**Walkthrough** · With four scanners synchronized, record one sale offline. The browser shows three and marks the movement pending. On reconnect, the server commits the receipt, movement and stock change in one transaction. If the response is lost, the same operation ID retrieves the previous result. An absolute adjustment based on an outdated count requires review. Only the valid queue prefix affects displayed stock. Blocked edits remain encrypted until synchronization or review. Acknowledgements reconcile movement history and stock together. Reconciliation alone cannot certify complete history.

Open tabs coordinate through Web Locks or an IndexedDB lease. Dexie live queries propagate changes. Replay runs through the active application lifecycle.

| Available after sync, subject to permissions | Requires connectivity |
| --- | --- |
| Dashboard, active products, inventory and activity filters | Sign-in, workspace switching and initial synchronization |
| Queued stock-in, stock-out and adjustments | Product changes, archive access and category management |
| Saved admin reports and eligible provisional values | New confirmed reports, global search and MIRA questions |
| Current and daily JSON exports | Dashboard CSV and permission verification for activities CSV |

A full refresh supports 20,000 products and 20,000 movements within a combined 32 MiB stream. A failed refresh leaves the previous daily copy intact. Check the coverage field and sync timestamp before using a JSON export. An incomplete file requires confirmation and cannot establish financial history. Current JSON can include pending and reviewed edits. Daily JSON excludes queued edits. Downloads are readable files, so store them privately. There is no full-system restore from JSON. Activities CSV excludes pending movements. Workspace search includes products, categories and administrator-only member results.

[Encrypted store](lib/db.js) · [Synchronization](hooks/useInventory.js) · [Movement transaction](app/api/inventory/movement/route.js)

## Financial reports

![Light-theme reports with stock values and confirmed 30-day sales figures from synthetic transactions](docs/assets/readme/reports.png)

The administrator report reads products and movements in one snapshot transaction. Selling value and cost use active quantities. Revenue and cost of goods sold use the unit price, cost and currency recorded at sale time over a rolling **30-day window**. Gross profit is revenue less COGS.

- **Offline** — A complete catalog with fully projected, unblocked changes can update provisional valuation, low-stock counts and charts. The encrypted report preserves the confirmed sales window and ratios.
- **Reconnected** — The application refreshes the server report separately from inventory replay. Missing sale evidence can leave metrics unavailable. Turnover and GMROI require additional ledger continuity.
- **Scope** — Physical returns are tracked without assuming a refund. The report covers inventory operations, not a general ledger.

[Calculation rules](lib/financialReport.js) · [Phase 4 evidence](docs/PHASE_4_OFFLINE_REPORTS.md)

## System architecture

~~~mermaid
flowchart TD
    B[Browser and PWA] <-->|Encrypted snapshots and queue| D[Dexie / IndexedDB]
    B <-->|Session and API| W[Next.js]
    W --> A[Membership and permissions]
    A <-->|Business reads and writes| M[(MongoDB)]
    A -->|Signed requests| F[FastAPI]
    F -->|Authorized inventory reads| M
    F --> S[(Separate security state)]
    F --> L[LangGraph workflow]
    F -->|Planning and generation| G[Gemini]
    L -->|Embeddings| G
    L -->|Filtered retrieval| Q[(Qdrant)]
~~~

NextAuth verifies credentials and tracks a fixed session deadline. Organization creation provisions an administrator after email verification. A joining code creates a staff request that requires approval. The [authorization layer](lib/authorization.js) resolves the active account, approved membership and organization before granting resource access.

Next.js owns business writes. The [AI gateway](lib/aiGateway.js) signs short-lived RS256 assertions and checks access again before returning results. FastAPI uses separate credentials for inventory reads, security state and optional temporary vector writes. Agreement publication uses operator credentials outside the runtime.

### Technology

| Area | Locked dependencies and configuration |
| --- | --- |
| Web | Next.js 15.5.31 · React 19.3.1 · Tailwind CSS 4.1.11 · Recharts 3.1.0 |
| Data and identity | MongoDB driver 5.9.2 · Mongoose 8.16.4 · NextAuth 4.24.11 · Zod 4.0.8 |
| Offline | Dexie 4.0.11 · next-pwa 5.6.0 · Web Crypto |
| AI service | Python 3.14.11 · FastAPI 0.168.4 · LangGraph 1.3.6 · PyMongo 4.20.3 · pypdf 7.4.2 |
| Providers | Google Gen AI 3.12.0 · `gemini-3.5-flash-lite` · `gemini-embedding-2` |
| Agreement search | Qdrant client 1.21.0 · 768 dimensions · cosine · top 5 · workspace threshold 0.70 |
| Verification | Node test runner · pytest 9.2.0 · Chromium · disposable MongoDB replica |
| Hosting targets | Vercel web app · [Render native Python service](docs/NATIVE_RENDER.md) · MongoDB Atlas · Qdrant Cloud |

## Web application release checks

New registrations and password resets require 12 or more characters including a letter and a number, with a 72-byte UTF-8 limit. Existing passwords continue to work. Configure NEXTAUTH_URL to match the browser origin exactly. Use npm run lint to check application sources and review the [X3 verification notes](docs/EVALUATION.md#phase-x3-web-application). Dependency advisories remain open. See [the implementation status](docs/IMPLEMENTATION_STATUS.md).

## Local development

Use **Node.js 24**, npm, Git Bash and a dedicated MongoDB replica set or Atlas development database with transaction support. Use synthetic data. The optional AI service also needs **uv** and Python 3.14.11.

~~~bash
git clone https://github.com/rizzz-altamash/inventrix.git
cd inventrix
npm ci
~~~

Create `.env.development.local` in the repository root. Replace placeholders privately. Use a named database and an independent random authentication secret. Configure test SMTP for email verification, recovery and alerts.

~~~dotenv
MONGODB_URI=<development-replica-set-uri-with-database>
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=<random-local-secret>
ORGANIZATION_ONBOARDING_ENABLED=true
SMTP_HOST=<test-mail-host>
SMTP_PORT=<test-mail-port>
SMTP_USER=<test-mail-user>
SMTP_PASS=<test-mail-password>
SMTP_FROM=<test-sender>
~~~

Run `npm run dev` and open [localhost:3000](http://localhost:3000). Register, verify email and create a workspace. The service worker is production-only. For offline checks use an isolated checkout with equivalent test settings in `.env.production.local`, then run `npm run build && npm start`. The build can regenerate tracked worker files.

<details>
<summary>Optional synthetic demo initialization</summary>

Run from the root against an empty, disposable application database. Ensure the shell has no overriding database URI. Start with the account preview.

~~~bash
(unset MONGODB_URI; node --env-file=.env.development.local scripts/02-create-demo-accounts.mjs)
~~~

After reviewing the database and intended changes, rerun with `--apply` to write accounts. Then preview inventory.

~~~bash
(unset MONGODB_URI; node --env-file=.env.development.local scripts/03-seed-demo-inventory.mjs)
~~~

Only append `--apply` after reviewing that preview. Neither step requires a reset. Synthetic agreement publication is a [separate operator task](docs/WORKSPACE_CHAT.md#recruiter-publication).

</details>

<details>
<summary>Optional MIRA service and signing keys</summary>

From the root on a fresh checkout, generate a dedicated key pair once and prepare the locked environment.

~~~bash
node scripts/ai-keys.mjs
cd ai-backend
uv sync --locked
cp -n .env.example .env
~~~

Copy the assignment in `.inventrix-keys/web.env` into the root web configuration and the assignment in `.inventrix-keys/worker.env` into `ai-backend/.env`. Preserve escaped newlines. Keep the private key exclusively on the web server.

| File | Configuration |
| --- | --- |
| Root `.env.development.local` | `INVENTRIX_AI_PRIVATE_KEY`, `NEXT_PUBLIC_INVENTRIX_AI_MODE=workspace`, `INVENTRIX_AI_ENABLED=true`, `INVENTRIX_AI_URL=http://127.0.0.1:8000` |
| Worker `.env` | `INVENTRIX_AI_PUBLIC_KEY`, `INVENTRIX_AI_ENVIRONMENT=development`, `INVENTRIX_AI_ENABLED=true`, `MONGODB_READONLY_URI`, `GEMINI_API_KEY`. Set `INVENTRIX_AI_DATA_APPROVED=true` only for approved data. |
| Documents | Enable `INVENTRIX_AI_DOCUMENTS_ENABLED` with `QDRANT_URL`, `QDRANT_READ_API_KEY` and published collections. Temporary uploads also require a separate `QDRANT_UPLOAD_API_KEY`. |
| Shared limits | Configure `GEMINI_RPM` and `GEMINI_DAILY_LIMIT` within the provider budget. Production requires `INVENTRIX_AI_STATE_URI` targeting a separate security database. |

Use a dedicated reader for the same named inventory database. Leave `INVENTRIX_AI_ENVIRONMENT` unset in the parent shell when using the worker file. See [workspace configuration and permissions](docs/WORKSPACE_CHAT.md) before sending data to providers. Provider requests may incur charges.

~~~bash
# From ai-backend
uv run --locked python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
~~~

Restart `npm run dev` in another terminal at the root. Check [health](http://127.0.0.1:8000/health) and [readiness](http://127.0.0.1:8000/ready), then verify an authorized stock question. Readiness alone does not verify the provider or document index.

</details>

## Engineering evidence

| Record | Scope |
| --- | --- |
| [Offline and export acceptance](docs/PHASE_4_OFFLINE_REPORTS.md) | Phase 4D recorded 26 focused tests, a separate 22-case tenancy run, isolated production build and Chromium checks. Some browser authorization responses used fixtures. |
| [AI evaluation protocol](docs/EVALUATION.md) | Separates simulated providers, historical routing experiments and live provider trials. The [archived live guardrail run](ai-backend/evaluation/guardrails_1j2d_live.json) passed 11 of 11 selected cases. This narrow sample cannot establish general accuracy. |
| [Browser acceptance](docs/PHASE_3C_UI_REDESIGN.md) | Responsive Light and Dark checks with synthetic sessions and mock APIs. |
| [Cold-start checks](docs/PHASE_3B_REPORT.md) | Simulated outages and recovery limits. Hosted timing remains unverified. |

Focused checks from the root after installing the relevant dependencies:

~~~bash
node --test tests/security/reporting.test.mjs tests/security/inventoryExport.test.mjs
(cd ai-backend && uv run --locked python -m pytest tests/test_agent.py tests/test_guardrails.py)
~~~

## Repository guide

~~~text
app/              App Router screens and API routes
components/       Workspace, MIRA, authentication and shared UI
context/ hooks/   Client state and synchronization
lib/ models/      Business rules, storage and MongoDB schemas
ai-backend/       FastAPI, retrieval, agents, evaluations and tests
scripts/ tests/   Operator utilities and application checks
docs/             Architecture, decisions and acceptance records
~~~

| Explore | Start here |
| --- | --- |
| Architecture and offline synchronization | [System reference](docs/ARCHITECTURE.md) · [Database verification](docs/DATABASE_VERIFICATION.md) |
| Agentic RAG and guardrails | [Workspace guide](docs/WORKSPACE_CHAT.md) · [Input guards](ai-backend/app/agents/guards.py) · [Grounded answers](ai-backend/app/agents/grounded.py) |
| Financial reports and search | [Phase 4](docs/PHASE_4_OFFLINE_REPORTS.md) |
| Decisions and validation | [Decisions](docs/DECISIONS.md) · [Evaluation](docs/EVALUATION.md) · [Implementation status](docs/IMPLEMENTATION_STATUS.md) |
| Setup and release | [AI service](ai-backend/README.md) · [Release conditions](docs/PHASE_2_FINAL_REPORT.md) |

## Project history

The original inventory management system, **Stoqkify**, won **Gold at the Flipr National Hackathon 2025**. The project evolved into Inventrix. MIRA and the later Agentic RAG work followed the competition.

**Md Altamash Rizwi** · [Portfolio](https://rizwi.in/) · [GitHub](https://github.com/rizzz-altamash) · [LinkedIn](https://www.linkedin.com/in/md-altamash-rizwi)
