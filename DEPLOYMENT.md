# Deploying Thrive To Strive 95

The app is a static site. GitHub holds the source, Vercel serves it, and Supabase is the backend: master sign-in (Supabase Auth) and tracker storage (Postgres + Row Level Security).

## 1. GitHub

Repo: `https://github.com/ktfry21-FOX/thrive-to-strive-95` (default branch `main`).

All app files are committed at the repo root. `.gitignore` keeps local clutter out. Never commit `AURUM-1195-Wins-Command-Center.zip`, `CHATGPT-IMPLEMENTATION-PROMPT.md`, `.vercel/`, `.env*`, or any Supabase `service_role` / secret key.

## 2. Vercel

**Live site: https://thrive-to-strive-95.vercel.app**

- Project: `thrive-to-strive-95` on Vercel scope `mr-fox2` (project id `prj_t4caPLONn3kGugZgYxIjAkLMtPZt`).
- Linked to GitHub repo `ktfry21-FOX/thrive-to-strive-95`, production branch `main`. Every push to `main` deploys automatically. No build step: framework preset **Other**, no build command, output directory `.` (root).
- Manual deploy from the project folder: `npx vercel deploy --prod` (needs `VERCEL_TOKEN` or a logged-in Vercel CLI).
- To recreate from scratch: open [vercel.com/new/clone?repository-url=https://github.com/ktfry21-FOX/thrive-to-strive-95](https://vercel.com/new/clone?repository-url=https://github.com/ktfry21-FOX/thrive-to-strive-95), import the repo, keep framework **Other**, and click **Deploy**.

`vercel.json` adds static security headers, no-cache for `sw.js`, and the correct content type for `manifest.webmanifest`. `.vercelignore` keeps `.git`, `.vercel`, `.preview`, `.env*`, logs, and old AURUM files out of CLI uploads. Bump the `?v=` query on CSS/JS files in the HTML pages and `CACHE` in `sw.js` on every release, because `/assets/*` is cached for an hour.

## 3. Supabase (backend — already provisioned)

- Project: `thrive-to-strive-95`, ref `jninupehpmjsdthmzalh`, org `mrrqklwxlfxgrgsgrtyp`, region `us-east-1`, free plan.
- API URL: `https://jninupehpmjsdthmzalh.supabase.co`
- Client key: the publishable key in `assets/js/config.js` (public by design).
- Auth settings: `site_url = https://thrive-to-strive-95.vercel.app/`, redirect allow list includes the Vercel production domain, preview URLs, and `http://localhost:3000/**`; **sign-ups disabled** (`disable_signup = true`); anonymous users disabled; refresh token rotation on.
- Master user: `ktfry21@gmail.com` (created with the Auth Admin API, email confirmed, no password set by the deploy). The master email is repeated in `assets/js/config.js` as `masterEmail`; the app rejects every other account.

### Database

`supabase/schema.sql` creates and locks down:

- `tts95_state (id text primary key, data jsonb, updated_at timestamptz)` — one row per workspace (`id = 'building-1195'`), seeded with an empty workspace (`{"employees":[],"wins":[],"activity":[]}`).
- `tts95_snapshots (id bigint identity, label text, data jsonb, created_at timestamptz)` — append-only dated copies.
- `tts95_submissions (id bigint identity, created_at timestamptz default now(), name text, shift smallint, category_id text, qty integer, note text default '', status text default 'new')` — public QR intake. `anon` has column-level `INSERT` on `name, shift, category_id, qty, note` only (no `SELECT`, `UPDATE`, or `DELETE`, and cannot set `created_at`, `id`, or `status`). RLS insert policy for `anon` checks `status = 'new'`, raw name ≤ 60 characters (trimmed name 1–60), shift 1–4, category in `ot, ftw, mos, moc, rzc`, qty 1–100000, note ≤ 240 characters. Master-only `SELECT` and `UPDATE` policies (JWT email `ktfry21@gmail.com`) let the tracker read `status = 'new'` rows and set `status = 'imported'`. No delete grant for anyone.
- Row Level Security on `tts95_state` and `tts95_snapshots`. Policies apply **only to `authenticated`** and require the JWT email claim to equal `ktfry21@gmail.com`: select/insert/update on state, select/insert on snapshots. No delete policy. Any other signed-in account sees no rows and gets `403` on writes.
- `anon` and `public` have all privileges revoked on state and snapshots. A request with only the publishable key returns `401 permission denied for table tts95_state`, and `GET /rest/v1/tts95_submissions` as `anon` also returns `401`.
- The master email is stored in three places: the Supabase Auth user, the RLS policies in `supabase/schema.sql`, and `masterEmail` in `assets/js/config.js`. If you ever change the master email, update all three and re-run `schema.sql`.

To re-apply from scratch: open **SQL Editor** in the Supabase dashboard, paste `supabase/schema.sql`, and run it (it is idempotent).

### Master sign-in flow

1. **First sign-in:** open the site → lock screen → **Email me a sign-in link**. Supabase emails a one-time link to `ktfry21@gmail.com`; open it on the same device and the workspace loads.
2. **Set a password:** Data Vault → **Master Account** → enter a new password twice → **Save master password** (`PUT /auth/v1/user`).
3. **Every device after that:** email (pre-filled) + password. **Forgot password?** sends a recovery link that opens a "Set a new master password" dialog.
4. **Sign out:** power icon in the top bar (or Data Vault → Master Account). The app locks immediately; the tracker stays in Supabase.

**Built-in email limit:** the Supabase built-in email service sends at most 2 emails per hour for the whole project. If the lock screen shows "Too many sign-in emails were requested", wait and try again later, or sign in with the password. For more emails, set a custom SMTP provider in Supabase → Authentication → SMTP.

### How the app talks to Supabase

- Auth REST: `/auth/v1/token?grant_type=password`, `?grant_type=refresh_token`, `/auth/v1/otp` (magic link), `/auth/v1/recover`, `/auth/v1/user` (GET/PUT), `/auth/v1/logout`. The redirect hash (`#access_token=…&type=magiclink|recovery`) is consumed by `cloud-sync.js` and removed from the URL.
- PostgREST (master): `GET /rest/v1/tts95_state?id=eq.building-1195&select=data,updated_at&limit=1`, `POST /rest/v1/tts95_state?on_conflict=id` with `Prefer: resolution=merge-duplicates,return=minimal`, `POST /rest/v1/tts95_snapshots`, `GET /rest/v1/tts95_snapshots?select=id,label,created_at&order=created_at.desc&limit=6`, `GET /rest/v1/tts95_submissions?status=eq.new&select=id,created_at,name,shift,category_id,qty,note&order=created_at.asc&limit=200`, `PATCH /rest/v1/tts95_submissions?id=eq.<id>` with `{ "status": "imported" }`.
- PostgREST (public submit page, `submit.html`): `POST /rest/v1/tts95_submissions` with `apikey: <publishable key>` only and a JSON array of `{ name, shift, category_id, qty, note }` rows (one per chosen category). No `Authorization` header, no read access.
- Master calls send `apikey: <publishable key>` and `Authorization: Bearer <user access token>`.
- QR import: `app.js` calls `CloudSync.fetchNewSubmissions()` after sign-in, when the tab becomes visible, when the device comes online, every 60 seconds, and from **Check for new** in Inbox & QR. Each new row becomes a pending win with id `qr-<submission id>` (so it is never imported twice), dated with the sender's local calendar day. The app saves the state to Supabase (`CloudSync.push()`) first and only then marks the rows `imported`; if the save fails or the tab closes, the rows stay `new` and are imported again on the next check, so a submission is never lost.
- Auto-save fires about 700 ms after each `tts:change` (sources other than `cloud-load`). If the session is near expiry, the client refreshes it first; a failed refresh sends the user back to the lock screen.
- The browser stores only the session (`tts95.session.v1`) and per-tab filter choices (`tts95.filters`, sessionStorage). No tracker data is written locally.

### Free-plan note

The Supabase free plan allows two active projects per member. To create this project, `zip-transfers-files` (ref `twvbmkojnitafccrfqyv`) was paused. To bring it back, open the Supabase dashboard → `zip-transfers-files` → **Restore project**, or call `POST https://api.supabase.com/v1/projects/twvbmkojnitafccrfqyv/restore`. If you need three active projects, upgrade the organization to Pro, or pause a different project first.

## 4. Install on a phone or computer

After the site is live on HTTPS:
- **Android / Chrome / Edge:** open the site, sign in, then use **Add to Home Screen** in the sidebar, or the browser menu → **Install app**.
- **iPhone / iPad:** open in Safari, sign in, tap **Share → Add to Home Screen**.
- **Desktop Chrome / Edge:** click the install icon in the address bar, or sidebar **Add to Home Screen**.

The app uses `manifest.webmanifest` (lion mascot icons) and `sw.js` (offline shell cache). The shell opens offline; sign-in and data need a connection.

## 5. Local check before deploying

```bash
python3 -m http.server 3000
# http://localhost:3000/
```

Check these before you push:
- Lock screen appears; wrong password shows a clear message; **Email me a sign-in link** reports that the link was sent.
 - After sign-in, the tracker is empty (0 people, 0 wins) and all nine pages render with empty states and no errors.
- Quick-log chip with an empty tracker opens **Add a Person**. Add yourself, log a win for each category (1 flow-to-work = 10 pts, 2 overtime days = 20 pts, 5 work orders = 25 pts, 3 completed maintenance orders = 30 pts, 100 RedZone comments = 100 pts): manual wins save as approved right away. Reload the page: the data comes back from Supabase.
- Data Vault → Category Values & Targets: change one value (for example FTW 10 → 25), save, and confirm the saved wins recalculate and the boards update. **Defaults** + save restores 10/10/5/10/1.
- Open `submit.html` in a private window (or scan the QR code), send two categories in one submission, then in **Inbox & QR** tap **Check for new**: the sender is added (Technician on the submitted shift if new), both pending wins show **via QR**, and Approve counts them. Sending again does not duplicate.
- DevTools → Application → Local Storage holds only `tts95.session.v1`; old `tts95.v3` (and other legacy `tts95.*`) tracker keys are deleted on start-up.
- Data Vault: Download backup, Import backup, Cloud snapshot (appears in Recent snapshots), Reload from cloud, Clear all data (roster returns to 0).
- Change `manifest.webmanifest` icons only if you replace the mascot art.
