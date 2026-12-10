## ADDED Requirements

### Requirement: Aimed position presets
A Position preset SHALL be able to hold a direction instead of values. Each fixture SHALL then
take the pan and tilt that point its beam that way from its position and rotation, so a hung head
and a floor head point the same way; a fixture that can't reach it SHALL be left unchanged.

#### Scenario: Down for hung and floor heads
- **GIVEN** a hung moving head and one standing on the floor, both selected
- **WHEN** the operator picks **Down** in Pan/Tilt's list
- **THEN** both beams point straight at the floor below them

### Requirement: Every show starts with Home, Down and Audience
The demo show and every new show SHALL come with the position presets **Home** (pan and tilt at
the middle of their ranges), **Down** (straight down) and **Audience** (towards the audience, a
little below the horizon), renamed, reordered, deleted and overwritten like any other preset.

#### Scenario: A new show
- **WHEN** the operator starts a new show
- **THEN** Pan/Tilt's list holds Home, Down and Audience

## MODIFIED Requirements

### Requirement: Presets in the colour picker and Pan/Tilt
Palettes SHALL be shown as presets. The colour picker and the Pan/Tilt widget SHALL each end with
a searchable list of the show's presets of their family (Colour, Position), each row showing its
colour or its aim (drawn as a scene tile draws a position), and how many scenes link to it. Each
widget's header SHALL have **ADD**, greyed while the selection has nothing of that family, opening
a popup with a name (prefilled like "Colour 3") and **Into**: a new preset, or an existing one to
overwrite. Beam presets SHALL NOT be offered. A show SHALL have no presets but its own.

#### Scenario: Add from the stage
- **GIVEN** the universe view with three fixtures selected, set to blue
- **WHEN** the operator presses ADD in the colour picker's header, keeps New preset, names it
  "Deep blue" and confirms
- **THEN** the colour picker's list ends with "Deep blue", holding those three fixtures' colour

#### Scenario: Nothing to save
- **GIVEN** the universe view with only fixtures that have no pan or tilt selected
- **THEN** the Pan/Tilt widget doesn't show, so no position can be saved

#### Scenario: Delete
- **WHEN** the operator deletes a preset with its bin and confirms
- **THEN** it is gone, and Undo brings it back

#### Scenario: Search
- **GIVEN** colour presets "Deep blue" and "Night"
- **WHEN** the operator types "nig" in the list's search box
- **THEN** only "Night" shows

#### Scenario: Overwrite
- **GIVEN** a preset "Deep blue", and the selected fixtures set to green
- **WHEN** the operator presses ADD and chooses Into "Deep blue"
- **THEN** "Deep blue" now holds green, and no preset is added

#### Scenario: No Palettes widget
- **WHEN** the operator opens the universe view, then a scene in the scene editor
- **THEN** neither shows a Palettes widget

#### Scenario: A new show
- **WHEN** the operator starts a new show
- **THEN** the colour picker's list is empty; the demo show comes with its own colour presets

#### Scenario: A position row
- **GIVEN** the position preset Audience
- **THEN** its row shows its aim as a dot below the centre lines' middle, as a scene tile would
