# The Timeline

The **Timeline** arranges your show ahead of time: each group's chases placed along time, on that
group's lane, the songs they go with on music lanes, and the 3D view's camera on a lane of its
own, so the whole show plays the same way every time you press **Play**. Use it for a show that
follows a known track or running order; use [sections](/programming/playback#sections)
and the [console](/interface/console) when you run the show by hand, and play over the timeline
when you need both. Switch to it from the mode rail, or with <kbd>Alt</kbd>+<kbd>2</kbd>
([Modes](/getting-started/interface#modes)).

A show has one timeline, saved with it. **In the demo show,** the timeline plays the demo's
sections one after the other, slowing for the Breakdown and speeding up into the Drop, while the
camera moves around the rig: switch to Timeline and press **Play** in the toolbar.

<TimelineLanes />

## Lanes and Clips

The Timeline shows the visualizer on the right and, on the left, the [tempo lane](#the-tempo-lane)
under a ruler counting bars, then the [camera lane](#the-camera-lane), the
[music lanes](#music), then one **lane** per group, in the
group pool's order. A lane's head shows the group's colour, its name, how many clips it has, and a
**+** button to add one.

A **clip** plays one of the group's chases, from where it starts, for as long as it lasts. Its
header has the chase's colour and name; its body draws the chase's items small, so you can see
where things happen. A clip longer than its chase loops it, with a mark at each loop; a shorter
one cuts it. A clip is a chase, not a copy: editing the chase changes every clip of it, and
deleting the chase deletes its clips (**Undo** brings them back).

The lanes share the height of the arrangement. To give a lane more room, drag the bottom border of
its head; double-click the border to give it back its share. Lane heights aren't saved with the
show.

## Adding Clips

Double-click a lane where the clip should start, or click its **+**. A popup lists the group's
chases, each with its colour and length (type to search). Its **Bar** and **Beat** say where the
clip goes: the beat you double-clicked, or the playhead for **+**. Pick a chase and click **OK**,
or double-click the chase.

The new clip lasts one pass of its chase, shortened if another clip starts sooner. A group with no
chase has nothing to add: create its chases in **Program** first ([Chases](/programming/chases)).

## Editing Clips

| To | Do |
| --- | --- |
| Select a clip | Click it. <kbd>Ctrl</kbd> or <kbd>Shift</kbd> and click adds it to the selection |
| Select several | Drag from an empty part of a lane: the box selects the clips it touches (with <kbd>Ctrl</kbd> or <kbd>Shift</kbd>, it adds them). <kbd>Ctrl</kbd>+<kbd>A</kbd> selects every clip |
| Clear the selection | Click an empty part of a lane, or press <kbd>Esc</kbd> |
| Move clips | Drag a clip's body along its lane: every selected clip moves with it, its start on the grid. Clips stop against their neighbours, never cover them, and stay on their own group's lane |
| Nudge clips | <kbd>←</kbd> <kbd>→</kbd> move the selected clips a beat, a bar with <kbd>Shift</kbd>, when they all have room |
| Lengthen or shorten a clip | Drag its right edge, onto the grid |
| Trim its start | Drag its left edge: its end stays, and its chase starts further in |
| Place freely | Hold <kbd>Alt</kbd> while you drag: the clip or its edge doesn't snap to the grid |
| Duplicate | <kbd>Ctrl</kbd>+<kbd>D</kbd>: a copy of each selected clip right after it, replacing what it covers |
| Delete | Right-click a clip, or press <kbd>Delete</kbd> for the selected clips |
| Zoom | Drag up or down on the ruler, or <kbd>Ctrl</kbd> and the mouse wheel; double-click the ruler to reset |

Each of these is one **Undo** step, and marks the show unsaved.

### Zoom and the Grid

Zoomed out, the ruler counts bars; zoomed in, it labels beats (**28.1**), then sixteenths
(**28.1.2**: bar, beat, sixteenth), then parts of a sixteenth, counted in 64ths of it
(**28.1.2.32** is half way through that sixteenth). Zoomed all the way in, a pixel is about a
fifth of a millisecond at 120 BPM.

The grid draws the finest lines that fit on screen: beats, then sixteenths, down to a 1024th of a
bar. Moving and trimming snap to those lines, so a clip lands on a line you can see: zoom in to
place it more finely, or hold <kbd>Alt</kbd> to place it freely.

## The Clip Panel

The panel below the lanes shows the chase of the clip you clicked last, with its settings and its
Sequence, as Program's chase view does ([Chases](/programming/chases)): edit its items there, and
every clip of that chase follows. With no clip selected, the panel says so. Drag its top border to
give it more or less room.

## Music

**Music lanes** hold the songs your show plays to. They sit above the groups' lanes, and the music
plays with the timeline: the lights follow the music you hear. A show starts with one empty lane,
**Music 1**.

### Music Lanes

| To | Do |
| --- | --- |
| Add a lane | Click **Music lane** in the Timeline's header |
| Rename a lane | Double-click its name, type, press <kbd>Enter</kbd> |
| Delete a lane | Click its trash icon. Only an empty lane has one, and the last lane stays |

### Adding Songs

Drop audio files (WAV, MP3, AAC, FLAC) on a music lane, or click its **+** to pick them. A file
dropped goes on the beat under the pointer, one picked goes at the playhead, and several go one
after the other. While a file is read, the lane shows where it goes and what Studio is doing
(**Decoding…**, **Finding the tempo…**); then its **audio clip** appears, as long as the song,
drawing its waveform.

Studio keeps the file on this computer and puts it in the file when you export the show
([Showfiles](/rig/showfiles#songs-in-a-show)). A file that isn't audio is reported by name.

### Audio Clips

An audio clip's header shows the song's name and its tempo (**124 BPM?**, dimmed with its **?**
while it is only Studio's estimate). Its body draws the waveform, with the song's bars and beats
over it. A clip of a song still being read after the show opens shows moving stripes and
**Loading…**.

| To | Do |
| --- | --- |
| Move a clip | Drag its body, along its lane or to another music lane. A clip with a tempo moves by the song's first bar, so its downbeat lands on the grid |
| Trim it | Drag its left or right edge |
| Fade it in or out | Drag the small square at its top left or top right corner |
| Select, nudge, duplicate, delete | As a chase clip: click, <kbd>←</kbd> <kbd>→</kbd>, <kbd>Ctrl</kbd>+<kbd>D</kbd>, <kbd>Delete</kbd> or a right-click |

Each is one **Undo** step. Hold <kbd>Alt</kbd> while you drag to place it freely.

### The Audio Clip Panel

Click an audio clip to open it in the clip panel.

| Widget | What it holds |
| --- | --- |
| **Audio Clip** | The clip's **Name**, its **Length**, the **File** (its length and size), its **Gain (dB)**, **Fade in (s)** and **Fade out (s)**. **Locate…** when its file is missing |
| **Song Tempo** | The song's **BPM** and **Downbeat (s)**, the moment of its first bar in the file. **÷2** and **×2** halve or double the BPM. **Estimate** goes back to Studio's estimate; **Apply** puts the tempo on the tempo lane |
| **Waveform** | The whole song, the part the clip plays lit, its bars numbered from the **1** (its downbeat) and its beats fainter, and the timeline's playhead. <kbd>Ctrl</kbd>+wheel (or a pinch) zooms, the wheel scrolls, a double-click shows the whole song. Press its ruler to move the playhead to that moment of the song |

### Lining Up a Song

Studio estimates each song's tempo and first downbeat when you add it. The estimate is often
right, sometimes half or double the tempo, sometimes a beat early or late; fix it in the panel,
then put it on the timeline:

1. **Tempo.** If the bars are twice too close or too far apart, click **×2** or **÷2**.
2. **Downbeat.** Zoom the waveform on the song's start and drag the **1** onto its first
   downbeat. It snaps to the nearest hit; hold <kbd>Alt</kbd> to place it freely.
3. **Fine tempo.** Zoom near the end of the song and drag a bar line onto its hit. The BPM changes
   so that bar falls on it, the **1** staying where it is. The further the bar, the more precise.
4. **Apply.** The tempo lane follows the song at its tempo, from the bar nearest its downbeat to
   its end, and goes back to what it was after it; the clip moves so its downbeat falls on that
   bar. Every bar of the song is then on a bar of the timeline, and the clips you place on the
   grid fall on its beats.

To check by ear, press the waveform's ruler just before a bar and play: the playhead runs over it.

### Hearing the Music in Time

While music plays, the playhead and the lights follow the music you hear, after the delay the
browser reports for your speakers. Bluetooth headphones and some audio interfaces add more than
it knows: if the sound feels late, open **Preferences → Audio** and raise **Output delay (ms)**
while a song plays, until the playhead and the lights match what you hear (often 150 to 250 ms
with Bluetooth). It is kept on this computer, not in the show.

## The Camera Lane

The **camera lane** moves the visualizer's camera while the timeline plays, to show a client or a
band what the show will look like. It holds **shots**: each keeps a view of the stage from its
start to its end. The space between two shots is the camera's move from one to the next; two shots
that touch make a cut.

**In the demo show,** twelve shots follow the sections: the camera cuts into the ring for the
Build, and to a low front view for the Drop.

### Adding Shots

1. Aim the camera in the 3D view: orbit, pan and zoom.
2. Put the playhead where the shot starts.
3. Click the camera lane's **+**, or double-click the lane where the shot should start.

A new shot lasts 4 bars, or up to the next one. With the playhead inside a shot, **+** cuts it
there and the new view takes the rest: a quick way to cut a scene into angles.

Shots are numbered along the lane, each in its own colour. Move, trim, nudge, duplicate and delete
them [as clips](#editing-clips), together with clips if you select both. They don't make the
timeline longer: it still stops at its last clip or song.

### Following the Lane

The camera button in the lane's head is **Follow**. While it is lit, the 3D view takes the lane's
shots as the playhead moves, playing or not. Moving the camera by hand turns it off, so you can
look around while the show plays; click it to go back to the shots. Adding a shot turns it on
again. The camera follows in Timeline mode only.

### The Shot Panel

Click a shot to open it in the clip panel.

| Widget | What it holds |
| --- | --- |
| **Shot** | Its **Name**. **Drift**, a slow movement while it holds: **Push in**, **Pull out**, **Orbit left**, **Orbit right** or **Still**, and its **Amount** by the end of the shot (% of the distance, or degrees). **Lens °**, how wide it sees: 20 to 90 |
| **View** | Where the **Camera** stands and the point it **Looks at**, in metres (**X**, **Y**, **Height**, as fixtures). **Set from view** takes the view on screen; the eye shows the shot without playing |
| **Move in** | How the camera moves into the shot from the one before: the same types and curve as a scene's [fade](/programming/scenes). It has no effect on the first shot or after a cut |

After a press on the eye, the 3D view follows what you type, until you move the camera.

While a shot is selected and the timeline is stopped, the 3D view draws the camera's path, with
the shots' numbers and colours. The selected shot and the moves next to it stand out. Orbit away to
see it from outside.

## The Tempo Lane

The **tempo lane**, just under the ruler, sets the show's tempo along the timeline, so one
timeline can hold songs at different speeds. It works as an automation lane: **tempo points**,
each a tempo at a beat, joined by a line on a BPM scale.

- Between two points the tempo **ramps** along the line, so the show speeds up or slows down
  smoothly.
- Two points on the same beat make a **jump**: the tempo changes at once on that beat.
- Before the first point and after the last, their tempo holds.
- With no points, the lane draws a dashed line and the timeline plays at the show's own BPM.

Clips stay on their bars whatever the tempo: a faster tempo plays the same bars in less time.

| To | Do |
| --- | --- |
| Add a point | Double-click the lane: the point goes on the beat and at the tempo under the pointer. Or click the lane's **+** to type its bar, beat and BPM (at the playhead, with the tempo there) |
| Make a jump | Add a point on a beat that already has one |
| Move a point | Drag it: along the beats, and up or down for its tempo. It stays between its neighbours |
| Type a point's tempo | Double-click it, then change its **Bar**, **Beat** or **BPM** |
| Delete a point | Right-click it, or click it and press <kbd>Delete</kbd> |
| Give the lane more room | Drag the bottom border of its head; double-click the border to give it back its height |

Each change to a point is one **Undo** step, and marks the show unsaved. The lane's head counts
its points and gives its scale, which fits the points after each change (**7 points · 94–134
BPM**).

While the timeline plays, the show's tempo follows the line under the playhead. The toolbar's
**BPM** field shows that tempo and is locked, and **Tap Tempo** is greyed out: stop the timeline
to set the tempo by hand. Stopping gives the show back its own BPM, the one it is saved with.

## Playing the Timeline

The timeline plays from the toolbar's transport ([The clock](/programming/playback#the-clock)):

| Control | What it does |
| --- | --- |
| **Play** (toolbar), or <kbd>Space</kbd> | Plays from the playhead, which becomes the start marker |
| **Stop** (toolbar), or <kbd>Space</kbd> while it plays | Stops, and puts the playhead back at the start marker. Pressed again, back to the start |
| **Pause** (toolbar), or <kbd>Shift</kbd>+<kbd>Space</kbd> | Holds the timeline, the music and the stage where they are; again to go on |
| The ruler | Click it, or drag the playhead's diamond, to move the playhead, also while it plays |
| The ruler's corner | Where the playhead is, in bars (**28.1.1**: bar, beat, sixteenth) and as a timecode (**00:00:54:00**: hours, minutes, seconds, frames at 30 a second), counted through the tempo lane |

While it plays, each lane plays the clip under the playhead, at once (the chase's **Quantize**
doesn't wait), from the point the playhead is in it. Moving the playhead into the middle of a clip
shows the look the clip has there straight away, without fading in from its start, and its chase
goes on from there. Between clips, a lane plays nothing: leaving a clip stops its chase and hands
back what it held.

The timeline runs on the show's clock, at the tempo lane's tempo, or the show's BPM when the lane
is empty ([Timing](/concepts/timing)). **Play** starts the clock if it is paused. At the end of
its last clip (or song) the timeline stops and its playhead goes back to the start marker. Past
the end, the lanes are shaded. Stopping the timeline stops only the timeline: cues and chases you
play by hand go on.

While the timeline plays, the view turns the page as the playhead runs off its right side. Scroll
away to look ahead, and the view stays where you put it until the playhead is back in view.

### Playing Over the Timeline

Cues and chases you play by hand, in Program or from the console, share the stage with the
timeline as they do with anything else ([What plays together](/concepts/timing#what-plays-together)):
the timeline goes on underneath, and a clip that starts after your press takes back what it plays.
A clip's chase you stop by hand stays stopped until the playhead enters another clip or you move
the playhead.

To start the timeline from the console, bind a button to **Show › Timeline**: a press plays it
from its playhead, the next one stops it, and its light is green while it plays
([The Console](/interface/console)).
