## ADDED Requirements

### Requirement: Colour previews follow wheels and macros
A colour preview (a Colour cue's picture and value line, a chase item, the Colour NOW line) SHALL
show a fixture's colour as its light would be: its colour mix; a colour macro's colour while its
mix is off; its colour wheel's slot colour, filtering the mix, or white light through the slot on a
fixture without mixing; white for an open slot or a spinning wheel. A value between two slots SHALL
show the slot the visualizer shows.

#### Scenario: A Sharpy colour scene
- **WHEN** a Colour scene sets every Sharpy's colour wheel to Red (DMX 10)
- **THEN** its row shows red and its value line reads a red colour's name, not black

#### Scenario: NOW on a wheel
- **WHEN** that scene plays
- **THEN** the Colour NOW line shows red

#### Scenario: Open slot
- **WHEN** a Colour scene sets the wheel to Open (DMX 2)
- **THEN** its row shows white
