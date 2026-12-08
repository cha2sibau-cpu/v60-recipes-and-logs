# Q Air Grind Reader & Converter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Read and type 1Zpresso Q Air `rotation.number.tick` notation everywhere in the app, and convert other grinders' clicks (C40 MK4 first) to Q Air.

**Architecture:** Pure notation/conversion logic goes in `<script id="core">` of `index.html` and is unit-tested via `tests/load-core.mjs`. UI changes stay in the same file: grind inputs parse notation, grind displays show `1.9.2 · 59 klik`, and the Grinder tab gets a reader (SVG dial + µm band bar) and a converter.

**Tech Stack:** Vanilla HTML/CSS/JS single file, `node --test tests/*.test.mjs`, no dependencies.

**Spec:** `docs/superpowers/specs/2026-12-08-qair-grind-reader-design.md`

## Global Constraints

- Storage schema unchanged: grind is integer clicks from zero (`recipe.grind`, `B.grindClicks`, `log.grindClicks`, `grinder.zero`).
- Q Air: 30 clicks/rotation = 10 numbers × 3 ticks. Q Air 0–1360 µm over 120 clicks; C40 MK4 0–1090 µm over 40 clicks; µm linear in clicks.
- Brew bands (µm): Turkish 40–220, Espresso 180–380, Moka 360–660, V60 400–700, Pour over 410–930, AeroPress 320–960, Siphon 375–800, Steep-and-release 450–825, Cupping 460–850, French press 690–1300, Cold brew 800–1400, Cold drip 820–1270.
- UI copy in Indonesian. Style A (white/black/orange `#ff4d00`). Inline handlers never interpolate user strings; `esc()` all output.
- Core block stays DOM-free; data tables are exposed as functions (vm context only sees function/`var` declarations).
- Grind inputs use `inputmode="decimal"`, `type="text"`.
- Bump `sw.js` `VERSION` to `'v4'`.

## Review Focus

1. Indonesian iOS decimal pad types `1,9,2` → must read as 59 clicks (test in Task 1).
2. Out-of-range notation `1.8.7`, `1.10.0` → invalid (null) and the field keeps the text + shows a toast/hint, never silently stores a wrong value (tests in Task 1, behaviour in Task 2).
3. Existing recipes/log entries with plain click values render as notation with no migration (Task 2 manual check).
4. Negative zero / negative absolute dial (burrs touch "before" 0.0.0) formats with a leading `-` (test in Task 1).
5. Empty grind field stays `null` (recipe grind is optional) (test in Task 1).

---

### Task 1: Core notation, grinder table, conversion

**Files:**
- Modify: `index.html` core block (after `dialFor`, ~line 316)
- Test: `tests/core.test.mjs`

**Interfaces:**
- Produces:
  - `parseGrind(s: string|number|null) -> number|null` — accepts integer (may be negative), `x.y.z` (y 0–9, z 0–2), `x.y` (= `x.y.0`), `,` same as `.`, optional leading `-` on notation; whitespace trimmed; empty/invalid → `null`.
  - `fmtQAir(clicks: number) -> string` — `59 → "1.9.2"`, `0 → "0.0.0"`, `-2 → "-0.0.2"`; `null → ""`.
  - `grindLabel(clicks) -> string` — `"1.9.2 · 59 klik"`; `null → ""`.
  - `grinders() -> [{id,name,maxUm,maxClicks}]` — `qair` (1Zpresso Q Air, 1360, 120), `c40` (Comandante C40 MK4, 1090, 40).
  - `umFor(id, clicks) -> number` (unrounded).
  - `convertClicks(fromId, clicks, toId) -> number` (rounded integer).
  - `brewBands() -> [{name, lo, hi}]` in the Global Constraints order.
  - `bandsAt(um) -> string[]` names with `lo <= um <= hi`.

- [ ] **Step 1: Write failing tests**

```js
test('Q Air notation parse/format', () => {
  assert.equal(c.parseGrind('1.9.2'), 59);
  assert.equal(c.parseGrind('1,9,2'), 59);
  assert.equal(c.parseGrind(' 0.0.0 '), 0);
  assert.equal(c.parseGrind('1.9'), 57);
  assert.equal(c.parseGrind('59'), 59);
  assert.equal(c.parseGrind('-2'), -2);
  assert.equal(c.parseGrind('-0.0.2'), -2);
  assert.equal(c.parseGrind('1.8.7'), null);
  assert.equal(c.parseGrind('1.10.0'), null);
  assert.equal(c.parseGrind(''), null);
  assert.equal(c.parseGrind('abc'), null);
  assert.equal(c.fmtQAir(59), '1.9.2');
  assert.equal(c.fmtQAir(120), '4.0.0');
  assert.equal(c.fmtQAir(-2), '-0.0.2');
  assert.equal(c.grindLabel(59), '1.9.2 · 59 klik');
  assert.equal(c.grindLabel(null), '');
});

test('grinder conversion matches the site V60 rows', () => {
  assert.equal(Math.round(c.umFor('qair', 59)), 669);
  assert.equal(c.convertClicks('c40', 20, 'qair'), 48);
  assert.equal(c.fmtQAir(c.convertClicks('c40', 15, 'qair')), '1.2.0'); // V60 low end
  assert.deepEqual(plain(c.bandsAt(545)).includes('V60'), true);
  assert.equal(plain(c.bandsAt(1500)).length, 0);
});
```

- [ ] **Step 2: Run** `node --test tests/core.test.mjs` — expect FAIL (`c.parseGrind is not a function`).
- [ ] **Step 3: Implement the functions above in the core block.**
- [ ] **Step 4: Run** `node --test tests/core.test.mjs` — expect all PASS. If `convertClicks('c40',15,'qair')` gives 36 → `1.2.0` it matches; adjust nothing else.
- [ ] **Step 5: Commit** `feat(core): Q Air grind notation and grinder conversion`

### Task 2: Grind inputs and displays use notation

**Files:**
- Modify: `index.html` — setup grind input (~607) + `setGrind` (~630) + `grindHintHTML` (~576); recipe editor grind input (~797) + `draftSet` grind branch (~822); recipe card text (~752); log grind input (~995), `grindTxt` (~978), save (~1104); grinder zero input/`saveZero`/`flipZeroSign` (~960–973) and zero display/history.

**Interfaces:**
- Consumes: `parseGrind`, `fmtQAir`, `grindLabel` (Task 1).

- [ ] **Step 1: Inputs.** Every grind/zero input: `type="text" inputmode="decimal"`, `value` = `fmtQAir(clicks)`, placeholder `mis. 1.9.2`. `oninput` stores `parseGrind(this.value)`; `onchange`: if parse is null and text non-empty → `toast('Format grind: 1.9.2 atau jumlah klik')`, else rewrite `this.value=fmtQAir(n)`. Replace `parseClicks` with `parseGrind` at these sites (log save at ~1104 and `saveZero`); `flipZeroSign` negates via `parseGrind`/`fmtQAir`.
- [ ] **Step 2: Displays.** Recipe card → `· grind ${esc(grindLabel(r.grind))}`; `grindTxt` → `grindLabel(e.grindClicks)` + `(nol ${fmtQAir(zero)})`; Grinder tab big zero and history → `fmtQAir`. `grindHintHTML`: `Putar dial ke <span class="dial tn">${fmtQAir(dialFor(clicks,z))}</span> <span class="tn">(${clicks} klik dari nol ${fmtQAir(z)})</span>`. Label "Grind — klik dari nol" → "Grind (Q Air)".
- [ ] **Step 3: Verify** `node --test tests/core.test.mjs` passes; in the browser preview: recipe editor accepts `1,9,2` → shows `1.9.2`, saved card shows `1.9.2 · 59 klik`; `1.8.7` toasts and is not saved; an existing log entry with plain clicks shows notation; zero `-2` shows `-0.0.2`.
- [ ] **Step 4: Commit** `feat: grind inputs and labels use Q Air notation`

### Task 3: Grinder tab reader + converter

**Files:**
- Modify: `index.html` — `viewGrinder` (~950), CSS grinder section (~174), new handlers; `sw.js` VERSION.

**Interfaces:**
- Consumes: Task 1 functions.
- Produces: module state `let gReadClicks=null, gConv={from:'c40',clicks:null}` (not persisted).

- [ ] **Step 1: Reader.** Section "Baca setting" with input (same rules as Task 2) above `dialSVG(clicks)` and `bandBarHTML(um)`:
  - `dialSVG(clicks) -> string`: one ring, numbers 0–9 evenly around, 3 tick marks per number (30 marks), the target mark and its number in orange, rotation count as `●●○○` (4 dots) beside/under it, centre text `fmtQAir` + `N klik`. Pure SVG string, `viewBox="0 0 200 200"`, no user strings interpolated except via `esc`.
  - `bandBarHTML(um) -> string`: horizontal 0–1400 µm axis, one thin row per `brewBands()` entry (V60 highlighted), vertical orange marker at `um`, caption `≈ ${Math.round(um)} µm · cocok untuk: ${bandsAt(um).join(', ')||'—'}`.
  - Input updates only the result container (`#gRead`) via `innerHTML`, not a full `render()`, so the keyboard stays open.
- [ ] **Step 2: Converter.** Section "Konversi dari grinder lain": `<select>` of `grinders()` minus `qair`, clicks input (`inputmode="numeric"`), output `Q Air ≈ <big>fmtQAir(n)</big> · n klik` plus the reader's dial for that value and button "Pakai di Baca setting" (sets `gReadClicks`). Hint: `Perkiraan dari ukuran mikron (honestcoffeeguide.com). Burr beda bentuk — anggap titik awal, setel lagi pakai rasa.`
- [ ] **Step 3: Bump** `sw.js` `VERSION='v4'`.
- [ ] **Step 4: Verify** in browser preview at 375 px width: `1.9.2` highlights number 9 tick 2 with one filled rotation dot, ≈669 µm, V60 listed; C40 20 → `1.6.0 · 48 klik`; no console errors. Screenshot.
- [ ] **Step 5: Commit** `feat: Grinder tab reader and C40 converter`
