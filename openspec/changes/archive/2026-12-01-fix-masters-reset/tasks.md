# Tasks

## 1. Engine (models/DMX)

- [x] 1.1 `Master.restore()` (grand master and group knobs to full, Isolate, Blackout, DBO off),
  called by `Show.clearShowData()`. Verify: "Opening a show after DBO" in the app.
- [x] 1.2 `app:check`: the `masters` scenario opens the demo show again after DBO and a lowered
  grand master and finds them at full. Verify: `npm run app:check -- --only masters` passes.

## 2. Docs and checks

- [x] 2.1 The epic marks unit 4b as dropped for now. Verify: the row reads so.
- [x] 2.2 `npx eslint` on touched files is clean.

## Workflow follow-up

- Branch `fix/masters-reset-on-load`; PR into `epic/show-control`.
