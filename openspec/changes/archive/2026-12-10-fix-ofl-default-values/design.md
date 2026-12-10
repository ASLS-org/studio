## Context

`Channel` starts at `profileChannel.defaultValue || 0`. The GDTF adapter fills `defaultValue` from
each channel's home value; the OFL adapter sets it only for Pan and Tilt (127, fine 128) and never
reads the file's `defaultValue`. The library has 412 non-zero defaults: Pan/Tilt about 200, 48
shutter/strobe channels, then zoom, beam position, rotations, a few colour intensities; one plain
dimmer (adb Europe 105, at 1).

## Decisions

- **Reading the value.** OFL `defaultValue` is a DMX value or a percentage string (`"50%"`). A
  percentage is of the channel's full range: `round(p × 255)` for an 8-bit channel, of 65535 split
  into coarse and fine for a 16-bit one. A number is in the channel's `dmxValueResolution` (the
  file's, else 8-bit for a coarse channel without fine aliases and the finest for one with
  them, per OFL), scaled to the coarse and fine bytes.
- **Pan and Tilt stay centred.** The existing centring wins over the file (most files say 50%
  anyway); Home, aiming and degrees assume the centre.
- **Where it lands.** In the frozen profile channel (`defaultValue`), so `Channel`, a mode change
  (`home`) and loading (unused entries leave the start value) follow with no engine change. Channel `type` keys and `qaIndex` don't change.
- **Intensity rests at the start value.** `Channel.restValue` is set once from the profile's
  start value; `Claims.refreshSlot` no longer records the channel's value when a resting slot is
  taken (loading and recording write channels directly, so their levels became the rest), and the
  slot's `rested` flag, used only for that, goes.
- **Fine bytes.** Each fine channel takes its byte by its alias's place in `fineChannelAliases`
  (the adapter's fine pairing misses some multi-word aliases).
- **Pixel templates.** Template channels carry the template's default to every expanded pixel.

## Risks

- A file whose default is wrong for us (a channel that should start closed) now starts at it; the
  operator sets it as for any value, and scenes store explicit values.
