## MODIFIED Requirements

### Requirement: Bloom and lens glow
The system SHALL draw a glow on the lens of each lit fixture at the Low, Medium and High levels,
sized from the lens and scaled by the beam's intensity and light output, and SHALL add a soft bloom
around bright beams and lenses at Medium and High. A lens seen from inside its own beam SHALL
glare: larger and brighter with the fixture's light output; seen from outside its beam, it SHALL
only glow dimly. A wide beam SHALL glare from anywhere in its cone, a narrow one only near its
axis. Cells that only glow SHALL get a glow sized from the cell, as bright as a lens's whatever
their light output.

#### Scenario: Lens glow
- **WHEN** a fixture's dimmer goes from 0 to 255
- **THEN** its lens glows brighter, in the beam's colour

#### Scenario: No bloom at Low
- **WHEN** the quality is Low
- **THEN** lenses glow without bloom spreading around them

#### Scenario: Pixel bar beside a moving head
- **GIVEN** a 12-cell pixel bar and a moving head, both at full white
- **THEN** each pixel glows small and bright, and the bar blends with the moving head instead of
  outshining it

#### Scenario: A blinder seen from the audience
- **GIVEN** a 60° blinder at full, aimed at the audience
- **WHEN** the camera is 20° off its axis, inside its beam
- **THEN** its face glares, larger and brighter than a Sharpy's lens seen from the same angle off
  the Sharpy's axis

#### Scenario: A narrow beam off axis
- **GIVEN** a Sharpy at full
- **WHEN** the camera moves from its axis to 20° off it
- **THEN** its lens goes from a strong glare to a dim glow

### Requirement: Brightness follows the fixture's light output
The system SHALL scale each beam's light on surfaces and in the haze by its fixture's light output
(GDTF luminous flux; OFL bulb lumens, else 15 lm per watt of its power for strobes and 30 lm per
watt for other fixtures, blinders included, else 3,000 lm), in proportion to it (relative to
5,000 lm) within a factor of 0.02 to 20, so fixtures keep their order and their ratio. The cells of
a multi-cell fixture SHALL share its light: a cell carries its own luminous flux (GDTF) or the
fixture's lumens divided by its cells (OFL).

#### Scenario: Small PAR beside a large spot
- **GIVEN** a 2,000 lm PAR and a 20,000 lm spot at the same dimmer and zoom
- **THEN** the spot's footprint and shaft are brighter than the PAR's

#### Scenario: Pixel bar
- **GIVEN** an OFL pixel bar of 12 pixels and 3,000 lm
- **THEN** each pixel lights as a 250 lm source

#### Scenario: Strobe without lumen data
- **GIVEN** an OFL strobe rated 1,200 W with no bulb lumens
- **THEN** it lights as an 18,000 lm source

#### Scenario: Blinder without lumen data
- **GIVEN** an OFL blinder rated 229 W with no bulb lumens
- **THEN** it lights as a 6,870 lm source

### Requirement: Gobos show in the haze at High quality
At the High quality level, the system SHALL show each beam's gobo pattern in the haze as shafts
of light that match the pattern projected on the floor, turning with gobo rotation and blurring
with focus or frost. At Medium the gobo SHALL only soften the beam, and never darken a beam seen
along it; an open beam SHALL not be softened.

#### Scenario: Gobo shafts
- **GIVEN** quality High, haze density above 0 and a fixture showing a dotted gobo
- **WHEN** the camera looks along the beam
- **THEN** the beam shows separate shafts in the haze that line up with the dots on the floor

#### Scenario: Rotating gobo in the haze
- **WHEN** that fixture's gobo rotates
- **THEN** the shafts in the haze turn with the pattern on the floor

#### Scenario: Looking up a wide beam at Medium
- **GIVEN** quality Medium and a 60° blinder at full aimed at the camera, the camera inside its
  beam
- **THEN** the haze brightens smoothly toward the lens, with no darker disc around it
