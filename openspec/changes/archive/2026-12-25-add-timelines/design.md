# Design

## Context

- A chase plays through `Chase.cue(true)`: it gets a press, then `Live.add(update, quantizeBeats)`.
  `Chase.update(time)` sets `deltaStart` on its first tick and plays, per lane, the item under
  `t = time - deltaStart` through `CueItem.update` → `Cue.playItem(t, lengthMS, continues,
  runsOn, play)`. Looping and running on across the loop are read from `trigger === LOOP`.
- `Cue.playItem` takes its fade factor from the item's time (`t < fadeIn` → curve, else full),
  and a `t` lower than the play's last one opens a new claim. So entering an item past its Fade
  In already plays it at full, and a backward jump re-takes it cleanly. **Spike 1 therefore needs
  no change to cues or the merge:** only the chase's clock must be placeable.
- The show already has a saved, undoable, non-pool model beside the pools: `Console`
  (`console.model.js`: `load`, `reset`, `showData`, edits in `History.change`). The timeline
  follows it.
- The chase editor's Sequence (`chase.modifier.widget.timeline.vue`, 1400 lines) already draws a
  timeline: sticky lane heads (180 px), a sticky ruler (25 px, a label per quarter, drag up or down
  to zoom, double-click to reset), the maroon playhead with its grip, the striped stretch after
  the chase's end, items dragged and resized up to their neighbours (`computeCuePosition
  Collision`, `computeCueResizeCollision`, `computeAvailableLength`), window pointer sessions.
  Its unit is the chase's tick (64 a bar), its cell 10 px at zoom 0 and stretched to fit.
- Review of the first build (2026-12-18): it must look like Ableton's arrangement, have one
  timeline per show, fill the screen as Console does, look and work as the Sequence, and open a
  selected clip's chase below it as Ableton's Clip view.

## Goals / Non-Goals

**Goals:** a chase clock that can be started, looped and moved by its caller; one Live animation
for the playing timeline; clips resolved by id on every read, so deletes and Undo need no repair;
one timeline component drawing both the Sequence and the arrangement.

**Non-Goals:** several timelines, several lanes per group, clip-level fade or level, clips owning
a copy of their chase, a Space shortcut for the timeline (Space stays the show clock's).

## Decisions

### 1. The chase clock is placeable (spike 1, built)
`Chase.cue(state, onReady, press, { at, loop, time })`: with `at` (ms into the chase) the chase
begins at once (`Live.add(update, 0)`), its first tick setting `deltaStart = (time ?? Live.time)
- at`; `loop: true` sets a runtime `looping` that `update`, `runsOn` and `continues` read beside
`trigger`. `Chase.seek(at, time)` re-anchors `deltaStart`. `time` is the instant the caller
measured its position at, so the chase is on the timeline's beat, not one tick behind. Runtime
only, never in `showData`.

### 2. The timeline model
`models/DMX/timeline.model.js`: one `Timeline` on `Show` as `show.timeline` (like `console`),
holding `clips`. A `Clip` holds `groupId`, `chaseUid`, `start`, `length`, `offset` (bars, on a
1/16 grid) and resolves `group` / `chase` on read (`null` when gone). Lanes are
`groupPool.groups`, not saved. A clip whose group or chase is missing is skipped by playback and
drawing and dropped from `showData`, so deleting a chase or group hides its clips and Undo shows
them again, with no hooks in the delete paths. Edits run in `History.change`; saved fields record
in their setters.
Two placement rules, both in the model:
- **Room** (`Timeline.room(groupId, start)`: the bars free from `start` to the next clip) for
  adding. Moving, resizing and trimming (drags) go through the Sequence's
  collision functions, moved into `uk-timeline`'s helpers (§ 5) and used by both; `setClip` only
  writes what they resolved.
- **Replace** (`Timeline.clear(groupId, from, to, except)`: covered clips deleted, overlapping
  ones shortened, a spanning one split with its offset moved) for Ctrl+D only.
The pool (`Timelines`), its uid, name and reorder go.
*Alternative:* keep `Timelines` with a single entry. Rejected: dead UI paths, a uid in every
address for nothing.

### 3. Playing the timeline (built)
`play()` plays the show clock if it isn't, and registers one `Live.add(tick, 0)`. `tick(time)`
advances `position` by `(time - last) / Live.barDuration` (a negative delta counts as 0), then per
group finds the clip under the position and starts, re-seeks (same chase, next clip) or stops the
lane's chase; a chase stopped by hand is left until the clip changes or `seek` runs. The end
(position ≥ last clip end) calls `stop()`. The transport's **play** pressed while it plays stops
it and seeks back to where it was (stop in place); the toolbar's pause is the show clock's. No
allocation per tick.

### 4. Control target
`targets.js` lists `lighting.timeline` (kind trigger, named Timeline) after the Master rows:
`press` → `toggle()`, `read.active` → `playing`.

### 5. `uk-timeline`, shared by the Sequence and the arrangement
`components/uikit/timeline/uikit.timeline.vue` (`UkTimeline`), the Sequence's grid made generic:
- Props: `ticks` (length shown), `ticksPerBar` (64 for a chase, 16 for the arrangement), `end`
  (ticks; the rows go on after it under a dark shade, `--timeline-past-end`, as the chase
  timeline's overflow had), `position` (ticks, the caller reads it live), `minCell` (px per tick
  at zoom 0: 10 for the Sequence, 1.5 for the arrangement), `headsWidth` (180), `stretch` (rows
  share the height left: the Sequence).
- Slots: `corner` (over the heads, beside the ruler: the Sequence's *fold cues*, the
  arrangement's position), `heads`, `rows` (slot props `cell`, `width`, `tickAt(clientX)`),
  `overlay`.
- It owns the scroll box, sticky ruler and heads, the cell width (fit to the width, × zoom), the
  labels (the first step of a quarter, a bar, 2, 4, 8… bars at least 48 px apart: the Sequence
  keeps its quarter labels), zoom (drag the ruler up or down, Ctrl+wheel; double-click resets),
  the playhead and its grip, idle stripes below the rows (rows are solid: their
  tint over their own base, the stripes never show through). A ruler press without vertical movement, or a grip
  drag, emits `seek(ticks)`. Rows get the grid lines through `:slotted(.uk_timeline_row)` and the
  `--cell`, `--beat` variables.
- `components/uikit/timeline/timeline.gestures.js`: the pointer session (rAF-throttled, drained on
  unmount) and the collision functions, pure over `{ tick, length }` lists.
- The Sequence is rebuilt on it, keeping its family heads, holders, fade curves, covered and off
  stretches, and its class names on items and rows (the manual's `timeline-add` demo targets
  `.widget_pool_timeline_grid_row`).

### 6. Views
- Layout: in Timeline, `timeline.arrangement.vue` takes the console's place (`flex: 1 0 60%`
  beside the visualizer), and `timeline.clip.vue` always fills the strip below, in an
  `app-live-region`, with the `y` resize handle: selecting a clip never resizes the visualizer.
  Only Console keeps `top_fragments.full`. `timeline.pool.vue` goes.
- `$view`: `clipIds` (session), `clip` (the one clicked last, still there), `selectClips(ids,
  last)`; `timelineUid` goes. Escape or a click on an empty part clears it.
- Arrangement: header (title, then at the right `timeline.transport.vue`: labelled
  `uk-button`s Play (toggleable, sea green as the BPM dot) and Stop, as the Visualizer's and
  Console's headers; the stop glyph fills its box, so `icon-size="xs"`, a new opt-in prop);
  `uk-timeline` with `ticksPerBar` 16 and `follow` (the playhead running out of view turns the
  page; one the operator scrolled out of view is left alone until it is back in view);
  `timeline.position.vue` (bars and timecode, read live) in its corner. Lane head: the group's colour mark, name and clip count, a square
  icon-only `uk-button` **+**. Lanes share the height under the ruler
  (a ResizeObserver on the grid, `MIN_LANE` 56 px); a head's `uk-resize-handle` (new opt-in
  `size`: the caller keeps the size, the handle emits `resize` and, on a double-click, `reset`)
  sets the lane's height for the session (component data, never saved), the others share the
  rest. The lane of the clip open below is lit. Adding goes through `_popups/timeline.popup.add.vue` (`uk-popup`, a
  filterable `uk-list` of the group's chases with their colour, Bar and Beat
  `uk-num-input`s; OK or a row's double-click places). A clip: a
  header bar in `chaseColour` mixed half with the base (inverted when selected), its name sticky
  past the lane heads, a body at a 10% tint holding one SVG drawn in pixels (no viewBox, nothing
  stretched): a `<pattern>` one chase pass wide (x = −offset) of the chase's items as rects, a
  row per used lane, scaled by `patternTransform` (the cell, a row of at most 8 px centred in the
  body: lane heights are known, never measured), every item in one light tint of the colour;
  a line at each loop. The items come from a computed
  per chase uid, so an edit redraws every clip of it. Its left edge trims (start and offset move
  together, the end stays), its right edge resizes; dragging a clip of a selection moves the
  selection, stepping a beat at a time while all of it fits. A drag on an empty part draws a box
  (the `overlay` slot) selecting what it touches; Left/Right nudge, Ctrl+A selects all. Drags
  commit one `History.step` on release.
- Clip panel: idle stripes as the modifier strip, with an empty state as an empty list's ("No clip
  selected"); with a clip selected, `chase.modifier.fragment
  .vue` for its chase, which gets optional `chase` and `group` props (default `$view`'s) and
  `deletable` (false here: Delete in the panel never deletes the chase).
- Keys (`keys.mixin.js`, arrangement focused): Delete, Backspace, Ctrl+D, Escape.

### 7. Time display
Bars as `bar.beat.sixteenth` from 1; timecode `hh:mm:ss:ff` at 30 fps from `position *
Live.barDuration`.

## Risks / Trade-offs

- [Rebuilding the Sequence can regress it] → keep its class names and gestures, check the
  `timeline-add` and `chase-modifier` previews, play the demo's chases.
- [Positions in bars while the epic plans plain time with tempo changes] → unit 2 converts at
  load; one BPM means both read the same now.
- [A hand stop of a clip's chase is undone by the next clip of the same chase] → spec'd, as a
  console's timecode re-sync.
- [Many clips' SVGs] → one SVG per clip and one pattern per clip, items computed once per chase.

## Migration Plan

Additive: `timeline` defaults to no clips; older shows open saved. The demo showfile gets one
timeline built from its sections (`timelines` from the first build becomes `timeline`).
