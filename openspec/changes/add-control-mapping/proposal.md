# Proposal

## Why

Operators run shows from MIDI and OSC controllers. Studio can't be controlled from outside
today. Ableton and Resolume use a map mode: click a control, move a fader, done.

## What Changes

- **Map mode.** A **MAP** button in the toolbar, and a shortcut, turn it on and off. While it is
  on, every control that can be mapped gets a blue overlay with its input written on it, and
  clicking one selects it instead of using it.
- **Mapping a control.** A popup that doesn't block the screen opens with map mode. It lists
  every mapping, and shows the selected one:
  - its **input**: a selected control waits for the next input any gateway receives, or the
    input is typed by hand (OSC path, or MIDI channel and note or CC);
  - for **buttons**: Toggle, Hold (on while pressed) or Trigger (on each press);
  - for **knobs and faders**: a range (from and to) and Invert.
- **What can be mapped:**
  - cues, chases and Master rows (the whole item);
  - each group's knob, Isolate and Blackout; the grand master and DBO;
  - Play/Pause, the tempo and Tap;
  - the programmer: channel faders, colour gauges, pan, tilt, palettes and Clear programmer.
    These act on the fixtures selected in the universe view.
- **Mappings are saved with the show.** Deleting a cue, chase, group or palette deletes its
  mappings.
  Each change is one undo step.
- **Inputs act like clicks.** A mapped cue starts as its play button does.
- **Listening.** Studio asks its gateways to listen for its mappings' inputs (unit 7b). Until
  that gateway is bundled, a test sender stands in.

## Capabilities

### New Capabilities
- `control-mapping`: map mode, mappings, and what an input does to its control.

### Modified Capabilities

## Out of scope

- Edit fields (fade times, effect speed, cue settings): they change the saved show.
- Feedback to controllers: LEDs, motor faders (unit 10f).
- Soft takeover, mapping templates, keyboard mapping.

## Impact

- **Showfile:** a new `mappings` list. Older shows open with none and stay saved.
- **Unsaved marker:** adding, changing or deleting a mapping marks the show unsaved.
- **Live playback:** no cost per tick.
- **WSC output:** Studio reads inputs and sends listen requests. DMX is unchanged.
- **Visualizer:** none. **Electron:** bundles 7b's gateway.

Manual: a new `programming/mapping` page; `getting-started/interface#toolbar`;
`reference/shortcuts`; `rig/outputs`; `reference/glossary`.
