# Proposal

Epic: `openspec/epics/timeline.md`, unit 3. Stacked on `feat/add-tempo-lane`.

## Why

A show is programmed to its music. Without it on the timeline, the operator guesses where songs
fall, and lights and sound can't play together.

## What Changes

- **Music lanes** under the tempo lane: always at least an empty **Music 1**; **+ Music lane**
  adds more (renamed, deleted when empty), so songs can overlap for a crossfade.
- Audio files (WAV, MP3, AAC, FLAC, as the browser decodes them) are dropped on a lane or
  imported with its **+** as **audio clips** with their **waveform** and the song's bars:
  moved, trimmed, duplicated, deleted, one undo step each, in seconds (no time-stretching).
- An audio clip's panel below the lanes: the file, **gain**, **fade in** and **fade out** (also
  dragged at its top corners), and the song's **tempo** and first **downbeat**, estimated at
  import, which add a tempo point and line the downbeat up with a bar.
- **Audio is stored on the device**, as imported GDTF files are: the show refers to a file by a
  hash of its content, its name and its duration.
- A show opened without its audio asks for it (**Locate…** or **Skip** per file); a skipped clip
  stays in place, silent and marked missing.
- **Lights and music stay locked:** the audio clock leads while music plays, with no drift over
  a 90-minute set, a pause or a jump.
- **The toolbar's Play, Pause and Stop drive the timeline**, as a DAW's; bar lines show over
  clips.

## Capabilities

### New Capabilities
- `timeline-audio`: music lanes, audio clips, the audio store, missing audio, the audio clock.

### Modified Capabilities
- `timeline`: the clip panel shows an audio clip; the end counts audio; the toolbar's transport;
  the grid over clips.
- `showfile`: music lanes and audio clips are saved (references only); missing audio is asked
  for.

## Impact

- Showfile: music lanes and audio clips, never the audio itself; backward compatible.
- Unsaved marker: edits mark the show unsaved; importing a file doesn't by itself.
- Live playback and timing: the audio clock leads while music plays; decoding happens at import.
- WSC output, visualizer: none. Web vs Electron: same (the default audio output).

## Out of scope

- Time-stretching, choosing the audio output, a show package.

Manual: `programming/timelines` (music), `rig/showfiles` (audio on the device, missing audio),
`reference/troubleshooting` (missing audio).
