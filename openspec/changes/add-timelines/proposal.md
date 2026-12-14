# Proposal

Epic: `openspec/epics/timeline.md`, unit 1.

## Why

Studio plays chases by hand. A long show (a set, a theatre piece, a
fireworks show) has to be arranged ahead of time, start to finish, and played back the same way
every night.

## What Changes

- **Timeline** mode (`add-app-modes`) shows the show's **timelines**: a pool on the left (named
  timelines, added, renamed, reordered and deleted) and the open timeline's arrangement under the
  visualizer.
- An arrangement has one lane per group. Its **clips** are chases: dragged in from the group pool
  or added from a lane's **+**, always on their own group's lane. A clip refers to its chase
  (editing the chase changes every clip of it), and has a start, a length (longer than the chase
  loops it, shorter cuts it) and an offset into the chase. Clips are moved, trimmed, copied and
  deleted; double-clicking one opens its chase in Program.
- **Transport:** play, pause, stop and a playhead that can be moved; time shown in bars and as
  hours:minutes:seconds:frames. One timeline plays at a time.
- While a timeline plays, each clip plays its chase from the right point, also after a jump of
  the playhead: the engine can **start a chase partway through** (the epic's first spike).
- Cues fired by hand meanwhile merge by the families rules; the next clip takes back what it
  covers.
- Each timeline is a control target (`add-control-targets`): GO, stop, playing or not.

## Capabilities

### New Capabilities
- `timeline`: timelines, their group lanes and chase clips, the transport, and playback from any
  position.

### Modified Capabilities
- `chases`: a chase can start partway through, at a given position.
- `control-targets`: timelines are targets.
- `showfile`: the show saves its timelines; older showfiles open with none.

## Impact

- Showfile: a new `timelines` key, backward compatible. Edits are undoable.
- Unsaved marker: edits mark the show unsaved; playing doesn't.
- Live playback and timing: one tempo (the show's BPM) until `add-tempo-lane`. Seeking must not
  allocate per tick.
- WSC output: none.
- Visualizer: none.
- Web vs Electron: same.

## Out of scope

- Tempo changes, music, the camera lane, timecode (later units).
- Clips that aren't chases, and clips on another group's lane.
- A loop region, markers.

Manual: a new `programming/timelines` page, `getting-started/interface` (the mode),
`reference/glossary` (timeline, clip, lane).
