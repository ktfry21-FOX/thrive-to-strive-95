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
- Master users: `public.tts95_masters` lists every allowed email. `ktfry21@gmail.com` is the seeded `owner` and cannot be removed; it is repeated in `assets/js/config.js` as `masterEmail`. The owner adds or removes other master users in Data Vault → Master Users. Sign-ups stay disabled; new master accounts are created by the `tts95-admin` Edge Function with the Auth Admin API.

### Database

`supabase/schema.sql` creates and locks down:

- `tts95_state (id text primary key, data jsonb, updated_at timestamptz)` — one row per workspace (`id = 'building-1195'`), seeded with an empty workspace (`{"employees":[],"wins":[],"activity":[]}`).
- `tts95_snapshots (id bigint identity, label text, data jsonb, created_at timestamptz)` — append-only dated copies.
- `tts95_submissions (id bigint identity, created_at timestamptz default now(), name text, shift smallint, category_id text, qty integer, note text default '', status text default 'new')` — public QR intake. `anon` has column-level `INSERT` on `name, shift, category_id, qty, note` only (no `SELECT`, `UPDATE`, or `DELETE`, and cannot set `created_at`, `id`, or `status`). RLS insert policy for `anon` checks `status = 'new'`, raw name ≤ 60 characters (trimmed name 1–60), shift 1–4, category in `ot, ftw, mos, moc, rzc, ctp`, qty 1–100000, note ≤ 240 characters. Master-only `SELECT` and `UPDATE` policies (`public.tts95_is_master()`) let the tracker read `status = 'new'` rows and set `status = 'imported'`. No delete grant for anyone.
- `tts95_masters (email text primary key, role text 'owner'|'master', created_at timestamptz)` — the master user list, seeded with `ktfry21@gmail.com` as `owner`. RLS: a signed-in account reads only its own row; master users read the full list, insert `master` rows, and delete non-owner rows except their own. No update policy.
- `public.tts95_is_master()` (SECURITY DEFINER, stable) returns true when `lower(auth.jwt() ->> 'email')` is in `tts95_masters`. Row Level Security on `tts95_state`, `tts95_snapshots`, and the master policies of `tts95_submissions` uses this function. Policies apply **only to `authenticated`**. Any other signed-in account sees no rows and gets `403` on writes.
- `anon` and `public` have all privileges revoked on state, snapshots, and masters. A request with only the publishable key returns `401 permission denied for table tts95_state`, and `GET /rest/v1/tts95_submissions` as `anon` also returns `401`.
- `supabase/functions/tts95-admin` (Edge Function, deployed with `npx supabase functions deploy tts95-admin --project-ref jninupehpmjsdthmzalh`): verifies the caller's session and master row, then sends a sign-in link to an email already on `tts95_masters` — `inviteUserByEmail` for a new account, `/auth/v1/otp` for an existing one. The service role key comes from the function environment; it is never placed in the app. Rate-limit failures return HTTP 429 with a plain-language message (the built-in Supabase email limit is 2 per hour). To rotate or change the owner email, edit `tts95_masters` (owner row), the Supabase Auth user, and `masterEmail` in `assets/js/config.js`.

To re-apply from scratch: open **SQL Editor** in the Supabase dashboard, paste `supabase/schema.sql`, and run it (it is idempotent).

### Master sign-in flow

1. **First sign-in:** open the site → sign-in screen → enter email → **Email me a sign-in link**. Supabase emails a one-time link; open it on the same device and the workspace loads.
2. **Set a password:** Data Vault → **Master Users** → enter a new password twice → **Save password** (`PUT /auth/v1/user`).
3. **Every device after that:** email + password. **Forgot password?** sends a recovery link that opens a "Set a new master password" dialog.
4. **Add another master user:** Data Vault → **Master Users** → enter their email → **Add master**. The app inserts a `master` row, then calls the `tts95-admin` Edge Function, which creates the auth account and sends an invite link (or a magic link if the account already exists). **Send link** resends it; **Remove** deletes the row. The owner row cannot be removed.
5. **Sign out:** power icon in the top bar (or Data Vault → Master Users). The app locks immediately; the tracker stays in Supabase.

**Built-in email limit:** the Supabase built-in email service sends at most 2 emails per hour for the whole project. If the lock screen shows "Too many sign-in emails were requested", wait and try again later, or sign in with the password. For more emails, set a custom SMTP provider in Supabase → Authentication → SMTP.

### How the app talks to Supabase

- Auth REST: `/auth/v1/token?grant_type=password`, `?grant_type=refresh_token`, `/auth/v1/otp` (magic link, `create_user: false`), `/auth/v1/recover`, `/auth/v1/user` (GET/PUT), `/auth/v1/logout`. The redirect hash (`#access_token=…&type=magiclink|recovery|invite`) is consumed by `cloud-sync.js` and removed from the URL.
- Master check: after password sign-in, magic-link landing, token refresh, and saved-session restore, `cloud-sync.js` reads `GET /rest/v1/tts95_masters?select=email&email=eq.<email>` with the user token. An empty result signs the account out with a clear "not a master user" message.
- PostgREST (master): `GET /rest/v1/tts95_state?id=eq.building-1195&select=data,updated_at&limit=1`, `POST /rest/v1/tts95_state?on_conflict=id&select=updated_at` with `Prefer: resolution=merge-duplicates,return=representation`, `GET /rest/v1/tts95_masters?select=email,role,created_at&order=created_at.asc`, `POST /rest/v1/tts95_masters` (role `master`), `DELETE /rest/v1/tts95_masters?email=eq.<email>`, `GET /rest/v1/tts95_submissions?status=eq.new&select=id,created_at,name,shift,category_id,qty,note&order=created_at.asc&limit=200`, `PATCH /rest/v1/tts95_submissions?id=eq.<id>` with `{ "status": "imported" }`. The `tts95_snapshots` table is kept for old data but the app no longer reads or writes it.
- Edge Function: `POST /functions/v1/tts95-admin` with `apikey` + `Authorization: Bearer <user token>` and `{ "email": "…", "redirectTo": "https://thrive-to-strive-95.vercel.app/data.html" }`.
- PostgREST (public submit page, `submit.html`): `POST /rest/v1/tts95_submissions` with `apikey: <publishable key>` only and a JSON array of `{ name, shift, category_id, qty, note }` rows (one per chosen category). No `Authorization` header, no read access.
- Master calls send `apikey: <publishable key>` and `Authorization: Bearer <user access token>`.
- QR import: `app.js` calls `CloudSync.fetchNewSubmissions()` after sign-in, when the tab becomes visible, when the device comes online, every 60 seconds, and from **Check for new** in Inbox & QR. Each new row becomes a pending win with id `qr-<submission id>` (so it is never imported twice), dated with the sender's local calendar day. The app saves the state to Supabase (`CloudSync.push()`) first and only then marks the rows `imported`; if the save fails or the tab closes, the rows stay `new` and are imported again on the next check, so a submission is never lost.
- Auto-save fires about 700 ms after each `tts:change` (sources other than `cloud-load`). If the session is near expiry, the client refreshes it first; a failed refresh sends the user back to the sign-in screen. A failed save shows one toast with the reason; the next change retries. The top bar has no sync pill.
- Multi-master refresh and merge: when the tab becomes visible, comes online, or on the 60-second tick, `checkForNewerCloudData()` compares the saved row's `updated_at` with the last known value and quietly reloads the state when another master saved something newer (skipped while a dialog, drawer, or form field is in use). If that check gets an empty state row or an access error, it verifies the master row and locks the tab to the sign-in screen when the account was removed. `CloudSync.push()` reads the row before every upsert: when `updated_at` differs from `lastPulledAt`, it three-way merges people, wins, and activity by id (base = state at the last pull/push; local edits win ties; deletes on either side propagate) and keeps local category values and targets, saves the merged copy, then redraws. A save that hits `accessDenied` locks the tab out.
- Quiet boot and single-document navigation: every tracker page starts with `<body class="auth-pending">`, which keeps the app shell hidden behind the `.boot-splash` brand screen until `bootAuth()` restores the session and loads state. If boot takes longer than 12 seconds, a watchdog shows the sign-in screen with a Retry button so the splash can never hang. Once the tracker is open, internal links call `navigate()` in `app.js`: the screen swaps inside the same document with `history.pushState`, updates the URL, title, breadcrumb, and active nav item, and never reloads the page or flashes black. Back and Forward draw the matching screen from `popstate`; scroll positions live in `history.state` and are restored on Back and on reload. Direct URLs and hard refreshes still load their own HTML file, and `submit.html` stays a real page load. A fresh sign-in clears transient dialogs, drawers, searches, and selections first.
- The browser stores only the session (`tts95.session.v1`) and last sign-in email (`tts95.lastEmail.v1`) in localStorage and per-tab filter choices (`tts95.filters`, sessionStorage). No tracker data is written locally.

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
- Quick-log chip with an empty tracker opens **Add a Person**. Add yourself, log a win for each category (1 flow-to-work = 100 pts, 2 overtime hours = 4 pts, 5 safety WO inputs = 50 pts, 3 safety WOs completed = 150 pts, 100 RedZone comments = 1,000 pts, 4 calls to play = 80 pts): manual wins save as approved right away. Reload the page: the data comes back from Supabase.
- Data Vault → Tracking Period: the window shows December 2026 → December 2027 (13 months). **Add next month** adds January 2028 to the Period list, Month by Month table, Momentum Curve, and Roll of Honor; Full Season totals update at once. Save period, then reload: the window comes back from Supabase.
- Data Vault → Category Values & Targets: change one value (for example FTW 100 → 125), save, and confirm the saved wins recalculate and the boards update. **Defaults** + save restores 2/100/10/50/10/20.
- Open `submit.html` in a private window (or scan the QR code), send two categories in one submission, then in **Inbox & QR** tap **Check for new**: the sender is added (Technician on the submitted shift if new), both pending wins show **via QR**, and Approve counts them. Sending again does not duplicate.
- DevTools → Application → Local Storage holds only `tts95.session.v1` and `tts95.lastEmail.v1`; old `tts95.v3` (and other legacy `tts95.*`) tracker keys are deleted on start-up.
- Data Vault: Master Users lists the owner; add a second master email (a sign-in link is sent), use **Send link**, then remove it. Download backup, Import backup, Clear all data (roster returns to 0) still work. There are no storage status cards, sync pill, snapshots panel, or cloud-save buttons in the UI.
- Moving between screens with a saved session swaps content in place with no reload and no black flash (the page keeps the same `performance.timeOrigin`); the sign-in panel must not flash. Back and Forward return to the same screen and scroll spot; a cold reload fades from the boot splash into the finished screen and restores the scroll spot.
- Change `manifest.webmanifest` icons only if you replace the mascot art.
