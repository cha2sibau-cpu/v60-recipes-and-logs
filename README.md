# V60 Brew

A pour-over brewing companion for the Hario V60. Works offline — all data lives in your browser's `localStorage` — with **optional cloud sync** so you can open it from any device.

**Live app:** https://cha2sibau-cpu.github.io/v60-recipes-and-logs/

## Features

- **Guided brews** — pick Hot or Iced, choose a recipe, and follow big, timed pour targets (cumulative grams your scale should read at each checkpoint).
- **Three built-in recipes** — Tetsu Katsuya Hybrid Switch, Tetsu Katsuya 10 Pours, and Lance Hendrick — fully editable (pours, dose, recommended temp, finish time).
- **Per-brew dose scaling** — change the coffee dose and the whole recipe scales proportionally while keeping the ratio; the ratio (e.g. `1:15`) is shown live.
- **Iced mode** — subtracts your ice weight from the total water; bloom stays fixed and later pours scale down.
- **Water temperature** — record the temp you used, and see the recipe's recommended temp plus your last-used temp and last note for that same recipe.
- **Draw-down time** — the expected finish / draw-down time is shown big and bold at the bottom of every brew.
- **Beans list** — manage your coffees in the **Beans** tab; the beans fields in Brew and Log are dropdowns fed from that list and stay in sync automatically.
- **Brew log** — track beans, grind, temperature, dose and tasting notes per brew. Entries are **grouped by beans**, and each group can be **downloaded on its own** as JSON.
- **Cloud sync** — optional, passphrase-based sync via Supabase (see below).
- **Backup** — one-tap JSON export / import of all recipes and logs.
- **Editorial UI** — bold Swiss-style typography with automatic light/dark theme, installable as a home-screen app (`manifest.webmanifest` + `icon.png`).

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
4. Open the app → **Log** tab → **Cloud sync**, type a **secret passphrase**, and tap **Connect & sync**. Enter the *same* passphrase on any other device to share your recipes, beans and log.

**How it works / security:** your data is stored as one JSON blob per "space", where the space id is `sha256(passphrase)`. Sync is whole-blob **last-write-wins** by `updated_at`, pulled on load / tab focus and pushed shortly after any change. There is no login — **anyone who learns your passphrase can read and write this data**, so choose a strong, private one. Editing on two devices while offline can let the later save overwrite the earlier one.

## Tech

Vanilla HTML, CSS and JavaScript in `index.html`. Persistence is browser `localStorage`; optional cloud sync loads `@supabase/supabase-js` from a CDN. The app ships with a web manifest and icons (`manifest.webmanifest`, `icon.png`, `icon-hot.png`, `icon-iced.png`). A service worker (`sw.js`) makes it installable and offline-capable: the page uses a network-first strategy so it auto-updates to the latest code whenever you're online, and falls back to the cached shell when offline. Live Supabase data is never cached.
