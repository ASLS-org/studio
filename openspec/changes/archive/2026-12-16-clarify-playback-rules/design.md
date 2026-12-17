# Design

## Context

The merge (`models/DMX/claims.js`) ranks tokens by `stamp`, a counter bumped by every
`Claims.take`. A cue played by hand takes one token per play (`Cue.cue`). A chase item takes a new
token each time the playhead enters it (`Cue.playItem`), so every item, and every loop, is "newer"
than a cue pressed by hand before it. `isReplaced` / `turnOffReplaced` then let go of whatever a
newer Replace token covers: a hand cue under an item stops; an item under a hand cue is cut
(`Cue.letGo` → `itemCut`) until its next item, which then retakes the stage.

Live state for the UI is read at the live ticker's pace (`views/mixins/live.mixin.js`,
`Targets.read`); `cue.heldFamilies` and `token.shown` already say what each token shows on stage.

## Goals / Non-Goals

**Goals:** rank by press, not by item start; a covered chase runs underneath and comes back;
Release; Covered and Assert on console keys; Waiting on group pool cells.

**Non-Goals:** operator-set priorities; fade timings of presses (`add-live-timing`); changing how
one chase's items replace each other (the chase timeline's "who holds" drawing stays right);
override marks on clips or on the stage (rejected 2026-12-15: cluttered, and the visualizer is
optional). As on Hog (Output window Sources) and Eos (Live), who holds what is read where values
are: the channels widget's sources and the cue pool's NOW.

## Decisions

1. **Rank = (press, order).** `ClaimToken` gets `stamp` (the press) and `seq` (its take order);
   `outranks(a, b)` compares `stamp`, then `seq`. `Claims.press()` bumps the press counter and
   returns it. `Claims.take(cue, { stamp, chase, … })`: a hand play passes nothing (a new press);
   a chase item passes its chase's press and the chase (`token.chase`). Ties only happen inside
   one press (a chase's items, a Master row's chases), where take order is item start order, as
   today.
   - *Rejected:* fractional stamps (`press + n·ε`): same effect, fragile with long shows.
2. **A chase's press.** `Chase.cue(true, onReady, press = Claims.press())` stores
   `chase.press` at the press, not at `onReady`, so a chase waiting for its Quantize keeps its
   place. `Master.cueRow` takes one `Claims.press()` and passes it to every chase of the row.
   `Cue.playItem` takes with `this.itemChase.press` (the chase sets `itemChase` before updating
   its items).
3. **Background, not cut.** In `isReplaced`, a token of a chase (`token.chase`) counts as replaced
   only by a holder of the same chase; other holders cover it. So a hand cue covers an item, which
   keeps playing (writing into its token, shown nowhere) and is back on top when the hand cue is
   released: `release` / `handBack` already pick the next holder and blend over the Fade Out.
   `itemCut` remains for a chase's own overlapping Replace items.
4. **Covered, from the tokens.** `Claims.covered(token)`: alive, uses a family, shown on no slot.
   `Cue.covered` (its hand or item token covered, none shown), `Chase.covered` (playing, not
   waiting, at least one item token alive, all covered), a Master row covered when all its playing
   chases are. `Claims.coverOf(token)` lists, per family it uses and doesn't show, the cue showing
   instead (the group's stack holder, else the top of one of its slots: another group). Getters,
   read by the UI at ticker pace: nothing per tick.
5. **Release.** `Group.release()` turns off (`cue(false)`, with its Fade Out) every cue of the group
   playing by hand (`state`), except a held Temporary cue; `Show.release()` does every group.
   Targets `lighting.group.<id>.release` and `lighting.release` (trigger). Playback only: no
   `History`, not in `showData`.
6. **Targets.read** adds `covered` and `coveredBy` (`[{ family, name, group }]`) for cues, chases
   and rows.
7. **Assert** (Eos and Hog's term): `Claims.assert(token, press)` gives a playing token a new
   press and re-ranks it in its stacks and slots (one event; it is faded in, so it shows at once,
   and the Replace check turns off what it now covers). `Cue.assert`, `Chase.assert(press)` (its
   playing items, and its next ones through `chase.press`), `Master.assertRow`. `Targets.press`
   asserts a cue (not Temporary), chase or Master row that is covered, else presses as before.
8. **Chases of a group play together** (D2). Two things in the engine assumed one chase per group,
   and both are replaced (a first attempt without them raced: a cue shared by two chases took a
   new claim every other tick, and a later chase's gaps showed the earlier one):
   - **Item playback per lane, not per cue.** A chase item's state (its claim, whether it plays,
     its time and length, the time carried across a loop, its fade-out, whether a Replace cut it)
     moves from the cue to a raw `play` object on each chase lane (`CueItemPool.play`).
     `Cue.playItem(t, length, continues, runsOn, play)`, `endItem(play)` and `letGo` work on a
     play; `releaseItem()` without one lets every play of the cue go (cue deleted, group
     stopped). The cue keeps the plays it is part of (`plays`), and `chaseActive`, `holdsItem`,
     `claims` and `itemClaim` (the latest play's, for older callers) become getters over them.
     `play(token, t, factor, releasing)` passes the fade state, so one cue writes two chases'
     values into two tokens in one tick. A cue's own default play (`itemPlay`) keeps direct calls
     working. Stopping a chase releases its lanes' plays only: it no longer stops the cue's own
     play by hand (it did, through `cue(false)`).
   - **A chase owns the families it plays while it plays.** When a chase begins (its Quantize
     come), it places an **owner token** in its group's family stacks for each family its Replace
     lanes play (`Claims.own(stage, families, press, chase)`): no values, no slots, ranked with
     the chase's press, below its own items (taken after it). A chase pressed later therefore
     holds those families for its whole run, between its steps too (they rest or keep, as for a
     chase alone), and an earlier chase never shows through its gaps. Owner tokens only cover:
     they never turn a cue off (`isReplaced` ignores them as holders) and are never turned off
     themselves; Assert re-ranks a chase's owner with its items; stopping the chase releases it.
     Cues played by hand rank above an owner pressed before them, as any press.
   - **Hand-over by ownership, at once.** When a chase begins, `Group.handOver(chase)` stops each
     other chase of the group whose owned families are all owned by chases pressed after it: a
     plain set test at one event, not a race against fades. A chase made only of Layer lanes owns
     nothing and plays on until stopped. A Master row still stops every other chase of each group
     it starts (a section change).
   - NOW names a chase owning a family between its steps by the chase's name; the cover text
     names a covering chase the same way.
   - *Rejected:* keeping one chase per group (Ableton's track rule; lights merge per family), a
     per-chase "exclusive" option (a setting to learn; ownership gives switching for free), the
     first attempt's per-tick auto-stop test (timing-dependent).
9. **A key's mode As the cue** (D9). `BUTTON_MODES.CUE` (`'cue'`, the default and what an unknown
   value reads as): the widget holds when the mode is Hold, or As the cue on a Temporary cue;
   Toggle on a Temporary cue lets it go on the next press (`Targets.release`), which fixes a key
   that could never stop its Temporary cue. The demo's and the manual's keys move from
   `toggle` to `cue` (same behaviour on their cues).
10. **UI:**
   - console widget: class `covered` (mockup B, 2026-12-15): keycap down, top, text and picture
     dimmed, LED at a quarter of its colour; title "Colour covered by Blue Out (Live)";
   - group pool (`uikit.cue.container.vue`): chase and Master row cells `waiting` (the stop icon
     fades in and out); **Release** under each column's Blackout, the master column's for every
     group (labelled release, as its Blackout is DBO);
   - cue pool rows: unchanged (striped when fully covered).

## Risks / Trade-offs

- A covered chase keeps computing its items: the same cost as when it shows; before, a cut item
  stopped writing until its next item. Bounded by what an uncovered chase costs.
- Behaviour change for existing shows: an item no longer turns a hand cue pressed after its chase
  off, and a hand cue no longer cuts items. That is the point; the manual's "What plays together"
  and `programming/chases` (When an item ends) are rewritten with it, and the `app:check`
  scenarios asserting the old cut are updated.
- Showfile: none; nothing new is saved.
