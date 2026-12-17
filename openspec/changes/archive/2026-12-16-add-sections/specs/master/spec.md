## ADDED Requirements

### Requirement: Sections are named and coloured
The group pool's master column SHALL be titled **Sections**, each row a section showing a colour
mark and its name before its play button and number. An unnamed section SHALL read "Section" and
its number. Every section SHALL have a colour: the palette's, in row order, until one is picked;
a section moved keeps its colour. Once named, its colour SHALL be its row's chases' (see grouping:
A group's colour and its chases). A click (or a right-click) on a section's name SHALL open a **Section** popup with its
**Name** and **Colour** (a colour of the palette), applied with OK as one undo step that
marks the show unsaved; Cancel, or closing it, SHALL change nothing.

#### Scenario: Naming the chorus
- **WHEN** the operator clicks section 3, types "Chorus" as its Name and clicks OK
- **THEN** the row reads Chorus, Undo brings back "Section 3", and the show is marked unsaved

### Requirement: GO and Back
The master column SHALL show **◀** (Back) and **GO** in its free Isolate place. GO SHALL start the
first section after the one playing, else after the last one started, else the first, skipping
rows without a chase in any group; Back the last one before. Each SHALL be a section's press
(each chase on its own Quantize). Past the last section GO SHALL be dimmed and do nothing; before
the first, Back. Neither SHALL be an undo step or mark the show unsaved.

#### Scenario: Running the show
- **GIVEN** sections 0, 1 and 3 hold chases, and section 1 plays
- **WHEN** the operator clicks GO, then GO again
- **THEN** section 3 starts on its chases' Quantize, and the second GO does nothing, GO dimmed

### Requirement: Sections stop or keep a group without a chase
An empty cell of a group on a section SHALL say what the group does when the section starts:
**stop** (the default; its stop square) or **keep** (it plays on; a dashed square). A right-click
on the empty cell SHALL switch it, as one undo step marking the show unsaved; a click on its square
SHALL still stop the group's chases at once.

#### Scenario: Blinders keep through the bridge
- **GIVEN** the Blinders have no chase on section Bridge, their cell set to keep, and their chase
  of section Chorus playing
- **WHEN** the operator starts Bridge
- **THEN** the Blinders' chase plays on while the other groups hand over

### Requirement: Reordering sections
A section SHALL be reordered as a list's row: its number shows a grip while the pointer is on the
section, with a hand cursor; dragged by it (a closed hand until the drop, wherever the pointer
goes), the section follows the pointer and the sections it passes slide aside;
dropped, it takes that place and the sections between shift by one, with their names, colours,
kept cells and, in every group, their chases. It SHALL be one undo step ("Move Section"), and a
playing section SHALL keep playing at its new place.

#### Scenario: Moving the bridge
- **WHEN** the operator drags section 6 by its grip to section 4's place
- **THEN** it becomes section 4, sections 4 and 5 become 5 and 6, and each group's chases move
  with their sections

## MODIFIED Requirements

### Requirement: Master rows start and stop
A section's button (a Master row's) SHALL start the chase on that row in every group, as one press
(see playback: the last press wins), and a second click SHALL stop them at once. A row started while another row
plays SHALL take over group by group: each group's playing chase SHALL keep playing until that
group's chase on the new row begins (after its Quantize), and a group with no chase on the new row
SHALL keep playing until the first of the new row's chases begins, then stop, unless its empty cell
is set to keep (see Sections stop or keep a group without a chase). When every chase of the row has
ended on its own, the row SHALL no longer be playing: its button SHALL go dark, and the next click
SHALL start the row again. Starting a row SHALL NOT release cues played by hand: it takes over the
families its chases play, and Release gives the rest back.

#### Scenario: Restart after the chases end
- **GIVEN** a Master row whose chases are One Shot
- **WHEN** the row is started, its chases end, and the operator clicks the row's button
- **THEN** the row's chases start again, and its button lights

#### Scenario: Next section on the bar
- **GIVEN** row 1 playing in every group, its chases on Quantize **1/1** at 120 BPM
- **WHEN** the operator clicks row 2 half a bar before the next bar
- **THEN** row 1's chases keep playing until the bar, and row 2's chases begin on it while row 1's
  stop

#### Scenario: A group with nothing on the new row
- **GIVEN** row 1 playing in groups A and B, and only group A has a chase on row 2
- **WHEN** the operator clicks row 2
- **THEN** group B's chase stops when group A's row 2 chase begins, not at the click
