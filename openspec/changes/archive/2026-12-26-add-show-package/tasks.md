# Tasks

## 1. Engine (models)

- [x] 1.1 `ShowPackage.assets` / `write` (design §§ 1–3, 7, 8). Verify: an export with a GDTF fixture
  and two songs passes `unzip -t`, its files identical to the ones imported; a cue plays on while it
  is written, with no main-thread block over 50 ms but the read of a very large song.
- [x] 1.2 `ShowPackage.read` / `install`, used by `Show.loadFromFile` (§§ 4–6); the name without
  `.asls` (§ 10). Verify: opened in an empty profile nothing is asked for; opened twice, each store
  holds one copy; a damaged song is asked for; with no room the show stays.

## 2. UI (views)

- [x] 2.1 `views/utils/export.show.js` and `popup.export.vue` in place of `popup.saveas.vue` (§ 9);
  size helper. Verify: popup looks right in the running app (screenshot shown to the operator);
  nothing to choose downloads at once.

## 3. Checks

- [x] 3.1 `check-app.mjs`: scenario `export` for the spec's scenarios. Verify:
  `npm run app:check -- --only export`.
- [x] 3.2 Full `app:check`, scenarios two at a time, timing ones alone, demo included. Verify: no
  failure.

## 4. Docs

- [x] 4.1 Manual: `rig/showfiles` (export, opening, songs, moving a show), `rig/fixtures` (missing
  fixtures), `programming/timelines` (Adding Songs), `introduction/index` and `installation`,
  `reference/troubleshooting`, `reference/glossary`. Verify: pages read in
  `npm run docs:manual:serve`; the preview check runs once on `epic/timeline`.
- [x] 4.2 AI context: `models/DMX/CLAUDE.md` (exports), `views/CLAUDE.md` (`export.show.js`), root
  `CLAUDE.md` (`app:check` line), coverage map in skill `user-manual`. Verify: paths named exist.
- [x] 4.3 `npx eslint` on all touched files is clean.
