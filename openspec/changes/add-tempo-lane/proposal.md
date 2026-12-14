# Proposal

Epic: `openspec/epics/timeline.md`, unit 2.

## Why

Chases run in bars, so a clip's speed depends on the tempo where it sits. A timeline holding a
set (128 BPM, then 140, then 95) can't run on the show's single BPM.

## What Changes

- Each timeline has a **tempo lane**: it starts with one tempo, and tempo changes are added,
  moved, edited and deleted along it.
- While a timeline plays, the show's tempo follows the lane: chases run at the tempo where their
  clip is, and the BPM field shows it. Tap and the BPM field are taken over by the lane until the
  timeline stops.
- The bar grid and the bar positions follow the lane. Time in hours:minutes:seconds:frames stays
  plain time.
- A timeline's positions are stored in seconds, so a tempo change moves the bar grid, not the
  clips. Whether clips should stay on their bar instead is settled in the design.

## Capabilities

### New Capabilities

### Modified Capabilities
- `timeline`: a tempo lane with tempo changes drives the tempo while the timeline plays.
- `playback`: the show's tempo can come from a playing timeline.

## Impact

- Showfile: tempo changes saved in each timeline, backward compatible (missing: one change, at
  the show's BPM).
- Unsaved marker: edits mark the show unsaved.
- Live playback and timing: `Live`'s BPM changes on a tempo change at the exact time, and
  quantize follows. Nothing allocated per tick.
- WSC output: none.
- Visualizer: none.
- Web vs Electron: same.

## Out of scope

- Gradual tempo ramps (a change is a step).
- Time signatures other than 4/4.
- Tempo detected from audio (with `add-timeline-audio`, maybe later).

Manual: `programming/timelines` (the tempo lane), `concepts/timing` (where the tempo comes from).
