# SessionPilot OPS

Restaurant operations management platform. SvelteKit + Supabase (Postgres, Auth, Storage, Realtime) + Gemini.

This is a **shareable, ready-to-run copy** of the project — `.env` already has working credentials, and `CREDENTIALS.md` / `LOGINS.md` document everything in one place. See those two files before sharing this folder any further.

## Setup

1. **Install dependencies**
   ```sh
   npm install
   ```

2. **Apply the database migrations.** This project's Supabase project already has all of these applied — but if you're pointing `.env` at a *different* Supabase project, open the SQL Editor and run every file in `supabase/migrations/` **in order**:

   ```
   0001_schema.sql                        0010_chat.sql
   0002_rls_policies.sql                  0011_chat_conversations.sql
   0003_storage.sql                       0012_fix_chat_rls.sql
   0004_roles_scheduling_training.sql     0013_task_subtasks.sql
   0005_rls_roles_scheduling_training.sql 0014_platform_admin.sql
   0006_payroll_kiosk_comms.sql           0015_chat_read_receipts.sql
   0007_announcements_feed.sql            0016_hours_and_holidays.sql
   0008_avatars_bucket.sql                0017_branding_assets.sql
   0009_announcement_photos.sql
   ```

   There's no Supabase CLI migration pipeline wired up — paste-and-run is the workflow this project uses.

3. **`.env` is already filled in.** See `CREDENTIALS.md` for what each key does and where to rotate it if needed. `.env.example` documents the shape if you're pointing at a fresh Supabase project instead.

4. **Run it**
   ```sh
   npm run dev
   ```

5. **(Optional) Seed demo data** — two fully independent demo restaurants, with staff, schedules, tasks, announcements, and chat already populated:
   ```sh
   npm run seed              # "Rooh"
   npm run seed:little-asia  # "Little Asia"
   ```
   Both scripts are safe to re-run — every step checks whether it already happened before inserting anything. Login details end up in `LOGINS.md`.

### First login

- **Use a seeded account** — see `LOGINS.md` for every login across both demo restaurants.
- **Or start fresh** — go to `/signup` to create your own restaurant (creates the restaurant and its owner account in one step), then use **Employees → Invite Employee** to bring on managers/staff.

## What's in here

A working restaurant-ops platform covering:

- **Dashboard** — role-aware (manager view vs. employee "my day" view), AI-generated 7-day operations briefing (Gemini)
- **Checklists & Routines** — recurring vs. one-time checklists, tabbed view (Today / Recurring / Upcoming / Completed / Browse) with search
- **Tasks** — with real subtasks (nested, independent status/assignment)
- **SOPs**, **Training (LMS)** — video-lesson courses tied to job roles via Responsibilities
- **Food Safety** temperature logging, **Inventory & Waste** tracking
- **Attendance** — manual clock in/out, plus a public **kiosk** link (`/kiosk/<token>`) per branch where staff clock in with a PIN, no login required
- **Payroll & Hours** — SEK-formatted, CSV export, fair-rotation auto-assign for shift gaps
- **Shift Planner** — month calendar with green/red staffing dots and today-marker, day view with hour-by-hour coverage, **Copy Schedule** (duplicate a day forward, single or repeating weekly/daily), **operating hours** and **holidays** (closed / half-day / custom hours) shown right on the calendar
- **Roles & Responsibilities** — job roles bundle checklists/tasks/courses
- **Restaurants & Branches** — org chart (auto-derived from role + branch), per-branch operating hours, holidays
- **Employees** — pay rate, kiosk PIN, documents, job role assignment
- **Announcements** — Twitter-style feed: photos, likes, threaded comments, urgent posts pop up to every employee automatically
- **Team Chat** — Team-wide channel, 1:1 DMs, auto-synced **shift groups** (everyone scheduled that day), live via Supabase Realtime, unread indicators in the sidebar and main nav
- **Platform Overview** (`/platform`) — read-only cross-restaurant oversight for platform admins (currently: Aman)
- **Incidents** reporting, **HR documents**

Not built (left as future work): MFA/biometric/QR login, full AI risk/compliance assistant, HR letter generation beyond documents, offline mode, POS/accounting/IoT integrations, a real signature pad, uploaded course video files.

## Demo restaurants

Two independent, fully-isolated tenants (real multi-tenancy — RLS-enforced, not just a UI filter):

- **Rooh** — existing restaurant, owned by a real account (Aman)
- **Little Asia** — fully seeded second restaurant (owner Mei Chen + 7 staff), used to demonstrate multi-tenant isolation and the Platform Overview

Full login list, roles, and kiosk PINs: `LOGINS.md`.

## Architecture

- **Frontend**: SvelteKit (TypeScript), server-rendered with form actions for all mutations. No separate API layer.
- **Backend**: Supabase Postgres directly from SvelteKit server code via `@supabase/ssr` (cookie-based session, RLS-enforced). A service-role client (`src/lib/server/supabaseAdmin.ts`) is used only where RLS must be bypassed (inviting users, a couple of admin writes) — never exposed to the client bundle.
- **Multi-tenancy**: enforced by Postgres RLS, not application code — every table's policies scope rows to the caller's `restaurant_id`/`branch_id`. A small `is_platform_admin()` bypass (migration `0014`) grants read-only cross-tenant visibility to specific accounts.
- **Real-time chat**: Supabase Realtime (`postgres_changes`) powers live message delivery and unread indicators; a slow background poll covers dropped connections.
- **AI**: `src/routes/api/ai-summary/+server.ts` aggregates the last 7 days of operational data and asks Gemini (`gemini-2.5-flash`) for a plain-language summary.
- **Branding**: logos/splash image live in `static/branding/` (bundled with the app) and are also mirrored to a public Supabase Storage bucket (`branding`).
- **Design system**: `src/lib/styles/tokens.css` — shared color/type/spacing/motion tokens and component classes (`.btn`, `.card`, `.field`, `.badge`, etc).
- **Responsive layout**: sidebar nav ≥768px, bottom tab bar + slide-in drawer below that.
- **Currency**: SEK throughout (`src/lib/currency.ts`).

## Seed scripts

- `scripts/seed.mjs` — Rooh: demo staff, avatars, job roles + weekly shift roster, routines with run history, tasks + subtasks, announcements with reactions/comments.
- `scripts/seed-little-asia.mjs` — same depth, second independent restaurant.

Both read `.env` directly (no separate config) and are idempotent.

## Deployment

`@sveltejs/adapter-auto` picks an adapter based on your deployment target at build time. For a specific platform (Vercel, Netlify, Node, etc.), swap in the matching adapter per the [SvelteKit adapter docs](https://svelte.dev/docs/kit/adapters).

## Verification

`npm run check` and `npm run build` both pass clean as of this snapshot.
