# Tasks

## 1. Engine

- [x] 1.1 `models/DMX/console.model.js`: `Console`, `ConsolePage`, `ConsoleWidget` with saved
  accessors recording undo, structural edits in `History.change` (Add Widget, Move Widget,
  Resize Widget, Delete Widget, Add Page, Rename Page, Delete Page), placement (`fits`,
  `firstFree`), `showData`; `Show.console`, `showData.console`, `prepareConsole` after the
  groups, one empty Main page when missing, reset on clear. Verify: in the running app, an older
  show opens saved with one Main page; add a widget from the console, `*` appears, Undo removes
  it; save and reload keep it.

## 2. UI

- [x] 2.1 `console.widget.vue`: the tile (colour edge, label, bottom line, filled while live,
  unbound look), Button pointer handling (Toggle, Hold), Fader and Knob from `uk-fader` /
  `uk-knob`, live state through the live mixin and `Targets.read`. Verify: bound to the demo's
  cues, a chase, a Master row, Ring's knob and DBO, each acts and lights as its own control.
- [x] 2.2 `console.fragment.vue`: page tabs (rail-like cells), **add page**, the **lock** toggle
  (kept on the device), the 14 px grid (`--console-unit`, `CONSOLE_UNIT`), scrolling, `$view`
  state for the page and the lock. Verify: screenshots shown to the user and iterated before the
  checks.
- [x] 2.3 Unlocked (reworked from Edit after review): a double-click on the grid adds a widget
  where the hover outline shows it, the top bar moves it (a click opens its settings), the corner
  resizes it (whole units, no overlap), the bar's bin deletes it; page rename (double-click) and
  delete (the tab's bin, with confirmation, never the last). Verify: each gesture is one undo step
  with its name.
- [x] 2.4 `_popups/console.popup.widget.vue` (OK / Cancel; Kind, Target as an `external` select
  opening `console.popup.target.vue`, the target tree with previews, Mode, Label with the
  target's name as placeholder, Colour from the palette or custom) and the button keycap (tiny
  preview, LED). Verify: create, bind, rename, recolour a widget; the picker lists every family.
- [x] 2.5 Button legends and waiting: targets report `waiting` (a chase or Master row started
  before its Quantize or the transport), a button's LED blinks while it waits; its legend says
  what it plays (Scene, Effect, Chase, Row) and Hold. Verify: `app:check --only console`.

## 3. Demo and checks

- [x] 3.1 The demo showfile and the manual's showfile: saved `uid`s on cues and chases, and a
  console page as in the mockup. Verify: `npm run app:check -- --only demo` passes and the demo
  opens saved with its console.
- [x] 3.2 An `app:check` scenario `console`: Play drives (button Toggle and Hold, fader and the
  group pool knob both ways, lit while live), Edit (add by drag, move, resize, no overlap,
  delete, undo steps and names), pages (add, rename, delete, not the last), unbound after a
  delete and bound again after Undo, save and reload, no main-thread block over 50 ms with the
  demo page playing. Verify: `npm run app:check -- --only console`.

## 4. Docs and context

- [x] 4.1 Manual: a new `interface/console` page (playing, the button's legend and light,
  building, pages, lock, unbound), the sidebar and its icon, `getting-started/interface#modes`,
  `reference/glossary` (Console, Hold, Target, Widget; no new keys, so no shortcuts change); a
  live preview preset `console`; the coverage map. Verify: `npm run docs:manual:check` runs once
  on the epic branch before it goes into `develop` (heavy checks on the parent branch).
- [x] 4.2 AI context: `src/views/CLAUDE.md` (the console fragments, `$view` console state),
  `src/models/DMX/CLAUDE.md` (console.model.js in the map). Verify: every path named exists.
- [x] 4.3 `npx eslint` on all touched files is clean.
