# Tasks

## 1. Engine (models/DMX)

- [x] 1.1 `show.store.js` (IndexedDB `asls-shows`: recovery, versions with the 10-per-name cap).
  Verify: from the console, add 11 versions of one name: 10 remain, newest first; recovery
  write, read, clear.
- [x] 1.2 `Show`: `loadFromData(data, { persist })`, `savedAt`, recovery writes after edits settle
  and on `beforeunload`, cleared on save. Verify: "A crash after an edit" (the record is there 2 s
  after an edit, gone after Ctrl+S); playing cues writes nothing.

## 2. UI (views)

- [x] 2.1 Startup and the Recover Show popup (Recover, Discard). Verify: "Recover", "Discard"; no
  popup after a clean save.
- [x] 2.2 Ctrl+S keeps a version; File → Versions… popup (list, Restore). Verify: "Restoring an
  earlier save", "Ten kept".
- [x] 2.3 Show both popups to the user and wait for their OK before the checks below.

## 3. Checks

- [x] 3.1 `app:check`: a `recovery` scenario: an edit then a reload offers recovery, Recover
  (unsaved `*`, the edit back), Discard (a version), Ctrl+S adds a version, Restore, the cap of 10.
  Verify: `npm run app:check -- --only recovery` passes.
- [x] 3.2 Full `npm run app:check` and `npm run docs:manual:check`, each run alone, after the user's
  OK. Verify: both pass.

## 4. Docs and AI context

- [x] 4.1 Manual: `rig/showfiles.md` (recovery, versions), `getting-started/interface.md` (the File
  menu, if listed), `reference/glossary.md` (Version). Verify: `docs:manual:check` passes (3.2).
- [x] 4.2 AI context: `src/models/DMX/CLAUDE.md` (the show store, `loadFromData` persist option),
  root `CLAUDE.md` rule 2 if needed, the user-manual coverage map, the epic's unit 12 row (12a).
  Verify: every path and symbol named exists.
- [x] 4.3 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Branch `feat/add-autosave-versions` off `epic/show-control` (done; its first commit marks unit 5
  dropped).
- The user retests; archive only on their approval (sync `showfile`), then PR into
  `epic/show-control`.
