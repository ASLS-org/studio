## ADDED Requirements

### Requirement: The last press wins

Among the cues holding a family, the one **pressed** last SHALL win. A press is the operator's
action: playing a cue (its play button, a console button, a target), holding a Temporary cue, or
starting a chase or a Master row. A chase or Master row SHALL count as pressed once, when it is
pressed, even when it begins later on its Quantize: every item of it SHALL take its families with
that press, so a loop or a later item never takes over from something pressed after it. Within a
chase, its items SHALL follow each other as they start.

#### Scenario: An override stays through the loop
- **GIVEN** a Loop chase in group Ring playing a red Colour item at bar 1 of each loop
- **WHEN** the operator plays a blue Colour scene of Ring by hand, and the chase loops
- **THEN** Ring stays blue: the red item doesn't take Colour back

#### Scenario: A chase pressed after a cue
- **GIVEN** a blue Colour scene of Ring playing, started by hand
- **WHEN** the operator starts a chase of Ring whose items play Colour
- **THEN** its Colour items take Colour over, and the blue scene turns off once they have faded
  in (it is Replace)

#### Scenario: Pressed, not begun
- **GIVEN** a chase on Quantize **1/1**, pressed half a bar before the next bar
- **WHEN** the operator plays a Colour scene by hand before that bar
- **THEN** the scene keeps Colour when the chase begins on the bar

### Requirement: Letting go reveals what's underneath

A chase covered by cues pressed after it SHALL keep running underneath: its items SHALL keep
playing, holding nothing on stage, and a cue pressed by hand SHALL NOT turn a chase's item off.
When the covering cues stop, each family SHALL go back to the chase's item playing at that moment,
where it has got to, blending over the stopped cue's Fade Out.

#### Scenario: Back to the chase mid-item
- **GIVEN** a chase of Ring whose 4-bar red Colour item plays, covered by a blue Colour scene
  pressed by hand
- **WHEN** the operator stops the blue scene at bar 2 of the item
- **THEN** Ring blends back to red over the scene's Fade Out, and the item goes on to its end

## MODIFIED Requirements

### Requirement: Replace turns off what it takes over

A cue SHALL turn off by itself once each family it uses is held in its group by a **Replace** cue
pressed after it, when those have faded in. A cue that still holds a family SHALL keep playing. A
turned-off cue SHALL NOT come back when the Replace cues stop. A chase's item SHALL only be turned
off by the chase's own later items (see chases); cues pressed by hand cover it.

#### Scenario: Second effect over the first

- **WHEN** an effect plays, and a Replace effect using all of its families starts
- **THEN** the first effect's row shows it off, and stopping the second one doesn't bring it back

### Requirement: Shared fixtures across groups

When cues of different groups hold the same family on a fixture, the fixture SHALL follow the one
pressed last (a chase's items with their chase's press). Each cue SHALL keep the family on its
other fixtures.

#### Scenario: A group inside another

- **WHEN** group All plays a red Colour scene, then group Left, holding half of All's fixtures,
  starts a blue Colour scene
- **THEN** Left's fixtures turn blue and the others stay red

### Requirement: Cue Settings explain sharing

Cue Settings SHALL show, in two columns, the cue's **Family** and its **Mode** (Replace or Layer,
saved as before: Absolute is Replace, Relative is Layer), each with a hint when the pointer rests on
it. Cues SHALL have no priority: among the cues holding a family, the one pressed last wins, and a
priority saved by an older show SHALL be ignored.

#### Scenario: Older cue's mode

- **WHEN** a cue saved as Relative is selected
- **THEN** its Mode shows Layer
