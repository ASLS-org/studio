## MODIFIED Requirements

### Requirement: Wider beams spread the same light
The system SHALL keep a beam's total light constant across its field angle: its light per solid
angle SHALL scale with 1 / tan² of its half angle, relative to a 25° beam, so zooming wider makes
its footprint and its beam in the air dimmer per area and zooming narrower makes them brighter.
Limits SHALL only apply far outside real fixtures (a factor of 0.005 to 200), so a 4° beam is
brighter per area than a 10° one and a 60° flood dimmer than a 30° wash.

#### Scenario: Zoom out
- **GIVEN** a fixture lighting the floor with its dimmer at 255
- **WHEN** its zoom goes from its narrowest to its widest field angle
- **THEN** its footprint grows and gets dimmer, and its beam in the air gets fainter

#### Scenario: Narrow beam beside a wide one
- **GIVEN** a Sharpy (3.8°, 7,950 lm) and a MAC Aura at its widest zoom, side by side at full
  pointing up in haze
- **THEN** the Sharpy's shaft is brighter per pixel than the Aura's beam, which is wider and
  fainter

### Requirement: Brightness follows the fixture's light output
The system SHALL scale each beam's light on surfaces and in the haze by its fixture's light output
(GDTF luminous flux; OFL bulb lumens, else 15 lm per watt of its power for strobes and blinders
and 30 lm per watt for other fixtures, else 3,000 lm), in proportion to it (relative to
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

## ADDED Requirements

### Requirement: Bright footprints keep their pattern
The system SHALL keep a beam's footprint on the floor and the set readable however bright the beam
is: a narrow, powerful beam's spot SHALL show its gobo and its falloff toward the rim instead of
clipping to a flat white disc, at every quality level that lights surfaces.

#### Scenario: Gobo from a Sharpy
- **GIVEN** a Sharpy at full with a gobo, aimed at the floor from 8 m
- **THEN** the gobo's pattern shows inside its spot, with dark parts darker than the lit parts

### Requirement: Bright lenses keep their colour
The system SHALL keep the colour of a beam's lens glow and bloom as bright as the beam gets: a
tungsten or coloured lens SHALL pale toward white when very bright, never shift to another hue.

#### Scenario: Tungsten ring seen into the lenses
- **GIVEN** a ring of Sharpys at full on CTO, seen looking into their lenses
- **THEN** their lens glows and bloom are warm white or amber, never orange-red
