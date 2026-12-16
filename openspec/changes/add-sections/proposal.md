# Proposal

Epic: `openspec/epics/console.md`, unit 5 (decisions D4, D5, D7, D10).

## Why

The show has no object of its own. Master rows are positions ("C - 1"): unnamed, in no order an
operator can run, and an empty cell silently stops its group when the row starts. Theatre and
corporate users have no running order to GO through (cue lists inside chases were dropped as
confusing); busking users can't tell which row is the chorus.

## What Changes

- Master rows become **Sections**, in the UI and the manual: the group pool's master column is
  **Sections**, each row with a **name** (double-click to rename; "Section 1" by default) and a
  **colour**.
- The rows' order is the show's **running order**: **GO** starts the section after the one
  playing (the first when none), **Back** the one before. Both are targets for the console and
  later controllers; the section playing is marked in its column.
- Dragging a section reorders it: its chase in every group moves with it.
- A group with no chase on a section is explicit: **stop** (the default, as today: it stops when
  the section begins) or **keep** (it plays on), set by clicking its empty cell, as Ableton's stop
  buttons.
- Launching a section stays one press handing over group by group (unit 4); its chases play
  together with what was pressed after them by the families rules.
- Addresses don't change (`lighting.master.row.<n>`), so console keys keep their bindings.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `master`: Master rows become Sections (name, colour, order, stop or keep cells, GO and Back).
- `control-targets`: GO and Back targets; a section's name in its target.
- `showfile`: sections' names, colours and kept cells are saved.

## Impact

- Showfile: a new `sections` key (name, colour, kept groups per row); older shows open with
  unnamed sections that stop empty groups, as today, and stay saved.
- Unsaved marker: renaming, recolouring, reordering and stop/keep mark it; GO and Back don't.
- Live playback: none per tick; GO and Back press a row.
- WSC output, visualizer: none. Web vs Electron: same.

## Out of scope

- Sections referencing chases (a cell is the chase on its row; reuse is a duplicate).
- A section's own Quantize or follow time; timecode; sections on the timeline (timeline epic).
- A section list panel (the column is the list).

Manual: `programming/playback` (Master Rows → Sections, GO and Back), `concepts/index` (Master →
Sections), `getting-started/interface#group-pool`, `interface/console` (targets),
`reference/glossary` (Section, GO), `rig/showfiles` (the demo's rows).
