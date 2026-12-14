## ADDED Requirements

### Requirement: The camera moves only when asked
The 3D view's camera SHALL move only when the operator orbits, pans or zooms it, or asks for a
view (the view gizmo, Home, Frame). Selecting fixtures, dragging them with the gizmo, typing a
position, switching panels and opening another show SHALL leave the camera where it is. When
Studio starts, the view SHALL open at Home (see Home and Frame), once the show's fixtures are in
place.

#### Scenario: Select fixtures
- **GIVEN** the camera looking at the whole rig
- **WHEN** the operator selects fixture 3 in the universe fixture pool, then opens a group
- **THEN** the camera has not moved

#### Scenario: Drag with the gizmo
- **WHEN** the operator drags a selected fixture 2 m along X with the gizmo
- **THEN** the fixture moves and the camera stays still during and after the drag

#### Scenario: Start
- **WHEN** Studio starts with the demo show
- **THEN** the view shows the whole rig from the audience side

### Requirement: View gizmo
The 3D view SHALL show the world axes in a corner, turning with the camera, with a positive and
a negative end per axis (X left to right as the audience sees it, Y from the audience to the
back, Z up). Clicking an end SHALL turn the camera, in about half a second, to look along that
axis at the point it looks at, from the same distance. Hovering an end SHALL name its view: +Z
**Top**, −Z **Below**, −Y **Front**, +Y **Back**, −X **Left**, +X **Right**.

#### Scenario: Front view
- **WHEN** the operator clicks the gizmo's −Y end
- **THEN** the camera looks at the stage from the audience, level, at the same distance, with
  up still up

#### Scenario: Top view
- **WHEN** the operator clicks the gizmo's +Z end
- **THEN** the camera looks straight down, with the back of the stage at the top of the view

#### Scenario: Name on hover
- **WHEN** the pointer rests on the gizmo's −Y end
- **THEN** it reads **Front**

#### Scenario: No axes on the floor
- **WHEN** the operator looks at the stage origin
- **THEN** no axes are drawn there

### Requirement: Home
The visualizer header SHALL offer **Home**, **Frame** and **Hide**. **Home** (also the Home key)
SHALL move the camera, in about half a second, to look at the whole rig from the audience side,
three quarters from above; an empty stage SHALL be seen from that side at a default distance.
An orbit, pan or zoom by the operator SHALL stop the move.

#### Scenario: Home
- **WHEN** the operator clicks **Home**
- **THEN** the camera looks at the whole rig from the audience side, from above

### Requirement: Frame
**Frame** (also the period key, and a double-click on a fixture row in the patch bay or a
fixture pool) SHALL move the camera, in about half a second and keeping its direction, so that
the selected fixtures (the double-clicked one) fill the view; with nothing selected it SHALL
frame the whole rig. An orbit, pan or zoom SHALL stop the move. The period and Home keys SHALL
not act while the operator types in a field or a popup is open.

#### Scenario: Frame the selection
- **GIVEN** fixtures 5 and 6 selected, far from the camera
- **WHEN** the operator presses the period key
- **THEN** the camera moves toward them along its current direction until both fill the view

#### Scenario: Double-click a fixture row
- **WHEN** the operator double-clicks fixture 7 in the patch bay
- **THEN** fixture 7 is selected and framed

#### Scenario: Typing in a field
- **WHEN** the operator types "1.5" in the position tool's X field
- **THEN** the camera doesn't move

### Requirement: No recording or auto-rotate
The visualizer SHALL offer no video recording and no auto-rotation. A show saved with
auto-rotate on SHALL open with the camera still and SHALL not be marked unsaved for it.

#### Scenario: Older show with auto-rotate
- **GIVEN** a show saved with auto-rotate on
- **WHEN** the operator opens it
- **THEN** the camera doesn't turn, and the show is not marked unsaved
