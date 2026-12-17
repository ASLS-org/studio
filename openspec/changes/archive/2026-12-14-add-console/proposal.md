# Proposal

Epic: `openspec/epics/console.md`, unit 3.

## Why

To run a show live, the operator works across the group pool, the master column and each group's
cue pool, with controls sized for programming. A console gives one surface laid out for the show.

## What Changes

- **Console** mode (`add-app-modes`) shows the show's console beside the visualizer: named
  **pages** as tabs, each a 14 px grid holding **widgets**.
- Three kinds of widget, each bound to one control target (`add-control-targets`) and showing
  its live state: **Button** (Toggle or Hold; a keycap that drops in while live, its LED lit,
  blinking while its chase waits; a legend saying what it plays), **Fader** and **Knob**
  (dragged anywhere on them, or scrolled).
- Widgets always play. Unlocked (the default), they are moved by a bar along their top, resized
  by a corner, deleted by an icon, created by a double-click on the grid, and changed in a popup
  with OK and Cancel (kind, a target picked from a tree, mode, label, palette colour); **add
  page**, renaming and deleting pages. **Lock** keeps everything in place.
- The console is saved with the show. Every edit marks it unsaved and is one undo step. A widget
  whose target is deleted stays in place, shown as unbound.
- The demo show gets a console page.

## Capabilities

### New Capabilities
- `console`: pages of widgets bound to control targets, laid out unlocked, always playing.

### Modified Capabilities
- `showfile`: the show saves its console; older shows open with one empty page.
- `control-targets`: targets also report a chase or Master row waiting to begin.

## Impact

- Showfile: a new `console` key (pages, widgets), backward compatible.
- Unsaved marker: console edits mark the show unsaved, playing a widget doesn't.
- Live playback and timing: only what targets do; widgets read their state at the live ticker's
  rate.
- WSC output, visualizer: none.
- Web vs Electron: same; touch works.

## Out of scope

- Fixture channels on widgets; a fader setting a cue's own level.
- Display tiles, reordering pages, copy and paste of widgets.
- Consoles on a tablet over the network, controller mapping.

Manual: a new `interface/console` page, `getting-started/interface#modes`, `reference/glossary`
(Console, Hold, Target, Widget).
