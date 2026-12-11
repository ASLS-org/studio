# Design

## Context

See proposal.md for why. Today `models/DMX/record.js` reads only `channel.programmed`, lists only
groups whose fixtures hold hand-set values (`Record.recordable`), and after writing it plays the
scenes with `Cue.startAtFull()` and clears the recorded channels from the programmer. The popup
(`toolbar/_popups/popup.record.vue`) is opened from Preferences → Record, Ctrl+Shift+R (a menu
shortcut) and the channels widget header. Clear programmer is also a Preferences item whose menu
entry carries the Ctrl+Shift+C shortcut.

A channel keeps three values: `parked`, `programmed`, and `value.DMX` (what playback settled on the
last tick, effects included, before the masters). The masters are applied only when a universe
packs its frame (`Universe.packFrame`).

## Goals / Non-Goals

**Goals:** record what the fixtures send now, before the masters; offer Record at any time; move
Record and Clear to the toolbar; change nothing on stage when recording.

**Non-Goals:** recording into palettes, recording an effect as an effect, Spread.

## Decisions

1. **The value recorded is `programmed ?? value.DMX`.** This is `channel.output` without the
   parked value, so a parked channel gives what is under it. It is read once, when the operator
   confirms, from the raw channel (no per-tick cost). Reading the packed frame instead was
   rejected: it carries the masters and only exists per universe.
   Fine channels are read the same way, so 16-bit positions are kept.

2. **Every channel of a ticked family is written**, not only channels that differ from rest. A
   recorded look must play the same whatever else is running. Writing only "changed" channels
   would let an older cue's values show through.

3. **The fixtures recorded** come from the popup: Selected (`$view.universeFixtures` that are in
   the group's fixture pool) or the group's whole fixture pool. `Record.record()` takes the
   fixture list as an argument instead of finding it through the programmer.

4. **`Record.recordable(groups)` becomes `Record.families(fixtures)`**, returning:
   - the families those fixtures have, in family order;
   - the families among them holding hand-set values (the families ticked at first).

   The popup lists every group of the show; the group open in the group view is chosen first, else
   the first group holding a selected fixture, else the first group.

5. **No playback after recording.** Drop the `startAtFull()` call and the programmer release.
   `Cue.startAtFull()` then has no caller and is removed. The palette link keeps working:
   `Palettes.heldPalette` still reads the programmer's links, and hand-set values stay there.

6. **Toolbar blocks.** RECORD and CLEAR are toolbar blocks like TAP TEMPO (same container class,
   hover and active states), placed after it. A greyed block uses `--secondary-light` text and
   `cursor: not-allowed`, the kit's disabled look. CLEAR's count reads
   `Programmer.state.held.length`, which is already reactive. The two shortcuts move from the
   Preferences items to `$keyboard.addShortcut` in the toolbar's `mounted`, like Redo and Space,
   and are removed in `beforeUnmount`.

7. **The channels widget** drops its `record` header action and its `record` event. Its parent
   (the universe fragment) stops listening for it.

## Risks / Trade-offs

- [Recording a whole group for every family writes many channels] → only the ticked families are
  written, and the families ticked at first are the hand-set ones when there are any.
- [An effect is recorded at one instant, which may not be the frame the operator wanted] →
  pausing the show (Space) freezes the stage first. The manual says so.
- [Hand-set values now stay after recording, so the scene doesn't show as the channel's source] →
  this matches consoles. The toolbar's CLEAR count makes leftover values visible.

## Migration Plan

Nothing is saved differently: older showfiles load as before.
