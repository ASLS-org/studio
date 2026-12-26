# The Timeline

The **Timeline** arranges your show ahead of time: each group's chases placed along time, on that
group's lane, so the whole show plays the same way every time you press **Play**. Use it for a
show that follows a known track or running order; use [sections](/programming/playback#sections)
and the [console](/interface/console) when you run the show by hand, and play over the timeline
when you need both. Switch to it from the mode rail, or with <kbd>Alt</kbd>+<kbd>2</kbd>
([Modes](/getting-started/interface#modes)).

A show has one timeline, saved with it. **In the demo show,** the timeline plays the demo's
sections one after the other, slowing for the Breakdown and speeding up into the Drop: switch to
Timeline and press **Play**.

<TimelineLanes />

## Lanes and Clips

The Timeline shows the visualizer on the right and, on the left, the [tempo lane](#the-tempo-lane)
under a ruler counting bars, then one **lane** per group, in the group pool's order. A lane's head shows the group's colour, its name,
how many clips it has, and a **+** button to add one.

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
| Move clips | Drag a clip's body along its lane: every selected clip moves with it, on the beat. Clips stop against their neighbours, never cover them, and stay on their own group's lane |
| Nudge clips | <kbd>←</kbd> <kbd>→</kbd> move the selected clips a beat, a bar with <kbd>Shift</kbd>, when they all have room |
| Lengthen or shorten a clip | Drag its right edge |
| Trim its start | Drag its left edge: its end stays, and its chase starts further in |
| Duplicate | <kbd>Ctrl</kbd>+<kbd>D</kbd>: a copy of each selected clip right after it, replacing what it covers |
| Delete | Right-click a clip, or press <kbd>Delete</kbd> for the selected clips |
| Zoom | Drag up or down on the ruler, or <kbd>Ctrl</kbd> and the mouse wheel; double-click the ruler to reset |

Each of these is one **Undo** step, and marks the show unsaved.

## The Clip Panel

The panel below the lanes shows the chase of the clip you clicked last, with its settings and its
Sequence, as Program's chase view does ([Chases](/programming/chases)): edit its items there, and
every clip of that chase follows. With no clip selected, the panel says so. Drag its top border to
give it more or less room.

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
to set the tempo by hand. **Stop** gives the show back its own BPM, the one it is saved with.

## Playing the Timeline

| Control | What it does |
| --- | --- |
| **Play** (header) | Plays from the playhead; lit while the timeline plays. Pressed again, it stops where the playhead is |
| **Stop** (header) | Stops, and puts the playhead back at the start |
| The ruler | Click it, or drag the playhead's diamond, to move the playhead, also while it plays |
| The ruler's corner | Where the playhead is, in bars (**28.1.1**: bar, beat, sixteenth) and as a timecode (**00:00:54:00**: hours, minutes, seconds, frames at 30 a second), counted through the tempo lane |

While it plays, each lane plays the clip under the playhead, at once (the chase's **Quantize**
doesn't wait), from the point the playhead is in it. Moving the playhead into the middle of a clip
shows the look the clip has there straight away, without fading in from its start, and its chase
goes on from there. Between clips, a lane plays nothing: leaving a clip stops its chase and hands
back what it held.

The timeline runs on the show's clock, at the tempo lane's tempo, or the show's BPM when the lane
is empty ([Timing](/concepts/timing)). **Play** starts the clock if it is paused; pausing the show (the toolbar, or <kbd>Space</kbd>) holds the timeline and
the stage where they are, and playing it again goes on from there. At the end of its last clip the
timeline stops and its playhead goes back to the start. Past the end, the lanes are shaded.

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
