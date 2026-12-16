# control-targets Specification

## Purpose

The show's playback controls as one list of addressable targets (cues, chases, Master rows, the
masters and the clock), each with a kind and a live state, driven with exactly the rules of the
app's own controls. The console and, later, controller mapping and WSC control use it.

## Requirements

### Requirement: Every playback control is a target
The show SHALL offer one list of control targets, rebuilt from the show whenever it is read:
- every cue of every group, and every chase of every group (kind **trigger**);
- every section (Master row) that holds a chase in at least one group (kind **trigger**), named
  after the section ("Chorus", or "Section 3" unnamed), and **GO** and **Back** (kind
  **trigger**);
- each group's knob (kind **level**, DMX 0–255), Isolate and Blackout (kind **toggle**), and
  Release (kind **trigger**);
- the grand master (kind **level**, DMX 0–255), DBO (kind **toggle**) and Release all (kind
  **trigger**);
- Play/Pause (kind **toggle**), Tap (kind **trigger**) and BPM (kind **level**, 20 to 300 BPM);
- the Fade master (kind **level**, in steps: Cue, 0, ¼, ½, 1, 2, 4 bars) and Snap (kind
  **trigger**, held).
Each target SHALL have an address, a name as the app shows it (a cue's or chase's name with its
group's, a section's name, "Ring · Knob", "Grand master") and, for a group's targets, the group's
colour. A section's address SHALL stay its row's (`lighting.master.row.<n>`) whatever its name.
Fixture channels, the programmer and edit fields (fade times, cue settings) SHALL NOT be targets.

#### Scenario: The demo's targets
- **GIVEN** the demo show
- **WHEN** the targets are listed
- **THEN** every cue and chase of every group, every section with a chase, GO and Back, each
  group's knob, Isolate, Blackout and Release, the grand master, DBO, Release all, Play/Pause, Tap,
  BPM, the Fade master and Snap are listed once each

#### Scenario: A renamed section keeps its binding
- **GIVEN** a console key bound to section 3
- **WHEN** section 3 is renamed Chorus
- **THEN** the key still drives section 3, and reads Chorus

### Requirement: Addresses last
A target's address SHALL stay the same across save and load, renames, reordering (a chase
dragged to another row keeps its address), and other targets being added or deleted. Addresses SHALL follow WSC's naming (`lighting.…`). An address
whose object was deleted SHALL resolve to no target, without an error, and SHALL NOT come back to
another object later.

#### Scenario: Rename and reload
- **GIVEN** cue Halo of group Ring at a given address
- **WHEN** the operator renames it Glow, saves and reloads the show
- **THEN** the same address resolves to Glow, named "Glow" with its group's name

#### Scenario: A chase dragged to another row
- **GIVEN** chase Sweep on row 2 of group Ring
- **WHEN** the operator drags it to row 5
- **THEN** Sweep's address still resolves to Sweep, and pressing it plays Sweep

#### Scenario: Deleted cue
- **GIVEN** the address of a cue
- **WHEN** the cue is deleted
- **THEN** the address resolves to no target, and a cue created next doesn't take it over

### Requirement: Driving a target does what its control does
Driving a target SHALL have exactly the effect of the app's own control, with the same rules
(families, Mode, Quantize, the masters):
- a cue: pressing it plays it by hand (with its fades, timed by the Fade master), or stops that
  play when it plays; it SHALL NOT act on what the cue's chase items play or left; a Temporary
  cue plays while pressed and stops when released, with its own fades; a held press (a Hold key)
  is momentary: it plays the cue with its own fades and its release stops what the press
  started, so a cue already playing stays on;
- a chase: pressing it starts or stops it as its cell's play button does, on its Quantize;
- a Master row: pressing it does what the row's button does;
- a chase or a Master row playing covered: pressing it **asserts** it: it ranks as pressed now and
  takes the stage back where it has got to, without restarting; what covered it turns off if it
  is Replace, and plays under it otherwise;
- a cue (not Temporary) played by hand and covered: pressing it asserts it, fading it back in
  from the stage over its Fade In (the Fade master's time when not at Cue); a held press on it
  does the same and leaves it playing;
- Release: pressing it does what the group's **Release** does; Release all, every group's;
- a level: setting it sets the knob, the grand master or the BPM to that value (clamped); the
  Fade master to the nearest step;
- a toggle: pressing it flips it, as its button does;
- Tap: pressing it taps the tempo, as **TAP TEMPO** does;
- Snap: the Fade master acts as 0 from its press to its release.
The app's own controls SHALL show the change at once (a cue's row, a chase's cell, a knob, the
toolbar). Driving the masters and playback SHALL NOT be an undo step and SHALL NOT mark the show
unsaved; setting the BPM SHALL behave as the BPM field does.

#### Scenario: Press a cue
- **GIVEN** cue Halo of group Ring not playing
- **WHEN** its target is pressed
- **THEN** Halo plays with its Fade In, taking its families as its play button would, and its row
  in the cue pool shows it playing

#### Scenario: Hold a Temporary cue
- **GIVEN** a Temporary cue
- **WHEN** its target is pressed, then released
- **THEN** the cue plays while pressed and stops at the release

#### Scenario: Set a group's knob
- **WHEN** the target of Ring's knob is set to 128
- **THEN** Ring's knob shows 128, Ring's Intensity is sent at 128/255 of its value, and the show
  isn't marked unsaved

#### Scenario: Assert a covered chase
- **GIVEN** Sweep, a Colour chase of Ring, covered by a Replace Colour scene Blue played by hand
- **WHEN** Sweep's target is pressed
- **THEN** Sweep's item shows again where it had got to, Blue turns off, and Sweep keeps playing

#### Scenario: Press a cue a chase plays
- **GIVEN** chase Sweep playing an item of cue Halo, Halo not played by hand
- **WHEN** Halo's target is pressed
- **THEN** Halo plays by hand over Sweep's item, and a second press stops that play while Sweep
  plays on

#### Scenario: Set the Fade master
- **WHEN** the Fade master's target is set between ½ and 1 bar, nearer ½
- **THEN** the Fade master is at ½ bar

#### Scenario: A covered cue fades back
- **GIVEN** Red Out playing, covered by Cold Out played over it (both with a 1-bar Fade In)
- **WHEN** Red Out's target is pressed
- **THEN** Red Out comes back on top over 1 bar from the look on stage, without a cut

#### Scenario: A held press on a cue already playing
- **GIVEN** Red Out played by hand
- **WHEN** a held press on Red Out's target is made, then released
- **THEN** Red Out stays on throughout

### Requirement: Targets show their live state
Each target SHALL report its live state as the app shows it: for a trigger, whether its cue,
chase or Master row plays, a cue only while it plays by hand (not for its chase items, nor a
look they left); for a toggle, whether it's on; for a level, its value, and for the Fade master
its step's name ("Cue", "½ bar"); for Snap, whether it's held. A chase or Master row started but
not playing yet (waiting for its Quantize, or for the transport) SHALL also report that it
waits. A cue played by hand, chase or Master row that plays while cues pressed after it hold
every family it plays on stage SHALL report that it is covered, and by what, per family. Reading
the state SHALL cost nothing per tick when nobody reads it.

#### Scenario: A chase started from its cell
- **WHEN** the operator starts chase Sweep from its cell in the group pool
- **THEN** Sweep's target reports it playing

#### Scenario: A chase waiting for its Quantize
- **GIVEN** chase Sweep with a Quantize of one bar, the show playing
- **WHEN** the operator starts it mid-bar
- **THEN** Sweep's target reports it playing and waiting until the bar ends, then playing only

#### Scenario: A covered chase
- **GIVEN** Sweep, a Colour-only chase of Ring, playing
- **WHEN** a Colour scene Blue of Ring is played by hand
- **THEN** Sweep's target reports it playing and covered, Colour by Blue

#### Scenario: A cue in a chase
- **GIVEN** chase Sweep playing items of cue Halo
- **WHEN** Halo's target is read
- **THEN** it reports Halo not playing, until Halo is played by hand
