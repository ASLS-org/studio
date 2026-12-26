# Design

## Context

- Units 1 and 2: `Timeline` (timeline.model.js) holds chase `Clip`s in bars and `TempoPoint`s;
  `secondsAt(position)` maps bars to seconds through the tempo lane; one Live animation plays it.
  Live's clock runs in tempo time from `performance.now()` deltas (`live.model.js` `update`).
- Imported GDTF files live in IndexedDB (`models/fixtures/gdtf.store.js`), and a show missing
  fixtures asks through `MISSING_FIXTURES_EVENT` and `popup.missing.fixtures.vue` while it opens.
- The show file sits in `localStorage` (about 5 MB): audio can't be in it.
- A decoded 4-minute stereo song at 48 kHz is about 90 MB of float samples: a whole set can't stay
  decoded in memory.

## Goals / Non-Goals

**Goals:** music on the timeline, stored on the device, played locked to the lights.

**Non-Goals:** recording, effects beyond gain and fades, choosing the output, audio outside the
timeline (no audition from the panel in this unit).

## Decisions

1. **Audio store** (`models/audio/audio.store.js`, IndexedDB `asls-audio`, store `files`, key
   `hash`), as `gdtf.store.js`: `{ hash, name, type, size, duration, sampleRate, bytes
   (ArrayBuffer), peaks (Int8Array min/max pairs, 100 a second), importedAt }` (`sampleRate` is
   the decoder's: browsers resample on decode, so the panel shows the size). `hash` is the
   SHA-256 of the bytes (`crypto.subtle`, available on localhost and Electron's `file://`).
   Importing decodes once (duration, sample rate, peaks) and keeps the bytes; the same hash isn't
   stored twice. `navigator.storage.persist()` is asked on the first import so the browser keeps
   it. *Alternative:* keeping decoded samples: four to ten times the size.
2. **Audio engine** (`models/audio/audio.engine.js`, a singleton, never in `showData` or Vue):
   one `AudioContext` made on the first Play (a gesture), a decoded-buffer cache by hash with a
   budget (600 MB of samples, least recently used out), decoding ahead of the playhead (each
   lane's clip under it and the next one, from 30 s before they start). A clip plays as an
   `AudioBufferSourceNode` → `GainNode` (gain in dB, fades as linear ramps from the level the
   clip is at) → destination, started with `start(when, offset, duration)`. *Alternative:*
   `<audio>` elements streaming from blob URLs: no decode budget, but no sample-accurate start
   and a coarse clock to lock to.
3. **The audio clock leads** (spike 2). While the timeline plays with audio clips, Live's tick
   takes its time from the audio context (`Live.useClock(() => ctx.currentTime * 1000)`, the
   baseline reset on switch, `performance.now` back on Stop), so Live time, chases and fades
   advance exactly with the music. The timeline's position isn't accumulated then: each tick it
   is `positionAt(s0 + ctx.currentTime − t0 − outputLatency)`, `s0`/`t0` taken at Play or a
   seek, and every source is scheduled on that same clock, so lights and sound can't drift. A
   pause suspends the context (its clock stops with it), a resume resumes it; the timeline sees
   the show clock change on a `Live.onFrame` callback it holds while playing. A seek or a stop
   stops every source and schedules again.
4. **`positionAt(seconds)`**, the inverse of `secondsAt`: per segment, a hold
   `bars = seconds × bpm / 240`, a ramp from `a` to `b` over `L` bars
   `bars = aL / (b − a) × (e^{t (b − a) / (240 L)} − 1)`. No allocation (per tick).
5. **Model.** `MusicLane` (`id`, `name`) and `AudioClip` (`id`, `laneId`, `hash`, `name`,
   `fileDuration`, `start`, `length`, `offset` in seconds, `gain` dB −60 to +6, `fadeIn`,
   `fadeOut` s, `bpm` and `downbeat` or null, `tempoConfirmed`) in timeline.model.js, accessors recording to
   `History`; lists edited in `History.change`. Audio clips take ids from the same counter as
   chase clips, so `$view.clipIds` selects either; `$view.clip` resolves both. Their start, end
   and edges snap through the tempo map to beats (`secondsAt(snap(positionAt(s)))`).
   `Timeline.end` counts audio clips (`positionAt` of their end). `showData.music: { lanes,
   clips }`; missing → one empty Music 1. A song's tempo: the bar `B` nearest
   `positionAt(start + downbeat)`, `addTempo({ at: B, bpm })` (a jump when the tempo before
   differs), then `start = secondsAt(B) − downbeat`, in one `History.step`.
6. **Missing audio.** After `timeline.load` in `Show.loadShowData`, the clips' hashes not in the
   store go to `MISSING_AUDIO_EVENT` (`{ missing: [{ hash, name, duration }], done }`), shown by
   `popup.missing.audio.vue` (as the missing fixtures popup): **Locate…** imports a file and
   rebinds that hash's clips to it (load time, no undo step); **Skip** leaves them. A clip whose
   hash isn't in the store is `missing` (runtime): drawn striped, silent; its panel's
   **Locate…** rebinds in a `History.step`.
7. **UI.** Music lanes are rows of the arrangement above the group lanes (heads and rows in the
   same `uk-timeline`), **+ Music lane** a labelled button in the arrangement's header; lanes share the height with group
   lanes (56 px least, session heights). `timeline.music.vue` draws a lane's clips in pixels: a
   header (name and the song's tempo, a fixed neutral, as audio has no group), the waveform as
   one SVG path over the stretch in view only (`uk-timeline`'s `view`, moving in half-view steps),
   one column per pixel of the rows (fixed to them: a trim or a move never regroups peaks), the
   lowest and highest peak of its own time at the coarsest level with a peak a pixel (peaks
   stored at 1000 a second, levels at 100 and 10 derived on load; older files 100), scaled by
   the gain, the
   song's bars and beats over it in the tempo lane's sea green, fades from handles at the
   waveform's top corners, a missing clip striped. `uk-timeline`'s `grid-over` draws the bar and
   beat lines over every clip, faintly (a dark and a light pixel: seen on dark and light content). Gestures reuse `timeline.gestures.js` and the arrangement's selection and keys
   (Delete, Ctrl+D, Escape, nudges); box selection stays on the group lanes. Files arrive by drop
   or the lane's **+** (a hidden file input). The clip panel (`timeline.clip.vue`) shows
   `timeline.audio.vue` for an audio clip, laid out as the chase panel (widgets side by side):
   Audio Clip (name, length, file, Gain, Fade in, Fade out, **Locate…** when missing), Song Tempo
   (BPM, Downbeat, **Apply**, **Estimate**), Waveform (the whole file in a stretched viewBox, the
   part played lit, the song's bars as whole-pixel HTML lines, the downbeat's flag dragged).
   Zoom reaches ~0.2 ms a pixel (`MAX_ZOOM` 400; the ruler drag exponential, labels down to
   sixteenths and only in view, grid lines down to a 1024th of a bar). Gestures snap the edge
   dragged to the finest lines drawn (`views/utils/snap.js`: a beat, 16th, 64th, 256th, 1024th,
   the finest at least `GRID_SPACING` 8 px apart, the spacing `uk-timeline` draws with); chase
   clips sit to a 1024th (`CLIP_GRID`); audio moves snap the song's first bar in the clip (else
   its first beat); Alt is free. **Apply** (`setSongTempo`): the song's span (bar nearest
   the downbeat to the bar it ends in) at its BPM, points inside removed, a jump back to what
   was there at its end (`placeTempo`). The panel's waveform zooms
   (Ctrl+wheel) and scrolls, with 12 px of room before the file's start and after its end; its
   bars are numbered from the flag (bar 1) in a ruler, beats fainter, all on whole pixels
   (measured width, never a stretched viewBox); its flag and bar lines (a bar line sets the BPM,
   the downbeat staying) snap to the biggest rise of the finest peaks within 8 px (the file's
   start counts as a rise from silence). The timeline's playhead shows there (live mixin); a
   press on the ruler seeks the timeline; zoomed in, it turns the page as the playhead leaves.
   **Loading:** the arrangement shows the file being imported on its lane with
   `AudioStore.import`'s step (`onStep`: reading, decoding, tempo; a paint awaited before each
   blocking step); `AudioClip.loading` (runtime) is true while its file's info isn't read
   (`checkAudio` clears it), drawn as moving stripes and Loading….
   **Precision and timing:** tempo points and song tempi keep a thousandth of a BPM (a tenth
   drifted a song's bars ~30 ms in 2 minutes after Apply). Panel snapping finds a hit by its
   attack: the level over the next 5 ms against the mean of the 30 ms ending 10 ms before, a
   rise of at least 12/127 to twice that, scored nearer the pointer, placed half way up its
   attack; reach 8 px, at least 25 ms, at most a quarter beat. Playheads (`uk-timeline-playhead`,
   the panel's) move themselves each frame (requestAnimationFrame, a transform written, no
   render) from `Timeline.positionNow()` (`AudioEngine.heardNow()`: the audio clock run on with
   real time between its blocks). `AudioEngine.outputDelay` (ms, localStorage
   `asls.audio.outputDelay`, Preferences → Audio) adds to the reported latency in `heard`, so
   the playhead and the lights follow the music as heard.
   Music clips read `Show.ownBpm` so they redraw when the show's BPM changes with no points (the
   timeline reads it through a plain function).

8. **Tempo estimate** (`models/audio/audio.tempo.js`, at import, kept in the record as
   `tempo: { bpm, downbeat }` or null; `AudioStore.detect` works it out later for files kept
   before). Onsets: eight band-pass bands (50 Hz to 6.4 kHz) at 200 frames a second, the rises of
   each band's log energy summed, less a local mean. Tempo: the mean-removed autocorrelation
   scored at a beat, 2 and 4 beats (rules out 3/2 errors) and half a beat, leaning towards
   120 BPM; a comb over the whole song (kicks counted twice: beats fall on kicks) refines it to
   0.01 BPM (a whole BPM within 2 %). Downbeat: the beat of four maximising the harmony's change
   (bands' mean levels, the bar after against the bar before: repeating drums cancel), the low
   end and snares a beat and three beats later. Made songs: 6 of 8 exact (house, swung hip-hop,
   half-time, pop with an 8-bar intro, loose rock, ballad); drum and bass reads at half tempo
   (×2) and techno with no snare or harmony can't tell its downbeat. A new clip takes it
   unconfirmed (`?`); typing, ÷2/×2, dragging or applying confirms it. *Alternative:* a library
   (essentia.js, aubio wasm): heavier; an estimate the operator checks is enough.
9. **Transport in the toolbar** (the user, 2026-12-25: as a DAW's, Stop ends the timeline only).
   `Show.transport` reads `paused` (Live paused), `playing` (the timeline plays) or `stopped`;
   `Show.play` runs the clock and the timeline from its playhead, `pause` toggles the clock,
   `stop` stops the timeline and runs the clock. The timeline keeps `from`, where Play started
   (the start marker, runtime): `stop` puts the playhead back there, or at 0 when stopped
   already. Space plays or stops, Shift+Space pauses. The arrangement's own Play and Stop go
   (`timeline.transport.vue` removed); the `lighting.play` target stays the clock's Play/Pause.

## Risks / Trade-offs

- [A long set over the decode budget] → decoded ahead; a jump into a song not decoded yet joins
  when it is (spec); a show within the budget decodes everything after it opens.
- [Output latency] → `outputLatency` (or `baseLatency`) shifts the lights to what is heard; DMX
  output's own latency is left as it is.
- [Autoplay rules] → the context is made and resumed on the Play press; a Play from a console key
  is a press too.
- [The check can't play 90 minutes] → locked by construction (one clock), measured over a short
  run with a pause and a jump, `positionAt`/`secondsAt` checked as inverses.
- [IndexedDB eviction or quota] → persistence asked; a failed import reports the browser's error.
