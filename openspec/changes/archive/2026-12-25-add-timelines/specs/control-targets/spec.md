# Spec Delta

## ADDED Requirements

### Requirement: The timeline is a target
The show's timeline SHALL be a control target (kind **trigger**) named Timeline, with the fixed
address `lighting.timeline`. Pressing it SHALL play the timeline from its playhead when it doesn't
play, and stop it when it plays. Its state SHALL read active while it plays.

#### Scenario: GO from the console
- **GIVEN** a console key bound to the timeline, which doesn't play
- **WHEN** the operator presses the key
- **THEN** the timeline plays from its playhead, and the key shows On

#### Scenario: Stop from the console
- **GIVEN** the timeline playing
- **WHEN** the operator presses the key again
- **THEN** the timeline stops and its playhead goes back to the start
