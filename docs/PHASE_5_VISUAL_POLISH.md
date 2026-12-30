# Phase 5 | Access and authentication backgrounds

## Scope and implementation

Baseline `0113355`. The only application changes are in `components/auth/`.

- **5A** — `AccessScreen.jsx` mounts `GeometricBackground.jsx` behind the status region. `AccessScreen.module.css` establishes a local stacking context. The existing logo, text, progress track and its reduced-motion rule remain intact. Session bootstrap, protected workspace entry, organization access and report access inherit this change. Inline loaders and lock messages stay unchanged.
- **5B** — `AuthLayout.jsx` uses the static variant for sign-in, sign-up, inbox confirmation, forgot/reset password, email verification and organization selection, including switch recovery. Two soft gradients replace the top wash. The card, demo panel and their existing responsive transitions are unchanged.
- **Shared CSS** — `GeometricBackground.module.css` masks the illumination with a centered square grid. One-pixel lines repeat every 32–56 px. The base grid fades radially. A soft band scales outward over five seconds and fades to zero before repeating. Only transform and opacity animate. The mask stays fixed. The pulse exists only on access screens with no motion restriction. Reduced motion leaves a static grid.
- The decoration uses the existing canvas, selected and brand tokens. Light resolves to cobalt and dark to indigo, including System changes. The layer is clipped, hidden from assistive technology and ignores pointers. It creates no network request, timer, state, loading boundary or delay. No new dependencies, session changes, storage changes, MIRA changes or public landing page edits.

## 5C | Chromium evidence

Local production builds used the same mock Google font response and an unreachable loopback database address. Both builds exited successfully despite expected database connection messages, webpack cache warnings and stale browser data. Chrome 159 used disposable profiles and local API fixtures. The visual harness held the session response only for access captures. Demo values were hidden in the capture DOM.

| Surface | Light | Dark |
| --- | --- | --- |
| Access at 1280 px | [0.4 s](phase-5/access-light1280-400.png) · [1.4 s](phase-5/access-light1280-1400.png) · [3.2 s](phase-5/access-light1280-3200.png) | [0.4 s](phase-5/access-dark1280-400.png) · [1.4 s](phase-5/access-dark1280-1400.png) · [3.2 s](phase-5/access-dark1280-3200.png) |
| Sign-in | [Desktop](phase-5/signin-light1280.png) · [Mobile](phase-5/signin-light390.png) | [Desktop](phase-5/signin-dark1280.png) · [Try Demo](phase-5/demo-signindark1280.png) |
| Sign-up | [Desktop](phase-5/signup-light1280.png) | [Desktop](phase-5/signup-dark1280.png) · [Mobile](phase-5/signup-dark390.png) |
| Mobile access | | [390 px](phase-5/access-dark390-1400.png) |

- At 320, 390, 768, 1024, 1280, 1920 and 3440 px in both themes, access content stayed centered. Access, sign-in, sign-up and both open demo panels passed document width and pointer checks. Demo opened and closed. Required-field validation and focused scrolling passed at 320 × 430. The appearance selector switched themes. Reduced motion removed both access animations. Sampled grid contrast moved outward and faded across the three captured stages.
- Recovery and verification forms rendered. A synthetic organization switch reached the dashboard. Sign-out and expiry returned to sign-in. The screenshot profile bypassed the service worker, so the no-data check was repeated in a fresh profile with the worker enabled. Offline dashboard entry without a tab unlock showed the lock screen. The existing reports fixture passed synchronized offline reload, replay, conflict, reconnection and staff denial.
- Six theme and navigation tests passed. Two Chromium tests for IndexedDB and shared controls passed outside the sandbox after browser launch failures inside it. Project lint passed without warnings or errors. An additional unrestricted ESLint scan including generated output was stopped. Production SEO passed homepage, campaign URL, 17 gated pages, 404, redirect, robots and sitemap. Git whitespace checks passed.

## Bundle and rendering comparison

Next.js reported unchanged rounded first-load JS for the homepage (133 kB), dashboard (188 kB), sign-in (134 kB) and sign-up (124 kB). Sign-in route size changed from 5.25 to 5.41 kB and sign-up from 4.34 to 4.51 kB. The shared layout imports the access component, so even the public page can receive a small asset increase.

The standard four-second SEO performance probe failed on both builds because the session resource timing was missing at sampling time. Temporary copies extended the observation window to ten seconds and the watchdog to 220 seconds. Both completed all three rounds per viewport with the original assertions. Encoded homepage JS increased from 206,166 to 206,621 bytes and CSS from 14,285 to 14,422 bytes.

| Homepage median, before → after | FCP (ms) | LCP (ms) | INP (ms) | CLS | Script time (ms) |
| --- | --- | --- | --- | --- | --- |
| 390 px, throttled | 1036 → 676 | 2004 → 1560 | 168 → 80 | 0 → 0 | 732 → 1006 |
| 1280 px | 384 → 300 | 848 → 764 | 40 → 32 | 0 → 0 | 184 → 136 |

Mobile script time rose in the median, with overlapping ranges of 721–1650 ms and 697–1077 ms. These small, variable samples cannot establish a causal slowdown or improvement. Review on a representative phone before making performance claims.

## Review

An additional Chromium fixture followed System dark and light changes, toggled join/create organization, displayed a password mismatch, reached inbox confirmation after mocked registration and reached the dashboard after mocked sign-in.

**Verdict** — Ready for local visual review. The standard timing probe remains an open check. No commit, deployment or remote changes.

Use an isolated workspace. Open a protected URL with a pending session request, then release it and confirm immediate dismissal. Repeat with reduced motion. Toggle appearance, open and close Try Demo, focus the last sign-up field on a phone and check scrolling. Reload a synchronized workspace offline. Open the public homepage with scripting disabled and confirm the headline is present.

The captures use fallback typography. Short viewport emulation approximates a keyboard. Physical devices, live account creation, email delivery, real password resets, production credentials and field Core Web Vitals were outside the local checks. The temporary visual harness and build copies are excluded from the repository.

Suggested commit message — `feat(auth): add theme-aware geometric backgrounds to access and authentication screens`
