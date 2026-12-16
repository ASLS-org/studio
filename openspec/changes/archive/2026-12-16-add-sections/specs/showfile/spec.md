## ADDED Requirements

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
