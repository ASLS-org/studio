# Design

## Context

- **The old layer** (`models/utils/proxify.utils.js`, removed in `remove-proxify-undo`): every
  model returned a `Proxy` from its constructor that queued an undo closure on *every* assignment,
  playback included (60 entries/s per running effect, a 5000-entry stack trimmed with `shift()`,
  a `changed` event each). Under Vue 3 the closures wrote to the raw objects, so the screen never
  updated. Steps were grouped by a `mousedown` timestamp only.
- **Edit gestures are already detected**: the toolbar calls `Show.refreshSaveState()` on window
  `pointerup`, `keyup` and `change` (debounced 250 ms), and a few views call it after an action.
  It serializes the show (13 ms on the demo) and compares it with the last save.
- **Saved fields** are a mix of accessors and plain properties. Plain today, among others:
  `Cue.name`, `Chase.name` / `quantize`, `CueItem.name` / `color`, `Fixture.name` / `chStart`,
  `Route._enabled` / `_protocol` / `_iface` / `_universeNumber`. Nested saved values: scene
  `FixtureValue` channel values, effect presets and their `FXFixture` / `FXChannel`, `Fade`
  control points, fixture `position` / `rotation`.
- **Structural edits** go through pool and model methods: `addRaw` / `addExisting` / `delete` /
  `moveItem` on the pools (fixture, universe, group, cue, chase, cue item, output + routes), and
  `Group.add/deleteFixture|Cue|Chase`, `Scene.add/deleteFixture`, `Effect.add/deleteFixture|Channel`,
  `Chase.addCue/deleteCue`, `UniversePool.repatch`, `Show.deleteFixture`. Views never push into
  or splice the model lists themselves.
- **Shortcuts**: `uk-menu` registers each item's `shortcut` string (`'Ctrl+Shift+S'`) with
  `$keyboard.addShortcut` and matches `ctrlKey` / `shiftKey` exactly; `metaKey` is ignored, so
  on a Mac only Ctrl works. Labels are `(Ctrl+S)` in the row's `more`. The visualizer's gizmo
  block also takes Ctrl+Z (`Controls.handlesKey`).

## Goals / Non-Goals

**Goals:**
- Zero cost while playing: no proxies, no per-tick branch beyond what exists.
- In-place undo through the same setters and methods as an edit (side effects included, Vue
  updates included).
- A field or method that skips recording is caught by a check, not found by a user.

**Non-Goals:**
- Splitting the show document from the runtime (an immutable document would make undo trivial,
  at the price of rewriting the engine).
- Merging consecutive steps by time (typing a name is one `change`, already one step).

## Decisions

1. **A recorder in the engine, `models/DMX/history.js`**, built like `programmer.js`: a module
   with `History.record(target, key, oldValue)`, `History.op(undo, redo)`, `History.commit(label,
   context)`, `undo()`, `redo()`, `clear()`, a reactive `state` (`{ undoLabel, redoLabel }`) for
   the menu, and `History.paused` (true while loading, undoing and redoing).
   - `record` keeps the **first** old value per `(target, key)` in the open step (a `Map` keyed
     by target, then key): a 60 Hz drag records once. Object values (`position`, control
     points) are copied once on first record.
   - `op` pushes an inverse pair for structural edits; the closures are made at human rate only.
   - `commit` closes the open step if it holds anything, pushes it (cap 200, dropped from the
     front with an index ring, not `shift()`) and empties redo. Nothing open → nothing pushed.
   - *Alternatives:* proxies (the old cost and Vue clash), command objects per UI action (every
     view rewired, easy to miss one), snapshot reloads (stops playback, 250 ms+).

2. **Recording points.** Saved scalars become accessors where they are plain, each setter
   starting with `if (History.on) History.record(this, 'name', this._name);` (`History.on` is a
   plain boolean: false while paused). Structural methods call `History.op` with their inverse:
   - pool `delete(item)` → undo re-inserts the **same instance** at its index through a new pool
     `insert(item, index)` that re-runs what `addExisting` / `addRaw` attach (3D instance,
     patch, Live registration is not restored: a deleted playing cue comes back stopped);
   - pool add → undo deletes it; `moveItem` → undo moves it back;
   - composite actions (`Show.deleteFixture`, `UniversePool.repatch`) need nothing of their own:
     their primitives record, and one step holds them all, undone newest first.
   Undo writes through `reactive(target)` (Vue returns its existing proxy for the object), so the
   UI updates, then calls `Show.refreshSaveState()` and `$liveTicker.bump()`.

3. **Playback never records.** Playback writes runtime fields only (channel values, claims, cue
   state, progress, playheads), never a saved setter. In dev builds `History.record` warns once
   when called during `Live.update` (a `Live.ticking` flag), so a saved field written per tick is
   found at once.

4. **Steps.** The toolbar's gesture handler (`SAVE_STATE_EVENTS`) calls `History.commit()` before
   `refreshSaveState()`; actions name their step with `History.step('Delete Cue', fn)` (commit
   before, run, commit with the label). A gesture step's label comes from what it changed: the
   first recorded target's kind and key ("Rename Cue", "Edit Scene", "Move Fixture"), from a
   small table in `history.js`.

5. **Undo opens the change.** `commit` stores `context`, read through a hook the app sets
   (`History.context = () => $view.where()`: universe, group or chase id and the selected cue),
   since models never import views. Undo and redo call `History.onApply(context)`; the app
   reopens it with `$view` actions. A deleted target falls back as `$view` already does.

6. **Lifetime.** `Show.loadFromData` sets `History.paused`, then `History.clear()` at its end.
   The step counter (not the data) marks the save point; the `*` still comes from the snapshot
   comparison, so undoing to the saved data clears it with no extra rule.

7. **Platform shortcuts, `views/utils/platform.js`.** `isMac` (from
   `navigator.userAgentData?.platform`, else `navigator.platform`, matching `Mac`; Electron reads
   the same), `matchShortcut(e, 'Ctrl+Shift+S')` (Ctrl means `metaKey` on a Mac and `ctrlKey`
   elsewhere, the other one must be up; Shift and Alt exact) and `formatShortcut('Ctrl+Shift+S')`
   (`⇧⌘S` on a Mac in ⌃⌥⇧⌘ order, `Ctrl+Shift+S` elsewhere). `uk-menu` uses both; menu rows
   show the label without parentheses, right-aligned as today. Shortcut strings in the code
   stay `Ctrl+…`. The Edit menu's labels and greyed state come from `History.state`.
   `Controls.handlesKey` drops Ctrl+Z (the gizmo applies its move on release already).
   - *Alternative:* a `Mod+` token in the strings. Rejected: Ctrl reads naturally and the specs
     and manual already say Ctrl.

8. **The safety net**, an `app:check` scenario `undo`: for each kind of edit (rename, fader,
   fade curve, effect parameter, add / delete / move a fixture, patch, group membership, cue and
   chase add / delete, chase item move, Park, route), take the saved data before, edit, undo →
   compare equal, redo → compare with after. Plus: undo while a chase plays keeps it playing; a
   fader drag is one step; Ctrl+Z in a field leaves the show alone; ⌘ on a Mac (the check sets
   the platform).

**Per-tick cost:** none added. Setters gain one boolean test, and saved setters aren't called per
tick (decision 3). **Memory:** old values and removed instances per step; 200 steps of edits are
kilobytes, a deleted universe keeps its fixtures alive until the step is dropped.
**Showfile / load path:** unchanged; loading records nothing.

## Risks / Trade-offs

- A saved field set without its setter (a nested object mutated in place, `pos.x = 1`) isn't
  recorded → the `undo` scenario compares saved data and fails; views write whole values.
- Re-inserting a deleted instance must redo every attach step (3D, patch, scales, families) →
  `insert` shares the attach code with `addExisting`, never a copy.
- A step's inverse can meet a world that changed outside history (a fixture profile reloaded,
  playback) → only saved data is restored, and runtime state rebuilds from it as on load.
- Converting plain fields to accessors touches many models → done model by model, each verified
  by the `undo` scenario before the next.
- Browser-reserved keys on a Mac (⌘⇧C may open the inspector in Chrome) → checked per browser in
  the manual task; a reserved one is listed in `reference/shortcuts`.
