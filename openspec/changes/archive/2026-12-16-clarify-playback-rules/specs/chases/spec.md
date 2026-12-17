## ADDED Requirements

### Requirement: Chases of a group play together

Starting a chase SHALL NOT stop the group's other chases: they play together, each family going
to the one pressed last (see playback). From its start (its Quantize come) until it stops, a chase
SHALL hold every family its Replace lanes play, between its steps too: there, those families rest
or keep as for a chase alone, and a chase pressed before it never shows through. A cue SHALL play
apart in each chase that plays it. A chase SHALL stop by itself when it starts or later, once
chases pressed after it hold every family it holds: a chase started over another with the same
families takes over on its Quantize and the first one stops. A chase of Layer lanes only holds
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

## MODIFIED Requirements

### Requirement: Chase items take families

When the playhead enters an item, its cue SHALL take its families in the chase's group, in its own
Mode (see playback), ranked by the chase's press: after the chase's earlier items, before anything
pressed after the chase. An item that ends with its cue faded out SHALL hand its families back; one
that ends without a Fade Out SHALL keep them until another cue takes them, the chase stops or its
cue's row's stop button is clicked. An item a later Replace item of the same chase turns off SHALL
stay off until the playhead enters another item of its cue. Cues pressed after the chase SHALL
cover its items without turning them off.

#### Scenario: Steps replace each other

- **WHEN** a chase plays a red then a blue Replace Colour scene, back to back
- **THEN** the fixtures turn blue as the second item starts and only the blue row shows playing

#### Scenario: Overlapping steps

- **WHEN** a red Replace Colour scene's item spans bars 1 and 2, and a blue one's starts at bar 2
- **THEN** the fixtures turn blue at bar 2 and stay blue: red doesn't come back before its next item

#### Scenario: Stopping the chase

- **WHEN** a chase whose current Layer item holds Colour over a playing colour effect is stopped
- **THEN** Colour goes back to the effect

#### Scenario: Covered, not cut

- **WHEN** a Replace Colour scene is played by hand over a chase's Colour item
- **THEN** the item keeps playing underneath, its cue's row striped, and comes back when the scene
  stops
