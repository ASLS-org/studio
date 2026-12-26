# Design

## Context

`Show.persistLocally()` writes the showfile text to `localStorage`, which Chrome, Electron, Firefox
and Safari cap at about 5 million characters. `ShowStore` (`models/DMX/show.store.js`, IndexedDB
`asls-shows`) already keeps the recovery copy and the versions, 7 MB texts included (about 35 ms
measured). Every open (`loadFromData`) ends with that write, and `loadFromFile` swallows errors
before the page reloads.

## Goals / Non-Goals

**Goals:** one place for the saved show, no loss at the switch, no silent failure.

**Non-Goals:** a smaller showfile, undo history kept across a failed open, a fallback for browsers
without IndexedDB (they can't keep versions, songs or GDTF files either).

## Decisions

1. **The saved show is a second record of the `recovery` store**, key `saved`: `{ at, data }`.
   A store of its own needs a new database version. An older Studio open in another tab would block
   that upgrade and hang this one at startup, and would then refuse to open the database.
2. **The old copy is carried over only when nothing is saved yet, and never removed.** An older
   Studio writes its demo there when it finds nothing: reading it again would put that over the
   operator's show. Carrying over leaves the recovery copy, and keeps the old save's time.
3. **Loading never saves.** `loadFromData` loses its `persist` option. `Show.openShow(data, name)`
   loads then saves, for a file, a template and a version. If either fails, it loads the previous
   show back from its text and restores the last save's text, so `*` and recovery still hold.
4. **Cheap checks come first.** A file that isn't JSON, or has no `fixtures` and `universes` lists,
   is refused before the show is touched. Loading in place stays the real check: writing the file
   and reloading straight away would only find a broken show once the old one is gone.
5. **`persistLocally()` is async and rejects with a short reason.** Callers add what it means for
   the operator. `_savedSnapshot` and `savedAt` (now in memory) change only once written. The
   recovery timer stops first, so a pending copy can't be dated after the save.
6. **One view helper** (`views/utils/open.show.js`) for the three ways to open: run, reload; on
   failure put the view back, hide the loader, report.
7. **Startup** reads the saved show. If that fails, the demo opens without being saved.
8. **Persistent storage** is asked for on the operator's own save, through a helper shared with the
   audio store. Firefox shows a prompt for it, which must not greet a first visit.

## Risks / Trade-offs

- [A tab closed within milliseconds of Ctrl+S] → the recovery copy, written as it closes, is
  offered at the next start.
- [A failed open stops playback, the undo history and gateways connected by hand] → only after the
  cheap checks passed; opening any show does the same.
- [The old copy keeps up to 5 MB] → no more than today, and it is what an older Studio opens.

## Migration Plan

None to run: the first start carries the save over. Going back to an older Studio opens the show as
it was at that moment; later saves are only seen by this version, or through an exported file.
