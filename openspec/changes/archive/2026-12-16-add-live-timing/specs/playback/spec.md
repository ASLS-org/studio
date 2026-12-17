# Spec Delta

## ADDED Requirements

### Requirement: The Fade master times cues toggled by hand
The show SHALL have a Fade master (steps **Cue**, 0, ¼, ½, 1, 2, 4 bars; at **Cue** when a show
opens; never saved). Off **Cue**, its time SHALL replace the Fade In of a cue toggled by hand
(console, cue pool, any target) when it starts, and its Fade Out when it is stopped or released;
a running fade keeps its time, curves stay the cue's. Held hits, chase items, chases and
sections SHALL keep their own fades.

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
- **WHEN** the master is set to 1 bar and Blue is stopped
- **THEN** Blue fades out over 1 bar

#### Scenario: Release
- **GIVEN** the Fade master at 1 bar and cues of Ring played by hand
- **WHEN** Ring's Release is pressed
- **THEN** each of those cues fades out over 1 bar

#### Scenario: Chases keep their fades
- **GIVEN** the Fade master at 0 and a chase whose items fade in over 1 bar
- **WHEN** the chase plays, or its section is started with GO
- **THEN** its items fade in over 1 bar, as programmed

#### Scenario: Not saved
- **WHEN** the operator sets the Fade master to 2 bars
- **THEN** the show isn't marked unsaved, and the show opens with it at Cue after a reload

### Requirement: Snap
While Snap is held, the Fade master SHALL act as 0, whatever its step: cues toggled, stopped or
released by hand meanwhile SHALL snap; hits held down keep their own fades. Letting Snap go SHALL put the master's step back. Snap
SHALL NOT change a fade already running.

#### Scenario: Snap over 2 bars
- **GIVEN** the Fade master at 2 bars
- **WHEN** the operator holds Snap, plays scene Blue, then lets Snap go and plays scene Red
- **THEN** Blue comes in at once and Red fades in over 2 bars

## MODIFIED Requirements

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
