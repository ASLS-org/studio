# palettes Specification

## Purpose
Palettes are named Colour, Position and Beam looks saved with the show. They are put on fixtures
live or linked from scenes, and every linked scene follows when a palette is updated.

## Requirements

### Requirement: Palettes are saved looks for one family
A palette SHALL have a name, a family (Colour, Position or Beam), each saved fixture's values of
that family, and a look that doesn't depend on the fixture model. A fixture SHALL take, in order:
its own saved values while its model and mode are unchanged; else the values of a saved fixture of
the same model and mode; else the look, put on its own channels. For Colour, the look is mixed on
the fixture's colour channels; for Position, the aim is at the same angle when both fixtures' pan
and tilt ranges are known, else the same pan and tilt values; for Beam, each channel takes the
value of the saved channel of the same kind. A fixture with nothing to take SHALL be left
unchanged. Palettes SHALL be saved with the show, and an older showfile SHALL open with none. A
palette saved without a look SHALL get one when the show opens, from a fixture of a saved model,
and the show SHALL stay saved.

#### Scenario: Same type fills in
- **GIVEN** a Colour palette saved from one MAC Aura set to blue
- **WHEN** it is applied to three MAC Auras
- **THEN** all three take blue

#### Scenario: Another model
- **GIVEN** a Colour palette saved from a MAC Aura set to blue
- **WHEN** it is applied to a generic RGB par
- **THEN** the par's red, green and blue channels read 0, 0 and 255

#### Scenario: Reload
- **GIVEN** a show with two palettes, saved
- **WHEN** the page reloads
- **THEN** both palettes come back with their names, families and values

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

### Requirement: A preset goes on stage from the universe view
In the universe view, clicking a preset in the colour picker's or Pan/Tilt's list SHALL put its
values on the selected fixtures in the programmer, like any hand-set value.

#### Scenario: Apply live
- **GIVEN** three fixtures selected in the universe view
- **WHEN** the operator clicks the preset "Deep blue" in the colour picker's list
- **THEN** the three fixtures turn deep blue on stage and their colour channels read Programmer

### Requirement: Scenes link to presets
In the scene editor, clicking a preset SHALL set the scene's selected fixtures to its values for
its family and link them to it. A scene only shows the widget of its own family, so only its
family's presets can be picked. Editing a linked fixture's values of that family in the scene
editor SHALL break its link. A scene whose fixtures with values in its family all link to one
preset SHALL show that preset's name as its value line in the cue pool.

#### Scenario: Link
- **GIVEN** a Colour scene open with two fixtures selected
- **WHEN** the operator clicks the preset "Deep blue"
- **THEN** both fixtures take its colour and link to it, the programmer is untouched, and the
  row reads "1 scene"

#### Scenario: Another family
- **GIVEN** a Position scene open in the scene editor
- **THEN** the colour picker doesn't show, so no colour preset can be picked

### Requirement: Linked scenes follow their palette
Updating a palette SHALL rewrite the values of every fixture linked to it, in every scene, at
once, even while the scene plays. An update SHALL replace the saved values of the fixture models
it saves and the look, and keep the saved values of other models. Deleting a palette SHALL leave
linked scenes their values, unlinked.

#### Scenario: Update follows
- **GIVEN** two Colour scenes whose fixtures link to "Deep blue"
- **WHEN** the operator updates "Deep blue" to green
- **THEN** both scenes now set those fixtures to green

#### Scenario: Update keeps other models
- **GIVEN** a Colour palette saved from a MAC Aura and a generic RGB par, both blue
- **WHEN** the operator updates it to green from the par alone
- **THEN** the par's saved values are green, and the MAC Aura's are still blue

#### Scenario: Editing breaks the link
- **GIVEN** a scene whose fixtures link to "Deep blue"
- **WHEN** the operator changes one fixture's colour with the colour picker, then updates the
  palette
- **THEN** that fixture keeps the picked colour, and the others follow the palette

#### Scenario: Value line
- **GIVEN** a Colour scene whose fixtures all link to "Deep blue"
- **THEN** its cue pool row reads "Deep blue"

### Requirement: Record keeps the palette link
When the operator records fixtures whose hand-set values of a family are still the values of the
palette they took in the universe view, the recorded scene SHALL link them to that palette.

#### Scenario: Record a palette
- **GIVEN** three fixtures given "Deep blue" in the universe view
- **WHEN** the operator records Colour into a new scene
- **THEN** the scene's three fixtures link to "Deep blue"

#### Scenario: Changed after the palette
- **GIVEN** three fixtures given "Deep blue", then one of them changed by hand
- **WHEN** the operator records Colour
- **THEN** the changed fixture is recorded unlinked, the other two linked

### Requirement: Presets are edited in their list
A widget's preset list SHALL let the operator drag a preset to reorder (the order is saved),
double-click its name to rename it (Enter keeps, Escape cancels), and delete presets with a row's
bin, or several at once with Ctrl/Shift-click then Delete, after one confirmation. Each reorder,
rename, save, overwrite and delete SHALL be one undo step. Scenes linked to a deleted preset SHALL
keep its values, unlinked.

#### Scenario: Reorder
- **GIVEN** colour presets "Red", "Deep blue", "Amber"
- **WHEN** the operator drags "Amber" to the top
- **THEN** the list reads "Amber", "Red", "Deep blue", and it stays so after saving and reopening
  the show

#### Scenario: Rename
- **WHEN** the operator double-clicks "Amber", types "Warm amber" and presses Enter
- **THEN** the preset is called "Warm amber", and Undo brings back "Amber"

#### Scenario: Batch delete
- **GIVEN** "Red" clicked, then "Lavender" Ctrl-clicked
- **WHEN** the operator presses Delete and confirms
- **THEN** both are gone, and one Undo brings both back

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

### Requirement: Colour preset rows show wheel colours
A colour preset's row SHALL show its colour as the fixtures it saves would show it, wheel slots and
colour macros included, when the preset has no colour mix of its own.

#### Scenario: A preset saved from Sharpys
- **GIVEN** a colour preset "Tungsten" saved from Sharpys with their wheel on CTO 260
- **THEN** its row's swatch is a warm amber, not black
