# Design

## Context

- **Programmer** (`models/DMX/programmer.js`): hand-set values live on each channel as
  `channel.programmed` (DMX, or `null`); a 16-bit channel keeps its fraction on the fine channel.
  `Programmer.fixtures` holds the fixtures with values; `Programmer.state.held` their ids.
  `Universe.packFrame` sends `programmed` over playback. Never saved.
- **Scenes** (`models/DMX/scene.model.js`): `group.addCue(data)` builds a cue with every group
  fixture; a scene keeps one `FixtureValue` per fixture, with an entry per channel (`value`,
  `active`). `FixtureValue.writeEntry(index, value)` sets and activates an entry, recording undo.
- **Families** (`models/DMX/families.js`): `familyAt(fixture.channels, index)` gives a channel's
  family, fine channels included.
- **Start** (`Cue.cue(true)`): a new claim, then each tick `computeFadeFactor` runs the Fade In
  from `fadeFrom` (0) to 1.

## Goals / Non-Goals

**Goals:** record without the stage moving; one undo step; no new saved field.

**Non-Goals:** recording effects, palettes (unit 6), highlight.

## Decisions

1. **Engine in one module, `models/DMX/record.js`:**
   - `recordable()` returns, per group, its fixtures holding programmer values and the families
     touched (read from `Programmer.fixtures`).
   - `record({ group, families, into, merge })` does the writes.
   - The popup only calls these two. *Alternative:* code in the popup. Rejected: the app check
     and a later Record shortcut need it too.
2. **What is written:** for each ticked family, each group fixture's channels in that family
   with `programmed !== null`, fine channels included, go through `writeEntry`. Replace first
   sets every entry of that family to inactive in every fixture of the scene. A new scene comes
   from `group.addCue({ type: SCENE, family, name })`, named as Add Cue names one.
3. **One undo step:** the writes run in `History.step('Record', fn)`. The pool add and
   `writeEntry` already record their own undo (`History.change` for the add, `record` for the
   values), so Undo removes new scenes or restores the scene's values. The programmer and
   playback are not undone: neither is saved.
4. **Stage stays still:**
   - Each recorded scene not already playing starts with `Cue.startAtFull()`: `cue(true)`, its
     raw `fadeFrom = 1` (the Fade In holds at full), then one `_update` at once. A new Live
     animation first runs about a frame later (`Animation` waits one fps interval), and the
     probe showed that frame flashing the old scene's colour; written at once, the merge keeps
     the values until then, even while paused.
   - Then `Programmer.clearChannel` runs for each recorded channel, in the same call. A scene
     already playing just takes the new values.
   - *Alternative:* keep the programmer and don't play anything, as some desks do. Rejected: the
     operator chose "clear and play" in the sketch.
5. **Popup** (`toolbar/_popups/popup.record.vue`, owned by the app like Outputs, so the
   shortcut opens it from any view):
   - Laid out like Add Cue: `uk-popup` with a `uk-select` Group and a read-only fixture count.
   - Families as `uk-checkbox`es, Into as `uk-select` (New cue, then the scenes of the family),
     and Merge or Replace as a `uk-choice` shown only for an existing scene.
   - Its default group is `$view`'s last opened group when it qualifies, else the first one.
6. **Button and shortcut:** a first header action in the channels widget's live mode, emitting
   `record`, disabled while `Programmer.state.held` is empty; the universe fragment opens the
   popup through `modal('toolbar.record', 'app')`. Preferences → Record (`Ctrl+Shift+r`, a menu
   shortcut, so never while typing or in a popup) does the same, and does nothing while the
   programmer is empty. *Alternative:* Ctrl+R. Rejected: it reloads the page in a browser.
   Ctrl+Shift+R is a hard reload there too, but the app's shortcut takes the key first
   (`preventDefault`); Electron's menu is empty, so nothing else uses it.

## Risks / Trade-offs

- [A frame packed before the scene writes] → `startAtFull` writes at once. The app check
  compares the frames sent just before and just after Record.
- [Recording a fixture whose cells differ] → values are per channel, so cells come along.
- [A group whose fixtures sit in several universes] → recordable reads every held fixture,
  whatever universe is open.
