# Thrive To Strive 95

**Building 1195 · Est. 1995 · Four shifts · Six categories · One neon standard.**

My personal tracker for Building 1195, as an installable PWA with a Supabase backend. I log wins myself, anyone on the floor can send wins in through a QR code (no login), and I approve what counts. The app turns approved wins into Strive Points, neon charts, and comparisons. The lion mascot crest is the brand mark, hero artwork, and home-screen app icon.

No build step, no framework. Fonts, icons, and artwork are local files. The tracker state lives in Supabase; the browser keeps only the sign-in session.

## What is in the tracker

- **My Tracker (home):** first-person dashboard with quick-log chips for all six categories, KPI cards (Strive Points, Counted Wins, People Tracked, My Inbox), Season Target Rings, Momentum Curve, Shift Battle, Shift Showdown, People preview, Inbox preview, a QR intake strip, and Recent Activity.
- **Inbox & QR:** share the QR code (copy link, download PNG, print a poster), tap **Check for new**, then **Approve** or **Return** each win. QR wins carry a **via QR** tag.
- **QR intake:** the code opens `submit.html`. Anyone can enter a name, pick a shift, choose one or more categories with quantities, add a note, and send. No login. Each send becomes a pending win for my call. An unknown name joins People as a Technician on the submitted shift.
- **Category Values & Targets:** in **Data Vault → Category Values & Targets** I set points per unit (1–1000, whole numbers) and the annual target for each category. Every saved win recalculates at once, and every board, ring, and target bar updates. Defaults are one click away.
- **Tracking period:** in **Data Vault → Tracking Period** I set the first and last month. The tracker ships with **December 2026 → December 2027** (13 months). After the last month ends, **Add next month** extends the window one month at a time (for example January 2028). A window can cover up to 60 months. Wins dated outside the window stay in All Time, backups, and CSV exports.
- **Track by month:** in the Period list on any board choose Full Season, All Time, or any month inside the tracking window. A month counts only approved wins dated in that month. The Momentum Curve keeps every month of the window in view and highlights the selected month. Period targets scale the yearly target by time: each month uses 1/12 and Full Season uses the number of months in the window ÷ 12 (13/12 for December 2026 → December 2027). My inbox is never filtered: pending wins always show in Inbox & QR and on My Tracker until I approve or return them.
- **Month by Month table:** on My Tracker, each month in the window shows approved wins, every category total, and Strive Points, plus the Full Season total and peak month. Click a month to track it on every board.
- **Graphs and comparisons stay:** Momentum Curve, Season Target Rings, Shift Showdown, Shift Radar, Leaderboard, Shift Arena, Hall of Fame.
- **Hall of Fame, Metrics Vault, People:** champions and legends, per-category ledgers, and everyone I track by shift and designation.

## Master login and cloud storage

- **Owner account:** `ktfry21@gmail.com` (set in `assets/js/config.js` as `masterEmail`). It cannot be removed.
- **Master users:** the owner adds or removes other master users in **Data Vault → Master Users** (`tts95_masters`). Adding an email sends a sign-in link through the `tts95-admin` Edge Function (an invite for a new account, a magic link for an existing one). Added users set their own password after they sign in. Sign-ups stay disabled on the Supabase project.
- **Sign-in:** any master email + password, or **Email me a sign-in link** (one-time magic link). First sign-in uses the link; set the password in **Data Vault → Master Users** after that.
- **Storage (set and forget):** all tracker data is one JSON document in Supabase table `tts95_state`, row `id = 'building-1195'`. Every change auto-saves about one second after it happens. The UI stays quiet about storage and shows no sync pill; a failed save shows one error message and the next change retries. When the tab becomes visible again, the app quietly pulls changes another master saved on another device. Before each save the app checks the saved row; if another master saved in the meantime, it merges both copies by id (people, wins, activity) and keeps this device's category values, targets, and tracking period, so no win is lost.
- **Email limit:** Supabase's built-in email service allows 2 sign-in emails per hour for the whole project. If the sign-in screen shows "Too many sign-in emails were requested", wait and try again. A custom SMTP provider in Supabase (Authentication → SMTP) removes this limit.
- **No browser save:** tracker data is never written to `localStorage` or `sessionStorage`. Only the login session (`tts95.session.v1`) and the last sign-in email (`tts95.lastEmail.v1`) in localStorage, and tab-only filter choices (`tts95.filters`, sessionStorage), are kept on the device.
- **Roster:** the workspace starts empty — no pre-filled names.
- **Backups:** JSON backup download, CSV export (includes Source: Manual or QR, and a Month column such as 2026-12), and JSON import (replaces the tracker after a confirmation). **Clear all data** wipes the tracker back to an empty state.

## Security and Row Level Security

- `tts95_state`, `tts95_snapshots`, and `tts95_submissions` (master policies): Row Level Security uses `public.tts95_is_master()`, which checks the JWT email against `tts95_masters`. Only master users read or write tracker rows; any other signed-in account sees no rows and cannot write. `anon` has no privileges (401).
- `tts95_masters`: a signed-in account can read only its own row; master users read the full list, add `master` rows, and remove non-owner rows (never the owner, never themselves).
- `supabase/functions/tts95-admin`: only a signed-in master user can call it. It sends a sign-in link to an email already on the master list; the service role key stays in the function environment and never reaches the browser.
- `tts95_submissions` (QR intake): `anon` may **insert only** the columns `name, shift, category_id, qty, note`. RLS checks `status = 'new'`, name 1–60 characters, shift 1–4, category in `ot, ftw, mos, moc, rzc, ctp`, qty 1–100000, note ≤ 240 characters. Anonymous visitors cannot read, change, or delete rows, and cannot set the date, id, or status. Master users can read `status = 'new'` rows and mark them `imported`. There is no delete grant.
- The public page computes nothing secret. Points are calculated in my tracker when I import a submission, using my current category values.
- The publishable key (`sb_publishable_…`) in `assets/js/config.js` is public by design. Never put a `service_role` or secret key in the app.

## Scoring rules (defaults)

| Category | Unit | Rule | Default value |
| --- | --- | --- | --- |
| Overtime / Doubletime | hours | Each overtime or doubletime hour worked | 2 pts per hour, rounded to the nearest whole point |
| Flow-to-Work | flows | Each time you flow to work | 100 pts per flow |
| Safety WO Input | orders | Each safety work order input | 10 pts per order |
| Safety WO Completed | orders | Each completed safety work order | 50 pts per order |
| RedZone Comments | comments | Each comment | 10 pts per comment (100 comments = 1,000 pts) |
| Call to Play | calls | Each call to play (Team Leads) | 20 pts per call |

Only **approved** wins count toward points, rankings, targets, and honors. Wins I log by hand count as soon as I save them; QR submissions wait in my inbox as pending wins. Category values (`ot 2, ftw 100, mos 10, moc 50, rzc 10, ctp 20` by default) and annual targets (`ot 880, ftw 1200, mos 2350, moc 1300, rzc 10200, ctp 240` by default) are editable in Data Vault → Category Values & Targets. Overtime and doubletime use hours (up to two decimals) and round to the nearest whole point. The other five categories use whole numbers.

## QR code

- `assets/img/qr-submit.svg` and `assets/img/qr-submit.png` encode `https://thrive-to-strive-95.vercel.app/submit.html` (printed in `QR_TARGET` in `assets/js/app.js`).
- If the site address changes, update `QR_TARGET` in `assets/js/app.js`, regenerate the two QR files for the new address, and reprint the poster. Example with Python `segno`: `segno.make(URL, error='m').save('assets/img/qr-submit.svg', scale=10, border=2, dark='#03070f', light='#ffffff')` and the same call with `scale=24` for the PNG.
- The poster is printed from the browser (hidden print frame), so no print stylesheet is needed on the app pages.

## Pages

| File | Page | What it does |
| --- | --- | --- |
| `index.html` | My Tracker | Hero with quick-log chips, KPIs, target rings, Momentum Curve, Month by Month table, Shift Showdown, Metric Pulse, QR strip, People preview, Inbox preview, activity |
| `leaderboard.html` | Leaderboard | Podium and full ranking table |
| `shifts.html` | Shift Arena | Big Board, Shift Radar, shift cards, category-by-category bars, shift matrix |
| `metrics.html` | Metrics Vault | Totals, targets, monthly pulse, and ledger by category |
| `review.html` | Inbox & QR | QR share panel, Check for new, Approve or Return, stats |
| `roster.html` | People | Everyone I track, by shift and designation (starts empty) |
| `awards.html` | Hall of Fame | Champions, category leaders, role MVPs, top shift, Roll of Honor (follows the Period list, including any month) |
| `data.html` | Data Vault | Master Users (add, remove, send link), Tracking Period, Category Values & Targets, JSON/CSV export, import, activity |
| `guide.html` | Field Guide | Win loop, track by month, category values, QR intake, approvals, JSON backups, master login, FAQ |
| `submit.html` | Send a Win (public) | QR landing page: anyone can send one or more completed categories. No login. Insert-only. |

Designations are exactly **Technician**, **Tech Specialist**, **Team Lead**, and **Designate**. Shifts are **Shift 1–4**. All nine tracker screens sit behind the master login gate; `submit.html` is public on purpose. Each screen has its own HTML file, so every URL still opens directly, but once the tracker is open, tab links swap screens inside the same document: the URL changes, the shell stays put, and there is no reload or black flash. On a cold start the shell waits behind a small brand splash until the saved session and data load. Back and Forward move between screens, and scroll positions are remembered per screen.

## Brand and app icon

- Palette taken from the lion mascot art: deep navy `#03070f`, electric gold `#ffb31f` with light gold `#ffe27a`, cyan `#22e4ff`, orange `#ff7a2f`, silver `#dbe7f5`, goggle blue `#3f8cff`.
- Mascot artwork: `assets/img/mascot.webp` (1024×1024). Sidebar, footer, login badge, and submit page badge: `assets/img/mascot-badge.webp`.
- App icons and favicons: `assets/img/icons/` (192, 512, maskable 512, Apple touch 180, 16/32 favicons, `favicon.ico`).
- `manifest.webmanifest` + `sw.js` make the app installable. Use **Add to Home Screen** in the sidebar:
  - Android / Chrome / Edge: the browser install prompt opens when available; otherwise use the browser menu and choose **Install app** or **Add to Home screen**.
  - iPhone / iPad: tap **Share**, then **Add to Home Screen**.
- `sw.js` caches the app shell (`tts95-shell-v26`). It serves fresh files when online and falls back to the cache when offline. Tracker data and sign-in need a connection to Supabase.

## Run locally

```bash
python3 -m http.server 3000
# open http://localhost:3000/
```

A local HTTP server is needed for the service worker. `http://localhost:3000/**` is in the Supabase Auth redirect allow list, so magic links work locally too.

## Deploy

- **Live site:** https://thrive-to-strive-95.vercel.app
- **Host:** Vercel project `thrive-to-strive-95` (scope `mr-fox2`), linked to this GitHub repo, production branch `main`. Every push to `main` deploys automatically. No build step.
- **Supabase project:** `thrive-to-strive-95` (ref `jninupehpmjsdthmzalh`, region `us-east-1`, free plan, org `mrrqklwxlfxgrgsgrtyp`).
- `vercel.json` sets static headers. `.vercelignore` keeps scratch files, `.env*`, `.preview/`, and old AURUM files out of CLI uploads.

See [DEPLOYMENT.md](DEPLOYMENT.md) for full GitHub, Vercel, and Supabase steps.

## Project layout

```
*.html                 9 tracker pages + submit.html (public QR intake page)
assets/css/            tokens, shell, components, responsive, synthwave/neon layer (synth.css), intake.css (QR, quick log, values form, submit page)
assets/js/
  icons.js             inline icon set + mascot brand helpers
  store.js             data model, default rates, editable category values, targets, empty workspace, calculations (no browser save)
  config.js            Supabase URL, publishable key, owner email
  cloud-sync.js        Supabase Auth + PostgREST client (master sign-in and checks, master list, state load/save, QR submissions)
  app.js               shell, auth gate, quiet boot, charts, radar, modals, filters, QR actions + inbox import
  pages-core.js        My Tracker, Leaderboard, Shift Arena
  pages-vault.js       Metrics Vault, Inbox & QR, People, Hall of Fame
  pages-system.js      Data Vault, Field Guide
  public-submit.js     Public submit page logic (insert-only, anon key)
assets/fonts/          Orbitron, Chakra Petch, Manrope (WOFF2)
assets/img/            mascot artwork, app icons, qr-submit.svg, qr-submit.png
supabase/schema.sql    tables (state, snapshots, submissions, masters), RLS policies, seed row
supabase/functions/tts95-admin/index.ts   Edge Function: sends master sign-in links (invite or magic link)
sw.js                  offline shell service worker
manifest.webmanifest   installable app manifest
vercel.json            static headers
```
