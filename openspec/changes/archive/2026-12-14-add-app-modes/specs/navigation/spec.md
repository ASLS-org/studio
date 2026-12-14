## ADDED Requirements

### Requirement: Modes chosen on a rail
The app SHALL have modes, each with its own layout: **Program** and **Console** (Timeline joins
them when it has content). A rail down the left edge, under the toolbar, SHALL show one icon per
mode, in the order Program, Timeline, Console, with the mode's name and shortcut in its tooltip;
the current mode SHALL be lit. Clicking an icon SHALL switch to its mode. The toolbar SHALL be the
same in every mode.

#### Scenario: Switch to Console
- **GIVEN** Studio in Program
- **WHEN** the operator clicks the Console icon on the rail
- **THEN** the Console layout shows, the Console icon is lit, and the toolbar is unchanged

#### Scenario: A mode without content
- **WHEN** Timeline has no content yet
- **THEN** the rail shows no Timeline icon and Alt+2 does nothing

### Requirement: Mode layouts
**Program** SHALL show today's screen: the patch bay, the group pool, the visualizer and the
modifier strip, with their resizable borders. **Console** SHALL show the console area beside the
visualizer, both at full height under the toolbar, with no patch bay, group pool or modifier
strip; until the console exists, its area SHALL be an empty, striped region. The visualizer SHALL
be in every mode, and SHALL draw at its new size as soon as a mode is switched.

#### Scenario: The visualizer follows
- **GIVEN** Studio in Program with a cue playing
- **WHEN** the operator switches to Console
- **THEN** the visualizer shows the stage at full height, at its new size, without going blank or
  reloading

### Requirement: Switching modes keeps the show going
Switching modes SHALL NOT stop, restart or pause anything that plays, and SHALL NOT change the
selection, the selection memory or the panel in view. Coming back to Program SHALL show the panel
that was in view, with its selection and scroll positions. Popups owned by a panel SHALL close
when its mode is left; popups of the app SHALL stay. The selection's highlight in the visualizer
SHALL show in Program only. A switch SHALL NOT block the app for longer than 50 ms.

#### Scenario: Back to Program
- **GIVEN** group Ring open with cue Halo selected and a chase playing
- **WHEN** the operator switches to Console and back to Program
- **THEN** the chase played on without a break, and group Ring is open with Halo selected

#### Scenario: No highlight outside Program
- **GIVEN** fixtures 3 and 5 selected and highlighted in Program
- **WHEN** the operator switches to Console
- **THEN** no fixture is highlighted, and switching back highlights 3 and 5 again

### Requirement: The mode belongs to the device
The current mode SHALL be remembered on the device and restored when Studio opens. It SHALL NOT
be saved with the show and SHALL NOT mark the show unsaved. A device that has no mode yet SHALL
open in Program.

#### Scenario: Reload
- **GIVEN** Studio in Console
- **WHEN** the page is reloaded
- **THEN** Studio opens in Console and the show is not marked unsaved

### Requirement: Mode shortcuts
**Alt+1** SHALL switch to Program, **Alt+2** to Timeline (once it has content) and **Alt+3** to
Console (on a Mac, ⌥1, ⌥2 and ⌥3, whatever character the key would type). The shortcuts SHALL work
wherever app-wide shortcuts work: not while a field has focus, and not behind an open popup.

#### Scenario: Shortcut on a Mac
- **GIVEN** Studio in Program on a Mac
- **WHEN** the operator presses ⌥3
- **THEN** Studio switches to Console
