# Proposal

## Why

Studio keeps the saved show in a part of the browser's storage limited to about 5 MB. A show of 252
fixtures and 55 scenes takes 7 MB: saving it fails, and opening its file reloads the previous show
without a word. The operator can program a large show and find they can't keep it.

## What Changes

- The saved show moves to the storage Studio already uses for versions, recovery and songs, whose
  limit follows the size of the disk (Chrome reports at least 10 GB).
- A show saved by an earlier version of Studio is carried over the first time this one starts.
- A save that fails says why. The `*` stays, and the last save is kept as it was.
- A file that can't be opened says why, and the show in Studio stays open as it was, with its
  unsaved changes.
- The browser is asked to keep Studio's storage when space runs low, on the first save.

## Capabilities

### New Capabilities

### Modified Capabilities
- `showfile`: shows of any size are saved; failed saves and failed opens are reported.

## Impact

- Showfile: format unchanged; older files open as before.
- Existing saves: carried over once, the old copy left where it is. An older version of Studio
  started afterwards on the same computer opens the show as it was then.
- Unsaved marker: the `*` goes once the show is written, well under a tenth of a second after
  **Ctrl+S** (about 35 ms measured for 7 MB).
- Live playback and timing: none.
- WSC output: none.
- Visualizer: none.
- Web vs Electron: same, both have the limit today.
- Checks: `app:check` writes and reads the saved show in the new place.

## Out of scope

- Exporting a show with its songs and fixtures (`add-show-package`).
- A smaller showfile format: scenes list every channel of each fixture, used or not. Zipped, the
  7 MB show takes 0.12 MB.
- Saving straight to a file on disk, and keeping several shows in Studio.
- Unsaved work when opening another show: it is replaced, as today.

Manual: `rig/showfiles` (Where Your Show Lives, Opening a Showfile), `reference/troubleshooting`
(Saving and Showfiles).
