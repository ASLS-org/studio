# Spec Delta

## MODIFIED Requirements

### Requirement: The camera moves only when asked
The 3D view's camera SHALL move only when the operator orbits, pans or zooms it, asks for a view
(the view gizmo, Home, Frame, a shot's eye), or follows the timeline's camera lane (see
Following the camera lane). Selecting fixtures, dragging them with the gizmo, typing a position,
switching panels and opening another show SHALL leave the camera where it is. When Studio starts,
the view SHALL open at Home, once the show's fixtures are in place.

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

## ADDED Requirements

### Requirement: Following the camera lane
The camera lane's head SHALL offer **Follow**, lit when on (as Studio starts).
While it is on and the camera lane has shots, the camera SHALL take the lane's view whenever the
playhead moves: playing, or put elsewhere by hand. With the playhead still, or in another mode, the
camera SHALL be left alone. Following SHALL not change the show's own field of view nor mark the
show unsaved.

#### Scenario: Play
- **GIVEN** Follow on and shots on the camera lane
- **WHEN** the operator plays the timeline
- **THEN** the camera holds each shot, moves between them and cuts where they touch

#### Scenario: Another mode
- **GIVEN** the timeline playing with Follow on
- **WHEN** the operator switches to Program
- **THEN** the camera stops where it is, and follows again back in Timeline

### Requirement: Taking the camera by hand
Orbiting, panning or zooming by hand, the view gizmo, Home, Frame and a shot's eye SHALL turn Follow
off, the camera going on from where it is. Clicking Follow SHALL turn it on again and take the
lane's view at the playhead. Adding a shot and **Set from view** SHALL turn it on without moving
the camera. Home SHALL give the camera the show's own field of view back.

#### Scenario: Orbit while it plays
- **GIVEN** the camera following a playing timeline
- **WHEN** the operator drags in the 3D view
- **THEN** Follow goes out, the camera obeys the drag, and the timeline plays on

#### Scenario: Aim, then place
- **GIVEN** shots on the lane and Follow on
- **WHEN** the operator orbits to a new view, clicks the ruler at bar 17 and clicks the lane's **+**
- **THEN** the camera keeps the new view throughout, the shot at bar 17 holds it, and Follow is lit

### Requirement: The camera's path in the 3D view
In Timeline mode, while a shot is selected and the timeline isn't playing, the 3D view SHALL draw
the camera's path: a line along its moves and drifts, broken at cuts, and a small camera with its
shot's number at each first view, all in the shots' colours on the lane, the selected one white. The path SHALL follow edits
at once, never hide the rig from the pointer, and never show around the camera itself.

#### Scenario: See the moves
- **GIVEN** three shots, the last two touching
- **WHEN** the operator selects the first shot and orbits away
- **THEN** the 3D view shows three small cameras, a line from the first to the second, and none
  between the second and the third

#### Scenario: Play
- **WHEN** the operator plays the timeline with a shot selected
- **THEN** the path goes away, and comes back when the timeline stops
