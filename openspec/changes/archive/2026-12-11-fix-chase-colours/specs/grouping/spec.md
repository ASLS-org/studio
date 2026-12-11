## ADDED Requirements

### Requirement: A group's colour and its chases
A new chase SHALL take its group's colour. Changing a group's colour SHALL repaint its chases that
were in the group's previous colour, and SHALL keep the colour of chases given one of their own.
Opening or selecting a group SHALL change no colour.

#### Scenario: Chases with their own colours
- **GIVEN** group Ring in violet, its chases Halo in blue and Fade in violet
- **WHEN** the operator sets Ring's Color to Teal
- **THEN** Ring and Fade are teal, and Halo stays blue

#### Scenario: Clicking through groups
- **GIVEN** the demo show, its chases coloured by row
- **WHEN** the operator clicks Ring, Floor, then Ring again in the group pool
- **THEN** every chase keeps its colour, and the show stays saved
