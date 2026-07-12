# About SessionPilot OPS

SessionPilot OPS is a restaurant operations platform: one place for a restaurant (or a group of restaurants) to run daily checklists, staffing, food safety, communication, and payroll — instead of spreading that across paper, spreadsheets, and group chats.

It's built as a genuine multi-tenant SaaS: every restaurant's data is isolated at the database level (Postgres Row-Level Security), not just filtered in the UI. Two independent demo restaurants ("Rooh" and "Little Asia") run side by side in the same database to prove that isolation actually holds.

## Features

### Dashboard
- Role-aware: managers/owners see restaurant-wide stats (open tasks, who's on shift, food-safety alerts, low stock, AI briefing); employees see a personal "My Day" view (their tasks, their checklist runs, their courses in progress)
- AI-generated 7-day operations briefing (Gemini) — summarizes tasks, checklists, temperature logs, and waste into a short plain-language recap, risks first
- Live panels for announcements and open incidents

### Announcements
- Twitter-style feed: a compose box (title + optional body + optional photo), not a form buried in a modal
- Likes and threaded comments (one level of replies) on every post
- **Urgent** posts pin to the top and pop up as a dismissible modal for every employee the moment they open the app — dismissal is remembered per-browser, and the author never sees their own popup
- Managers can pin/unpin and delete; anyone can react and comment

### Team Chat
- **Team channel** — one shared, always-present channel per restaurant
- **Direct messages** — 1:1 with any teammate; re-opening a DM with the same person reuses the existing conversation instead of creating duplicates
- **Shift groups** — pick a branch + date and it auto-creates a group chat containing everyone scheduled to work that day, re-syncing membership (adding anyone newly scheduled) each time it's reopened
- Real-time delivery via Supabase Realtime, with a slow background poll as a fallback if the realtime connection drops
- Unread indicators: a dot on individual conversations, and a dot on the main "Team Chat" nav item (desktop sidebar and mobile bottom bar) so unread messages are visible from anywhere in the app
- Photo attachments; managers can delete anyone's message, everyone can delete their own

### Checklists & Routines
- Two kinds of checklist: **recurring routines** (opening/closing procedures, tied to a branch with a weekday pattern and due time) and **one-time** checklists
- Item types: yes/no, pass/fail, number, temperature, text, image, video, signature (typed name stand-in)
- Tabbed view — Overdue+Due Today, Recurring (upcoming), Other Upcoming, Completed (capped, with a total count), and Browse (all checklist definitions by branch) — with a search bar filtering by checklist title or assignee
- "Generate runs" for a date range on recurring checklists, deduped against already-generated dates

### Tasks
- One-off and recurring work items: priority, deadline, category, assignee, photo evidence
- **Subtasks** — a task can have nested subtasks, each with its own assignee and status, shown inline with a progress badge ("2/4 subtasks") and a lightweight inline add-subtask form

### SOPs
- Title, description, file attachments (images/video/PDF), version number
- Employees acknowledge an SOP; managers see who has and hasn't

### Food Safety
- Temperature logs by area (freezer/fridge/cooked food/oil), auto-flagged critical if out of range
- Recent readings list with a critical/normal badge

### Inventory & Waste
- Stock tracking by category (ingredient/packaging/consumable/chemical) with min-stock thresholds, supplier, batch number, expiry date
- Stock adjustments (purchase/use/waste/adjust) logged as transactions
- Waste logging with reason, weight, cost, and photo

### Attendance & Kiosk
- Manual clock in/out from inside the app
- **Kiosk mode** — a public link per branch (`/kiosk/<token>`, no login) where staff clock in/out by typing their personal PIN on a tablet-friendly number pad; automatically flags late arrivals against that day's scheduled shift

### Payroll & Hours
- Worked hours, overtime (past 8h/day), late arrivals, and estimated pay per employee — filterable by period (this/last week/month) and branch
- Currency: SEK throughout
- CSV export for handoff to payroll processing
- Employees see their own hours/earnings; managers see everyone's

### Shift Planner
- Month calendar per branch: green/red dots per day showing how many required role-slots are filled vs. still open, plus a red-circle marker on today's date
- Holidays and closed weekdays show directly on the calendar (badge + red tint)
- Day view: role requirements with fill status, hour-by-hour staffing coverage strip (which hours have nobody scheduled), manual or fair-rotation auto-assign (ranks candidates by fewest hours already scheduled that week, excluding anyone on leave or already booked)
- **Copy Schedule** — duplicate a day's role requirements and assigned shifts forward to another date, once or repeating (weekly or daily), skipping anything already there
- Leave requests with manager approval

### Roles & Responsibilities
- **Job roles** (Line Cook, Server, etc. — distinct from the owner/manager/employee permission level) bundle **responsibilities**, and each responsibility links checklists, reusable task templates, and training courses
- Assigning an employee a job role is what surfaces their bundled courses under Training

### Training (LMS)
- Courses = title + ordered video lessons (YouTube/Vimeo/direct URL)
- Per-lesson completion tracking with a progress bar; "My Courses" is computed live from the employee's job roles

### Employees
- Personal info, employment status, documents (contracts, certificates, ID) with signed-URL access
- Pay rate and kiosk PIN management, generated employee ID
- Job role assignment

### Restaurants & Branches
- **Org chart** — an actual tree diagram (Owner → Ops Managers → per-branch Manager → Supervisor → Employees), derived automatically from role + branch assignment, no manual "who reports to whom" data entry needed
- **Operating hours** — per-branch weekly schedule (open/close time or closed, per day of week)
- **Holidays** — closed all day, half day, or custom hours, scoped to one branch or the whole restaurant; shows up automatically in the Shift Planner
- Branch areas (kitchen/storage/dining/bar) and the kiosk clock-in link per branch

### Platform Overview
- Read-only, cross-restaurant view for platform admins (a flag set on specific accounts, independent of their restaurant role) — every restaurant's branch count, employee count, and open/overdue tasks in one list
- Enforced by database policy, not just a UI gate: platform admins can *see* every restaurant's data but can't edit another tenant's records

### Incidents
- Employees report incidents, near-misses, customer complaints, equipment failures, or food contamination, with a photo
- Supervisors and above triage, assign, and resolve

### Branding
- Full visual identity: real logo (light/dark variants) in the header, kiosk footer, and browser favicon
- Branded split-screen login with a splash image
- Assets live bundled with the app (`static/branding/`) and are also mirrored to Supabase Storage

## What's not built

MFA/biometric/QR login, a full AI risk-and-compliance assistant (only the dashboard briefing exists), HR letter generation beyond document storage, offline mode, POS/accounting/IoT integrations, a real signature pad (typed name stand-in today), uploaded course video files (URL-only), and automatic removal of people from a shift group if their shift is later cancelled (additive sync only).

## How multi-tenancy actually works

Every table that holds restaurant data has a Postgres Row-Level Security policy scoping rows to the caller's `restaurant_id` or `branch_id` — enforced by the database itself, not by application code remembering to filter correctly. Most page loads run a plain `select('*')` and rely on RLS to return only what that user is allowed to see. The one deliberate exception is the platform-admin read-only bypass (`is_platform_admin()`), which is itself a database policy, not a client-side check.
