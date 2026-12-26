# Spec Delta

## ADDED Requirements

### Requirement: Shows of any size are saved
Saving SHALL keep the show on this device whatever its size, as long as the disk has room, and
Studio SHALL open it at the next start. A show saved by a version of Studio with the 5 MB limit
SHALL be carried over at the first start, with its unsaved changes still offered for recovery.

#### Scenario: A show over 5 MB
- **GIVEN** a showfile of 7 MB with 252 fixtures
- **WHEN** the operator opens it, renames a group, presses Ctrl+S and reloads Studio
- **THEN** the show opens with its 252 fixtures and the new name, and no `*` shows

#### Scenario: Updating Studio
- **GIVEN** a show saved by an earlier version of Studio
- **WHEN** the operator starts this version for the first time
- **THEN** that show opens, saved, and no message shows

#### Scenario: An earlier version used in between
- **GIVEN** a show saved by this version, then an earlier version of Studio opened on the same
  computer
- **WHEN** the operator starts this version again
- **THEN** the show saved by this version opens

### Requirement: A failed save is reported
When the show can't be saved on this device, Studio SHALL say so and why. The `*` SHALL stay, the
last save SHALL be unchanged, and no version SHALL be added.

#### Scenario: No room left
- **GIVEN** a show with unsaved changes and a full disk
- **WHEN** the operator presses Ctrl+S
- **THEN** a message says there is no room left and to export the show, and the `*` still shows
- **WHEN** they reload Studio
- **THEN** it opens the last save

### Requirement: A show that can't be opened leaves the current one
When a showfile, a template or a version can't be opened, Studio SHALL say so and why, naming the
file, and SHALL keep the show it had, with its unsaved changes and its last save. A file that
isn't a showfile SHALL be refused without stopping what plays.

#### Scenario: Not a showfile
- **GIVEN** a show with an unsaved change and a cue playing
- **WHEN** the operator loads a `.json` file that isn't a showfile
- **THEN** a message names the file and says it isn't a showfile, the cue goes on playing, and
  the `*` still shows

#### Scenario: A showfile that fails to load
- **GIVEN** a show with an unsaved change
- **WHEN** the operator loads a showfile using a fixture this Studio doesn't have
- **THEN** a message names the file and what failed, and the show they had is back with its
  unsaved change and its `*`

### Requirement: A saved show that can't be read is not replaced
When Studio starts and can't read or open the saved show, it SHALL say so and open the demo show
without saving it, so the saved show is still there at the next start.

#### Scenario: Unreadable once
- **GIVEN** a saved show, and a start where the browser refuses access to its storage
- **WHEN** Studio opens
- **THEN** a message says the saved show could not be opened, and the demo show opens
- **WHEN** Studio is started again with the storage readable
- **THEN** the saved show opens
