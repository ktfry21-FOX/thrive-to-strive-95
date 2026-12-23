# Thrive To Strive 95

**Building 1195 · Est. 1995 · Four shifts · Five metrics · One neon standard.**

A Supabase-backed PWA for Building 1195. Each shift records wins, reviewers verify them, and the app turns them into Strive Points, neon charts, rankings, and a Hall of Fame. The lion mascot crest is the brand mark, hero artwork, and home-screen app icon.

No build step, no framework. Fonts, icons, and artwork are local files. The tracker state lives in Supabase; the browser keeps only the sign-in session.

## Master login and cloud storage

- **Master account:** `ktfry21@gmail.com` (set in `assets/js/config.js` as `masterEmail`). No other account is accepted. Sign-ups are disabled on the Supabase project.
- **Sign-in:** email + password, or **Email me a sign-in link** (one-time magic link). First sign-in uses the link; set the master password in **Data Vault → Master Account** after that.
- **Storage:** all tracker data is one JSON document in Supabase table `tts95_state`, row `id = 'building-1195'`. Every change auto-saves about one second after it happens. Data Vault has **Save to cloud now**, **Reload from cloud**, and **Cloud snapshot** (`tts95_snapshots`, append-only).
- **Email limit:** Supabase's built-in email service allows only 2 sign-in emails per hour for the whole project. If the lock screen shows "Too many sign-in emails were requested", wait a few minutes (up to an hour) and try again. A custom SMTP provider in Supabase (Authentication → SMTP) removes this limit.
- **No browser save:** tracker data is never written to `localStorage` or `sessionStorage`. Only the login session (`tts95.session.v1`, localStorage) and tab-only filter choices (`tts95.filters`, sessionStorage) are kept on the device. On start-up the app deletes old `tts95.*` keys left in `localStorage` by the previous HTML version (for example `tts95.v3`).
- **Security:** Row Level Security on both tables allows only the signed-in master account (JWT email `ktfry21@gmail.com`). Any other signed-in account sees no rows and cannot write. The public publishable key (`sb_publishable_…`) alone is refused (401). Never put a `service_role` or secret key in the app.
- **Roster:** the workspace starts empty — no pre-filled names. Add teammates on the Team Roster page.
- **Backups:** JSON backup download, CSV export, and JSON import (replaces the cloud workspace after a confirmation). Import accepts Thrive To Strive 95 JSON v3 backups; older AURUM backups are rejected with a clear message. **Clear all data** wipes the cloud workspace back to an empty roster.

## Scoring rules

| Metric | Unit | Rule | Points |
| --- | --- | --- | --- |
| Overtime Days | days | Each day of overtime worked | 10 per day |
| Flow-to-Work | flows | Each time you flow to work | 10 per flow |
| Work Orders Submitted | orders | Each work order submitted | 5 per order |
| Maintenance Orders Completed | orders | Each completed maintenance order | 10 per order |
| RedZone Comments | comments | 100 comments = 100 points | 1 per comment |

Only **verified** wins count toward points, rankings, targets, and honors. All five metrics use whole numbers. Season targets: `ot 880, ftw 1200, mos 2350, moc 1300, rzc 10200` (editable in Data Vault → Season Targets).

## Graphs and neon design

- **Momentum Curve:** 12-month bar + trend chart with neon glow, gradient line, peak laser, HUD corner brackets, and a glowing peak bar.
- **Season Target Rings:** five neon ring gauges on the Command Center with tick marks and glow; click a ring to focus that metric.
- **Shift Showdown / The Big Board:** big glowing neon columns for the four shifts.
- **Shift Radar:** five-axis neon radar on the Shift Arena comparing all four crews across all five metrics, with per-metric leader readout.
- **Plus:** sparklines with halo dots, metric progress bars, shift matrix, metric-by-metric bar races, podium, and champion cards.

## Pages

| File | Page | What it does |
| --- | --- | --- |
| `index.html` | Command Center | Hero, KPIs, target rings, monthly chart, Shift Showdown, metric pulse, recent activity |
| `leaderboard.html` | Leaderboard | Podium and full ranking table |
| `shifts.html` | Shift Arena | Big Board, Shift Radar, shift cards, metric-by-metric bars, shift matrix |
| `metrics.html` | Metrics Vault | Totals, targets, monthly pulse, and ledger by metric |
| `review.html` | Review Queue | Verify or return submitted wins |
| `roster.html` | Team Roster | People by shift and designation (starts empty) |
| `awards.html` | Hall of Fame | Champions, metric leaders, role MVPs, top shift |
| `data.html` | Data Vault & Cloud | Cloud store, master account, snapshots, JSON/CSV export, import, targets, activity |
| `guide.html` | Field Guide | Scoring, verification, JSON backups, cloud + master login, FAQ |

Designations are exactly **Technician**, **Tech Specialist**, **Team Lead**, and **Designate**. Shifts are **Shift 1–4**. All nine pages sit behind the master login gate.

## Brand and app icon

- Palette taken from the lion mascot art: deep navy `#03070f`, electric gold `#ffb31f` with light gold `#ffe27a`, cyan `#22e4ff`, orange `#ff7a2f`, silver `#dbe7f5`, goggle blue `#3f8cff`.
- Mascot artwork: `assets/img/mascot.webp` (1024×1024). Sidebar, footer, and login badge: `assets/img/mascot-badge.webp`.
- App icons and favicons: `assets/img/icons/` (192, 512, maskable 512, Apple touch 180, 16/32 favicons, `favicon.ico`).
- `manifest.webmanifest` + `sw.js` make the app installable. Use **Add to Home Screen** in the sidebar:
  - Android / Chrome / Edge: the browser install prompt opens when available; otherwise use the browser menu and choose **Install app** or **Add to Home screen**.
  - iPhone / iPad: tap **Share**, then **Add to Home Screen**.
- `sw.js` caches the app shell (`tts95-shell-v11`). It serves fresh files when online and falls back to the cache when offline. Tracker data and sign-in need a connection to Supabase.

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
*.html                 9 pages (each loads the master login gate)
assets/css/            tokens, shell, components, responsive, synthwave/neon layer (synth.css)
assets/js/
  icons.js             inline icon set + mascot brand helpers
  store.js             data model, scoring, targets, empty workspace, calculations (no browser save)
  config.js            Supabase URL, publishable key, master email
  cloud-sync.js        Supabase Auth + PostgREST client (master login, state load/save, snapshots)
  app.js               shell, auth gate, cloud boot, neon charts, radar, modals, filters, actions
  pages-core.js        Command Center, Leaderboard, Shift Arena
  pages-vault.js       Metrics Vault, Review Queue, Team Roster, Hall of Fame
  pages-system.js      Data Vault, Field Guide
assets/fonts/          Orbitron, Chakra Petch, Manrope (WOFF2)
assets/img/            mascot artwork and app icons
supabase/schema.sql    tables, master-only Row Level Security, seed row
sw.js                  offline shell service worker
manifest.webmanifest   installable app manifest
vercel.json            static headers
```
