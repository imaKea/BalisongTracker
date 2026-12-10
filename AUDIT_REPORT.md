# BalisongTracker — Master Audit Report

Date: 2026-12-10. Baseline commit audited: `dd60768` / working tree through `b58d103`+.

## 1. Summary

Health score (after P0/P1 fixes in this pass): **81/100**.

- Baseline: `tsc` PASS, `lint` 0 errors/9 warnings, tests 28/28 PASS, `build` PASS (39 routes).
- Production smoke (`balisong-tracker.vercel.app`): key pages 200 with `x-robots-tag: noindex, nofollow, noarchive`.
- Lighthouse (desktop tool): `/en` 1/1/1, `/vi` 1/1/1, `/en/tricks` a11y 0.94, `/en/balisongs` 0.93, `/en/marketplace` 0.93, `/vi/admin` 1/1/1. (No mobile/perf score from this tool run.)

## 2. Requirement matrix (condensed)

| Area | Status | Notes |
|---|---|---|
| Tricks 4 categories (Basic/Intermediate/Advanced/Tech), no rankings | COMPLETE | `trick_categories` enum + UI + DB constraints. |
| Trick suggestion -> moderation -> publish | COMPLETE | `status pending/published/hidden`, admin review, audit log. |
| Trick relations (prereq/related) | FIXED | Admin edit no longer wipes relations when fields omitted. |
| Balisong catalog + images + filters | PARTIAL | Works; clone_of_id/specs editor/image manage UI/CSV quoting still limited. |
| Marketplace listing/review flow | PARTIAL->IMPROVED | Buyer confirmation + eligibility enforced in API and DB review RLS; seller state guards added. |
| Accounts (password auth, 18+, onboarding) | COMPLETE (password model) | No Google/OTP by owner decision. Password change UI added. No forgot-password flow. |
| Legal/trust pages + takedown | PARTIAL | Pages + takedown work; VI static fallback content has mojibake; no admin static editor. |
| Noindex private site | COMPLETE | robots.txt Disallow, root metadata robots noindex, X-Robots-Tag via proxy+next headers. |
| Admin RBAC/audit/trash | PARTIAL | Present; some mutations lack rate limits/CSRF hardening. |
| Google Sheets trick import | COMPLETE | Preview/map/execute/undo/presets exist. |
| Free-tier ops | PARTIAL | keep-alive, backup script, image compression present; no CI before this pass, no scheduled backup workflow. |

## 3. P0/P1 fixes applied

- **Proxy hard-rule-C violation (fixed, `a2d66f4`)**: removed DB/auth role lookup from `src/proxy.ts`; kept locale/noindex/cookie-presence redirect; moved onboarding gate to `[locale]/layout.tsx`.
- **Onboarding redirect loop (fixed, `50f4278`)**: stripped locale from `x-pathname` before gate comparison.
- **Password change broken (fixed, `50f4278` + UI commit)**: verifies current password via real user email; added account password-change UI + i18n keys.
- **Review eligibility bypass risk (fixed, `3f9ed4b`)**: new migration `0008_marketplace_rls_hardening.sql` enforces sold+buyer_confirmed+participant+matching reviewee for INSERT; reply update constrained. API also checks buyer_confirmed.
- **Listing RLS basic hardening (fixed, `0008`)**: seller update constrained to own row and valid status values; insert constrained to active/pending, non-expired, 3-day floor for sell/trade.
- **Marketplace state guards (fixed)**: mark_sold only from active/pending, cannot self-buy, buyer confirmation requires sold+buyer match+unconfirmed, reply PATCH returns 404 on no-op.
- **Admin trick relation wipe (fixed, `3f9ed4b`)**: API syncs prereqs/related only when fields are explicitly provided.
- **robots.txt conflict (fixed)**: `public/robots.txt` set to `Disallow: /` to match noindex policy.
- **CI added (`.github/workflows/ci.yml`)**: lint/typecheck/test/build on push/PR.

## 4. Remaining risks (not fully fixed)

- **P1** No forgot-password/recovery flow (password model limitation; owner accepted).
- **P1** Static pages/legal VI fallback content contains mojibake; no admin static-content editor.
- **P1** Upload magic-byte/MIME allowlist not enforced in app code (Supabase bucket limits partially mitigate).
- **P1** Public profile missing active listings/reviews/aggregate stats (schema/API gaps).
- **P2** Rate limiter is non-atomic and missing on some mutations; no CSRF token layer.
- **P2** Listing expiry is query-hidden but status not auto-transitioned.
- **P2** No PWA icons/service worker; notifications have no UI.
- **P2** Some admin/error strings hardcoded; Lighthouse a11y 0.93-0.94 on list pages (heading-order/select-name/button-name).
- **P3** Report target existence not validated; contact value format not validated; no E2E tests.

## 5. Free-tier / ops notes

- Supabase Free: keep-alive workflow every 3 days (`SITE_URL` secret required). Image compression client-side and server-side WebP for imports. Audit purge action exists.
- Vercel Hobby: no cron/workers added. CI uses GitHub Actions free tier.
- Backups: `node --env-file=.env.local scripts/backup-db.mjs`; no restore script/workflow.

## 6. Verification commands

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
# deploy
cmd /c "npx vercel deploy --prod"
```
