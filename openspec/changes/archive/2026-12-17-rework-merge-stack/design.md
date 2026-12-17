# Design

## Context

`models/DMX/claims.js` decides what each fixture shows. Today each fixture has one raw **slot**
per family; a slot follows one `top` token and blends it over one `under` token by one `fader`
factor, from a `fromValue` snapshot taken at each hand-over. Two later fixes
(`fix-fade-continuity`, `fix-fade-reveal`) added `anchor` corrections, re-aiming, reveals and a
"taker" rule to hide the jumps this model makes. Measured on the demo with frame-by-frame probes (2026-12-16):

- the under token is used at its **full** value, its own fade ignored, and anything below it is
  ignored: a held hit over a swell that is stopped holds the blinders at full until the swell's
  token dies;
- a group's family goes to the token on top of the **group's** stack (`token.stage[f][0]`), so a
  cue reaching the blinders makes every other fixture of its group rest;
- a release runs `releaseFrom * (1 - curve(t / FadeOut))`: always the whole Fade Out;
- `Targets.press` asserts a covered target (`assertHand`, `Chase.assert`, `Master.assertRow`).

## Goals / Non-Goals

**Goals:** a merge with no snapshots, where every frame is computed from the live tokens and their
factors; per-fixture last press; proportional reversals; covered keys toggle; the Fade master
limited to the console, visible in the toolbar, and safe from scrolling.

**Non-Goals:** chase item timing (`itemFades`), Quantize, sections, NOW's wording, the programmer
and Park (still applied after the merge in `Universe.packFrame`), masters.

## Decisions

1. **Layers per slot.** A slot keeps `layers`: the live tokens that wrote to it, sorted by rank
   `(stamp, seq)`, newest last. `place` inserts (binary search), `release` removes; `slot.top`
   stays as the highest layer, for the UI. The group's `familyStacks` stay as the group's tokens
   per family by rank: they feed NOW, Covered, Replace and chase hand-over, never what a fixture
   shows. *Alternative:* keep group-level heads and fix the blend only, rejected: the blinders case
   is the rule itself.

2. **Fold every tick.** `settle` walks each live slot's layers from the top down to the first one
   that is opaque (not releasing, factor 1), then folds upward from it:
   `v = base; for each layer above: v += (value - v) * factor`, `base` being that layer's value,
   else rest. No `fromValue`, `under`, `fader`, `anchor`, `retarget`, `reveal` or taker: they go.
   Snap channels take the value of the highest layer with a factor above 0. Cost: one multiply per
   layer above the opaque one, per channel, per tick; usually one or none. No allocation.

3. **Rest and kept.** Intensity rests at `restValue`. Colour, Position and Beam keep what the stage
   showed: when the lowest layer of a slot starts releasing with nothing under it, the slot
   records `kept = stage` for its channels and the fold skips that releasing layer (the family
   keeps, as the spec's "Families rest" says), else the release blends down to what is under it.
   `keptFrom` (NOW's "kept:") is set at the same moment.

4. **Per-fixture ownership.** A token holds a family on a fixture when it is a layer of that slot.
   Covered: every slot of the token has a newer layer at factor 1. Replace: a token is turned off
   once every slot it holds has a newer, faded-in Replace layer (not Layer, not a flash, not an
   owner; for a chase item, one of its own chase). `pendingOff` stays: events queue candidates,
   `settle` turns them off when the replacers reach factor 1.

5. **Chase owners per fixture.** `Claims.own` gives the owner token the slots its Replace lanes
   reach, as an opaque layer whose value is the slot's base (rest or kept): earlier chases never
   show through between steps, the chase's own items rank above it. `Group.handOver` stops a chase
   whose owner's every slot has a newer chase owner.

6. **Proportional reversals.** `Fade.positionOf(level)` finds the curve position whose value is
   `level` (bisection on the curve, first crossing for overshooting curves). A stop at factor `f`
   starts the Fade Out at the position whose value is `1 - f`, over the time left from there; a
   press again starts the Fade In at the position whose value is `f`, over the time left. The cue
   keeps one `fadePos` (0 to 1) and a direction instead of `fadeFrom`, `releaseFrom` and
   `fadeStart`. Items keep `itemFades`.

7. **Covered keys toggle.** `Targets.press` toggles a covered cue, chase or row; `assertHand`,
   `Chase.assert`, `Master.assertRow` and `Claims.assert` are removed. `read` still reports
   covered and what covers it.

8. **The Fade master's reach.** `Cue.cue(state, { held, timed })`: only `Targets` passes `timed`
   (console keys, any target, the console's Release); the cue pool's `trigger` and the group pool's
   Release don't, so they keep programmed fades. The toolbar shows a lit "FADE <step>" button next
   to BPM while `Timing.step > 0`, read through the live ticker; a click sets it to Cue. The
   console widget's `wheel` ignores targets with `steps`.

9. **Playing never serialises the show.** The toolbar checks the unsaved `*` after each pointer
   up, key up and change by comparing the whole `showData` with the last save (about 80 ms on
   the demo): every console key release froze playback and the 3D view for several frames.
   `History.revision` counts the steps kept (`commit`) and applied (undo, redo); the toolbar
   compares only when it moved since its last check. A press records nothing, so it skips the
   check; edits are recorded steps, so the `*` follows them as before.

10. **A held key can follow the Fade master.** `ConsoleWidget.followFade` (saved, recorded for
   undo, false by default and for older shows) is set in the widget popup's **Fades** row, shown
   only for a button that holds a cue. The widget passes it as `timed` to `Targets.press` and
   `Targets.release`, which pass it to `Cue.hold` / `letGoHold`: `cue(state, { held: !timed,
   timed })`. Hits stay sharp unless the operator opts in per key.

11. **A key's LED follows its cue's fade.** `Targets.read` gives a cue's `fade` while its hand
   play fades in or out (null at full or stopped): `Cue.fadePosition`, how far the fade has run
   in time (counting down while fading out), not the curve's level, so a slow eased fade-in shows
   running from the press, and a new play reads 0 before its first tick (no full flash). The
   console widget sets `fading`, `rising` (still lit: fading in) or `falling` (fading out) and
   `--led-level` (20% to 100% of its colour) through the live ticker. The LED's colour is its
   state's on every key (`--led-color`: green on, amber rising, red falling; Waiting and Covered
   in green), so a button has no colour of its own: the popup's Colour row is for faders and
   knobs only (a saved `color` on a button is kept, unused).

## Risks / Trade-offs

- [The merge's core is rewritten] → before touching it, the `fuzz` probe becomes an `app:check`
  scenario (seeded random presses of scenes from the cue pool and console, every tick sampled, no
  step above its fades' rate, no invalid value, every cue playing to full afterwards); with
  `smooth`, `rules`, `families`, `loops`, `shared`, `fxfades`, `programmer`, `palettes`, `record`,
  `timing`, `targets`, `console`, `masters` and `demo` as the net. Each step of the rewrite runs
  them.
- [Shows built around group-wide families] → a cue that only reached some fixtures but relied on
  blacking out the rest of its group now leaves them as they were. The demo shows nothing like
  that; noted in the manual's What Plays Together.
- [NOW and Covered read group stacks] → they stay group-level summaries; NOW still names the
  group's newest press.
- [Proportional reversals on overshooting curves] → `positionOf` takes the first crossing; a
  curve that never reaches the level starts from its nearest point.

## Migration Plan

No data change. Behaviour changes on stage only; older shows open as before.
