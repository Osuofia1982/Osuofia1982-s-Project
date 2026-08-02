# Booking Ledger

A self-hosted meeting-slot booking app — publish slots, share one link, let people book themselves,
manage everything from an admin dashboard. Built with **Next.js 14 (App Router)** and **Supabase**
(Postgres + Auth + Realtime).

No Calendly, no Microsoft Bookings — you own the data and the code.

---

## 1. Architecture

```
Next.js (Vercel)  ──────────────►  Supabase
 ├─ / (landing)                     ├─ Postgres: campaigns, slots, bookings
 ├─ /book (public, realtime)        ├─ Row Level Security policies
 ├─ /admin/login (Supabase Auth)    ├─ Trigger: atomic overbooking guard
 ├─ /admin/dashboard (protected)    ├─ Auth: email/password admin user
 └─ /api/bookings (POST)            └─ Realtime: broadcasts new bookings
```

- **Frontend/backend**: Next.js App Router, Server Components for the landing page, Client
  Components + a route handler (`/api/bookings`) for booking + realtime updates.
- **Database**: Supabase Postgres. Three tables — `campaigns`, `slots`, `bookings` — plus a
  `public_slots` view that exposes availability without leaking anyone's name/email/phone.
- **Double-booking prevention**: a `BEFORE INSERT` trigger locks the slot row (`FOR UPDATE`)
  and re-checks capacity inside the same transaction, so concurrent booking attempts are
  serialized at the database level — not just checked-then-hoped-for in application code.
- **Auth**: Supabase Auth handles the admin login. There's no public sign-up; you create the
  admin account yourself (step 3 below). Middleware (`middleware.ts`) protects everything under
  `/admin/dashboard`.
- **Realtime**: the public booking page subscribes to the `bookings` table so slots gray out for
  everyone the moment someone else books, without polling.

---

## 2. Local setup

```bash
npm install
cp .env.example .env.local   # fill in your Supabase URL + anon key (step 3)
npm run dev
```

Visit `http://localhost:3000`.

---

## 3. Supabase setup

1. Create a project at [supabase.com](https://supabase.com) (free tier is enough to start).
2. Go to **SQL Editor** → paste the contents of `supabase/schema.sql` → **Run**.
   This creates the tables, the overbooking-prevention trigger, RLS policies, the public view,
   and a starter campaign row.
3. Go to **Authentication → Users → Add user** → create yourself an admin account with an email
   and password. This is the only account that can sign in at `/admin/login`. Add more admin
   users the same way any time.
4. Go to **Settings → API** and copy the **Project URL** and **anon public key** into
   `.env.local` (locally) and into your hosting provider's environment variables (step 4).
5. Realtime: the schema script adds `bookings` to the `supabase_realtime` publication for you.
   If you ever recreate the table manually, re-run that block (see bottom of `schema.sql`).

---

## 4. Deploying (Vercel)

1. Push this repo to GitHub (or GitLab/Bitbucket).
2. Go to [vercel.com/new](https://vercel.com/new) → import the repo.
3. Add environment variables in the Vercel project settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Deploy. Vercel auto-detects Next.js — no build config needed.
5. Share the deployed `/book` URL with invitees, and use `/admin/dashboard` yourself.

Any host that runs Next.js works the same way (Netlify, Railway, your own server via
`npm run build && npm run start`) — the only requirement is the two environment variables above.

---

## 5. Using it

- **Admin** (`/admin/dashboard`): set the campaign title/description, add slots one at a time or
  use "quick-fill 12 half-hour slots," open bookings when you're ready to share the link, watch
  bookings arrive, search/filter, mark attendance, export CSV, print, or delete entries.
- **Public** (`/book`): invitees see only open slots, pick one, fill in their details, and the
  slot becomes unavailable to everyone else instantly.

---

## 6. API

### `POST /api/bookings`

Creates a booking. Used by the public booking page; you can also call it directly.

**Request body**
```json
{
  "slot_id": "uuid",
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "phone": "+234...",        // optional
  "company": "Analytical Engines Ltd", // optional
  "reason": "Wholesale order discussion" // optional
}
```

**Responses**
- `201` → `{ "booking": { ...row } }`
- `400` → `{ "error": "..." }` — missing/invalid name or email
- `403` → `{ "error": "Bookings are closed for this meeting" }`
- `404` → `{ "error": "Slot not found" }`
- `409` → `{ "error": "Sorry — that slot was just taken. Please choose another." }` — the
  database trigger rejected the insert because the slot filled up between page-load and submit

All other reads/writes (creating slots, editing the campaign, viewing bookings, exporting)
happen directly from the admin dashboard via the Supabase client, protected by RLS + your
authenticated session — there's no separate admin API surface to maintain.

---

## 7. Security notes

- **RLS is the real security boundary**, not the UI: anonymous visitors can only `SELECT` from
  `campaigns`/`slots`/`public_slots` and `INSERT` into `bookings`. They cannot read other
  people's booking details, and cannot write to `campaigns` or `slots` at all — see
  `supabase/schema.sql`.
- **Overbooking** is prevented in the database (row lock + trigger), so it holds even if two
  requests hit different serverless instances at the same time.
- **SQL injection**: not applicable in the traditional sense — all queries go through the
  Supabase client/PostgREST, which parameterizes everything.
- **Rate limiting / CSRF**: Vercel provides basic abuse protection at the edge. For stricter
  control, add a rate limiter (e.g. Upstash Ratelimit) inside `/api/bookings`.
- Rotate the admin password from **Settings → Change admin password** inside the dashboard,
  or from the Supabase Authentication panel.

---

## 8. Suggested next enhancements

- **Email notifications**: add a Supabase Edge Function (or a Vercel route + Resend/Postmark)
  triggered on `INSERT` into `bookings` to email you and the invitee a confirmation.
- **Calendar integration**: generate an `.ics` file on confirmation, or sync to Google Calendar
  via its API.
- **SMS reminders**: Twilio, triggered by a scheduled Supabase Edge Function the day before.
- **QR code**: generate one client-side (e.g. the `qrcode` npm package) for the `/book` link.
- **Dark mode**: add a `dark:` variant set to the Tailwind config and a theme toggle.
- **Waiting list**: a `waitlist` table + a trigger that promotes the next person when a booking
  is deleted.
- **Multiple campaigns**: the schema already supports many `campaigns` rows — the UI currently
  shows the earliest one; add a campaign picker to manage several at once.
