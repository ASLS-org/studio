# Proposal

Epic: `openspec/epics/console.md`, unit 1 (shared with `openspec/epics/timeline.md`).

## Why

Studio has one screen, built for programming: the patch bay, the group pool, the visualizer and
the modifier strip. Running a show live from a console, or arranging a long show on a timeline,
needs the screen laid out for that job. Squeezing either into today's modifier strip (about
240 px tall) would leave no room, and the toolbar is too full for a mode switch.

## What Changes

- A **mode rail** down the left edge, under the toolbar: one icon per mode, named in its tooltip,
  the current one lit. The toolbar is unchanged.
- Modes: **Program** (today's screen, unchanged) and **Console** (the console grid beside the
  visualizer, at full height; an empty placeholder until `add-console` fills it). **Timeline**
  joins the rail with `add-timelines`: a mode shows on the rail only once it has content.
- The visualizer is in every mode. The other regions are the mode's own.
- Switching modes keeps everything that plays, the selection memory and the open panel. Coming
  back to Program shows the panel that was in view, as it was.
- The mode is per device (it isn't saved with the show) and comes back on reload.
- **Alt+1** (Program), **Alt+3** (Console), and later **Alt+2** (Timeline): ⌥1, ⌥3 and ⌥2 on a
  Mac.

## Capabilities

### New Capabilities

### Modified Capabilities
- `navigation`: the app has modes, chosen on a rail, each with its own layout; Program keeps
  today's panels.

## Impact

- Showfile: none (the mode is a device setting).
- Unsaved marker: none.
- Live playback and timing: none. Switching modes never stops or restarts anything.
- WSC output: none.
- Visualizer: it changes place without being rebuilt (no WebGL context lost, no shaders compiled
  again), and its canvas follows its new size. It shows the selection's highlight in Program
  only.
- Web vs Electron: same. In Chrome on Linux, Alt+digit switches tabs before Studio sees it: the
  rail works there.

## Out of scope

- What Console and Timeline contain (their own units).
- Layout presets, or regions moved by drag and drop.
- A mode on a second window or a tablet.

Manual: `getting-started/interface` (the mode rail, the modes), `reference/shortcuts` (Alt+1,
Alt+3), `reference/glossary` (mode).
