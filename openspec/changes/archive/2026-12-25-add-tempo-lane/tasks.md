# Tasks

## 1. Engine (models/DMX)

- [x] 1.1 Tempo-time clock (design § 1): `Live.update` advances `Live.time` by
  `dt * bpm / REFERENCE_BPM` (0 while paused, 0 on IDLE), `beatDuration` / `barDuration` fixed at
  the reference tempo, `Chase.barLength` from `Live.barDuration`. Grep `Live.time`,
  `barDuration`, `beatDuration`, `Live.bpm` in `src/` and fix any real-time reader. Verify: in
  the app at 120 BPM a demo chase, an effect and a fade look as before; changing the BPM field
  mid-chase, mid-wave and mid-fade carries each on from where it was (no jump), and the toolbar
  pulse follows the new tempo.
- [x] 1.2 Tempo points (design § 2): `TempoPoint` (`at` in bars on a beat, `bpm` 20 to 300),
  `Timeline.tempos` in order (a jump: two on one beat, arriving first), `addTempo` /
  `deleteTempo` / `setTempo` (a move stays between its neighbours), `showData.tempos` in order,
  missing → `[]`, `reset` on clear. (Built for steps on 2026-12-25, reworked for points.) Verify:
  add, add a jump, move, edit, delete from the console; undo and redo each; save, reload, same
  points; an older showfile opens with none and no `*`.
- [x] 1.3 The lane drives the tempo (design §§ 3, 4): `Show._bpm` saved, `Show.bpm` shows
  `Live.bpm`, `Show.tempoLocked`; setter and `tapTempo` ignored while locked; `bpmAt`
  interpolates (holds before the first and after the last point, the leaving point on a jump);
  each tick follows it, a crossed point splits the tick; `seek` / `play` set it, `stop` (and the
  end) restores `_bpm`. Verify: 128 at bars 1 and 17 then 140 at bar 17 switches on bar 17; 120
  at bar 1 to 140 at bar 5 reads 130 at bar 3; a seek back reads 128; the console's BPM knob and
  Tap do nothing while it plays; Stop gives back the show's BPM; saving while it plays keeps the
  show's BPM and no `*`.
- [x] 1.4 Timecode (design § 5): `Timeline.secondsAt(position)` through holds, jumps and ramps.
  Verify: the jump reads 00:00:24:00 at 11.1.1; 120 → 240 over bars 1 to 5 reads 00:00:05:16 at
  5.1.1.
- [x] 1.5 Demo show: tempo points on the demo timeline (the Breakdown slowing, a ramp into the
  Drop), if they read well. Verify: first run plays them and the BPM follows.

## 2. UI (views)

- [x] 2.1 Sketch check: show the tempo row in the running app (screenshot) and wait for the
  user's OK before 2.2 to 2.4 are polished (memory: validate UI before full checks). Done: the
  first strips were turned down for an Ableton automation envelope (ramps, a fitted scale); the
  envelope gets its own screenshot check in 2.2.
- [x] 2.2 `uk-timeline` band (`band-head`, `band`: sticky, grid, past-end shade, playhead) and
  `timeline.tempo.vue`: the envelope as SVG in pixels (line through the points, flat to the
  ends, a dot and BPM per point), the scale fitted (frozen while dragging) with its top and
  bottom tempos on the head, the head's name, count or "Follows the show's BPM" and **+**; the
  lane's height resizable for the session, the lanes sharing the rest. Double-click adds a point
  under the pointer, a point drags in time and BPM between its neighbours, double-click edits,
  right-click or Delete deletes, one undo step each. Screenshot to the user before polishing.
  Verify: each gesture in the demo, undo after each; the Sequence (Program) has no band.
  Done: reviewed (text in the ruler's type on chips, the head's **+** aligned, the scale in its
  summary). A point's press captured the pointer on the SVG (the capture throws on non-HTML
  elements, and a root comment made `$el` a text node): it captures on the lane's ref, only once
  the pointer travels, so a double-click reaches the point.
- [x] 2.3 The tempo popup `_popups/timeline.popup.tempo.vue` (bar.beat, BPM), as the add-clip
  popup, for **+** (the playhead's beat, the tempo there) and a point's double-click. Verify:
  both open it filled in; OK adds or edits; Escape cancels; **+** on a beat with one point makes
  a jump.
- [x] 2.4 Toolbar: BPM field `locked` and Tap disabled-looking while `$show.tempoLocked`, titles
  saying the timeline sets the tempo, values through the live mixin. Corner timecode from
  `secondsAt`. Verify: while the demo timeline plays across a ramp, the field glides, locked;
  after Stop it is editable again.

## 3. Checks

- [x] 3.1 `app:check`: a `tempo` scenario (a chase, a wave and a fade across a BPM change go on
  without a jump; the lane jumps on its beat and glides along a ramp, a seek sets it, Stop gives
  it back; BPM field and Tap locked; point edits one undo step each; saving while playing keeps
  the show's BPM). Verify: `--only tempo` passes.
- [x] 3.2 `--only timeline`, `timing`, `loops`, `smooth`, `demo` and `undo` pass (the clock
  change touches every timed path). Done: 69 of 70; `timeline`'s block check fails now and then
  (51 to 175 ms after its first clip click, under the check's software GL): the clip panel's
  first open, unchanged from unit 1 (its code measured 59 ms on the same click; on the GPU
  neither blocks).

## 4. Docs

- [x] 4.1 Manual: the tempo lane in `programming/timelines` (and the `TimelineLanes`
  illustration if it reads better with a tempo row); where the tempo comes from in
  `concepts/timing`; the locked BPM field in `getting-started/interface#toolbar`. Verify in
  `npm run docs:manual:serve`. `docs:manual:check` (presets `toolbar-menus`, `toolbar-file`,
  `chase-modifier`, `timeline-add`, `chase-play`, `master-row` touch changed files) runs once on
  `epic/timeline`.
  Done: a Tempo Lane section (points, ramps, jumps, gestures, the lock, Stop), Changing the Tempo
  in `concepts/timing`, the locked BPM and Tap in `programming/playback`'s clock table (the
  interface page links there), glossary and shortcuts rows. Rendered on the manual dev server, no
  errors. `TimelineLanes` left as it is (a drawing can't show a tempo row playing).
- [x] 4.2 AI context: `models/DMX/CLAUDE.md` (Live's tempo-time clock and its trap, tempo
  points), `views/CLAUDE.md` (the tempo row), root `CLAUDE.md` app:check list (`tempo`), skill
  `dmx-model-change` if it states time units. Verify: every path named exists.
- [x] 4.3 Epic doc: the open question settled (clips keep their bar), unit 2's status. Verify:
  `openspec validate add-tempo-lane --strict`.
- [x] 4.4 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Archive in `feat/add-tempo-lane`, then a PR into `feat/add-timelines` (stacked); the whole
  stack is reviewed at the end.
