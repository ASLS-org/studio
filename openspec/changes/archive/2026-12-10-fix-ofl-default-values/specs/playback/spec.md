## MODIFIED Requirements

### Requirement: Families rest

A family no cue holds on a fixture SHALL rest. Intensity SHALL go back to its fixture's start
values (see fixtures: 0 unless the fixture's file or GDTF home value gives another); values set
by hand never become the rest. Colour, Position and Beam SHALL keep the values on stage when the
last cue holding them stops, whatever they were at that moment (an effect's last frame, the mix a
scene's Fade In had reached), until another cue takes them.

#### Scenario: Last effects stopped

- **WHEN** the only cues on a fixture, an Intensity effect and a Position effect, are stopped
- **THEN** its Dimmer goes to 0 and its pan and tilt stay where they were

#### Scenario: Stopped while fading in

- **WHEN** a Colour scene with no Fade Out is turned off halfway through its Fade In, nothing else
  holding Colour
- **THEN** the fixtures keep the colour reached at that moment, and NOW reads "kept:" and the scene

#### Scenario: A hand-set level is not the rest

- **GIVEN** a Dimmer set to 128 by hand, then cleared, nothing playing
- **WHEN** an Intensity scene at 255 plays, then stops
- **THEN** the Dimmer goes back to 0, not 128

#### Scenario: A shutter rests open

- **GIVEN** a blinder whose Strobe channel defaults to 32 (open), lit by an Intensity scene that
  sets it to 48
- **WHEN** the scene stops
- **THEN** its Dimmer goes back to 0 and its Strobe channel to 32

#### Scenario: A loaded or recorded level is not the rest

- **GIVEN** a show opened with a scene that set a Dimmer to 200, or a scene just recorded at 255,
  nothing playing
- **WHEN** an Intensity scene plays on that fixture, then stops
- **THEN** the Dimmer goes back to 0
