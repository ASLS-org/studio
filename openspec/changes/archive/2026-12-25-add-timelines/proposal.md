# Proposal

Epic: `openspec/epics/timeline.md`, unit 1.

## Why

Studio plays chases by hand. A long show (a set, a theatre piece) has to be
arranged ahead of time and played back the same way every night.

## What Changes

- **Timeline** mode joins the rail: the show's one **timeline**, an arrangement laid out as
  Ableton's, beside the visualizer, the clip panel always below as Program's modifier strip.
- One lane per group. **Clips** are chases on their group's lane: a coloured header with the
  chase's name, its sequence drawn small, a mark at each loop. A clip refers to its chase and has
  a start, a length (longer loops, shorter cuts) and an offset.
- It works as the chase editor's timeline: one kit component (`uk-timeline`) draws both. Clips
  are added from a popup (double-click or a lane's **add**);
  dragged, resized and trimmed up to their neighbours; deleted (right-click, Delete); duplicated
  (Ctrl+D). One undo step each.
- The panel below shows the selected clip's chase (Ableton's Clip view), idle without one.
- **Transport:** play, stop, a movable playhead, bars and hh:mm:ss:ff; the timeline stops at its
  end.
- Each clip plays its chase from the right point, also after a jump: the engine can **start a
  chase partway through** (the epic's first spike).
- Hand plays merge by the families rules; the next clip takes back what it covers.
- The timeline is a control target (`lighting.timeline`): GO, stop, playing or not.

## Capabilities

### New Capabilities
- `timeline`: lanes, clips, the clip panel, the transport, playback from any position.

### Modified Capabilities
- `chases`: starting partway; the editor's TIMELINE panel becomes **Sequence**, on `uk-timeline`.
- `navigation`: Timeline on the rail, its layout and Alt+2.
- `control-targets`: the timeline is a target.
- `showfile`: the show saves its timeline; older showfiles open with an empty one.

## Impact

- Showfile: a new `timeline` key, backward compatible. Edits are undoable.
- Unsaved marker: edits mark the show unsaved; playing doesn't.
- Live playback: the show's BPM until `add-tempo-lane`; no per-tick allocation.
- WSC output, visualizer: none.

## Out of scope

- Tempo changes, music, the camera lane, timecode (later units).
- Several timelines; clips that aren't chases, copy their chase or leave their group's lane.
- A loop region, markers.

Manual: a new `programming/timelines` page, `getting-started/interface` (the mode),
`programming/chases` (Sequence), `reference/glossary` (timeline, clip, lane).
