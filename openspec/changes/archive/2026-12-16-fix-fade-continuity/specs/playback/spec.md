# Spec Delta

## ADDED Requirements

### Requirement: Fades start where the stage is
Whenever what a channel fades from or to changes (a fade reversed, a cue stopped or released
mid-fade, a cue taking over or handing back mid-fade, a covered cue brought back), the channel's
fade SHALL continue from the value on stage at that moment, with no jump, and SHALL still end
on the value it fades to. Snap channels (wheels, prisms, shutters, macros) keep switching at
once.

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
