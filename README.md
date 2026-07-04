# Jaiyana'Adore's Royal 4th Birthday — Invitation & RSVP

A single-page, candy-land fairytale birthday invitation with ambient animation,
a baked-in photo of the birthday girl, an auto-starting background song, and a
**live, shared RSVP guest list**. Built from the Claude Design handoff
(`Developer Handoff.pdf`) as a **Next.js** app, ready to deploy on **Vercel**
with **Supabase** as the shared store.

Give guests one URL → they open it, read the details, and RSVP. Every reply
lands in one shared list with live headcounts. Nothing to email out.

---

## TL;DR for the next agent / deployer

1. **Photo** → replace `public/jaiyana.jpg` with the real photo of Jaiyana'Adore
   (square works best; it's masked to a circle). It's baked in — no upload UI.
2. **Music** → already wired: `public/music/party-song.mp3` (the "Over the
   Rainbow" track). It auto-starts and the round icon (bottom-right) stops/starts it.
3. **Supabase** → run `supabase/schema.sql`, then set `SUPABASE_URL` and
   `SUPABASE_SERVICE_ROLE_KEY` (see below). Until you do, RSVPs still work but
   are per-device (localStorage).
4. **Deploy** → push to GitHub, import into Vercel, add the two env vars. Done.

---

## Run it locally

```bash
npm install
npm run dev          # http://localhost:3000
```

The page works immediately with **no configuration** — RSVPs fall back to this
browser's `localStorage` so you can preview the full flow. Add Supabase to make
the list truly shared across everyone.

---

## The photo (baked in — no upload)

The hero medallion shows `public/jaiyana.jpg` as a fixed image (per the client's
request: place the picture, don't make guests click/upload anything).

- Drop the real photo in as `public/jaiyana.jpg`. A **square** image looks best.
- A placeholder image ships in that slot so the layout never looks broken. If
  the file is ever missing, the medallion falls back to a 👑 tile automatically.

## The music (auto-starts + icon to stop)

- The track lives at `public/music/party-song.mp3`.
- It **starts on its own.** Browsers block audio until the first interaction, so
  if the immediate autoplay is blocked, the song kicks in on the guest's very
  first tap/scroll/keypress — no "play" button to hunt for.
- The floating round **speaker icon** (bottom-right) toggles pause/play. It turns
  purple while playing and shows a muted icon when stopped.
- Playback position is saved to `localStorage`, so it resumes where the guest
  left off. Keep the file reasonably small for mobile (target < 4 MB; the current
  track is ~2.9 MB). To swap songs, replace the file or edit the one
  `<audio src="/music/party-song.mp3">` in `components/Invitation.tsx`.

---

## Supabase — the shared, live guest list

Without Supabase the site works but each device sees only its own replies. Wire
Supabase and everyone sees **one** live list with shared headcounts.

### 1. Create the table

Supabase Dashboard → **SQL Editor** → New query → paste all of
[`supabase/schema.sql`](./supabase/schema.sql) → **Run**.

This creates the `rsvps` table and enables Row Level Security with **no public
policies** — the table can only be reached by the server (via the service-role
key), which is exactly what this app does.

### 2. Set environment variables

Supabase Dashboard → **Project Settings → API**. Copy:

| Variable                    | Where to find it                          |
| --------------------------- | ----------------------------------------- |
| `SUPABASE_URL`              | Project URL                               |
| `SUPABASE_SERVICE_ROLE_KEY` | Project API keys → **service_role** (secret) |

Locally, copy `.env.example` to `.env.local` and fill these in.

> **Security:** the service-role key is used **only** on the server, inside the
> `app/api/rsvps` route handlers. It is never sent to the browser. All writes are
> validated and length-capped server-side. Do not prefix these with
> `NEXT_PUBLIC_` and do not import `lib/supabaseServer.ts` into a client component.

### Data model

| Column       | Type          | Notes                          |
| ------------ | ------------- | ------------------------------ |
| `id`         | uuid          | primary key (used to remove)   |
| `name`       | text          | required                       |
| `status`     | text          | `yes` \| `maybe` \| `no`       |
| `adults`     | integer       |                                |
| `kids`       | integer       |                                |
| `kid_names`  | text          | optional                       |
| `note`       | text          | optional                       |
| `created_at` | timestamptz   | defaults to now()              |

---

## Deploy to Vercel

1. Push this repo to GitHub.
2. Vercel → **Add New… → Project** → import the repo. Framework auto-detects as
   **Next.js**; no build settings to change.
3. Project → **Settings → Environment Variables** → add `SUPABASE_URL` and
   `SUPABASE_SERVICE_ROLE_KEY` (Production + Preview).
4. **Deploy.** Share the resulting URL — that's the invitation.

(If you deploy before adding the env vars, it still works in localStorage mode;
add them and redeploy to switch on the shared list.)

---

## Editing the party details

All copy (date, time, venue, dress code, RSVP-by, etc.) lives in the `DetailRow`
blocks in [`components/Invitation.tsx`](./components/Invitation.tsx). Edit the
text there. Current details:

- **Celebration:** Jaiyana'Adore's Queen-Themed 4th Birthday
- **When:** Saturday, August 1, 2026 · **Time:** 3:00–7:00 PM
- **Where:** Slick City Action Park — Ontario, 4655 Mills Cir, Ontario, CA 91764
- **RSVP by:** Saturday, July 25, 2026

---

## How it's wired

```
app/
  layout.tsx            fonts (Cinzel/Parisienne/Mulish), metadata, <head>
  page.tsx              renders <Invitation/>
  globals.css           base + candy-land palette + all @keyframes
  icon.svg             crown favicon
  api/rsvps/route.ts    GET/POST/DELETE — Supabase via service role (server only)
components/
  Invitation.tsx        the whole invitation UI + RSVP + music (client component)
lib/
  supabaseServer.ts     server-only Supabase client (null when unconfigured)
  rsvpStore.ts          client store: server-first, localStorage fallback
  types.ts              shared RSVP types
public/
  jaiyana.jpg           the birthday girl's photo (replace with the real one)
  music/party-song.mp3  background song
supabase/schema.sql     run once to create the rsvps table
```

## Acceptance checklist (from the handoff)

- ✅ Candies, clouds, sparkles animate; crown bobs & glows; name shimmers
- ✅ Name renders fully — padding + line-height headroom preserved (no clipping)
- ✅ MP3 wired; icon starts/pauses/loops the song and resumes position
- ✅ Photo of Jaiyana'Adore shows in the medallion (baked in)
- ✅ RSVP submits, appears in the guest list, updates counts; remove works
- ✅ `prefers-reduced-motion` disables animation
- ✅ Layout holds at 360px wide (verified: no horizontal scroll)
