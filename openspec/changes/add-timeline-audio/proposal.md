# Proposal

Epic: `openspec/epics/timeline.md`, unit 3.

## Why

A show is programmed to its music. Without the music on the timeline, the operator has to guess
where each part of a song falls, and lights and sound can't play together.

## What Changes

- A timeline has **music lanes**. Audio files (WAV, MP3, AAC, FLAC, as the browser decodes them)
  are dropped or imported as **audio clips**: start, length, offset into the file, gain, fade in
  and fade out. Clips are moved, trimmed, copied and deleted.
- Each clip draws its **waveform**, computed once at import.
- **Audio is stored on the device** in its own store, like imported GDTF files: the show refers
  to a file by a hash of its content, its name and its duration. Re-importing the same file
  finds it again.
- A show opened without its audio asks for it: "Missing audio", with **Locate…** or **Skip** per
  file. A skipped clip stays in place, silent and marked missing.
- **Lights and music stay locked.** While a timeline plays music, the audio clock drives its
  position, and the show's clock follows it (the epic's second spike: no drift over a 90-minute
  set, and none after a pause or a jump).
- Dropping a clip can set a tempo change at its start (`add-tempo-lane`), with the BPM typed in
  and the first downbeat placed.

## Capabilities

### New Capabilities
- `timeline-audio`: music lanes, audio clips, the device's audio store, missing audio, and the
  audio clock driving the timeline.

### Modified Capabilities
- `showfile`: the show refers to its audio files; missing ones are asked for.

## Impact

- Showfile: audio clips saved in each timeline (references only, never the audio itself),
  backward compatible.
- Unsaved marker: edits mark the show unsaved. Importing a file doesn't by itself.
- Live playback and timing: the timeline's position comes from the audio clock while music
  plays. The decode happens at import, never during playback.
- WSC output: none.
- Visualizer: none.
- Web vs Electron: same in this unit (the browser's default audio output).

## Out of scope

- Time-stretching audio to the tempo, tempo detection.
- Choosing the audio output device, several outputs.
- A show package holding the show and its media (a candidate).

Manual: `programming/timelines` (music), `rig/showfiles` (audio on the device, missing audio),
`reference/troubleshooting` (missing audio).
