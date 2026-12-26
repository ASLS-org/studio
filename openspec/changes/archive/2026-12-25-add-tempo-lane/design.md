# Design

## Context

- `Live.time` is wall-clock ms minus paused time (`live.model.js` `update`). Every model turns
  bars into ms at the current BPM (`Live.barDuration`; `Chase.barLength` reads `Live.bpm`) and
  compares them with ms elapsed since it started (`Chase.update`: `time - deltaStart`; cue
  fades, One Shot durations, effect periods, item lengths, Quantize boundaries). So a BPM change
  while something plays makes it jump: a chase's playhead, an effect's phase, a fade's level.
  Today this already happens when Tap or the BPM field is used during a chase.
- Output (`output.pool.model.js`, `wsc.connection.js`) and the visualizer run on
  `performance.now()`, not on `Live.time`.
- `Show.bpm` writes `Live.bpm` directly and is saved as `showData.bpm`; it isn't undoable.
  Tap and the console's `lighting.bpm` / `lighting.tap` targets go through `Show.bpm` and
  `Show.tapTempo()`.
- Unit 1's `Timeline` stores clip positions in bars and advances `position` by
  `dt / Live.barDuration` in its one Live animation. The corner's timecode is
  `position * Live.barDuration` (`timeline.position.vue`).

## Goals / Non-Goals

**Goals:** a tempo change never jumps playback, wherever it comes from; the timeline's tempo
lane drives `Live.bpm` while it plays and hands it back.

**Non-Goals:** curved ramps (lines only); tempo per group or per chase; making BPM undoable
outside the lane.

## Decisions

1. **Live's clock runs in tempo time.** Each tick, `Live.time += dt * bpm / REFERENCE_BPM`
   (120), with `dt` the real ms since the last tick (0 while paused; IDLE resets to 0, as now),
   replacing `realTime - pauseTimeOffset`. `Live.beatDuration` / `barDuration` become constants
   at the reference tempo (500 / 2000 ms of Live time). Every consumer keeps its code: durations
   in bars and elapsed Live time now both scale with the tempo, so a change only alters the
   clock's speed. `Chase.barLength` reads `Live.barDuration` instead of `Live.bpm`.
   *Alternative:* chases counting bars themselves (`elapsed += dt / barDuration`). Fixes chases
   only; effects, fades, items and Quantize would each need the same change. *Alternative:*
   the timeline re-seeking its lanes at each change: chases played by hand still jump.
   **Trap:** `Live.time` is no longer real time. Nothing that shows seconds or paces output may
   read it or `barDuration` (recorded in `models/DMX/CLAUDE.md`).
2. **Tempo points on the timeline.** `TempoPoint` (timeline.model.js) with `at` (bars, on a
   beat) and `bpm` (20 to 300, to a tenth; the lane's drag gives whole BPM), accessors recording
   to `History` as `Clip` does; `Timeline.tempos` in order: by `at`, and on one beat (a jump, at
   most two) arriving point first. `addTempo` (a beat with one point gets a second: a jump, the new
   point on the side whose line it continues; with two, the leaving one takes the tempo), `deleteTempo`, `setTempo` run in `History.change` or the
   caller's step; a move stays between its neighbours. `showData.tempos: [{ at, bpm }]` in
   order, missing → `[]`. *Alternative:* steps only (each change holding to the next). Simpler,
   but the user wants Ableton's automation, where ramps are the default and a jump is two points.
3. **The lane drives `Live.bpm`, the show keeps its own.** `Show` keeps a saved `_bpm`;
   `Show.bpm`'s setter sets `_bpm` and `Live.bpm`, its getter returns `Live.bpm` (what plays,
   shown by the toolbar), `showData.bpm` writes `_bpm`. `Show.tempoLocked` is true while the
   timeline plays with tempo points; then the setter and `tapTempo` do nothing, so the BPM field,
   Tap and both console targets are locked by the model. The timeline reads the show's BPM
   through a callback (`ownBpm`); `stop` sets `Live.bpm` back to it. A paused show keeps the
   lane's tempo.
4. **Following the lane per tick, without allocating.** `Timeline.bpmAt(position)` scans the
   points (a handful) for the segment around the position and interpolates linearly in bars:
   the first point's tempo before it, the last's after it, the leaving point's on a jump, the
   show's own with none. Each tick sets `Live.bpm` to it; a tick that crosses a point counts the
   part after it at the tempo there (the tick splits), so a jump lands on its beat. `seek` and
   `play` set it at once. The cost per tick is one pass over the points. *Alternative:* an index
   kept on the segment: faster, but stale after an undo reorders the points.
5. **Timecode through the tempo map.** `Timeline.secondsAt(position)` sums each segment's time:
   a hold `bars * 240 / bpm`, a ramp from `a` to `b` over `L` bars `240 L ln(b / a) / (b − a)`
   (the integral of `240 / bpm` along the line), the part up to the position with the tempo
   there. The corner uses it instead of `position * barDuration`; unit 5's timecode out will too.
6. **UI.** `uk-timeline` gets a generic band between the ruler and the rows (`band-head` and
   `band` slots, sticky with the ruler, the grid, the past-end shade and the playhead drawn
   through it; it sets its own height). `timeline.tempo.vue` draws the envelope in its band as
   SVG in pixels (a line through the points, flat to the lane's ends, a dot per point with its
   BPM); its scale fits the points (margin, at least 40 BPM, frozen while dragging), its top and
   bottom tempos on the head. Its height is session-only, resizable from the head's border
   (`uk-resize-handle`), and the lanes share what it leaves (`viewHeight − RULER − tempo`).
   Gestures reuse `timeline.gestures.js` (`pointerSession`); the popup
   (`timeline.popup.tempo.vue`) follows `timeline.popup.add.vue` (bar.beat, BPM). The selected
   point is the arrangement's own (one), cleared by a clip selection; Delete and Escape go
   through the arrangement's keys. The toolbar's BPM field gets `locked` (`uk-num-input` has
   it) and Tap a disabled look while `$show.tempoLocked`, with a title saying the timeline sets
   the tempo; both read through the live mixin since `Live.bpm` changes during a tick.

## Risks / Trade-offs

- [The tempo-time clock touches every timed path] → it's the same arithmetic at 120 BPM; the
  `timing`, `loops`, `smooth`, `fxfades` and `demo` `app:check` scenarios run, plus a new
  check of a chase, an effect and a fade across a BPM change.
- [Something reads `Live.time` as real ms] → grep for `Live.time`, `barDuration`,
  `beatDuration` and `Live.bpm` across `src/`; only models and the timeline use them today.
- [A 300 BPM tempo for minutes] → `Live.time` grows 2.5 times faster than real time; a double
  holds it exactly for years.
- [Rounding the timecode] → computed from the map on read, never accumulated.
- [A ramp followed per tick lags a tick] → at 60 Hz a 120 → 240 ramp over a bar moves under 1 BPM
  a tick; jumps split the tick, so they land on their beat.
