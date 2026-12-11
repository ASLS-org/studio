# Design

## Context

- **Saving today.** `Show.persistLocally()` writes `genShowFile()` to localStorage
  (`ASLS_STUDIO_SHOWFILE`) and makes it the snapshot `refreshSaveState()` compares with. Ctrl+S
  (toolbar `saveLocal`) calls it. `loadFromData()` always ends with `persistLocally()`.
  `loadShowFile()` and New Showfile go through it too.
- **Startup.** `app.activity.vue` `setup()` loads localStorage, else the demo show.
- **The unsaved marker.** The toolbar re-checks `refreshSaveState()` 250 ms after `pointerup`,
  `keyup` or `change` (`SAVE_STATE_EVENTS`); model code calls it after edits too.
- **IndexedDB** is already used for imported GDTF files (`models/fixtures/gdtf.store.js`, database
  `asls-fixtures`), in the browser and in Electron.

## Goals / Non-Goals

**Goals:**
- Never lose more than a few seconds of edits.
- Never overwrite the last save without Ctrl+S.

**Non-Goals:**
- Undo, a lock, cloud copies, files on disk.

## Decisions

### 1. `models/DMX/show.store.js`: IndexedDB `asls-shows`

Built like `gdtf.store.js` (one open per session, a promise per request). Two stores:

- `recovery`, one record (key `current`): `{ name, at, savedAt, data }`, where `data` is the
  showfile JSON string.
- `versions`, autoIncrement, an index on `name`. Records are `{ id, name, at, kind, size, data }`.
  `kind` is `saved`, `discarded` or `restore`.

API: `writeRecovery(record)`, `readRecovery()`, `clearRecovery()`, `addVersion(record)` (then
drops that name's oldest beyond 10), `listVersions(name)` (newest first, without `data`),
`readVersion(id)`. Failures (private mode, quota) are reported once through `app_error` and never
block saving to localStorage.

### 2. Recovery writes

- `Show.refreshSaveState()` already decides saved or not. When the show is unsaved after it, the
  show schedules `writeRecovery` 2 s later (a timer reset by each new call: one write per pause in
  editing). The record is `{ name, at: Date.now(), savedAt, data: genShowFile() }`.
- `persistLocally()` stores `savedAt` (localStorage `ASLS_STUDIO_SAVED_AT`) and clears recovery.
- On `beforeunload`, an unsaved show writes recovery at once (best effort: the timed writes
  already cover a crash).
- Playback never changes `showData`, so it never triggers a write.

### 3. Startup and the Recover Show popup

- `setup()` loads localStorage as today, then reads recovery. When `recovery.at > savedAt`, it
  opens the **Recover Show** popup (named modal, owner `app`), showing the show's name and both
  times.
- **Recover:** `loadFromData(JSON.parse(data), { persist: false })`. The localStorage copy
  stays the last save, `_savedSnapshot` is set from it, and `refreshSaveState()` shows the `*`.
  The recovery copy stays until the next save.
- **Discard** (`Show.discardRecovery`): `addVersion({ kind: 'discarded', data })`,
  `clearRecovery()`. The show already loaded (the last save) stays. Closing the popup with × or
  Escape discards too, so the choice is always made once.
- `loadFromData(data, { persist = true })`: the new option skips the final `persistLocally()`
  and sets `_savedSnapshot` instead. Startup's `loadFromLocalStorage()` passes it too: rewriting
  the saved show would date it after the recovery copy and drop it, so a reload while the popup
  shows would lose the changes. File open, New show and the demo still persist.

### 4. Versions

- The toolbar's **Save Showfile Locally** (Ctrl+S) calls `persistLocally()`, then
  `addVersion({ kind: 'saved' })`. Loads and New Showfile don't add versions: they aren't the
  operator saving.
- **File → Versions…** opens `popup.versions.vue`: a `uk-popup` whose body is a header line (the
  show's name, "n kept"), then a `uk-list` of the versions (date and time, kind, size in KB),
  copying the New Project popup's list. Footer: **Close**, and **Restore** (the light OK button,
  disabled until a row is selected).
- **Restore:** `addVersion({ kind: 'restore', data: genShowFile() })`, then
  `loadFromData(version)`. That one does save: the restored show becomes the last save, and the
  previous one is listed.

### 5. Times

Shown as "Today 21:42", "Yesterday 23:40", else a short date ("Nov 28 21:42"), via one helper in
`views/utils/` shared by both popups.

## Risks / Trade-offs

- **[Storage refused]** In private browsing IndexedDB may be unavailable or tiny. Recovery and
  versions then fail with one error message, and saving keeps working.
- **[Two tabs]** Two Studio tabs share the same storage and would overwrite each other's recovery.
  Studio already shares one localStorage slot this way; out of scope.
- **[Large shows]** A version is the whole showfile (tens to hundreds of KB). Ten per show is
  small for IndexedDB.
