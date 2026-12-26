# Tasks

## 1. Engine (models/DMX)

- [x] 1.1 Chase clock: `Chase.cue(state, onReady, press, { at, loop, time })` begins at once at
  `at` ms with a runtime `looping`, read by `update`, `runsOn` and `continues`; add
  `Chase.seek(at, time)`. Verify: a demo chase started at bar 3 shows its bar-3 look at once.
- [x] 1.2 One timeline: `timeline.model.js` keeps `Timeline` and `Clip`, drops `Timelines`
  (uid, name, pool edits); `show.timeline`, `showData.timeline` (`{ clips }`, dangling clips
  dropped), load with no clips by default, `reset` on clear. Add `room(groupId, start, except)`;
  `place` takes the room, `duplicate` replaces. Verify: save, reload, same
  clips; an older showfile opens with none and no `*`; undo and redo each edit.
- [x] 1.3 Playback: `play`, `stop`, `toggle`, `seek`, one `Live.add` tick (design § 3). Verify:
  two clips of one group play in turn; a seek mid-clip shows its look at once; toolbar pause
  holds it.
- [x] 1.4 Target: `lighting.timeline` (trigger, named Timeline), `press` → `toggle`, `read.active`;
  the target tree's Timelines category becomes one Timeline row. Verify: a console key plays and
  stops it and shows On while it plays.
- [x] 1.5 Demo show: `timelines` → `timeline: { clips }`. Verify: first run (cleared storage)
  shows the clips in Timeline and plays them.

## 2. Shared timeline (views/uikit)

- [x] 2.1 `uikit/timeline/uikit.timeline.vue` (`UkTimeline`) and `timeline.gestures.js` (design
  § 5), exported from the kit's index. JSDoc and `@story`. Verify: lint, and 2.2.
- [x] 2.2 Rebuild the Sequence on it, keeping family heads, holders, curves, covered and off
  stretches, gestures and class names; a ruler click moves its playhead. Verify: open demo
  chases in Program, add, move, resize, delete an item, zoom and reset, drag the playhead; the
  look matches before.

## 3. Timeline mode (views)

- [x] 3.1 Layout: the arrangement beside the visualizer at full height; with a clip selected the
  clip panel below with a resize border; drop `timeline.pool.vue`. Verify: Alt+1/2/3 switch, the
  visualizer redraws at its size, a playing chase goes on.
- [x] 3.2 `$view`: drop `timelineUid`; `clipIds`, `clip` (clicked last), `selectClips`. Verify:
  deleting the selected clip closes the panel.
- [x] 3.3 Arrangement on `uk-timeline`: header (transport, Follow), **+ Section** in the corner,
  lane heads (colour, name, **+**), clips (header in the chase colour, the chase's sequence drawn
  small through a pattern, loop marks), Ableton's look. Verify: screenshot on the demo; 28.1.1 /
  00:00:54:00 at bar 28 at 120 BPM.
- [x] 3.4 Clip gestures: double-click a lane (chase menu at that bar), drag and resize up to the
  neighbours, click / Ctrl / Shift select, Escape and empty clicks clear, right-click and Delete
  delete, Ctrl+D duplicates. Verify: one undo step per gesture; a clip never leaves its lane or
  covers another by dragging.
- [x] 3.5 Clip panel: **Clip** widget (Chase, Start, Length, Offset) beside the chase modifier
  given `chase`, `group`, `deletable: false`. Verify: editing an item in the panel redraws every
  clip of that chase; picking another chase keeps the clip's start and length.
- [x] 3.6 Chase editor: the TIMELINE panel title becomes **Sequence**.
- [x] 3.7 Show the user screenshots of the mode and the Sequence (first round reviewed).
- [x] 3.8 Rework from the review: drop the Clip widget (the left edge trims the offset); the clip
  panel always shown, idle without a clip; adding through a kit popup from a lane's **add**, a
  double-click or **add section**; the transport as labelled header buttons (play, stop), the
  position in the ruler's corner; no Follow toggle; idle stripes below the rows and after the
  end. Verify: the visualizer keeps its size; trim moves start and offset; the popup opens at the
  beat double-clicked.
- [x] 3.9 Show the user screenshots of the rework (second round reviewed).
- [x] 3.10 Second rework: the clip panel's empty state; timeline rows solid over the stripes, the
  stretch after the end solid stripes; **add section** and `placeSection` dropped; the transport
  as square icon buttons (`uk-button` `icon-size`, icon-only squares). Verify: no stripes through
  the lanes; buttons 20 px squares.
- [x] 3.11 Show the user screenshots of the second rework (reviewed: still sloppy).
- [x] 3.12 Third rework: lanes share the height (56 px least), resized one by one from their
  heads (`uk-resize-handle` `size`, `reset`) for the session; a square **+** and a clip count in
  each head, the active lane lit; clips drawn in pixels (pattern transform, no stretched
  viewBox), toned down (one tint, sticky names, rounded); the selection moves together; box
  selection, Left/Right nudge, Ctrl+A. Verify: lanes 109 px each in 680 px, a 60 px drag makes
  169 px and the others 97; a box over four clips selects four; five clips moved 2 bars together;
  nudges by a beat and a bar.
- [x] 3.13 Show the user screenshots of the third rework (reviewed: transport out of place,
  lanes should go on after the end).
- [x] 3.14 Transport as labelled header buttons at the right (Play sea green, Stop); after the
  end the rows go on under the old dark shade (`--timeline-past-end`), in both timelines;
  following no longer pulls back a view the operator scrolled away. Verify: scrolled 2000 px
  away while playing, the view stays; back at the playhead, one page turn.

## 4. Checks

- [x] 4.1 `app:check`: a `timeline` scenario (switch to it, play the demo timeline, seek, stop,
  one undo per clip gesture, the clip panel shows the clip's chase, no main-thread block over the
  limit), and `modes` updated. Verify: `--only timeline` and `--only modes` pass.
  Done: `timeline` passes (10 checks: move, resize, trim, nudge, duplicate, delete each one named
  step; Play, a ruler click, Stop; no block). Its first run blocked 130 to 160 ms per edit: the
  arrangement compared the show with its save itself, as well as the toolbar after the gesture
  (two serialisations); it now leaves it to the toolbar. `modes` has Timeline on the rail and
  Alt+2, all its checks pass but the block one, which fails the same way on the baseline (HEAD
  without this unit: Program and Console switches under the check's software GL). On the GPU no
  switch blocks over 50 ms on either.
- [x] 4.2 `npm run app:check -- --only demo` and `--only undo` pass (40 checks).

## 5. Docs

- [x] 5.1 Manual: new `programming/timelines` page (lanes, clips, gestures, clip panel,
  transport, hand plays, the target) with an illustration, in the sidebar and `nav.js`; the mode
  in `getting-started/interface`; glossary rows (timeline, clip, lane, Sequence); "Timeline" →
  "Sequence" in `programming/chases` and the `timeline-add` preset title. Verify in
  `npm run docs:manual:serve`; `docs:manual:check` runs once on `epic/timeline` before it merges.
  Done: the illustration is `<TimelineLanes />` (three lanes, a running playhead, a ruler click
  seeks); also concepts (Timeline, what owns what), shortcuts (Timeline, Alt+2), the intro's
  table, the chase anchors (`#the-sequence`). Rendered on a dev server, no errors.
- [x] 5.2 AI context: `models/DMX/CLAUDE.md` (the timeline, the placeable chase clock),
  `views/CLAUDE.md` (Timeline mode, `uk-timeline`, `fragments/timeline/`), root map and
  `app:check` list, skill `user-manual` coverage map rows, skill `vue-ui-change` (`uk-button`
  `icon-size` and icon-only squares, `uk-resize-handle` `size`, the `--timeline-past-end` token). Verify: every path named exists.
  Done, plus `openspec/config.yaml` (vocabulary, `timeline` capability). The root `app:check`
  list gets `timeline` with 4.1.
- [x] 5.3 Epic doc: one timeline per show, the review's decisions, unit 1's status. Verify:
  `openspec validate add-timelines --strict`.
- [x] 5.4 `npx eslint` on all touched files is clean (the manual's `TimelineLanes.vue` too, with
  `--no-ignore`). Run again after 4.1.
