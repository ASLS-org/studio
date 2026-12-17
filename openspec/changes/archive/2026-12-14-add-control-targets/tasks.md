# Tasks

## 1. Engine

- [x] 1.1 A permanent `uid` on `Cue` and `Chase` (8 random base-36 characters, made in the
  constructor when the data has none, saved in `showData`), checked on every way cues and chases
  are made: add, Record, `Group.loadCues` splitting an older cue, `Group.addChase` parts, Undo.
  Verify: in the running app, an older show (the demo before it is saved) opens without `*`;
  save, reload, the same `uid`s; delete a cue and undo, same `uid`; a new cue gets a new one.
- [x] 1.2 The rules into the models: `Cue.trigger()` (the play button: release an ended item's
  hold, else `cue(true)`), `Cue.hold()` / `Cue.letGoHold()` (Temporary), `Group.toggleChase(chase)`,
  `Show.togglePlay()`; the cue pool, the group pool and the toolbar call them. Verify: the cue
  pool's and group pool's buttons behave as before (`app:check --only families --only masters
  --only playing`).
- [x] 1.3 `models/DMX/targets.js`: `list`, `resolve`, `press`, `release`, `set`, `read` over cues,
  chases, Master rows, group knobs, Isolate, Blackout, the grand master, DBO, Play/Pause, Tap and
  BPM, with addresses, names, kinds and group colours as in the design; JSDoc on every export.
  Verify: from the browser console on the demo, `list` gives every target once; pressing a cue's,
  a chase's and a Master row's target plays them as their buttons do; setting a knob moves it on
  screen; nothing marks the show unsaved.

## 2. Checks

- [x] 2.1 An `app:check` scenario `targets`: every target of the demo listed once with a unique
  address; addresses unchanged after a rename, a save and reload, and a chase dragged to another
  row; a deleted cue's address resolves to nothing and a new cue doesn't take it; pressing a cue,
  a chase, a Master row and a Temporary cue (press and release) does what their buttons do and
  the app shows it; knob, grand master, Isolate, Blackout, DBO, BPM, Tap and Play/Pause act as
  their controls; `read` follows a chase started from its cell; the show stays saved and no undo
  step is added (except the BPM, as its field). Verify: `npm run app:check -- --only targets`.

## 3. Docs and context

- [x] 3.1 AI context: `src/models/DMX/CLAUDE.md` (targets.js in the map; the `uid` rule under
  Ids; the rules living in `Cue.trigger` and friends, not in widgets). Manual n/a: nothing users
  see changes until the console uses targets. Verify: every path named exists.
- [x] 3.2 `npx eslint` on all touched files is clean.
