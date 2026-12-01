# Proposal

## Why

Studio keeps one copy of the show, written only on **Ctrl+S**. A crash, a closed tab or a reload
loses every edit since, without a word, and there is no way back to an earlier save. Both can
wreck a show night.

## What Changes

- **Recovery.** Edits not yet saved are kept in a recovery copy a couple of seconds after each
  change and when Studio closes. At startup, when that copy is newer than the last save, a
  **Recover Show** popup offers **Recover** (the unsaved changes open, still marked unsaved) or
  **Discard** (the last save opens; the discarded changes are kept as a version). **Ctrl+S** stays
  the only real save.
- **Versions.** Each **Ctrl+S** also keeps a dated copy: the last 10 per show. **File →
  Versions…** lists them (date, kind, size); **Restore** opens the chosen one, keeping the current
  show as a version first.
- Both are kept on this device (IndexedDB), in the browser and the desktop app alike.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `showfile`: recovery of unsaved changes, versions.

## Impact

- **Code:** a show store (`models/DMX/show.store.js`, IndexedDB), `Show` (load without saving,
  recovery writes, versions on save), the toolbar (Versions…, Ctrl+S), the app's startup, two
  popups, `app:check`.
- **Showfile:** none (the format is unchanged; copies are kept beside it).
- **Unsaved marker:** a recovered show opens unsaved; recovery writes never change it.
- **Live:** none per tick; recovery writes happen after edits settle, off the tick.
- **Output, visualizer:** none. **Web vs Electron:** the same (IndexedDB in both).

## Out of scope

- Undo and redo (12b), the show lock (12c).
- Versions synced across devices or exported as files (Export stays the way to move a show).

Manual: `rig/showfiles.md` (Where Your Show Lives: recovery and versions),
`getting-started/interface.md` if the File menu is listed, `reference/glossary.md` (Version).
