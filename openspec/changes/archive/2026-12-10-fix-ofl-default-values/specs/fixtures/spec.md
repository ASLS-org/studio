## ADDED Requirements

### Requirement: A patched fixture starts at its default values
Once patched, an Open Fixture Library fixture SHALL start each channel at the default value its
file gives (a DMX value or a percentage of the channel's range; a 16-bit channel on its coarse and
fine bytes), and a channel without one at 0. Pan and Tilt SHALL start at the centre of their
range whatever the file says. A GDTF fixture SHALL start at its channels' home values.

#### Scenario: A blinder opens its shutter
- **WHEN** the operator patches an Elation CUEPIX WW4 in its 7-channel mode, whose Strobe channel
  is closed from 0 to 31 and defaults to 32
- **THEN** its Strobe channel is at 32, and raising its Master Dimmer and warm-white faders lights
  it

#### Scenario: A percentage default
- **WHEN** the operator patches a fixture whose Zoom channel defaults to 50%
- **THEN** its Zoom starts at 128

#### Scenario: Pan and Tilt
- **WHEN** the operator patches an OFL moving head whose file gives Pan a default of 0
- **THEN** its Pan starts at the centre (127, fine 128)
