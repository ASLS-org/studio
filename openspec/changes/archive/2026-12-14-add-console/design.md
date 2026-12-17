# Design

## Context

- Console mode exists (`add-app-modes`): `fragments/console/console.fragment.vue` is a
  placeholder beside the visualizer.
- `models/DMX/targets.js` (`add-control-targets`) lists, resolves, presses, releases, sets and
  reads targets by address, and bumps the live ticker after driving one.
- Saved fields record undo with `History.record`, and structural edits run in `History.change`.
- Mockups approved on 2026-12-14 (Pad and Button merged), then reworked from the user's review
  the same day, twice: no Edit mode but a lock (unlocked by default); widgets created and changed
  in a popup with OK and Cancel; a delete icon on each widget; a 14 px grid on the dark
  background; created by a double-click; targets picked from a tree; square tiles; buttons as framed caps in the knobs' style; page tabs as the
  rail's cells; palette colours; a filterable target list.

## Goals / Non-Goals

**Goals:** a saved, undoable console model; playing and laying it out in the Console area;
the demo's console page; the manual page.

**Non-Goals:** fixture channels, display tiles, page reordering, copy and paste, remote
consoles.

## Decisions

1. **Model: `models/DMX/console.model.js`.** `Console`, then `ConsolePage` (`id`, `name`,
   `widgets`), then `ConsoleWidget`:
   - `id`, `kind` (`button`, `fader`, `knob`), `target` (address), `mode` (`toggle`, `hold`);
   - `label` and `color`, each `null` for the target's own;
   - `col`, `row`, `w`, `h`, in 14 px grid units (a button is 6 by 6).

   Saved fields are accessors recording `History.record`. Add, delete and move of pages and
   widgets go through `History.change` with labels. `Show` holds `console`, saved as
   `showData.console` (`{ pages }`) and rebuilt in `prepareConsole`, after the groups since
   targets resolve against them. Missing data gives one empty page, Main. A placement helper
   (`fits`, `firstFree`), pure and in the model, keeps widgets apart.
2. **Kinds and targets.** Buttons take trigger and toggle targets, faders and knobs level
   targets. The Target select lists `Targets.list(show)` filtered by kind, labelled with names.
   A new Button bound to a Temporary cue starts in Hold.
3. **Driving.** A Button's pointerdown calls `Targets.press`. In Hold, its pointerup (or cancel)
   calls `release` for a Temporary cue, else presses again to undo what the press did (a toggle
   or a chase back off). A Fader or Knob is dragged anywhere on the tile (pointer capture, so
   touch works; the kit's `uk-fader` / `uk-knob` only draw the value), or scrolled, and sets its
   target once per animation frame.
4. **Live state.** Widgets use the live mixin and read `Targets.read` in a computed per widget,
   so they refresh at 25 Hz while playing and at once after a bump. Masters and BPM are reactive
   fields, so their faders and knobs also follow while paused.
5. **UI** (`fragments/console/`):
   - `console.fragment.vue`: the header (page tabs, add page, the lock) and the grid (a
     double-click creates, a ghost shows where);
   - `console.widget.vue`: one tile (a top bar, a delete icon and a corner while unlocked);
   - `_popups/console.popup.target.vue`: the target picker, a category tree
     (`views/utils/target.tree.js`, from each target's category, group and family) and the
     category's targets;
   - `_popups/console.popup.widget.vue`: the widget popup (new or existing), a standard
     `uk-popup` editing a draft: OK hands it to the console (one undo step), Cancel drops it.

   The page in view is `$view` state (`consolePage`), never saved; the lock (`consoleLocked`) is
   kept on the device (`asls.console.locked`). The grid is fixed geometry: `--console-unit` /
   `CONSOLE_UNIT` (14 px), `--console-gap` / `CONSOLE_GAP` (4 px), `--console-pad` / `CONSOLE_PAD`
   (8 px) in `views/utils/geometry.js`. New widgets go to `nearestFree` the double-click. Console mode is
   mounted on its first visit and then hidden like Program, inside `app.live.region.vue`.
6. **Demo and manual.** The demo showfile and the manual's showfile get saved `uid`s for their
   cues and chases, and a console page laid out like the mockup. The manual gets a live preview
   preset `console` (the page played, then laid out as a demo).

## Risks / Trade-offs

- **Pointer handling** on the tiles, and touch on faders and knobs: the kit's fader and knob
  already handle pointers. Buttons use pointer events with capture, so a release outside still
  counts.
- **Many widgets refreshing:** one computed per tile at 25 Hz, like the group pool's cells. It's
  measured with the demo page playing (`app:check` main-thread blocks).
- **Deleted group colours:** an unbound widget keeps its saved colour or falls back to neutral.
