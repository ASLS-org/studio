# timeline Specification

## Purpose

Defines the timeline: a show arranged ahead of time as chases placed along time on their groups'
lanes, edited in the Timeline mode and played back the same way every time.

## Requirements

### Requirement: One timeline per show
A show SHALL have one timeline. The Timeline mode SHALL show its arrangement: a header with the
transport, a ruler in bars, and one lane per group, drawn and worked as the chase editor's
Sequence (the same ruler, zoom, playhead and lane heads).

#### Scenario: A new show
- **GIVEN** a new show with groups Ring and Wash
- **WHEN** the operator switches to Timeline
- **THEN** the arrangement shows an empty Ring lane and an empty Wash lane, the playhead at 1.1.1

### Requirement: One lane per group
The arrangement SHALL show one lane per group, in the group pool's order, headed by the group's
colour, name, clip count and a square **+** button. The lanes SHALL share the arrangement's
height, each at least 56 px. Dragging a head's bottom border SHALL resize its lane for the
session (the others share what is left); a double-click on it SHALL give the lane back its
share. Groups added later SHALL get a lane; a deleted group's lane and clips SHALL go with it, and
come back with it on Undo.

#### Scenario: A new group
- **WHEN** the operator adds group Floor
- **THEN** the arrangement shows an empty Floor lane at the end

#### Scenario: A taller lane
- **GIVEN** six lanes sharing 660 px
- **WHEN** the operator drags Ring's bottom border down by 60 px
- **THEN** Ring's lane is 170 px tall and the five others share the remaining 490 px

### Requirement: Clips are chases
A clip SHALL play one chase of its lane's group, with a start and a length in bars and an
offset into the chase. It SHALL show a header in the chase's colour with the chase's name, and
the chase's sequence drawn small in its body in a light tint of that colour. Longer than its
chase, it SHALL loop it with a mark at each loop; shorter, it SHALL cut it. Editing the chase
SHALL change every clip of it; deleting it SHALL delete its clips, until Undo.

#### Scenario: Looping a 4-bar chase
- **GIVEN** a 4-bar chase on a clip 10 bars long
- **WHEN** the timeline plays it
- **THEN** the chase plays twice and a half, and the clip shows marks at bars 4 and 8 of the clip

#### Scenario: Editing the chase
- **GIVEN** two clips of chase Sweep
- **WHEN** the operator adds an item to Sweep
- **THEN** both clips draw and play the new item

### Requirement: Adding clips
Double-clicking a lane, or its **+**, SHALL open a popup of the group's chases, with a bar and
beat set to the beat double-clicked or the playhead; OK places the chase picked there one pass
long, shortened to the room before the next clip. Each addition SHALL be one undo step.

#### Scenario: Adding at the playhead
- **GIVEN** the playhead at bar 17 and an empty Ring lane
- **WHEN** the operator clicks Ring's **+**, picks Sweep and clicks OK
- **THEN** Ring's lane gets a Sweep clip from bar 17, and one Undo removes it

#### Scenario: Little room
- **GIVEN** an 8-bar chase and a clip starting at bar 5 on its lane
- **WHEN** the operator double-clicks the lane at bar 1 and picks the chase in the popup
- **THEN** the new clip plays from bar 1 to bar 4

### Requirement: Moving and resizing clips
A clip SHALL be moved by dragging its body along its lane and resized by dragging its right edge,
both snapped to the beat, as a Sequence item is: it SHALL stop at its neighbours and never cover
them. Dragging its left edge SHALL trim it: its end stays, and its chase starts further on (its
offset), wrapping at the chase's end. A clip SHALL stay on its own group's lane. Each gesture
SHALL be one undo step.

#### Scenario: Against a neighbour
- **GIVEN** clips from bar 1 to bar 4 and from bar 9 to bar 12 on Ring's lane
- **WHEN** the operator drags the first one right by 8 bars
- **THEN** it stops from bar 5 to bar 8, against the second one

#### Scenario: Trimming the start
- **GIVEN** a clip of a 4-bar chase from bar 1 to bar 8
- **WHEN** the operator drags its left edge right by 1 bar
- **THEN** it plays from bar 2 to bar 8, starting at its chase's second bar

#### Scenario: Another lane
- **WHEN** the operator drags a Ring clip down over Wash's lane
- **THEN** the clip stays on Ring's lane

### Requirement: Moving a selection
Dragging a selected clip SHALL move every selected clip by the same amount, as far as none covers
another clip or starts before the timeline. Left and Right SHALL nudge the selected clips a beat,
a bar with Shift, when they all have room. Each SHALL be one undo step.

#### Scenario: Moving a selection
- **GIVEN** clips selected on Ring's and Wash's lanes, with free room after both
- **WHEN** the operator drags one of them right by 2 bars
- **THEN** both start 2 bars later, and one Undo puts both back

### Requirement: Selecting, deleting and duplicating clips
A click SHALL select a clip (Ctrl or Shift adds it); a click on an empty part of the arrangement,
or Escape, SHALL clear the selection. Dragging from an empty part SHALL draw a box selecting the
clips it touches (Ctrl or Shift adding them); Ctrl+A SHALL select every clip. A right-click SHALL delete a clip; Delete SHALL delete the
selected clips. Ctrl+D SHALL place a copy of each selected clip right after it on its lane,
replacing what it covers. Each SHALL be one undo step.

#### Scenario: Duplicate
- **GIVEN** a 4-bar clip from bar 5 selected
- **WHEN** the operator presses Ctrl+D
- **THEN** a copy plays from bar 9 to bar 12, and one Undo removes it

### Requirement: The clip panel
A panel SHALL always show below the arrangement in Timeline, with a resizable border, as Program's
modifier strip. While a clip is selected, it SHALL show the clip's chase in its own settings and
Sequence, as Program's chase editor shows them; with several selected, the one clicked last. With
none, it SHALL be an idle surface saying no clip is selected. Opening or closing a clip SHALL not
resize the visualizer.

#### Scenario: Editing a clip's chase
- **GIVEN** a clip of chase Sweep selected
- **WHEN** the operator lengthens an item in the panel's Sequence
- **THEN** the clip's body draws the longer item, and so does every other clip of Sweep

#### Scenario: Nothing selected
- **WHEN** the operator presses Escape in the arrangement
- **THEN** the panel shows an idle surface saying no clip is selected, and the visualizer keeps
  its size

### Requirement: Transport
The header SHALL show Play (lit while the timeline plays) and Stop at its right; the ruler's
corner, the playhead in bars (bar.beat.sixteenth) and as hh:mm:ss:ff (30 frames a second). Play
SHALL play from the playhead, or stop there while it plays; Stop SHALL stop and put the playhead
back at the start. Clicking the ruler or dragging the playhead SHALL move it. A playing playhead
running out of view SHALL turn the page. Time SHALL run at the show's BPM.

#### Scenario: Stop and go on
- **GIVEN** the timeline playing at bar 9
- **WHEN** the operator clicks Play, then Play again
- **THEN** it stops at bar 9, then plays on from bar 9

#### Scenario: Looking ahead while it plays
- **GIVEN** the timeline playing at bar 9, in view
- **WHEN** the operator scrolls to bar 60
- **THEN** the view stays at bar 60, and follows the playhead again once it is back in view

#### Scenario: Timecode
- **GIVEN** a show at 120 BPM
- **WHEN** the playhead is at bar 28 beat 1
- **THEN** the ruler's corner reads 28.1.1 and 00:00:54:00

### Requirement: Playback from any position
While the timeline plays, each lane SHALL play the clip under the playhead: its chase from the
clip's offset plus the time since the clip's start, at once (no Quantize). Starting, or moving
the playhead, mid-clip SHALL show the look the clip has there at once, without fading in from the
start. Leaving a clip SHALL stop its chase; a lane with no clip under the playhead SHALL play
nothing.

#### Scenario: Jump into a clip
- **GIVEN** a clip of an 8-bar chase from bar 1, whose bar-5 item is a red scene with a 1-bar
  Fade In
- **WHEN** the operator moves the playhead to bar 6 while the timeline plays
- **THEN** the fixtures are red at once, and the chase goes on from its bar 6

#### Scenario: Between clips
- **GIVEN** a lane with clips at bars 1 to 4 and 9 to 12
- **WHEN** the playhead passes bar 5
- **THEN** the first clip's chase stops and its families hand back, and the second one starts at
  bar 9

### Requirement: The timeline runs on the show clock
Playing the timeline SHALL play the show clock if it isn't playing. Pausing the show clock SHALL
pause the timeline and its chases where they are, and playing it again SHALL go on from there.
The timeline SHALL stop at the end of its last clip and put its playhead back at the start.

#### Scenario: Toolbar pause
- **GIVEN** the timeline playing at bar 9
- **WHEN** the operator pauses the show from the toolbar
- **THEN** the playhead and the stage hold, and the toolbar's play goes on from bar 9

#### Scenario: The end
- **WHEN** the playhead reaches the end of the last clip
- **THEN** the timeline stops, its chases stop, and its playhead goes back to the start

### Requirement: Hand plays over the timeline
Cues and chases played by hand while the timeline plays SHALL share the stage by the playback
rules: the timeline SHALL keep playing underneath, and a clip starting after the hand press SHALL
take back the families it plays. A clip's chase stopped by hand SHALL stay stopped until the
playhead enters another clip or is moved.

#### Scenario: A strobe hit
- **GIVEN** the timeline playing a colour chase on Ring
- **WHEN** the operator flashes a white Intensity cue of Ring
- **THEN** the timeline goes on, and Ring shows the timeline's colours again when the flash is let
  go

### Requirement: The demo show has a timeline
The demo show SHALL open with a timeline arranging its sections in order, so the Timeline mode
has something to play on first run.

#### Scenario: First run
- **GIVEN** a device that opens Studio for the first time
- **WHEN** the operator switches to Timeline and clicks Play
- **THEN** the demo's timeline plays its sections one after the other
