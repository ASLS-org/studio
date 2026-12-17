# Design

## Context

Master rows are positions: a row is chase `id` *n* in every group (`Master.cueRow(n)`, the group
pool's master column built from `poolsize`), with no data of its own. A row started stops each
group with no chase on it when the row's first chase begins (`rowStarts`). Chases move between rows
by setting their `id` (the group pool's drag). Mockups (2026-12-16, variant B approved): names and
colour marks in the column, **◀ GO** in the master column's free Isolate place, stop square or
dashed keep square on empty cells.

## Goals / Non-Goals

**Goals:** sections with a name, a colour and kept cells, saved and undoable; GO and Back as
buttons and targets; moving sections as list rows; addresses unchanged.

**Non-Goals:** sections referencing chases (D5), a section's own Quantize or follow, timecode, the
timeline's markers, a section list panel.

## Decisions

1. **`models/DMX/sections.model.js`**: `Sections` (the show's, `show.sections`) holds `Section`
   objects by row, made on demand (`section(row)`); each has `name` (`''`), `color` (`null`) and
   `keep` (group ids, replaced whole), saved accessors recording undo. `showData` lists the
   sections that differ from the default (`{ row, name, color, keep }`); `load(data)` rebuilds
   them; `reset()` on clear. `Show.showData.sections`, loaded after the groups (kept group ids
   that no longer exist are dropped on read, not on load, so Undo of a group delete keeps them).
   - *Rejected:* fields on `Master` (masters are runtime, never saved).
2. **Keep in `Master.cueRow`**: `rowStarts` stops a group with nothing on the row unless
   `sections.keeps(row, group.id)`. `Master` gets the show's `sections` (set by `Show`).
3. **GO and Back** (`Master.go()`, `Master.back()`): rows holding a chase in some group, sorted; GO
   takes the first after `playingRow`, else after `lastRow` (the last row started, runtime), else
   the first; Back the last before. They press the row (`cueRow`). `canGo` / `canBack` dim the
   buttons. Not saved, not undoable.
4. **Move, as a list's row** (`Master.moveSection(from, to)`, reviewed 2026-12-16: a swap read
   oddly): `Sections.moveRow` gives every chase and section its new row (`Sections.moved`: the
   moved one lands on `to`, those between shift by one); one `History.change` whose undo is the
   move back (a chase's row is its plain `id`, not recorded field by field); a playing row follows
   (`playingRow`, `lastRow`). The master column copies `uk-list`'s drag: the number becomes a grip
   on hover, the dragged section follows the pointer, the ones it passes slide aside.
5. **Targets**: rows named by their section (`Sections.nameOf(row)`: its name, else "Section n");
   `lighting.sections.go` and `lighting.sections.back` (triggers, category Sections); the tree's
   "Master rows" category is "Sections". Addresses `lighting.master.row.<n>` unchanged. A key's
   legend for a row reads **Section** (Hold where it doesn't fit, as today).
6. **UI** (`uikit.cue.container.vue`, master column): header **Sections**; a row's title is its
   colour mark and name (unnamed: "Section n", muted); a click or a right-click emits
   `section-menu` (row) and the group pool opens `_popups/popup.section.vue` (Name, Colour: none
   or the palette; OK/Cancel, one step "Edit Section"). Renaming in place was dropped in review.
   Group columns: an empty cell kept by its section shows a dashed square;
   a right-click switches stop/keep ("Keep Group" / "Stop Group"). **◀ GO** replace the master
   column's Isolate space.

7. **Colour** (explored 2026-12-16 with mockups: by group, by section, a hybrid): a chase shows
   its own colour, else its section's once the section is named, else its group's
   (`views/utils/chase.colour.js`, `chaseColour`), in its cell, its settings, console swatches
   and the target picker. `Chase.color` is its own colour or null (Automatic, the default); its
   settings' Color offers Automatic first. A section always has a colour (`Section.color`: the
   one picked, else the palette's by row, `Section.defaultColor`, read on use as the palette
   reads its CSS tokens lazily); a moved section keeps its colour (`moveRow` pins it). Group
   colour changes no longer copy into chases (Automatic follows). Older shows: a saved chase colour
   equal to the palette's for its row (`Chase.legacyColor`) or to its group's reads as Automatic
   (`Group.addChase`). Rack users (no named sections) get group-coloured columns; show-structure
   users get rows in their sections' colours as far as they name them; an own colour wins for
   both. Rejected: section colour on every cell as a stripe (two colours per cell, the marks on
   clips rejected before), always colouring by section (rows of unrelated colours for racks).

## Risks / Trade-offs

- A move rewrites chase `id`s, which aren't recorded field by field: `History.change` replays the
  move and its inverse, so it is undone as a whole.
- A section's data stays on its row: moving one chase by hand to another row doesn't take its
  section's name with it (sections are rows, D5).
