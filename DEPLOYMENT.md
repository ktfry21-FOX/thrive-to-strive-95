# Deploying Thrive To Strive 95

The app is a static site. GitHub holds the source, Vercel serves it, and Supabase provides optional multi-device sync.

## 1. GitHub

Repo: `https://github.com/ktfry21-FOX/thrive-to-strive-95` (default branch `main`).

All app files are committed at the repo root. `.gitignore` keeps local clutter out. Never commit `AURUM-1195-Wins-Command-Center.zip`, `CHATGPT-IMPLEMENTATION-PROMPT.md`, `.vercel/`, `.env`, or a Supabase `service_role` key.

## 2. Vercel

**Live site: https://thrive-to-strive-95.vercel.app**

- Project: `thrive-to-strive-95` on Vercel scope `mr-fox2` (project id `prj_t4caPLONn3kGugZgYxIjAkLMtPZt`).
- Linked to GitHub repo `ktfry21-FOX/thrive-to-strive-95`, production branch `main`. Every push to `main` deploys automatically. No build step: framework preset **Other**, no build command, output directory `.` (root).
- Manual deploy from the project folder: `npx vercel deploy --prod` (needs `VERCEL_TOKEN` or a logged-in Vercel CLI).
- To recreate from scratch: open [vercel.com/new/clone?repository-url=https://github.com/ktfry21-FOX/thrive-to-strive-95](https://vercel.com/new/clone?repository-url=https://github.com/ktfry21-FOX/thrive-to-strive-95), import the repo, keep framework **Other**, and click **Deploy**.

`vercel.json` adds static security headers, no-cache for `sw.js`, and the correct content type for `manifest.webmanifest`. `.vercelignore` keeps `.git`, `.vercel`, `.preview`, `.env*`, logs, and old AURUM files out of CLI uploads.

## 3. Supabase (optional cloud sync)

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard) on the free plan.
2. Open **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it. This creates:
   - `tts95_state`: one JSON row per workspace (`id = 'building-1195'`).
   - `tts95_snapshots`: append-only dated copies.
   - Row Level Security policies for the anon role: select, insert, and update, with no delete.
3. Open **Project Settings → API** and copy the **Project URL** and the **anon public** key.
4. Edit `assets/js/config.js`:

```js
window.TTS95_CONFIG = {
  supabaseUrl: 'https://YOUR-PROJECT.supabase.co',
  supabaseAnonKey: 'YOUR-ANON-PUBLIC-KEY',
  table: 'tts95_state',
  snapshotTable: 'tts95_snapshots',
  stateId: 'building-1195'
};
```

5. Commit and push, or edit the file directly on GitHub. Vercel redeploys.
6. Open **Data Vault → Supabase** and click **Push to Supabase**. On other devices, click **Pull latest** and confirm.

Notes:
- The anon key is a public client key. It is safe to commit with the RLS policies above. **Never** use the `service_role` key in frontend code.
- These policies allow anyone with the site URL to read and change the shared tracker, which fits a shared floor scoreboard. For private data, add Supabase Auth and restrict the policies to signed-in users.
- Local saves and OneDrive backup work without Supabase. Auto-push waits about 1.5 seconds after each change; turn it off in Data Vault if you prefer manual pushes.

## 4. Install on a phone or computer

After the site is live on HTTPS:
- **Android / Chrome / Edge:** open the site, then use **Add to Home Screen** in the sidebar, or the browser menu → **Install app**.
- **iPhone / iPad:** open in Safari, tap **Share → Add to Home Screen**.
- **Desktop Chrome / Edge:** click the install icon in the address bar, or sidebar **Add to Home Screen**.

The app uses `manifest.webmanifest` (lion mascot icons) and `sw.js` (offline shell cache).

## 5. Local check before deploying

```bash
python3 -m http.server 3000
# http://localhost:3000/
```

Check these before you push:
- Record a Win with each metric: 1 flow-to-work = 10 pts, 2 overtime days = 20 pts, 5 work orders = 25 pts, 3 completed maintenance orders = 30 pts, 100 RedZone comments = 100 pts.
- Verify the win in the Review Queue, then confirm it appears on the Command Center, Leaderboard, and Shift Arena.
- Open Data Vault and download a JSON backup. Import it back to confirm version 3 restore works.
- Change `manifest.webmanifest` icons only if you replace the mascot art.
