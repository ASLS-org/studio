# Design

## Context

How bright a beam looks comes from a few constants in `src/plugins/visualizer`:

- `beam_shading.js` `beamPower(id)` = light output (beam state texel 8.a) × open state (12.y) ×
  `clamp((tan 12.5° / tanHalf) ^ SPREAD_EXPONENT, MIN_SPREAD, MAX_SPREAD)`, with 1.5, 0.25 and 4.
  Every lighting pass reads it: air beams (`air_beams.js`, `air = beamPower × light × uHaze`, then
  a soft knee per beam `air / (1 + air / AIR_KNEE)`, knee 3), surface light (`beamLight`, summed per
  receiver in `stage_lighting.js`, then the scene's tone curve) and floor decals at Low.
- `geometry_fixture.js` writes the light output per beam row: `(flux / REFERENCE_FLUX) ^ POWER_CURVE`
  clamped to `[MIN_POWER, MAX_POWER]`: 5,000 lm, 0.5, 0.1, 3. Spill rows take `SPILL_POWER` of it.
- `fixture_shapes.js` `oflLumens(physical)`: bulb lumens, else power × 30 lm/W, else 3,000 lm.
- `bloom.js`: lens glows (strength from the light output, `rolloff` keeps their hue) and a bloom
  from the air buffer and glows, whose bright-pass is `max(c - uThreshold, 0)` per channel.

Measured (variant exploration on a scratch copy; five fixtures side by side and the demo show):
the haze factor `power × spread` was 5.0 for a Sharpy (capped from 21.8), 0.22 for a wide Aura,
0.67 for a JDC1 (power 2.68 from a 36,000 lm guess, spread floored). Variant B (exponent 2, spread
0.005-200, linear power 0.02-20, knee 3) gave solid narrow shafts, calm wide beams, readable
blinder hits; it also overexposed narrow beams' floor spots and showed orange-red bloom around
bright tungsten lenses.

## Goals / Non-Goals

**Goals:** brightness ordered as on a real stage (per pixel, narrow and powerful first); the 25°,
5,000 lm reference unchanged, so haze and exposure settings keep their meaning; footprints and
lenses that never clip or change hue; no added per-frame cost.

**Non-Goals:** a new haze model, new quality levels, per-fixture overrides, changing exposure,
haze density or the per-beam air knee.

## Decisions

1. **Solid angle with the physical exponent.** `SPREAD_EXPONENT` 2, `MIN_SPREAD` 0.005,
   `MAX_SPREAD` 200 (`beam_shading.js`). The constants are emitted with enough decimals
   (`toFixed(4)`), since 0.005 rounds to 0.01 at two. Reference beam (tan 12.5°) stays at 1.
2. **Linear light output.** `POWER_CURVE` 1, `MIN_POWER` 0.02, `MAX_POWER` 20
   (`geometry_fixture.js`). 5,000 lm stays at 1. The per-beam air knee (3) stays: variant C showed a
   higher knee blows out where beams cross.
3. **Lumen guess by category.** `oflLumens(physical, category)`: 15 lm/W for the `Strobe` and
   `Blinder` categories (rated power is peak draw), 30 lm/W otherwise (`fixture_shapes.js`; the
   caller passes the profile's category).
4. **Surface light gets its own soft knee per beam, above normal brightness.** In `beamLight`,
   a beam's light on a surface is left as it is up to `SURFACE_START` (4), and above it rises
   softly toward `SURFACE_START + SURFACE_KNEE` (8) before receivers sum it. A 25°, 5,000 lm beam
   6 m away (2.75) is untouched; a Sharpy spot ends near 8, about where the old renderer drew it,
   so its gobo and rim stay readable instead of bleeding to a white disc (the lighting buffer is
   upsampled, so very bright values spread into a gobo's gaps). Tuned on the demo's Nebula floor:
   a plain knee of 60 left white discs, a plain knee of 4 brought the gobos back but dimmed the
   reference by 40%. Alternative rejected: keeping the old clamps for surfaces only: footprints
   would stay inverted (wide floods brighter per area than narrow spots).
5. **Hue-keeping bright-pass.** `BRIGHT_FRAGMENT` thresholds on the brightest channel and scales the
   colour: `c * max(peak - t, 0) / peak`, so bloom keeps the beam's hue (it already pales through
   `rolloff` where it composites). Lens glows already use `rolloff`; if the shift remains there,
   their strength clamp (`GLOW_STRENGTH`) is checked against the new, larger light outputs.
6. **Calibration check.** An app check scenario loads the five-fixture scene (Sharpy, Aura narrow,
   Aura wide, Generic PAR RGBW, JDC1, at full pointing up) and reads the beam state rows (power ×
   spread per beam: Sharpy > Aura narrow > PAR > Aura wide, JDC1 below the Sharpy), then reads the
   canvas right after a render (`renderer.getContext().readPixels`) across each shaft at 3 m:
   the Sharpy's peak brightest, and a Sharpy gobo on the floor keeps dark parts darker than lit
   ones. Pixel reads run at Medium quality in headless Chrome (software WebGL); thresholds are
   ratios, not absolute values.

## Risks / Trade-offs

- Every show changes look; wide-wash rigs get darker. Exposure (saved per show) is the operator's
  answer; the manual says 100 is physical.
- The manual's hero and previews change; `docs:manual:check` must pass and the hero is compared
  before and after by screenshot.
- Software WebGL in the checks renders slowly and approximately: pixel checks use ratios with
  margins and sample several pixels.
- Fixtures with wrong OFL lens data (a wash listed as 2°) now look very bright; that's the data's
  fault and shows up in the visualizer, which is useful.
