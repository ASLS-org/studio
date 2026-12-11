# Proposal

## Why

Every fade blends every channel. That suits a dimmer or a pan, not a channel made of separate
steps: a colour wheel fading from Open to Red rolls through every slot between, a gobo wheel
through gobos, a shutter fading to a strobe through pulse and random ranges. It looks broken.
Consoles make such channels **snap** while the rest fades. Found in the demo show's Sharpys.

## What Changes

- During any fade (a cue's Fade In and Fade Out, chase items, a Replace cue taking over, a cue
  handing a family back), a **snap channel** jumps instead of fading:
  - a cue fading in sets it at once, at the start of the fade;
  - a cue fading out keeps it until it has faded out, then it goes back to what is underneath
    (a colour stays while its light dims).
- Snap channels: colour, gobo and effect wheels and their rotation, prism and prism rotation,
  shutter and strobe modes, colour macros and presets, effects, control channels, and any channel
  mixing separate ranges. Still fading: intensity, colour mixing (RGB, CMY, white, amber), colour
  temperature, pan and tilt, zoom, focus, frost, iris, blades. A dimmer channel always fades, even
  with a strobe range at its top.
- Decided per channel from the fixture's data when it is patched or loaded. Nothing is saved.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `playback`: how separate-step channels behave during fades.

## Impact

- Showfile format: none (nothing saved; older shows play their fades with snapping).
- Unsaved marker: none. Live playback: one check per channel in the merge pass, no allocation.
- WSC output: snap channels send their new value at the start of a fade, not a ramp.
- Visualizer: wheels, gobos and shutters change at once instead of rolling.
- Effects: a wave on a snap channel still plays its wave; only the cue's own fades snap it.
- Web vs Electron: none.

Manual: `programming/scenes` (Fade In and Fade Out).

## Out of scope

- Choosing per channel whether it snaps or fades (a UI override), snapping at a chosen point of the
  fade, and move-in-black (preparing a fixture's wheels while it is dark).
- Fades of channels with no family (they don't fade today).
