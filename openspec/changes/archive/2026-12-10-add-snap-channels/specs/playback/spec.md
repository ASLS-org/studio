## ADDED Requirements

### Requirement: Separate-step channels snap during fades
During any fade (a cue's Fade In or Fade Out, a chase item's fades, a Replace cue taking over, a
family handed back), the system SHALL make channels whose values are separate steps jump instead
of fading: wheels and their rotation, prism, shutter and strobe modes, colour macros, effects,
control channels, and channels mixing separate ranges. A cue fading in SHALL set them at the
start of its fade; a cue fading out SHALL keep its values on them until it has faded out.

#### Scenario: Colour wheel during a fade in
- **GIVEN** a Sharpy at Open on its colour wheel (DMX 2), and a Colour scene setting Red (DMX 10)
  with a Fade In of 2 bars
- **WHEN** the scene plays and the fade is halfway
- **THEN** the colour wheel already sends 10, never a value between 2 and 10

#### Scenario: Colour kept while fading out
- **GIVEN** a scene setting a Sharpy's dimmer at 255 and its wheel at Red, with a Fade Out of
  2 bars, over a scene at Open
- **WHEN** the scene is turned off and its fade out is halfway
- **THEN** the dimmer is fading and the wheel still sends Red
- **WHEN** the fade out ends
- **THEN** the wheel sends Open

### Requirement: Continuous channels keep fading
The system SHALL keep fading intensity, colour mixing, colour temperature, pan, tilt, zoom, focus,
frost, iris and blade channels along the fade's curve, and SHALL fade a dimmer channel even when
part of its range strobes.

#### Scenario: Shutter and movement in the same fade
- **GIVEN** a cue with a Linear Fade In of 4 bars that sets a moving head's shutter from Open to a
  strobe and its pan from 0° to 90°
- **WHEN** the fade is a quarter through
- **THEN** the shutter sends the strobe value and the pan is about a quarter of the way
