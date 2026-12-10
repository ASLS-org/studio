## ADDED Requirements

### Requirement: Demo show
The system SHALL open a demo show the first time it runs, and from the **ASLS Demo** template,
holding a patched and placed rig of several fixture kinds, a named group per kind with named cues
in each family its fixtures play, chases that the Master rows play across groups, and presets.
Every cue and chase in it SHALL play without an error, and playing them SHALL NOT mark the show
unsaved.

#### Scenario: First run
- **GIVEN** a browser with no saved show
- **WHEN** Studio opens
- **THEN** the demo show is loaded with its universes, groups, cues, chases and presets, and the
  toolbar shows no `*`

#### Scenario: Play a Master row
- **GIVEN** the demo show just opened
- **WHEN** the operator plays the Master row of the Ring's Twist Pulse chase
- **THEN** each group's chase on that row loops and the rig lights up
- **WHEN** the operator stops it
- **THEN** the toolbar still shows no `*`
