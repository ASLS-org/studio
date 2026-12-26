# Spec Delta

## ADDED Requirements

### Requirement: The show saves its shots
A showfile SHALL hold the camera lane's shots: name, start, length, view (position and point
looked at in metres, field of view), ease (as a scene's fade), drift and its amount. A showfile without shots SHALL
open with an empty camera lane, not marked unsaved. Follow SHALL not be saved.

#### Scenario: Save and reopen
- **GIVEN** a timeline with four shots
- **WHEN** the show is saved and reopened
- **THEN** the four shots are the same and play the same moves

#### Scenario: Older show
- **WHEN** a showfile saved before the camera lane is opened
- **THEN** Timeline shows an empty camera lane, and no unsaved marker shows
