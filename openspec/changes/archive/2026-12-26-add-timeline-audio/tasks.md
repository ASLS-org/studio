# Tasks

## 1. Engine (models)

- [x] 1.1 Audio store `models/audio/audio.store.js` (design § 1): import (hash, decode once,
  peaks, bytes), get, has, list; persistence asked on the first import. Verify: importing a WAV
  twice stores it once; a text file is refused with its name; reload keeps it.
- [x] 1.2 `Timeline.positionAt(seconds)` (design § 4), the inverse of `secondsAt` through holds,
  jumps and ramps, no allocation. Verify: `positionAt(secondsAt(x)) ≈ x` for the demo's lane and
  a 120 → 240 ramp.
- [x] 1.3 Model (design § 5): `MusicLane`, `AudioClip`, lane and clip edits (add, move, trim,
  duplicate, delete, gain, fades, a song's tempo), shared clip ids, `end` counting audio,
  `showData.music`, one empty Music 1 by default. Verify: each edit undoes and redoes; save,
  reload, same lanes and clips; an older showfile opens with Music 1 and no `*`.
- [x] 1.4 Audio engine `models/audio/audio.engine.js` (design § 2): context on Play, decode cache
  with budget and lookahead, sources with gain and fades, schedule from a position, stop. Verify:
  a song plays from the playhead with its fades; a seek moves it; Stop silences it.
- [x] 1.5 The audio clock leads (design § 3): `Live.useClock`, the timeline's position from the
  context while music plays, pause and resume through the context, back to `performance.now` on
  Stop. Verify: over 60 s with a pause and a jump, a chase's position and the music stay within
  33 ms; without audio clips playback is as before. Done: chases started on the press ran 50 to
  94 ms ahead (the start lead and the speakers' latency) and a loop's restart on a tick lost up to
  a tick each pass; while music leads, the timeline places each lane's chase again past 8 ms
  (`lockLanes`, `Chase.seek` is seamless). Measured 0 ms off through play, a pause and a jump.
- [x] 1.6 Missing audio (design § 6): `MISSING_AUDIO_EVENT` after the timeline loads, Locate…
  rebinding at load, `missing` clips. Verify: a show whose audio is cleared from the store asks
  for it; Skip opens it with the clip missing; no `*`.
- [x] 1.7 Demo show: no music bundled (licensing and size); the demo opens with an empty Music 1.
  Verify: first run shows Music 1, the demo still plays.

- [x] 1.8 Tempo estimate `models/audio/audio.tempo.js` (design § 8), kept with the file; new
  clips take it unconfirmed, `tempoConfirmed` saved. Verify: made songs at 97, 124, 128 and
  140 BPM come out exact, downbeats within 2 ms. Done: all four exact, ~0.35 s each; then the
  harder set in design § 8.
- [x] 1.9 Show transport (design § 9): `Show.transport`, `play`, `pause`, `stop`; the timeline's
  start marker. Verify: Play from bar 5, Space back to bar 5, Stop again to bar 1, Pause holds,
  Shift+Space goes on. Done in the running app.

## 2. UI (views)

- [x] 2.1 Sketch check: music lanes and an audio clip in the running app (screenshot) and wait for
  the user's OK before polishing (memory: validate UI before full checks).
- [x] 2.2 Music lanes in the arrangement (design § 7): heads (name, count, **+**, rename, delete
  when empty), **+ Music lane**, shared heights. Verify: add, rename, delete a lane, undo each;
  the last lane can't be deleted.
- [x] 2.3 Audio clips `timeline.music.vue`: drop and **+** import, waveform, fades at the top
  corners, missing look; move (across music lanes), trim, duplicate, delete, selection and keys
  shared with chase clips. Verify: each gesture, undo after each; no error popup.
- [x] 2.4 Audio clip panel `timeline.audio.vue` in the clip panel: name, length, file (length,
  size), Gain, Fade in, Fade out; Song tempo, Downbeat, Apply, Estimate; the file's waveform with
  the part played and the downbeat's flag; Locate… when missing. Verify: edits undo; Apply adds
  the tempo point and lines the downbeat up with the bar. Done in the running app (Locate… is
  covered by 3.1).
- [x] 2.6 Polish after the sketch check (the user, 2026-12-25): the waveform as a DAW draws it
  (peaks per pixel, gain), the grid over clips (`uk-timeline` `grid-over`), the song's tempo on
  the clip and its bars and beats over the waveform, **+ Music lane** in the header, the
  toolbar's Play / Pause / Stop instead of the arrangement's transport; then (second round) the
  tempo after the clip's name, music clips following the show's BPM with no tempo points
  (`Show.ownBpm`), the audio panel; then (third round) the waveform fixed to the rows' pixels
  and drawn only in view (a left trim no longer regroups its peaks), peaks at 1000 a second with
  coarser levels, zoom to ~0.4 ms a pixel with sixteenth labels, moves snapping the song's first
  bar (Alt free), the panel's waveform zooming with its flag snapping to hits. Verify: screenshots
  shown and approved; a 4 s left trim keeps every column; a dragged clip's downbeat lands on a
  beat; zoomed in, the drawn hit starts on its line.
  Fourth round: the detector rewritten (bands, bar-repeating tempo, harmony-change downbeat;
  6 of 8 made songs exact, from 3), Estimate working a tempo out on demand, ÷2 / ×2, bar lines
  dragged in the panel, Apply making the lane follow the whole song, adaptive snapping. Verify:
  a 3-minute song over the demo's tempo points: all 89 bars on bars after Apply.
  Fifth round: loading states (the file being imported on its lane with its step, clips moving
  stripes and Loading… until their file is read: runtime `AudioClip.loading`), the panel's
  waveform on whole pixels with numbered bars, fainter beats, a ruler that moves the playhead,
  the playhead (turning the page zoomed in), room before the file's start (the flag grabbable
  at 0), the BPM field following a bar-line drag. Verify: the import steps seen on the lane;
  a reload shows Loading… then the waveform; a ruler press puts the playhead there.
  Sixth round: tempi kept to a thousandth of a BPM (tempo points too: at a tenth, Apply let a
  song's bars drift ~30 ms in 2 minutes), hits found by the start of their attack (level rise
  over 30 ms, small rises ignored, 25 ms to a quarter beat around the pointer), pointer measured
  inside the waveform's border, playheads moved each frame from the music heard
  (`Timeline.positionNow`, `AudioEngine.heardNow`), Preferences → Audio's output delay
  (`popup.audio.vue`, `AudioEngine.outputDelay`, localStorage). Verify: a 123.87 BPM song
  estimated at 124: the flag and bar 80 dragged near their kicks give 123.87, every bar 0 ms off
  after Apply; the playhead moves every frame; the delay moves `heard` back by its value.
  Seventh round: gestures snap to the ticks drawn (`views/utils/snap.js` `GRID_SPACING` shared
  with `uk-timeline`, steps down to a 1024th), chase clips to a 1024th (`CLIP_GRID`, was a 16th)
  with their dragged edge on the grid and Alt free, `MAX_ZOOM` 400. Verify: at full zoom the
  finest lines and the snap step are both 9.4 px (1/1024 bar); a chase clip's end dragged 37 px
  lands 4 ticks in. Then ruler labels finer than sixteenths (halves of the step down to the
  finest line, bar.beat.sixteenth.64th). Verify: full zoom reads 9.0.0.0, 9.0.0.8…; the chase
  Sequence keeps its sixteenths.
- [x] 2.5 Missing audio popup `popup.missing.audio.vue`, as the missing fixtures popup. Verify:
  Locate… and Skip per file; open.

## 3. Checks

- [x] 3.1 `app:check`: a `music` scenario (a WAV made in the page: import, the clip and its
  waveform, gestures one undo step each, play with a seek and a pause staying within 33 ms of the
  audio clock, Stop, save and reload, missing audio skipped then located). Verify: `--only music`
  passes.
- [x] 3.2 `--only timeline`, `tempo`, `timing`, `demo` and `undo` pass.

## 4. Docs

- [x] 4.1 Manual: music in `programming/timelines`, audio on the device and missing audio in
  `rig/showfiles`, missing audio in `reference/troubleshooting`, glossary rows (music lane, audio
  clip). Verify in `npm run docs:manual:serve`; `docs:manual:check` runs once on
  `epic/timeline`.
- [x] 4.2 AI context: `models/DMX/CLAUDE.md` (music, `positionAt`, the audio clock and
  `Live.useClock`), a `models/audio` entry in the root map, `views/CLAUDE.md` (music lanes, the
  audio panel), root `app:check` list (`music`), skill `user-manual` coverage map. Verify: every
  path named exists.
- [x] 4.3 Epic doc: unit 3's status and decisions. Verify: `openspec validate add-timeline-audio
  --strict`.
- [x] 4.4 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Archive in `feat/add-timeline-audio`, then a PR into `feat/add-tempo-lane` (stacked).
