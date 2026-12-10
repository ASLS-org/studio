# Design

## Context

Colour previews come from three places, all through `readColor(channels, cells, read)`
(`models/DMX/cell.access.js`), which reads mixing channels only (RGB, CMY, white):

- `views/utils/cue.previews.js`: a Colour scene's picture (`fixtureValue.getColor()`) and its value
  line (`colourName(getColor())`); the chase timeline shares these previews.
- `views/utils/cue.now.js` `familyValue`: the Colour NOW swatch, from the stage's channel values.
- `views/utils/presets.js` `presetColour`: a colour preset's swatch, its look's RGB else its saved
  values through `readColor`.

The visualizer decodes colour fully (`geometry_fixture.js` `applyToBeam`): `ColorPreset` (a macro's
`color`) overrides; additive `ColorIntensity` adds; `ColorSub_*` filters; a `WheelSlot` on an
additive-mixing fixture is a macro used while the mix is off, else a filter; the slot is
`floor(slotNumber) - 1` on `wheels[value.wheel || channel.name]`. Channels reach their capability
with `channel.getCapability(dmx)` and its decoded value with `capability.getValue(dmx)` (a reused
object, read at once). Fixtures keep their profile's `wheels`.

## Goals / Non-Goals

**Goals:** previews show the colour the visualizer shows for wheels and macros; one pure function
used by every preview; no change to what the colour picker, Spread, Record or palettes write.

**Non-Goals:** picking wheel slots from a colour, colour effects on wheels, CTO/CTB tints.

## Decisions

1. **`lightColour(channels, wheels, cells, read)` in `cell.access.js`**, pure, returning
   `[r, g, b]` 0-255, following the visualizer's rules:
   - mix = `readColor(...)` when the cells have mixing channels;
   - a `ColorPreset` value with a colour → that colour, over everything;
   - a `WheelSlot` value → its slot (`floor(slotNumber) - 1`): a Color slot gives its first colour,
     Open gives none; a rotation range gives none (white);
   - additive mixing fixture: the mix when not black, else the wheel colour (a macro), else black;
   - otherwise (CMY or no mixing): base = the mix (CMY) or white, multiplied by the wheel colour.
   `readColor` stays as it is: the colour picker, Spread and palette looks keep reading the mix.
2. **Callers.** `FixtureValue.getLightColour(cells)` and `Fixture.getLightColour(cells)` (next to
   `getColor`) pass their channels, `fixture.wheels` and their reader. `cue.previews.js` uses it
   for the Colour picture and name; `cue.now.js` for the NOW swatch; `presetColour` for a preset
   with no look.
3. **Cost.** Previews are cached per cue (`sharedContent`) and NOW reads at the live ticker's
   rate (25 Hz while playing): one capability lookup per colour channel, no allocation beyond the
   returned array, as `readColor` today.

## Risks / Trade-offs

- A fixture whose wheel data has no slot colours (some OFL files) still previews white for those
  slots: the data's limit, same as the visualizer.
- Value lines name wheel colours through the same nearest-name table as mixed colours ("CTO 260"
  reads as an amber name, not "CTO 260").
