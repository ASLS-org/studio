## ADDED Requirements

### Requirement: Spread opens from the widget it spreads
Pan/Tilt and the colour picker SHALL have **SPREAD** in their header, before ADD, opening the
Position or Colour spread. A channel's menu in the channels widget SHALL offer **Spread…**,
opening the spread of that channel. Each SHALL act on the fixtures selected in the panel in
view, in the order they were picked, and SHALL be greyed (or, in the menu, absent) while fewer
than 2 are selected. Spread SHALL be offered in the universe view and in the scene editor.

#### Scenario: Greyed with one fixture
- **GIVEN** one fixture selected
- **THEN** SPREAD is greyed in Pan/Tilt and the colour picker, and no channel menu offers Spread…

#### Scenario: A channel's menu
- **GIVEN** five fixtures selected in the universe view
- **WHEN** the operator opens the Dimmer's menu and picks Spread…
- **THEN** the Dimmer spread opens

### Requirement: Spread is live and can be cancelled
While a spread popup is open, each change SHALL show at once. In the universe view the values
SHALL be hand-set values in the programmer; in the scene editor they SHALL go into the scene being
edited, unlinking that family's preset. **Apply** SHALL keep them, in the scene editor as one undo
step. **Cancel**, Escape and the close icon SHALL put back what the fixtures (or the scene) had
before the popup opened.

#### Scenario: Cancel on stage
- **GIVEN** three fixtures following a scene, and the colour spread open
- **WHEN** the operator changes a stop, then presses Cancel
- **THEN** the fixtures follow the scene again, and nothing is left in the programmer

#### Scenario: Apply into a scene
- **GIVEN** a Colour scene open in the scene editor, three of its fixtures selected
- **WHEN** the operator spreads red to blue and presses Apply
- **THEN** the scene holds red, purple and blue for them, and one Undo puts back what it held

### Requirement: Channel spread
A channel's spread SHALL spread that channel from **From** to **To** (DMX 0–255). With **Line**,
the first fixture SHALL get From, the last To, the others evenly spaced. With **From centre**, the
middle SHALL get From and both ends To, mirrored.

#### Scenario: A line of dimmers
- **GIVEN** five fixtures selected, From 0, To 200, Line
- **THEN** they get 0, 50, 100, 150 and 200, in the order they were picked

#### Scenario: From the centre
- **GIVEN** five fixtures selected, From 0, To 200, From centre
- **THEN** they get 200, 100, 0, 100 and 200

### Requirement: Colour spread
The colour spread SHALL spread a gradient of two or more colour stops. **Over** SHALL spread it
across fixtures (each fixture one colour) or across cells (every cell of every fixture, in order).
**Line** or **From centre** (mirrored) SHALL apply as for a channel.

#### Scenario: A colour gradient
- **GIVEN** three fixtures selected, stops red and blue, Line
- **THEN** they get red, purple (128, 0, 128) and blue

#### Scenario: Three stops
- **GIVEN** five fixtures, stops red at the start, green in the middle, blue at the end
- **THEN** the first is red, the middle one green, the last blue

#### Scenario: Over cells
- **GIVEN** two pixel bars of 12 cells selected, Over: Cells, stops red and blue
- **THEN** the 24 cells run from red to blue, the first bar's first cell red, the second bar's
  last cell blue

### Requirement: Colour stops on a bar
The gradient SHALL show on a bar of fixed width, whatever the number of fixtures, with a mark for
each fixture or cell. A click on the bar SHALL add a stop there. A stop SHALL be dragged along the
bar. The selected stop SHALL take a colour typed or picked, or one of the show's colour presets,
and SHALL be removed with its bin while more than two remain.

#### Scenario: A preset as a stop
- **GIVEN** the colour preset "Deep blue", and the last stop selected
- **WHEN** the operator picks "Deep blue" for it
- **THEN** the last fixture turns deep blue

#### Scenario: Add a stop
- **GIVEN** stops red and blue
- **WHEN** the operator clicks the middle of the bar
- **THEN** a third stop appears there, purple, and the fixtures don't change

### Requirement: Position spread along a path
The position spread SHALL aim each fixture's beam at a spot spread evenly, in the order picked,
along a path of points on the stage: **Point** (every beam on the first point), **Line** (straight
from point to point) or **Curve** (a smooth curve through the points). A fixture that can't reach
its spot SHALL keep the position it had and show in red on the map.

#### Scenario: A line on the floor
- **GIVEN** three hung fixtures, Line, points A (−2, 0) and B (2, 0)
- **THEN** their beams land at (−2, 0), (0, 0) and (2, 0)

#### Scenario: Focus on one point
- **WHEN** the operator picks Point
- **THEN** every beam lands on the first point, and the other points' rows, Width and Turn are
  greyed

#### Scenario: A curve
- **GIVEN** five fixtures, Curve through A (−3, −1), B (3, −1) and C (−2.25, 1.2)
- **THEN** the first beam lands on A and the last on C, the others spaced evenly along the curve
  between them, through B

### Requirement: The path is drawn on a stage map
The position spread SHALL show the stage from above (**Top**, back at the top), from the audience
(**Front**) or from the side (**Side**), with each fixture (numbered in selection order, its pan
and tilt in degrees on hover), where its beam goes, and the path. The view choice and the zoom
(**−**, **+**, **Fit**) SHALL float on the map. A click on an empty spot SHALL add a point, a point
SHALL be dragged, a drag on an empty spot SHALL move the view, and the wheel SHALL zoom.

#### Scenario: Add a point
- **GIVEN** a Line from A to B
- **WHEN** the operator clicks an empty spot of the map
- **THEN** a point C appears there and the path goes on to it

#### Scenario: Off the floor
- **WHEN** the operator drags a point up in the Front view
- **THEN** its Z grows and the beams aim above the floor

### Requirement: The path's points are a list
The points SHALL be a list, each row with **X**, **Y** and **Z** fields in metres (updated as the
point is dragged), a drag handle to reorder, and a bin while more than one point remains. The
whole path SHALL be moved with **Centre** X, Y and Z, widened or narrowed around its centre with
**Width** (%), and turned about the vertical with **Turn** (°). A point edited by hand SHALL keep
the path where it is shown.

#### Scenario: Widen the fan
- **GIVEN** a Line from (−3, −1) to (3, −1) over five fixtures
- **WHEN** the operator sets Width to 150 %
- **THEN** the beams land from (−4.5, −1) to (4.5, −1)

#### Scenario: Reorder
- **GIVEN** a Line through A, B and C
- **WHEN** the operator drags C's row to the top
- **THEN** the path runs C, A, B and the first beam lands on C

#### Scenario: Type a point
- **WHEN** the operator types −3 in the first point's X
- **THEN** the first beam lands at X −3
