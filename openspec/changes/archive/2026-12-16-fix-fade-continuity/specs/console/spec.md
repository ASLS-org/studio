# Spec Delta

## MODIFIED Requirements

### Requirement: Widgets drive their targets
Whether the console is locked or not, pressing a Button SHALL press its target (and, in Hold,
release it at the release), and a Fader or Knob SHALL set its target when dragged anywhere on it,
up and down (a fader by its track's height, a knob 160 px for its range), or with the wheel, as
the target's own control would, with mouse or touch. A Button's press SHALL do what its state
shows: start it when off, cancel it when waiting, stop it when on, and **assert** it when covered
(it takes the stage back, one press; a cue fades back in from the stage). A Fader or Knob SHALL
follow its target when the level changes elsewhere. Playing widgets SHALL NOT mark the show
unsaved or add undo steps.

#### Scenario: A fader and the group pool's knob
- **GIVEN** a Fader bound to Ring's knob, at full
- **WHEN** the operator drags it down half its track
- **THEN** Ring's knob in the group pool shows about 128, and moving that knob back to full moves
  the fader to the top

#### Scenario: Bring a covered key back
- **GIVEN** a key bound to Red Out, covered by Cold Out played over it in Layer
- **WHEN** the operator presses Red Out's key
- **THEN** Red Out fades back in over its Fade In and its key lights, Cold Out keeps playing under
  it; a second press stops Red Out

### Requirement: Hold keys keep their cue's fades
A Button in **Hold** mode bound to a cue SHALL play the cue when pressed and stop it when
released with the cue's own Fade In and Fade Out, whatever the Fade master and Snap. It SHALL be
momentary: a cue already playing when the key is pressed stays on after its release.

#### Scenario: Blinder Hit
- **GIVEN** the demo's Hold key Blinder Hit (no Fade In, a Fade Out of 1 bar), the Fade master at
  2 bars
- **WHEN** the key is pressed, then released
- **THEN** the blinders come in at once and decay over 1 bar

#### Scenario: A Hold key on a look already on
- **GIVEN** Red Out turned on from its toggle key, and a Hold key on Red Out
- **WHEN** the Hold key is pressed, then released
- **THEN** Red Out stays on throughout, with no fade or flicker
