# Design

## Context

`Claims.settle()` writes each live slot's channels as `base + (target - base) * k`: `target` the
top token's value, `base` the under token's value, else rest (Intensity) or `fromValue` (the stage
when the slot last changed), `k` the fader token's factor. `refreshSlot` (a new top) and
`retarget` (a top starting to fade out) snapshot `fromValue = current` but `k` keeps going from
where it was, so the formula's value at that moment isn't what the stage shows: a release at
k = 0.53 restarts from `fromValue + (target - fromValue) * 0.53`, a jump. A re-cue while fading
out (`releasing` back to false) isn't seen by the merge at all. Measured on Wash 1 L with Red Out
(red channel): 137 → 200 at a stop mid-fade-in, 137 → 183 at a re-press, the same on the previous
unit's commit.

## Decisions

1. **A correction per channel, shrunk over the rest of the fade.** On every hand-over of a slot
   (`refreshSlot` with a new top, `retarget`, and a top turning back from releasing), `anchor`
   records `k0` (the fader's factor then) and each non-snap channel's
   `offset = current - formula(k0)`. `settle` adds `offset * frac`, with `frac = k / k0` while the
   top fades out and `(1 - k) / (1 - k0)` while it fades in (0 when `k0` leaves no room), and drops
   the offset once `frac` reaches 0. The value starts at the stage and ends where the formula
   ends; with a still `under`, it is exactly linear in `k`, like the formula. Raw numbers on the
   channel and slot: no allocation, one multiply per corrected channel per tick.
   *Alternative:* re-basing `base` so the formula meets the stage, rejected: with a live `under`
   (an effect) the base moves every tick.
2. **Releasing back to playing is a hand-over.** `Claims.close` already calls `handBack` when a
   token starts releasing; it now anchors the token's slots when it stops releasing too.
3. **A covered cue's press fades it back.** `Cue.assertHand` restarts its fade-in from 0 (the
   Fade master's time read now, else the cue's Fade In) and asserts its token; the slot's
   hand-over anchors at `k0 = 0`, so the look fades from the stage to the cue. Chases keep
   `Chase.assert` (no restart).
4. **Hold is momentary.** `Cue.hold()` remembers whether it started the play (`heldPlay`, raw);
   a cue already playing is asserted when covered and otherwise left alone. `letGoHold()` stops
   only a play the hold started (Temporary cues: always, as before). `Targets.press` sends a held
   press to `hold()`; `Targets.release` lets any cue go through `letGoHold()`; the console's Hold
   key releases its target and presses again only when the release isn't taken (chases, toggles).
   `toggle()` clears `heldPlay`, so a toggle during a hold owns the play.

## Risks / Trade-offs

- [Every playback path goes through the merge] → the checks covering it (`rules`, `families`,
  `loops`, `timing`, `targets`, `console`, `demo`) run, plus a new `smooth` scenario sampling
  every tick of a wash through hand-overs and failing on a jump.
- [A correction left on a channel that stops being live] → offsets are cleared when a slot goes
  to rest and at `Claims.reset()`.
