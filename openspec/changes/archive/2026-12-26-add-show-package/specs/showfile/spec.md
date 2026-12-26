# Spec Delta

## ADDED Requirements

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
