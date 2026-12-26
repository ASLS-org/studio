# Spec Delta

## MODIFIED Requirements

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
after them (PLAYING, PAUSED, STOPPED) and its button lit. Play SHALL play from the playhead, which
becomes the start marker; Stop SHALL stop and put the playhead back at the marker, or at the start
when stopped already. Space SHALL play or stop. The ruler's corner SHALL show the playhead in bars
and as hh:mm:ss:ff, through the tempo lane; clicking the ruler or dragging the playhead SHALL move
it; a playing playhead out of view SHALL turn the page.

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

## ADDED Requirements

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
