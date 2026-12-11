## ADDED Requirements

### Requirement: Pan/Tilt in degrees
The Pan/Tilt widget's pad and fields SHALL show pan and tilt in degrees from the middle of the
first selected fixture's ranges (for example −270° to +270° for a 540° pan), using default ranges
of 540° and 270° when the fixture's profile gives none. A degree value set SHALL be written with
its fine channel where the fixture has one. Pan and tilt SHALL still be saved in DMX.

#### Scenario: A 540° pan
- **GIVEN** a MAC Aura (540° pan) at pan DMX 191, fine 0
- **THEN** its Pan field reads 135°

#### Scenario: Typing degrees
- **WHEN** the operator types −90 in Pan on a fixture with a 540° pan and 16-bit pan
- **THEN** its pan channels carry 85 and 0 (85 is a third of the way through 255)

### Requirement: Pan/Tilt fine channels
Each axis SHALL have a **Fine** field (DMX 0–255) after its degrees. **Set fine channels** SHALL
grey the degree fields and enable the Fine fields, and the pad SHALL then move a second (pink)
tick setting the fine channels; unchecked, the Fine fields SHALL be greyed and show the fine
values. A Fine value set SHALL keep the coarse value.

#### Scenario: Nudge with Fine
- **GIVEN** a MAC Aura at Pan 0°, fine 128, and Set fine channels checked
- **WHEN** the operator types 200 in Pan's Fine
- **THEN** its pan fine channel carries 200, its coarse pan is unchanged, and Pan reads 0.6°

### Requirement: Pan and Tilt start at the centre
A newly patched OFL fixture's Pan and Tilt SHALL start at the middle of their ranges (coarse 127,
fine 128: 0°, 0°). GDTF fixtures SHALL start at their profile's home values. Other OFL channels
SHALL start at 0.

#### Scenario: A new head
- **WHEN** the operator patches a MAC Aura
- **THEN** its Pan/Tilt reads 0° and 0°

### Requirement: Aiming matches the visualizer
Aiming a fixture at a spot or a direction (Spread's path, aimed presets) SHALL give the pan and
tilt that make the visualizer draw its beam that way, for OFL and GDTF fixtures, hung or standing,
and allowing for *Invert pan*, *Invert tilt* and *Swap pan/tilt*.

#### Scenario: Aim at a floor point
- **GIVEN** a hung MAC Aura at x −7.5 m, height 11.5 m
- **WHEN** it is aimed at the stage centre
- **THEN** the visualizer draws its beam from the fixture to the stage centre
