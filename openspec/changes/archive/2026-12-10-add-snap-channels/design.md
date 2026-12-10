# Design

## Context

Fades are done in one place: `Claims.settle()` (`models/DMX/claims.js`) writes each live slot once
per tick from its top token, and while the slot's fader runs (`k < 1`) it writes
`base + (target - base) * k`, where `base` is the token underneath (`under`), else the rest value
when the top is releasing, else the channel's `fromValue`. Fading in, `k` rises to 1; releasing
(Fade Out, a chase item's fade out), it falls to 0 and the slot then hands over to `under` or rests.
Scenes, effects and chase items all reach the stage through this pass, so a rule there covers
every fade. Writes with no writer (scene editing, loading) and the programmer never fade.

Channels already carry runtime, never-saved properties set by the fixture when its channels are
built (`Fixture.setupFamilies` → `setupScales`: `family`, `slot`, `scale`, `coarse`). Profile
channels carry a GDTF `attribute` and `capabilities` with an OFL capability `type` (both adapters
produce them: OFL natively, GDTF through `capabilityData`).

## Goals / Non-Goals

**Goals:** separate-step channels never pass through intermediate values during a fade; the
decision costs nothing per tick; same rule for OFL and GDTF fixtures.

**Non-Goals:** a per-channel override, a configurable snap point, move-in-black, fades of
channels with no family.

## Decisions

1. **The rule lives next to `scaleOf` in `families.js`: `snapOf(channel)`**, pure, from the
   channel's attribute and capability types, so it can be checked without a fixture:
   - **Level channels always fade** (`scaleOf(channel) === 'level'`): a dimmer whose top range
     strobes must still fade; snapping it would break every fade on such fixtures.
   - **Fade** when the attribute is continuous (`Dimmer`/`Intensity`, `Pan`, `Tilt`, colour mixing
     `ColorAdd_*` / `ColorSub_*` / `ColorRGB_*`, `CTO` / `CTC` / `CTB`, `HSB_*` / `CIE_*`, `Zoom`,
     `Focus<n>`, `Frost<n>`, `Iris<n>`, blades and shapers) **and** every capability other than
     `NoFunction` has a continuous type (`Intensity`, `ColorIntensity`, `ColorTemperature`, `Pan`,
     `Tilt`, `Zoom`, `Focus`, `Frost`, `Iris`, `BeamAngle`, `BeamPosition`, `Blade*`, `Generic`).
     So `Frost1` with a `FrostEffect` range, or `Iris1` with an `IrisEffect` range, snaps.
   - **Snap** everything else: wheels (`Color<n>`, `Gobo<n>`, `Gobo<n>Pos*`, `Effects<n>`),
     prism and its rotation, `Shutter<n>` / strobe attributes, colour macros, control channels.
   - Alternative rejected: capability types alone. GDTF maps unknown functions to `Generic`, which
     would snap a GDTF CTO or zoom; the attribute is the reliable first test.
2. **`Fixture.setupSnaps()`, called from `setupFamilies()` after `setupScales()`**, sets
   `channel.snap` on coarse channels; fine channels take their coarse channel's (they are never
   merged on their own: 16-bit values arrive as one fractional value on the coarse channel).
   Runtime only, never in `showData`, rebuilt on mode change like the families.
3. **`settle()` branches once per channel:** when `k < 1` and `channel.snap`, write `target` while
   the top is fading in, and while it is releasing write `target` too (its own value) until the
   release ends; when the release ends the slot's top changes and the next pass writes the new top
   or the rest at `k = 1`. Replace taking over is a fade in of the new top: it snaps at the start.
   No allocation, one boolean read per channel in the existing loop.
4. **Effects are untouched:** a wave on a snap channel writes its value each tick; only the cue's
   fade blending (this pass) is skipped for that channel.

## Risks / Trade-offs

- A fixture whose data tags a continuous control with a discrete attribute or type will snap
  where it used to fade (e.g. an OFL `Effect` channel used as a speed). Accepted: snapping is
  never visually broken, rolling through ranges is.
- A releasing cue keeps its wheel colour until it has faded out: with a long Fade Out over a
  dark stage this is what operators expect; over another lit cue the colour changes at the end of
  the fade rather than the start. Consoles do the same by default.
- The test show's cues (MAC Aura) have a `ColorMacro` channel and shutters: app check values read
  mid-fade on those channels change; scenarios that assert them are updated with this change.
