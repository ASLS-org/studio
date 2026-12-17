## MODIFIED Requirements

### Requirement: Three kinds of widget
A widget SHALL be one of:
- a **Button** (84 px square when added), bound to a trigger or toggle target, in mode **As the
  cue** (the default: Hold for a Temporary cue, Toggle for anything else), **Toggle** (each press
  acts once; a Temporary cue playing is let go by the next press) or **Hold** (it acts while
  pressed and acts back when released);
- a **Fader** (84 by 252 px) or a **Knob** (168 px square), bound to a level target.
Each widget SHALL be a square-cornered tile showing, on one line each, where its target is
("Live › Colour") and its label, then a short line at the bottom (a level's value). The colour
SHALL default to the target's group colour, else a neutral one; the label to the target's name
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
**Chase**, **Row**) and **Hold** in Hold mode (Hold alone where both don't fit). While its target is
live (a cue, chase or Master row playing, a toggle on), and while held, the keycap SHALL drop into
its hole and its LED light in its colour; while its target is started but waits to begin, the LED
SHALL blink; while its target is covered, the keycap SHALL stay down with its top, text and
picture dimmed and its LED dim, and hovering it SHALL name what covers it.

#### Scenario: A cue's button lights while the cue plays
- **GIVEN** a Button bound to cue Halo of group Ring
- **WHEN** Halo is started from the cue pool
- **THEN** the button drops in and its LED lights in Ring's colour, and both come back when Halo
  stops

#### Scenario: A Master row waits for its Quantize
- **GIVEN** a Button bound to Master row 2, whose chases have a Quantize of one bar
- **WHEN** the operator presses it mid-bar while the show plays
- **THEN** the button drops in and its LED blinks until the bar ends, then stays lit while the
  row plays

#### Scenario: Legends
- **GIVEN** Buttons bound to a scene, an effect, a chase and a Master row
- **THEN** their legends read SCENE, EFFECT, CHASE and ROW

#### Scenario: Covered
- **GIVEN** a Button bound to a Colour chase of Ring, playing
- **WHEN** a Colour scene of Ring is played from another button
- **THEN** the chase's button stays down, dimmed, its LED dim; it lights fully again when the scene
  stops

### Requirement: Widgets drive their targets
Whether the console is locked or not, pressing a Button SHALL press its target (and, in Hold,
release it at the release), and a Fader or Knob SHALL set its target when dragged anywhere on it,
up and down (a fader by its track's height, a knob 160 px for its range), or with the wheel, as
the target's own control would, with mouse or touch. A Button's press SHALL do what its state
shows: start it when off, cancel it when waiting, stop it when on, and **assert** it when covered
(it takes the stage back, one press). A Fader or Knob SHALL follow its target when the level
changes elsewhere. Playing widgets SHALL NOT mark the show unsaved or add undo steps.

#### Scenario: A fader and the group pool's knob
- **GIVEN** a Fader bound to Ring's knob, at full
- **WHEN** the operator drags it down half its track
- **THEN** Ring's knob in the group pool shows about 128, and moving that knob back to full moves
  the fader to the top

#### Scenario: Bring a covered key back
- **GIVEN** a key bound to Red Out, covered by Cold Out played over it in Layer
- **WHEN** the operator presses Red Out's key
- **THEN** Red Out shows again and its key lights, Cold Out keeps playing under it; a second
  press stops Red Out
