# playback Specification

## Purpose
Defines how cues share the stage while they play: channel families, each fixture following the
last press that reaches it, blending layers and fades, Replace and Layer, handing families back,
resting and keeping, flashes, and blind programming.

## Requirements

### Requirement: Channel families

Every channel SHALL belong to one family, from its fixture attribute: **Intensity** (dimmer,
shutter, strobe), **Colour** (colour mixing, colour wheels, colour temperature), **Position** (pan,
tilt) or **Beam** (zoom, focus, gobos, prisms, iris, frost, blades). Other channels (speeds,
control, fog) SHALL belong to none and follow the cue started last; every cue's editor SHALL offer
them, whatever its family. A cue uses the families of the channels it sets.

#### Scenario: Families of channels

- **WHEN** a fixture has Dimmer, Pan, Tilt, Green, Zoom and Pan/Tilt Speed channels
- **THEN** they are Intensity, Position, Position, Colour, Beam and no family

#### Scenario: A speed in a position cue

- **WHEN** a Position scene is opened
- **THEN** its editor offers Pan, Tilt and Pan/Tilt Speed, and no colour channel

### Requirement: A cue's family

Each cue SHALL set one family: Intensity, Colour, Position or Beam, set by the cue pool column it is
added to and saved with the show; looks combining families are built with chases. Cue Settings
SHALL offer every family while the cue sets nothing, else only its own; changing it moves the cue to
that column.

#### Scenario: An empty cue's family

- **WHEN** a cue that sets nothing yet is selected
- **THEN** its Family field offers the four families; once it sets a channel, only its own

### Requirement: Older cues are split per family

A cue loaded without a family, or saved as a Look (several families), SHALL be split into one cue
per family it sets, in family order, each with its name, settings and only that family's channels;
the first SHALL keep its id and the channels of no family. A cue setting no family SHALL become an
Intensity cue. Each chase lane of a split cue SHALL be copied for each part, with the same items.
Loading SHALL NOT mark the show unsaved.

#### Scenario: Older show

- **WHEN** a showfile saved before this change holds a scene setting only colour channels and an
  effect moving dimmer and pan, played by a chase
- **THEN** the scene is in the Colour column, the effect is an Intensity effect and a Position effect
  of the same name, each with its lane in the chase holding the same items, and the show is not
  marked unsaved

### Requirement: Replace turns off what it takes over

A cue SHALL turn off by itself once, on every fixture it reaches, each family it uses is held by a
**Replace** cue pressed after it, when those have faded in. A cue still showing on a fixture SHALL
keep playing. A turned-off cue SHALL NOT come back when the Replace cues stop. A chase's item SHALL
only be turned off by the chase's own later items (see chases); cues pressed by hand cover it.

#### Scenario: Second effect over the first

- **WHEN** an effect plays, and a Replace effect using all of its families on all of its fixtures
  starts
- **THEN** the first effect's row shows it off, and stopping the second one doesn't bring it back

#### Scenario: Replace on part of the fixtures
- **GIVEN** Dim lighting the whole Live group
- **WHEN** a Replace Intensity cue reaching the blinders only plays
- **THEN** Dim keeps playing on the washes and its row shows it playing

### Requirement: Layer gives back what it covers

A cue in **Layer** mode SHALL play over the cues it takes families from without turning them off.
When it stops, each family SHALL go back to the cue it covered.

#### Scenario: Pan effect over a position scene

- **WHEN** a Position scene holds pan 128, a Layer pan effect plays over it, and the effect is
  stopped
- **THEN** pan goes back to 128 and the scene's row showed it playing throughout

### Requirement: Turning a cue off hands its families back

Turning a cue off SHALL hand each family it holds on each fixture to the newest cue still playing
there that uses it, else let it rest, over the turned-off cue's Fade Out (at once with none).
Deleting a playing cue and stopping a chase SHALL hand back the same way.

#### Scenario: Colour scene turned off

- **WHEN** a Layer Colour scene with a 1-bar Fade Out, playing over a colour effect, is turned off
- **THEN** over 1 bar the fixtures blend back into the effect's moving colour

### Requirement: Shared fixtures across groups

When cues of different groups hold the same family on a fixture, the fixture SHALL follow the one
pressed last (a chase's items with their chase's press). Each cue SHALL keep the family on its
other fixtures.

#### Scenario: A group inside another

- **WHEN** group All plays a red Colour scene, then group Left, holding half of All's fixtures,
  starts a blue Colour scene
- **THEN** Left's fixtures turn blue and the others stay red

### Requirement: Families rest

A family no cue holds on a fixture SHALL rest. Intensity SHALL go back to its fixture's start
values (see fixtures: 0 unless the fixture's file or GDTF home value gives another); values set
by hand never become the rest. Colour, Position and Beam SHALL keep the values on stage when the
last cue holding them stops, whatever they were at that moment (an effect's last frame, the mix a
scene's Fade In had reached), until another cue takes them.

#### Scenario: Last effects stopped

- **WHEN** the only cues on a fixture, an Intensity effect and a Position effect, are stopped
- **THEN** its Dimmer goes to 0 and its pan and tilt stay where they were

#### Scenario: Stopped while fading in

- **WHEN** a Colour scene with no Fade Out is turned off halfway through its Fade In, nothing else
  holding Colour
- **THEN** the fixtures keep the colour reached at that moment, and NOW reads "kept:" and the scene

#### Scenario: A hand-set level is not the rest

- **GIVEN** a Dimmer set to 128 by hand, then cleared, nothing playing
- **WHEN** an Intensity scene at 255 plays, then stops
- **THEN** the Dimmer goes back to 0, not 128

#### Scenario: A shutter rests open

- **GIVEN** a blinder whose Strobe channel defaults to 32 (open), lit by an Intensity scene that
  sets it to 48
- **WHEN** the scene stops
- **THEN** its Dimmer goes back to 0 and its Strobe channel to 32

#### Scenario: A loaded or recorded level is not the rest

- **GIVEN** a show opened with a scene that set a Dimmer to 200, or a scene just recorded at 255,
  nothing playing
- **WHEN** an Intensity scene plays on that fixture, then stops
- **THEN** the Dimmer goes back to 0

### Requirement: Colour and position move whole

A cue holding Colour on a fixture SHALL set all of its colour channels, those it doesn't set at 0,
so the colour shown is exactly the cue's. A cue holding Position SHALL set Pan and Tilt together;
the one it doesn't set SHALL keep its value.

#### Scenario: Green and blue over red

- **WHEN** an effect driving Green and Blue takes Colour from a scene setting Red at 255
- **THEN** Red is 0 while the effect holds Colour

### Requirement: Flashes

A Temporary cue SHALL take its families while it is held down, whatever its mode, and on release
SHALL hand them back to the cues it covered. It SHALL never turn another cue off. A flash SHALL
fade in and out with the cue's own Fade In and Fade Out, whatever the Fade master and Snap.

#### Scenario: White flash

- **WHEN** a colour effect plays and a Temporary white Colour scene is held down over it, then released
- **THEN** the fixtures are white while it is held, then follow the effect again, whose row
  showed it playing throughout

#### Scenario: A blinder hit

- **GIVEN** a Temporary scene with no Fade In and a Fade Out of 1 bar, the Fade master at 2 bars
  and Snap held
- **WHEN** it is held down, then released
- **THEN** its look comes in at once and decays over 1 bar after the release

### Requirement: New cues replace

A new cue, scene or effect, SHALL be in **Replace** mode, so it turns off the cue of its family it
takes over; **Layer** SHALL stay settable in Cue Settings. A cue SHALL keep the mode it was saved
with.

#### Scenario: New effect over a scene

- **WHEN** a Position scene plays, and a new Position effect is added and started
- **THEN** the effect takes Position and the scene turns off

### Requirement: Programming is blind

Clicking a cue's row, or selecting it with the keys, SHALL open it and SHALL NOT change the stage.
Editing a cue that isn't playing SHALL NOT change the stage; a playing cue's edits SHALL show as they
are made. Its play button SHALL play and stop it with its fades.

#### Scenario: Editing blind

- **WHEN** a scene that isn't playing is clicked and its colour changed
- **THEN** the stage doesn't change, and its row shows the new colour

#### Scenario: Playing from the row

- **WHEN** a scene's play button is clicked
- **THEN** it plays with its Fade In, its row shows it playing, and NOW names it

### Requirement: Cue Settings explain sharing

Cue Settings SHALL show, in two columns, the cue's **Family** and its **Mode** (Replace or Layer,
saved as before: Absolute is Replace, Relative is Layer), each with a hint when the pointer rests on
it. Cues SHALL have no priority: among the cues holding a family, the one pressed last wins, and a
priority saved by an older show SHALL be ignored.

#### Scenario: Older cue's mode

- **WHEN** a cue saved as Relative is selected
- **THEN** its Mode shows Layer

### Requirement: The programmer holds what is set by hand

Values set in the universe view (channel faders and values, channel presets, the colour picker,
pan/tilt) SHALL go into the programmer, which SHALL win over every cue on those channels, in every
group, whatever plays, pauses or stops, until it is cleared. Channels it doesn't hold SHALL follow
playback. The programmer SHALL NOT be saved with the show, SHALL NOT mark the show unsaved, and
SHALL be empty after a show is opened.

#### Scenario: Taking a light during a cue

- **GIVEN** an Intensity scene at 255 playing on a fixture
- **WHEN** the operator sets its Dimmer fader to 60
- **THEN** the output carries 60, and keeps 60 on the next ticks while the scene plays

#### Scenario: Other channels keep playing

- **GIVEN** a Colour effect playing on a fixture whose Dimmer is in the programmer
- **THEN** its colour channels keep following the effect

### Requirement: Clear empties the programmer

**Clear** SHALL empty the programmer at once: the toolbar's **CLEAR** and Ctrl+Shift+C for every
fixture, the channels widget header's **Clear programmer** for the selected fixtures, and a
channel menu's **Clear** for that channel on the selected fixtures. The toolbar's CLEAR SHALL show
how many fixtures hold hand-set values and be greyed when there are none. Each cleared channel
SHALL show at once what playback gives it: the cue holding its family, else its rest.

#### Scenario: Clear during a cue

- **GIVEN** a Dimmer held at 60 in the programmer while an Intensity scene at 255 plays
- **WHEN** the operator presses Ctrl+Shift+C
- **THEN** the output carries 255 on the next tick

#### Scenario: The toolbar's CLEAR

- **GIVEN** three fixtures holding hand-set values
- **THEN** the toolbar reads CLEAR 3
- **WHEN** the operator presses it
- **THEN** every fixture follows playback again and CLEAR is greyed

#### Scenario: Clear the selected fixtures

- **GIVEN** two fixtures in the programmer, one of them selected
- **WHEN** the operator presses **Clear programmer** in the channels widget's header
- **THEN** the selected fixture follows playback again, the other keeps its programmer values

#### Scenario: Clear one channel

- **GIVEN** a selected fixture with its Dimmer and Red in the programmer
- **WHEN** the operator picks **Clear** in the Dimmer's menu
- **THEN** the Dimmer follows playback again and Red stays in the programmer

### Requirement: Park locks a channel

A parked channel SHALL output its parked value whatever plays, above the programmer, the grand
master and blackout, until **Unpark**. **Clear** SHALL NOT unpark it. Parked channels SHALL be saved with the show (per fixture, channel and value) and
parked again when it opens; Park and Unpark SHALL mark the show unsaved. Older showfiles have no
parked channels.

#### Scenario: Hazer through a cue

- **GIVEN** a hazer channel parked at 76
- **WHEN** an Intensity scene setting it to 255 plays, then the operator presses Clear
- **THEN** the output keeps 76

#### Scenario: Saved

- **GIVEN** a parked channel, the show saved
- **WHEN** Studio reloads
- **THEN** the channel is parked at the same value

### Requirement: A channel shows where its value comes from

In the channels widget, each channel's menu box and fader fill SHALL show what drives it: violet
for the programmer, red for parked (fader and value locked), blue for playback (a cue, or the
value a cue left); at rest, the default look. Hovering the box or fader SHALL name the source
("Programmer", "Parked at 76", "Colour cue: Red", "Kept from: Red", "Rest"). Faders and values
SHALL show the value sent.

#### Scenario: A cue's value

- **GIVEN** a Colour scene named Red holding a fixture's colour
- **WHEN** the operator hovers its Red fader
- **THEN** the fader is blue and its tooltip reads "Colour cue: Red"

#### Scenario: A programmer value

- **WHEN** the operator moves a fixture's Dimmer fader
- **THEN** the fader and the Dimmer's menu box turn violet and the tooltip reads "Programmer"

#### Scenario: At rest

- **GIVEN** nothing playing and nothing held on a fixture
- **THEN** its faders and menu boxes keep the default look and the tooltips read "Rest"

### Requirement: The channels widget header acts on the selection

In the universe view, the channels widget's header SHALL hold, right after its title,
**Clear programmer** (clears the selected fixtures) and **Unpark** (frees every parked channel of
the selected fixtures). Each SHALL be disabled while the selection has nothing for it to act on.

#### Scenario: Nothing held

- **GIVEN** selected fixtures with no programmer values and no parked channels
- **THEN** **Clear programmer** and **Unpark** are disabled

#### Scenario: Unpark the selection

- **GIVEN** two selected fixtures, each with a parked channel
- **WHEN** the operator presses **Unpark** in the header
- **THEN** both channels follow the programmer or playback again and **Unpark** is disabled

### Requirement: Held fixtures are marked

Fixtures with programmer values SHALL read "· prog", and fixtures with parked channels "· parked",
after their address in the fixture pool rows. Patch bay rows SHALL show the address only.

#### Scenario: Holding two fixtures

- **WHEN** the operator sets the Dimmer of two selected fixtures
- **THEN** both fixture pool rows read "· prog" and their patch bay rows show their address only

### Requirement: 16-bit channels play their fine byte

A playing scene SHALL send a 16-bit channel's coarse and fine values together: the output SHALL
carry both bytes as the scene sets them, and a fade SHALL blend them as one 16-bit value.

#### Scenario: A 16-bit dimmer

- **GIVEN** a scene setting a 16-bit dimmer to 200 (coarse) and 128 (fine), no fade
- **WHEN** it plays
- **THEN** the output carries 200 and 128

#### Scenario: Fading a 16-bit dimmer

- **GIVEN** that scene with a Fade In, the dimmer at 0
- **WHEN** it plays and is halfway through its Fade In (linear)
- **THEN** the output carries 100 and 64 (200.5 × 0.5 as one value)

### Requirement: Spread opens from the widget it spreads
Pan/Tilt and the colour picker SHALL have **SPREAD** in their header, before ADD, opening the
Position or Colour spread. A channel's menu in the channels widget SHALL offer **Spread…**,
opening the spread of that channel. Each SHALL act on the fixtures selected in the panel in
view, in the order they were picked, and SHALL be greyed (or, in the menu, absent) while fewer
than 2 are selected. Spread SHALL be offered in the universe view and in the scene editor.

#### Scenario: Greyed with one fixture
- **GIVEN** one fixture selected
- **THEN** SPREAD is greyed in Pan/Tilt and the colour picker, and no channel menu offers Spread…

#### Scenario: A channel's menu
- **GIVEN** five fixtures selected in the universe view
- **WHEN** the operator opens the Dimmer's menu and picks Spread…
- **THEN** the Dimmer spread opens

### Requirement: Spread is live and can be cancelled
While a spread popup is open, each change SHALL show at once. In the universe view the values
SHALL be hand-set values in the programmer; in the scene editor they SHALL go into the scene being
edited, unlinking that family's preset. **Apply** SHALL keep them, in the scene editor as one undo
step. **Cancel**, Escape and the close icon SHALL put back what the fixtures (or the scene) had
before the popup opened.

#### Scenario: Cancel on stage
- **GIVEN** three fixtures following a scene, and the colour spread open
- **WHEN** the operator changes a stop, then presses Cancel
- **THEN** the fixtures follow the scene again, and nothing is left in the programmer

#### Scenario: Apply into a scene
- **GIVEN** a Colour scene open in the scene editor, three of its fixtures selected
- **WHEN** the operator spreads red to blue and presses Apply
- **THEN** the scene holds red, purple and blue for them, and one Undo puts back what it held

### Requirement: Channel spread
A channel's spread SHALL spread that channel from **From** to **To** (DMX 0–255). With **Line**,
the first fixture SHALL get From, the last To, the others evenly spaced. With **From centre**, the
middle SHALL get From and both ends To, mirrored.

#### Scenario: A line of dimmers
- **GIVEN** five fixtures selected, From 0, To 200, Line
- **THEN** they get 0, 50, 100, 150 and 200, in the order they were picked

#### Scenario: From the centre
- **GIVEN** five fixtures selected, From 0, To 200, From centre
- **THEN** they get 200, 100, 0, 100 and 200

### Requirement: Colour spread
The colour spread SHALL spread a gradient of two or more colour stops. **Over** SHALL spread it
across fixtures (each fixture one colour) or across cells (every cell of every fixture, in order).
**Line** or **From centre** (mirrored) SHALL apply as for a channel.

#### Scenario: A colour gradient
- **GIVEN** three fixtures selected, stops red and blue, Line
- **THEN** they get red, purple (128, 0, 128) and blue

#### Scenario: Three stops
- **GIVEN** five fixtures, stops red at the start, green in the middle, blue at the end
- **THEN** the first is red, the middle one green, the last blue

#### Scenario: Over cells
- **GIVEN** two pixel bars of 12 cells selected, Over: Cells, stops red and blue
- **THEN** the 24 cells run from red to blue, the first bar's first cell red, the second bar's
  last cell blue

### Requirement: Colour stops on a bar
The gradient SHALL show on a bar of fixed width, whatever the number of fixtures, with a mark for
each fixture or cell. A click on the bar SHALL add a stop there. A stop SHALL be dragged along the
bar. The selected stop SHALL take a colour typed or picked, or one of the show's colour presets,
and SHALL be removed with its bin while more than two remain.

#### Scenario: A preset as a stop
- **GIVEN** the colour preset "Deep blue", and the last stop selected
- **WHEN** the operator picks "Deep blue" for it
- **THEN** the last fixture turns deep blue

#### Scenario: Add a stop
- **GIVEN** stops red and blue
- **WHEN** the operator clicks the middle of the bar
- **THEN** a third stop appears there, purple, and the fixtures don't change

### Requirement: Position spread along a path
The position spread SHALL aim each fixture's beam at a spot spread evenly, in the order picked,
along a path of points on the stage: **Point** (every beam on the first point), **Line** (straight
from point to point) or **Curve** (a smooth curve through the points). A fixture that can't reach
its spot SHALL keep the position it had and show in red on the map.

#### Scenario: A line on the floor
- **GIVEN** three hung fixtures, Line, points A (−2, 0) and B (2, 0)
- **THEN** their beams land at (−2, 0), (0, 0) and (2, 0)

#### Scenario: Focus on one point
- **WHEN** the operator picks Point
- **THEN** every beam lands on the first point, and the other points' rows, Width and Turn are
  greyed

#### Scenario: A curve
- **GIVEN** five fixtures, Curve through A (−3, −1), B (3, −1) and C (−2.25, 1.2)
- **THEN** the first beam lands on A and the last on C, the others spaced evenly along the curve
  between them, through B

### Requirement: The path is drawn on a stage map
The position spread SHALL show the stage from above (**Top**, back at the top), from the audience
(**Front**) or from the side (**Side**), with each fixture (numbered in selection order, its pan
and tilt in degrees on hover), where its beam goes, and the path. The view choice and the zoom
(**−**, **+**, **Fit**) SHALL float on the map. A click on an empty spot SHALL add a point, a point
SHALL be dragged, a drag on an empty spot SHALL move the view, and the wheel SHALL zoom.

#### Scenario: Add a point
- **GIVEN** a Line from A to B
- **WHEN** the operator clicks an empty spot of the map
- **THEN** a point C appears there and the path goes on to it

#### Scenario: Off the floor
- **WHEN** the operator drags a point up in the Front view
- **THEN** its Z grows and the beams aim above the floor

### Requirement: The path's points are a list
The points SHALL be a list, each row with **X**, **Y** and **Z** fields in metres (updated as the
point is dragged), a drag handle to reorder, and a bin while more than one point remains. The
whole path SHALL be moved with **Centre** X, Y and Z, widened or narrowed around its centre with
**Width** (%), and turned about the vertical with **Turn** (°). A point edited by hand SHALL keep
the path where it is shown.

#### Scenario: Widen the fan
- **GIVEN** a Line from (−3, −1) to (3, −1) over five fixtures
- **WHEN** the operator sets Width to 150 %
- **THEN** the beams land from (−4.5, −1) to (4.5, −1)

#### Scenario: Reorder
- **GIVEN** a Line through A, B and C
- **WHEN** the operator drags C's row to the top
- **THEN** the path runs C, A, B and the first beam lands on C

#### Scenario: Type a point
- **WHEN** the operator types −3 in the first point's X
- **THEN** the first beam lands at X −3

### Requirement: Separate-step channels snap during fades
During any fade (a cue's Fade In or Fade Out, a chase item's fades, a Replace cue taking over, a
family handed back), the system SHALL make channels whose values are separate steps jump instead
of fading: wheels and their rotation, prism, shutter and strobe modes, colour macros, effects,
control channels, and channels mixing separate ranges. A cue fading in SHALL set them at the
start of its fade; a cue fading out SHALL keep its values on them until it has faded out.

#### Scenario: Colour wheel during a fade in
- **GIVEN** a Sharpy at Open on its colour wheel (DMX 2), and a Colour scene setting Red (DMX 10)
  with a Fade In of 2 bars
- **WHEN** the scene plays and the fade is halfway
- **THEN** the colour wheel already sends 10, never a value between 2 and 10

#### Scenario: Colour kept while fading out
- **GIVEN** a scene setting a Sharpy's dimmer at 255 and its wheel at Red, with a Fade Out of
  2 bars, over a scene at Open
- **WHEN** the scene is turned off and its fade out is halfway
- **THEN** the dimmer is fading and the wheel still sends Red
- **WHEN** the fade out ends
- **THEN** the wheel sends Open

### Requirement: Continuous channels keep fading
The system SHALL keep fading intensity, colour mixing, colour temperature, pan, tilt, zoom, focus,
frost, iris and blade channels along the fade's curve, and SHALL fade a dimmer channel even when
part of its range strobes.

#### Scenario: Shutter and movement in the same fade
- **GIVEN** a cue with a Linear Fade In of 4 bars that sets a moving head's shutter from Open to a
  strobe and its pan from 0° to 90°
- **WHEN** the fade is a quarter through
- **THEN** the shutter sends the strobe value and the pan is about a quarter of the way

### Requirement: The last press wins

Among the cues holding a family, the one **pressed** last SHALL win. A press is the operator's
action: playing a cue (its play button, a console button, a target), holding a Temporary cue, or
starting a chase or a Master row. A chase or Master row SHALL count as pressed once, when it is
pressed, even when it begins later on its Quantize: every item of it SHALL take its families with
that press, so a loop or a later item never takes over from something pressed after it. Within a
chase, its items SHALL follow each other as they start.

#### Scenario: An override stays through the loop
- **GIVEN** a Loop chase in group Ring playing a red Colour item at bar 1 of each loop
- **WHEN** the operator plays a blue Colour scene of Ring by hand, and the chase loops
- **THEN** Ring stays blue: the red item doesn't take Colour back

#### Scenario: A chase pressed after a cue
- **GIVEN** a blue Colour scene of Ring playing, started by hand
- **WHEN** the operator starts a chase of Ring whose items play Colour
- **THEN** its Colour items take Colour over, and the blue scene turns off once they have faded
  in (it is Replace)

#### Scenario: Pressed, not begun
- **GIVEN** a chase on Quantize **1/1**, pressed half a bar before the next bar
- **WHEN** the operator plays a Colour scene by hand before that bar
- **THEN** the scene keeps Colour when the chase begins on the bar

### Requirement: Letting go reveals what's underneath

A chase covered by cues pressed after it SHALL keep running underneath: its items SHALL keep
playing, holding nothing on stage, and a cue pressed by hand SHALL NOT turn a chase's item off.
When the covering cues stop, each family SHALL go back to the chase's item playing at that moment,
where it has got to, blending over the stopped cue's Fade Out.

#### Scenario: Back to the chase mid-item
- **GIVEN** a chase of Ring whose 4-bar red Colour item plays, covered by a blue Colour scene
  pressed by hand
- **WHEN** the operator stops the blue scene at bar 2 of the item
- **THEN** Ring blends back to red over the scene's Fade Out, and the item goes on to its end

### Requirement: The Fade master times cues toggled by hand
The show SHALL have a Fade master (steps **Cue**, 0, ¼, ½, 1, 2, 4 bars; at **Cue** when a show
opens; never saved). Off **Cue**, its time SHALL replace the Fade In of a cue toggled from the
console or a target when it starts, and its Fade Out when it is stopped or released; a running
fade keeps its time, curves stay the cue's. The cue pool's play buttons, held hits (unless their
console key follows the Fade master), chase items, chases and sections SHALL keep their own
fades. While it isn't at **Cue**, the toolbar SHALL show
it next to the BPM, lit, in every mode; a click there SHALL put it back at **Cue**.

#### Scenario: Faster than programmed
- **GIVEN** scene Blue with a Fade In of 2 bars and the Fade master at ½ bar
- **WHEN** Blue is played from its key
- **THEN** Blue fades in over ½ bar along its own Fade In curve

#### Scenario: At Cue
- **GIVEN** the Fade master at Cue
- **WHEN** scene Blue (Fade In 2 bars) is played
- **THEN** Blue fades in over 2 bars

#### Scenario: Moved during a fade
- **GIVEN** the Fade master at 4 bars and scene Blue fading in from its key
- **WHEN** the master is turned to 0 halfway through the fade
- **THEN** Blue's fade carries on to the end of its 4 bars; the next cue played snaps

#### Scenario: Timed when let go
- **GIVEN** scene Blue (Fade Out 2 bars) started with the master at Cue
- **WHEN** the master is set to 1 bar and Blue is stopped from its key
- **THEN** Blue fades out over 1 bar

#### Scenario: Release
- **GIVEN** the Fade master at 1 bar and cues of Ring played from the console
- **WHEN** Ring's Release is pressed
- **THEN** each of those cues fades out over 1 bar

#### Scenario: Chases keep their fades
- **GIVEN** the Fade master at 0 and a chase whose items fade in over 1 bar
- **WHEN** the chase plays, or its section is started with GO
- **THEN** its items fade in over 1 bar, as programmed

#### Scenario: Not saved
- **WHEN** the operator sets the Fade master to 2 bars
- **THEN** the show isn't marked unsaved, and the show opens with it at Cue after a reload

#### Scenario: The cue pool keeps its fades
- **GIVEN** the Fade master at ½ bar
- **WHEN** scene Blue (Fade In 2 bars) is played from its play button in the cue pool
- **THEN** Blue fades in over 2 bars

#### Scenario: Shown in the toolbar
- **GIVEN** the Fade master at ½ bar, in Program mode
- **WHEN** the operator looks at the toolbar
- **THEN** it shows "FADE ½ BAR" lit next to the BPM, and a click on it puts the master at Cue
  and hides it

### Requirement: Snap
While Snap is held, the Fade master SHALL act as 0, whatever its step: cues toggled, stopped or
released from the console or a target meanwhile SHALL snap, and so SHALL hits held on a key that
follows the Fade master; other hits held down and the cue pool keep their own fades. Letting Snap go SHALL put the master's step back. Snap SHALL NOT change a fade
already running.

#### Scenario: Snap over 2 bars
- **GIVEN** the Fade master at 2 bars
- **WHEN** the operator holds Snap, plays scene Blue, then lets Snap go and plays scene Red
- **THEN** Blue comes in at once and Red fades in over 2 bars

### Requirement: Fades start where the stage is
Whenever what a channel fades from or to changes (a fade reversed, a cue stopped or released
mid-fade, a cue taking over or handing back mid-fade, a look under a fading-out cue coming back),
the channel's fade SHALL continue from the value on stage at that moment, with no jump, and SHALL
still end on the value it fades to. Snap channels (wheels, prisms, shutters, macros) keep
switching at once.

#### Scenario: Stopped halfway through its fade-in
- **GIVEN** a blue wash and a Layer Colour scene Red (Fade In and Fade Out 1 bar) played over it
- **WHEN** Red is stopped halfway through its fade-in
- **THEN** the wash's red channel goes no higher than it was at the stop

#### Scenario: Pressed again while fading out
- **GIVEN** Red fading out halfway
- **WHEN** Red is pressed again
- **THEN** the wash fades back to red from the colour it shows, without a jump

#### Scenario: Back and forth
- **WHEN** the operator presses Red, Cold and Red again on the same wash, each before the last
  fade ends
- **THEN** no channel of the wash moves more in one frame than its fade allows

#### Scenario: A cue that doesn't reach the wash, let go
- **GIVEN** Dim on the whole Live group, then Blinder Swell (blinders only) pressed in Live
- **WHEN** Blinder Swell is let go (Fade Out 2 bars)
- **THEN** the washes never left Dim's level

#### Scenario: A look comes back under a fading-out cue
- **GIVEN** a cue fading out to rest on a wash
- **WHEN** a look under it comes back mid-fade
- **THEN** the fade-out goes on to that look from the stage, without a cut at its end

### Requirement: Each fixture follows the last press that reaches it
A cue SHALL take each family it uses only on the fixtures it reaches. On each fixture, each
family SHALL follow the cues reaching it there, the one pressed last on top. A cue SHALL NOT
change a fixture it doesn't reach, whatever its group plays.

#### Scenario: Two colours on different fixtures
- **WHEN** a Colour scene sets fixtures 1 to 8 red, then a Colour scene setting fixtures 9 to 16
  blue starts in the same group
- **THEN** fixtures 9 to 16 turn blue and fixtures 1 to 8 stay red

#### Scenario: A blinders-only cue over the whole group
- **GIVEN** Dim lighting every fixture of the Live group
- **WHEN** Blinder Swell, reaching the blinders only, is pressed, then let go
- **THEN** the washes stay at Dim's level throughout, and the blinders swell and fade back to Dim

#### Scenario: Colour and position together
- **WHEN** a Position effect moves the group, and a Colour scene starts
- **THEN** the fixtures take the scene's colour while the effect keeps moving them

### Requirement: Every layer blends
On each fixture and family, the cues reaching it SHALL be blended every tick from rest upward,
oldest press first: each cue SHALL bring the value toward its own by its own fade's level (fading
in, held, or fading out). A cue under another SHALL keep fading as its own fade says, and an
effect under a cue SHALL keep moving. Nothing SHALL jump when cues start, stop or reverse, except
snap channels (wheels, prisms, shutters, macros), which take the value of the highest cue still
showing.

#### Scenario: A hit over a swell that is stopped
- **GIVEN** Blinder Swell fading in, and Blinder Hit held over it
- **WHEN** Swell is stopped, then the hit let go
- **THEN** the blinders fade from the hit down to what is left of Swell's fade-out, not to Swell at
  full

#### Scenario: Three cues fading at once
- **WHEN** Red, Cold and Blue (Layer, 1-bar fades) are pressed on a wash a quarter bar apart
- **THEN** the wash's colour moves smoothly to Blue, each frame no further than the fades allow

### Requirement: Interrupted fades take proportional time
A cue stopped before its fade-in ends SHALL fade out from where it got to in the same share of its
Fade Out (the Fade master's time when it applies), along the part of its Fade Out curve below that
level. A cue pressed again while fading out SHALL fade back in over the share of its Fade In left
from that level, along the rest of its Fade In curve.

#### Scenario: A quick on and off
- **GIVEN** Blinder Swell (Fade In 4 bars, Fade Out 2 bars)
- **WHEN** it is stopped a tenth of the way into its fade-in
- **THEN** it fades out in about a tenth of 2 bars

#### Scenario: Pressed again on the way out
- **GIVEN** a cue faded fully in (Fade In 4 bars), then stopped and back down to 72%
- **WHEN** it is pressed again
- **THEN** it reaches full in about 28% of 4 bars

### Requirement: A tempo change carries playback on
When the tempo changes while cues and chases play (a tempo lane's jump or ramp, the BPM field,
Tap, a console BPM control), everything playing SHALL go on from where it is at the new tempo,
without a jump: a chase from the bar its playhead is at, an effect from its phase, a fade from
the level it reached, a waiting Quantize at the next boundary of the new tempo. What is left of
each SHALL then run at the new tempo.

#### Scenario: A chase across a tempo change
- **GIVEN** a 4-bar chase playing at 120 BPM, its playhead at bar 2
- **WHEN** the tempo changes to 60 BPM
- **THEN** the playhead goes on from bar 2, and reaches bar 3 four seconds later

#### Scenario: An effect keeps its phase
- **GIVEN** a 1-bar dimmer wave halfway through its cycle at 120 BPM
- **WHEN** the tempo changes to 140 BPM
- **THEN** the wave goes on from halfway, and its cycles last 1 bar at 140 BPM from there

#### Scenario: A fade in progress
- **GIVEN** a scene fading in over 2 bars, halfway at 120 BPM
- **WHEN** the tempo changes to 60 BPM
- **THEN** the fade goes on from halfway, and ends 4 seconds later
