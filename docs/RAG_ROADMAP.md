# Agentic RAG roadmap

[Phase 3A](PHASE_3A_REPORT.md) covers MIRA branding and the existing chat panel. [Phase 3B](PHASE_3B_REPORT.md) adds bounded readiness recovery. Hosted cold-start measurements and Phase 3C remain pending separate approval.

The [Phase 2 stabilization register](PHASE_2_STABILIZATION.md) covers issues 01–35 and gates 2A–2K. Phase 2K concluded with [local acceptance and release conditions](PHASE_2_FINAL_REPORT.md). Deployment requires separate authorization. Shared demo restoration, temporary PDF revocation and rolling budget hints have local coverage. All three chat contexts share the privacy deadline. Recruiter queries support eight scoped agreement searches per batch and published Juniper product IDs. Attachment questions support cited topic summaries and read-only checks for explicit order lines. Offline inventory uses bounded complete snapshots. PDF comparisons use exact references and targeted stock reads. Low stock includes zero across reports and workspace tools. Inventory tools retain active-only reads and validate zero adjustments. Membership recovery provides no AI access without an approved workspace. AI grants observe the fixed login deadline. Further phases need approval. Earlier phases below record historical milestones. The current runtime rejects legacy accounts and unowned inventory.

The objective is a deployed, reproducible demonstration of dynamic routing across Qdrant and MongoDB, with measured improvements from guardrails. [Implementation status](IMPLEMENTATION_STATUS.md) records progress. Each implementation milestone requires scope approval and a review before the next one.

Phases 1A through 1J have local synthetic verification. The [additional optimization](EVALUATION.md) improved fresh exact passes from 31/50 to 44/50. Routing and numeric coverage remain below target. Keep activation deferred. Permanent supplier policy and migration remain pending. Financial tools remain deferred under O03. See the [service setup](../ai-backend/README.md) and [verification record](IMPLEMENTATION_STATUS.md). Phase 1K has [local release evidence](WORKSPACE_CHAT.md). Deployment, account changes and business data publication require separate authorization.

## Milestones and acceptance evidence

| Phase | Deliverable | Evidence required to close |
| --- | --- | --- |
| 0A | Read-only audit | Local architecture, environment, risks and missing relationships documented. |
| 0B | Persistent context | Six approved Markdown files, working local links, scope review and no application changes. |
| 0C | Security and access foundation | Agree on tenancy and onboarding. Test identity refresh, permission denial, report access, internal email delivery with mocks, account switching and queue ownership. Record remaining blocks to real data. |
| 1A | FastAPI infrastructure | Isolated environment, verified dependency lock, placeholder configuration, typed validation, redacted logging, error handling and health checks tested without cloud credentials. |
| 1B | Service authentication | Next.js gateway and FastAPI verification pass authorized, expired, wrong-audience, tampered and inactive-user tests. Rejections trigger no business reads. |
| 1C | Read-only tools | Isolated inventory fixtures exercise allowlisted tools, field visibility, limits, timeouts, stock boundaries and approved valuation rules. Verify denied operations. |
| 1D | Supplier identity | Synthetic mappings cover aliases, ambiguous names, missing links, applicable products and contract versions. Review migration plan separately. |
| 1E | Document ingestion | Synthetic agreements and catalogs retain page evidence, clauses and tables. Test invalid files, duplicates, indexing failures, deletion and re-indexing. |
| 1F | Semantic retrieval | Record dense cosine retrieval baseline, filtered access, relevance thresholds, page citations and insufficient evidence behavior. |
| 1G | LangGraph orchestration | Exercise all six routes, tool selection, multi-step joins, bounded recovery, conflicting terms and partial coverage. Capture redacted execution traces. |
| 1H | Guardrail evaluation | Compare baseline and guarded runs on fixed cases. Verify input, retrieval, generation and output controls, including indirect instructions and unsupported numbers. |
| 1I | Modular assistant UI | Test authenticated chat, session history, safe Markdown, loading, suggestions, source access, product cards, offline warnings and service failures. |
| 1J | Evaluation and tuning | Publish reproducible baseline and held-out results, errors, latency, tokens and cost using the [evaluation protocol](EVALUATION.md). |
| 1J.2A | Gemini 3.5 Flash-Lite planner | Verify SDK contract, structured actions, budgets, safe failures and live synthetic smoke results. |
| 1J.2B | Gemini Embedding 2 and Qdrant Cloud | Re-index a separate collection and recalibrate retrieval. |
| 1J.2C–F | Generation, guardrails, application integration and evaluation | Repeat the applicable suites on Gemini, preserve prior evidence and evaluate new questions. |
| 1K | Release preparation | Verify environment separation, feature flag, limits, monitoring, smoke checks and rollback. |
| 1L | Authorized deployment | Verify deployed services, source access, rollback and final activation under separate approval. |

## Phase 0C breakdown

- **0C.1 completed locally** — Session identity, API permissions, financial visibility, internal stock alerts and isolated regression tests. See [status](IMPLEMENTATION_STATUS.md) for coverage limits.
- **0C.2A completed locally** — Organization and membership schemas, permission rules, join codes, access helpers and isolated tests.
- **0C.2B complete locally, activation deferred** — Registration, verification, first administrator, membership-aware sessions and organization APIs. Keep signup disabled during the transition. Test real transactions and indexes in an isolated environment before rollout.
- **0C.2C completed locally** — Scoped inventory queries, references, aggregations, search, preferences and stock alerts. Current tests cover synthetic organizations and denial of legacy access. Database behavior was tested locally in 0C.2F. Remote index review remains pending.
- **0C.2D completed locally, activation deferred** — Signup, email verification, signin, organization switching, administrator code reveal and initial offline safeguards.
- **0C.2D.1 completed locally** - Transactional stock movements, workspace consistency checks, API cache retirement, retry screens and route repairs. Validate transactions with concurrent writes in 0C.2F and browser upgrades and multi-tab behavior in 0C.3.
- **0C.2E completed locally, activation deferred** — Team requests, permission editing, suspension and reactivation, joining code regeneration and scoped notifications.
- **0C.2F verified locally, remote migration deferred** — Verified database isolation, concurrent writes, registration, legacy records and index transition on a disposable replica set. See the [database guide](DATABASE_VERIFICATION.md). Obtain explicit approval before modifying any remote records or indexes.
- **0C.3 implemented locally** - Scoped Dexie inventory, encrypted backups, offline movement replay, conflict review and service worker isolation. Validate worker upgrades, shared-device sign-out and switching on target browsers before activation.
- **0C.3A verified locally** - Tested storage failures, lock recovery, worker replacement, stock replay through Next.js and MongoDB, organization switching and offline sign-out across Chromium tabs. See [status](IMPLEMENTATION_STATUS.md) for rollout limits. Phase 0 local evidence is complete.

## Dependencies and release criteria

- Use synthetic fixtures until identity, tenancy, document access, provider privacy and least-privilege database access have been verified. Production migration requires its own authorization.
- Add tests and guardrails with each capability. Preserve a baseline before tuning. Keep authorization enforced in every evaluation configuration.
- Demonstrate a stock lookup, a cited agreement answer, a cross-source delivery query, an ambiguous request, a denied request and unavailable evidence. Verify ordinary inventory workflows with the assistant disabled.
- Retain a reviewable record of the routing decision, permitted operations, evidence and validation outcome. Exclude confidential content and model-private reasoning.

## Phase 2 backlog

Consider sparse retrieval, reranking, query decomposition, corrective retrieval, memory, caching, multi-agent workflows and proactive recommendations only after Phase 1 evaluation. Tie each proposal to a measured failure, expected benefit, cost and regression check.
