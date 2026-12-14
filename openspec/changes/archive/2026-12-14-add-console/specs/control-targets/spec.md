## MODIFIED Requirements

### Requirement: Targets show their live state
Each target SHALL report its live state as the app shows it: for a trigger, whether its cue,
chase or Master row plays; for a toggle, whether it's on; for a level, its value. A chase or
Master row started but not playing yet (waiting for its Quantize, or for the transport) SHALL
also report that it waits. Reading the state SHALL cost nothing per tick when nobody reads it.

#### Scenario: A chase started from its cell
- **WHEN** the operator starts chase Sweep from its cell in the group pool
- **THEN** Sweep's target reports it playing

#### Scenario: A chase waiting for its Quantize
- **GIVEN** chase Sweep with a Quantize of one bar, the show playing
- **WHEN** the operator starts it mid-bar
- **THEN** Sweep's target reports it playing and waiting until the bar ends, then playing only
