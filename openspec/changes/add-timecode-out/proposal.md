# Proposal

Epic: `openspec/epics/timeline.md`, unit 5. Replaces the outbound half of show-control unit 9
(`add-timecode`).

## Why

On a timecoded event, lights, video and sound run from one clock. When Studio's timeline is that
clock, the media servers and the sound desk have to receive its time.

## What Changes

- A timeline has a **timecode start** (hours:minutes:seconds:frames) and a frame rate (24, 25,
  29.97 drop-frame, 30). Its time on the timecode is its position plus that start.
- **Send timecode:** while a timeline plays, Studio sends its time as WSC `STREAM_TIMECODE`
  through a chosen gateway and transport (MTC, Art-Net timecode, OSC), set in the Outputs
  workspace. A pause stops it, and a jump of the playhead sends the new time at once.
- The transport shows the timecode being sent, and the Outputs workspace shows the timecode
  route's state, as it does for DMX routes.

## Capabilities

### New Capabilities

### Modified Capabilities
- `timeline`: a timecode start and frame rate per timeline.
- `output-wsc`: a timecode route sending a playing timeline's time.

## Impact

- Showfile: timecode start and frame rate per timeline, and the timecode route in the outputs;
  backward compatible.
- Unsaved marker: edits mark the show unsaved.
- Live playback and timing: timecode is sent at its frame rate from the timeline's clock; nothing
  allocated per tick.
- WSC output: a new outbound stream type. The bundled gateway's support for `STREAM_TIMECODE` is
  checked first; what's missing goes on the epic's upstream wishlist.
- Visualizer: none.
- Web vs Electron: same (the gateway sends it).

## Out of scope

- Following incoming timecode (chase mode): it needs the gateway to listen, like the parked
  controller mapping. A later unit.
- Timelines started by timecode, LTC audio output, MIDI Show Control.

Manual: `programming/timelines` (timecode), `rig/outputs` (the timecode route).
