# Spec Delta

## ADDED Requirements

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
