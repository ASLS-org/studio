# Spec Delta

## ADDED Requirements

### Requirement: A chase can start partway through
A chase started at a position (by a timeline's clip) SHALL begin at once, without waiting for its
Quantize, with its playhead at that position: each lane SHALL play the item under it from the
item's time there, its fades already that far along, and the items before it SHALL NOT play. A
chase so started SHALL loop when asked to, whatever its trigger style, and SHALL follow a new
position given while it plays (a jump) the same way.

#### Scenario: Started at bar 3
- **GIVEN** an 8-bar chase whose item from bar 2 to bar 6 holds a scene with a 1-bar Fade In
- **WHEN** it is started at bar 3
- **THEN** the scene shows at full at once, and the chase's playhead runs on from bar 3

#### Scenario: Jump back
- **GIVEN** a chase started partway through, playing at bar 6
- **WHEN** it is given bar 2
- **THEN** the item at bar 6 ends, and the item under bar 2 plays from its time there

### Requirement: The chase editor's Sequence
The chase editor's panel holding its lanes and items SHALL be titled **Sequence**, so that
**Timeline** names only the mode and its arrangement. It SHALL be drawn by the same timeline
component as the Timeline mode's arrangement (ruler, zoom, playhead, lane heads), and SHALL work
as before: double-click a lane to add an item, drag to move, drag its right edge to resize,
stopping at neighbours, right-click to delete, drag the ruler to zoom, double-click it to reset.

#### Scenario: Opening a chase
- **WHEN** the operator opens a chase in Program
- **THEN** the panel under its settings is titled Sequence

#### Scenario: Same gestures
- **GIVEN** a chase open in Program
- **WHEN** the operator double-clicks a lane at bar 2, drags the new item right and right-clicks it
- **THEN** the item is added at bar 2, moves without covering its neighbours, and is deleted
