## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Master rows start and stop
A Master row's button SHALL start the chase on that row in every group, as one press (see playback:
the last press wins), and a second click SHALL stop them at once. A row started while another row
plays SHALL take over group by group: each group's playing chase SHALL keep playing until that
group's chase on the new row begins (after its Quantize), and a group with no chase on the new row
SHALL keep playing until the first of the new row's chases begins. When every chase of the row has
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
