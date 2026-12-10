# BalisongTracker

A community hub for balisong (butterfly knife) flipping — trick progression tracking, balisong reference catalog, and buy/sell/trade marketplace. No leaderboards or rankings. Dark theme by default, bilingual (`en` / `vi`), and non-indexed (`noindex, nofollow`, `Disallow: /`).

## Tech Stack
- **Framework**: Next.js (App Router, TypeScript)
- **Styling**: Tailwind CSS + Radix/shadcn-style UI primitives
- **Database & Auth**: Supabase (PostgreSQL, Auth, Storage, RLS)
- **i18n**: `next-intl` (`/en` and `/vi` with browser auto-detection)
- **Email**: Resend (contact/takedown form notifications only)
- **Validation**: Zod

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials:
```bash
cp .env.example .env.local
```
- `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`: From your Supabase project settings.
- `SUPABASE_SERVICE_ROLE_KEY`: Used server-side for account creation, rate limiting, and admin operations.
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `ADMIN_CONTACT_EMAIL`: Only needed for the contact/takedown form (in local development without `RESEND_API_KEY`, messages log to the server console).

### 3. Run Database Migrations & Seed
In your Supabase SQL Editor (or via Supabase CLI), run in order:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_rls_and_triggers.sql`
3. `supabase/migrations/0003_storage_buckets.sql`
4. `supabase/migrations/0004_google_sheets_import.sql`
5. `supabase/migrations/0005_profile_avatar_bbcode.sql`
6. `supabase/migrations/0006_handle_pivot_split.sql`
7. `supabase/migrations/0007_drop_otp_codes.sql` (only after deploying the password-only auth)
8. `supabase/migrations/0008_marketplace_rls_hardening.sql` (tightens marketplace/review RLS)
9. `supabase/seed.sql`

Re-run `0005`/`0006` only once; they create policies/enums that are not all idempotent.

### 4. Promote Your First Admin
Sign in once on the site, then run `supabase/promote_admin.sql` in the Supabase SQL Editor (replacing `admin@example.com` with your account email).

### 5. Run Locally & Verify
```bash
npm run dev
npm test
npm run lint
npm run build
```

## Deployment (Vercel)
1. Push the repository to GitHub and import into Vercel.
2. Add all variables from `.env.example` in Vercel Project Settings.
3. Update `NEXT_PUBLIC_SITE_URL` and Supabase Redirect URLs to your production domain.

## Proxy / Middleware (Hard Rule C)

`src/proxy.ts` is intentionally lightweight: locale negotiation (next-intl), `X-Robots-Tag: noindex,nofollow,noarchive`, a cookie-presence redirect for protected paths (`/account,/onboarding,/admin,/marketplace/new`), and forwarding `x-pathname` for server layouts. It does **not** query the database, check roles, call external services, or do crypto. The matcher skips `api`, `_next`, and static-asset paths. Real authorization is enforced in server layouts/components and Supabase RLS.

## Accounts & Passwords

Sign-in is email + password only — no OTP codes, no Google OAuth, no email verification step.
- Registration creates the Supabase user and signs it in immediately, then sends the person to onboarding.
- There is no self-service "forgot password" flow (it would need email). To reset a password, open **Supabase Dashboard → Authentication → Users**, find the account, and use *Reset password* / *Send magic link* manually. A member who still knows their password can change it from their account once a change-password form is added.
- `supabase/migrations/0007_drop_otp_codes.sql` removes the now-unused `otp_codes` table; run it after deploying this version.

## Free-Tier Limits & Operations

This project is designed to run on **100% free tiers**:
- **Supabase Free (500 MB DB, 1 GB Storage, 5 GB/mo Egress, pauses after 7 days of inactivity)**:
  - Keep-alive: `.github/workflows/keep-alive.yml` pings `/api/health` every 3 days. Set `SITE_URL` in GitHub repository secrets.
  - Storage: All uploaded images are compressed client-side to WebP (`max 1600px`, `<= 300 KB`) via `src/lib/images/compress.ts`.
  - Database: Text fields are bounded with Zod, and `/admin/audit` includes a **Purge Old Logs** action to keep `audit_logs` compact.
- **Resend Free (100 emails/day, 3,000/month)**:
  - Only used for contact/takedown notifications, so the quota is rarely a concern.
- **Vercel Hobby**:
  - Standard Next.js App Router deployment with serverless API routes.

## Weekly Database Backup

Run the included backup script weekly (or before major changes):
```bash
node --env-file=.env.local scripts/backup-db.mjs
```
This exports all tables to `./backups/YYYY-MM-DD/*.json` (ignored by git).

## Google Sheets Trick Import (Admin Only)

Admins can import tricks from a Google Sheet, `.csv`/`.xlsx` file, or pasted rows at `/admin/tricks/import`:
1. **Share the Google Sheet**: Set sharing to **Anyone with the link: Viewer**. No API key is required.
2. **Optional `GOOGLE_SHEETS_API_KEY`**: To auto-discover all tab names, create a free API key in Google Cloud Console restricted to the **Google Sheets API** and set `GOOGLE_SHEETS_API_KEY` in `.env.local`.
3. **Troubleshooting**:
   - *Sheet is private*: Ensure link sharing is set to **Anyone with the link: Viewer**.
   - *Tab not found*: Check the exact tab name spelling (e.g., `Beginner`, `Advanced`).
