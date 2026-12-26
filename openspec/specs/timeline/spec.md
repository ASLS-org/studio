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
Sequence, as Program's chase editor shows them, or an audio clip's own panel; with several
selected, the one clicked last. With none, it SHALL be an idle surface saying no clip is
selected. Opening or closing a clip SHALL not resize the visualizer.

#### Scenario: Editing a clip's chase
- **GIVEN** a clip of chase Sweep selected
- **WHEN** the operator lengthens an item in the panel's Sequence
- **THEN** the clip's body draws the longer item, and so does every other clip of Sweep

#### Scenario: An audio clip
- **WHEN** the operator clicks an audio clip
- **THEN** the panel shows its file, gain, fades and song tempo, and the visualizer keeps its size

#### Scenario: Nothing selected
- **WHEN** the operator presses Escape in the arrangement
- **THEN** the panel shows an idle surface saying no clip is selected, and the visualizer keeps
  its size

### Requirement: Transport
The toolbar's **Play**, **Pause** and **Stop** SHALL be the timeline's transport, the state named
(PLAYING, PAUSED, STOPPED) and its button lit. Play SHALL play from the playhead, the start
marker; Stop SHALL stop back at the marker, or at the start when stopped already; Space SHALL
play or stop. The ruler's corner SHALL show the playhead in bars and hh:mm:ss:ff through the tempo
lane; a ruler click or a playhead drag SHALL move it; playing out of view, it SHALL turn the page.

#### Scenario: Stop and go on
- **GIVEN** the timeline stopped with its playhead at bar 5
- **WHEN** the operator presses Space, waits until bar 9, then presses Space again
- **THEN** it plays from bar 5, stops, and its playhead is back at bar 5

#### Scenario: Stop twice
- **GIVEN** the timeline stopped with its playhead at bar 5
- **WHEN** the operator clicks Stop
- **THEN** the playhead goes back to bar 1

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
Pause, or Shift+Space, SHALL hold the show clock: the timeline, its chases, its music and what is
played by hand, where they are; Pause again or Play SHALL let them go on. Play SHALL run the show
clock again. Stop SHALL leave it running, so what is played by hand goes on while the timeline is
stopped. The timeline SHALL stop at the end of its last clip, chase or audio, its playhead back at
the start marker.

#### Scenario: Toolbar pause
- **GIVEN** the timeline playing at bar 9
- **WHEN** the operator clicks Pause, then Pause again
- **THEN** the playhead, the music and the stage hold at bar 9, then go on from there

#### Scenario: Stopped, still live
- **GIVEN** the timeline stopped and a cue played by hand
- **WHEN** the cue's effect runs
- **THEN** it moves on stage, and the toolbar reads STOPPED

#### Scenario: The end
- **GIVEN** the timeline played from bar 1
- **WHEN** the playhead reaches the end of the last clip
- **THEN** the timeline stops, its chases stop, and its playhead goes back to bar 1

#### Scenario: A song ends last
- **GIVEN** a song clip ending after every chase clip
- **WHEN** the timeline plays past the last chase clip
- **THEN** it plays on until the song ends, then stops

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

### Requirement: The grid over clips
The arrangement's bar and beat lines SHALL show faintly over its clips, chase and audio, so where
a bar falls inside a clip shows, without taking presses.

#### Scenario: A bar inside a clip
- **GIVEN** a chase clip from bar 9 to bar 17
- **WHEN** the operator looks at the clip
- **THEN** a line shows across it at each bar from 10 to 16

### Requirement: Zooming far in
The arrangement SHALL zoom in until a pixel is under a quarter of a millisecond at 120 BPM, by
Ctrl+wheel (around the pointer) or by dragging the ruler up or down (each pixel of the drag the
same factor), its grid lines down to a 1024th of a bar. Zoomed in, the ruler SHALL label beats,
sixteenths (bar.beat.sixteenth), then parts of a sixteenth counted in 64ths (bar.beat.sixteenth.
64th). Chase clips SHALL sit to a 1024th of a bar.

#### Scenario: Zoomed on a downbeat
- **GIVEN** a song whose downbeat sits on bar 2 beat 3
- **WHEN** the operator zooms in all the way there
- **THEN** a second spans over 4000 pixels, the ruler reads 2.3.0 and 2.3.1, and the downbeat's
  hit starts on the 2.3.0 line

#### Scenario: Labels finer than sixteenths
- **WHEN** the operator zooms in all the way near bar 9
- **THEN** the ruler reads 8.3.3.48, 8.3.3.56, 9.0.0.0, 9.0.0.8: an eighth of a sixteenth apart

#### Scenario: Trim a chase clip to a fine tick
- **GIVEN** the arrangement zoomed in all the way, its finest lines a 1024th of a bar apart
- **WHEN** the operator drags a chase clip's end 4 lines to the left
- **THEN** the clip ends exactly on that line, 4/1024 of a bar shorter

### Requirement: The camera lane
The timeline SHALL have one camera lane, between the tempo lane and the music lanes, holding
**shots**: each holds a view of the stage (camera position, point looked at, field of view) from
its start to its end, in bars. Shots SHALL never overlap and SHALL not move the timeline's end. An
empty lane SHALL leave the camera alone. The lane SHALL number shots from 1 in order, each in the
palette's colour for its number. The demo show SHALL have shots.

#### Scenario: A show without shots
- **GIVEN** a timeline whose camera lane is empty
- **WHEN** the operator plays it
- **THEN** the camera stays where it is

#### Scenario: A shot past the last clip
- **GIVEN** a timeline whose last clip ends at bar 73 and a shot lasting to bar 80
- **WHEN** the timeline plays
- **THEN** it stops at bar 73

### Requirement: Adding shots
The camera lane's **+** SHALL add a shot of the visualizer's current view at the playhead, and a
double-click on an empty part of the lane one where it was clicked: 4 bars long, or up to the next
shot. With the playhead inside a shot, **+** SHALL end that shot there, the new one taking the rest
of it; it SHALL be disabled where either would be shorter than a beat. Adding SHALL be one undo
step and select the new shot.

#### Scenario: Add at the playhead
- **GIVEN** the playhead at bar 9, no shot after it, and the camera on the drum riser
- **WHEN** the operator clicks the camera lane's **+**
- **THEN** a shot of the drum riser runs from bar 9 to bar 13, selected

#### Scenario: Add inside a shot
- **GIVEN** a shot from bar 1 to bar 9 and the playhead at bar 5
- **WHEN** the operator aims the camera elsewhere and clicks **+**
- **THEN** the first shot ends at bar 5, a shot of the new view runs from bar 5 to bar 9, and one
  Undo puts the first shot back

### Requirement: Editing shots
Shots SHALL be selected, moved, trimmed at both edges, nudged, duplicated and deleted with the
gestures, keys and grid of chase clips, along the camera lane only, stopping against their
neighbours; each gesture SHALL be one undo step. Trimming a shot's start SHALL not change its view.
Shots SHALL share the selection of the timeline's clips.

#### Scenario: Move with a chase clip
- **GIVEN** a shot and a chase clip selected
- **WHEN** the operator presses the right arrow
- **THEN** both move one beat later, in one undo step

### Requirement: Moves between shots
Across the space between two shots the camera SHALL move from the first one's last view to the
second one's first, reaching it as the second starts, swinging around the point it looks at, its
field of view changing with it. The second shot's **Move in** SHALL shape the move, as a scene's fade
does (the same types and curve, Ease in-out by default). Shots that touch SHALL cut. Before the first
shot the camera SHALL hold its first view; after the last, its last view.

#### Scenario: A move
- **GIVEN** a shot ending at bar 5 and the next starting at bar 9, on Ease in-out
- **WHEN** the playhead goes from bar 5 to bar 9
- **THEN** the camera leaves the first view slowly, is half way at bar 7, and settles into the
  second view at bar 9

#### Scenario: A cut
- **GIVEN** two shots touching at bar 9
- **WHEN** the playhead crosses bar 9
- **THEN** the view changes at once to the second shot

### Requirement: Drift
A shot SHALL have a **Drift**: **Still** (the default), **Push in**, **Pull out**, **Orbit left**
or **Orbit right**, and an **Amount** reached at the shot's end: 0 to 50 % of the distance to the
point looked at (default 10 %), or 0 to 90° around it (default 10°). The drift SHALL start and end
gently beside a move and run steadily through a cut.

#### Scenario: Push in
- **GIVEN** an 8-bar shot 20 m from the stage, drifting **Push in** by 10 %
- **WHEN** the playhead reaches its end
- **THEN** the camera has slid forward to 18 m, and the next move leaves from there

### Requirement: The shot panel
With a shot selected, the clip panel SHALL show its **Name**, **Drift** and **Amount**, its **Lens**
(field of view, 20 to 90°), its **View** (see A shot's view) and its **Move in**, the ease of the
move into it. Each edit SHALL be one undo step.

#### Scenario: Ease a move
- **GIVEN** a shot with space before it
- **WHEN** the operator picks Cubic out as its Move in
- **THEN** the lane draws that curve and the camera moves so, in one undo step

### Requirement: A shot's view
The panel's **View** SHALL hold X, Y and Height, in metres, of the camera and of what it looks at.
Its header SHALL offer **Set from view** (the shot takes the visualizer's current view) and an eye
(the camera goes to the shot's first view, without playing). While the 3D view looks through the
shot, it SHALL follow edits of the shot's view and lens.

#### Scenario: Type a position
- **GIVEN** the 3D view showing a shot, after a press on its eye
- **WHEN** the operator types 5 in the camera's **X**
- **THEN** the shot and the 3D view move to X 5 m, in one undo step

#### Scenario: Re-aim a shot
- **GIVEN** a shot selected, then the camera moved by hand
- **WHEN** the operator clicks **Set from view**
- **THEN** the shot holds the view on screen, in one undo step

#### Scenario: Go to
- **WHEN** the operator clicks the eye of a shot at bar 33 with the playhead at bar 1
- **THEN** the camera moves to that shot's view, and the playhead stays at bar 1
