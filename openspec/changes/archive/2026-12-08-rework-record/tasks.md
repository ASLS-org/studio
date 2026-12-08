# Tasks

## 1. Engine (models/DMX)

- [x] 1.1 `record.js`: replace `recordable(groups)` with `families(fixtures)` (the families the
  fixtures have, and those holding hand-set values). Verify: in the running app's console, it
  returns Colour as hand-set after setting a colour by hand on Group 0's fixtures.
- [x] 1.2 `record.js`: `record()` takes the fixtures to record, writes every channel of each
  ticked family at `programmed ?? value.DMX` (fine channels included), keeps Merge, Replace and
  the palette link, and stays one undo step. Verify: with a Position effect playing and nothing
  hand-set, recording Position for Group 0 gives a scene that, played alone, puts the heads where
  the effect had them; Undo removes it.
- [x] 1.3 `record.js` and `cue.model.js`: no playback and no programmer release after recording,
  and remove `Cue.startAtFull()` (no caller left). Verify: fixtures set to blue by hand over a red
  scene stay blue; the new scene is not playing; the channels still show the programmer (violet).
- [x] 1.4 Masters left out. Verify: with the grand master at 50% and an Intensity scene at 255,
  recording Intensity gives a scene at 255.

## 2. UI (views)

- [x] 2.1 Toolbar: RECORD and CLEAR blocks after TAP TEMPO, styled like it. CLEAR shows the count
  of fixtures holding hand-set values and is greyed at 0; RECORD is greyed when the show has no
  group. Remove Record and Clear programmer from Preferences; register Ctrl+Shift+R and
  Ctrl+Shift+C with `$keyboard.addShortcut` (removed on unmount). Verify: screenshot of the toolbar
  with 0 and with 3 fixtures hand-set, shown to the user before going further; both shortcuts
  work from the universe and group views.
- [x] 2.2 `popup.record.vue`: every group of the show (the open group first, else the first group
  holding a selected fixture), **Fixtures** (Selected / Whole group, Selected unavailable when
  none of the group is selected), families ticked at first per the spec. Verify: screenshot of the
  popup with two fixtures selected and with none, shown to the user; each scenario of "Record is
  always offered" checked by hand.
- [x] 2.3 Channels widget: remove the `record` header action and event; the universe fragment
  stops listening for it. Verify: the header shows Clear programmer and Unpark only.
- [x] 2.4 `scripts/app/check-app.mjs`: update the `record` and programmer checks (Record from the
  toolbar, enabled with nothing hand-set, stage capture, nothing moves after recording, CLEAR in
  the toolbar). Verify: `npm run app:check -- --only record,programmer` passes.

## 3. Docs

- [x] 3.1 Manual: `programming/scenes` (Recording from the Stage: the toolbar's RECORD, what is
  saved, Fixtures, nothing changes after it, pause to freeze an effect), `programming/playback`
  (CLEAR in the toolbar, Record), `programming/patching` (Channels widget header),
  `programming/palettes` (Record keeps the link, wording), `getting-started/interface#toolbar`
  (the two blocks), `reference/shortcuts` (Ctrl+Shift+R, Ctrl+Shift+C wording). Verify: the
  pages read right in `npm run docs:manual:serve`, and `npm run docs:manual:check` passes
  (`toolbar-menus`, `fixture-channels`).
- [x] 3.2 AI context: `openspec/epics/show-control.md` (a row for this change). Verify: the
  row names the change and its status.

## 4. Finish

- [x] 4.1 Full `npm run app:check` passes, after the user has OK'd the screenshots.
- [x] 4.2 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Archive with spec sync on `feat/rework-record`, then a PR into `epic/show-control`.
