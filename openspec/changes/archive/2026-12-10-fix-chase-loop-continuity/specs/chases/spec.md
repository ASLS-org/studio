## MODIFIED Requirements

### Requirement: Chase items start and end their cues

When the chase's playhead enters an item, the item's cue SHALL start with its own Fade In, from
the item's start. The cue's Fade Out SHALL end at the item's end. The item's length SHALL set how
long the cue plays, never its fade times. When an item is shorter than its cue's Fade In and Fade
Out together, both SHALL shrink in proportion to fit it. In a Loop chase, an item that reaches the
chase's end and an item of the same cue starting at bar 0 SHALL play as one across the loop: the
cue SHALL keep playing without a new start, without the end item's Fade Out and the start item's
Fade In, an effect's time running on. The chase's first pass SHALL fade its start items in as
usual.

#### Scenario: Stretching an item

- **WHEN** an item holding a scene with a 1-bar Fade In is stretched from 2 to 8 bars
- **THEN** the scene still reaches its values 1 bar after the item starts, and holds them longer

#### Scenario: Effect in a chase

- **WHEN** a chase plays an item holding a Layer effect with a 1-bar Fade In and Fade Out
- **THEN** the effect fades in over the item's first bar and fades out over its last bar

#### Scenario: A One Shot chase ends

- **WHEN** a One Shot chase reaches its end while an item's cue is fading out
- **THEN** that cue reaches the end of its Fade Out before the chase stops

#### Scenario: Short item

- **WHEN** an item 1 bar long holds a scene with a 1-bar Fade In and a 1-bar Fade Out
- **THEN** the scene fades in over the first half bar and out over the second

#### Scenario: A whole-loop item holds

- **GIVEN** a 4-bar Loop chase whose only item, a dimmer scene at 70 with a 4-bar Fade In and an
  8-bar Fade Out, spans the whole chase
- **WHEN** the chase plays for three loops
- **THEN** the level rises to 70 over the first loop and stays at 70 through the next two

#### Scenario: An override stays on top

- **GIVEN** a 1-bar Loop chase holding a white Colour scene over the whole loop
- **WHEN** a red Layer Colour scene is started on the same fixtures and the chase loops twice
- **THEN** the fixtures stay red until the red scene is released, then go back to white

#### Scenario: Steps still take over

- **GIVEN** a 1-bar Loop chase stepping white then red Colour scenes each half bar
- **WHEN** a blue Layer Colour scene is started on the same fixtures
- **THEN** the next step of the chase takes Colour back from blue

### Requirement: Chase item fade preview

A chase item SHALL draw its cue's Fade In curve over the Fade In time from the item's start, a flat
line while the cue holds, and its Fade Out curve over the Fade Out time up to the item's end,
shrunk as playback shrinks them. An item whose cue's fade times are 0 SHALL draw a flat line over
the whole item. An edge where an item continues across a Loop chase's loop SHALL draw flat.

#### Scenario: Preview follows the fade times

- **WHEN** an item 4 bars long holds a scene with a 1-bar Fade In and a 2-bar Fade Out
- **THEN** the item draws the Fade In curve over its first bar, a flat line over the second, and
  the Fade Out curve over its last 2 bars

#### Scenario: Whole-loop item

- **WHEN** a Loop chase's only item spans the whole chase
- **THEN** the item draws a flat line from start to end
