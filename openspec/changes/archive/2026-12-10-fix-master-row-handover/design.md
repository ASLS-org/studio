# Design

## Context

`Master.cueRow(rowIndex)` (`models/DMX/master.model.js`) loops over the groups: it calls
`chase.cue(false)` on every chase and clears its `onEnd`, then `chase.cue(state)` on the group's
chase with that row id, counting them so the row ends when all have ended. `Chase.cue(true, onReady)`
registers its update with `Live.add(update, quantizeBeats, 60, onReady)`: `onReady` runs on the
tick it actually starts. `Group.cueChase(chase, state)` passes `stopAllChases(except chase)` as
`onReady`, which is why a single chase hands over smoothly. The Master column reads
`master.playingRow` live; the view calls `cueRow` (`uikit.cue.container.vue`).

## Goals / Non-Goals

**Goals:** a row takes over from the playing row on its chases' start, group by group, with no
dark gap; stopping a row stays immediate; the row's end detection stays right.

**Non-Goals:** per-slot stop buttons, follow actions, section crossfades.

## Decisions

1. **Detach before handing over.** On any row click, every chase's `onEnd` is replaced by a no-op
   first: the old row's chases may now stop later (on a successor's start) and must not count
   toward any row's end.
2. **Starting a row:** for each group with a chase on the row, `chase.cue(true, onReady)` where
   `onReady` stops that group's other chases (`group.stopAllChases(chase)`) and, the first time any
   of the row's chases starts, stops the chases of groups with no chase on the row. The row's
   chases get the counting `onEnd` as today. A row chase already playing (same chase clicked
   again from another row's state) is restarted as today.
3. **Stopping a row** (clicking the playing row): every chase stops at once, as today.
4. **No row chase anywhere** (an empty row): nothing starts, nothing stops, `playingRow` stays as
   it was (today it went to -1 after stopping everything; a click on an empty row is now a no-op).
5. **Per-tick cost:** none added; the stops run in `onReady`, which Live calls once.

## Risks / Trade-offs

- Chases with different Quantize values hand over at different moments per group; that is the
  chase's own setting and matches starting the chases one by one.
- A row clicked twice quickly before it starts: the second click stops it at once (it is already
  `playingRow`), and the old row's chases were stopped too by that click: same as today.
