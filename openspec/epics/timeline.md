# Epic: Timeline

Branch: `epic/timeline` (from `develop`). Workflow: skill `git-collaboration` § Epics.

**Status (2026-12-26):** unit 1 (`add-timelines`) is archived on `feat/add-timelines`. Unit 2
(`add-tempo-lane`) is archived on `feat/add-tempo-lane`, stacked on unit 1 (units are stacked
from here, each PR into the previous unit's branch, the whole stack reviewed at the end). Unit 3
(`add-timeline-audio`) is archived on `feat/add-timeline-audio`, stacked on unit 2. Unit 4
(`add-camera-lane`) is archived on `feat/add-camera-lane`, stacked on unit 3. Unit 5
(`add-timecode-out`) is on hold (the user, 2026-12-26): the gateway doesn't forward
timecode. Where its proposal says "each timeline", read the show's one timeline. The performance
work `perf/switch-stalls` (no change of its own) is stacked on unit 4, and unit 6
(`save-large-shows`) is archived on `fix/save-large-shows`, stacked on that. Unit 7
(`add-show-package`) is archived on `feat/add-show-package`, stacked on unit 6.

## Goal

Studio needs two things to be a stable v1: a **Console** to run a show live
(`openspec/epics/console.md`) and a **Timeline** to arrange long or timecoded shows ahead of time,
with their music and a moving camera for previews. The timeline is the arrangement view of what
Studio already has: groups are tracks, chases are clips and Master rows are scenes, as in
Ableton's session view.

## Decisions (explored 2026-12-14, with the user)

- **Clips are chases.** A clip refers to its chase on that chase's group lane. It can be trimmed,
  looped (when longer than its chase) and offset. Double-clicking a clip opens the chase.
  Placing cues directly on the timeline was rejected, because it would be a second sequence
  editor next to the chase editor.
- **A tempo lane.** While a timeline plays, it drives the show's tempo: chases run at the tempo
  where their clip sits. Positions stay in bars and the timecode counts through the tempo (settled
  in unit 2, see below). A single tempo per timeline was rejected because it can't
  hold a set of songs. Warping audio to the grid was rejected as a large DSP job that a lighting
  show rarely needs.
- **One timeline per show** (revised in unit 1, replacing a pool of timelines): it holds the
  whole running order, one lane per group, and is one control target (`lighting.timeline`: GO
  from a console key, later started by timecode).
- **A whole-screen mode** (Timeline) with the visualizer, from the console epic's
  `add-app-modes`.
- **Hand-fired cues merge by the families rules** while a timeline plays. The timeline keeps
  going, and its next clip takes back what it covers. Ableton's lane takeover with **Back to
  Arrangement** was rejected: a Studio group plays one cue per family, so a strobe hit
  shouldn't stop the whole lane.
- **The camera preview plays in Studio first.** Exporting a video file is a later unit.
- **Audio lives on the device** in its own store, as GDTF files do. The show refers to each file
  by a hash of its content, and a show opened without it asks for it (Locate… or Skip). The show
  file never holds audio: it would be written again at every save, and kept again in every version.

## Spikes

1. **Chases started partway through** (`add-timelines`). A chase today runs from its start,
   quantized to the clock. A timeline has to place it at any position: start partway through,
   follow a jump of the playhead, and restart a loop. The rest of the epic depends on this.
2. **The audio clock leads** (`add-timeline-audio`). While music plays, the timeline's position
   comes from the Web Audio clock, and `Live` (the 60 Hz worker tick) follows it. It must not
   drift over a 90-minute set, or after a pause or a jump.

## Units

| # | Change | Content | Status |
|---|---|---|---|
| 1 | `add-timelines` | Timeline mode: the show's timeline, group lanes, chase clips (place, move, trim, loop, offset), transport, playback from any position (spike 1); the timeline is a control target | Archived 2026-12-25 |
| 2 | `add-tempo-lane` | A tempo automation lane (points, ramps, jumps) drives the show's tempo while the timeline plays; Live's clock runs in tempo time, so no tempo change jumps playback | Archived 2026-12-25 |
| 3 | `add-timeline-audio` | Music lanes and audio clips with waveforms, audio stored on the device, missing audio, the audio clock leading (spike 2); song tempo estimate and Apply; the toolbar's Play / Pause / Stop | Archived 2026-12-26 |
| 4 | `add-camera-lane` | A lane of camera shots (view, drift, eased moves, cuts) followed while the timeline plays; the camera's path in the 3D view | Archived 2026-12-26 |
| 5 | `add-timecode-out` | The timeline's timecode start and frame rate; `STREAM_TIMECODE` sent through a gateway (MTC, Art-Net, OSC). Replaces the outbound half of show-control unit 9 | On hold: needs the gateway |
| 6 | `save-large-shows` | The saved show in IndexedDB instead of `localStorage` (5 MB); a save or an open that fails says why and loses nothing | Archived 2026-12-26 |
| 7 | `add-show-package` | Export Showfile writes one `.asls` file (a zip): the showfile, the imported GDTF files it patches and its songs; Load Showfile opens it without asking for them | Archived 2026-12-26 |

## Order and dependencies

- Everything needs `epic/console`'s `add-app-modes` and `add-control-targets` in `develop`.
- 2, 3 and 4 need 1. 3 uses 2 (a dropped song can set a tempo change). 5 needs 1.
- Each unit runs lint and its own `app:check` scenarios. The full `app:check` and
  `docs:manual:check` run once on the epic branch before it goes into `develop`.

## Settled in unit 1 (review 2026-12-24)

- **Names:** the mode is **Timeline**; the chase editor's panel became **Sequence**.
- **Look:** Ableton's arrangement, in the uikit: lanes fill the height (56 px least, resizable one
  by one for the session), toned-down clips (one tint, sticky names), labelled Play and Stop at
  the header's right, the clip panel always shown (idle without a clip) so the visualizer never
  resizes. Past its end a timeline is shaded, not striped.
- **Editing:** a selection moves together; box selection, nudges, Ctrl+A, Ctrl+D. Dropping a
  Master row as a block (**add section**) was built and removed as unclear.
- **Playback:** the timeline stops at its end, playhead back to the start. Following turns the
  page but never pulls back a view the operator scrolled away.
- **Undo:** one step per gesture (a drop, a nudge, a popup's OK).

## Settled in unit 2 (2026-12-25)

- **Clips keep their bar:** positions stay in bars; a tempo change moves where bars fall in time,
  never the clips or the grid. Music (unit 3) will be pinned to seconds and placed through the
  tempo map (`Timeline.secondsAt`).
- **Shape:** Ableton's automation, not single strips: tempo points joined by lines the tempo ramps
  along, two points on one beat a jump, flat before the first and after the last; the scale fits
  the points. An empty lane follows the show's BPM.
- **The show keeps its own BPM:** the lane borrows it while the timeline plays (BPM field, Tap and
  their targets locked) and Stop gives it back; a save keeps the show's own.
- **No jumps anywhere:** Live's clock runs in tempo time, so a chase, an effect or a fade goes on
  from where it is on any tempo change, by hand too (a playing chase used to jump).

## Settled in unit 3 (2026-12-26)

- **The transport is the toolbar's:** Play / Pause / Stop with a stopped state; Stop ends the
  timeline only (hand-played cues go on) and returns to where Play started; <kbd>Space</kbd>
  plays or stops, <kbd>Shift</kbd>+<kbd>Space</kbd> pauses the whole show.
- **Songs know their tempo:** estimated on import (shown with a ? until confirmed), fixed in the
  panel (÷2, ×2, the 1 and bar lines dragged onto hits), and **Apply** makes the tempo lane follow
  the song over its whole length. Tempi keep a thousandth of a BPM (a tenth drifted bars ~30 ms in
  2 minutes). No auto-follow: Apply stays a deliberate step.
- **Precision:** clips sit to a 1024th of a bar, gestures snap to the finest grid lines drawn,
  the ruler labels down to 64ths of a sixteenth, zoom to ~0.2 ms a pixel.
- **The music as heard:** the playhead and the lights follow the audio clock less the speakers'
  latency, plus an output delay set per device (Preferences → Audio); playheads move every frame.
- **Songs stay on the device:** files in IndexedDB, known by content; a show missing one asks
  (Locate… / Skip). Exporting takes them along (unit 7).

## Settled in unit 4 (2026-12-26)

- **Shots, not keyframes:** a shot holds its view by default, the space between two is the move,
  touching is a cut. The clips' gestures, look and grid apply.
- **Built from what Studio has:** the ease is a scene's fade in the scenes' curve widget, positions
  are typed as fixtures', colours are the palette's by order. No explanatory text under fields.
- **The operator always wins the camera:** a hand move turns Follow off; nothing moves the camera
  outside Timeline mode. Shots never lengthen the timeline.

## Settled in units 6 and 7 (2026-12-26)

- **The showfile stays JSON**, alone in the device's storage; only an export carries files, and only
  those the show uses that don't ship with Studio.
- **Nothing is lost on a failure:** a save, an open or an export that can't be done says why, and
  the show open and its last save stay as they were.

## Unit 5 on hold (2026-12-26)

Read in the gateway's source (`ASLS-org/WSC`, `implementations/js/server`), not yet tested live:
`server.js` doesn't dispatch `STREAM_TIMECODE` (answered "Unsupported packet type"); the stream
gateway's MTC handler is a TODO, Art-Net and OSC timecode are unsupported, USB MIDI is empty, and
`TUNNEL_RAW` isn't forwarded. The smallest way on: forward Art-Net timecode (OpTimeCode, 19 bytes)
from the gateway, release it, raise `WSC_VERSION`, then Studio's side as one more kind of
destination in Outputs.

## Candidates (not planned yet)

- Exporting a preview as a video file with its music: the timeline rendered frame by frame,
  audio mixed in, encoded with WebCodecs or ffmpeg in the desktop app.
- Following incoming timecode (chase mode), and timelines started at their timecode. These need
  the gateway to listen, like the parked controller mapping.
- Choosing the audio output device in the desktop app (`setSinkId`).
- Curved tempo ramps, markers and a loop region; a metronome click to tune a song's tempo by ear;
  songs that change tempo (a tempo map per song).
- Decoding and tempo estimate off the main thread (a worker): importing blocks for about a
  second on a short song.
