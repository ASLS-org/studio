## ADDED Requirements

### Requirement: Unsaved changes are recoverable

While the show has unsaved changes, Studio SHALL keep a recovery copy of it on this device, written
at most a few seconds after each change settles and when Studio closes. Saving SHALL drop the
recovery copy. Writing it SHALL NOT change the unsaved marker.

#### Scenario: A crash after an edit

- **GIVEN** a saved show, then a fixture renamed and not saved
- **WHEN** Studio is reloaded without saving
- **THEN** the Recover Show popup appears, naming the show and the times of the changes and of the
  last save

### Requirement: Recover or discard at startup

When Studio starts with a recovery copy newer than the last save, it SHALL open the **Recover Show**
popup. **Recover** SHALL open the unsaved changes with the show marked unsaved, the last save
unchanged until **Ctrl+S**. **Discard** SHALL open the last save and keep the discarded changes as
a version, as SHALL closing the popup. The recovery copy SHALL be kept until one is chosen. With
no recovery copy, or one older than the last save, no popup SHALL appear.

#### Scenario: Recover

- **WHEN** the operator presses Recover
- **THEN** the renamed fixture is back, the toolbar shows the unsaved `*`, and reloading again
  without saving offers the same recovery

#### Scenario: Discard

- **WHEN** the operator presses Discard, or closes the popup with × or Escape
- **THEN** the show opens as last saved, and File → Versions… lists the discarded changes

#### Scenario: Reload before choosing

- **WHEN** the operator reloads Studio while the Recover Show popup is open
- **THEN** the popup is offered again with the same changes

### Requirement: Versions

Each save (**Ctrl+S**, Save Showfile Locally) SHALL keep a dated copy of the show on this device,
the last 10 per show name. **File → Versions…** SHALL list them, newest first, with their date,
kind ("saved", "discarded changes", "before restore") and size. **Restore** SHALL keep the current
show as a version ("before restore"), then open and save the chosen one.

#### Scenario: Restoring an earlier save

- **GIVEN** a show saved at 19:55 then changed and saved at 21:10
- **WHEN** the operator restores the 19:55 version
- **THEN** the 19:55 show opens and is saved, and the list now starts with "before restore" (the
  21:10 show)

#### Scenario: Ten kept

- **GIVEN** ten versions of a show
- **WHEN** the operator saves again
- **THEN** the oldest is dropped and ten remain
