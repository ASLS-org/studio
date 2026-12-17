# Design

## Context

See `openspec/changes/archive/2026-12-16-fix-fade-continuity/design.md` for the hand-over
correction (`anchor`). A randomized check (scenes pressed at random, every tick sampled) found
cuts it didn't cover. They happen where a slot's top or its fade-out's target changes outside
those hand-overs.

## Decisions

1. **`release()` anchors** when the token a slot blends from (`under`) stops.
2. **A fade-out re-aims.** `refreshSlot` with the same top still fading out calls `retarget`, so
   a candidate that came back under it becomes its target (anchored).
3. **Shown again along a fade-out.** `heads(token, slot)` counts a token as holding its group's
   family for a slot when it is next under a top fading out that doesn't reach that fixture. The
   slot then follows it with `fader` = that top and `inverse` = true (`faderOf` gives
   `1 - factor`), so it comes back as the top fades. `handBack` and `fadeBack` call
   `revealUnder(token)`, which refreshes its stack's slots when a group top starts or stops fading
   out. Mirror of the existing rule (a slot left to rest fades along the taker's fade-in).
4. **From rest to a fully faded look** (another group's cue shows again because its group's top
   doesn't reach the fixture): the slot fades along that taker's fade-in when the look is at full.

## Risks / Trade-offs

- [A fade-out re-aimed late in its fade covers the difference in the time left] → continuous,
  only fast; noted as out of scope.
- [More refreshes on fade-out start] → events only; `stackSlots` over one stack.
