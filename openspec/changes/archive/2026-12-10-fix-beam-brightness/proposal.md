# Proposal

## Why

The visualizer's beams look backwards: a Sharpy (3.8°, 7,950 lm), one of the most striking beams on
a real stage, draws as a faint thread, while washes, PARs and blinders fill the haze with bright
fog. Measured on five fixtures side by side and on the demo show: the light per solid angle uses a
softened exponent and is clamped between 0.25 and 4, the light output goes through a square root,
and an LED strobe without lumen data is guessed at 30 lm per watt of its peak power (36,000 lm for a
JDC1). Together they flatten and invert the range. Of four variants tried, the physical one (B)
looked right.

## What Changes

- **Light per solid angle, physically:** a beam's light in the haze and on surfaces scales with
  1 / tan² of its half angle relative to a 25° beam (instead of tan^1.5), clamped only far out
  (0.005 to 200 instead of 0.25 to 4).
- **Light output linear in lumens** relative to 5,000 lm (instead of its square root), from 0.02
  to 20. A 25°, 5,000 lm beam looks as it does today; narrower or brighter beams get brighter,
  wider or weaker ones fainter.
- **Bright spots keep their pattern:** a narrow beam's footprint on the floor or set stays
  readable (gobo, falloff) instead of clipping to white.
- **Bright lenses keep their colour:** a very bright tungsten or coloured lens and its bloom no
  longer turn orange-red.
- **Strobes and blinders without lumen data** are guessed at 15 lm per watt (rated power is their
  peak draw); other fixtures keep 30 lm/W.
- An app check scene of five fixtures holds the calibration.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `visualizer`: beam brightness by field angle and light output; bright footprints and lenses.

## Impact

- Showfile format, unsaved marker, playback, WSC output, web vs Electron: none.
- Visualizer: every show looks different: narrow beams brighter, wide washes and floods fainter.
  Constants and clamps in existing shaders, no added cost per frame.
- The manual's hero and live previews change look; checked.

Manual: `interface/visualizer` (Lights and beams: brightness by light output and beam width).

## Out of scope

- New quality levels, a non-uniform haze, per-fixture brightness overrides.
- Changing the per-beam haze knee or the exposure and haze settings.
