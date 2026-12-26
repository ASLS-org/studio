# Proposal

Epic: `openspec/epics/timeline.md`, unit 4.

## Why

The 3D view is the best way to show a programmed show to a client or a band before the event, but
its camera stands still unless someone drags it. A preview needs the camera to move with the show.

## What Changes

- The timeline has a **camera lane** of **shots**. A shot holds a view (position, target, field of
  view) taken from the visualizer. The space between two shots is the camera's move; shots that
  touch make a cut.
- Shots are added at the playhead from the current view, then moved, trimmed, duplicated and
  deleted as other clips are.
- The clip panel edits a shot: name, lens, X/Y/Height of the camera and of what it looks at, **Set
  from view**, an eye showing it, a slow **drift** while it holds, and the ease of the move into it
  (a scene's fade curve).
- **Follow**, in the camera lane's head: the camera follows the lane while the
  timeline plays or its playhead moves. Moving the camera by hand turns it off.
- The camera's path is drawn in the 3D view while a shot is selected, numbered and coloured as the
  shots on the lane.

## Capabilities

### New Capabilities

### Modified Capabilities
- `timeline`: the camera lane, its shots, their moves and drift.
- `visualizer`: following the lane, the camera's path.
- `showfile`: shots saved in the show.

## Impact

- Showfile: shots saved in the timeline; older shows open without any.
- Unsaved marker: shot edits mark the show unsaved; following never does.
- Live playback and timing: none.
- WSC output: none.
- Visualizer: the camera is placed each frame while following, so every frame draws then. No
  allocation per frame.
- Web vs Electron: same.

## Out of scope

- Exporting the preview as a video file.
- Several cameras, camera shake, a curve editor for moves.
- Editing the path by dragging it in the 3D view.
- Following in Program and Console modes.

Manual: `programming/timelines` (the camera lane), `interface/visualizer` (Follow, the path),
`reference/shortcuts`, `reference/glossary` (Shot).
