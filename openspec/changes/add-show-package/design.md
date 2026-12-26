# Design

## Context

Exports are the showfile text in a `data:` link. Imported GDTF files are in IndexedDB
`asls-fixtures` (`GDTFStore`, by fixture type) and songs in `asls-audio` (`AudioStore`, by SHA-256).
The showfile names both, and opening asks for what is missing. `fflate` is already used to read
GDTF files.

## Goals / Non-Goals

**Goals:** one file that opens complete on another computer; no change to `show.json`; no
stutter in a show that plays while it is exported.

**Non-Goals:** a manifest, encryption, exporting straight to disk, files over 2 GB.

## Decisions

1. **Layout:** `show.json`, `fixtures/<manufacturer> <name>.gdtf`, `music/<file name>`. No manifest:
   a GDTF file says what it is, a song is known by its content. Names are for people, so
   characters a disk refuses become `_`, and a second file with the same name gets ` (2)`.
2. **One module**, `models/DMX/show.package.js` (`ShowPackage`): `assets(show)` lists what the show
   uses on this device and what is missing; `write(showfile, assets)` gives a `Blob`; `read(file)`
   gives its content, or null when it isn't a zip; `install(content, showData)` adds the files.
3. **Writing** streams through fflate's `Zip`: `show.json` compressed (about ten times smaller), the
   rest stored (already compressed, or not worth the wait). One file is read at a time and added in
   256 KB steps, each kept as a `Blob` and read back before the next. That gives the page a turn, and
   tells when the browser has no room left: a blob that doesn't fit only fails when read, so the
   download would fail without a word. Measured: 300 MB in 1.9 s, `show.json` steps under 30 ms.
   Taking a song out of the storage is one block of about 60 ms per 100 MB.
4. **Reading** uses the archive's central directory (`unzipSync` with a filter), one file at a time.
   fflate's streaming reader looks for zip marks in stored files, and a `.gdtf` is itself a zip.
   The file is recognised by its first bytes, not its extension, since browsers rename downloads.
5. **Files are checked by what they are.** A song is added only when its content is one the show
   plays, under the name its clip gives. A GDTF file goes through `FixtureLibrary.importGDTF`, which
   keeps the newer revision. One that can't be read is skipped: the show then asks for it.
6. **Files first, then the show.** They are added before the show open is touched, so a full disk
   refuses the file and leaves the show playing. Files added before a failure stay on the
   device, as any import does.
7. **Export never depends on storage.** A failed save tells the operator to export: a store that
   can't be read counts its files as missing. A file that fails while it is written stops the
   export, named, so nothing is left out unseen.
8. **2 GB at most**, told before writing: browsers can't all read more in one piece on opening. A
   browser may hold less (headless Chrome: 500 MB); then the step that didn't fit says so.
9. **UI:** the toolbar lists the assets first. With none used it exports at once; else it opens
   `popup.export.vue`, which replaces the empty `popup.saveas.vue`. Both call
   `views/utils/export.show.js` (write, then download through a `blob:` link). Sizes use one helper,
   shared with Versions and the audio clip panel.
10. **Names:** a show is named after its file, without `.asls` as without `.json`.

`showData` is unchanged. `Show.loadFromFile` reads the content, installs the files, then calls
`openShow` as before. No Live animation and nothing per tick.

## Risks / Trade-offs

- [Adding a long song takes a second or two: decoded, tempo estimated] → the loading screen says
  which one; songs already there are recognised at once.
- [Older versions of Studio can't open `.asls`] → `show.json` can be taken out of the zip.
- [Songs in a file sent to someone] → the popup shows Music and its size, and can leave it out.
