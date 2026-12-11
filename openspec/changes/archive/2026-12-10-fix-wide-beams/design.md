## Context

- `air_beams.js` MODE 1 (Medium) multiplies the closed-form haze by `0.4 + 0.6 * goboAt(...)` at
  `closest`, the ray's closest approach to the axis clamped to its segment in the cone. Looking up
  a beam from inside it, that point lies by the apex, its disk coordinate past 1: `goboAt` returns
  0 and a disc of haze drops to 40% (seen on the demo's JDC1 strobes and CUEPIX blinders, Medium
  only; Low has no gobo term, High raymarches).
- `bloom.js` sizes each lens glow `clamp(lens × 2.5, 1 cm, 35 cm)`, scaled by intensity and
  `0.6 + 1.4 × facing³`, strength `clamp(output, 0.6, 1.6)`, faded by `0.15 + 0.85 × facing³`
  away from the axis whatever the beam's width.
- `fixture_shapes.js` `oflLumens` uses 15 lm/W for categories Strobe and Blinder. The bundled
  library's strobes and blinders are almost all LED; strobes are rated at their peak flash,
  blinders burn continuously.

## Decisions

- **Soft gobo point.** Sample at the point of the segment that carries the most light (the end
  nearest the lens, by the inverse-square falloff), whose disk coordinate is the ray's direction
  seen from the apex, clamped inside the disk. Seen from the side it stays near today's point;
  seen along the beam it shows the pattern the eye would see. An open slot (no pattern) skips the
  term.
- **Glare.** The glow's facing term becomes the beam's own profile: full while the camera is inside
  the field angle, then falling off over a few degrees outside it, down to a dim side glow. Inside
  the beam, size and strength grow with the light output (log scale, so a 30,000 lm blinder glares
  without washing the frame), above today's caps for the face of large sources (up to about 1 m).
  Cells that only glow keep their behaviour.
- **Lumens.** Only a fixture whose main category (the first listed, the only one the profile
  keeps) is `Strobe` uses 15 lm/W; blinders, whatever else they list, count 30.

## Risks

- A brighter glare can bloom over the stage from the audience: tuned against the demo from the
  audience and from the default camera, with review screenshots before the full check.
- `app:check --only brightness` expects the order of beams; the blinder's change in lumens must
  keep it (shaft order is per solid angle, so a 60° blinder stays below a Sharpy).
