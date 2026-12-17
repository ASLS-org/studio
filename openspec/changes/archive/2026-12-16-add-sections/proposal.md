# Proposal

Epic: `openspec/epics/console.md`, unit 5 (decisions D4, D5, D7, D10).

## Why

The show has no object of its own. Master rows are positions ("C - 1"): unnamed, in no order to
run, and an empty cell silently stops its group. Theatre users have no running order to GO
through; busking users can't tell which row is the chorus.

## What Changes

- Master rows become **Sections**, in the UI and the manual: the group pool's master column is
  **Sections**, each row with a **name** (unnamed, it reads "Section" and its number) and a
  **colour**, set in a Section popup (a click or a right-click).
- The rows' order is the show's **running order**: **GO** starts the section after the one
  playing (the first when none), **Back** the one before, from a **◀ GO** pair in the column's
  free Isolate place. Past the last (first) section they dim and do nothing. Both are targets for
  the console and later controllers.
- Sections reorder as a list's rows (a grip on hover), their chases in every group with them.
- A group with no chase on a section is explicit: **stop** (the default, as today: it stops when
  the section begins; its cell shows the stop square) or **keep** (it plays on; a dashed square),
  switched by right-clicking its empty cell, as Ableton's stop buttons.
- Launching a section stays one press handing over group by group (unit 4).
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
