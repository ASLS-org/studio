# Tasks

## 1. Engine (models/DMX)

- [x] 1.1 `angleRange` moved to `cell.access.js`, re-exported from `effect.scope.js`.
- [x] 1.2 `Palette.look` (saved when not null) and `valuesFor` falling back to it (colour mix,
  same angle, beam kinds). `capture` returns `{ values, look }`; `update` merges by model.
  Verify: console: a palette from a MAC Aura puts blue on a generic RGB par; update from the par
  keeps the MAC Aura's values.
- [x] 1.3 `preparePalettes` fills a missing look. Verify: a show saved with a look-less palette
  reopens saved, and the palette works on a par.

## 2. UI (views)

- [x] 2.1 Widget props `family` and `savable`: other families' lists disabled, ADD and UPDATE
  greyed out with nothing to save; swatch from the look. Both panels pass them; the scene
  editor's apply ignores other families. Verify: screenshots shown to the user.

## 3. Checks and docs

- [x] 3.1 `app:check` scenario `palettes`: another model takes the palette, a Position scene
  greys out Colour, ADD greyed out with nothing to save, update keeps other models.
- [x] 3.2 Manual `programming/palettes`; `npx eslint` on touched files.

## Workflow follow-up

- Full `npm run app:check` and `npm run docs:manual:check` after the UI is approved.
- Archive with spec sync; commit onto `feat/add-palettes` (PR #94) on the user's approval.
