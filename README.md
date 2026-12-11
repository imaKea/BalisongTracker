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

With the Supabase CLI and a local stack (requires Docker):

```bash
npx supabase start
npx supabase db reset   # applies every migration in supabase/migrations/ in order, then supabase/seed.sql
```

This is also how the integration tests in `src/lib/__tests__/integration/` run — point
`LOCAL_SUPABASE_URL`, `LOCAL_SUPABASE_ANON_KEY` and `LOCAL_SUPABASE_SERVICE_ROLE_KEY`
(at the values printed by `npx supabase status`) at the local stack, then `npm test`.
Never point those variables at a production project.

To apply the same migrations to a hosted project from your machine:

```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

Migrations (newest last; never edit a file that has already been applied — add a new one):
`0001_initial_schema`, `0002_rls_and_triggers`, `0003_storage_buckets`,
`0004_google_sheets_import`, `0005_profile_avatar_bbcode`, `0006_handle_pivot_split`,
`0007_drop_otp_codes`, `0008_marketplace_rls_hardening`, `0009_multi_platform_video`,
`0010_follow_relationships`, `0011_block_mute`, `0012_community_posts`, `0013_add_username`,
`0014_add_mutes`, `0015_earned_badges`, `0016_comments`, `0017_rls_new_tables`, `0018_saved_posts`,
`0019_profile_privacy_fields`, `0020_post_likes`, `0021_grants_new_tables`,
`0022_notification_preferences`, `0023_appeals_fix`, `0024_account_requests`,
`0025_balisong_ratings`, `0026_profile_social_cover`, `0027_trick_comments`,
`0028_saved_resources`, `0029_search_history_privacy`, `0030_report_targets`,
`0031_database_authorization_hardening`, `0032_atomic_rate_limit`, `0033_storage_upload_lockdown`,
`0034_fix_guard_triggers_for_fk_actions`.

Notes:
- `0007_drop_otp_codes` removes the table left over from the old OTP auth; it must run
  after the password-only auth code is deployed.
- RLS policies and triggers in `0031`–`0033` are part of the security model, not cleanup:
  do not drop them when working on a feature. If a server route needs to write a
  privileged column (sale state, moderation state, onboarding fields), authorize the
  actor in the route and write through the service_role admin client.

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
- Registration answers `409 emailTaken` when the email already has an account. That is a
  deliberate trade-off of the no-email-verification design: returning a fake success would
  break the immediate sign-in/onboarding flow. If email verification is ever added, switch
  registration to a neutral response and notify the existing address instead.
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
