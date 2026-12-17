# Spec Delta

## MODIFIED Requirements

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
