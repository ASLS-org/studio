# Proposal

Epic: `openspec/epics/console.md`, unit 2.

## Why

The console, the timeline and the parked controller mapping (`openspec/epics/control-mapping.md`)
all need to point at the same things: a cue to play, a group's knob to move, the tempo to tap.
Today each control is wired into its own widget: nothing else can find or drive it. Building
the list of targets once avoids three ways of doing one thing.

## What Changes

- A list of **control targets**: every playback control the show has, each with a stable
  address, a name, a kind (trigger, toggle or level) and its live state.
  - Cues, chases and Master rows: play and stop, playing or not.
  - Each group's knob (level), Isolate and Blackout (toggles).
  - The grand master (level) and DBO (toggle).
  - Play/Pause, Tap and BPM.
- Addresses stay valid across save and load, and follow renames. A target whose object is
  deleted goes away, and anything bound to it is told so.
- Driving a target does exactly what its control in the app does: the same rules (families,
  quantize, masters), the same undo behaviour (playback and masters are never undo steps), and
  the app's own controls show the change.
- Fixture channels, the programmer and edit fields (fade times, cue settings) aren't targets.

## Capabilities

### New Capabilities
- `control-targets`: the show's playback controls as addressable targets with a kind and a live
  state, driven with the same rules as the app's own controls.

### Modified Capabilities
- `showfile`: cues and chases save a permanent hidden id; older shows get one on load and open
  saved.

## Impact

- Showfile: cues and chases save a hidden permanent id (`uid`), so a binding follows its cue or
  chase (a chase dragged to another row keeps it). Backward compatible: older shows get one on
  load and open saved.
- Unsaved marker: none.
- Live playback and timing: none. Targets call the existing play, stop and master paths; reading
  a target's state costs nothing per tick.
- WSC output: none (addresses follow WSC's `lighting.…` naming, for later).
- Visualizer: none.
- Web vs Electron: same.

## Out of scope

- Any UI for choosing targets (the console's unit).
- Controller mapping and WSC inbound (the parked `control-mapping` epic, which reuses this list).
- Timelines as targets (the timeline epic adds them).

Manual: n/a, nothing users see changes until the console uses it.
