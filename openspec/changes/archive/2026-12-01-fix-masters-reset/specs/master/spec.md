## MODIFIED Requirements

### Requirement: Masters are not saved

The group knobs, Isolate, Blackout, the grand master and DBO SHALL NOT be saved with the show and
SHALL NOT mark it unsaved. A show SHALL open with every knob at full and Isolate, Blackout and DBO
off, including an older showfile that saved them, and whatever the masters were in the show open
before.

#### Scenario: Moving a knob during a show

- **GIVEN** a saved show
- **WHEN** the operator turns a group's knob and turns DBO on and off
- **THEN** the show stays saved (no `*`)

#### Scenario: Opening a show

- **GIVEN** an older showfile that saved a group with its knob at 0 and Blackout on
- **WHEN** it opens
- **THEN** that group plays at full

#### Scenario: Opening a show after DBO

- **GIVEN** DBO on and the grand master at 40
- **WHEN** the operator opens another show
- **THEN** it plays with the grand master at full and DBO off
