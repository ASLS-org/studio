# Tasks

## 1. Engine (models/DMX)

- [x] 1.1 `models/DMX/record.js`: `recordable()` (groups with held fixtures, their count and
  families) and `record({ group, families, into, merge })` writing through `writeEntry` (fine
  channels too); Replace turns off the family's other entries; new scenes via `group.addCue`.
  Verify: from the console, record a hand-set colour into a new scene of Group 0; the scene's
  showData has exactly those fixtures' colour entries active.
- [x] 1.2 One undo step "Record": Undo deletes new scenes or restores the scene's values; Redo
  puts them back. Verify: Edit → Undo after a record, then Redo; `app:check --only undo` passes.
- [x] 1.3 Stage still: recorded scenes not playing start at full (`fadeFrom = 1` once), the
  recorded channels leave the programmer, other values stay. Verify: capture the universe frame
  before and after Record (console); identical; the channels' source shows playback.

## 2. UI (views)

- [x] 2.1 Record header action in the channels widget's live mode (disabled while nothing is
  held), and the Record popup (`universe.modifier.popup.record.vue`) laid out like Add Cue.
  Verify: screenshot of the header and the popup at 1440×900, shown to the user before the full
  checks (approved 2026-12-04).
- [x] 2.2 Popup behaviour: Group (last opened group first) with its fixture count, families
  ticked, Into (New cue, or a scene of the one family ticked), Merge or Replace for a scene;
  Record closes it. Verify: in the running app, record blue into Group 0 and see the new scene
  in its Colour column, playing.

- [x] 2.3 Preferences → Record with Ctrl+Shift+R, the popup moved to the toolbar (app-owned).
  Verify: with fixtures hand-set and the group view open, Ctrl+Shift+R opens Record; with the
  programmer empty it does nothing.

## 3. Checks (scripts)

- [x] 3.1 `app:check` scenario `record`: new cue, two families, Merge, Replace, undo, the frame
  unchanged across Record, other values kept, the shortcut. Verify: `npm run app:check -- --only record`.

## 4. Docs

- [x] 4.1 Manual: `programming/scenes` (a "Recording from the stage" section),
  `programming/playback` (The Programmer: Record), `reference/glossary` (Record), `reference/shortcuts`
  (Ctrl+Shift+R); coverage map row for the new popup in skill `user-manual`. Verify in `npm run docs:manual:serve`;
  `npm run docs:manual:check` passes.
- [x] 4.2 AI context: `src/models/DMX/CLAUDE.md` (record.js in the programmer line), epic rows
  7 (scope, status) and 10 (no 44/s cap). Verify: every path named exists.
- [x] 4.3 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Full `npm run app:check` and `npm run docs:manual:check` after the UI is approved.
- Archive with spec sync, commit, PR into `epic/show-control` on the user's approval.
