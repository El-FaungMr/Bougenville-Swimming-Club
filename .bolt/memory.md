# Project memory

## Product intent & audience

- Bougenville Swimming Club (BSC): live production website being evolved into **BSC Academy Management System** — professional swim academy management platform.
- Existing public features: homepage, about, swim programs, registration form, WhatsApp integration, privacy policy, contact.
- Audience includes parents registering children (minors' names, ages, parent phone/WhatsApp) — privacy-sensitive data; public registration form is an income source and must not break.
- Admins: two official accounts `admin1@bougenville.sc`, `admin2@bougenville.sc` (no new accounts to be created).

## Brand personality & voice

- Not documented; established, community-oriented Indonesian-language swim club tone. No rebrand or rebuild requested; user communicates in Indonesian.

## Visual design & UX direction

- Stack: Next.js 14 App Router, React 18, TypeScript, Tailwind CSS, Firebase (Auth, Admin SDK, Firestore), Nodemailer, Vercel.
- UX patterns: admin dashboard with search/filter/confirm dialogs; public form with honeypot and per-field validation (name, age 3–80, phone 9–16 digits, program/level/schedule, consent).
- Dashboard handles expired sessions: 401/403 → auto-logout to login page; client calls use `Authorization: Bearer` + `getIdToken()`.
- Prefer incremental UI changes; no rebuilds or framework swaps.

## Decisions, constraints & rationale

- **Fase 0 complete: implemented, manually tested (5/5 scenarios passed by user), documented, and checkpointed.** Fase 1 not started — awaits explicit approval.
- Auth model: `Authorization: Bearer <Firebase ID Token>` verified via `verifyIdToken(token, true)` in `src/lib/admin-auth.ts` (`verifyAdminRequest`); email checked against `ADMIN_EMAILS` allowlist; deny-by-default if empty; `x-admin-email` header removed; no localStorage auth; no fake success states.
- Single write path (API); client+Firestore double-write removed. Login simulation fallback removed.
- Public registration API: rate limit 5 req/10 min per IP (in-memory); IDs use `crypto.getRandomValues`.
- Fase 0 changed files: new `src/lib/admin-auth.ts`; edits to `api/admin/registrations/route.ts`, `api/admin/forgot-password/audit-status/route.ts`, `api/registrations/route.ts`, `admin/login/page.tsx`, `admin/page.tsx`.
- `docs/PHASE_0_SECURITY_RECOVERY.md` created documenting implementation, changed files, and test results.
- **Repository is NOT a Git repo** — no commits possible; checkpoints via Bolt Version History + docs.
- `tsc --noEmit` clean; `npm run build` succeeds (12 routes).
- Untouched by design: `firestore.rules` (hardened, admin emails hardcoded — known debt), `src/lib/server-db.ts`, WhatsApp, OTP, SMTP, homepage/programs/about, `registrations` data.
- Hard constraints: keep Firebase (never Supabase/Bolt DB), no new DBs, no prod Firebase config changes, no auto-deploy, no Vercel config changes without approval, never ask user to paste private keys, never display env values, never delete data.
- Deferred: audit logs, RBAC claims, Academy CRUD/UI/schema, tests, `firestore.indexes.json`; repo clutter (`indexnew.html`, `legacy_backup/`) not yet cleaned.

## Open questions & assumptions

- Before deploy: user must verify `ADMIN_EMAILS` and Firebase service account env are active in Vercel — otherwise dashboard denies all access (by design).
- Statically verified (no token, fake token, non-allowlist email, empty allowlist all denied) but real-token production flows were only manually tested by user once; no automated tests yet.
- Rate limit and OTP store remain in-memory per serverless instance; may need shared store (e.g., Redis) in a later phase.
- Production scale of `registrations` unknown; matters for index planning.
- Prior Antigravity "done" claims for Phase 1 modules unverified; git history not inspectable.