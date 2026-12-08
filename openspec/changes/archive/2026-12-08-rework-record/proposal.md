# Proposal

## Why

Record only saves values set by hand, so you can't keep the positions or colours an effect makes
at a given moment. Record and Clear also sit in Preferences, though they are show actions, not
settings.

## What Changes

- **Toolbar buttons.** **RECORD** and **CLEAR** sit in the toolbar after TAP TEMPO. CLEAR shows
  how many fixtures hold hand-set values and is greyed when there are none. Shortcuts stay
  (Ctrl+Shift+R, Ctrl+Shift+C). Preferences loses **Record** and **Clear programmer**.
- **Record saves the stage.** It saves what each fixture sends right now: hand-set values, else
  what the cues give it (effects frozen at that moment). Group knobs, Isolate, Blackout and the
  grand master are left out. A parked channel saves what is under it.
- **Record works at any time**, with or without hand-set values. The popup gains **Fixtures**:
  **Selected** (selected in the universe view and in the group) or **Whole group**. Families
  ticked at first: those holding hand-set values, else all. Into, Merge and Replace stay.
- **Nothing on stage changes after recording.** The new scene is saved but not played, and
  hand-set values stay until Clear, as on a console.
- **The Channels widget header loses Record.** Clear programmer and Unpark stay.
- **Toolbar icons** (added in review): TAP TEMPO, RECORD, CLEAR and OUTPUT get a neutral 16px
  icon. OUTPUT keeps its status dot, on its right, in the toolbar's colours (sea green, gold, red).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `scenes`: Record is always offered, from the toolbar; it saves the stage before the masters,
  for the selected fixtures or the whole group; nothing on stage changes after it.
- `playback`: Clear for every fixture moves from Preferences to the toolbar's CLEAR.
- `output-wsc`: the OUTPUT dot uses the toolbar's colours (busy is gold, not amber).

## Impact

- Engine: `models/DMX/record.js`. UI: toolbar fragment, `popup.record.vue`, channels widget.
- Showfile: none. Unsaved marker: recording marks it, as now. Timing, WSC output, visualizer,
  web vs Electron: none.

**Out of scope:** Spread (its own change, adding SPREAD next to RECORD); the palettes rework;
recording into palettes; recording an effect as an effect (only its current values are saved);
highlight and lowlight.

**Manual:** `programming/scenes`, `programming/playback`,
`programming/palettes`, `getting-started/interface#toolbar`, `rig/outputs`, `reference/shortcuts`.
Presets: `toolbar-menus`, `fixture-channels`.
