# Spec Delta

## ADDED Requirements

### Requirement: The Fade master on a knob or fader
A Knob or Fader bound to the Fade master SHALL move by its steps (Cue, 0, ¼, ½, 1, 2, 4 bars),
dragged or with the wheel, show the step's name in place of its value, and go back to **Cue** on a
double-click, locked or not. A Button bound to Snap SHALL hold it while pressed in **As the cue**
and **Hold**, and latch it in **Toggle**. The demo show's console page SHALL have a Fade master
knob and a Snap key.

#### Scenario: Turn and reset
- **GIVEN** a Knob bound to the Fade master, at Cue
- **WHEN** the operator drags it up two steps, then double-clicks it
- **THEN** it reads "¼ bar", then "Cue"

#### Scenario: The demo page
- **GIVEN** the demo show
- **WHEN** the operator opens Console mode
- **THEN** the page has a Fade master knob reading "Cue" and a Snap key

### Requirement: Hold keys keep their cue's fades
A Button in **Hold** mode bound to a cue SHALL play the cue when pressed and stop it when
released with the cue's own Fade In and Fade Out, whatever the Fade master and Snap.

#### Scenario: Blinder Hit
- **GIVEN** the demo's Hold key Blinder Hit (no Fade In, a Fade Out of 1 bar), the Fade master at
  2 bars
- **WHEN** the key is pressed, then released
- **THEN** the blinders come in at once and decay over 1 bar

### Requirement: A new Button's size
A Button added to a page SHALL be 7 × 7 units; Faders (6 × 18) and Knobs (12 × 12) keep theirs.
Widgets already placed SHALL keep their size.

#### Scenario: Add a button
- **GIVEN** an unlocked console page
- **WHEN** the operator adds a Button
- **THEN** it is 7 units wide and 7 high, and the demo page's 6 × 6 keys are unchanged

## MODIFIED Requirements

### Requirement: A Button is a keycap
A Button SHALL be a keycap in a hole, shaded as the knobs' and faders' caps, the same at any
size: a tiny preview of what it drives left of its label (a cue's picture, a chase's colour, else
an icon), an LED, and a legend at the bottom saying what it plays (**Scene**, **Effect**,
**Chase**, **Section**) and **Hold** in Hold mode (Hold alone where both don't fit). While its
target is live (a cue played by hand, a chase or section playing, a toggle on), and while held,
the keycap SHALL drop into its hole and its LED light in its colour; a cue's chase items SHALL
NOT light its key. While its target is started but waits to begin, the LED SHALL blink; while its
target is covered, the keycap SHALL stay down with its top, text and picture dimmed and its LED
dim, and hovering it SHALL name what covers it.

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
