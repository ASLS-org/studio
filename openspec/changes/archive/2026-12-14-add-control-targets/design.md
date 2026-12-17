# Design

## Context

Each playback control drives the engine through its own widget:
- the cue pool's play button: `cue.cue(true)`, or `releaseItem()` when an ended chase item left
  the cue on stage; a Temporary cue goes through `pressCue` / `releaseHeldCue`, using window
  pointer listeners;
- a chase cell: `group.cueChase(chase, !chase.state)`;
- a Master row: `master.cueRow(row)`;
- a group's knob, Isolate and Blackout: the fields `group.master`, `group.solo` and
  `group.disabled`;
- the grand master and DBO: `master.level` and `master.blackout`;
- the toolbar: `$show.state` (1 playing, 2 paused), `$show.bpm` and `$show.tapTempo()`.

The masters and playback are runtime only: not saved, not undoable. BPM is saved in `showData`
and isn't recorded for undo.

## Goals / Non-Goals

**Goals:** one list of targets derived from the show; addresses that last; driving and reading
targets with the app's own rules; no per-tick cost.

**Non-Goals:** any UI (the console's unit); WSC inbound and controller mapping; timelines as
targets (the timeline epic).

## Decisions

1. **A pure engine module, `models/DMX/targets.js`.** It has no Vue and no registry. Its functions
   take the show:
   - `list(show)` builds the targets;
   - `resolve(show, address)` finds one, or null;
   - `press(show, address)` and `release(show, address)` drive a trigger or toggle;
   - `set(show, address, value)` sets a level;
   - `read(show, address)` returns `{ active, value }`.
   Targets are derived on read, like `$view`'s ids, so a deleted object simply stops resolving:
   no events, no repair code. *Alternative:* a registry kept in sync with the pools. It would
   need hooks on every add and delete, for nothing a derived list can't do.
2. **Addresses from a permanent id per cue and chase** (decided with the user on 2026-12-14:
   pads follow the chase). Saved ids don't last:
   - pools hand out the highest id + 1, so deleting the newest cue and adding one reuses its id;
   - a chase's id is its row in the group pool, rewritten when it's dragged to another row
     (`uikit.cue.container.vue`).

   So each cue and chase gets a `uid`: 8 random base-36 characters, made in its constructor when
   the data has none, saved in its `showData`, and never changed or reused. Every way a new cue or
   chase is made (add, Record, splitting an older cue into families, the chase's added parts)
   goes through the constructor without a `uid`, so it gets a new one. Undo brings back the same
   object, so its `uid` too.

   Addresses:
   - cues and chases: `lighting.cue.<uid>` and `lighting.chase.<uid>` (the group is found by
     searching, so moving a chase to another row keeps its address);
   - a group's masters: `lighting.group.<groupId>.level`, `.isolate` and `.blackout` (group ids
     aren't rewritten, and deleting a group takes its targets with it);
   - Master rows: `lighting.master.row.<n>` (a row is a position by nature); the masters
     `lighting.master.level` and `lighting.master.blackout`;
   - the clock: `lighting.play`, `lighting.tap` and `lighting.bpm`.

   *Alternative:* addresses from ids or rows, so a pad follows the row (the user chose against
   it). Or numbers the operator sets, as in the parked `add-wsc-addressing`; they can later be
   shown on top of these.
3. **The rules move into the models, and the widgets call them.** So a target and a button can
   never drift apart:
   - `Cue.trigger()` holds the play button's logic (release the item, else `cue(true)`);
   - `Cue.hold()` and `Cue.letGoHold()` hold the Temporary press and release (start unless
     playing, stop if still playing);
   - `Group.toggleChase(chase)` toggles a chase;
   - `Show.togglePlay()` holds the toolbar's play/pause.

   The cue pool, the group pool and the toolbar then call these, and behave as before. The
   window pointer listeners stay in the widget, since they are UI.
4. **State reads go through raw fields,** as the widgets do: `animationId`, `releasing` and
   `holdsItem` for cues, `state` for chases, `playingRow` for Master rows. They're called only by
   whoever reads, at the live ticker's rate, never per engine tick.
5. **Names** come from the models at read time ("Halo · Ring", "Master row 3", "Ring · Knob",
   "Grand master", "Play/Pause", "Tap", "BPM"), so renames show at once.

## Risks / Trade-offs

- **Moving widget logic into models** could change behaviour. The cue pool's and group pool's
  `app:check` scenarios (`families`, `masters`, `playing`, `chases`) are rerun on this branch.
- **Older shows** get their `uid`s on load. Startup and recovery take the saved snapshot after
  loading, and a show opened from a file is written back, so an older show doesn't open marked
  unsaved; its `uid`s are kept from its next save. Until then a reload makes new ones, which only
  matters once something is bound, and binding is a saved edit.
- **Group ids** are also highest + 1, so a group deleted and a new one added can reuse an id:
  a group's knob address would then reach the new group. That's acceptable for v1: a binding to
  a deleted group's knob pointing at its replacement is close to what an operator expects. It's
  noted for the console's unbound look.
- **Master rows** are listed by index (`0` to the longest chase pool − 1). An empty row isn't a
  target; a row's address stays the same when other rows empty.
