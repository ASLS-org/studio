# showfile Specification

## Purpose

Defines how the show tells the operator whether it holds changes that are not yet saved, so they
know when saving or exporting is needed before closing or switching shows.

## Requirements

### Requirement: Unsaved marker follows edits
The system SHALL show a `*` before the project name in the toolbar when the show's saved content
differs from its last saved or loaded version, and SHALL remove it once the show is saved again.

#### Scenario: Edit then save
- **GIVEN** a show that was just loaded, so the toolbar shows no `*`
- **WHEN** the operator renames a cue and releases the mouse or leaves the input
- **THEN** the toolbar shows `*` before the project name
- **WHEN** the operator saves the show (Ctrl+S)
- **THEN** the `*` disappears

#### Scenario: Revert an edit by hand
- **GIVEN** a saved show where the operator changed a scene's Dimmer from 0 to 255, so `*` shows
- **WHEN** the operator sets that Dimmer back to 0
- **THEN** the `*` disappears

### Requirement: Playback does not mark the show unsaved
The system SHALL NOT show the unsaved marker because cues, effects or chases play, start or stop,
for any playback duration.

#### Scenario: Play a saved show
- **GIVEN** a show that was just saved, so the toolbar shows no `*`
- **WHEN** the operator starts and stops scenes, effects and chases for 60 s at 120 BPM without
  editing anything
- **THEN** the toolbar still shows no `*`

### Requirement: Showfiles reference GDTF fixtures
The system SHALL save patched GDTF fixtures in the showfile by their GDTF fixture type, without
embedding the fixture file, and SHALL reopen them from this device's fixture library or the
bundled fixtures. Older showfiles SHALL open unchanged.

#### Scenario: Save and reopen
- **GIVEN** a show with a patched imported GDTF fixture in a group with a scene
- **WHEN** the operator saves and reloads the show
- **THEN** the fixture, its mode, address, position, group and scene values are restored

### Requirement: Missing fixtures on open
When a showfile references GDTF fixtures that are neither in this device's library nor bundled,
the system SHALL list them before opening the show and let the operator import them or open the
show without them. A show opened without them SHALL keep their patch, group and scene data, so
saving it and opening it later with the fixtures imported restores them.

#### Scenario: Import the missing fixture
- **GIVEN** a showfile with a GDTF fixture that this device's library does not have
- **WHEN** the operator opens it and imports the matching `.gdtf` file in the Missing fixtures
  popup
- **THEN** the show opens with that fixture patched as saved

#### Scenario: Open without, then restore
- **GIVEN** the operator chose Open anyway for a missing fixture
- **WHEN** they save the show, import the fixture, and reopen the saved file
- **THEN** the fixture is back with its address, groups and scene values

#### Scenario: Address stays reserved
- **GIVEN** a show opened without a missing fixture at universe 1 address 1-16
- **WHEN** the operator patches a new fixture
- **THEN** addresses 1-16 of universe 1 are not offered as free

#### Scenario: Not marked unsaved
- **WHEN** a show is opened without its missing fixtures
- **THEN** the unsaved marker does not appear until the operator edits something

### Requirement: Effects save their cell phase option
The showfile SHALL save each effect channel's **Spread over** option. A showfile without it
SHALL open with **Fixtures**. Selecting cells in the universe or scene view SHALL NOT change
the showfile nor mark the show as unsaved.

#### Scenario: Round trip
- **GIVEN** an effect channel with **Spread over** set to **Cells**
- **WHEN** the show is saved and opened again
- **THEN** it is still set to **Cells**

#### Scenario: Cell selection
- **WHEN** the operator selects another cell in the scene view without editing a value
- **THEN** the show stays saved (no `*`)

### Requirement: Shows with dangling fixture references open
Opening a show SHALL skip each universe or group reference to a fixture that isn't in the show's
fixture list, instead of failing, and SHALL report once how many references were dropped. The
show SHALL then be saved locally without them.

#### Scenario: Group refers to a deleted fixture
- **GIVEN** a showfile whose group 0 lists fixture 7, which isn't among the show's fixtures
- **WHEN** the operator opens it
- **THEN** the show opens with group 0's other fixtures, a message says one fixture reference
  was dropped, and opening the saved show again shows no message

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

### Requirement: Demo show
The system SHALL open a demo show the first time it runs, and from the **ASLS Demo** template,
holding a patched and placed rig of several fixture kinds, a named group per kind with named cues
in each family its fixtures play, chases that the Master rows play across groups, and presets.
Every cue and chase in it SHALL play without an error, and playing them SHALL NOT mark the show
unsaved.

#### Scenario: First run
- **GIVEN** a browser with no saved show
- **WHEN** Studio opens
- **THEN** the demo show is loaded with its universes, groups, cues, chases and presets, and the
  toolbar shows no `*`

#### Scenario: Play a Master row
- **GIVEN** the demo show just opened
- **WHEN** the operator plays the Master row of the Ring's Twist Pulse chase
- **THEN** each group's chase on that row loops and the rig lights up
- **WHEN** the operator stops it
- **THEN** the toolbar still shows no `*`

### Requirement: Opening a show starts fixtures from the values their scenes use
Opening a show SHALL write onto each fixture only the scene entries that the scene uses (its
ticked channels). An entry a scene doesn't use SHALL be kept in the scene with its saved value but
SHALL NOT change the fixture. Effects SHALL write nothing onto fixtures when a show opens; their
values reach the stage once they play. A channel no scene uses SHALL open at its home value. Putting a
scene's values back through Undo SHALL follow the same rule.

#### Scenario: An unused tilt entry
- **GIVEN** a show with an OFL moving head whose only scene uses its colour and lists its tilt as
  an unused entry at 0
- **WHEN** the operator opens the show
- **THEN** the head's tilt is centred (127) and the scene still lists tilt at 0, unused

#### Scenario: An effect on the tilt
- **GIVEN** a show with an OFL moving head driven by a Pan/Tilt effect, whose scenes use no tilt
- **WHEN** the operator opens the show
- **THEN** the head's tilt is centred (127) until the effect plays

#### Scenario: A used entry still places the head
- **GIVEN** a show whose last-loaded scene for a moving head uses its tilt at 40
- **WHEN** the operator opens the show
- **THEN** the head's tilt is 40

#### Scenario: Nothing saved changes
- **GIVEN** a show opened with unused scene entries
- **WHEN** the operator saves it without editing
- **THEN** the saved file lists the same entries and values, and no `*` appeared

### Requirement: Cues and chases keep a permanent id
Every cue and chase SHALL be saved with a hidden id of its own that never changes (not when it is
renamed, moved to another row, or the show is saved and reopened) and is never given to another
cue or chase, also after it is deleted. A cue or chase made in any way (added, recorded, split
from an older cue) SHALL get a new one. An older show without these ids SHALL get them when it
opens, and SHALL open without being marked unsaved.

#### Scenario: Older show
- **GIVEN** a showfile saved before cues and chases had permanent ids
- **WHEN** it is opened
- **THEN** it opens without the unsaved `*`, and saving it stores an id for each cue and chase

#### Scenario: Undo a delete
- **GIVEN** a cue deleted
- **WHEN** the operator undoes the delete
- **THEN** the cue comes back with the same permanent id

### Requirement: The show saves its console
A showfile SHALL hold the show's console: its pages in order, each with its name and its widgets
(kind, target address, mode, label, colour, cell position and size). A showfile without a
console SHALL open with one empty page named Main, without being marked unsaved. The demo show
SHALL open with a console page using its cues, chases, Master rows and masters.

#### Scenario: Save and reopen
- **GIVEN** a console with two pages and bound widgets
- **WHEN** the show is saved and reopened
- **THEN** the pages, widgets, their places and their bindings are the same

### Requirement: The show saves its sections
The show SHALL save each section that has a name, a colour or a kept cell (its row, name, colour
and the ids of the groups it keeps), with the rest of the show. A showfile without sections SHALL
open with every section unnamed, uncoloured and stopping empty groups, as before, and stay saved.

#### Scenario: Older show
- **WHEN** a showfile saved before sections is opened
- **THEN** its rows read Section 0, Section 1…, empty cells stop their groups, and no unsaved
  marker shows

### Requirement: Chases saved on Automatic
A chase with no colour of its own SHALL be saved without one. A chase loaded with the colour older
shows gave every chase (the palette's for its row, or its group's) SHALL read as Automatic, and the
show SHALL open saved.

#### Scenario: The older demo
- **WHEN** a showfile whose chases carry the palette's colour for their rows is opened
- **THEN** its chases read Automatic, show their sections' or groups' colours, and no unsaved
  marker shows

### Requirement: The show saves its timeline
A showfile SHALL hold the show's timeline: its clips (group, chase, start, length, offset) and
its tempo points (position, BPM, in order). A clip SHALL name its chase by its permanent id, so a
chase dragged to another row keeps its clips. The playhead, what plays and the lane's tempo SHALL
NOT be saved, and playing SHALL NOT mark the show unsaved. A showfile without a timeline or tempo
points SHALL open with empty ones, not marked unsaved; a clip whose group or chase is missing
SHALL be dropped.

#### Scenario: Save and reopen
- **GIVEN** a timeline with clips and tempo points
- **WHEN** the show is saved and reopened
- **THEN** the clips and tempo points are the same, and the playhead is at the start

#### Scenario: Older show
- **WHEN** a showfile saved before timelines is opened
- **THEN** the Timeline mode shows empty lanes and no unsaved marker shows

#### Scenario: Saved while it plays
- **GIVEN** a show at 120 BPM, its timeline playing where its tempo lane is at 140 BPM
- **WHEN** the operator saves the show
- **THEN** the showfile's BPM is 120

### Requirement: The show saves its music
A showfile SHALL hold the timeline's music lanes (names, in order) and audio clips (lane, the
file's content hash, name and length, start, length, offset, gain, fades, song tempo and
downbeat), never the audio itself. A showfile without music SHALL open with an empty Music 1,
not marked unsaved. Importing a file into the device's store SHALL not mark the show unsaved;
the clip it adds SHALL.

#### Scenario: Save and reopen
- **GIVEN** a timeline with two music lanes and audio clips
- **WHEN** the show is saved and reopened on the same device
- **THEN** the lanes and clips are the same and play their audio

#### Scenario: Older show
- **WHEN** a showfile saved before music lanes is opened
- **THEN** Timeline shows an empty Music 1, and no unsaved marker shows

### Requirement: The show saves its shots
A showfile SHALL hold the camera lane's shots: name, start, length, view (position and point
looked at in metres, field of view), ease (as a scene's fade), drift and its amount. A showfile without shots SHALL
open with an empty camera lane, not marked unsaved. Follow SHALL not be saved.

#### Scenario: Save and reopen
- **GIVEN** a timeline with four shots
- **WHEN** the show is saved and reopened
- **THEN** the four shots are the same and play the same moves

#### Scenario: Older show
- **WHEN** a showfile saved before the camera lane is opened
- **THEN** Timeline shows an empty camera lane, and no unsaved marker shows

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

### Requirement: A show is exported with the files it uses
**Export Showfile** SHALL download one `<show name>.asls` file holding the show as it is, unsaved
changes included, the imported GDTF files it patches and the songs its timeline plays, unchanged.
It SHALL be a zip any zip tool opens, its `show.json` a showfile like those Studio exported
before. Exporting SHALL NOT change the unsaved marker, save the show, or stop what plays, and SHALL
work when this computer's storage can't be read or has no room left.

#### Scenario: A show with songs and an imported fixture
- **GIVEN** a show patching one imported GDTF fixture and playing two songs, one of them in three
  clips
- **WHEN** the operator exports it
- **THEN** the `.asls` file holds `show.json`, one `.gdtf` file and two songs, each identical to
  the file imported

#### Scenario: Files that ship with Studio
- **GIVEN** a show whose fixtures all ship with Studio and whose timeline has no song
- **WHEN** the operator chooses Export Showfile
- **THEN** the file downloads at once, with `show.json` only

#### Scenario: Export with unsaved changes
- **GIVEN** a group renamed and not saved, so `*` shows
- **WHEN** the operator exports the show
- **THEN** the file holds the new name and the `*` still shows

### Requirement: Choosing what an export holds
When the show uses songs or imported fixtures, **Export Showfile** SHALL open the **Export Show**
popup, listing **Fixtures** and **Music** with their number of files and size, both ticked, and the
total. **Export** SHALL leave out what isn't ticked. Songs and fixtures missing on this computer
SHALL be named there, and the export SHALL go on without them.

#### Scenario: Leaving the music out
- **GIVEN** the Export Show popup listing 1 fixture file and 2 songs of 40 MB
- **WHEN** the operator unticks Music and presses Export
- **THEN** the file holds `show.json` and the fixture file, and no song

#### Scenario: A song missing on this computer
- **GIVEN** a show opened with one of its two songs skipped
- **WHEN** the operator chooses Export Showfile
- **THEN** the popup shows Music with 1 file and names the missing song, and the export holds the
  other

### Requirement: An exported show opens with its files
**Load Showfile** SHALL open an `.asls` file, whatever its name: its fixtures and songs are added to
this computer, then the show opens, saved, without asking for them. A file already on this
computer SHALL NOT be added twice, and a newer revision of a fixture there SHALL be kept. `.json`
showfiles SHALL open as before.

#### Scenario: On another computer
- **GIVEN** an `.asls` file with an imported fixture and two songs, and a computer with none of them
- **WHEN** the operator loads it
- **THEN** the show opens with its fixture patched and its songs on the timeline, neither Missing
  popup appears, and no `*` shows

#### Scenario: Back on the first computer
- **WHEN** the operator loads the file on the computer that exported it
- **THEN** the show opens and this computer still has one copy of each song and fixture

### Requirement: An export with files left out or damaged still opens
A song or fixture that is not in the `.asls` file, or is damaged there, SHALL be asked for as for any
showfile. When this computer has no room for the files, Studio SHALL say so and keep the show it
had, still playing. An archive without a `show.json` SHALL be refused as not being a showfile.

#### Scenario: Exported without its music
- **GIVEN** an `.asls` file exported with Music unticked
- **WHEN** it is loaded on a computer without its songs
- **THEN** the Missing audio popup asks for them

#### Scenario: No room for the songs
- **GIVEN** a show with an unsaved change, and a computer with no room left
- **WHEN** the operator loads an `.asls` file holding songs
- **THEN** a message names the file and says there is no room left, and the show they had is
  still there with its `*`

#### Scenario: Another kind of archive
- **WHEN** the operator loads a `.gdtf` or `.zip` file that holds no `show.json`
- **THEN** a message names the file and says it isn't a showfile
