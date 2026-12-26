# navigation Specification

## Purpose
Defines what the operator has in view and selected (the panel in the modifier strip, the
universe, group, cue, chase, fixtures and cells), how each group and universe remembers its
selection, how the view falls back when a selected item is deleted, and that navigating never
stalls playback.

## Requirements

### Requirement: One panel in view
The modifier strip SHALL show exactly one panel at a time: a universe, a group (with its
selected cue), or a chase. Every part of the app SHALL agree on which universe, group, cue,
chase and fixtures are in view: the patch bay, the group pool, the modifier strip and the 3D
view show the same selection after every click, delete or show load.

#### Scenario: Open a group from the group pool
- **GIVEN** universe 0 in view
- **WHEN** the operator clicks group 1 in the group pool
- **THEN** the modifier strip shows group 1, the group pool marks group 1 as selected, and the
  patch bay no longer marks universe 0 as the panel in view

#### Scenario: Open a chase
- **WHEN** the operator clicks a chase cell of group 0 in the group pool
- **THEN** the modifier strip shows that chase, and group 0 is the selected group

### Requirement: Selection memory per group and universe
For the rest of the session, each group SHALL remember its selected cue and fixtures, and each
universe its selected fixture and cells. Opening a group or universe again SHALL bring back
what was selected there. A group or universe opened for the first time SHALL show its first cue
or fixture. The memory SHALL not be saved: reloading the app or loading a show starts afresh.

#### Scenario: Come back to a group
- **GIVEN** group 0 in view with cue 4 selected and fixtures 3 and 5 selected in its fixture
  pool
- **WHEN** the operator opens group 1, then group 0 again
- **THEN** group 0 shows cue 4, with fixtures 3 and 5 selected

#### Scenario: Come back to a universe
- **GIVEN** universe 0 in view with fixture 7 selected and cell B selected
- **WHEN** the operator opens a group, then universe 0 again
- **THEN** fixture 7 is selected with cell B

#### Scenario: Reload
- **WHEN** the operator reloads the app
- **THEN** the first universe is in view with its first fixture selected

### Requirement: Lists of the same fixtures share one selection
In a group, the group's fixture pool and the scene's fixture list SHALL show the same fixture
selection: selecting fixtures in one SHALL select them in the other. Only the list that has
focus SHALL show its selected rows in the focused style. The other list SHALL show the same
rows as selected but unfocused.

#### Scenario: Select in the scene's fixture list
- **GIVEN** group 0 in view with a scene selected
- **WHEN** the operator clicks fixture 5 in the scene's fixture list
- **THEN** fixture 5 is selected in both lists; the scene's list shows it in the focused style
  and the group's fixture pool shows it as selected but unfocused

#### Scenario: Focus moves to the other list
- **GIVEN** fixture 5 selected in both lists, with the scene's list focused
- **WHEN** the operator clicks in the group's fixture pool
- **THEN** the fixture pool shows its selection in the focused style and the scene's list shows
  it as selected but unfocused

### Requirement: Deleted items leave the view
When the item in view or a selected item is deleted, the view SHALL fall back without an error:
- a deleted fixture leaves the selection;
- a deleted cue is replaced by the group's first cue, or by no cue;
- a deleted chase or group is replaced by the first group, or by the first universe when no
  group is left;
- a deleted universe is replaced by the first universe.

No panel SHALL keep showing a deleted item.

#### Scenario: Delete the cue in view
- **GIVEN** group 0 in view with cue 4 selected
- **WHEN** the operator deletes cue 4
- **THEN** the group's first remaining cue is shown, and no error is reported

#### Scenario: Delete the group in view
- **GIVEN** group 2 in view
- **WHEN** the operator deletes group 2
- **THEN** the first group is in view

#### Scenario: Delete a selected fixture from the patch bay
- **GIVEN** universe 0 in view with fixture 3 selected
- **WHEN** the operator deletes fixture 3 from the patch bay
- **THEN** universe 0's first remaining fixture is selected and its controls are shown

### Requirement: Switching panels doesn't block playback
Opening a universe, group, cue or chase SHALL not block the app for longer than 50 ms, from
the first view after the show is loaded onward, so that playback and DMX output keep their
timing while the operator navigates.

#### Scenario: First group view during a show
- **GIVEN** a show loaded and cues playing, with no group opened yet
- **WHEN** the operator opens a group
- **THEN** the group's panel appears without any pause longer than 50 ms, and the playing cues'
  output keeps its timing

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
