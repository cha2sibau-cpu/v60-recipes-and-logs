# Q Air grind reader & converter — design (short)

Date: 2026-12-08 · Size: small change (one file + tests)

## Intent
Recipes online write 1Zpresso Q Air grind as `rotation.number.tick` (e.g. `1.9.2`).
The user wants to (1) read that notation at a glance as a dial position and (2) convert
settings from other grinders (first: Comandante C40 MK4) to Q Air. Grind fields in the
app should accept the notation as typed, so a recipe can be copied as-is.

## Goals
- Q Air notation ↔ clicks: 1 rotation = 10 numbers × 3 ticks = 30 clicks.
  `1.9.2` = 1·30 + 9·3 + 2 = 59 clicks from zero.
- Grinder tab: a reader (type notation or clicks → dial picture + clicks + µm + where it
  falls on the brew-method bands) and a converter (pick source grinder, type its
  clicks → Q Air notation + clicks).
- Grind inputs in recipe editor, brew setup and log accept `1.9.2` (or plain clicks) and
  store clicks, as today.
- Wherever the app shows a grind, show both: `1.9.2 · 59 klik`.

## Non-goals / anti-goals
- No live fetching from the web; app stays offline.
- Converter output is a starting point, not a truth: burr geometry differs. The UI says so.
- No change to the storage schema: grind stays integer clicks from zero.

## Data (from honestcoffeeguide.com, 2026-12-08)
Mapping is linear: µm = clicks × (max µm / max clicks). Checked against the site's
V60 rows for both grinders (matches within one click).
- Q Air: 0–1360 µm over 120 clicks (4.0.0) → ≈ 11.33 µm/click
- Comandante C40 MK4: 0–1090 µm over 40 clicks → ≈ 27.25 µm/click
- Brew-method bands (µm): Turkish 40–220, Espresso 180–380, Moka 360–660,
  V60 400–700, Pour over 410–930, AeroPress 320–960, Siphon 375–800,
  Steep-and-release 450–825, Cupping 460–850, French press 690–1300,
  Cold brew 800–1400, Cold drip 820–1270.
Grinders are a small table `{id, name, maxUm, maxClicks}`; adding one is one line.

## Approaches
- **A. Built-in grinder table in the app (picked).** Offline, light, easy to extend.
- B. Micron-only converter: flexible but the user must look up µm/click per grinder.
- C. Fetch from the site: no API, needs network, breaks when the site changes.

## Behaviour decided
- Parsing (`parseGrind`): `x.y.z` with y 0–9, z 0–2 → clicks; plain integer → clicks;
  `,` accepted as `.` (Indonesian iOS decimal pad shows `,`). Anything else → invalid.
- Grind inputs switch to `inputmode="decimal"` so iOS shows a separator key.
  On change the field is rewritten to its notation (`59` → `1.9.2`).
- "Putar dial ke …" in brew setup shows the absolute dial position in notation
  (clicks + zero), plus the clicks-from-zero.

## Builder's calls (mine, correctable)
- Two-part input `1.9` = `1.9.0`.
- Zero (grinder tab) is shown and entered in notation; negative zero is shown with a leading `-` (e.g. `-0.0.2`), and ± still flips the sign.
- Dial picture: one ring of 10 numbers with 3 tick marks each, the target highlighted,
  rotation count shown as filled dots; plus a horizontal µm bar with method bands and a
  marker. Style A (black/white/orange), no new dependencies.
- Pure logic (parse/format/convert/bands) lives in the `core` script and is unit-tested.
