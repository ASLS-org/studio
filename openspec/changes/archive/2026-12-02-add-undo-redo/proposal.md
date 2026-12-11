# Proposal

## Why

A wrong click (a deleted cue, a moved fixture, a fader dragged in the wrong scene) can only be
fixed by hand or by reopening a version: Studio has had no undo since the Proxify layer was removed
(it recorded every write, playback included, and stopped working under Vue 3). Operators expect
Ctrl+Z, and on a Mac they expect ⌘Z: today every shortcut is Ctrl, Mac included.

## What Changes

- **Undo / Redo** of every edit to what the show saves (patch, groups, cues, scenes, effects,
  chases, Park, outputs), one step per edit gesture or named action, applied in place: nothing
  stops playing, and undo opens the panel where the change was made.
- An **Edit** menu (Undo *step*, Redo), greyed when empty. Keys: Ctrl+Z, Ctrl+Shift+Z and
  Ctrl+Y outside a Mac (⌘Z, ⇧⌘Z on a Mac). In a text field they keep undoing the typing.
- History for the session only, capped, cleared when another show opens.
- Recording costs nothing during playback: no proxies, a flag checked in the saved fields'
  setters and the pools' add, delete and move.
- **Platform shortcuts**: on a Mac every Ctrl shortcut is ⌘ and menus show the Mac symbols
  (⌘ ⇧ ⌥ ⌃); elsewhere Ctrl+… as today.
- The 3D view's undocumented Ctrl+Z (apply a gizmo move, already applied on release) is removed
  so Ctrl+Z always undoes.

## Capabilities

### New Capabilities

- `undo-redo`: what can be undone, steps, keys and menu, in-place application, history lifetime.

### Modified Capabilities

- `uikit`: shortcuts follow the platform (⌘ on a Mac, Ctrl elsewhere) in keys and labels.

## Impact

- Showfile format: none (history is never saved).
- Unsaved marker: undoing back to the last save clears the `*`.
- Live playback/timing: none; no per-tick work, edits recorded at human rate only.
- WSC output: none (undone values are sent as any edit).
- Visualizer: undoing a move or patch updates the 3D view as an edit does; its Ctrl+Z goes.
- Web vs Electron: same; the platform is read from the browser in both.

## Out of scope

- A history panel or named list of steps.
- Undoing playback, the programmer, masters, tempo or the view (selection, open panels).
- Keeping history across reloads (12a's recovery and versions cover that).
- A platform-aware manual: it states the ⌘ rule once instead.
- Show lock (12c, deferred).

Manual: `reference/shortcuts` (Edit menu keys, the ⌘ rule), `getting-started/interface#toolbar`
(Edit menu), `rig/showfiles` (undo next to recovery and versions), `interface/visualizer` (no
Ctrl+Z), `reference/glossary` (Undo step); preset `toolbar-menus`.
