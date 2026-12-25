# Spec Delta

## ADDED Requirements

### Requirement: The show saves its timeline
A showfile SHALL hold the show's timeline: its clips (group, chase, start, length and offset). A
clip SHALL name its chase by its permanent id, so a chase dragged to another row keeps its clips.
The playhead and what plays SHALL NOT be saved, and playing the timeline SHALL NOT mark the show
unsaved. A showfile without a timeline SHALL open with an empty one, without being marked unsaved;
a clip whose group or chase is missing SHALL be dropped when the show opens.

#### Scenario: Save and reopen
- **GIVEN** a timeline with clips
- **WHEN** the show is saved and reopened
- **THEN** the clips are the same, and the playhead is at the start

#### Scenario: Older show
- **WHEN** a showfile saved before timelines is opened
- **THEN** the Timeline mode shows empty lanes and no unsaved marker shows
