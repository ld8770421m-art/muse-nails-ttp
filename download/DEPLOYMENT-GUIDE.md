# Deploying Muse Nails TTP — Vercel + Supabase + musenailsttp.com

This guide takes you from zero to a live site at **https://musenailsttp.com** with a real database, working booking system, and admin login. Total time: about 45 minutes. Total cost: $0 (free tiers).

---

## What you're setting up

| Piece | Tool | Free tier covers | Why |
|---|---|---|---|
| Hosting | Vercel | Generous for small sites | Next.js native, free SSL, custom domain |
| Database | Supabase | 500 MB, 2 projects | Real Postgres, scales when you grow |
| Email | Gmail SMTP | Unlimited | Already yours, no extra cost |
| Domain | GoDaddy | Already bought | Just DNS pointing |

---

## Step 1 — Create a Supabase Postgres database (10 min)

1. Go to https://supabase.com and sign up (free, no card required).
2. Click **New project**.
   - **Name:** `muse-nails-ttp`
   - **Database password:** generate a strong one and **save it somewhere safe** — you'll need it.
   - **Region:** `Southeast Asia (Singapore)` — closest to Adelaide with low latency.
   - **Plan:** Free.
3. Wait ~2 minutes for provisioning.
4. Once ready, go to **Project Settings → Database → Connection string**.
5. You'll see two URLs. Copy them:

   **Pooler URL** (port `6543`, with `?pgbouncer=true`) — this is your `DATABASE_URL`. Used by the live app.

   **Direct URL** (port `5432`, no `?pgbouncer=true`) — this is your `DIRECT_URL`. Used by Prisma for migrations.

   Both look like:
   ```
   postgresql://postgres.[ref]:[your-password]@aws-0-[region].pooler.supabase.com:6543/postgres
   ```

   Replace `[your-password]` with the password you saved in step 2.

---

## Step 2 — Push the project to GitHub (5 min)

Vercel deploys from a Git repo, so we need to push the project up.

1. Create a new **private** GitHub repo named `muse-nails-ttp` (private keeps your code off the public web).
2. From your local project folder:

   ```bash
   git init
   git add .
   git commit -m "Muse Nails TTP — initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/muse-nails-ttp.git
   git push -u origin main
   ```

   If you don't have the project locally yet, ask me to package it as a zip.

---

## Step 3 — Deploy to Vercel (10 min)

1. Go to https://vercel.com and sign in with GitHub.
2. Click **Add New → Project**.
3. Import the `muse-nails-ttp` repo.
4. Vercel auto-detects Next.js — leave Framework Preset as is.
5. Open the **Environment Variables** section and add these (one row each):

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | The pooler URL from Supabase (port 6543, with `?pgbouncer=true`) |
   | `DIRECT_URL` | The direct URL from Supabase (port 5432, no pgbouncer) |
   | `NEXTAUTH_SECRET` | Generate with `openssl rand -base64 32` in any terminal, paste the output |
   | `NEXTAUTH_URL` | `https://musenailsttp.com` (we'll fix this if the domain isn't connected yet — temporarily use the Vercel URL) |
   | `ADMIN_EMAIL` | `musenailsttp@gmail.com` (or wherever you want admin login emails sent) |
   | `ADMIN_INITIAL_PASSWORD` | A strong password you'll use for first login — change it immediately after |
   | `GMAIL_USER` | `musenailsttp@gmail.com` |
   | `GMAIL_APP_PASSWORD` | (See Step 5 below — leave blank for now, add later) |
   | `NEXT_PUBLIC_SITE_URL` | `https://musenailsttp.com` |

6. Click **Deploy**. The build will run `prisma migrate deploy` (creates tables) then `next build`.
7. Once deployed, Vercel gives you a URL like `muse-nails-ttp.vercel.app`. Open it — the site should load.

---

## Step 4 — Seed the database (3 min)

The site is live but has no services or admin user yet. You need to run the seed script once.

**Option A — from your local machine (recommended):**

1. Clone the repo locally:
   ```bash
   git clone https://github.com/YOUR-USERNAME/muse-nails-ttp.git
   cd muse-nails-ttp
   bun install
   ```

2. Create a `.env` file (copy from `.env.example`) and fill in the Supabase URLs, `ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD`, and `NEXTAUTH_SECRET` (same values as Vercel).

3. Run:
   ```bash
   bun run db:seed
   ```

   You should see output like:
   ```
   Seeding services...
   Seeding operating hours...
   Seeding admin user (musenailsttp@gmail.com)...
   Admin user created. Initial password: ... — CHANGE IT ON FIRST LOGIN.
   Seed complete.
   ```

**Option B — from Vercel:**

If you don't have Node/Bun locally, you can run the seed via Vercel's terminal:
1. Open the Vercel dashboard → your project → **Node.js version** is fine.
2. Use Vercel CLI: `npm i -g vercel`, then `vercel login`, `vercel link` (pick the project), then `vercel env pull .env.local` to get env vars locally, then `bun run db:seed`. (This still needs a local terminal.)

---

## Step 5 — Set up Gmail for sending emails (10 min)

The booking system sends two emails per booking: one to the client (confirmation), one to you (alert).

1. Go to https://myaccount.google.com and sign in as `musenailsttp@gmail.com`.
2. **Security → 2-Step Verification** — turn it on (required for App Passwords).
3. Once enabled, search for **App Passwords** in your Google account settings (or go to https://myaccount.google.com/apppasswords).
4. Create an app password:
   - App name: `Muse Nails website`
   - Click **Create**.
   - Google shows you a 16-character password. **Copy it** (no spaces).
5. Back in Vercel → your project → **Settings → Environment Variables**:
   - Find `GMAIL_APP_PASSWORD` and paste the 16-char password.
   - Make sure `GMAIL_USER` is set to `musenailsttp@gmail.com`.
6. **Redeploy** the project (Vercel → Deployments → click the ⋯ on the latest → Redeploy). Env var changes need a redeploy.

Test it: make a test booking on the site. You should get an email at `musenailsttp@gmail.com` within a minute.

---

## Step 6 — Connect musenailsttp.com (5 min)

1. Open GoDaddy → your domain `musenailsttp.com` → **Manage DNS**.
2. Add these DNS records:

   | Type | Name | Value | TTL |
   |---|---|---|---|
   | A | `@` | `76.76.21.21` | Default |
   | CNAME | `www` | `cname.vercel-dns.com` | Default |

3. In Vercel → your project → **Settings → Domains**:
   - Click **Add**.
   - Enter `musenailsttp.com`.
   - Click **Add**.
   - Also add `www.musenailsttp.com` and choose "Redirect to musenailsttp.com".

4. Go back to **Settings → Environment Variables** and update:
   - `NEXTAUTH_URL` → `https://musenailsttp.com`
   - `NEXT_PUBLIC_SITE_URL` → `https://musenailsttp.com`

5. Redeploy one more time.

DNS propagation usually takes 5–30 minutes. Once live, Vercel issues the SSL certificate automatically — your site is at https://musenailsttp.com with the green padlock.

---

## Step 7 — Log in to admin and change your password (2 min)

1. Go to **https://musenailsttp.com/admin/login**.
2. Sign in with `ADMIN_EMAIL` and `ADMIN_INITIAL_PASSWORD` from your env vars.
3. Immediately change the password — there's no UI for this in phase 1. To change it, run locally:
   ```bash
   bunx bcryptjs "YourNewStrongPassword" 10
   # outputs something like: $2a$10$abcdef...
   ```
   Then run a one-off SQL in Supabase → SQL Editor:
   ```sql
   UPDATE "AdminUser"
   SET "passwordHash" = '$2a$10$abcdef...'  -- paste the bcrypt hash above
   WHERE email = 'musenailsttp@gmail.com';
   ```

   (A "Change password" screen on the admin is on the phase 2 list.)

---

## Verifying it all works

Run through this checklist:

- [ ] https://musenailsttp.com loads with the Muse Nails TTP homepage
- [ ] Click **Book Now** → the 3-step booking widget appears
- [ ] Pick a service → date → time → fill in details → submit
- [ ] You get an email at musenailsttp@gmail.com (the alert)
- [ ] The client email arrives at the address you used
- [ ] Go to /admin/login → sign in → see the dashboard
- [ ] The booking you just made appears under "Today's schedule" or on /admin/bookings
- [ ] Click "Confirm" on the booking — status changes to CONFIRMED
- [ ] On your phone, the site is responsive and the booking widget works

---

## What's intentionally NOT in phase 1

These are deliberately deferred — say the word when you want them:

- **Online payments / deposits** — Stripe integration, card hold for no-shows
- **Email/SMS reminders** — automatic 24h-before reminders
- **Self-serve cancellation/reschedule** — clients cancel via tokenized link
- **Admin password change UI** — currently SQL-only
- **Service / hours editing UI** — currently via `prisma/seed.ts` + re-seed
- **Multiple staff calendars** — currently the salon is treated as one resource
- **Client history & loyalty** — database is structured for it, but no UI yet

---

## Troubleshooting

**Build fails on Vercel with "Prisma can't reach database"** — make sure `DIRECT_URL` (not `DATABASE_URL`) is the direct connection, and that you've whitelisted all IPs in Supabase (Settings → Database → Network restrictions → allow all for now).

**Booking form returns 500** — check Vercel logs (Functions tab). Most common cause: migrations didn't run. SSH-like fix: from your local clone run `bunx prisma migrate deploy` with the same env vars.

**Emails not sending** — check Vercel logs for `[email] Owner alert failed:`. Most common: wrong App Password, or 2-Step Verification not enabled on the Gmail account.

**Custom domain shows "Vercel is verifying"** — DNS hasn't propagated. Wait 15 min, then retry. GoDaddy can be slow to publish records.

**Admin login "Invalid credentials"** — run `bun run db:seed` again. The seed is idempotent — it won't duplicate rows, but it will create the admin user if missing.

---

## Need help?

Just message me back in this chat. I can:
- Walk through any step in real time
- Run the seed against your Supabase (you'd share the connection string temporarily — change the password after)
- Add any of the phase 2 features above
