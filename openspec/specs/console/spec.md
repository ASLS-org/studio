# console Specification

## Purpose

The show's console: pages of buttons, faders and knobs on a grid, each bound to a control target,
played at any time and laid out while unlocked, to run a show live from one surface.

## Requirements

### Requirement: Pages of widgets on a grid
Console mode SHALL show the console beside the visualizer. Its header SHALL show the pages as
tabs side by side (an icon and the name, the current one lit with an orange bottom edge, as the
mode rail's cells), and on its right **add page** (while unlocked) and the **lock** toggle. The
current page SHALL be a 14 px grid on the dark background, with a dot at each grid corner
(clearer while unlocked), on which widgets snap, with a small gap around each; widgets SHALL
never overlap. A page larger than the area SHALL scroll. A show SHALL always have at least one
page.

#### Scenario: Switch page
- **GIVEN** a console with pages Main and Sections
- **WHEN** the operator clicks the Sections tab
- **THEN** the grid shows Sections' widgets and the Sections tab is lit

### Requirement: Three kinds of widget
A widget SHALL be one of:
- a **Button** (84 px square when added), bound to a trigger or toggle target, in mode **As the
  cue** (the default: Hold for a Temporary cue, Toggle for anything else), **Toggle** (each press
  acts once; a Temporary cue playing is let go by the next press) or **Hold** (it acts while
  pressed and acts back when released);
- a **Fader** (84 by 252 px) or a **Knob** (168 px square), bound to a level target.
Each widget SHALL be a square-cornered tile showing, on one line each, where its target is
("Live › Colour") and its label, then a short line at the bottom (a level's value). A Fader's or
Knob's colour SHALL default to the target's group colour, else a neutral one (a Button has none:
its LED's colour is its state's); the label to the target's name
without its group. A button saved without a mode SHALL read As the cue.

#### Scenario: Hold
- **GIVEN** a Button in Hold mode bound to cue Strobe All
- **WHEN** the operator presses it and releases it
- **THEN** Strobe All plays while the button is pressed and stops at the release

#### Scenario: A Temporary cue on a new button
- **GIVEN** a Temporary cue Flash
- **WHEN** a Button is bound to it, its mode left As the cue, and the operator presses and
  releases it
- **THEN** Flash plays while the button is pressed and stops at the release

### Requirement: A Button is a keycap
A Button SHALL be a keycap in a hole, shaded as the knobs' and faders' caps, the same at any
size: a tiny preview of what it drives left of its label (a cue's picture, a chase's colour, else
an icon), an LED, and a legend at the bottom saying what it plays (**Scene**, **Effect**,
**Chase**, **Section**) and **Hold** in Hold mode (Hold alone where both don't fit). While its
target is live (a cue played by hand, a chase or section playing, a toggle on), and while held,
the keycap SHALL drop into its hole and its LED light green; a cue's chase items SHALL NOT light
its key. While a cue's play from the console fades in, its LED SHALL be amber, and while it fades
out (the key up), red, each lit by how far the fade has run in time (rising, then dimming), visibly
on from the press to the fade's end and never flashing full at the start. While its target is
started but waits to begin, the LED SHALL blink green; while its target is covered, the keycap
SHALL stay down with its top, text and picture dimmed and its LED dim, and hovering it SHALL name
what covers it. Every key SHALL use these colours, whatever its target.

#### Scenario: A cue's button lights while the cue plays
- **GIVEN** a Button bound to cue Halo of group Ring
- **WHEN** Halo is started from the cue pool
- **THEN** the button drops in and its LED lights green, and both come back when Halo stops

#### Scenario: A Master row waits for its Quantize
- **GIVEN** a Button bound to Master row 2, whose chases have a Quantize of one bar
- **WHEN** the operator presses it mid-bar while the show plays
- **THEN** the button drops in and its LED blinks until the bar ends, then stays lit while the
  row plays

#### Scenario: Legends
- **GIVEN** Buttons bound to a scene, an effect, a chase and a section
- **THEN** their legends read SCENE, EFFECT, CHASE and SECTION

#### Scenario: Covered
- **GIVEN** a Button bound to a Colour chase of Ring, playing
- **WHEN** a Colour scene of Ring is played from another button
- **THEN** the chase's button stays down, dimmed, its LED dim; it lights fully again when the scene
  stops

#### Scenario: A cue a chase plays
- **GIVEN** a Button bound to cue Halo, and a chase playing Halo's items
- **THEN** the button stays up and unlit; pressing it plays Halo by hand and lights it

#### Scenario: Let go midway
- **GIVEN** the Blinder Swell key (Hold, Fade In 4 bars, Fade Out 2 bars)
- **WHEN** the operator holds it for 1 bar, then lets go
- **THEN** its LED rises amber while held; once let go the key is up and its LED dims red along
  the fade-out, dark when Blinder Swell stops

### Requirement: Widgets drive their targets
Whether the console is locked or not, pressing a Button SHALL press its target (and, in Hold,
release it at the release), and a Fader or Knob SHALL set its target when dragged anywhere on it,
up and down (a fader by its track's height, a knob 160 px for its range), or with the wheel (not
a knob or fader moving in steps, such as the Fade master), as the target's own control would,
with mouse or touch. A Button's press SHALL do what its state shows: start it when off, cancel it
when waiting, stop it when on or covered. A Fader or Knob SHALL follow its target when the level
changes elsewhere. Playing widgets SHALL NOT mark the show unsaved or add undo steps.

#### Scenario: A fader and the group pool's knob
- **GIVEN** a Fader bound to Ring's knob, at full
- **WHEN** the operator drags it down half its track
- **THEN** Ring's knob in the group pool shows about 128, and moving that knob back to full moves
  the fader to the top

#### Scenario: Bring a covered key back
- **GIVEN** a key bound to Red Out, covered by Cold Out played over it in Layer
- **WHEN** the operator presses Red Out's key twice
- **THEN** the first press stops Red Out (its key goes up); the second plays it again on top, over
  its Fade In, and its key lights

### Requirement: Unlocked, the console is laid out
The console SHALL be unlocked unless the operator locks it with the **lock** toggle (lit and
named **locked**); the lock SHALL be kept on the device. While unlocked:
- under the pointer, each widget SHALL show a bar along its top edge that moves it on the grid
  (a click on the bar opens its settings), with a delete icon at its right end that
  deletes it, and a corner that resizes it on the grid; a widget SHALL never go onto another; a
  right click SHALL also open its settings;
- a widget's settings, and a new widget's, SHALL open in a popup (**Widget**, **New widget**) with
  its **Kind**, **Target**, **Mode** (Buttons: As the cue, Toggle or Hold), **Fades** (Buttons
  holding a cue), **Label** (its placeholder the target's name) and, for Faders and Knobs,
  **Colour** (the target's, a palette colour, or a custom one).
  The Target field SHALL show the target's path ("Ring › Cues · Colour › White") and open a
  **Choose target** popup: on the left All targets, Show (Clock, Masters, Master rows) and each
  group (Master, Chases, and Cues by family), only places holding targets the kind can drive; on
  the right that place's targets, searchable; a double-click or OK picks one. Nothing SHALL change
  until **OK** (**Create**); **Cancel**, Escape or closing SHALL drop the changes;
- the empty grid under the pointer SHALL show, in orange, where a new button would go, centred
  on the pointer; a double-click there SHALL open the popup for a new widget, placed at the free
  place nearest the double-click;
- a double-click on a tab SHALL rename its page (the name selected, so typing replaces it), and the
  current tab's delete icon SHALL delete its page after a confirmation (never the last page).
While locked, nothing SHALL move, be added or be opened. Every edit SHALL mark the show unsaved
and be one undo step, named after it (Add Widget, Edit Widget, Move Widget, Delete Page…).

#### Scenario: Add and bind a button
- **GIVEN** the console unlocked
- **WHEN** the operator double-clicks the empty grid, picks target "Halo" in Choose target and
  clicks Create
- **THEN** a Halo button sits where the double-click was, and Undo takes it away

#### Scenario: Cancel
- **GIVEN** a widget's popup open, its label changed
- **WHEN** the operator clicks Cancel
- **THEN** the widget is as it was and no undo step was added

#### Scenario: No overlap
- **GIVEN** two widgets
- **WHEN** the operator drags one by its top bar onto the other
- **THEN** it stays where it was

#### Scenario: Locked
- **GIVEN** the console locked
- **WHEN** the operator right-clicks a button, then presses it
- **THEN** nothing opens, and the button plays its cue

### Requirement: Unbound widgets
A widget whose target no longer resolves (its cue, chase or group deleted), or that has none yet,
SHALL stay in place with a dashed edge and the label "Unbound", and SHALL do nothing when pressed.
Undoing a delete SHALL bind it again.

#### Scenario: Delete a bound cue
- **GIVEN** a Button bound to cue Dim
- **WHEN** Dim is deleted
- **THEN** the button shows "Unbound" and pressing it does nothing; Undo brings Dim back and the
  button acts again

### Requirement: The Fade master on a knob or fader
A Knob or Fader bound to the Fade master SHALL move by its steps (Cue, 0, ¼, ½, 1, 2, 4 bars)
when dragged, never with the wheel, show the step's name in place of its value, and go back to
**Cue** on a double-click, locked or not. A Button bound to Snap SHALL hold it while pressed in
**As the cue** and **Hold**, and latch it in **Toggle**. The demo show's console page SHALL have a
Fade master knob and a Snap key.

#### Scenario: Turn and reset
- **GIVEN** a Knob bound to the Fade master, at Cue
- **WHEN** the operator drags it up two steps, then double-clicks it
- **THEN** it reads "¼ bar", then "Cue"

#### Scenario: The demo page
- **GIVEN** the demo show
- **WHEN** the operator opens Console mode
- **THEN** the page has a Fade master knob reading "Cue" and a Snap key

#### Scenario: Scrolling over it
- **GIVEN** the Fade master knob at Cue
- **WHEN** the operator scrolls the wheel over it
- **THEN** it stays at Cue

### Requirement: Hold keys keep their cue's fades
A Button in **Hold** mode bound to a cue SHALL play the cue when pressed and stop it when
released with the cue's own Fade In and Fade Out, whatever the Fade master and Snap, unless its
**Fades** setting is **Fade master**. A Button that holds a cue (mode **Hold**, or **As the cue**
on a Temporary cue) SHALL have that setting in its popup: **The cue's own** (the default; a new
widget and an older show's widgets have it) or **Fade master**, which times its press and its
release by the Fade master and Snap as a toggled key is; it SHALL be saved with the widget and be
one undo step with the popup's other changes; other widgets SHALL NOT show it. A Hold key SHALL be
momentary: a cue already playing when the key is pressed stays on after its release.

#### Scenario: Blinder Hit
- **GIVEN** the demo's Hold key Blinder Hit (no Fade In, a Fade Out of 1 bar), the Fade master at
  2 bars
- **WHEN** the key is pressed, then released
- **THEN** the blinders come in at once and decay over 1 bar

#### Scenario: A hit that follows the master
- **GIVEN** the Fade master at 2 bars and the Blinder Hit key set to **Fade master**
- **WHEN** the operator holds the key, then lets it go
- **THEN** Blinder Hit fades in over 2 bars, and out over 2 bars

#### Scenario: Only on keys that hold a cue
- **WHEN** the operator opens the popup of a Toggle key, of a Hold key bound to a chase, or of a
  fader
- **THEN** it has no Fades setting

#### Scenario: A Hold key on a look already on
- **GIVEN** Red Out turned on from its toggle key, and a Hold key on Red Out
- **WHEN** the Hold key is pressed, then released
- **THEN** Red Out stays on throughout, with no fade or flicker

### Requirement: A new Button's size
A Button added to a page SHALL be 7 × 7 units; Faders (6 × 18) and Knobs (12 × 12) keep theirs.
Widgets already placed SHALL keep their size.

#### Scenario: Add a button
- **GIVEN** an unlocked console page
- **WHEN** the operator adds a Button
- **THEN** it is 7 units wide and 7 high, and the demo page's 6 × 6 keys are unchanged
