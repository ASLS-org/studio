# Spec Delta

## MODIFIED Requirements

### Requirement: Chases of a group play together

Starting a chase SHALL NOT stop the group's other chases: they play together, each fixture's
family going to the one pressed last (see playback). From its start (its Quantize come) until it
stops, a chase SHALL hold every family its Replace lanes play, on the fixtures those lanes reach,
between its steps too: there, those families rest or keep as for a chase alone, and a chase
pressed before it never shows through. A cue SHALL play apart in each chase that plays it. A chase
SHALL stop by itself when it starts or later, once chases pressed after it hold every family it
holds on every fixture it holds it: a chase started over another with the same families and
fixtures takes over on its Quantize and the first one stops. A chase of Layer lanes only holds
nothing and plays until stopped. A chase covered by cues played by hand SHALL NOT stop: it is what
they hand back to. Stopping a chase SHALL NOT stop its cues played by hand. A Master row's start
SHALL still stop the other chases of each group it starts (see master).

#### Scenario: A colour chase over a movement chase
- **GIVEN** a chase of Ring playing Position items
- **WHEN** the operator starts a chase of Ring playing Colour items
- **THEN** both play: the heads move as the first one says, in the second one's colours

#### Scenario: One cue in two chases
- **GIVEN** a chase of Ring playing Intensity, Colour and Position (cue Twist) over the bar
- **WHEN** the operator starts a chase of Ring playing Twist in two short steps
- **THEN** the first chase keeps Intensity and Colour, Position follows the second one's steps and
  stays at rest between them (the first one's Twist never shows), and stopping the second one
  gives Position back to the first

#### Scenario: Switching between two looks
- **GIVEN** a chase of Ring playing Intensity and Colour items
- **WHEN** the operator starts another chase of Ring playing Intensity and Colour items (Replace)
- **THEN** the second one takes over on its Quantize and the first one stops by itself

#### Scenario: A chase on part of the group
- **GIVEN** a chase of Live playing Intensity on the washes
- **WHEN** a chase of Live playing Intensity on the blinders only starts
- **THEN** both play, each on its own fixtures, and neither stops
