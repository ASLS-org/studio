## RENAMED Requirements

- FROM: `### Requirement: Record is offered while the programmer holds values`
- TO: `### Requirement: Record is always offered`

- FROM: `### Requirement: Recording writes the hand-set values into scenes`
- TO: `### Requirement: Recording writes the stage into scenes`

- FROM: `### Requirement: Recording keeps the stage still`
- TO: `### Requirement: Nothing on stage changes after recording`

## MODIFIED Requirements

### Requirement: Record is always offered
The system SHALL offer **RECORD** in the toolbar, and Ctrl+Shift+R (⇧⌘R on a Mac) from any view,
whenever the show has a group. Record SHALL open a popup to choose a group (the open group first),
the fixtures (**Selected**: those selected in the universe view that are in the group, or **Whole
group**), the families to record, and where: a new scene, or, with one family ticked, an existing
scene of that family with **Merge** or **Replace**.

#### Scenario: Nothing hand-set
- **GIVEN** the programmer is empty, and an effect playing on Group 0
- **WHEN** the operator presses RECORD
- **THEN** the Record popup opens

#### Scenario: No groups
- **GIVEN** a show with no group
- **THEN** RECORD is greyed and Ctrl+Shift+R does nothing

#### Scenario: The shortcut
- **GIVEN** the group view open
- **WHEN** the operator presses Ctrl+Shift+R
- **THEN** the Record popup opens with that group chosen

#### Scenario: The popup's choices
- **GIVEN** Group 0's fixtures set to a colour by hand and selected
- **WHEN** the operator presses RECORD
- **THEN** the popup offers Group 0, Selected, Colour ticked and New cue chosen

#### Scenario: Fixtures choice
- **GIVEN** two of Group 0's fixtures selected in the universe view
- **WHEN** the operator opens Record and chooses Group 0
- **THEN** Fixtures offers Selected (2) and Whole group, with Selected chosen

#### Scenario: None of the group selected
- **GIVEN** no fixture of Group 1 selected in the universe view
- **WHEN** the operator chooses Group 1
- **THEN** Selected is unavailable and Whole group is chosen

#### Scenario: Families ticked at first
- **GIVEN** Group 0's fixtures set to a colour by hand
- **WHEN** the operator opens Record for Group 0
- **THEN** only Colour is ticked, and New cue is chosen

#### Scenario: Families with nothing hand-set
- **GIVEN** nothing hand-set on Group 0's moving heads
- **WHEN** the operator opens Record for Group 0
- **THEN** every family those fixtures have is ticked

### Requirement: Recording writes the stage into scenes
For each ticked family, recording SHALL write, for each fixture recorded, every channel of that
family at the value it sends at that moment: its hand-set value, else what the cues give it. The
group knobs, Isolate, Blackout and the grand master SHALL be left out; a parked channel SHALL
give the value under it. Values go into a new scene made for that family, or the chosen scene.
Merge SHALL keep the scene's other values; Replace SHALL turn off its other values of that
family. Recording SHALL be one undo step.

#### Scenario: A new colour scene
- **GIVEN** Group 0's first three fixtures set to blue by hand and selected
- **WHEN** the operator presses RECORD, keeps Group 0, Selected, Colour and New cue, and confirms
- **THEN** Group 0's Colour column gains a scene setting those three fixtures to blue, and
  nothing else

#### Scenario: Freezing an effect
- **GIVEN** a Position effect playing on Group 0, and nothing hand-set
- **WHEN** the operator records Position for the whole group into a new cue
- **THEN** the new scene holds each fixture's pan and tilt at the moment of recording, and
  playing it alone puts the heads where the effect had them

#### Scenario: Masters left out
- **GIVEN** an Intensity scene at 255 on Group 0, and the grand master at 50%
- **WHEN** the operator records Intensity into a new cue
- **THEN** the new scene sets the dimmers to 255

#### Scenario: Two families
- **GIVEN** fixtures of Group 0 set to a colour and a position by hand
- **WHEN** the operator records into new cues with Colour and Position ticked
- **THEN** Group 0 gains one Colour scene and one Position scene

#### Scenario: Merge into an existing scene
- **GIVEN** a Colour scene setting fixtures 1 to 4 to green, and fixture 5 red on stage
- **WHEN** the operator records Colour for fixture 5 into that scene with Merge
- **THEN** the scene sets fixtures 1 to 4 to green and fixture 5 to red

#### Scenario: Replace in an existing scene
- **GIVEN** the same scene, and fixture 5 red on stage
- **WHEN** the operator records Colour for fixture 5 into that scene with Replace
- **THEN** the scene sets only fixture 5, to red

#### Scenario: Undo
- **WHEN** the operator presses Undo after recording a new scene
- **THEN** the scene is gone

### Requirement: Nothing on stage changes after recording
Recording SHALL NOT change what is sent: the recorded scenes SHALL be saved without playing, and
hand-set values SHALL stay in the programmer until cleared.

#### Scenario: Nothing moves
- **GIVEN** fixtures set to blue by hand while a red scene plays on their group
- **WHEN** the operator records Colour into a new scene
- **THEN** the fixtures stay blue in every frame sent, the new scene is not playing, and their
  colour channels still show the programmer as their source

#### Scenario: Other values stay
- **GIVEN** fixtures set to blue and a position by hand
- **WHEN** the operator records Colour only
- **THEN** the colour and the position both stay hand-set until the operator presses CLEAR

#### Scenario: The effect keeps running
- **GIVEN** a Position effect playing on Group 0
- **WHEN** the operator records Position into a new cue
- **THEN** the effect keeps playing and the new scene is not playing
