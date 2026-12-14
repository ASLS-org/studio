## ADDED Requirements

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
