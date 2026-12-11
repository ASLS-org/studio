# Tasks

## 1. Fix

- [x] 1.1 `Master.cueRow`: when the row's last chase ends, `playingRow` goes back to -1
  (models/DMX/master.model.js).
- [x] 1.2 The Master column reads `master.playingRow` live instead of its own copy
  (uikit.cue.container.vue). Verify in the app: start a row of One Shot chases, let them end,
  click the row once: it starts again and its button lights.

## 2. Checks

- [x] 2.1 `npx eslint` on the touched files is clean.
