# DSP Construction — Labour Attendance & Staff Register (PWA)

A mobile-first, responsive Construction Labour Attendance & Staff Register Web App (PWA) built with **React + Vite + TypeScript + Tailwind CSS**, powered by **Supabase (PostgreSQL + Auth + RLS)**, and ready for **Cloudflare Pages** deployment.

## Features

- **Branding & PWA**: Bold royal blue (`#1D4ED8`) DSP Construction theme, installable home-screen icon (`icon.svg`, `icon-192.png`, `icon-512.png`), `manifest.webmanifest`, and service worker (`sw.js`).
- **Bilingual UI**: Instant English / Marathi (`मराठी`) language toggle across the app.
- **Role-Based Access Control (Owner & Worker)** enforced by Supabase RLS:
  - **Authorized Owners** (`potdaryogeshm@gmail.com` and `sumitkoulkar214@gmail.com`): automatically granted `role = 'owner'` via a database trigger on `auth.users`. Supports Google Sign-In and Email + Password.
  - **Workers**: log in with **10-digit Phone Number + 4-digit PIN** (internally mapped to `<phone>@dspconstruction.com`).
- **Owner Portal (`Labors`, `Cashbook`, `Settings`)**:
  - Pending Approvals banner with `Approve All`, `Approve`, or `Change` (e.g., to `½`, `OT`, `P+½`, `P+P`, `A`).
  - Add/Edit/Delete workers, monthly/daily wage config, OT rate, and Worker PIN login management.
  - Monthly worker register with 4 summary cards, month switcher, quick-tap `P / A / OT / Off` buttons, `Mark Present` bottom sheet with legend grid, and quick Advance `+` entry.
  - Auto-calculated **Labor Report** with downloadable/shareable PDF (`jsPDF`), WhatsApp text share, and native Print (supports Marathi Devanagari fonts).
  - **Cashbook** automatically synced with worker advances via PostgreSQL trigger.
  - **Settings** with Business/Site Name, Currency (`₹`), Language toggle, PWA Install button, and CSV backup exports (`Labors`, `Attendance`, `Cashbook`).
- **Worker Portal (`My Attendance`, `My Report`, `Logout`)**:
  - Today's Self-Attendance card (`Mark Present (P)` / `Mark Absent (A)` with optional check-in time & note, marked as `pending` approval).
  - Read-only monthly register & advance list.
  - Own `My Report` screen with PDF download/share.

## Setup Instructions

### 1. Create Supabase Project & Run Migration
1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in Supabase and run [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql).
3. In **Authentication → Providers**:
   - Enable **Email** provider (disable **Confirm email** if you want Phone + PIN worker logins created via client fallback to sign in immediately).
   - Enable **Google** provider and add your local/Cloudflare Pages URL to **Redirect URLs**.

### 2. Deploy Worker Auth Edge Function (Recommended)
To allow Owners to **create AND reset** existing worker PINs without signing out:
```bash
supabase login
supabase link --project-ref YOUR_PROJECT_ID
supabase functions deploy manage-worker-auth
```
*(4-digit worker PINs silently have `00` appended—e.g. `7498` → `749800`—in both the Edge Function and client auth helper to satisfy Supabase's 6-character minimum password policy while keeping the UI strictly 4 digits.)*

### 3. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Fill in:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

### 4. Local Development & Build
```bash
npm install
npm run generate-icons   # optional (icon-192.png & icon-512.png are already generated)
npm run dev
npm run build            # outputs static bundle to dist/
```

### 5. Deploy to Cloudflare Pages
1. Push this repo to GitHub/GitLab.
2. In Cloudflare Pages, create a new project:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Cloudflare Pages settings.
4. `public/_redirects` handles SPA routing and `public/_headers` sets proper cache headers for `sw.js` and `manifest.webmanifest`.
