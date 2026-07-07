# Grocery Split

Split grocery receipts among roommates. Upload a receipt (PDF/PNG/JPG), Claude extracts the
line items, then drag each item onto a roommate (or "Everyone" to split evenly). The dashboard
tracks each roommate's cumulative running total across all sessions.

## Setup

### 1. Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the SQL Editor and run [`supabase/schema.sql`](supabase/schema.sql). This creates all
   tables, the `receipts` storage bucket, and open (no-auth) RLS policies.
3. From Project Settings → API, grab:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (keep secret, server-only)

### 2. Anthropic API key

Get a key from [console.anthropic.com](https://console.anthropic.com) → `ANTHROPIC_API_KEY`.
Each receipt upload makes one Claude API call (vision/PDF extraction), so cost scales with the
number of receipts you upload, not app usage.

### 3. Environment variables

Copy `.env.local.example` to `.env.local` and fill in the four values above.

### 4. Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploying (free)

1. Push this repo to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new), import the repo.
3. Add the same four environment variables from `.env.local` in the Vercel project settings.
4. Deploy. Share the resulting URL with your roommates — there's no login, so keep the link
   private.

## How it works

- **Dashboard** (`/`) — shows each roommate's cumulative balance (sum of their item shares
  across all sessions) and a list of past sessions. The `+` button starts a new session.
- **New session** (`/sessions/new`) — pick who's involved, upload a receipt, Claude extracts
  the items, then drag each item card onto a roommate or "Everyone" (splits the item's cost
  evenly across everyone selected for that session).
- **Session detail** (`/sessions/[id]`) — full itemized breakdown and per-person subtotal for
  that trip.

There's no "who paid" tracking — balances are just each person's running total of items
assigned to them, not a debt/owed-between-people ledger.
