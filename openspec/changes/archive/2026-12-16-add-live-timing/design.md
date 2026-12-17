# Design

## Context

See proposal.md for why. Today:
- A hand play (`Cue.cue(true)`, from the cue pool's `trigger()`, `Targets.press`, `hold()`) takes
  `cue.claim` and fades with `computeFadeFactor`, which reads `fadeInMS` / `fadeOutMS` (the cue's
  `Fade.duration` × `Live.barDuration`). `cue(false)` decides between fading out and stopping now
  on `fadeOut.duration > 0`; a One Shot end does the same in `_update`.
- Chase items fade through `itemFades(lengthMS)` and the lane's `play`, never `computeFadeFactor`.
- `Targets.read` for a cue says `active = cue.state || cue.chaseActive || cue.holdsItem`, and its
  `covered`, `coveredBy` and `assert` go over every claim (`cue.claims`: hand and items).
  `Targets.press` calls `cue.trigger()`, which clears a look an item left when the cue isn't
  played by hand.
- A console Hold key on a non-Temporary target presses on down and again on up; a Temporary cue
  goes through `hold()` / `letGoHold()`.
- Console knobs and faders show their value as a number at the bottom (`line`); double-click on
  a widget is unused (the grid's empty space uses it to add a widget, `@dblclick.self`).

## Goals / Non-Goals

**Goals:** the Fade master and Snap as runtime state the engine reads at a hand play's start and
stop; cue targets that see only the hand play; stepped level targets on knobs and faders.

**Non-Goals:** any change to `itemFades`, chases, sections or `Live`; any saved field; the cue
pool's own play button (it keeps `trigger()`, which still clears a left look).

## Decisions

1. **`models/DMX/timing.js`, a runtime module** (as `Claims` and `Programmer`): `Timing.step`
   (index into `FADE_STEPS`), `Timing.snap` (held), `Timing.bars()` → `null` at *Cue* and not
   snapping, `0` while snapping, else the step's bars. `FADE_STEPS = [{ name: 'Cue', bars: null },
   { name: '0', bars: 0 }, { name: '¼ bar', bars: 0.25 }, ..., { name: '4 bars', bars: 4 }]`.
   `Timing.reset()` on show clear (`Show.clear`, with `Claims.reset`). Plain fields, never in
   `showData`, never recorded. *Alternative:* a field on `Master` (runtime masters live there),
   rejected because `Cue` doesn't reach the show, and importing the master into the cue model
   would create a cycle; `Timing` has no imports.

2. **The hand play keeps its own durations.** `Cue.cue(true)` (a new play) sets raw
   `handIn = Timing.bars()`; `cue(false)` sets raw `handOut = Timing.bars()` before choosing
   between fading out and stopping now, and chooses on the resolved out time (> 0). Getters
   `handInMS` / `handOutMS` resolve `handIn ?? fadeIn.duration` (likewise out) × `barDuration`;
   `computeFadeFactor` uses them in place of `fadeInMS` / `fadeOutMS`, which stay for items and
   the UI. A One Shot end uses `handOut` as read at the start (it wasn't let go by hand). Re-cued
   while fading out keeps the play's `handIn`. Reads happen on events only: nothing per tick.
   *Alternative:* overriding `fadeIn.duration` for the play, rejected: it is a saved, recorded
   field and the UI shows it.

3. **Hits held down keep their own fades.** `cue(state, { held })` leaves `handIn` / `handOut`
   at `null` (the cue's own fades), whatever the Fade master and Snap. `hold()` and `letGoHold()`
   always pass it (Temporary cues, from anywhere); `Targets.press(show, address, { held })`
   passes it to a cue's toggle, and the console's Hold mode sends it on both presses. The demo's
   Hold keys are programmed hits (Blinder Hit: no Fade In, 1-bar Fade Out; Blinder Swell: 4 bars
   in, 2 out), which a snap would flatten. *Alternatives:* hits snap (grandMA3's Flash), rejected
   on that ground; a separate Temp mode, rejected as one more mode to learn.

4. **Cue targets read and drive the hand play.** New `Cue` getters `handCovered`,
   `handCoveredBy` and method `assertHand()` work on `cue.claim` only (same `Claims.covered` /
   `coverOf` / `assert`). `Targets.read` for a cue: `active = cue.state` (a Temporary cue held
   included), covered from `handCovered`. `Targets.press` for a cue: Temporary → `hold`, covered
   hand play → `assertHand`, else a new `Cue.toggle({ snap })` (`cue(true)`, which already stops a
   running play), never `trigger()`; `toggle({ held })`. The cue pool keeps `trigger()`, `covered`, `claims` (its row
   shows items too).

5. **Stepped level targets.** The Fade master target `lighting.fade` (kind level, category Clock,
   `min: 0`, `max: 6`, `steps: FADE_STEPS names`, `reset: 0`); `Targets.set` rounds to a step;
   `read` gives `value` (the index) and `text` (the step's name). Snap `lighting.fade.snap`
   (kind trigger, `temporary: true` so **As the cue** holds it): `press` sets `Timing.snap`,
   `release` clears it, a Toggle-mode press on it while held releases (the widget already does
   this for Temporary targets). `targets.js` imports `Timing`; `Targets.onDrive` bumps the ticker.

6. **Console widget.** For a level target with `steps`: drags and the wheel set fractional values
   and `Targets.set` rounds, so a knob turns by notches (the wheel steps 1 per notch when `steps`
   is set, instead of 1/50 of the range); the step's name (`state.text`) replaces the number at the
   bottom; `@dblclick` on the widget calls `Targets.set(target.reset)` when the
   target has a `reset`. The target picker's preview gets an icon for each (`target.preview.js`).

7. **Demo console.** Knob `lighting.fade` at col 36, row 30 (12 × 12, under BPM), Snap key at
   col 48, row 30 (6 × 6); the page's right edge is col 54 at 1440 px, so nothing goes right of
   it. The manual's show unchanged.

## Risks / Trade-offs

- [A cue played by hand and as a chase item at once] → its key shows the hand play only; the cue
  pool row still shows both. That's the intent (spec console: A cue a chase plays).
- [Snap held when the show is cleared or the widget unmounts mid-press] → `Timing.reset()` on
  clear; the widget already releases a held target on pointer cancel.
- [Older checks expecting a key lit by a chase] → `app:check` `console` and `targets` scenarios
  updated in the same task.
- [A stepped knob's drag feels coarse] → 160 px sweep over 7 steps (about 23 px a step); fine on
  touch.

## Migration Plan

No showfile change. Older shows open with the Fade master at *Cue*: playback unchanged until it
is moved. Rollback is a revert.
