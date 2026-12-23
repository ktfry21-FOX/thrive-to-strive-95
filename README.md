# Thrive To Strive 95

**Building 1195 · Est. 1995 · Four shifts · Five metrics · One neon standard.**

A browser-based wins tracker for Building 1195. Each shift records wins, reviewers verify them, and the app turns them into Strive Points, big bar charts, rankings, and a Hall of Fame. The lion mascot crest is the brand mark, hero artwork, and home-screen app icon.

No build step, no framework, no account. Open `index.html` and it runs. Fonts, icons and artwork are local files. The only network calls are the optional OneDrive folder picker and the optional Supabase cloud sync.

## Scoring rules

| Metric | Unit | Rule | Points |
| --- | --- | --- | --- |
| Overtime Days | days | Each day of overtime worked | 10 per day |
| Flow-to-Work | flows | Each time you flow to work | 10 per flow |
| Work Orders Submitted | orders | Each work order submitted | 5 per order |
| Maintenance Orders Completed | orders | Each completed maintenance order | 10 per order |
| RedZone Comments | comments | 100 comments = 100 points | 1 per comment |

Only **verified** wins count toward points, rankings, targets, and honors. All five metrics use whole numbers.

- **Shift by shift:** the Shift Arena has the Big Board, a full-width neon column chart of all four shifts, plus the shift cards and the shift matrix.
- **Shift vs shift, every metric:** five "metric by metric" bar panels compare all four shifts on each metric.
- **Graphs:** monthly trend chart, Shift Showdown on the Command Center, the Big Board, metric bars, sparklines, and progress bars.

## Pages

| File | Page | What it does |
| --- | --- | --- |
| `index.html` | Command Center | Hero, KPIs, monthly chart, Shift Showdown, metric pulse, recent activity |
| `leaderboard.html` | Leaderboard | Podium and full ranking table |
| `shifts.html` | Shift Arena | Big Board, shift cards, metric-by-metric bars, shift matrix |
| `metrics.html` | Metrics Vault | All wins and totals by metric |
| `review.html` | Review Queue | Verify or return submitted wins |
| `roster.html` | Team Roster | 28 teammates across four shifts and four designations |
| `awards.html` | Hall of Fame | Champions, metric leaders, role MVPs, top shift |
| `data.html` | Data Vault & Cloud Sync | OneDrive folder backup, Supabase sync, JSON/CSV export, import, targets, activity |
| `guide.html` | Field Guide | Scoring, verification, OneDrive backup, Supabase sync, FAQ |

Designations are exactly **Technician**, **Tech Specialist**, **Team Lead**, and **Designate**. Shifts are **Shift 1–4** with seven teammates each.

## Brand and app icon

- Palette taken from the lion mascot art: deep navy `#03070f`, electric gold `#ffb31f` with light gold `#ffe27a`, cyan `#22e4ff`, orange `#ff7a2f`, silver `#dbe7f5`, goggle blue `#3f8cff`.
- Mascot artwork: `assets/img/mascot.webp` (1024×1024). Sidebar and footer badge: `assets/img/mascot-badge.webp`.
- **Swapping in the original art:** the picture attached in chat was not present as a file in the workspace, so the current mascot is a close rebuild of it. To use the original 1024×1024 square image, replace `assets/img/mascot.webp`, rebuild `mascot-badge.webp` from the same art, and replace the PNG files in `assets/img/icons/` (192, 512, maskable 512 on `#03070f`, Apple touch 180, favicons 16/32/48/ico). No code changes are needed.
- App icons and favicons: `assets/img/icons/` (192, 512, maskable 512, Apple touch 180, 16/32 favicons, `favicon.ico`).
- `manifest.webmanifest` + `sw.js` make the app installable. Use **Add to Home Screen** in the sidebar:
  - Android / Chrome / Edge: the browser install prompt opens when available; otherwise use the browser menu and choose **Install app** or **Add to Home screen**.
  - iPhone / iPad: tap **Share**, then **Add to Home Screen**.
- `sw.js` caches the app shell. It serves fresh files when online and falls back to the cache when offline. Local saves always work offline.

## Data and backups

- Every change saves to `localStorage` under `tts95.v3` right away.
- **OneDrive folder backup:** connect a folder in Data Vault; the app writes `TTS95-Data.json` after each change and a dated copy in `Backups/` once a day.
- **Supabase cloud sync (optional):** set the Project URL and anon key in `assets/js/config.js`, then push or pull from Data Vault → Supabase. SQL for both tables and Row Level Security is in `supabase/schema.sql`. Never put a `service_role` key in the app.
- **Export / import:** JSON backup and CSV export for wins. Import accepts Thrive To Strive 95 JSON backups (schema version 3). Older AURUM/Aurum backups are rejected with a clear message.
- The browser stores the OneDrive folder handle locally. No Microsoft account details are stored by the app.

## Run locally

```bash
python3 -m http.server 3000
# open http://localhost:3000/
```

A local HTTP server is needed for the service worker. The app also works when opened directly from disk, without the offline cache.

## Deploy

- **Live site:** https://thrive-to-strive-95.vercel.app
- **Host:** Vercel project `thrive-to-strive-95` (scope `mr-fox2`), linked to this GitHub repo, production branch `main`. Every push to `main` deploys automatically. No build step.
- `vercel.json` sets static headers. `.vercelignore` keeps scratch files, `.env*`, `.preview/`, and old AURUM files out of CLI uploads.
- **Supabase:** optional cloud sync. Project URL and anon key go in `assets/js/config.js` after you run `supabase/schema.sql`.

See [DEPLOYMENT.md](DEPLOYMENT.md) for full GitHub, Vercel, and Supabase steps.

## Project layout

```
*.html                 9 pages
assets/css/            tokens, shell, components, responsive, synthwave/mascot layer (synth.css)
assets/js/
  icons.js             inline icon set + mascot brand helpers
  store.js             data model, scoring, seed data, targets, local persistence
  cloud.js             OneDrive folder backup (File System Access API)
  config.js            Supabase URL + anon key (empty by default)
  cloud-sync.js        Supabase REST sync adapter
  app.js               shell, charts, modals, filters, actions, install prompt, service worker
  pages-core.js        Command Center, Leaderboard, Shift Arena
  pages-vault.js       Metrics Vault, Review Queue, Team Roster, Hall of Fame
  pages-system.js      Data Vault, Field Guide
assets/fonts/          Orbitron, Chakra Petch, Manrope (WOFF2)
assets/img/            mascot artwork and app icons
supabase/schema.sql    tables + Row Level Security
sw.js                  offline shell service worker
manifest.webmanifest   installable app manifest
vercel.json            static headers
```
