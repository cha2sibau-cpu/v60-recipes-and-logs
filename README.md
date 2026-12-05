# V60 Brew

A pour-over brewing companion for the Hario V60. Works offline — all data lives in your browser's `localStorage` — with **optional cloud sync** so you can open it from any device.

**Live app:** https://cha2sibau-cpu.github.io/v60-recipes-and-logs/

## Features

- **Guided hot brews with a timer** — pick a recipe, set dose and ratio, then tap *Mulai brew*: a 3-2-1 countdown starts the stopwatch, and one big target shows what to pour next ("tuang sampai 120 g · sebelum 1:20"). Targets switch automatically when each deadline passes, steps can be marked **switch tutup** (Hario Switch immersion), and the last phase becomes **release / draw-down** — tap *Draw-down selesai* to record the actual time. The screen stays awake while brewing, and a running brew survives tab switches and reloads.
- **Recipes** — add, duplicate, edit and delete. Each step is "cumulative grams before m:ss", optionally with the switch closed; recipes also hold a recommended temp, a target grind (clicks from zero) and a draw-down target.
- **Dose & ratio** — chosen before each brew; every target scales to dose × ratio.
- **Grinder (1Zpresso Q Air)** — record where zero currently sits on the dial (with history). Grind is always entered in **clicks from zero**, and the app tells you which dial number to turn to.
- **Beans list** — managed in the **Beans** tab (case-insensitive, no duplicates) and used by Brew and Log.
- **Brew log** — beans, grind (clicks + the zero at the time), temperature, dose, ratio, actual vs target draw-down and notes. Grouped by beans; each group downloads on its own.
- **Cloud sync** — optional, passphrase-based sync via Supabase (see below), under *Data & sync* on the Log tab.
- **Backup** — JSON export / import of recipes, log, beans and grinder (older backups still import).
- **UI** — light, editorial style (black, white, orange), subtle motion (off under *reduce motion*), installable as a home-screen app.

## Run locally

Just open `index.html` in any modern browser (double-click, or serve the folder). No server required. Cloud sync needs the page served over `https` or `localhost` (for `crypto.subtle`); running from a bare `file://` path falls back to a weaker space id but still works.

## Cloud sync setup (optional)

Sync is **off by default** and the app works fully without it. To enable syncing across devices:

1. Create a free project at [supabase.com](https://supabase.com).
2. In the Supabase **SQL Editor**, run:

   ```sql
   create table if not exists v60_state (
     space text primary key,
     data jsonb not null default '{}',
     updated_at timestamptz not null default now()
   );
   alter table v60_state enable row level security;
   create policy "anon full access" on v60_state for all to anon using (true) with check (true);
   ```

3. In **Settings → API**, copy the **Project URL** and the **anon public** key, and paste them into the config block near the top of the `<script>` in `index.html`:

   ```js
   const SUPABASE_URL='https://YOUR-PROJECT.supabase.co';
   const SUPABASE_ANON_KEY='eyJhbGciOi...';
   ```

   The anon key is public by design and safe to commit.
4. Open the app → **Log** tab → **Data & sync**, type a **secret passphrase**, and tap **Connect & sync**. Enter the *same* passphrase on any other device to share your recipes, beans and log.

**How it works / security:** your data is stored as one JSON blob per "space", where the space id is `sha256(passphrase)`. Sync is whole-blob **last-write-wins** by `updated_at`, pulled on load / tab focus and pushed shortly after any change. There is no login — **anyone who learns your passphrase can read and write this data**, so choose a strong, private one. Editing on two devices while offline can let the later save overwrite the earlier one.

## Tech

Vanilla HTML, CSS and JavaScript in `index.html`. Persistence is browser `localStorage`; optional cloud sync loads `@supabase/supabase-js` from a CDN. The app ships with a web manifest and icon (`manifest.webmanifest`, `icon.png`). Pure logic lives in a separate `<script id="core">` block, tested with `node --test tests/*.test.mjs`. A service worker (`sw.js`) makes it installable and offline-capable: the page uses a network-first strategy so it auto-updates to the latest code whenever you're online, and falls back to the cached shell when offline. Live Supabase data is never cached.
