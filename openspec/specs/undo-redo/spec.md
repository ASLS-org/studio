# undo-redo Specification

## Purpose
Defines Undo and Redo of edits to what the show saves: what is undoable and what is not, what one
step is, that undoing never stops playback, the Edit menu and its keys, and how long the history
lasts.

## Requirements

### Requirement: Edits can be undone and redone

Every edit to what the show saves SHALL be undoable: the patch (fixtures, addresses, positions,
settings, universes), groups, cues, scenes, effects, fades, chases and their items, Park and
outputs. **Undo** SHALL put the show back as it was before the last step and **Redo** SHALL put
the step back. A new edit after an undo SHALL clear what could be redone. Playback, the
programmer, the masters, the tempo and what is in view SHALL NOT be undone.

#### Scenario: Undo a deleted cue

- **GIVEN** a group with a cue used by a chase
- **WHEN** the operator deletes the cue, then presses Ctrl+Z
- **THEN** the cue is back in its column, with its id, values and fades, and the chase's items
  that played it are back

#### Scenario: Redo

- **WHEN** the operator presses Ctrl+Shift+Z (or Ctrl+Y outside a Mac) after an undo
- **THEN** the step is done again

#### Scenario: A new edit clears redo

- **GIVEN** a step was undone
- **WHEN** the operator renames a cue
- **THEN** Redo is greyed out

#### Scenario: Playback is not a step

- **WHEN** the operator plays and stops cues, moves masters and taps the tempo
- **THEN** Undo stays as it was

### Requirement: One step per edit

A step SHALL be one edit gesture: a click, a drag (pressed to released), a field changed, or an
action such as Delete or a popup's OK. A drag SHALL be one step however long it lasts. An
action that changes several places at once (deleting a fixture removes it from its groups,
scenes and universe) SHALL be one step.

#### Scenario: A fader drag

- **WHEN** the operator drags a scene's channel fader from 0 to 255 and releases it
- **THEN** one Ctrl+Z puts the channel back to 0

#### Scenario: Deleting a patched fixture

- **GIVEN** a fixture patched in a universe, in two groups and in a scene
- **WHEN** the operator deletes it, then presses Ctrl+Z
- **THEN** it is back at its address, in both groups and in the scene with its values

### Requirement: Undo leaves the show playing

Undo and Redo SHALL change the show in place: cues, chases and effects that are playing SHALL keep
playing, and a playing cue SHALL use its restored values from the next frame. An undone or redone
step SHALL not block the app for longer than 50 ms. Undo SHALL open the panel where the step's
change was made.

#### Scenario: Undo while a chase plays

- **GIVEN** a chase playing and a scene of another group edited
- **WHEN** the operator presses Ctrl+Z
- **THEN** the chase keeps playing without a jump, and the scene's group opens with its old values

#### Scenario: Undo a fixture move

- **WHEN** the operator moves a fixture on stage, then presses Ctrl+Z
- **THEN** the fixture is back where it was, in the 3D view too

### Requirement: Edit menu and keys

The toolbar SHALL have an **Edit** menu between File and Preferences with **Undo** and **Redo**,
each naming its step (for example "Undo Delete Cue") and greyed out when there is nothing to undo
or redo. Ctrl+Z SHALL undo and Ctrl+Shift+Z SHALL redo (⌘Z and ⇧⌘Z on a Mac), under the same
rules as the other shortcuts: not while a popup is open. Outside a Mac, Ctrl+Y SHALL redo too. In a text field, these keys SHALL undo and redo the typing,
not the show.

#### Scenario: Nothing to undo

- **GIVEN** a show just opened
- **WHEN** the operator opens the Edit menu
- **THEN** Undo and Redo are greyed out

#### Scenario: Typing in a field

- **GIVEN** a cue's name field focused, with text typed
- **WHEN** the operator presses Ctrl+Z
- **THEN** the field undoes the typing and the show is unchanged

### Requirement: History lifetime

The history SHALL last for the session: it SHALL be emptied when another show opens (New, Load,
Restore a version, Recover) and when Studio reloads. It SHALL keep at least the last 200 steps.
Undoing back to the last save SHALL clear the unsaved `*`; redoing SHALL bring it back.

#### Scenario: Back to the last save

- **GIVEN** a saved show, then one edit (the `*` shows)
- **WHEN** the operator presses Ctrl+Z
- **THEN** the `*` is gone

#### Scenario: Opening another show

- **WHEN** the operator opens another show
- **THEN** Undo and Redo are greyed out
