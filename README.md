# BeautySupply Hub

An automated B2B directory that helps new beauty brands, salons, estheticians, makeup artists, and small beauty
retailers find reliable low-MOQ private-label and wholesale skincare/haircare suppliers.

> Find beauty manufacturers that accept small orders, compare their requirements, and launch your brand with less
> guesswork.

This repository is a working MVP, not a mockup: every flow described below — supplier onboarding, buyer sourcing
requests, the matching engine, the admin-approved research queue, outreach campaigns, content drafts, referrals,
and scheduled automation — is implemented against a real database and is exercisable end to end.

## Tech stack and why

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 14 (App Router, TypeScript) | Server-rendered pages + API routes in one deployable app, no separate backend to host. |
| Database | SQLite via [Drizzle ORM](https://orm.drizzle.team) + `better-sqlite3` | Free, zero-setup, file-based — no database to provision for the MVP. **Moving to Postgres is a schema rewrite plus a data migration, not a config change — see [Moving to Postgres](#moving-to-postgres).** |
| Auth | NextAuth v4 (Credentials provider, JWT sessions) | No paid auth provider required; role-based access (`buyer` / `supplier` / `admin`) baked into the session. |
| Styling | Tailwind CSS | Fast to build a consistent, warm-neutral / charcoal / accent design system without a component library dependency. |
| Email | Pluggable provider (`src/lib/email/provider.ts`) | Defaults to console-logging (fully functional demo without any account); swaps to [Resend](https://resend.com) (free tier) when `EMAIL_API_KEY` is set. |
| Payments | Pluggable provider (`src/lib/payments/provider.ts`) | Defaults to a clearly-labeled test-mode charge (no card data ever stored); swap in Stripe later by extending one file. |
| AI-assisted research | Anthropic Messages API (optional) | Used only for the admin-initiated, single-page research workflow — extracts structured fields from a supplier's own public page text, never invents data, and always requires admin approval before anything publishes. |

**Why Drizzle instead of Prisma:** Prisma's `generate` step needs to download a query-engine binary from
`binaries.prisma.sh` at install time. In sandboxed/restricted-network environments (including the one this was
built in) that domain isn't reachable, which breaks `npm install` entirely. Drizzle + `better-sqlite3` has no such
external binary fetch — everything comes from the npm registry — so the project installs and runs anywhere. If your
environment has open network access and you prefer Prisma, the schema in `src/db/schema.ts` is straightforward to
port.

## Getting started

```bash
npm install
cp .env.example .env
# fill in SESSION_SECRET at minimum (openssl rand -base64 32), then:
npm run db:push     # create the SQLite schema
npm run db:seed     # create an admin user + baseline taxonomy + a few clearly-labeled demo suppliers
npm run dev          # http://localhost:3000
```

The seed script creates an admin account and prints its password **once**. There is no default password: set
`ADMIN_PASSWORD` (minimum 12 characters) or let the seed generate a random one and copy it from the output.
Change it afterwards at `/account/password`.

To load the 17 researched real suppliers instead of the demo data:

```bash
npm run db:seed:real -- --replace-demo   # imports real suppliers, archives the demo ones
```

### Running automation jobs locally

```bash
npm run jobs:run                     # run every scheduled job once
npm run jobs:run weekly_newsletter_draft   # run just one
```

## What's real vs. what's intentionally a placeholder

Everything in the spec is implemented as a real, working flow against the database. A few things are deliberately
left as clean extension points rather than faked integrations, per the "don't fabricate integrations" instruction:

- **File uploads.** Supplier logos, cover images, and catalogues accept a hosted URL (Google Drive, Dropbox, etc.)
  rather than a direct upload widget, because wiring real object storage requires a bucket you'd need to provision
  and pay for. `STORAGE_BUCKET` is reserved in `.env.example` for that future integration.
- **WhatsApp broadcast.** Buyer/supplier WhatsApp links work today; a WhatsApp Business API broadcast integration is
  reserved behind `WHATSAPP_API_KEY` for later.
- **Analytics.** `ANALYTICS_ID` is reserved for whichever analytics provider you choose; no snippet is injected yet.
- **Payments.** Runs in test mode (charges recorded and marked paid instantly, clearly flagged `testMode: true`)
  until `PAYMENT_SECRET_KEY` is set and `src/lib/payments/provider.ts` is extended to call a real processor.
- **Scheduled jobs need an external trigger.** This MVP doesn't run its own long-lived cron process (Next.js apps
  are typically deployed serverless). `npm run jobs:run` runs everything once; `POST /api/cron/run` (protected by
  `CRON_SECRET`) does the same over HTTP for a host-based scheduler. See "Scheduling automation" below.
- **On-demand research fetches one URL at a time**, respects `robots.txt`, and never publishes automatically — see
  "Supplier research workflow" below. There is no background crawler, by design (see spec).

Nothing else is stubbed: supplier CRUD, the matching engine, claims, buyer requests, CSV outreach import with
real sends, content/SEO draft generation from live data, referrals, audit logging, and the admin dashboard all run
against the actual database.

## Architecture tour

```
src/
  app/                    Next.js App Router pages + API routes
    (public pages)        /, /suppliers, /suppliers/[slug], /categories/[slug], /countries/[code],
                           /how-it-works, /for-buyers, /for-suppliers, /pricing, /about, /contact,
                           /privacy, /terms, /claim, /claim/[slug], /sourcing-request, /unsubscribe
    auth/                 /auth/signin, /auth/signup
    buyer/dashboard/      Buyer's own requests, matches, saved suppliers
    supplier/             Onboarding wizard, dashboard, profile edit, leads
    admin/                Full admin dashboard (see below)
    api/                  Route handlers backing every form/action
  components/             Shared UI + client-side forms
  db/
    schema.ts             Drizzle schema — the single source of truth for the data model
    client.ts             SQLite connection (WAL mode, foreign keys on)
  lib/
    auth.ts, session.ts   NextAuth config + server-side session/role helpers
    constants.ts          Status/role/type string unions shared by DB, validation, and UI
    matching.ts           Explainable weighted matching engine (configurable weights)
    completeness.ts       Profile completeness scoring (shared by onboarding, edit, matching)
    research.ts           On-demand fetch + (optional AI) extraction for the research queue
    content.ts            Draft generators for category/country/spotlight/newsletter/social content
    outreach.ts            CSV parsing + campaign send logic for supplier acquisition
    email/, payments/     Provider abstractions (see table above)
    jobs/                 Automation job definitions + runner + registry
    validation/           Zod schemas for every form
    notify.ts, audit.ts, rateLimit.ts   Cross-cutting concerns
scripts/
  seed.ts                 Baseline taxonomy + admin user + demo suppliers
  run-jobs.ts              CLI runner for automation jobs
```

## The matching engine

`src/lib/matching.ts` scores every public supplier against a buyer's sourcing request using seven weighted factors
(category match 30%, keyword match 20%, country/shipping match 20%, verification status 10%, response rate 10%,
profile completeness 5%, featured status 5% by default). Every match stores its full reasoning as JSON
(`factor`, `weight`, `points`, `explanation` per factor) on the `matches` row, so **the admin can always see why a
supplier was suggested** — nothing is a black box. Weights are stored in the `settings` table and editable at
`/admin/settings` without a redeploy. The scoring is deliberately rule-based (no ML) for the MVP; the `MatchReason`
shape is designed so a future AI-assisted natural-language matcher can add reasons without changing storage or the
admin UI that renders them.

## Supplier research workflow

There is no background crawler. From `/admin/research`, an admin either:

1. **Submits one supplier URL.** The app checks that URL's `robots.txt` for a disallow rule, fetches only that one
   page, strips it to visible text, and — if `AI_API_KEY` is set — asks Claude to extract structured fields
   *strictly from that text*, with an explicit instruction not to invent anything. Certification/compliance claims
   are preserved in the supplier's exact wording and stored as an unverified claim, never as fact. Without
   `AI_API_KEY`, the raw text is still saved and an admin fills in the structured fields by hand.
2. **Queues a category/country research task** as a to-do for manual research (e.g. using Claude's own browsing
   tools outside this app), since there's no single URL to fetch.

Either way, the result lands in the `research_queue_items` table with status `researched` / `needs_review`, and an
admin must review, edit, and explicitly **Approve** it before a `suppliers` row is created (status `public_source` —
never auto-marked verified). Reject and "save for later" are both available.

## Scheduling automation

The owner is meant to spend ~1–2 hours/week reviewing what these jobs surface, not running them by hand. Options:

- **Vercel Cron** (if deploying to Vercel): add a `vercel.json` cron entry that POSTs to `/api/cron/run` with the
  `Authorization: Bearer $CRON_SECRET` header on whatever schedule you like.
- **GitHub Actions scheduled workflow**: a `schedule:` trigger that runs `curl -X POST .../api/cron/run -H
  "Authorization: Bearer ${{ secrets.CRON_SECRET }}"`.
- **Any host with cron** (a small VM, a Railway/Render cron job, etc.): run `npm run jobs:run` on an interval.

Every run is logged to `automation_jobs` with status, timing, error message, and retry count — reviewable (and
manually re-triggerable) at `/admin/automation`.

## Security & trust notes

- Passwords are hashed with bcrypt; sessions are JWT-based (no session table to manage).
- All admin routes are protected by middleware (`src/middleware.ts`) checking the session role, in addition to
  server-side `requireRole()` checks on every admin page and API route (defense in depth).
- Public forms (sourcing requests, claims, reviews/reports, newsletter, contact, supplier submission) are
  rate-limited per IP (`src/lib/rateLimit.ts`).
- An email suppression list (`suppression_entries`) is checked before every send; unsubscribing or opting out of
  outreach adds an entry automatically.
- Every admin mutation is written to `audit_logs` with actor, action, entity, and metadata.
- Verification statuses are never inferred — see `SUPPLIER_STATUS_DESCRIPTIONS` in `src/lib/constants.ts`, which is
  rendered on every supplier page so buyers know exactly what has (and hasn't) been checked.
- Demo data is flagged `isDemo: true` in the database and shown with a visible "Demo data" badge in the UI — see
  "Replacing demo data" below.

## Replacing demo data

`npm run db:seed` creates six demo suppliers so the directory isn't empty on first run. Every one of them:

- has `isDemo: true` in the database and shows a **"Demo data"** badge on its card and profile,
- uses an `example.com` website/email so nothing resolves to a real business,
- should be removed or replaced with real, researched suppliers (via `/admin/research`) before launch.

To clear them, run `npm run db:seed:real -- --replace-demo`, which imports the researched real suppliers and
**archives** the demo rows.

Do not `DELETE FROM suppliers WHERE is_demo = 1` — `content_pages.related_supplier_id`, `messages.supplier_id`
and `research_queue_items.resulting_supplier_id` all reference `suppliers.id` with no `ON DELETE` rule and
foreign keys are enforced, so the delete fails with a bare `FOREIGN KEY constraint failed` for any supplier that
has ever had a spotlight page, a logged message, or a research-queue origin. Archiving removes them from every
public surface without breaking those references.

## Moving to Postgres

The original note in `src/db/schema.ts` described this as swapping a driver. It is not. Everything below actually
breaks, and all of it is load-bearing:

| What breaks | Where | Why |
|---|---|---|
| `sql\`(unixepoch())\`` defaults | ~25 tables via `createdAt()` / `updatedAt()` | `unixepoch()` does not exist in Postgres. Needs `now()` or `extract(epoch from now())`. |
| Integer timestamps | ~30 columns, `integer(..., { mode: "timestamp" })` | `pg-core`'s `integer()` has no `mode` option. Column-type change plus a data conversion. |
| Integer booleans | `integer(..., { mode: "boolean" })` | `pg-core` requires `boolean()`; stored 0/1 must be converted. Drizzle emits `= 1` today, which compiles differently per dialect. |
| NULL ordering | `lowest_moq`, `recently_checked`, `response_rate` sorts | SQLite sorts NULLs first on ASC and last on DESC; Postgres is the exact opposite, so these sorts invert. (Now written with explicit `case when ... is null` so they survive the move.) |
| `count(*)` return type | every `sql<number>\`count(*)\`` | `node-postgres` returns bigint as a **string**, so `total === 1` is false and pluralisation breaks. Cast or coerce. |
| Negative `OFFSET` | `/suppliers?page=0` | SQLite tolerates it; Postgres raises `OFFSET must not be negative`. |
| Driver + config | `drizzle.config.ts`, `src/db/client.ts` | `dialect`, the `pragma()` calls, and the exported `rawSqlite` all go. `better-sqlite3` is synchronous; `pg` is not. |

Budget a day for this, not an afternoon, and do it before you have production data rather than after.

## Deploying

This is a standard Next.js app — any Node host works (Vercel, Railway, Render, Fly.io, a VPS).

**The app refuses to start in production with an unsafe configuration.** `src/instrumentation.ts` runs
`assertProductionConfig()` at boot and throws on: a missing, placeholder or under-32-character `SESSION_SECRET`;
a `PUBLIC_APP_URL` or `NEXTAUTH_URL` still pointing at localhost; and `EMAIL_API_KEY` set without `EMAIL_FROM`.
This is deliberate — sessions are JWT-only with no server-side store, so a weak signing secret is a full
authentication bypass, and a localhost `PUBLIC_APP_URL` ships emails whose unsubscribe links do not work.

Checklist:

1. **Database.** Either mount a persistent volume for the SQLite file (it must survive redeploys — a serverless
   filesystem does not) or do the Postgres migration above. Run `npm run db:push`, then `npm run db:seed` once.
2. **Secrets.** Set every variable in `.env.example` that applies. At minimum: `SESSION_SECRET`
   (`openssl rand -base64 32`), `NEXTAUTH_URL`, `PUBLIC_APP_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CRON_SECRET`.
3. **`TRUSTED_PROXY_HOPS`.** Set this to the number of proxies in front of the app (1 for a single load balancer,
   2 behind Cloudflare). Rate limiting reads the client IP by counting back from the *right* of
   `X-Forwarded-For`; get this wrong and either every client shares one bucket or the limits are bypassable.
4. **`MAILING_ADDRESS`.** Required before sending any supplier outreach — CAN-SPAM requires a physical postal
   address in every commercial message.
5. **Email.** Without `EMAIL_API_KEY` nothing is actually sent. Sends return `delivered: false` in that mode and
   the app no longer records those contacts as emailed, but you will have an outreach system that does nothing.
6. **Scheduler.** `vercel.json` has a daily cron entry; `.github/workflows/cron.yml` does the same from GitHub
   Actions (set `APP_URL` and `CRON_SECRET` as repo secrets). Any host with cron can run `npm run jobs:run`.

### Rate limiting does not survive horizontal scaling

`src/lib/rateLimit.ts` is an in-process `Map`. On one instance it works; on N instances the effective limit is
N times higher, and every redeploy resets it. Before scaling out, swap the store for Redis behind the same
`checkRateLimit` signature — nothing else needs to change.

## Security notes

- Passwords are bcrypt cost 12; minimum 12 characters with mixed case and a digit. Sign-in is rate limited per IP
  and per IP+account, and always runs a bcrypt comparison even when the account does not exist, so response time
  does not reveal whether an address is registered.
- Sessions are JWT with a 7-day max age. The role is re-read from the database every 5 minutes, so demoting or
  deleting a user takes effect without waiting for token expiry.
- The admin research fetcher (`src/lib/research.ts`) is SSRF-hardened: http/https only, no credentials in the URL,
  a port allow-list, DNS resolution checked against private/loopback/link-local ranges (including cloud metadata
  at 169.254.169.254), redirects followed manually so every hop is re-validated, and a 2 MB response cap.
- User-supplied links are restricted to http(s) at input (`src/lib/validation/schemas.ts`) and sanitised again at
  render (`safeExternalHref` in `src/lib/safeUrl.ts`). React does not sanitise `javascript:` hrefs, so both halves
  are required.
- Unsubscribe links are HMAC-signed. An unsigned request unsubscribes from the newsletter only; it cannot add a
  global suppression entry, because suppression also blocks transactional mail.
- Every free-text field has a length cap. Supplier CSV export escapes leading `=`, `+`, `-`, `@` so a supplier
  cannot land a formula in a spreadsheet the admin opens.

## GitHub

```bash
git remote -v   # origin https://github.com/Owaineh3/beauty-supply-hub.git
git push
```

## License

Proprietary — all rights reserved (update this if you intend to open-source any part of it).
