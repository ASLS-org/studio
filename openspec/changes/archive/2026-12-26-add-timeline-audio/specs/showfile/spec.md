# Spec Delta

## ADDED Requirements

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
