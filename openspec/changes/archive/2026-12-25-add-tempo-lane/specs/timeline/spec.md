# Spec Delta

## ADDED Requirements

### Requirement: The tempo lane
The arrangement SHALL show a tempo lane between the ruler and the group lanes: an automation
envelope of tempo points (a position on a beat and a BPM) joined by lines on a BPM scale. The
tempo SHALL ramp along each line; two points on one beat SHALL make a jump. Before the first point
and after the last, their tempo SHALL hold. Positions SHALL stay in bars: the tempo never moves
clips or the bar grid. With no points, the lane SHALL say it follows the show's BPM.

#### Scenario: A set of songs
- **GIVEN** points of 128 BPM at bars 1 and 16, 140 at bar 17 and 95 at bar 49
- **WHEN** the operator looks at the tempo lane
- **THEN** its line holds 128 to bar 16, rises to 140 at bar 17, falls to 95 at bar 49 and holds
  there, and its head reads 4 points

#### Scenario: Clips stay on their bar
- **GIVEN** a clip from bar 17 and a point at bar 9
- **WHEN** the operator drags that point from 140 to 100 BPM
- **THEN** the clip still starts at bar 17

### Requirement: The tempo lane's scale and height
The lane's BPM scale SHALL span its lowest to highest point with a margin, at least 40 BPM wide,
its top and bottom tempos shown on the lane's head, and SHALL fit again after an edit, not during
a drag. Dragging the head's bottom border SHALL resize the lane for the session; a double-click
on it SHALL give it back its height.

#### Scenario: Refit
- **GIVEN** points at 120 and 128 BPM
- **WHEN** the operator drags the 128 point up to 170 and lets go
- **THEN** the point follows the pointer on the old scale, and the scale then spans past 120 to
  170

### Requirement: Editing tempo points
A double-click on the lane SHALL add a point there: at the beat and the BPM under the pointer
(20 to 300, a whole BPM). The head's **+** SHALL ask for a bar.beat and a BPM and add one there.
A point SHALL be dragged along the beats and up or down in BPM, never past its neighbours (it
may share a neighbour's beat, making a jump); a double-click on it SHALL edit it; a right-click,
or Delete while it is selected, SHALL delete it. Each SHALL be one undo step.

#### Scenario: Add a point
- **GIVEN** a tempo lane with points of 120 BPM at bar 1 and 120 at bar 33
- **WHEN** the operator double-clicks the line's height at bar 17
- **THEN** a point of 120 BPM is added at bar 17

#### Scenario: Drag and undo
- **GIVEN** a point of 120 BPM at bar 17 between points at bars 1 and 33
- **WHEN** the operator drags it to bar 21 and up to 140, then undoes
- **THEN** it is at bar 21 and 140 BPM, then back at bar 17 and 120, one undo step each way

#### Scenario: A jump
- **GIVEN** points of 128 BPM at bar 1 and 140 at bar 21
- **WHEN** the operator adds a point of 128 at bar 21 with the **+**
- **THEN** the line holds 128 to bar 21, then jumps to 140

### Requirement: The tempo follows the lane while the timeline plays
While the timeline plays with tempo points, the show's tempo SHALL be the lane's under the
playhead: gliding along a ramp, jumping on the beat of a jump, and set again when the playhead is
moved. The toolbar's BPM field SHALL show it and be locked, and Tap SHALL be greyed, both saying
the timeline sets the tempo. The tempo the lane sets SHALL NOT mark the show unsaved. A lane with
no points SHALL leave the tempo, the BPM field and Tap as they are.

#### Scenario: Into the next song
- **GIVEN** points of 128 BPM at bars 1 and 17 and 140 at bar 17
- **WHEN** the timeline plays from bar 15
- **THEN** the BPM field reads 128, locked, then 140 from bar 17

#### Scenario: A ramp
- **GIVEN** points of 120 BPM at bar 1 and 140 at bar 5
- **WHEN** the timeline plays from bar 1
- **THEN** the BPM field rises from 120, reads 130 at bar 3 and 140 from bar 5

#### Scenario: Seek
- **GIVEN** the set of songs, the timeline playing at bar 20
- **WHEN** the operator clicks the ruler at bar 3
- **THEN** the BPM field reads 128 at once

### Requirement: Stop hands the tempo back
Stopping the timeline, or its reaching its end, SHALL give the show back its own BPM, and unlock
the BPM field and Tap. Pausing the show clock SHALL keep the lane's tempo until the timeline is
stopped.

#### Scenario: After the set
- **GIVEN** a show at 120 BPM, a tempo lane with one point at 140
- **WHEN** the operator plays the timeline, then stops it
- **THEN** the BPM reads 140 while it plays, and 120 again after Stop, the field unlocked

## MODIFIED Requirements

### Requirement: Transport
The header SHALL show Play (lit while the timeline plays) and Stop at its right; the ruler's
corner, the playhead in bars (bar.beat.sixteenth) and as hh:mm:ss:ff (30 frames a second),
counted through the tempo lane before it. Play SHALL play from the playhead, or stop there while
it plays; Stop SHALL stop and put the playhead back at the start. Clicking the ruler or dragging
the playhead SHALL move it. A playing playhead running out of view SHALL turn the page.

#### Scenario: Stop and go on
- **GIVEN** the timeline playing at bar 9
- **WHEN** the operator clicks Play, then Play again
- **THEN** it stops at bar 9, then plays on from bar 9

#### Scenario: Looking ahead while it plays
- **GIVEN** the timeline playing at bar 9, in view
- **WHEN** the operator scrolls to bar 60
- **THEN** the view stays at bar 60, and follows the playhead again once it is back in view

#### Scenario: Timecode
- **GIVEN** a show at 120 BPM and an empty tempo lane
- **WHEN** the playhead is at bar 28 beat 1
- **THEN** the ruler's corner reads 28.1.1 and 00:00:54:00

#### Scenario: Timecode through a jump
- **GIVEN** points of 120 BPM at bars 1 and 9 and 60 at bar 9
- **WHEN** the playhead is at bar 11 beat 1
- **THEN** the ruler's corner reads 11.1.1 and 00:00:24:00 (16 s for bars 1 to 8, 8 s for bars 9
  and 10)

#### Scenario: Timecode through a ramp
- **GIVEN** points of 120 BPM at bar 1 and 240 at bar 5
- **WHEN** the playhead is at bar 5 beat 1
- **THEN** the ruler's corner reads 5.1.1 and 00:00:05:16 (4 bars × 2 s × ln 2)
