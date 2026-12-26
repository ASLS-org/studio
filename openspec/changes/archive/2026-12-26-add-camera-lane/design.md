# Design

## Context

`CameraMoves` (`plugins/visualizer/camera_moves.js`) already swings the camera between two views
on wall-clock time. The timeline knows where the playhead is at any frame (`positionNow()`).
Models never import the visualizer; the visualizer fragment wires the two.

## Goals / Non-Goals

**Goals:** a camera view that depends only on the playhead, so a seek shows exactly what playing
shows; nothing allocated per frame.
**Non-Goals:** a video export (it can later ask for the view at any position).

## Decisions

1. **Shots, not keyframes** (the user, 2026-12-26). Holding a view needs two equal keyframes; a
   shot holds by default, the gap is the move, touching is a cut, and the clip gestures apply.
2. **Model.** `CameraShot` in `timeline.model.js`: `start`, `length` (bars, `CLIP_GRID`), `name`,
   `view` (`position`, `target`, `fov`: one virtual accessor, replaced whole, recorded once),
   `ease` (a `Fade`, as a scene's: same presets, curve and undo), `drift`, `amount`. `Timeline.shots`, ids shared with clips (`nextClipId`), edits through
   `History.change`. `showData.camera`, rebuilt in `Timeline.load`. Not counted in `Timeline.end`.
3. **View at a position.** `Timeline.cameraAt(position, out)` fills a reused object: the shot(s)
   concerned, the eased move factor and each side's drift factor. A drift's speed ramps over the
   first and last fifth of the shot on the sides that have a move, and is constant at a cut.
4. **Geometry.** `plugins/visualizer/camera_path.js` turns that into a position, target and field
   of view: target and distance interpolated, direction slerped, opposite views over the top. The
   swing is shared with `CameraMoves`, taken out of it rather than copied. Orbit drift turns
   around the vertical through the target; push and pull change the distance, within the orbit
   controls' limits.
5. **Following.** The fragment gives the visualizer a position source; its frame loop, before
   `moves.update()`, places the camera only when the position changed since the last frame.
   Follow is `$view` runtime state. The controls' `start` event turns it off, as do the gizmo,
   Home, Frame and Go to.
6. **Field of view.** Following sets the camera's lens, never `Visualizer.fov` (saved, undoable).
   The lens stays when the hand takes over (no jump); Home puts the show's back.
7. **Path.** One line object and one instanced camera mark, on an overlay the beams, outline and
   picking ignore; rebuilt when shots or the selection change, never per frame. Segments within
   1 m of the camera fade out, so a camera standing on its path isn't blinded.
8. **UI, from shared parts** (the user, 2026-12-26). The lane (`timeline.camera.vue`) shares the
   chase clips' look (`timeline.clip.css`) and gestures; numbers and colours come from one place
   for the lane and the path (`views/utils/shots.js`). The panel (`timeline.shot.vue`) uses the
   scenes' curve widget, the Position Tool's axis fields (`placement.js` `POSITION_FIELDS`) and
   widget header actions. Curves and option pictures are drawn by `views/utils/curve.js`. No
   explanatory text under fields.

**Per-frame cost:** one binary search and a few vector operations; following keeps the 3D view
drawing every frame, as moving lights already do.

## Risks / Trade-offs

- [The camera follows ticks and stutters] → `positionNow()`, as the playheads do; checked by
  comparing steps frame to frame.
- [The orbit controls' damping fights following] → the target and position are written before
  `controls.update()`, any leftover inertia cleared; checked with a flick, then Follow.
- [A path through the rig] → moves swing around the target; the path shows it, a shot between fixes
  it.
