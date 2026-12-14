# Proposal

Epic: `openspec/epics/console.md`, unit 1 (shared with `openspec/epics/timeline.md`).

## Why

Studio has one screen, built for programming: the patch bay, the group pool, the visualizer and
the modifier strip. Running a show live from a console, or arranging a long show on a timeline,
needs the screen laid out for that job. Squeezing either into today's modifier strip (about
240 px tall) would leave no room.

## What Changes

- The toolbar gets a mode switch: **Program**, **Timeline** and **Console**. Program is today's
  screen, unchanged.
- Each mode has its own layout. The visualizer is in all three; the other regions are the mode's
  own. Timeline and Console start as empty placeholders, filled by their epics.
- Switching modes keeps everything that plays, the selection memory and the open panel. Coming
  back to Program shows the panel that was in view.
- The mode is per device (it isn't saved with the show) and comes back on reload.
- A keyboard shortcut cycles through the modes (the key is settled in the design, checked against
  the browser's own shortcuts).

## Capabilities

### New Capabilities

### Modified Capabilities
- `navigation`: the app has modes, each with its own layout; Program keeps today's panels.

## Impact

- Showfile: none (the mode is a device setting).
- Unsaved marker: none.
- Live playback and timing: none. Switching modes never stops or restarts anything.
- WSC output: none.
- Visualizer: it moves between layouts without being rebuilt (no WebGL context lost, no shaders
  compiled again), and its canvas follows its new size.
- Web vs Electron: same. The pop-out visualizer window is unchanged.

## Out of scope

- What the Timeline and Console modes contain (their own units).
- Layout presets, or regions moved by drag and drop.
- A mode on a second window or a tablet.

Manual: `getting-started/interface` (the toolbar's mode switch, the three modes),
`reference/shortcuts` (the mode shortcut).
