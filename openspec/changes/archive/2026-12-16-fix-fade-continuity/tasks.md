# Tasks

## 1. Engine (models/DMX)

- [x] 1.1 `claims.js`: `anchor(slot)` on hand-overs (new top, retarget, releasing back to
  playing), `offset` shrunk in `settle`, cleared at rest and on reset. Verify: the toggle probe on
  Wash 1 L shows no jump at a stop mid-fade, a re-press, or Cold over Red.
- [x] 1.2 `cue.model.js`: `assertHand` fades back in from the stage; `hold` / `letGoHold`
  momentary (`heldPlay`); `toggle` clears it. `targets.js`: held press → `hold`, release of any
  cue → `letGoHold`. `console.widget.vue`: a Hold key's release goes through `Targets.release`
  first. Verify: a covered Red Out fades back over 1 bar; a Hold key on Red Out already on leaves
  it on.
- [x] 1.3 `app:check` scenario `smooth`: every tick of a wash sampled through a stop mid-fade, a
  re-press, back-and-forth presses, Cold over Red, a covered key fading back, a Hold key on a look
  already on, and Release mid-fade; no non-snap channel steps more than its fade allows. Verify:
  `npm run app:check -- --only smooth`.

## 2. Regression and docs

- [x] 2.1 Run `rules`, `families`, `loops`, `timing`, `targets`, `console`, `masters`, `demo`.
  Verify: all pass.
- [x] 2.2 Manual: `interface/console` (a covered key fades back; Hold is momentary),
  `concepts/timing` (fades start where the stage is), `reference/glossary` (Assert). Verify: pages
  read in `npm run docs:manual:serve`.
- [x] 2.3 AI context: `src/models/DMX/CLAUDE.md` (Merge: hand-overs anchor a correction). Verify:
  every symbol named exists.
- [x] 2.4 `npx eslint` on all touched files is clean.
