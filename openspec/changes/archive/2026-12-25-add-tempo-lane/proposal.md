# Proposal

Epic: `openspec/epics/timeline.md`, unit 2. Stacked on `feat/add-timelines`.

## Why

Chases run in bars, so a clip's speed depends on the tempo where it sits. A timeline holding a
set (128 BPM, then 140, then 95) can't run on the show's single BPM.

## What Changes

- The timeline gets a **tempo lane** under the ruler, shaped as Ableton's automation: tempo
  points on a BPM scale joined by lines, the tempo ramping along them (two points on one beat
  jump). Points are added with a double-click or the **+**, dragged in time and BPM, edited and
  deleted, one undo step each. An empty lane takes nothing over.
- While the timeline plays, the show's tempo follows the lane under the playhead (gliding along
  ramps), after a seek too. The toolbar's BPM field shows it, locked, and Tap is greyed. Stop
  gives the show back the BPM it had before Play.
- Clips stay on their bar (positions stay in bars, as unit 1 stores them): a tempo change moves
  where bars fall in time, never the clips or the bar grid. The playhead's time (h:m:s:f) adds
  up the tempo before it, ramps included.
- Playback carries on across any tempo change: chases, effects and fades go on from where they
  are at the new tempo, instead of jumping. This also holds for a BPM typed, tapped or turned by
  hand while cues play (today a playing chase jumps).

## Capabilities

### New Capabilities

### Modified Capabilities
- `timeline`: a tempo automation lane drives the tempo while the timeline plays; the clock
  follows it.
- `playback`: a tempo change never makes playing cues and chases jump.
- `showfile`: the timeline saves its tempo points.

## Impact

- Showfile: tempo points saved with the timeline, backward compatible (missing: none, the
  show's BPM).
- Unsaved marker: tempo edits mark the show unsaved; the tempo the lane sets while playing
  doesn't.
- Live playback and timing: Live's clock advances in beats, so durations in bars hold across a
  tempo change. Nothing allocated per tick.
- WSC output and visualizer: none (they run on real time).
- Web vs Electron: same.

## Out of scope

- Time signatures other than 4/4.
- Tempo detected from audio (with `add-timeline-audio`, maybe later).

Manual: `programming/timelines` (the tempo lane), `concepts/timing` (where the tempo comes from).
