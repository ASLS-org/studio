# Proposal

Follows `save-large-shows`. Needs the audio store of `add-timeline-audio` (epic `timeline`, listed
there as a candidate).

## Why

A show on its timeline is more than its showfile: moving it to another computer means finding and
copying each song and each imported fixture file by hand, then giving them one by one when asked.
One forgotten file and the show opens incomplete at the venue.

## What Changes

- **Export Showfile** writes one `.asls` file: a zip holding the showfile (`show.json`, as today),
  the imported GDTF files the show patches, and the songs its timeline plays, as imported.
- When the show has songs or imported fixtures, a small **Export Show** popup lists both with their
  number of files and size. Each can be left out. A song missing on this computer is named there,
  and the export goes on without it. With nothing to leave out, the file downloads at once.
- **Load Showfile** opens a `.asls`: its fixtures and songs are added to this computer first, so
  nothing is asked for. A fixture or song already there isn't added twice, and a newer fixture
  revision on this computer is kept.
- Anything left out of the file is asked for on opening, as today.
- `.json` showfiles open as before.

## Capabilities

### New Capabilities

### Modified Capabilities
- `showfile`: exporting and opening a show with its assets; showfiles still never embed them.

## Impact

- Showfile: `show.json` keeps today's format. Exports change from `.json` to `.asls`, which older
  versions of Studio can't open. For them, or for scripts reading showfiles, `show.json` can be
  taken out of the zip.
- Unsaved marker: exporting doesn't change it; a show opened from a `.asls` opens saved.
- Live playback and timing: none.
- WSC output: none.
- Visualizer: none.
- Web vs Electron: same.

## Out of scope

- Exporting the whole fixture library, or fixtures the show doesn't use.
- The fixtures that ship with Studio: every copy has them.
- Versions, unsaved changes and preferences in the file.
- Opening a `.asls` by double-clicking it, or saving straight to a file on disk.
- Songs in the demo show.

Manual: `rig/showfiles` (export, opening, songs, moving a show), `rig/fixtures` (missing fixtures),
`programming/timelines` (Adding Songs), `introduction` (Keep your work, installation),
`reference/troubleshooting`, `reference/glossary` (Showfile).
