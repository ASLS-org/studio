# master Specification

## Purpose
The masters on the group pool: a dimmer knob, Isolate and Blackout per group, and the grand
master with its Blackout (DBO) on the master column. They scale the levels that are sent (dimmers,
else colour), without changing what cues and the programmer hold.

## Requirements

### Requirement: A group's dimmer knob scales its playback

A group's dimmer knob (DMX 0–255, full by default) SHALL scale the Intensity that the group's cues
and chases send, by knob ÷ 255: on every fixture where the group's cue shows, and while it fades
over or into another cue. It SHALL NOT scale another group's cues on the same fixtures, the
programmer, or parked channels.

#### Scenario: Half a group

- **GIVEN** a scene setting a fixture's Dimmer to 200, playing in group A
- **WHEN** the operator turns group A's knob to 128
- **THEN** the Dimmer sent is 100, and 200 again when the knob is back at 255

#### Scenario: Another group on the same fixture

- **GIVEN** a fixture in groups A and B, its Intensity shown by a cue of group B, group A's knob
  at 0
- **THEN** the fixture's Dimmer is sent as group B's cue sets it

#### Scenario: The programmer is not a group's

- **GIVEN** a fixture's Dimmer at 180 in the programmer, the knob of every group holding it at 0
- **THEN** the Dimmer sent is 180

### Requirement: Masters scale levels only

Every master SHALL scale level channels only (a dimmer, a brightness): shutter and strobe channels,
also in the Intensity family, SHALL be sent as they are. A fine level channel SHALL be scaled with
its coarse channel as one 16-bit value.

#### Scenario: A shutter is not a level

- **GIVEN** a scene setting a fixture's shutter to Open (20) and its Dimmer to 255, its group's
  knob at 128
- **THEN** the shutter is sent at 20 and the Dimmer at 128

### Requirement: Group Blackout

A group's **Blackout** SHALL send its playback Intensity at 0 at once, whatever its knob, while it
is on; turned off, the group SHALL come back at once at its knob's level. The knob SHALL keep its
position.

#### Scenario: Cutting a group

- **GIVEN** group A playing a scene at 255 with its knob at 255
- **WHEN** the operator turns group A's Blackout on, then off
- **THEN** its fixtures' Dimmers are sent at 0 on the next tick, then at 255 on the next tick

### Requirement: Isolate

While one or more groups are isolated, only the isolated groups' playback Intensity SHALL be sent;
every other group's playback Intensity SHALL be sent at 0. The programmer and parked channels SHALL
still be sent. Turning the last Isolate off SHALL bring every group back at once.

#### Scenario: One group alone

- **GIVEN** groups A and B playing on different fixtures
- **WHEN** the operator isolates group A
- **THEN** group B's fixtures are sent dark, group A's unchanged

#### Scenario: Two groups isolated

- **GIVEN** groups A, B and C playing on different fixtures, A and B isolated
- **THEN** A and B are sent as they play, C dark

### Requirement: The grand master scales everything sent

The master column's knob (the grand master, DMX 0–255, full by default) SHALL scale every Intensity
value sent, by knob ÷ 255, after the group knobs: the groups' playback and the programmer. Parked
channels SHALL ignore it.

#### Scenario: Grand master at half

- **GIVEN** a group's scene sending a Dimmer at 200 with its group knob at 255
- **WHEN** the operator turns the grand master to 128
- **THEN** the Dimmer sent is 100

#### Scenario: Grand master and a group knob

- **GIVEN** a scene setting a Dimmer to 255, its group knob at 128, the grand master at 128
- **THEN** the Dimmer sent is 64

### Requirement: DBO

The master column's **Blackout** (DBO) SHALL send every Intensity value at 0 at once while it is
on, the programmer included, without moving the grand master; turned off, the output SHALL come
back at once at the grand master's level. Parked channels SHALL ignore it. The master column SHALL
show no **Isolate**.

#### Scenario: A hazer through DBO

- **GIVEN** a hazer's output channel parked at 76 and a group playing at full
- **WHEN** the operator turns DBO on
- **THEN** every Dimmer is sent at 0 and the hazer at 76

### Requirement: Fixtures without a dimmer

On a fixture with no level channel (an RGB PAR), the masters SHALL scale its additive colour
channels (red, green, blue, white, amber, UV, lime…) the same way; subtractive (cyan, magenta,
yellow) and colour temperature channels SHALL be sent as they are. The group level that applies is
that of the group whose cue shows the colour.

#### Scenario: An RGB PAR

- **GIVEN** an RGB PAR without a dimmer showing red 255 from a group's Colour scene
- **WHEN** the operator turns that group's knob to 128
- **THEN** red is sent at 128

### Requirement: Activity dots

Each group's five activity dots SHALL light from the bottom: in its colour up to the highest level
its playback sends after the masters, and in a faint tint of it up to the highest level its cues
ask for (any level lights the first dot). The master column's dots SHALL do the same for the whole
rig. Hovering a dot SHALL read "Output <percent>%". The dots SHALL follow playback, and the masters
at once even while the show is paused.

#### Scenario: A dimmed group

- **GIVEN** group A's scene sending its dimmers at 255: five bright dots
- **WHEN** the operator turns group A's knob to 40
- **THEN** one dot is bright and four are faint, and it reads "Output 16%"

#### Scenario: An idle group

- **GIVEN** group B with nothing playing
- **THEN** none of its dots is lit

### Requirement: A held-back column says why

While a column's output is held back by something other than its knob (its Blackout, another
group isolated, DBO), its knob's arc SHALL turn grey and hovering the knob SHALL say why
("Held back by its Blackout", "Held back: another group is isolated", "Held back by DBO").

#### Scenario: Another group isolated

- **GIVEN** group A playing, group B isolated
- **THEN** group A's knob is grey, its dots faint, and its tooltip reads "Held back: another group
  is isolated"

### Requirement: Double-click puts a knob back to full

A double-click on a group's knob or the grand master SHALL set it to full (255).

#### Scenario: Back to full

- **GIVEN** group A's knob at 40
- **WHEN** the operator double-clicks it
- **THEN** it is at full and group A's dots are bright again

### Requirement: Masters are not saved

The group knobs, Isolate, Blackout, the grand master and DBO SHALL NOT be saved with the show and
SHALL NOT mark it unsaved. A show SHALL open with every knob at full and Isolate, Blackout and DBO
off, including an older showfile that saved them, and whatever the masters were in the show open
before.

#### Scenario: Moving a knob during a show

- **GIVEN** a saved show
- **WHEN** the operator turns a group's knob and turns DBO on and off
- **THEN** the show stays saved (no `*`)

#### Scenario: Opening a show

- **GIVEN** an older showfile that saved a group with its knob at 0 and Blackout on
- **WHEN** it opens
- **THEN** that group plays at full

#### Scenario: Opening a show after DBO

- **GIVEN** DBO on and the grand master at 40
- **WHEN** the operator opens another show
- **THEN** it plays with the grand master at full and DBO off

### Requirement: Master rows start and stop
A section's button (a Master row's) SHALL start the chase on that row in every group, as one press
(see playback: the last press wins), and a second click SHALL stop them at once. A row started while another row
plays SHALL take over group by group: each group's playing chase SHALL keep playing until that
group's chase on the new row begins (after its Quantize), and a group with no chase on the new row
SHALL keep playing until the first of the new row's chases begins, then stop, unless its empty cell
is set to keep (see Sections stop or keep a group without a chase). When every chase of the row has
ended on its own, the row SHALL no longer be playing: its button SHALL go dark, and the next click
SHALL start the row again. Starting a row SHALL NOT release cues played by hand: it takes over the
families its chases play, and Release gives the rest back.

#### Scenario: Restart after the chases end
- **GIVEN** a Master row whose chases are One Shot
- **WHEN** the row is started, its chases end, and the operator clicks the row's button
- **THEN** the row's chases start again, and its button lights

#### Scenario: Next section on the bar
- **GIVEN** row 1 playing in every group, its chases on Quantize **1/1** at 120 BPM
- **WHEN** the operator clicks row 2 half a bar before the next bar
- **THEN** row 1's chases keep playing until the bar, and row 2's chases begin on it while row 1's
  stop

#### Scenario: A group with nothing on the new row
- **GIVEN** row 1 playing in groups A and B, and only group A has a chase on row 2
- **WHEN** the operator clicks row 2
- **THEN** group B's chase stops when group A's row 2 chase begins, not at the click

### Requirement: Release

Each group's column in the group pool SHALL have a **Release** button, and the master column a
**Release all** button. Release SHALL turn off, with their Fade Out, every cue of its group played
by hand (its play button, a console button, a target), handing their families back to the group's
chase, else letting them rest; Release all SHALL do so in every group. Neither SHALL stop chases,
Master rows or a held flash, be an undo step, or mark the show unsaved.

#### Scenario: Back to the programmed show
- **GIVEN** a chase of Ring playing, covered by two cues of Ring played by hand
- **WHEN** the operator clicks Ring's Release
- **THEN** both cues fade out and Ring shows the chase again, still running where it had got to

### Requirement: The group pool shows what waits

A chase cell, and a Master row's cell, SHALL show its chase playing as before, and, while it is
pressed but not begun (its Quantize, or the show paused), its stop button blinking on and off. A
Master row's cell SHALL blink while all its playing chases wait.

#### Scenario: A chase waiting for the bar
- **GIVEN** a chase on Quantize **1/1** at 60 BPM
- **WHEN** the operator starts it from its cell mid-bar
- **THEN** its stop button blinks until the bar, then shows steady while the chase plays

### Requirement: Sections are named and coloured
The group pool's master column SHALL be titled **Sections**, each row a section showing a colour
mark and its name before its play button and number. An unnamed section SHALL read "Section" and
its number. Every section SHALL have a colour: the palette's, in row order, until one is picked;
a section moved keeps its colour. Once named, its colour SHALL be its row's chases' (see grouping:
A group's colour and its chases). A click (or a right-click) on a section's name SHALL open a **Section** popup with its
**Name** and **Colour** (a colour of the palette), applied with OK as one undo step that
marks the show unsaved; Cancel, or closing it, SHALL change nothing.

#### Scenario: Naming the chorus
- **WHEN** the operator clicks section 3, types "Chorus" as its Name and clicks OK
- **THEN** the row reads Chorus, Undo brings back "Section 3", and the show is marked unsaved

### Requirement: GO and Back
The master column SHALL show **◀** (Back) and **GO** in its free Isolate place. GO SHALL start the
first section after the one playing, else after the last one started, else the first, skipping
rows without a chase in any group; Back the last one before. Each SHALL be a section's press
(each chase on its own Quantize). Past the last section GO SHALL be dimmed and do nothing; before
the first, Back. Neither SHALL be an undo step or mark the show unsaved.

#### Scenario: Running the show
- **GIVEN** sections 0, 1 and 3 hold chases, and section 1 plays
- **WHEN** the operator clicks GO, then GO again
- **THEN** section 3 starts on its chases' Quantize, and the second GO does nothing, GO dimmed

### Requirement: Sections stop or keep a group without a chase
An empty cell of a group on a section SHALL say what the group does when the section starts:
**stop** (the default; its stop square) or **keep** (it plays on; a dashed square). A right-click
on the empty cell SHALL switch it, as one undo step marking the show unsaved; a click on its square
SHALL still stop the group's chases at once.

#### Scenario: Blinders keep through the bridge
- **GIVEN** the Blinders have no chase on section Bridge, their cell set to keep, and their chase
  of section Chorus playing
- **WHEN** the operator starts Bridge
- **THEN** the Blinders' chase plays on while the other groups hand over

### Requirement: Reordering sections
A section SHALL be reordered as a list's row: its number shows a grip while the pointer is on the
section, with a hand cursor; dragged by it (a closed hand until the drop, wherever the pointer
goes), the section follows the pointer and the sections it passes slide aside;
dropped, it takes that place and the sections between shift by one, with their names, colours,
kept cells and, in every group, their chases. It SHALL be one undo step ("Move Section"), and a
playing section SHALL keep playing at its new place.

#### Scenario: Moving the bridge
- **WHEN** the operator drags section 6 by its grip to section 4's place
- **THEN** it becomes section 4, sections 4 and 5 become 5 and 6, and each group's chases move
  with their sections
