## MODIFIED Requirements

### Requirement: A group's colour and its chases
A chase SHALL show, from the most specific: its own colour, if it has one; else its section's
colour, once that section is named (see master: Sections are named and coloured); else its group's
colour. A new chase SHALL have no colour of its own (its Color reads **Automatic**), and choosing
a colour in its settings SHALL give it one (Automatic takes it back). Changing a group's colour
SHALL change the chases following it, and no other. Wherever a chase's colour shows (its cell, its
editor, a console key's swatch, the target picker), it SHALL be that colour. Opening or selecting
a group SHALL change no colour.

#### Scenario: Chases with their own colours
- **GIVEN** group Ring in violet, its chases Halo in blue (its own) and Fade on Automatic, their
  sections unnamed
- **WHEN** the operator sets Ring's Color to Teal
- **THEN** Fade is teal, and Halo stays blue

#### Scenario: A named section colours its row
- **GIVEN** Ring's and Floor's chases on row 3 on Automatic, and section 3 unnamed
- **WHEN** the operator names section 3 Chorus
- **THEN** both chases take Chorus's colour; a chase on row 3 with a colour of its own keeps it

#### Scenario: A rack of chases
- **GIVEN** a show whose sections are all unnamed
- **THEN** every chase on Automatic shows its group's colour, and the grid reads as its columns

#### Scenario: Clicking through groups
- **GIVEN** the demo show, its chases coloured by their sections
- **WHEN** the operator clicks Ring, Floor, then Ring again in the group pool
- **THEN** every chase keeps its colour, and the show stays saved
