# palettes Specification

## Purpose
Palettes are named Colour, Position and Beam looks saved with the show. They are put on fixtures
live or linked from scenes, and every linked scene follows when a palette is updated.

## Requirements

### Requirement: Palettes are saved looks for one family
A palette SHALL have a name, a family (Colour, Position or Beam) and, for each fixture it was saved
from, that fixture's values of the family. A fixture that isn't in the palette SHALL use the values
of a saved fixture of the same type (same fixture model and mode); a fixture with neither SHALL be
left unchanged. Palettes SHALL be saved with the show, and an older showfile SHALL open with none.

#### Scenario: Same type fills in
- **GIVEN** a Colour palette saved from one MAC Aura set to blue
- **WHEN** it is applied to three MAC Auras
- **THEN** all three take blue

#### Scenario: Reload
- **GIVEN** a show with two palettes, saved
- **WHEN** the page reloads
- **THEN** both palettes come back with their names, families and values

### Requirement: The Palettes widget
The universe view and the scene editor SHALL show a **Palettes** widget after the Fixture Pool,
with one column per family (Colour, Position, Beam). Each column SHALL have **ADD** (asks for a
name, prefilled like "Colour 1") and its palettes as rows with a bin. The header SHALL have
**RENAME** and **UPDATE**, acting on the palette clicked last. Each add, update, rename and
delete SHALL be one undo step.

#### Scenario: Add from the stage
- **GIVEN** the universe view with three fixtures selected, set to blue
- **WHEN** the operator presses ADD in Colour and confirms the name
- **THEN** the Colour column lists the new palette, holding those three fixtures' colour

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
its family and link them to it. Editing a linked fixture's values of that family in the scene
editor SHALL break its link. A scene whose fixtures with values in its family all link to one
palette SHALL show that palette's name as its value line in the cue pool.

#### Scenario: Link
- **GIVEN** a Colour scene open with two fixtures selected
- **WHEN** the operator clicks "Deep blue"
- **THEN** both fixtures take its colour and link to it

### Requirement: Linked scenes follow their palette
Updating a palette SHALL rewrite the values of every fixture linked to it, in every scene, at
once, even while the scene plays. Deleting a palette SHALL leave linked scenes their values,
unlinked.

#### Scenario: Update follows
- **GIVEN** two Colour scenes whose fixtures link to "Deep blue"
- **WHEN** the operator updates "Deep blue" to green
- **THEN** both scenes now set those fixtures to green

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
