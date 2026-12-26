# Spec Delta

## ADDED Requirements

### Requirement: The camera lane
The timeline SHALL have one camera lane, between the tempo lane and the music lanes, holding
**shots**: each holds a view of the stage (camera position, point looked at, field of view) from
its start to its end, in bars. Shots SHALL never overlap and SHALL not move the timeline's end. An
empty lane SHALL leave the camera alone. The lane SHALL number shots from 1 in order, each in the
palette's colour for its number. The demo show SHALL have shots.

#### Scenario: A show without shots
- **GIVEN** a timeline whose camera lane is empty
- **WHEN** the operator plays it
- **THEN** the camera stays where it is

#### Scenario: A shot past the last clip
- **GIVEN** a timeline whose last clip ends at bar 73 and a shot lasting to bar 80
- **WHEN** the timeline plays
- **THEN** it stops at bar 73

### Requirement: Adding shots
The camera lane's **+** SHALL add a shot of the visualizer's current view at the playhead, and a
double-click on an empty part of the lane one where it was clicked: 4 bars long, or up to the next
shot. With the playhead inside a shot, **+** SHALL end that shot there, the new one taking the rest
of it; it SHALL be disabled where either would be shorter than a beat. Adding SHALL be one undo
step and select the new shot.

#### Scenario: Add at the playhead
- **GIVEN** the playhead at bar 9, no shot after it, and the camera on the drum riser
- **WHEN** the operator clicks the camera lane's **+**
- **THEN** a shot of the drum riser runs from bar 9 to bar 13, selected

#### Scenario: Add inside a shot
- **GIVEN** a shot from bar 1 to bar 9 and the playhead at bar 5
- **WHEN** the operator aims the camera elsewhere and clicks **+**
- **THEN** the first shot ends at bar 5, a shot of the new view runs from bar 5 to bar 9, and one
  Undo puts the first shot back

### Requirement: Editing shots
Shots SHALL be selected, moved, trimmed at both edges, nudged, duplicated and deleted with the
gestures, keys and grid of chase clips, along the camera lane only, stopping against their
neighbours; each gesture SHALL be one undo step. Trimming a shot's start SHALL not change its view.
Shots SHALL share the selection of the timeline's clips.

#### Scenario: Move with a chase clip
- **GIVEN** a shot and a chase clip selected
- **WHEN** the operator presses the right arrow
- **THEN** both move one beat later, in one undo step

### Requirement: Moves between shots
Across the space between two shots the camera SHALL move from the first one's last view to the
second one's first, reaching it as the second starts, swinging around the point it looks at, its
field of view changing with it. The second shot's **Move in** SHALL shape the move, as a scene's fade
does (the same types and curve, Ease in-out by default). Shots that touch SHALL cut. Before the first
shot the camera SHALL hold its first view; after the last, its last view.

#### Scenario: A move
- **GIVEN** a shot ending at bar 5 and the next starting at bar 9, on Ease in-out
- **WHEN** the playhead goes from bar 5 to bar 9
- **THEN** the camera leaves the first view slowly, is half way at bar 7, and settles into the
  second view at bar 9

#### Scenario: A cut
- **GIVEN** two shots touching at bar 9
- **WHEN** the playhead crosses bar 9
- **THEN** the view changes at once to the second shot

### Requirement: Drift
A shot SHALL have a **Drift**: **Still** (the default), **Push in**, **Pull out**, **Orbit left**
or **Orbit right**, and an **Amount** reached at the shot's end: 0 to 50 % of the distance to the
point looked at (default 10 %), or 0 to 90° around it (default 10°). The drift SHALL start and end
gently beside a move and run steadily through a cut.

#### Scenario: Push in
- **GIVEN** an 8-bar shot 20 m from the stage, drifting **Push in** by 10 %
- **WHEN** the playhead reaches its end
- **THEN** the camera has slid forward to 18 m, and the next move leaves from there

### Requirement: The shot panel
With a shot selected, the clip panel SHALL show its **Name**, **Drift** and **Amount**, its **Lens**
(field of view, 20 to 90°), its **View** (see A shot's view) and its **Move in**, the ease of the
move into it. Each edit SHALL be one undo step.

#### Scenario: Ease a move
- **GIVEN** a shot with space before it
- **WHEN** the operator picks Cubic out as its Move in
- **THEN** the lane draws that curve and the camera moves so, in one undo step

### Requirement: A shot's view
The panel's **View** SHALL hold X, Y and Height, in metres, of the camera and of what it looks at.
Its header SHALL offer **Set from view** (the shot takes the visualizer's current view) and an eye
(the camera goes to the shot's first view, without playing). While the 3D view looks through the
shot, it SHALL follow edits of the shot's view and lens.

#### Scenario: Type a position
- **GIVEN** the 3D view showing a shot, after a press on its eye
- **WHEN** the operator types 5 in the camera's **X**
- **THEN** the shot and the 3D view move to X 5 m, in one undo step

#### Scenario: Re-aim a shot
- **GIVEN** a shot selected, then the camera moved by hand
- **WHEN** the operator clicks **Set from view**
- **THEN** the shot holds the view on screen, in one undo step

#### Scenario: Go to
- **WHEN** the operator clicks the eye of a shot at bar 33 with the playhead at bar 1
- **THEN** the camera moves to that shot's view, and the playhead stays at bar 1
