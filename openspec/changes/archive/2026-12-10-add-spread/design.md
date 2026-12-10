# Design

## Context

See proposal.md for why. Studio already knows each fixture's pan and tilt ranges in degrees
(`angleRange` in `models/DMX/cell.access.js`). Fixtures store a position (metres) and a rotation
(degrees), and the visualizer turns pan and tilt into a beam direction. What was missing is the
way back: from a spot or a direction to the pan and tilt that point there.

## Decisions

1. **`models/DMX/aim.js`, pure maths, checked against the visualizer.** It lives in the engine
   because presets use it. The visualizer's frame:
   - Z is up; rotation 0 points the beam up; rotation X 180° hangs the fixture.
   - The beam runs along the head's −Z axis, rotated by the body, then pan about Z, then tilt
     about X.
   - +pan turns the beam one way for OFL fixtures and the other for GDTF (measured in the app: a
     hung MAC Aura and the generic GDTF spot drew their beams exactly at three floor targets).

   It provides `rangesOf`, degrees ↔ DMX, `beamDirection` / `onFloor`, `aimAt` / `aimDirection`
   (the in-range solution nearest the current angles) and `fixtureValue`, which allows for
   *Invert pan*, *Invert tilt* (16-bit inversion included) and *Swap pan/tilt*.

2. **Pan/Tilt in degrees, with Fine.** The widget takes the first selected fixture's `ranges`. A
   degree typed or dragged sets coarse and fine; a Fine field keeps its coarse byte. **Set fine
   channels** greys the degree fields, enables Fine, and makes the pad move the pink fine tick,
   as before. The widget still emits DMX, so the panels' handlers don't change.

3. **Aimed presets.** A position preset's `look` may be `{ aim: {x, y, z} }`. `Palette.lookFor`
   then computes each fixture's pan and tilt with `aimDirection` and `fixtureValue`; a fixture
   that can't point there takes nothing. Home is a plain look at the centre (127 + 128/255).
   The three are added to the demo, blank and manual showfiles, so they behave like any preset.
   Rows draw `presetAim` (the preset on its first saved fixture, else the show's first moving
   head) with `uk-cue-picture` dots, as scene tiles do.

4. **OFL Pan and Tilt start at the centre.** The OFL adapter sets `defaultValue` 127 on coarse
   Pan and Tilt and 128 on their fine channels. GDTF keeps its home values; other OFL channels
   stay at 0. Loading a scene still writes its values onto the fixtures, so this shows on new
   patches and on shows without position scenes.

5. **Spread per widget.** `uk-widget`'s `action` takes an array (opt-in): Pan/Tilt and the colour
   picker show SPREAD before ADD. The channels widget's menu adds **Spread…** (more than one
   fixture selected). Each opens its popup (`modifier.popup.spread.position|colour|channel.vue`).
   The panel hands a **target** (`views/utils/spread.target.js`):
   - `stageTarget`: writes through `Programmer.run`; `begin` snapshots, `cancel` restores.
   - `sceneTarget`: writes the scene's fixture values with History paused (unlinking the
     family's preset); `cancel` restores them; `apply` restores, then writes again inside
     `History.step('Spread')`, so Undo takes it back in one step.

6. **Position path.** The points as drawn are kept plus an offset, a width factor and a turn
   about Z, applied around their middle (`spread.js`: `adjustPoints`). `pathSpots` spreads the
   fixtures by length: Line joins the points, Curve is a Catmull-Rom curve, Point uses the
   first. The map (`modifier.spread.map.vue`) floats its view choice and zoom on the drawing. The
   points are a `uk-list` (drag to reorder); Point mode greys the unused rows, Width and Turn.

7. **Colour** stops are `{ at, rgb }` on a fixed-width bar (`modifier.spread.gradient.vue`).
   **Over: Cells** writes every cell of every fixture in order with `setColor(rgb, [cell])`.
   Colour and channel spreads use `spreadFactors` (Line, or From centre: `|i − mid| / mid`).

## Risks / Trade-offs

- [A profile without angle ranges] → default 540° and 270°; the map shows where Studio thinks
  the beam lands.
- [A mixed selection] → Pan/Tilt shows the first fixture's degrees; the others get the same
  angle, as before.
- [An existing show without position scenes] → its OFL heads now open centred, not in a corner.
- [An aimed preset's picture] → drawn for one fixture, so Down and Home look alike on hung heads.
