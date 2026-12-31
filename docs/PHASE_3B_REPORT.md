# Phase 3B | MIRA cold-start recovery

This report records the original Phase 3B timings. See [X4 recovery and availability](WORKSPACE_CHAT.md#phase-3b--connecting-to-mira) for the current probe schedule and [native service checks](NATIVE_RENDER.md).

## Reviewer handover

MIRA now checks readiness before each user-initiated chat, upload batch, confirmed PDF deletion, recruiter preview and activation. Recovery is local to that action. There are no idle pings, queues, new packages, migrations, environment variables or changes to FastAPI, LangGraph, retrieval, model settings or inventory synchronization.

1. The browser holds the submitted intent in memory, disables repeat submission and starts a body-free POST to `/api/ai/ready`.
2. Next.js checks configuration, origin, authenticated session, workspace, membership and permission. The UI sends the expected login selection and membership as a consistency check. The session and database remain authoritative. Readiness uses its own 60-per-user fixed minute budget.
3. Each authorized probe issues one uncached GET to the configured service's `/ready`. No prompt, file, browser credentials or signed grant is sent. A 200 loading page cannot open the gate. The gateway requires a JSON ready status and checks access again before returning 204.
4. After 204, the original operation runs through the existing gateway. Each signed stage creates a fresh assertion. Existing chat and tool assertion lifetimes remain capped at 30 and 5 seconds respectively, subject to earlier session expiry. No token is kept across the connection wait.
5. Only the probe repeats. A plan, answer, upload, revocation or preview already dispatched is never replayed by recovery. In a batch, each queued file is submitted once. A lost response can still mean the operation ran. A separate manual submission may execute it again. This design does not promise exactly-once delivery across tabs or failures.

## Timing and status

| Boundary | Limit |
| --- | --- |
| Automatic readiness attempts | One initial probe and at most 10 retries |
| Delay after a failed probe | 3 seconds, increased for a longer valid Retry-After on a transient response |
| FastAPI readiness fetch | 4 seconds |
| Browser readiness request | 5 seconds or the remaining recovery budget |
| Recovery wall-clock deadline | 90 seconds, checked before each probe and after awaiting it |
| Vercel readiness / operation route maximum | 10 / 60 seconds per invocation |
| Existing gateway / browser operation timeout | 35 / 40 seconds after readiness |

An immediately failing service can exhaust all attempts in about 30 seconds. Eleven full five-second probes and ten standard delays take about 85 seconds. A delay that cannot fit ends recovery early. Background browser scheduling may defer UI updates. A successful connection starts a separate operation budget. An upload batch has one connection window and a separate operation timeout per file.

Network failures, probe timeouts and HTTP 408, 502, 503 and 504 qualify. Authentication, authorization, quota, validation and configuration errors stop the loop. HTTP 429 keeps the existing bounded wait guidance. A post-dispatch failure does not re-enter recovery. Probes use the fixed readiness endpoint, with no model quota or chat-budget charges.

Only “Thinking...” blinks during the first readiness check. The Bot icon and Cancel stay steady. Reduced motion disables the blink. A transient failure or timeout displays “Connecting to MIRA...” during the first retry delay. Retry N of 10 advances only when the corresponding request starts. Each pair uses the requested copy.

| Retries | Message |
| --- | --- |
| 1–2 | MIRA is waking up... |
| 3–4 | Hang tight, MIRA is coming online... |
| 5–6 | Still connecting, thanks for your patience... |
| 7–8 | MIRA is taking a little longer than usual... |
| 9–10 | Making a final effort to connect... |

After exhaustion the user sees “MIRA couldn't connect. Please try again in a moment.” with Try Again. The failed question stays visible and editable. The normal checking animation appears only after readiness. The connection indicator supports reduced motion and both system themes.

Cancel, reset, component teardown, workspace changes and detected access loss invalidate outstanding work. Going offline stops recovery. The original history provider still owns the 120-second deadline, earlier session and file expiry, and reauthorization on reconnect. Reconnect verification does not launch an automatic recovery loop or resubmit an operation. Revocation on another device can only be observed on a session change or a server check.

## Hosting and limitations

[Render free service documentation](https://render.com/docs/free) describes idle spin-down after 15 minutes and startup around one minute. Fast proxy errors may consume all retries before startup finishes. Try Again is intentional. Readiness verifies application startup and does not guarantee downstream provider availability. There is an extra authenticated round trip on warm actions.

[Vercel duration documentation](https://vercel.com/docs/functions/configuring-functions/duration) describes per-invocation configuration. The browser owns the wait. No invocation spans the retry window. Check that deployed function settings support the declared limits. Readiness and ordinary chat remain network-only. No Render or Vercel deployment, hosted timing, production privileges, live quota or cloud operations were tested.

## Files

- Added `app/api/ai/ready/route.js`, `components/assistant/recovery.js`, `components/assistant/Connection.jsx`, `tests/ai/recovery.test.mjs` and this report.
- Modified `app/api/ai/chat/route.js`, `lib/aiGateway.js` and the assistant files `Assistant.jsx`, `Conversation.jsx`, `PdfUpload.jsx`, `RecruiterDemo.jsx` and `mira.css`.
- Extended `tests/security/aiGateway.test.mjs`, `tests/ai/chat-next.test.mjs`, `tests/browser/chat.jsx` and `tests/browser/chat-session.js`.
- Updated architecture, decisions D86–D87, evaluation, implementation status, roadmap and workspace chat documentation.

## Verification and manual review

[Reproduction commands](EVALUATION.md#phase-3b-local-verification). Local results total 38 Node and 45 Python cases. Chromium scenarios are counted once per runner case. The historical Phase 2 suite was not rerun in full.

| Check | Result |
| --- | --- |
| Controlled recovery tests | 11 passed |
| Gateway security | 23 passed |
| NextAuth and signed chat with disposable MongoDB | 2 passed |
| Chromium chat and offline IndexedDB | 2 passed |
| FastAPI access, inventory and chat | 45 passed, including expiry and replay rejection |
| ESLint and explicit assistant JSX lint | Passed |
| Isolated Next.js 15.5.31 production build | Passed, 46/46 pages including the new readiness route |

Initial checks exposed a duplicate test binding, a recruiter hook initialization error and a Next.js empty POST represented as a stream. All three were corrected. The final checks passed with existing Node module-type and stale Browserslist warnings. Light failure and dark retry screenshots were inspected in Chrome at 450×760 and 360×740. Simulated response timing was accelerated for screenshots. Exact delays were checked independently with controlled clocks.

1. Use an isolated signed-in fixture and offline provider doubles. In browser Network tools, filter for the two AI routes. Verify a warm turn makes one ready POST followed by one chat POST.
2. Mock readiness failures only. Return 503 ten times and then 204. Verify all ten counters, the five messages and one operation. Repeat with eleven failures and confirm no operation, an editable draft and a working Try Again.
3. Cancel or reset during a delay. Repeat with a workspace change, a sign-out and a network disconnect. Confirm no late reply appears. Verify the original offline privacy countdown and expiry with prior chat history.
4. Check a queued PDF, a confirmed deletion and a recruiter preview during a simulated outage. Confirm no document action is dispatched before readiness. Return a 429 or lose an operation response and verify there is no automatic replay.
5. During separately authorized deployment, measure a real cold start and verify platform limits and logs without recording prompts or credentials.

Suggested commit message

`feat(chat): recover MIRA readiness without replaying submitted operations`

Stop after Phase 3B. Phase 3C requires separate approval.
