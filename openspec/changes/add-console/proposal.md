# Proposal

Epic: `openspec/epics/console.md`, unit 3.

## Why

To run a show live, the operator works across the group pool, the master column and the cue pool
of each group, with controls sized for programming. A lighting console gives the operator one
surface laid out for the show at hand. Studio needs one before it can be a stable v1.

## What Changes

- **Console** mode shows the show's console: named **pages** of widgets on a grid, with the
  visualizer beside them.
- Widgets: **pad** and **button** (Toggle, Hold for a flash while pressed, or Trigger),
  **fader** and **knob**. Each is bound to one control target (`add-control-targets`) and shows
  its live state: a pad is lit while its cue plays, and a fader follows its knob.
- **Edit** and **Play**: in Edit, widgets are placed, resized and bound in a side panel, and
  don't act. In Play they drive their targets. Pages are added, renamed, reordered and deleted.
- A widget gets a label and a colour (by default its target's name and its group's colour).
- The console is saved with the show; every edit marks it unsaved and is one undo step. A widget
  whose target is deleted stays in place, shown as unbound.
- Built from the uikit: the console's look follows the rest of Studio.

## Capabilities

### New Capabilities
- `console`: pages of widgets bound to control targets, edited in Edit and played in Play.

### Modified Capabilities
- `showfile`: the show saves its console. Older showfiles open with an empty console.

## Impact

- Showfile: a new `console` key (pages, widgets, bindings), backward compatible: missing means
  empty.
- Unsaved marker: console edits mark the show unsaved. Playing a widget doesn't.
- Live playback and timing: none beyond what the targets already do. Widgets read their state
  through the live ticker, never per tick in Vue.
- WSC output: none.
- Visualizer: none (it sits beside the grid).
- Web vs Electron: same. Touch screens work: a pad reacts to a touch, a fader to a drag.

## Out of scope

- Direct fixture channels on widgets (v1 drives playback targets only).
- A fader setting a cue's own level (needs a per-cue level in the engine; a later unit).
- Display tiles (BPM, timeline clock, chase progress), consoles on a tablet over the network,
  controller mapping.

Manual: a new `interface/console` page (modes, pages, widgets, Edit and Play),
`getting-started/interface` (the mode), `reference/glossary` (console, page, widget, Hold).
