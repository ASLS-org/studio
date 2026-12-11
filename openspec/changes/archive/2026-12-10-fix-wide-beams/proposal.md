## Why

Wide fixtures don't read in the visualizer. Seen from in front, at Medium quality (the usual
level), a blinder or strobe aimed at the camera shows a dark disc in its haze. Seen face-on, a
4 x 100 W blinder glows no more than a Sharpy's lens, so the demo's blinders and strobes look tame,
and LED blinders are rated as xenon strobes (15 lm/W).

## What Changes

- **No dark disc:** at Medium, the soft gobo in the haze is read where the light along the view
  comes from, not at the point nearest the beam's axis (which, looking up a beam, lies by the lens
  outside the gobo and darkened the haze to 40%). Open beams are no longer softened at all.
- **Glare follows the beam:** a lens seen from inside its own beam glares, larger and brighter
  with the fixture's light output; outside it, the lens only glows dimly. A wide beam glares from
  anywhere in its cone, a narrow one only on its axis.
- **Blinders count 30 lm/W** like other fixtures without lumen data; only strobes (rated at their
  peak flash) keep 15 lm/W.

## Out of scope

- How the haze spreads a wide beam's light (the `fix-beam-brightness` balance stays).
- Blinder and strobe levels in the demo show (looked at once this is in).
- Glare from cells that only glow (pixels, panels).

## Capabilities

### New Capabilities

### Modified Capabilities
- `visualizer`: "Bloom and lens glow" (glare from inside the beam), "Brightness follows the
  fixture's light output" (blinders at 30 lm/W), "Gobos show in the haze at High quality" (Medium's
  soft gobo never darkens a beam seen along it).

## Impact

- Code: `src/plugins/visualizer/air_beams.js` (soft gobo), `bloom.js` (glow size, strength and
  facing from the beam's field), `fixture_shapes.js` (blinder lumens).
- Showfile format: none. Unsaved marker: none. Live playback, WSC output: none.
- Visualizer: wide fixtures seen from the audience glare; no dark discs at Medium; blinders
  without lumen data about twice as bright.
- Web vs Electron: same.
- Manual: `interface/visualizer` (brightness and glare paragraph); `docs:manual:check` for the
  visualizer previews.
