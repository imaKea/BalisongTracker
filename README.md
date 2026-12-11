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
  - Keep-alive: `.github/workflows/keepalive.yml` calls `/api/health` every 2 days. Set `SITE_URL` (e.g. `https://your-app.vercel.app`, no trailing slash) in GitHub repository secrets. The job fails if the response is not `{"ok":true}`. You can also start it by hand: **Actions → Supabase Keep-Alive → Run workflow**.
  - `/api/health` runs one real query (`select id from tricks limit 1`), returns only `{ ok, timestamp }`, is rate limited (60 requests/minute per IP) and sends `X-Robots-Tag: noindex`.
  - Storage: All uploaded images are compressed client-side to WebP (`max 1600px`, `<= 300 KB`) via `src/lib/images/compress.ts`.
  - Database: Text fields are bounded with Zod, and `/admin/audit` includes a **Purge Old Logs** action to keep `audit_logs` compact.
- **Resend Free (100 emails/day, 3,000/month)**:
  - Only used for contact/takedown notifications, so the quota is rarely a concern.
- **Vercel Hobby**:
  - Standard Next.js App Router deployment with serverless API routes.

## Weekly Database Backup

Two options exist.

**Automated (GitHub Actions).** `.github/workflows/backup.yml` runs every Monday 03:00 UTC, or by hand with **Actions → Database Backup → Run workflow**. It runs `pg_dump`, gzips the dump, encrypts it with AES-256 when a passphrase is set, and uploads it as a private artifact kept for 14 days.

Add these repository secrets:
- `DATABASE_URL`: Supabase → Project Settings → Database → Connection string → **Session pooler** (port `5432`). Use the `postgres` user password.
- `BACKUP_PASSPHRASE` (recommended): any long random string. Without it the artifact is only gzipped, not encrypted.

Download a backup: **Actions → Database Backup → the run → Artifacts**.

**Local (script).** Run weekly or before major changes:
```bash
node --env-file=.env.local scripts/backup-db.mjs
```
This exports all tables to `./backups/YYYY-MM-DD/*.json` (ignored by git).

### Restore from a backup
1. Decrypt (skip if no passphrase was set):
   ```bash
   openssl enc -d -aes-256-cbc -pbkdf2 -in balisongtracker-YYYY-MM-DD.sql.gz.enc -out dump.sql.gz -pass env:BACKUP_PASSPHRASE
   ```
2. Unzip: `gunzip -k dump.sql.gz`
3. Restore into Supabase. Get the connection string as above, then:
   ```bash
   psql "$DATABASE_URL" -f dump.sql
   ```
   Run it on an empty project, or expect duplicate-key errors on existing rows. `pg_dump` output includes `CREATE TABLE`, so drop or restore into a fresh project when possible.
4. For the JSON export, rows are in `backups/YYYY-MM-DD/*.json`; send a table back with the Supabase Table Editor import or the REST API.

## Supabase pause warning and resume

Supabase Free pauses a project after 7 days without activity. The keep-alive job above prevents this, but if Supabase emails a **pause warning**:
1. Confirm the keep-alive job is green in GitHub Actions. If it failed, check that `SITE_URL` is set and that the site is reachable, then run the workflow by hand.
2. Open `/api/health` in a browser. A JSON body with `"ok": true` means the database is active.
3. Do not delete the project. A paused project keeps its data; you can restore it.

If the project is already **paused**:
1. Open the Supabase dashboard, select the project and click **Restore project** / **Resume project**.
2. Wait a few minutes for the status to change from *Restoring* to *Active*.
3. Run the keep-alive workflow by hand and confirm `/api/health` returns `"ok": true`.
4. Supabase may keep a paused project's data for a limited grace period only. Resume as soon as the email arrives.

## Google Sheets Trick Import (Admin Only)

Admins can import tricks from a Google Sheet, `.csv`/`.xlsx` file, or pasted rows at `/admin/tricks/import`:
1. **Share the Google Sheet**: Set sharing to **Anyone with the link: Viewer**. No API key is required.
2. **Optional `GOOGLE_SHEETS_API_KEY`**: To auto-discover all tab names, create a free API key in Google Cloud Console restricted to the **Google Sheets API** and set `GOOGLE_SHEETS_API_KEY` in `.env.local`.
3. **Troubleshooting**:
   - *Sheet is private*: Ensure link sharing is set to **Anyone with the link: Viewer**.
   - *Tab not found*: Check the exact tab name spelling (e.g., `Beginner`, `Advanced`).
