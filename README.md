# V60 Brew

A tiny, self-contained pour-over brewing companion for the Hario V60. One HTML file, no build step, no dependencies, works offline — all data lives in your browser's `localStorage`.

**Live app:** https://cha2sibau-cpu.github.io/v60-recipes-and-logs/

## Features

- **Guided brews** — pick Hot or Iced, choose a recipe, and follow big, timed pour targets (cumulative grams your scale should read at each checkpoint).
- **Three built-in recipes** — Tetsu Katsuya Hybrid Switch, Tetsu Katsuya 10 Pours, and Lance Hendrick — fully editable (pours, dose, recommended temp, finish time).
- **Per-brew dose scaling** — change the coffee dose and the whole recipe scales proportionally while keeping the ratio; the ratio (e.g. `1:15`) is shown live.
- **Iced mode** — subtracts your ice weight from the total water; bloom stays fixed and later pours scale down.
- **Water temperature** — record the temp you used, and see the recipe's recommended temp plus your last-used temp and last note for that same recipe.
- **Brew log** — track beans, grind, temperature, dose and tasting notes per brew to learn which recipe pairs best with each coffee.
- **Backup** — one-tap JSON export / import of all recipes and logs.
- **Editorial UI** — bold Swiss-style typography with automatic light/dark theme.

## Run locally

Just open `index.html` in any modern browser (double-click, or serve the folder). No server required.

## Tech

Vanilla HTML, CSS and JavaScript in a single file (`index.html`). The Hot/Iced illustrations are embedded directly as base64 data URIs, so the app is fully self-contained. Persistence is browser `localStorage`.
