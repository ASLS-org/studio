## MODIFIED Requirements

### Requirement: Home
The visualizer header SHALL offer **Home**, **Frame** and **Hide**. **Home** (also the Home key)
SHALL move the camera, in about half a second, to the show's own Home when it has one (set in the
visualizer settings), else to look at the whole rig from the audience side, three quarters from
above; an empty stage SHALL be seen from that side at a default distance. An orbit, pan or zoom by
the operator SHALL stop the move.

#### Scenario: Home
- **WHEN** the operator clicks **Home**
- **THEN** the camera looks at the whole rig from the audience side, from above

#### Scenario: A show's own Home
- **GIVEN** a show whose Home was set from a view of the front truss
- **WHEN** the operator clicks **Home**
- **THEN** the camera goes back to that view

## ADDED Requirements

### Requirement: Visualizer settings popup
The visualizer settings (Preferences, Ctrl+Shift+V) SHALL open as a popup laid out like Arrange
and Outputs: a list of sections on the left (Quality, Haze & light, Stage, Camera, Gizmo,
Overlays) and the chosen section's page on the right, a heading (icon, name, one line saying
what it holds and whether it is saved in the show or kept on this device) then one row per
setting. Cancel SHALL put back every value the popup opened with.

#### Scenario: Pick a section
- **WHEN** the operator opens the visualizer settings and clicks **Stage**
- **THEN** the page shows the grid, floor, floor shade and background settings

#### Scenario: Cancel
- **GIVEN** the popup open, the operator set the background to red and the move step to 1 m
- **WHEN** the operator presses Cancel
- **THEN** the background and the move step are back to what they were

### Requirement: Stage look and camera are saved in the show
The Stage section SHALL offer the grid (on or off), the floor (on or off), the floor's shade
(0-100 %) and the background colour; the Camera section the field of view (20-90°) and **Set
Home from this view** / **Reset Home**. They SHALL be saved in the show, mark it unsaved when
changed and be undoable, as the haze, brightness and exposure. Hiding the floor SHALL hide the
beams' light on it too.

#### Scenario: Background colour
- **WHEN** the operator sets the background to dark blue and saves the show
- **THEN** the 3D view's background is dark blue, and still is after reopening the show

#### Scenario: Undo a stage change
- **WHEN** the operator turns the grid off, then presses Undo
- **THEN** the grid shows again

#### Scenario: Older show
- **WHEN** the operator opens a show saved before these settings existed
- **THEN** it shows the grid and the floor at 100 %, today's background, 50° and the default
  Home, and the show is not marked unsaved

### Requirement: Gizmo snapping and overlays are per device
The Gizmo section SHALL offer the move step (off, 0.1, 0.25, 0.5 or 1 m, default 0.5 m) and the
rotate step (off, 5°, 15°, 45° or 90°, default off) of the move and rotate gizmo; the Overlays
section the stats panel (off by default) and the view gizmo (on by default). The stats panel
SHALL show, in a corner of the 3D view, its frames per second, frame time and draw calls per
frame. These settings SHALL be kept on the device across reloads, like the quality, and never
saved in the show.

#### Scenario: Rotate in 15° steps
- **GIVEN** the rotate step at 15°
- **WHEN** the operator turns a fixture with the gizmo (R)
- **THEN** its rotation moves in 15° steps

#### Scenario: Stats
- **WHEN** the operator turns the stats panel on
- **THEN** a corner of the 3D view shows frames per second, frame time and draw calls, and they
  are still shown after a reload

#### Scenario: Hide the view gizmo
- **WHEN** the operator turns the view gizmo off
- **THEN** the axes in the corner of the 3D view go, and the show is not marked unsaved
