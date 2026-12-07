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

### Requirement: The Palettes widget
The universe view and the scene editor SHALL show a **Palettes** widget after the Fixture Pool,
with one column per family (Colour, Position, Beam). Each column SHALL have **ADD** (asks for a
name, prefilled like "Colour 1") and its palettes as rows with a bin. The header SHALL have
**RENAME** and **UPDATE**, acting on the palette clicked last. **ADD** and **UPDATE** SHALL be
greyed out while the selected fixtures have nothing of that family to save: no channel of it in
the universe view, no active value of it in the scene editor. Each add, update, rename and delete
SHALL be one undo step.

#### Scenario: Add from the stage
- **GIVEN** the universe view with three fixtures selected, set to blue
- **WHEN** the operator presses ADD in Colour and confirms the name
- **THEN** the Colour column lists the new palette, holding those three fixtures' colour

#### Scenario: Nothing to save
- **GIVEN** the universe view with only fixtures that have no pan or tilt selected
- **THEN** ADD in the Position column is greyed out

#### Scenario: Delete
- **WHEN** the operator deletes a palette with its bin and confirms
- **THEN** it is gone, and Undo brings it back

### Requirement: A palette goes on stage from the universe view
In the universe view, clicking a palette SHALL put its values on the selected fixtures in the
programmer, like any hand-set value.

#### Scenario: Apply live
- **GIVEN** three fixtures selected in the universe view
- **WHEN** the operator clicks the Colour palette "Deep blue"
- **THEN** the three fixtures turn deep blue on stage and their colour channels read Programmer

### Requirement: Scenes link to palettes
In the scene editor, clicking a palette SHALL set the scene's selected fixtures to its values for
its family and link them to it. Only palettes of the scene's family SHALL apply there; the other
columns SHALL be greyed out. Editing a linked fixture's values of that family in the scene editor
SHALL break its link. A scene whose fixtures with values in its family all link to one palette
SHALL show that palette's name as its value line in the cue pool.

#### Scenario: Link
- **GIVEN** a Colour scene open with two fixtures selected
- **WHEN** the operator clicks "Deep blue"
- **THEN** both fixtures take its colour and link to it

#### Scenario: Another family
- **GIVEN** a Position scene open in the scene editor
- **THEN** the Colour and Beam columns are greyed out, and a click on their palettes changes
  nothing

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
