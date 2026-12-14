# Proposal

Epic: `openspec/epics/timeline.md`, unit 4.

## Why

The 3D view is the best way to show a programmed show to a client or a band before the event, but
its camera stands still unless someone drags it. A preview needs the camera to move with the show.

## What Changes

- A timeline has a **camera lane** of **keyframes**. Each holds the camera's position, target
  and field of view, set from the current view (as **Set Home** does).
- Keyframes are added at the playhead, moved, updated from the current view and deleted. The
  camera moves smoothly between them, with ease in and out per keyframe.
- While the timeline plays, or when its playhead is moved, the camera follows the lane. Orbiting,
  panning or zooming by hand stops following until **Follow** is turned back on.
- A keyframe can be previewed by clicking it: the camera goes to it.
- The camera path can be shown in the 3D view while editing (a line with the keyframes on it).

## Capabilities

### New Capabilities

### Modified Capabilities
- `timeline`: a camera lane with keyframes.
- `visualizer`: the camera can follow a timeline's camera lane.

## Impact

- Showfile: keyframes saved in each timeline, backward compatible.
- Unsaved marker: keyframe edits mark the show unsaved.
- Live playback and timing: none.
- WSC output: none.
- Visualizer: the camera is moved each frame while following; render on demand draws every frame
  then. No allocation per frame.
- Web vs Electron: same. The pop-out visualizer window follows too.

## Out of scope

- Exporting the preview as a video file (a later unit).
- Several cameras, cuts between cameras, camera shake.
- Fixture lanes or effects driven by the camera.

Manual: `programming/timelines` (the camera lane), `interface/visualizer` (Follow).
