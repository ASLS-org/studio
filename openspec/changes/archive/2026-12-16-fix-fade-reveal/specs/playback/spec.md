# Spec Delta

## MODIFIED Requirements

### Requirement: Fades start where the stage is
Whenever what a channel fades from or to changes (a fade reversed, a cue stopped or released
mid-fade, a cue taking over or handing back mid-fade, a covered cue brought back, a look under a
fading-out cue coming back), the channel's fade SHALL continue from the value on stage at that
moment, with no jump, and SHALL still end on the value it fades to. A fixture a group's newest
cue doesn't reach SHALL come back to the cue under it along that cue's fade-out. Snap channels
(wheels, prisms, shutters, macros) keep switching at once.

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
- **GIVEN** Dim on the whole Live group, then Blinder Swell (blinders only) pressed in Live, so
  the washes rested
- **WHEN** Blinder Swell is let go (Fade Out 2 bars)
- **THEN** the washes fade back to Dim along those 2 bars, not at their end

#### Scenario: A look comes back under a fading-out cue
- **GIVEN** a cue fading out to rest on a wash
- **WHEN** a look under it comes back mid-fade
- **THEN** the fade-out goes on to that look from the stage, without a cut at its end
