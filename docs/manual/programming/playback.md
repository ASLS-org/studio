# Playing a Show

Once your cues and chases are programmed, you play the show from the **Group Pool** and the
**Toolbar**: start and stop cues, chases and whole rows of chases, at the tempo you set.

## The Clock

Everything runs on one clock, shown in the toolbar:

| Control | Description |
| --- | --- |
| **BPM** | The tempo, in beats per minute. Cue and chase durations are in bars of 4 beats, so they follow it. Locked while the timeline plays its [tempo lane](/programming/timelines#the-tempo-lane) |
| **Play**, **Pause**, **Stop** and the state (**playing**, **paused**, **stopped**) | **Play** plays the [timeline](/programming/timelines#playing-the-timeline) from its playhead; **Stop** stops it, back where it started (cues and chases you play by hand go on); <kbd>Space</kbd> does one or the other. **Pause**, or <kbd>Shift</kbd>+<kbd>Space</kbd>, freezes the whole show where it is, and again goes on. The state says which: **stopped** while the timeline doesn't play, even with cues playing |
| **Tap Tempo** | Click it on the beat a few times to set the BPM from your taps. Greyed out while the tempo lane sets the tempo |

Pausing is how you freeze a moving look to check it, or hold the rig during a speech, without
losing your place in a chase: paused, cues, chases, the timeline and its music hold where they
are, output keeps running, your lights keep their current values, and a fader you move is sent
right away. How bars, BPM and quantize fit together:
[Timing and playback](/concepts/timing).

## Cues

In a group's **Cue Pool** ([Scenes](/programming/scenes#the-cue-pool) describes it), click a
cue's **play** button to start it, and again to turn it off; hold it for a **Temporary** cue
([Cue settings](/programming/scenes#cue-settings)). A click on the row itself only opens the cue
([Programming blind](/programming/scenes#programming-blind)). A playing cue's row fills with its
progress. A scene stays on once faded in. A **One Shot** effect stops by itself at the end of its
**Duration** (fading out first in **Layer**); a **Loop** effect runs until you stop it.

On each fixture, a family shows the last cue pressed there. Each column's **NOW** says what the
stage shows of that family and where it comes from: a cue, a chase's item, a value kept from a
stopped cue, or rest. A striped row is on but covered: cues pressed after it hold its family on
every fixture it reaches, and it comes back when they stop (see
[What plays together](/concepts/timing#what-plays-together)).

In the preview, play *Warm wash* in Intensity and in Colour: the heads light up amber. Play
*Rainbow* in Colour: a **Replace** effect, it takes the colour and *Warm wash*'s colour turns off,
while its level stays. Play *Ballyhoo* in Position: the heads move. Stop it: they stay where it
left them, NOW reads "kept: Ballyhoo", and its row keeps its fill where it stopped.

Turning a cue off hands each fixture back to the newest cue still playing there, over its
**Fade out**; stopped midway through its fade-in, it fades out over the matching part of it. A family nobody holds rests: the dimmers go back to 0 (dark), while colour, aim and
beam stay put until another cue takes them. Values you set by hand never become the rest: they
are in the [programmer](#the-programmer) until you clear them.

<LivePreview preset="group-cuepool" />

## The Programmer

Whatever you set in the [universe view](/programming/patching#trying-a-fixture) (a fader, a
value, a range, the colour picker, pan and tilt) goes into the **programmer**. It wins over every
cue, in every group, playing or not: take a light by hand during a show, and it stays where you put
it while the cues carry on with everything else. The programmer isn't saved with the show.

In the universe view's **Channels** widget, each channel says where its value comes from: its box
and fader turn violet in the programmer, blue while a cue drives it (or holds the value a cue
left), and keep their usual look at rest. Hover the box or the fader to read the source:
*Programmer*, *Colour cue: Warm wash*, *Kept from: Ballyhoo*, *Rest*. In the **Fixture Pool**,
fixtures in the programmer read **· prog** after their address.

**Clear** gives the channels back to playback at once:

- **Clear programmer** in the Channels widget's header clears the selected fixtures;
- **Clear** in a channel's menu clears that channel on the selected fixtures;
- **CLEAR** in the toolbar (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd>) clears every fixture.
  It shows how many fixtures you set by hand (**CLEAR 3**) and is greyed when there are none.

Hand values never become the base cues come back to: with nothing playing, a cleared dimmer goes
back to 0. To keep a look, press **RECORD** in the toolbar
(<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>) to save it as a scene
([Recording from the stage](/programming/scenes#recording-from-the-stage)).

### Spreading Values

Spread sets each selected fixture to a different value, in the order you picked them: beams
fanning across the stage, a colour gradient along a row of pars, dimmers rising from one end to
the other. Each kind opens from the control it spreads, and needs at least 2 fixtures selected:

| Opens from | Spreads |
| --- | --- |
| **SPREAD** in [Pan/Tilt](/programming/patching#pan-tilt)'s header | Positions, along a path on the stage |
| **SPREAD** in the [Color Picker](/programming/patching#color-picker)'s header | Colours, along a gradient |
| **Spread…** in a channel's menu (its box under the value) | That channel, from one value to another |

Changes show as you make them. **Apply** keeps them, and **Cancel** (or <kbd>Escape</kbd>) puts
back what was there. In the universe view they are hand-set values: to keep the result in a scene,
press **RECORD** next. In the scene editor they go straight into the scene, and **Edit → Undo**
takes the whole spread back in one step.

**Position** aims the beams at a path on the stage. Each beam lands on its own spot, spaced evenly
along the path:

- **Point**: every beam lands on point A (a focus);
- **Line**: straight from point to point;
- **Curve**: a smooth curve through the points (three points make an arc).

The map shows the stage from above (**Top**), from the audience (**Front**) or from the side
(**Side**), picked at its top left, with each fixture, its number in the order you picked it, and
a line to where its beam lands. Hover a fixture to read its pan and tilt. A fixture that can't
reach its spot turns red and stays where it was.

| On the map | Does |
| --- | --- |
| Click an empty spot | Adds a point there |
| Drag a point | Moves it (in Front or Side, up and down too, for a wall or a cyc) |
| Drag an empty spot | Moves the view |
| Mouse wheel, **−**, **+** (top right) | Zoom. **Fit** shows everything again |

Under the map, the points are a list: each has **X**, **Y** and **Z** fields in metres, updated
as you drag, a grip to drag it up or down the path, and a bin. With **Point**, only A is used, so
the other rows are greyed. The whole path has **Centre** (moves it), **Width** (stretches it: at
200% the beams open twice as wide, like a console's fan) and **Turn** (rotates it).

**Colour** spreads a gradient. Click the bar to add a colour stop, drag a stop to move it, and
give the selected stop a colour or one of your [presets](/programming/palettes). The bin removes it
(a gradient keeps at least 2). **Over: Cells** spreads it across every cell of every fixture, so a
pixel bar shows the gradient inside itself.

**A channel** spreads from **From** to **To**: dimmers rising along a row, a zoom opening wider
towards the ends.

Colour and channels have a **Shape**: **Line** (from the first fixture to the last) or **From
centre** (the middle fixture gets the start, both ends the end).

### Parking a Channel

A parked channel stays at its value whatever happens: above the cues, above the programmer, and
**Clear** leaves it alone. Use it for a hazer's output, a fixture's fan, or a light that must stay
on. Open the channel's menu (its box under the value) and pick **Park at …** (the current value) at the top: the
channel locks at that value on every selected fixture, turns red, and its fader and value
no longer move. Pick **Unpark** in the same place to free it, or press **Unpark** in the Channels
widget's header to free every parked channel of the selected fixtures.

Parked channels are saved with the show, and the fixtures read **· parked** in the Fixture Pool.

## Chases

In the group pool, click a chase's play button to start it, and again to stop it. A chase starts on
its **Quantize** boundary (the next bar with **1/1**): until then its stop icon fades in and out.
The chase shows its progress while it plays.

A group's chases play together: start a colour chase while a movement chase runs and you get
both. A chase started over another with the same families takes over when it begins, and the
other one stops ([What plays together](/concepts/timing#what-plays-together)).

<LivePreview preset="chase-play" />

To stop every chase of a group, click the play button of an empty slot in that group's column.

The preview plays *Story* to its end: 16 s at 120 BPM, a new cue every 2 bars, then stops it.

## Sections

The **Sections** column on the right of the group pool plays a whole row: a row is a **section**
of your show, and its play button starts the chase on that row in every group at once (a second
click stops them). Put the chases that belong together on the same row (a verse look in row 1 of
every group, a chorus in row 2) to change the whole rig with one click.

With one group, a section does what the group's own play button does; it pays off with several
groups. Say *Heads* and *PARs* each have a verse chase in row 1 and a chorus in row 2: section 1
plays both verses together, section 2 both choruses, on the same bar.

Moving to the next section is seamless: the one playing keeps going until the new one's chases
begin (on their [Quantize](/programming/chases#chase-settings)), then each group hands over, as
when you start a chase in a group, and the other chases of each group it starts stop with it.
Clicking the section that is playing stops it at once. Cues you play over a section stay on top of
it until you stop them, or **Release** them.

| To | Do |
| --- | --- |
| Name a section, or change its colour | Click its name: the **Section** popup has its **Name** and **Colour**. An unnamed section reads "Section" and its number |
| Go to the next section, or back | **GO** and **◀** at the bottom of the Sections column: GO starts the next section holding chases (the first when none played), ◀ the one before. GO dims after the last section, ◀ before the first |
| Keep a group playing through a section | A group with no chase on a section stops when the section starts (its empty cell shows a small stop square). Right-click the empty cell to **keep** it playing instead (a dashed square); right-click again to stop it |
| Reorder sections | Hover a section: its number turns into a grip. Drag the grip, as a list's row: the section moves there, and the sections in between shift by one, with their chases in every group |

**Colours.** Every section has a colour (the palette's in row order until you pick one). Once a
section is named, the chases on its row take its colour, so the grid reads as your show's running
order. On rows whose section has no name, chases take their group's colour, so a group used as a
set of chases reads as its column. A chase given a colour of its own in its settings keeps it
either way (its **Color** reads **Automatic** otherwise).

<LivePreview preset="master-row" />

## Group Controls

Under each group's chases are its masters. They change what the group sends, never what its cues
hold, and they aren't saved: a show always opens with every knob at full and every button off.

| Control | What it does |
| --- | --- |
| **Dimmer** knob | Scales the group's playback: at half, every level its cues and chases send goes out at half. Other groups' cues on the same fixtures and your [programmer](#the-programmer) values aren't affected. Double-click it to put it back to full |
| **Isolate** | Only isolated groups' playback is sent: every other group goes dark. Isolate several groups to keep them all. Turn the last one off to bring everyone back |
| **Blackout** | Sends the group's playback dark at once, without moving its knob. Off, it comes back at once |
| **Release** | Turns off, with their fade out, the group's cues you played by hand (a flash you hold stays): the group goes back to its chases, still running where they had got to, else rests |
| Activity dots | Light from the bottom with the highest level the group sends: bright up to what goes out, faint up to what its cues ask for. A group playing at full with its knob at 40 % shows one bright dot and four faint. Hover them to read the level |

Masters only touch levels: a fixture's dimmer, or its red, green, blue, white and amber when it has
no dimmer (an RGB PAR). Shutters, strobes, colour wheels, CMY and positions go out as the cues set
them. [Parked](#parking-a-channel) channels ignore every master.

When something other than its own knob holds a group dark (its **Blackout**, another group
isolated, or **DBO**), its knob turns grey: hover it to read why.

### Grand Master and DBO

At the bottom of the **Sections** column:

- the **grand master** knob scales everything Studio sends, after the group knobs, your programmer
  values included: a group at half under a grand master at half goes out at a quarter;
- **Blackout** (DBO, "dead blackout") sends every level dark at once, without moving the grand
  master; only parked channels stay. Off, everything comes back at once;
- **Release** does every group's **Release** at once: the whole rig goes back to its chases.

The Sections column's dots show the whole rig. Double-click the grand master to put it back to full.

## Running a Show

A simple way to run a night:

1. Program one group per kind of light, and on each, one chase per song part (intro, verse,
   chorus…), on the same rows across groups.
2. Set the **BPM** from the music with **Tap Tempo** before the first song, and keep each chase's
   **Quantize** on **1/1**.
3. Name the sections after the parts, in order, and start each with **GO** a little before it
   begins: it lands on the next bar.
4. Keep a scene for the stops (a blackout, a warm wash for speeches) in each group's cue pool, to
   click by hand between songs.
5. To change a look faster or slower than programmed, set the console's **Fade master** before
   you press, or hold **Snap** for a cut: see
   [Timing changes live](/interface/console#timing-changes-live).
