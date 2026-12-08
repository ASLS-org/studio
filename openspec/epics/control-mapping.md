# Epic: Control mapping

Branch: `epic/control-mapping` (from `develop`). Workflow: skill `git-collaboration` § Epics.

## Goal

Run Studio from MIDI and OSC controllers, the way Ableton and Resolume do it: turn on a map
mode, click a control on screen, move a fader or press a pad on the controller, and they're
linked. Every control used during a show can be mapped, not just cues.

## Status (2026-12-08)

Parked. It was first built as units 7b and 10b of the `show-control` epic (2026-12-07 and
12-08), then moved here before it was finished.

- **Why it was parked:** the overlay misbehaved on toggle controls. On the pan/tilt pad, for
  example, hovering or clicking the overlay still reached the control underneath and changed its
  look.
- **The code built so far** is on the local branch `wip/control-mapping` (one commit, not
  pushed). It works on top of the `show-control` epic's code.
- **Start after** `epic/show-control` is merged into `develop`: mapping builds on its
  programmer, palettes, undo and Master rows.

## What was decided with the user

- **Map mode.** **MAP** in the toolbar turns it on. Every mappable item gets a see-through blue
  overlay. A mapped one carries its input as a small tag in its top-left corner (`/fader/1`,
  `N36`, `2·CC7`).
- **Whole items, never small buttons inside them:** a cue's whole row in the cue pool, a
  chase's cell, a Master row, a channel's whole fader strip.
- **The UI style:** square corners, thin edges, regular text, nothing bold or blue in lists.
  It should look like the rest of Studio.
- **Settings live in a popup, not in the modifier strip.** The popup doesn't block the screen
  (no backdrop) and starts over the visualizer. It lists mappings in sections (Cues, Chases,
  Groups, Master, Programmer, Transport) as standard list rows, with the selected mapping's input,
  mode or range on the right. DONE or Escape ends map mode.
- **No Learn button.** Selecting a control makes it wait for the next input. Inputs can also be
  typed by hand.
- **Buttons:** Toggle, Hold or Trigger. **Knobs and faders:** a range (From, To) and Invert.
- **What can be mapped:**
  - cues, chases and Master rows;
  - group knobs, Isolate and Blackout; the grand master and DBO;
  - Play/Pause, BPM and Tap;
  - the programmer: channel faders, colour gauges, Pan, Tilt, palettes and Clear programmer.
    These act on whatever fixtures are selected in the universe view when the input arrives.
- **Left out:** edit fields (fade times, effect speed, cue settings), because they change the
  saved show.
- **Mappings are saved with the show.** Deleting a cue, chase, group or palette deletes its
  mappings, and every change is one undo step.

## What to solve before building again

- **The overlay must own the pointer.** Hover and click styles must not reach the control under
  it, on every kind of control (toggle buttons, the pan/tilt pad, gauges, knobs). Look at
  each control's own pointer handlers and `:hover` rules, not just the capture listeners.
- **The overlay may need to be one layer above the whole app**, drawn from the marked items'
  positions, instead of a pseudo-element on each item. That would also fix items that already
  use `::before` or `::after`, and items that clip their content.
- **The Map Mode shortcut:** Ctrl+Shift+M (⌘⇧M on a Mac) wasn't tried in real browsers. Chrome
  on a Mac may use ⌘⇧M to switch profiles.
- **The manual's live previews** mount widgets that would use `v-mappable`. Register a no-op
  version of the directive in the docs theme.

## Units

| # | Change | What | Status |
|---|---|---|---|
| 1 | `add-wsc-inbound` | The gateway listens for controllers: a listen request (`STATE_QUERY` LISTEN, OSC on UDP port 8000, MIDI over USB), and each input sent back as a `CONTROL_PARAM` whose transport descriptor says where it came from. Work in the WSC spec and `asls-server`, not Studio | Proposed (needs access to `asls-server`) |
| 2 | `add-control-mapping` | Map mode in Studio, as decided above | Proposed; code parked on `wip/control-mapping` |
| 3 | `add-control-feedback` | Feedback back out: controller LEDs and motor faders follow Studio (`CONTROL_PARAM` out to the mapped source) | To explore (after 2) |

Units 1 and 2 are built side by side: until the gateway listens, Studio is checked by handing
test packets to its receiving path.

## Upstream WSC wishlist

Work for the WSC spec and `asls-server`, needed by unit 1:

- Listening: a way for a client to ask a gateway to listen for OSC and MIDI.
- The input's source: where a received input came from (OSC path, MIDI channel, note or CC) in
  the transport descriptor.
