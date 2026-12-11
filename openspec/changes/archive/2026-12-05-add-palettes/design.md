# Design

## Context

- **Scenes** (`scene.model.js`): one `FixtureValue` per fixture. It holds an entry per channel
  (`value`, `active`). `writeEntry(index, value)` sets and activates an entry, with undo.
  `Scene.update` writes the active entries each tick.
- **Programmer** (`programmer.js`): `channel.programmed`, never saved. `Programmer.program`
  writes one channel.
- **Record** (`record.js`, unit 7): writes held values into scenes in one `History.step`.
- **Cue pool line** (`views/utils/cue.previews.js`): `sceneSummary` builds the line, cached per
  cue by a Vue `computed`.

## Goals / Non-Goals

**Goals:** links with no per-tick cost; older showfiles load unchanged; one undo step per action.

**Non-Goals:** palettes inside palettes, intensity palettes, effects.

## Decisions

1. **Copy, then link.** A linked fixture keeps real values in its scene entries, plus the
   palette's id in `FixtureValue.palettes` (`{ colour: 3 }`). An update copies the palette's
   values into every linked entry. Playback doesn't change at all.
   *Alternative:* scenes read the palette while playing. Rejected: a lookup per channel per tick,
   and older Studio versions would lose the values.
2. **Models.**
   - `palette.model.js`, `Palette`: `id`, `name`, `family` (a family key) and `values`
     (`{ [fixtureId]: { type, channels: { [index]: value } } }`, fine channels included).
     `name` and `values` are saved fields with `History.record`.
     `Palette.typeOf(fixture)` = `source/manufacturer/model/mode`.
     `valuesFor(fixture)` returns the fixture's own values when its saved type still matches
     (a reused fixture id never takes another type's values), else those of a saved fixture of
     the same type, else `null`.
   - `palette.pool.model.js`, `PalettePool`: `palettes`, `addRaw`, `getFromId`, `delete`,
     `insert`, `clearAll`, `genId`, with undo through `History.change`, like `GroupPool`.
3. **Operations in `palettes.js`** (like `record.js`):
   - `capture(fixtures, family, read)`: the channels of the family, read through
     `read(fixture, index)`. The stage reads `channel.output` (what is sent); the scene editor
     reads active entries.
   - `applyLive(palette, fixtures)`: `Programmer.run` → `Programmer.program` per channel, then
     `Programmer.links` notes `fixtureId → { family: paletteId }`.
   - `applyScene(palette, fixtureValues)`: turns off the family's entries, writes the
     palette's, and sets the link.
   - `update(palette, values, groups)`: sets `values`, then rewrites every linked fixture value
     in the groups' scenes.
   - `remove(palette, pool, groups)`: unlinks, then deletes.
   - Each runs in `History.step`.
4. **Saving.** `Show.showData.palettes` and `preparePalettes()` on load; `clearShowData` clears
   the pool. `Scene.showData` writes `palettes` per fixture value only when it isn't empty, so
   older shows' saved data stays byte-identical. `set fixtureValues` reads it back.
5. **Breaking a link** happens in the scene editor's handlers (channels, colour picker,
   pan/tilt): after writing, the edited family is unlinked on those fixture values. Record and
   updates write through `writeEntry` without unlinking.
6. **Record's link.** For each recorded fixture and family, `Programmer.links` gives a palette.
   If `valuesFor(fixture)` equals its held values, the new or updated fixture value links to it.
   `Programmer.clear` / `clearChannel` / `reset` / `drop` forget the links they cover.
7. **UI.**
   - `modifiers/_widgets/modifier.widget.palettes.vue`: laid out like the cue pool's columns,
     three of them. A colour palette's row shows its colour as the list's colour dot; the
     others show the family icon.
   - Header actions RENAME and UPDATE act on the row clicked last (kept in the widget, like the
     Outputs lists' marked rows).
   - ADD and RENAME open `modifier.popup.palette.vue` (a name field, like Add Cue).
   - The widget emits `apply`, `add` and `update`. Each panel does the reading and writing for
     its mode.
8. **Value line.** `sceneSummary` returns the palette's name when every fixture value with
   active entries in the cue's family links to the same palette. It reads names from the
   show's palette pool, so a rename shows at once.

## Risks / Trade-offs

- [An update rewrites many scenes] → one pass over scenes with the link, not per tick.
- [A deleted fixture stays in `values`] → harmless; its saved type keeps a reused id from taking
  its values.
