# timeline-audio Specification

## Purpose
Defines the timeline's music: lanes of audio clips stored on the device, edited and placed along
the show, and played with the lights so that both stay locked.

## Requirements

### Requirement: Music lanes
The arrangement SHALL show music lanes between the tempo lane and the group lanes, each with a
head naming it and counting its clips. A timeline SHALL always have at least one: a show with
none SHALL show an empty **Music 1**. **+ Music lane**, in the arrangement's header, SHALL add
one. A double-click on a lane's name SHALL rename it; an empty lane SHALL be deletable, unless it
is the last. Lane heights SHALL be resizable for the session, as group lanes are.

#### Scenario: A new show
- **WHEN** the operator opens Timeline in a new show
- **THEN** an empty lane named Music 1 shows under the tempo lane

#### Scenario: A second lane
- **WHEN** the operator clicks + Music lane
- **THEN** a lane named Music 2 shows under Music 1

### Requirement: Importing audio
Audio files the browser decodes (WAV, MP3, AAC, FLAC) SHALL be dropped on a music lane, at the
beat under the pointer, or picked with the lane's **+**, at the playhead. Each SHALL be kept in
the device's audio store, known by its content, so the same file imported again is found, not
stored twice. A file that can't be decoded SHALL be reported by name, and nothing added.

#### Scenario: Drop a song
- **WHEN** the operator drops song.mp3 (3:42) on Music 1 at bar 9
- **THEN** an audio clip of song.mp3 starts at bar 9 and lasts 3:42, drawing its waveform

#### Scenario: Not audio
- **WHEN** the operator drops notes.txt on a music lane
- **THEN** a message says notes.txt can't be played as audio, and no clip is added

### Requirement: Audio loading
A file being imported SHALL show on its lane, where it goes, with what is being done (reading,
decoding, finding the tempo) until its clip is placed. An audio clip whose file is still being
read (a show just opened) SHALL show moving stripes and Loading… on its lane and on the panel's
waveform, and its waveform once read.

#### Scenario: A long song dropped
- **WHEN** the operator drops a 6-minute song on Music 1
- **THEN** the lane shows the song's name and Decoding…, then Finding the tempo…, then its clip

#### Scenario: A show opened
- **WHEN** a show with three songs opens
- **THEN** their clips show Loading… until their files are read, then their waveforms

### Requirement: Audio clips
An audio clip SHALL play its file from an offset, for a length, at a start; all three SHALL be
kept in seconds, so the tempo lane moves the clip along the bar grid but never changes its time.
It SHALL draw the file's name, the song's tempo and its waveform (per pixel, the loudest the
file gets there, scaled by the clip's gain). A new clip SHALL last the file, up to the next clip
on its lane; clips on one lane SHALL never overlap.

#### Scenario: The tempo changes before a song
- **GIVEN** an audio clip starting at bar 17 at 120 BPM (32 s)
- **WHEN** a tempo point sets 60 BPM from bar 1
- **THEN** the clip still starts at 32 s, now drawn at bar 9

### Requirement: Editing audio clips
An audio clip SHALL be selected, moved along its lane and to another music lane, trimmed at
either edge (the left edge moving its offset, its waveform staying put), duplicated and deleted
as chase clips are, never covering another clip. Each SHALL be one undo step.

#### Scenario: Trim the intro
- **GIVEN** an audio clip from bar 9 with offset 0
- **WHEN** the operator drags its left edge to bar 11
- **THEN** it starts at bar 11, its end stays, and its offset is the time of bars 9 to 10

### Requirement: Snapping audio clips
Moves, trims and resizes of audio and chase clips SHALL snap the edge dragged to the finest grid
lines drawn at the zoom (a beat, then down to a 1024th of a bar); a clip with a tempo SHALL move
by the song's first bar, so its downbeat lands on the grid; Alt SHALL place it freely.

#### Scenario: The downbeat on the grid
- **GIVEN** an audio clip whose song's downbeat is 0.37 s in
- **WHEN** the operator drags it along its lane
- **THEN** it lands where its downbeat falls on a beat

### Requirement: The audio clip panel
Selecting an audio clip SHALL show its panel below the lanes: its name, length, the file's length
and size, its **gain** (−60 to +6 dB), its **fade in** and **fade out** in seconds, and the whole
file's waveform with the part it plays lit. Fades SHALL also be dragged at the clip's top
corners, and drawn on it. Each change SHALL be one undo step.

#### Scenario: Fade out
- **GIVEN** an audio clip selected
- **WHEN** the operator drags its top right corner left by 2 s
- **THEN** its panel reads Fade out 2.0 s, and the clip draws the fade

### Requirement: A song's estimated tempo
A song's tempo (BPM) and first downbeat SHALL be estimated when its file is imported, and given to
its new clips, shown with a ? until the operator types or applies them in the clip's panel. A
clip with a tempo SHALL draw the song's bars and beats over its waveform, to be checked against
the bar lines.

#### Scenario: An estimate
- **WHEN** the operator drops a 124 BPM song whose first downbeat is 0.37 s in
- **THEN** its clip reads 124 BPM?, with the song's bars drawn every 4 beats from 0.37 s

### Requirement: A song's tempo
An audio clip's panel SHALL take the song's tempo (BPM) and its first downbeat (seconds into the
file), typed, halved or doubled (**÷2**, **×2**) or set on the panel's waveform; **Estimate**
SHALL give back the file's estimate, working it out when the file has none.

#### Scenario: Double it
- **GIVEN** a drum and bass song estimated at 87 BPM
- **WHEN** the operator clicks ×2
- **THEN** its clip reads 174 BPM, without a ?

### Requirement: Applying a song's tempo
**Apply** SHALL make the tempo lane follow the song at its exact tempo (to a thousandth of a BPM)
from the bar nearest its downbeat to the bar it ends in (the points between them gone), then go
back to what was there, and move the clip so its downbeat falls on that bar; one undo step.

#### Scenario: Line up a song
- **GIVEN** an audio clip at bar 9 whose music starts 0.5 s into the file
- **WHEN** the operator sets 128 BPM and downbeat 0.5 s
- **THEN** the tempo lane reads 128 BPM from bar 9, and the clip starts 0.5 s before bar 9

#### Scenario: A long song over tempo changes
- **GIVEN** tempo points at bars 48 to 72 and a 3-minute 118 BPM song from bar 5
- **WHEN** the operator applies its tempo
- **THEN** every bar of the song falls on a bar of the timeline, the points inside it are gone,
  and the tempo after the song is what it was

### Requirement: The downbeat on the panel's waveform
The panel's waveform SHALL show the downbeat as a flag (bar 1) to drag, the song's bars numbered
from it and its beats fainter, on whole pixels, as handles setting the tempo (the downbeat
staying), all snapping to the nearest hit (Alt: free), with room before the file's start. It
SHALL zoom (Ctrl+wheel) and scroll (the wheel); a double-click SHALL show the whole file.

#### Scenario: Stretch onto a late bar
- **GIVEN** a song at 123.87 BPM estimated at 124, its flag on its first kick
- **WHEN** the operator drags bar 80's line to within 25 ms of that bar's kick, then Apply
- **THEN** its tempo is 123.87 and every bar of it falls on a bar of the timeline

#### Scenario: Fine-tune the tempo
- **GIVEN** a song whose bars drift a little late of its hits
- **WHEN** the operator drags its eighth bar line onto that bar's hit
- **THEN** its BPM changes so that bar falls on the hit, and its downbeat stays

#### Scenario: A song starting on its downbeat
- **WHEN** the operator drags the flag to the very start of the file
- **THEN** it snaps to 0:00.000 and stays grabbable there

#### Scenario: Move the downbeat
- **GIVEN** an audio clip whose song's bars fall a beat late
- **WHEN** the operator drags the downbeat's flag one beat earlier on the panel's waveform
- **THEN** the clip draws the song's bars a beat earlier and its tempo no longer shows a ?

### Requirement: The playhead on the panel's waveform
The panel's waveform SHALL show the timeline's playhead while it is in the part the clip plays.
A press on its ruler SHALL move the playhead to that moment of the song (within the part played)
and follow the pointer while held. Zoomed in, the view SHALL turn the page when the playing
playhead runs past it.

#### Scenario: Check a bar by ear
- **GIVEN** the panel's waveform zoomed in on bar 17
- **WHEN** the operator presses its ruler just before bar 17 and plays
- **THEN** the playhead runs from there over bar 17, and the view turns the page as it leaves

### Requirement: Audio output delay
Preferences → Audio SHALL set an output delay (0 to 500 ms) added to the delay the browser
reports, kept on the device: the playhead and the lights follow the music that much later,
applied at once, also while it plays. Timeline playheads SHALL move every frame, from the music
heard while it plays.

#### Scenario: Bluetooth headphones
- **GIVEN** headphones sounding 200 ms later than the browser reports
- **WHEN** the operator sets the output delay to 200 ms
- **THEN** the playhead and the lights fall on the beats heard

### Requirement: Missing audio
Opening a show whose audio isn't on this device SHALL ask for it: a list of the missing files,
each with **Locate…** (a file to play in its place) or **Skip**. A skipped clip SHALL stay in
place, silent, drawn as missing, and its panel SHALL offer **Locate…**. Opening, or locating the
same file, SHALL not mark the show unsaved.

#### Scenario: Skip, then locate
- **GIVEN** a show with an audio clip of song.mp3, opened on another device
- **WHEN** the operator skips it, then clicks Locate… in its panel and picks song.mp3
- **THEN** the clip shows missing until then, and plays song.mp3 after

### Requirement: Music plays with the timeline
While the timeline plays, each audio clip under the playhead SHALL play from the point the
playhead is in it, with its gain and fades, and clips ahead SHALL start on time. Moving the
playhead SHALL move the music at once (a song not loaded yet joins as soon as it is, where the
playhead is by then); Stop SHALL stop it; pausing the show SHALL pause it, and playing again
SHALL go on from there. Clips SHALL be heard only while the timeline plays.

#### Scenario: Jump into a song
- **GIVEN** a song clip from bar 9, the timeline playing
- **WHEN** the operator clicks the ruler at bar 13
- **THEN** the song plays from the time of bars 9 to 12 into it, at once

### Requirement: The music leads the lights
While music plays, the timeline's position and the show's clock SHALL follow the audio's own
clock, so the lights stay within a frame (33 ms) of the music over a whole set, after a pause and
after a jump.

#### Scenario: A long set
- **GIVEN** a 90-minute timeline of songs and clips
- **WHEN** it plays through with a pause and a jump
- **THEN** each clip's look starts within 33 ms of the music it was placed on
