# Spec Delta

## Purpose
Let operators drive Studio's controls from MIDI and OSC controllers: a map mode to link a
control to an input, and what each input does to its control.

## ADDED Requirements

### Requirement: Map mode
The toolbar SHALL have a **MAP** button that turns map mode on and off; Escape SHALL also turn it
off. While map mode is on:
- every control that can be mapped SHALL be covered by a see-through blue overlay;
- a mapped control's overlay SHALL show its input as a short label;
- clicking a mappable control SHALL select it instead of using it, with a stronger overlay;
- the **Mappings** popup SHALL be open, without a backdrop; closing it SHALL end map mode.

#### Scenario: Select instead of play
- **GIVEN** map mode is on
- **WHEN** the operator clicks a cue's play button
- **THEN** the cue doesn't play, and the Mappings popup shows that play button

#### Scenario: Short labels
- **GIVEN** map mode is on
- **WHEN** controls are mapped to OSC `/fader/1`, MIDI channel 1 note 36, and MIDI channel 2 CC 7
- **THEN** their overlays read `/fader/1`, `N36` and `2·CC7`

#### Scenario: Leave map mode
- **GIVEN** map mode is on
- **WHEN** the operator presses Escape, or DONE in the Mappings popup
- **THEN** map mode is off, the popup is closed, and the overlays are gone

### Requirement: Linking an input
A selected control SHALL wait for the next input any gateway receives and link it, its overlay
saying "Move a control…" until then. The Mappings popup SHALL show the selected control and its
input, which SHALL also be typeable: an OSC path, or a MIDI channel with a note or CC number.
**CLEAR** SHALL remove the mapping. A control SHALL have at most one input, and an input SHALL
drive at most one control: linking an input already used moves it to the new control.

#### Scenario: Learn
- **GIVEN** map mode is on
- **WHEN** the operator clicks a group's knob, then moves a fader that sends OSC `/fader/1`
- **THEN** the knob's input is OSC `/fader/1`, and its overlay reads `/fader/1`

#### Scenario: An input moves
- **GIVEN** OSC `/fader/1` drives group 1's knob
- **WHEN** the operator links `/fader/1` to group 2's knob
- **THEN** it drives group 2's knob only

### Requirement: Buttons
A mapped button SHALL have a mode:
- **Toggle:** each press switches it, as a click does;
- **Hold:** on while the input is pressed, off when released;
- **Trigger:** each press starts it, and nothing stops it.

An input counts as pressed while its value is above half (0.5 of 0 to 1; any non-zero on/off).

#### Scenario: Hold
- **GIVEN** a cue's play button mapped to MIDI note 36 in Hold mode
- **WHEN** the note is pressed, then released
- **THEN** the cue plays while the note is down, and fades out when it is released

### Requirement: Knobs and faders
A mapped knob or fader SHALL take its input's value (0 to 1) across a range, **From** and **To**,
with **Invert** to run it backwards. Levels use 0 to 100 %, the tempo BPM. The on-screen control
SHALL follow.

#### Scenario: Range
- **GIVEN** group 1's knob mapped to `/fader/1`, From 0 % To 80 %
- **WHEN** `/fader/1` sends 0.5
- **THEN** the knob reads 40 %

### Requirement: What can be mapped
These SHALL be mappable, each as the whole item: a cue (its row in the cue pool), a chase (its
cell), a Master row, each group's knob, Isolate and Blackout, the grand master, DBO, Play/Pause,
the tempo, and Tap. An input SHALL act on its control as the control does when used on screen.
A chase's mapping SHALL follow the chase when it is moved to another row.

#### Scenario: Chase moved
- **GIVEN** a chase on row 0 mapped to MIDI note 40
- **WHEN** the operator drags the chase to row 2, and the note is pressed
- **THEN** that chase plays

### Requirement: Programmer controls
In the universe view, these SHALL be mappable: each channel fader, each colour picker gauge,
Pan, Tilt, each palette, and Clear programmer. Their inputs SHALL act on the fixtures selected
in the universe view when the input arrives, as the control does on screen. A palette and Clear
programmer SHALL act on each press only.

#### Scenario: A fader follows the selection
- **GIVEN** the Dimmer fader mapped to `/fader/1`, and two fixtures selected in the universe view
- **WHEN** `/fader/1` sends 0.5, then the operator selects a third fixture and it sends 1
- **THEN** the first two get Dimmer 128, then the third gets Dimmer 255

### Requirement: Mappings are part of the show
Mappings SHALL be saved with the show; an older show SHALL open with none and stay saved. Adding,
changing or deleting a mapping SHALL mark the show unsaved and be one undo step. Deleting a cue,
chase, group or palette SHALL delete its mappings. The **Mappings** popup SHALL list every mapping (control
and input); clicking a row selects its control, and its bin deletes it.

#### Scenario: Delete the cue
- **GIVEN** a cue mapped to MIDI note 36
- **WHEN** the operator deletes the cue
- **THEN** the mapping is gone, and Undo brings back both

### Requirement: Listening
While the show has mappings, or a selected control is waiting for an input, Studio SHALL ask each connected gateway to
listen for OSC on port 8000 and for every MIDI input. A gateway that can't SHALL show why in its
log. An input that matches no mapping SHALL change nothing.

#### Scenario: Older gateway
- **GIVEN** a gateway that doesn't support listening, and a show with one mapping
- **WHEN** Studio connects to it
- **THEN** its log says it can't listen, and DMX output works as before
