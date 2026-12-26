# Spec Delta

## MODIFIED Requirements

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
