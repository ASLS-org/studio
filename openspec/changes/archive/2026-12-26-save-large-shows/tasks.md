# Tasks

## 1. Engine (models)

- [x] 1.1 `ShowStore.writeSaved` / `readSaved` (design § 1), `Show.loadSaved()` with the carry-over
  (§ 2), `savedAt` in memory, no `localStorage` write left in `show.model.js`. Verify: a 7 MB show
  saves and reopens; a show seeded in the old place opens, then a later one there is ignored.
- [x] 1.2 `persistLocally()` async with a readable reason (§ 5). Verify: with a store that refuses
  writes, it rejects, `*` stays and the stored show is unchanged.
- [x] 1.3 `openShow` for files, templates and versions, `persist` option removed, showfile check
  before loading (§§ 3, 4). Verify: a wrong file, a showfile with an unknown fixture and a refused
  write each leave the previous show with its unsaved change.
- [x] 1.4 `models/utils/storage.js` (persistent storage, once a session), used by the audio store
  and the operator's save (§ 8). Verify: asked for on Ctrl+S, not at a first start.

## 2. UI (views)

- [x] 2.1 `views/utils/open.show.js` used by Load Showfile, New Showfile and Versions; Ctrl+S
  reports a failed save and then keeps no version (§ 6). Verify: each message in the running app
  (screenshot).
- [x] 2.2 Startup (`app.activity.vue`) and `/visualizer` read the saved show; an unreadable one
  isn't replaced (§ 7). Verify: with IndexedDB refused at startup the demo opens with a message,
  and the saved show is back at the next start.

## 3. Checks

- [x] 3.1 `check-app.mjs`: seed and read the saved show through one helper; new scenarios `saving`
  and `opening` for the spec's scenarios (a full disk is simulated: Chrome's quota override has no
  effect in headless Chrome). Verify: `npm run app:check -- --only saving --only opening`; the
  update from the older build tested once by hand, both builds at one address in one profile.
- [x] 3.2 Full `app:check`, scenarios two at a time, `panels` and `modes` alone. Verify: no failure.

## 4. Docs

- [x] 4.1 Manual: `rig/showfiles` (Where Your Show Lives, Opening a Showfile),
  `reference/troubleshooting` (Saving and Showfiles). Verify: pages read in the manual server; the
  preview check runs once on `epic/timeline`.
- [x] 4.2 AI context: `models/DMX/CLAUDE.md` (show copies), `views/CLAUDE.md`, root `CLAUDE.md`
  (`app:check` line), skill `run-studio` (boot, fresh state), `openspec/config.yaml` (Show).
  Verify: no mention of the show in `localStorage` left but the carry-over.
- [x] 4.3 `npx eslint` on all touched files is clean.
