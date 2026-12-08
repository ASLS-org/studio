# scenes Specification

## Purpose

Defines how operators set scene values for the fixtures of a group, per channel, per colour and
per Pan/Tilt, including fixtures made of several cells.

## Requirements

### Requirement: Scene cell selector
When the selected fixtures have cells, the scene view SHALL show the cell selector, with **All
cells** as the default and several cells selectable. For fixtures without cells the scene view
SHALL look and behave as before.

#### Scenario: Fixture without cells
- **GIVEN** a scene on a single-beam moving head
- **THEN** no cell selector shows, and the faders, colour picker and Pan/Tilt work as before

### Requirement: Scene controls write the selected cells
The scene's channel faders SHALL show each whole-fixture channel and, for the selected cells, one
fader per channel kind (for example one Dimmer and one Red). A fader, the colour picker and
Pan/Tilt SHALL write every matching channel of the selected cells in every selected fixture, and
the scene SHALL store each channel's value separately.

#### Scenario: Every cell reachable
- **GIVEN** a scene on a 12-cell bar
- **WHEN** the operator selects cell 7 and sets its dimmer to 200
- **THEN** the scene stores 200 for cell 7's dimmer only, and playing the scene outputs it

#### Scenario: All cells
- **WHEN** the operator selects **All cells** and sets the dimmer to 255
- **THEN** the scene stores 255 for all 12 cell dimmers

#### Scenario: Older show
- **GIVEN** a show saved before this change with a scene on a multi-cell fixture
- **WHEN** it is opened and the scene plays
- **THEN** every channel plays the value saved for it

### Requirement: The fade play dot follows the curve
The fade editor's play dot SHALL sit on the drawn curve, within 2 px, at the point the fade has
reached, while the scene fades in and after any edit of the curve. When the fade completes, the
dot SHALL stay at the curve's end.

#### Scenario: During a fade
- **GIVEN** a scene with a 4-bar EASE_IN fade in, started
- **WHEN** the operator watches the fade editor
- **THEN** the dot moves along the drawn curve from start to end

#### Scenario: After editing the curve
- **GIVEN** a fade stopped halfway
- **WHEN** the operator changes its type to EASE_OUT
- **THEN** the dot sits on the new curve, at the same progress

#### Scenario: At the end
- **GIVEN** the same fade, completed
- **WHEN** the operator looks at the fade editor
- **THEN** the dot is at the curve's end, not back at its start

### Requirement: Fades play as drawn
The system SHALL play a scene's fade by the curve drawn in its fade widget: at a fraction `x` of
the fade's duration, the fade's progress SHALL be the curve's value at time `x`, not at Bézier
parameter `x`. Linear fades are unchanged.

#### Scenario: Ease in at mid-fade
- **GIVEN** a scene fading in from 0 to 200 over 1 bar with the *Ease in* curve
  (control points 0.42, 0 and 1, 1)
- **WHEN** half a bar has passed
- **THEN** the channel reads about 63 (the curve's value at time 0.5 is about 0.315), within 2

#### Scenario: Linear is unchanged
- **GIVEN** the same scene with the *Linear* curve
- **WHEN** half a bar has passed
- **THEN** the channel reads 100

### Requirement: Fade presets
The system SHALL offer, as a fade's type, *Custom*, *Linear*, *Ease*, *Ease in*, *Ease out*,
*Ease in-out*, and *Sine*, *Quad*, *Cubic*, *Quart*, *Quint*, *Expo*, *Circ* and *Back* each *in*,
*out* and *in-out*, by these names, each with a picture of its curve. Picking one SHALL set the curve's control points; moving a
control point SHALL make the type *Custom*. A showfile SHALL keep the index of each existing type.

#### Scenario: Pick a preset
- **GIVEN** a selected scene with the *Linear* fade
- **WHEN** the operator opens the fade's type select, where each preset shows its curve, and picks
  *Expo out*
- **THEN** the type reads *Expo out* with its curve, the control points read 0.16, 1 and 0.3, 1, the curve is
  redrawn, and the unsaved marker appears

#### Scenario: Older showfile
- **GIVEN** a showfile saved with a scene fading *Ease in-out* (type 5)
- **WHEN** it is loaded
- **THEN** the scene's fade type reads *Ease in-out*

### Requirement: Fade curves can overshoot
The system SHALL accept control point Y values from −1 to 2 (X from 0 to 1), by typing or
dragging, and SHALL draw the curve with room above 1 and below 0. Channel output SHALL stay within
DMX 0–255.

#### Scenario: Back out
- **GIVEN** a scene fading in to 255 with *Back out*
- **WHEN** it plays
- **THEN** the drawn curve rises above the top line before settling, and the channel never
  exceeds 255

### Requirement: Scene fade times

A scene SHALL have a Fade In and a Fade Out, each with its own time in bars (0 to 64), set in its
fade widgets. A time of 0 SHALL apply the change at once. Cue Settings SHALL NOT show a Duration
or a Loop Style for a scene. A scene from a showfile without fade times SHALL take its saved
Duration as its Fade In time and 0 as its Fade Out time.

#### Scenario: Scene settings

- **WHEN** a scene is selected
- **THEN** Cue Settings shows no Duration and no Loop Style, and the Fade In and Fade Out widgets
  each have a Bars field

#### Scenario: Older scene

- **WHEN** a showfile saved before this change, with a scene of Duration 4, is loaded
- **THEN** that scene's Fade In time is 4 bars and its Fade Out time is 0

### Requirement: Scenes stay on while they hold a family

A started scene SHALL fade in over its Fade In time from what the fixtures show, then SHALL stay
on, its row showing it playing, while it holds a family (see playback). Stopping it SHALL show it stopped at
once and hand its families back over its Fade Out time. Starting it again during its fade-out
SHALL fade in from where the fade-out got to.

#### Scenario: Stays on

- **WHEN** a scene with a 2-bar Fade In is started and 4 bars pass
- **THEN** its channels hold the scene's values and its row still shows it playing

#### Scenario: Turned off alone

- **WHEN** the only cue on a fixture, a scene with a 1-bar Fade Out setting Dimmer at 255, is
  turned off
- **THEN** its row shows it stopped at once, and after 1 bar its Dimmer is 0

#### Scenario: Turned off over another scene

- **WHEN** a Layer scene started over another scene, with a 1-bar Fade Out, is turned off
- **THEN** after 1 bar its channels are back at the other scene's values

### Requirement: The scene editor follows the family

A scene SHALL show in its channels widget only the channels of its family and those of no family.
The colour picker SHALL show for Colour scenes only, and the pan/tilt picker for Position scenes
only.

#### Scenario: Colour scene

- **WHEN** a Colour scene of moving heads is selected
- **THEN** the channels widget lists only colour channels, the colour picker shows, and the
  pan/tilt picker doesn't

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
