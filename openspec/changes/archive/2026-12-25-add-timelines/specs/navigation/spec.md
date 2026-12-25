# Spec Delta

## MODIFIED Requirements

### Requirement: Modes chosen on a rail
The app SHALL have modes, each with its own layout: **Program**, **Timeline** and **Console**. A
rail down the left edge, under the toolbar, SHALL show one icon per mode, in the order Program,
Timeline, Console, with the mode's name and shortcut in its tooltip; the current mode SHALL be
lit. Clicking an icon SHALL switch to its mode. The toolbar SHALL be the same in every mode.

#### Scenario: Switch to Console
- **GIVEN** Studio in Program
- **WHEN** the operator clicks the Console icon on the rail
- **THEN** the Console layout shows, the Console icon is lit, and the toolbar is unchanged

#### Scenario: A mode without content
- **GIVEN** a show whose timeline has no clips
- **WHEN** the operator clicks the Timeline icon, second on the rail
- **THEN** Timeline shows one empty lane per group, and the icon is lit

### Requirement: Mode layouts
**Program** SHALL show today's screen: the patch bay, the group pool, the visualizer and the
modifier strip, with their resizable borders. **Timeline** SHALL show the arrangement beside the
visualizer and the clip panel below them. **Console** SHALL show the console area beside the
visualizer at full height, with no patch bay, group pool or modifier strip. The visualizer SHALL
be in every mode, and SHALL draw at its new size as soon as a mode is switched.

#### Scenario: The visualizer follows
- **GIVEN** Studio in Program with a cue playing
- **WHEN** the operator switches to Console
- **THEN** the visualizer shows the stage at full height, at its new size, without going blank or
  reloading

#### Scenario: Timeline layout
- **GIVEN** the demo show
- **WHEN** the operator switches to Timeline
- **THEN** the demo timeline's lanes show beside the visualizer, the idle clip panel below them
- **WHEN** the operator clicks a clip
- **THEN** the clip's chase shows in the panel, and the visualizer keeps its size

### Requirement: Mode shortcuts
**Alt+1** SHALL switch to Program, **Alt+2** to Timeline and **Alt+3** to Console (on a Mac, ⌥1,
⌥2 and ⌥3, whatever character the key would type). The shortcuts SHALL work wherever app-wide
shortcuts work: not while a field has focus, and not behind an open popup.

#### Scenario: Shortcut on a Mac
- **GIVEN** Studio in Program on a Mac
- **WHEN** the operator presses ⌥3
- **THEN** Studio switches to Console

#### Scenario: Timeline shortcut
- **GIVEN** Studio in Console
- **WHEN** the operator presses Alt+2
- **THEN** Studio switches to Timeline
