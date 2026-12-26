# chases Specification

## Purpose
Defines how chases play: when a chase that is started actually begins, and which of its settings
the show keeps.

## Requirements

### Requirement: Quantize
A chase SHALL begin on the next boundary of its **Quantize** value at the show's BPM, in 4/4:
**1/8** every half beat, **1/4** every beat, **1/2** every 2 beats, **1/1** every bar (4 beats).
With **None** it SHALL begin at once. Boundaries SHALL be counted from the start of the show
clock.

#### Scenario: Quarter
- **GIVEN** a chase on **1/4** at 120 BPM (one beat = 500 ms)
- **WHEN** it is started 1.2 s after the clock started
- **THEN** it begins at 1.5 s

#### Scenario: Bar
- **GIVEN** a chase on **1/1** at 120 BPM (one bar = 2 s)
- **WHEN** it is started 1.2 s after the clock started
- **THEN** it begins at 2 s, on the next bar

### Requirement: Quantize is saved
A chase's **Quantize** SHALL be saved with the show. A chase saved without one SHALL load on
**1/1**.

#### Scenario: Reload
- **GIVEN** a chase set to **1/4**
- **WHEN** the show is saved and opened again
- **THEN** the chase is still on **1/4**

#### Scenario: Older show
- **GIVEN** a show saved before this change
- **WHEN** it is opened
- **THEN** its chases are on **1/1** and the show is not marked unsaved

### Requirement: Chase items start and end their cues

When the chase's playhead enters an item, the item's cue SHALL start with its own Fade In, from
the item's start. The cue's Fade Out SHALL end at the item's end. The item's length SHALL set how
long the cue plays, never its fade times. When an item is shorter than its cue's Fade In and Fade
Out together, both SHALL shrink in proportion to fit it. In a Loop chase, an item that reaches the
chase's end and an item of the same cue starting at bar 0 SHALL play as one across the loop: the
cue SHALL keep playing without a new start, without the end item's Fade Out and the start item's
Fade In, an effect's time running on. The chase's first pass SHALL fade its start items in as
usual.

#### Scenario: Stretching an item

- **WHEN** an item holding a scene with a 1-bar Fade In is stretched from 2 to 8 bars
- **THEN** the scene still reaches its values 1 bar after the item starts, and holds them longer

#### Scenario: Effect in a chase

- **WHEN** a chase plays an item holding a Layer effect with a 1-bar Fade In and Fade Out
- **THEN** the effect fades in over the item's first bar and fades out over its last bar

#### Scenario: A One Shot chase ends

- **WHEN** a One Shot chase reaches its end while an item's cue is fading out
- **THEN** that cue reaches the end of its Fade Out before the chase stops

#### Scenario: Short item

- **WHEN** an item 1 bar long holds a scene with a 1-bar Fade In and a 1-bar Fade Out
- **THEN** the scene fades in over the first half bar and out over the second

#### Scenario: A whole-loop item holds

- **GIVEN** a 4-bar Loop chase whose only item, a dimmer scene at 70 with a 4-bar Fade In and an
  8-bar Fade Out, spans the whole chase
- **WHEN** the chase plays for three loops
- **THEN** the level rises to 70 over the first loop and stays at 70 through the next two

#### Scenario: An override stays on top

- **GIVEN** a 1-bar Loop chase holding a white Colour scene over the whole loop
- **WHEN** a red Layer Colour scene is started on the same fixtures and the chase loops twice
- **THEN** the fixtures stay red until the red scene is released, then go back to white

#### Scenario: Steps still take over

- **GIVEN** a blue Layer Colour scene playing
- **WHEN** a 1-bar Loop chase stepping white then red Colour scenes each half bar is started on the
  same fixtures
- **THEN** its steps take Colour from blue, one after the other

#### Scenario: Steps don't take over from a later press

- **GIVEN** a 1-bar Loop chase stepping white then red Colour scenes each half bar
- **WHEN** a blue Layer Colour scene is started on the same fixtures
- **THEN** the fixtures stay blue through the chase's next steps until the blue scene is released,
  then follow the chase (a chase's steps rank with its press: see playback, The last press wins)

### Requirement: Cues fade in chases as they do on their own

In a chase, every cue SHALL fade, scenes and effects in either Mode. A cue SHALL fade in from what the
fixtures show when its item begins (the live value of the cue it covers, else the channel's
value), and its Fade Out SHALL blend back into what it hands its families to, else let them rest.

#### Scenario: Absolute effect

- **WHEN** a chase plays an item holding a Replace (formerly Absolute) effect with a 1-bar Fade In
- **THEN** the effect fades in over the item's first bar

### Requirement: Chase item fade preview

A chase item SHALL draw its cue's Fade In curve over the Fade In time from the item's start, a flat
line while the cue holds, and its Fade Out curve over the Fade Out time up to the item's end,
shrunk as playback shrinks them. An item whose cue's fade times are 0 SHALL draw a flat line over
the whole item. An edge where an item continues across a Loop chase's loop SHALL draw flat.

#### Scenario: Preview follows the fade times

- **WHEN** an item 4 bars long holds a scene with a 1-bar Fade In and a 2-bar Fade Out
- **THEN** the item draws the Fade In curve over its first bar, a flat line over the second, and
  the Fade Out curve over its last 2 bars

#### Scenario: Whole-loop item

- **WHEN** a Loop chase's only item spans the whole chase
- **THEN** the item draws a flat line from start to end

### Requirement: Chase items take families

When the playhead enters an item, its cue SHALL take its families in the chase's group, in its own
Mode (see playback), ranked by the chase's press: after the chase's earlier items, before anything
pressed after the chase. An item that ends with its cue faded out SHALL hand its families back; one
that ends without a Fade Out SHALL keep them until another cue takes them, the chase stops or its
cue's row's stop button is clicked. An item a later Replace item of the same chase turns off SHALL
stay off until the playhead enters another item of its cue. Cues pressed after the chase SHALL
cover its items without turning them off.

#### Scenario: Steps replace each other

- **WHEN** a chase plays a red then a blue Replace Colour scene, back to back
- **THEN** the fixtures turn blue as the second item starts and only the blue row shows playing

#### Scenario: Overlapping steps

- **WHEN** a red Replace Colour scene's item spans bars 1 and 2, and a blue one's starts at bar 2
- **THEN** the fixtures turn blue at bar 2 and stay blue: red doesn't come back before its next item

#### Scenario: Stopping the chase

- **WHEN** a chase whose current Layer item holds Colour over a playing colour effect is stopped
- **THEN** Colour goes back to the effect

#### Scenario: Covered, not cut

- **WHEN** a Replace Colour scene is played by hand over a chase's Colour item
- **THEN** the item keeps playing underneath, its cue's row striped, and comes back when the scene
  stops

### Requirement: The timeline groups lanes by family

The chase timeline SHALL group its lanes under the cue pool's family heads, in the same order
(Intensity, Colour, Position, Beam), each lane head showing its cue as the cue pool's row
does (picture, type, name, value line). A click on a family's
head SHALL fold or unfold its lanes. **Fold Cues** SHALL also hide the families with no items.

#### Scenario: Demo chase

- **WHEN** a chase of the demo group is opened
- **THEN** each cue's lane sits under its family's head: Cue 6 and Cue 8's under Colour

#### Scenario: Folding a family

- **WHEN** the Colour head is clicked
- **THEN** the Colour lanes hide and the head stays, with who holds Colour; a second click shows
  them again

### Requirement: Chase items show their cue

An item SHALL show its cue's picture and name over its fade preview, tinted with its family's
colour (Intensity gold, Colour pink, Position blue, Beam green), as its curve, its family's head,
the bars saying who holds the family and an edge of its lane's head are, so families read apart.

#### Scenario: A colour item

- **WHEN** a red Colour scene has an item in a chase
- **THEN** the item shows red and "Red" over its fade curve, tinted pink as the Colour head, while
  an Intensity effect's item is tinted gold

### Requirement: The timeline shows who holds each family

Each family head of the timeline SHALL draw, along the time, the cue holding that family at each
moment, with its picture and name, by the playback rules (Mode, start order), from the chase's items
alone. An item's stretch where other items hold all of its families SHALL be striped; the stretch
after a Replace item turns it off SHALL be dimmed. Resting the pointer on an item SHALL say its
Mode, and what covers or turns it off, from when.

#### Scenario: A Layer item over a scene

- **WHEN** a Colour scene's item spans bars 1 to 4 and a Layer colour effect's item spans bar 2
- **THEN** the Colour head draws the scene, then the effect over bar 2, then the scene again, and the
  scene's item is striped over bar 2

#### Scenario: A Replace item

- **WHEN** a red Replace Colour scene's item spans bars 1 and 2, and a blue one's starts at bar 2
- **THEN** the red item is dimmed from bar 2, and the Colour head draws red then blue

### Requirement: Chases of a group play together

Starting a chase SHALL NOT stop the group's other chases: they play together, each fixture's
family going to the one pressed last (see playback). From its start (its Quantize come) until it
stops, a chase SHALL hold every family its Replace lanes play, on the fixtures those lanes reach,
between its steps too: there, those families rest or keep as for a chase alone, and a chase
pressed before it never shows through. A cue SHALL play apart in each chase that plays it. A chase
SHALL stop by itself when it starts or later, once chases pressed after it hold every family it
holds on every fixture it holds it: a chase started over another with the same families and
fixtures takes over on its Quantize and the first one stops. A chase of Layer lanes only holds
nothing and plays until stopped. A chase covered by cues played by hand SHALL NOT stop: it is what
they hand back to. Stopping a chase SHALL NOT stop its cues played by hand. A Master row's start
SHALL still stop the other chases of each group it starts (see master).

#### Scenario: A colour chase over a movement chase
- **GIVEN** a chase of Ring playing Position items
- **WHEN** the operator starts a chase of Ring playing Colour items
- **THEN** both play: the heads move as the first one says, in the second one's colours

#### Scenario: One cue in two chases
- **GIVEN** a chase of Ring playing Intensity, Colour and Position (cue Twist) over the bar
- **WHEN** the operator starts a chase of Ring playing Twist in two short steps
- **THEN** the first chase keeps Intensity and Colour, Position follows the second one's steps and
  stays at rest between them (the first one's Twist never shows), and stopping the second one
  gives Position back to the first

#### Scenario: Switching between two looks
- **GIVEN** a chase of Ring playing Intensity and Colour items
- **WHEN** the operator starts another chase of Ring playing Intensity and Colour items (Replace)
- **THEN** the second one takes over on its Quantize and the first one stops by itself

#### Scenario: A chase on part of the group
- **GIVEN** a chase of Live playing Intensity on the washes
- **WHEN** a chase of Live playing Intensity on the blinders only starts
- **THEN** both play, each on its own fixtures, and neither stops

### Requirement: A chase can start partway through
A chase started at a position (by a timeline's clip) SHALL begin at once, without waiting for its
Quantize, with its playhead at that position: each lane SHALL play the item under it from the
item's time there, its fades already that far along, and the items before it SHALL NOT play. A
chase so started SHALL loop when asked to, whatever its trigger style, and SHALL follow a new
position given while it plays (a jump) the same way.

#### Scenario: Started at bar 3
- **GIVEN** an 8-bar chase whose item from bar 2 to bar 6 holds a scene with a 1-bar Fade In
- **WHEN** it is started at bar 3
- **THEN** the scene shows at full at once, and the chase's playhead runs on from bar 3

#### Scenario: Jump back
- **GIVEN** a chase started partway through, playing at bar 6
- **WHEN** it is given bar 2
- **THEN** the item at bar 6 ends, and the item under bar 2 plays from its time there

### Requirement: The chase editor's Sequence
The chase editor's panel holding its lanes and items SHALL be titled **Sequence**, so that
**Timeline** names only the mode and its arrangement. It SHALL be drawn by the same timeline
component as the Timeline mode's arrangement (ruler, zoom, playhead, lane heads), and SHALL work
as before: double-click a lane to add an item, drag to move, drag its right edge to resize,
stopping at neighbours, right-click to delete, drag the ruler to zoom, double-click it to reset.

#### Scenario: Opening a chase
- **WHEN** the operator opens a chase in Program
- **THEN** the panel under its settings is titled Sequence

#### Scenario: Same gestures
- **GIVEN** a chase open in Program
- **WHEN** the operator double-clicks a lane at bar 2, drags the new item right and right-clicks it
- **THEN** the item is added at bar 2, moves without covering its neighbours, and is deleted
