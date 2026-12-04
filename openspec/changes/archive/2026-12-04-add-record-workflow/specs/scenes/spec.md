## ADDED Requirements

### Requirement: Record is offered while the programmer holds values
While any fixture holds hand-set values, the system SHALL offer **Record** in the universe view's
Channels widget, and in Preferences → Record with Ctrl+Shift+R (⇧⌘R on a Mac) from any view. Record
SHALL open a popup to choose a group (among those holding such fixtures), the families to record
(those the values touch, all ticked at first), and where: a new scene, or, with one family ticked,
an existing scene of that family with **Merge** or **Replace**.

#### Scenario: Nothing hand-set
- **GIVEN** the programmer is empty
- **THEN** Record is unavailable

#### Scenario: The shortcut
- **GIVEN** fixtures set by hand, and the group view open
- **WHEN** the operator presses Ctrl+Shift+R
- **THEN** the Record popup opens

#### Scenario: The popup's choices
- **GIVEN** fixtures of Group 0 set to a colour by hand
- **WHEN** the operator presses Record
- **THEN** the popup offers Group 0, with Colour ticked and New cue chosen

### Requirement: Recording writes the hand-set values into scenes
For each ticked family, recording SHALL write the hand-set values of the group's fixtures in that
family into a scene: a new scene made for that family, or the chosen scene. Merge SHALL keep the
scene's other values; Replace SHALL turn off its other values of that family. Recording SHALL be
one undo step.

#### Scenario: A new colour scene
- **GIVEN** Group 0's first three fixtures set to blue by hand, and nothing else hand-set
- **WHEN** the operator presses Record, keeps Group 0, Colour and New cue, and confirms
- **THEN** Group 0's Colour column gains a scene setting those three fixtures to blue, and
  nothing else

#### Scenario: Two families
- **GIVEN** fixtures of Group 0 set to a colour and a position by hand
- **WHEN** the operator records into new cues with Colour and Position ticked
- **THEN** Group 0 gains one Colour scene and one Position scene

#### Scenario: Merge into an existing scene
- **GIVEN** a Colour scene setting fixtures 1 to 4 to green, and fixture 5 set to red by hand
- **WHEN** the operator records Colour into that scene with Merge
- **THEN** the scene sets fixtures 1 to 4 to green and fixture 5 to red

#### Scenario: Replace in an existing scene
- **GIVEN** the same scene, and fixture 5 set to red by hand
- **WHEN** the operator records Colour into that scene with Replace
- **THEN** the scene sets only fixture 5, to red

#### Scenario: Undo
- **WHEN** the operator presses Undo after recording a new scene
- **THEN** the scene is gone

### Requirement: Recording keeps the stage still
After recording, the values recorded SHALL leave the programmer and the recorded scenes SHALL
play, reaching full at once instead of fading in, so the light on stage doesn't change. Hand-set
values of fixtures outside the group, or of families not ticked, SHALL stay in the programmer.

#### Scenario: Nothing moves
- **GIVEN** fixtures set to blue by hand while a red scene plays on their group
- **WHEN** the operator records Colour into a new scene
- **THEN** the fixtures stay blue in every frame sent, the new scene plays, and their channels
  show playback as their source

#### Scenario: Other values stay
- **GIVEN** fixtures set to blue and a position by hand
- **WHEN** the operator records Colour only
- **THEN** the position stays hand-set and the colour comes from the new scene
