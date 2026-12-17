# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: Turning a cue off hands its families back

Turning a cue off SHALL hand each family it holds on each fixture to the newest cue still playing
there that uses it, else let it rest, over the turned-off cue's Fade Out (at once with none).
Deleting a playing cue and stopping a chase SHALL hand back the same way.

#### Scenario: Colour scene turned off

- **WHEN** a Layer Colour scene with a 1-bar Fade Out, playing over a colour effect, is turned off
- **THEN** over 1 bar the fixtures blend back into the effect's moving colour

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

## REMOVED Requirements

### Requirement: One cue per family in a group
**Reason**: A group's family going to one cue on all the group's fixtures made a cue reaching a
few fixtures rest the others (a blinders-only cue blacking out the washes), unlike desks' LTP.
**Migration**: Replaced by "Each fixture follows the last press that reaches it"; a cue that
should take the whole group reaches the whole group.
