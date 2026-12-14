## MODIFIED Requirements

### Requirement: Selection highlights fixtures in the view
The system SHALL highlight in the 3D view exactly the fixtures selected in the panel in view
(the universe fixture pool, the group's fixture pool, or the scene's fixtures), and SHALL attach
the move/rotate gizmo to them when the selection asks for it. The highlight SHALL be an orange
outline around each selected fixture's body, 2 px wide on screen at any distance, with smooth
edges and no fill over the body; where another body hides it, the outline SHALL still show,
fainter. At Guides quality no outline SHALL be drawn: the selected fixtures show through their
labels and the gizmo. When the panel in view changes, or a selected fixture is deleted, the highlight and the
gizmo SHALL follow at once: no fixture SHALL stay highlighted from a panel that is no longer in
view.

#### Scenario: Select two fixtures
- **WHEN** the operator selects two fixtures in the universe fixture pool
- **THEN** both are outlined in orange in the 3D view and the gizmo is attached to them

#### Scenario: Same width near and far
- **GIVEN** a selected fixture
- **WHEN** the operator zooms out until it is a few pixels tall
- **THEN** its outline is still 2 px wide

#### Scenario: Hidden behind another fixture
- **GIVEN** a selected fixture behind another fixture from the camera's point of view
- **THEN** its outline shows through the front fixture, fainter than where it is in plain view

#### Scenario: Switch from a universe to a group
- **GIVEN** fixture 3 selected in universe 0, and group 1 whose remembered selection is
  fixtures 5 and 6
- **WHEN** the operator opens group 1
- **THEN** fixtures 5 and 6 are highlighted, and fixture 3 no longer is

#### Scenario: Delete a highlighted fixture
- **GIVEN** fixtures 3 and 5 selected and highlighted
- **WHEN** the operator deletes fixture 3
- **THEN** only fixture 5 stays highlighted

#### Scenario: Guides quality
- **GIVEN** the quality at Guides and labels on Selected
- **WHEN** the operator selects fixture 3
- **THEN** fixture 3 has no outline, its label shows in orange, and the gizmo attaches to it

### Requirement: Hovered rows outline their fixtures
While the pointer rests on a row that stands for fixtures (a fixture row, a universe row, or a
group's header in the group pool), the 3D view SHALL outline those fixtures, 1.5 px wide, in the
row's group or universe colour and under the selection's outline, without changing the
selection, until the pointer leaves the row or the row goes away. At Guides quality no outline
SHALL be drawn: hovered fixtures show through their labels.

#### Scenario: Every fixture list
- **WHEN** the pointer rests on a fixture row in the patch bay, a universe's or group's fixture
  pool, a scene's or effect's fixture list, or a popup listing fixtures
- **THEN** that fixture is outlined; a row inside a group's views uses the group's colour, any
  other its universe's

#### Scenario: Hover a fixture in the patch bay
- **WHEN** the pointer rests on fixture 7's row in the patch bay
- **THEN** fixture 7 is outlined in its universe's colour, and the selection is unchanged

#### Scenario: Hover a group
- **WHEN** the pointer rests on the Ring group's header in the group pool
- **THEN** every fixture of Ring is outlined in Ring's colour, and a selected one stays orange

#### Scenario: Leave the row
- **GIVEN** fixture 7 outlined by hover
- **WHEN** the pointer leaves its row
- **THEN** fixture 7's hover outline goes, and a selection outline it had stays
