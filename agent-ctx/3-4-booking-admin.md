# Task 3-4 — Booking widget + Admin area

**Agent:** Fullstack build agent
**Task ID:** 3-4
**Status:** Complete — code written; `bunx tsc --noEmit` clean for all task files
**Date:** 2025-12-13

## Summary

Replaced the static Contact form on the public site with a three-step
self-service booking widget (Service → Date & time → Your details →
Confirmation), and built the entire admin area under `/admin` (login,
dashboard, bookings, services, hours).

## Files created

| Path                                            | Purpose                                                       |
|-------------------------------------------------|---------------------------------------------------------------|
| `src/components/admin/session-provider.tsx`     | Client wrapper around `next-auth` SessionProvider             |
| `src/components/admin/top-bar.tsx`              | Admin top bar (brand, nav, View site, Sign out)               |
| `src/components/admin/status-badge.tsx`         | Reusable status badge with brand-tinted colours               |
| `src/components/admin/booking-actions.tsx`      | Client dropdown that PATCH/DELETEs a booking via `/api/booking/[id]` |
| `src/components/admin/bookings-table.tsx`       | Client bookings table with status filter + name/email search  |
| `src/app/admin/layout.tsx`                      | Admin layout — SessionProvider + AdminTopBar                  |
| `src/app/admin/login/page.tsx`                  | Centre-card login screen using `signIn("credentials")`        |
| `src/app/admin/page.tsx`                        | Dashboard — today/week counts, pending/confirmed, today schedule |
| `src/app/admin/bookings/page.tsx`               | Bookings list — server fetch + `<BookingsTable>`              |
| `src/app/admin/services/page.tsx`               | Read-only services table with seed note                       |
| `src/app/admin/hours/page.tsx`                  | Read-only weekly hours with seed note                         |

## Files modified

| Path                                | Change                                                |
|-------------------------------------|-------------------------------------------------------|
| `src/components/site/contact.tsx`   | Replaced single-step form with 3-step booking widget  |
| `src/app/page.tsx`                  | No code change — `<Contact />` still rendered         |

## Admin page summaries

- **`/admin/login`** — Cream background, centred card with leafy accents.
  Email + password, signs in via `signIn("credentials", { redirect: false })`
  and pushes to `/admin` on success. Shows error on failure. Note about
  `bun run db:seed`.
- **`/admin`** — Dashboard. Four stat cards (today / this week / pending /
  confirmed), Today's schedule list (Adelaide local time, sorted by start,
  with status badges), Quick links panel, and a "heads up" reminder about
  confirming pending bookings.
- **`/admin/bookings`** — Table of the next 100 bookings with date, time,
  client, service, status badge, and a per-row action dropdown
  (Confirm / Cancel / Mark completed / Mark no-show / Delete). Filter
  chips by status with counts, and a client-side search box for name/email.
  Actions call `/api/booking/[id]` and `router.refresh()`.
- **`/admin/services`** — Read-only list of services with name, description,
  slug, duration, price (AUD), and active/hidden badge. Note about
  `prisma/seed.ts` for edits.
- **`/admin/hours`** — Seven day-of-week rows showing open/close times in
  12-hour format with open/closed badge. Same seed note as services.

## Auth model

- `AdminSessionProvider` (client) wraps `SessionProvider` so the session
  is hydrated on the client for `signIn`/`signOut`/`usePathname`.
- `src/app/admin/layout.tsx` is a server component that calls
  `getServerSession(authOptions)` once and passes the session down. The
  top bar renders nav links + Sign out only when authenticated.
- Each protected admin page (`/admin`, `/admin/bookings`, `/admin/services`,
  `/admin/hours`) does its own `getServerSession` check and
  `redirect("/admin/login")` if no session — defence in depth so direct
  URL hits are also protected.

## Booking widget details

- Section `id="contact"` preserved — existing nav anchor still works.
- **Step 1**: fetches `/api/services` on mount, renders a 2-col grid of
  service cards (nude bg, leafy top accent, hover lift, check icon on
  selected). AUD price via `Intl.NumberFormat("en-AU", currency: "AUD")`.
- **Step 2**: inline `react-day-picker` Calendar (existing UI primitive)
  styled with brand tokens. Disabled: past dates, Mondays, >60 days out.
  On date select, fetches `/api/slots?service=<slug>&date=<yyyy-MM-dd>`.
  Slots rendered as a 3/4-col button grid; unavailable slots greyed +
  struck-through + disabled. Available slots are leafy; selected is
  filled leaf. Loading state shown.
- **Step 3**: name (req), email (req + regex), phone (opt), message (opt
  textarea), marketingConsent checkbox with Australian Privacy Act
  phrasing. Validation with sonner toasts on errors. POSTs to
  `/api/booking` with the schema the route expects.
- **Confirmation**: large leafy circle check icon, "Your request is in",
  summary of service + date + time, "We'll email you within 24 hours to
  confirm." and a "Book another" button that resets the flow.
- Step indicator (1 · 2 · 3) at the top of the form card; hidden on the
  confirmation screen. AnimatePresence for smooth step transitions.
- Right column contact details kept; the "online booking coming soon"
  card updated to "Online booking is live — pick a time above."

## Type check

`bunx tsc --noEmit` reports four errors, all pre-existing and outside the
scope of this task:

1. `examples/websocket/frontend.tsx` — missing `socket.io-client` types
   (example code, not part of the app).
2. `examples/websocket/server.ts` — missing `socket.io` types (example).
3. `skills/image-edit/scripts/image-edit.ts` — SDK type mismatch (skill
   helper, not part of the app).
4. `src/components/site/about.tsx(134,29)` — pre-existing union-type
   narrowing issue on the `HOURS` const (only Monday has `closed: true`).
   This file is not in scope for Task 3-4.

No type errors were introduced by any of the new or modified files.

## Lint

`bunx eslint src/components/admin src/components/site/contact.tsx src/app/admin`
is clean (no errors, no warnings). The full `bun run lint` shows ~3,800
warnings and ~100 errors, all from build artifacts under
`.zcode-site/stage/.next/...` (bundled JS) — pre-existing, unrelated to
this task.

## Assumptions

1. **Single admin layout** — The task brief says "Admin layout
   (`src/app/admin/layout.tsx`)" with a top bar. I implemented a single
   layout that conditionally renders nav links + Sign out based on the
   server session. The login page therefore shows a minimal top bar
   (brand + View site) without nav/Sign out — this gives the login page
   context without exposing actions the user can't yet use.
2. **Read-only Services & Hours** — Chose the simpler "read-only with
   seed note" path explicitly allowed by the brief for phase 1.
3. **"This week" definition** — Interpreted as "today plus the next 6
   days" (rolling 7-day window) for the dashboard stat. Reasonable for a
   small salon admin.
4. **Today's schedule filter** — Computed via `formatAdelaideDate()` on
   `startAt`. Lookback 1 day / look-ahead 8 days window ensures all of
   today's bookings (in Adelaide time) are captured regardless of the
   server's timezone.
5. **`DIRECT_URL` env var** — The Prisma schema requires both
   `DATABASE_URL` and `DIRECT_URL`. The current `.env` only sets
   `DATABASE_URL` (and the value looks SQLite-shaped while the schema
   declares `provider = "postgresql"`). I did not touch the schema or
   `.env` per the task constraints; the parent agent will need to
   provision a PostgreSQL database and set both env vars before the
   admin pages can serve real data.
6. **No emoji** — Confirmed throughout. Australian English spelling
   used ("colour", "Cancel", "Mark completed", etc.).
