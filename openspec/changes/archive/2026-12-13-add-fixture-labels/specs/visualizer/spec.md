## ADDED Requirements

### Requirement: Fixture labels
The Overlays section SHALL offer **Labels** (Off, Selected (default): selected and hovered
fixtures only, or All) and **Label text** (Name (default), Address: universe name and DMX
address 1-512, or Both: the name over the address), kept on the device, never in the show. The
3D view SHALL draw those fixtures' labels beside them, keeping their size on screen, following
the fixture, renames and repatches at once, and skipping fixtures behind the camera or off
screen.

#### Scenario: By default
- **GIVEN** Ring 3 selected and the pointer on Ring 6's row
- **THEN** only Ring 3 and Ring 6 show their names beside them

#### Scenario: All
- **WHEN** the operator sets Labels to All
- **THEN** each fixture in view shows its name beside it, and the show is not marked unsaved

#### Scenario: Address
- **GIVEN** Ring 2 patched at address 17 of the Beams universe, and selected
- **WHEN** Label text is set to Address
- **THEN** Ring 2's label reads "Beams · 17"

#### Scenario: Rename
- **GIVEN** Ring 2 selected
- **WHEN** the operator renames Ring 2 to "SR Wash"
- **THEN** its label reads "SR Wash"

#### Scenario: Kept on the device
- **WHEN** the operator sets Labels to All and Label text to Both, and reloads Studio
- **THEN** labels show the name over the address, on any show opened on this computer

### Requirement: Labels stay readable on a large rig
Where labels would overlap on screen, the selected, then hovered, then nearest fixtures' labels
SHALL be drawn in full and the others faded. A selected fixture's label SHALL be drawn in the
selection's orange and a hovered one's in the hover colour, so they stand out from the rest.

#### Scenario: Crowded truss
- **GIVEN** Labels on All and twelve fixtures side by side, seen from far away
- **WHEN** their labels would overlap
- **THEN** some labels are drawn in full and the ones they would cover are faded

#### Scenario: Selected fixture
- **GIVEN** Labels on All and Ring 3 selected among overlapping labels
- **THEN** Ring 3's label is drawn in full, in orange
