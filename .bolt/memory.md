# Project memory

## Product intent & audience

- Bougenville Swimming Club (BSC): live production website being evolved into **BSC Academy Management System** — a professional swim academy management platform.
- Existing public features: homepage, about, swim programs, registration form, WhatsApp integration, privacy policy, contact.
- Existing admin: dashboard (list/search/filter/edit status/schedule/notes, delete with confirm, stats), login, forgot-password OTP.
- Audience includes parents registering children (registration data includes minors' names, ages, parent phone/WhatsApp numbers) — privacy-sensitive data.
- Phase 1 (Academy modules: Students, Guardians, Coaches, Locations, RBAC, audit logs) previously worked on with Antigravity; progress claims largely unverified in code.

## Brand personality & voice

- Not yet documented; existing pages suggest an established, community-oriented swim club tone (Indonesian-language site). No rebrand or rebuild requested.

## Visual design & UX direction

- Stack conventions: Next.js 14 App Router, React 18, TypeScript, Tailwind CSS, Firebase (Auth, Admin SDK, Firestore), Nodemailer, Vercel.
- UX patterns in place: admin dashboard with search/filter/confirm dialogs; public form with honeypot anti-bot and per-field validation (name, age 3–80, phone 9–16 digits, program/level/schedule, privacy consent).
- Prefer incremental UI changes consistent with existing dashboard; avoid rebuilds or framework swaps.

## Decisions, constraints & rationale

- Workflow constraint: user demands **audit-only mode** — no code changes, no file deletions, no deployment, no dummy data, no secret disclosure until explicit approval. Implementation must wait for sign-off after the audit report.
- Hard constraints: keep Firebase (never Supabase/Bolt DB), no new databases, no changes to production Firebase config, preserve `registrations` data, don't touch WhatsApp features.
- Migration safety: Firebase ID Token verification must replace header-based admin auth **in parallel** so the live dashboard doesn't break (D1 fix can lock out the current UI).
- Firestore rules are already hardened (default deny, admin-only reads, schema-validated public create, locked status field) — treat as good; avoid edits that could block the public registration form (income source).
- Audit findings (validated): claimed "done" items actually missing — ID token auth, RBAC, audit logs, Academy CRUD, Academy UI, tests. Partial: anti-double-submission (client-only). Missing: `docs/` folder, `firestore.indexes.json`, any test framework. Repo clutter: `indexnew.html`, `legacy_backup/`. Other issues: login fallback accepts any credentials on misconfig; dashboard hides write errors with false success; OTP falls back to in-memory store; info-leaking audit-status endpoint; `Math.random()` IDs; client+API double-write; no public API rate limit.
- Recommended sequence agreed in report: F0 secure admin APIs with token verification → F1 single write path + audit logs + rate limit → F2 Academy schema/services → F3 Academy UI + conversion flow → F4 tests/build/docs.

## Open questions & assumptions

- Awaiting user approval of audit report; no implementation authorized yet.
- Which phase (e.g., Fase 0) user will approve first is undecided.
- Whether `ADMIN_EMAILS` env is properly set in production Vercel (unchecked; determines severity of open admin API).
- Documentation claimed "done" (Schema & RBAC docs) exists elsewhere but not in repo — location unknown.
- Git history not inspectable in this environment; prior Antigravity work unverifiable via commits.
- Production data volume/scale of `registrations` collection unknown; matters for index planning.