## MODIFIED Requirements

### Requirement: Every playback control is a target
The show SHALL offer one list of control targets, rebuilt from the show whenever it is read:
- every cue of every group, and every chase of every group (kind **trigger**);
- every section (Master row) that holds a chase in at least one group (kind **trigger**), named
  after the section ("Chorus", or "Section 3" unnamed), and **GO** and **Back** (kind
  **trigger**);
- each group's knob (kind **level**, DMX 0–255), Isolate and Blackout (kind **toggle**), and
  Release (kind **trigger**);
- the grand master (kind **level**, DMX 0–255), DBO (kind **toggle**) and Release all (kind
  **trigger**);
- Play/Pause (kind **toggle**), Tap (kind **trigger**) and BPM (kind **level**, 20 to 300 BPM).
Each target SHALL have an address, a name as the app shows it (a cue's or chase's name with its
group's, a section's name, "Ring · Knob", "Grand master") and, for a group's targets, the group's
colour. A section's address SHALL stay its row's (`lighting.master.row.<n>`) whatever its name.
Fixture channels, the programmer and edit fields (fade times, cue settings) SHALL NOT be targets.

#### Scenario: The demo's targets
- **GIVEN** the demo show
- **WHEN** the targets are listed
- **THEN** every cue and chase of every group, every section with a chase, GO and Back, each
  group's knob, Isolate, Blackout and Release, the grand master, DBO, Release all, Play/Pause, Tap
  and BPM are listed once each

#### Scenario: A renamed section keeps its binding
- **GIVEN** a console key bound to section 3
- **WHEN** section 3 is renamed Chorus
- **THEN** the key still drives section 3, and reads Chorus
