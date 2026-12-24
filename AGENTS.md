# Inventrix development guide

Inventrix (formerly Stoqkify) manages products, inventory movements and reporting for retailers and warehouses. The existing Next.js application is operational. The AI project aims to demonstrate and evaluate dynamic routing between MongoDB tools and Qdrant retrieval with layered guardrails. Treat the resume statement as a target. Check implementation evidence before describing a capability as shipped.

## Start each session

1. Read [implementation status](docs/IMPLEMENTATION_STATUS.md) for the last verified state, pending decisions and authorized scope. Check `git status --short --branch` before editing. Preserve pre-existing changes.
2. Read the relevant [roadmap milestone](docs/RAG_ROADMAP.md) and [decision records](docs/DECISIONS.md). A roadmap entry does not grant permission.
3. Consult [architecture](docs/ARCHITECTURE.md) for service boundaries, data relationships and trust assumptions. Read [evaluation](docs/EVALUATION.md) before changing routing, retrieval, tools, guardrails or metrics.
4. Verify current behavior in local source, manifests and lockfiles. The README may use the previous name and older versions. If code and documentation disagree, report the discrepancy and correct the record within the approved scope.

## Working agreement

- Flag obsolete files to the owner before deletion. Explain what replaces them, check callers and dependent tests, and obtain explicit approval before removing them.

- Read-only local inspection is allowed. Before each implementation phase explain the objective, rationale, flow, files, dependencies and tests. Wait for explicit approval. Work through the agreed scope without requesting separate approval for each file.
- Keep existing business logic and unrelated UI intact. Ask before expanding scope, making destructive changes or performing major upgrades. Never overwrite uncommitted work.
- Obtain explicit permission before committing, pushing, merging, opening a pull request, deploying or changing remote repositories, cloud accounts, external services or live data.
- Never expose credentials or log secrets. Leave real environment files untouched unless explicitly approved. Use placeholder-only example files. Avoid commands that print environment values.
- Use isolated fixtures, mocks and test credentials. Never perform destructive tests against production. Diagnose failures before changing the approach.
- Check installed versions and current official documentation for compatibility, model availability, pricing and deprecations before adopting dependencies. Prefer minimal dependencies and cost-efficient services. Provide Git Bash commands for Windows.
- Explain technical concepts to the owner in Hinglish. Write code, comments, documentation and suggested commit messages in professional English.

## AI implementation rules

- Next.js owns sign-in, current user authorization and business writes. The assistant initially has read-only inventory access through dedicated least-privilege credentials. Keep ingestion writes separate.
- Derive identity and permissions on the server. Enforce resource access before data retrieval. Treat prompts, documents and tool results as untrusted input. Never execute model-supplied database queries.
- Validate tool arguments, cap work, calculate numerical values deterministically and verify citations against authorized evidence. Report uncertainty and incomplete coverage. Never invent records, metrics or test outcomes.
- Preserve the existing offline inventory workflow. Keep sensitive AI data out of shared browser caches. Defer Phase 2 features until Phase 1 evidence supports them.

## Close each phase

Run relevant checks, inspect the diff and update the affected documents. Record actual results, skipped checks, limitations, pending decisions and the next proposed step. Give the owner manual verification steps and a suggested commit message. Provide a compact handover suitable for an independent reviewer with scope, decisions, files, dependencies, behavior and evidence. Exclude private data. Wait for confirmation before the next phase.
