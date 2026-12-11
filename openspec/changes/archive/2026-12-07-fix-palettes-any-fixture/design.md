# Design

## Context

A palette stores `values`: per saved fixture, its model (`type`) and its channel values by index.
Indexes only mean something on the same model, so other models get nothing today.

## Decisions

1. **A saved `look` per palette, next to `values`.** It holds what the family means without
   channel indexes:
   - Colour: `{ rgb: [r, g, b] }`, read with `readColor` from the first saved fixture.
   - Position: `{ pan, panFine, tilt, tiltFine, panRange, tiltRange }` (ranges in degrees, or
     null when the profile doesn't give them).
   - Beam: `{ kinds: { [kind]: value } }`, one value per channel kind (coarse channels).
   `null` when nothing could be read (no mixing or no pan/tilt on the saved fixture).
2. **`valuesFor(fixture)` turns the look into channel values for that fixture**, as
   `{ [index]: value }`, through the existing write helpers (`writeColor`, `writePanTilt` with a
   collecting writer), so the rest of the code (apply, link, update, Record) works unchanged.
   Position converts the aim with the universe view's same-angle rule; `angleRange` moves from
   `views/utils/effect.scope.js` to `models/DMX/cell.access.js` (models can't import views) and
   is re-exported where it was.
3. **`capture` returns `{ values, look }`.** ADD stores both. UPDATE merges: saved fixtures whose
   model is among the new ones are dropped, the new values added, and the look replaced when the
   new one isn't null.
4. **Migration.** `Show.preparePalettes` fills a missing look from the first show fixture of a
   saved model. The saved snapshot is taken after loading, so the show stays saved.
5. **Family limits are the panel's.** The widget gets `family` (only that column applies, the
   others' lists are `disabled`) and `savable` (families ADD and UPDATE accept). The universe
   view passes no `family` and the families its selected fixtures have channels in; the scene
   editor passes the scene's family, savable only if a selected fixture has an active value in
   it. The scene editor's apply also ignores another family's palette.
6. **Position stays angle, then DMX (the user's choice, 2026-12-07).** The angle is relative to
   the fixture's body (DMX centre = 0°), mounts aren't used, and a profile without ranges falls
   back to the same DMX values. Aiming at the same stage point (Position Tool mounts) is left for
   a later unit; the manual says how to save each model instead.
