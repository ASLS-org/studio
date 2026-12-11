## ADDED Requirements

### Requirement: Opening a show starts fixtures from the values their scenes use
Opening a show SHALL write onto each fixture only the scene entries that the scene uses (its
ticked channels). An entry a scene doesn't use SHALL be kept in the scene with its saved value but
SHALL NOT change the fixture. Effects SHALL write nothing onto fixtures when a show opens; their
values reach the stage once they play. A channel no scene uses SHALL open at its home value. Putting a
scene's values back through Undo SHALL follow the same rule.

#### Scenario: An unused tilt entry
- **GIVEN** a show with an OFL moving head whose only scene uses its colour and lists its tilt as
  an unused entry at 0
- **WHEN** the operator opens the show
- **THEN** the head's tilt is centred (127) and the scene still lists tilt at 0, unused

#### Scenario: An effect on the tilt
- **GIVEN** a show with an OFL moving head driven by a Pan/Tilt effect, whose scenes use no tilt
- **WHEN** the operator opens the show
- **THEN** the head's tilt is centred (127) until the effect plays

#### Scenario: A used entry still places the head
- **GIVEN** a show whose last-loaded scene for a moving head uses its tilt at 40
- **WHEN** the operator opens the show
- **THEN** the head's tilt is 40

#### Scenario: Nothing saved changes
- **GIVEN** a show opened with unused scene entries
- **WHEN** the operator saves it without editing
- **THEN** the saved file lists the same entries and values, and no `*` appeared
