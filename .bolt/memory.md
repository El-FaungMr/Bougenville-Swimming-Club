# Project memory

## Product intent & audience

- Bougenville Swimming Club (BSC): live production website being evolved into **BSC Academy Management System** — professional swim academy management platform.
- Existing public features: homepage, about, swim programs, registration form, WhatsApp integration, privacy policy, contact.
- Audience includes parents registering children (minors' names, ages, parent phone/WhatsApp) — privacy-sensitive data; public registration form is an income source and must not break.
- Admins: two official accounts `admin1@bougenville.sc`, `admin2@bougenville.sc` (identified from code, no new accounts to be created).

## Brand personality & voice

- Not documented; existing pages suggest an established, community-oriented Indonesian-language swim club tone. No rebrand or rebuild requested.

## Visual design & UX direction

- Stack: Next.js 14 App Router, React 18, TypeScript, Tailwind CSS, Firebase (Auth, Admin SDK, Firestore), Nodemailer, Vercel.
- UX patterns: admin dashboard with search/filter/confirm dialogs; public form with honeypot and per-field validation (name, age 3–80, phone 9–16 digits, program/level/schedule, consent).
- Prefer incremental UI changes; no rebuilds or framework swaps.

## Decisions, constraints & rationale

- **Fase 0 (security recovery) approved and implemented**; Fase 1 awaits explicit approval — no Academy feature building until Fase 0 is tested in production.
- Auth model now: `Authorization: Bearer <Firebase ID Token>` verified server-side with `verifyIdToken(token, true)`; email checked against `ADMIN_EMAILS` allowlist; deny-by-default if allowlist empty; `x-admin-email` header removed; login is never accepted as admin by itself.
- Login simulation fallback removed; no localStorage-based auth; no fake success states in dashboard; single write path (API) — client+Firestore double-write removed.
- Public registration API: rate limit 5 req/10 min per IP (in-memory); IDs use `crypto.getRandomValues` instead of `Math.random()`.
- Admin APIs protected: `/api/admin/registrations`, `/api/admin/forgot-password/audit-status` (locked in all environments).
- Untouched by design: `firestore.rules` (hardened, admin emails hardcoded there — known debt), `src/lib/server-db.ts`, WhatsApp, OTP, SMTP, homepage/programs/about, `registrations` data.
- Hard constraints: keep Firebase (never Supabase/Bolt DB), no new DBs, no prod Firebase config changes, no auto-deploy, no Vercel config changes without approval, never ask user to paste private keys, never display env values.
- Fase 0 changed files: new `src/lib/admin-auth.ts`; edits to `api/admin/registrations/route.ts`, `api/admin/forgot-password/audit-status/route.ts`, `api/registrations/route.ts`, `admin/login/page.tsx`, `admin/page.tsx`.
- `tsc --noEmit` clean; `npm run build` succeeds (12 routes).
- Deferred: audit logs, RBAC claims, Academy CRUD/UI/schema, tests, docs/, `firestore.indexes.json`; repo clutter (`indexnew.html`, `legacy_backup/`) not yet cleaned.

## Open questions & assumptions

- **Critical manual step**: user must set `ADMIN_EMAILS` in Vercel before deploy — otherwise dashboard denies all access (by design). Also verify Firebase service account env is active.
- Tests 1–4 and 7–10 (real-token flows) require running environment with real credentials — pending staging/production verification, not confirmed passing.
- Rate limit and OTP store remain in-memory per serverless instance; may need shared store (e.g., Redis) in a later phase.
- Production scale of `registrations` unknown; matters for index planning.
- Prior Antigravity "done" claims for Phase 1 modules unverified; git history not inspectable here.