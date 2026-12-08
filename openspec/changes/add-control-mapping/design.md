# Design

## Context

- **Receiving already works** on this branch (kept from `add-wsc-addressing`):
  - `WscGateway.receiveControl` (`plugins/wsc.connection.js`) decodes control packets;
  - `setControlShow` hands it the app's show;
  - unknown messages are logged once per 5 s.

  It still calls `models/DMX/addresses.js`, which finds targets by number. This change replaces
  that file.
- **Kept too:**
  - `Cue.start()`, shared with the cue pool's play button;
  - the Master row fix: `Master.playingRow` goes back to -1 when its chases end, and the Master
    column reads it live.
- **What's in view** lives in `$view` (`views/view.state.js`). The modifier strip is one
  component, `modifiers/modifier.fragment.vue`.
- **Chase ids are rows.** Dragging a chase writes its new row into `chase.id`
  (`uikit.cue.container.vue`).
- **The input's shape** is fixed with unit 7b (`add-wsc-inbound`, design): a `CONTROL_PARAM`
  whose transport descriptor gives the protocol (OSC or MIDI) and the source. The source is
  `OSC_PATH`, or `MIDI_CHANNEL` with `MIDI_NOTE` or `MIDI_CC`. The listen request is a
  `STATE_QUERY` of type LISTEN, carrying a transport descriptor. `@asls/wsc-sdk` 2.2.0 has none
  of these yet, so this change uses its own constants (same values as 7b) until 7b's SDK
  version is installed.

## Goals / Non-Goals

**Goals:** map mode, the first set of mappable controls, mappings saved with the show, learning
an input, and listening.

**Non-Goals:** choosing the OSC port (fixed at 8000 for now), picking one MIDI device (all
inputs), and edit fields (fade times, effect speed, cue settings).

## Decisions

1. **A mapping is a model.** `models/DMX/mapping.model.js` holds `Mapping`, and
   `mapping.pool.model.js` holds `MappingPool` on `Show`. A mapping has:
   - `id`;
   - `target`: `{kind, group?, cue?, chase?, row?}`, by ids;
   - `input`: `{protocol: 'osc', path}` or `{protocol: 'midi', channel, note | cc}`;
   - `mode` for buttons: toggle, hold or trigger;
   - `from`, `to` and `invert` for knobs and faders.

   Setters call `History.record`. Add and delete run in `History.change`. Each mapping is in
   `showData` as `mappings`, and loading uses `addRaw` with defaults.
   - Ids, not numbers, because deleting a target deletes its mappings, so a reused id can never
     point at the wrong control.
   - A dragged chase updates its mappings' `chase` id, in the same undo step as the move.
2. **Target kinds and what an input does** (`models/DMX/mappings.js`, replacing `addresses.js`).
   Each kind reuses the call its control makes:

   | Kind | Type | Call |
   |---|---|---|
   | `cue` | button | `cue.start()` / `cue.cue(false)` |
   | `chase` | button | `group.cueChase(chase, on)` |
   | `row` | button | `master.cueRow(row)` when it changes something |
   | `group.knob` | range | `group.master` = 0-255 |
   | `group.solo` | button | `group.solo` |
   | `group.blackout` | button | `group.disabled` |
   | `grand` | range | `master.level` |
   | `dbo` | button | `master.blackout` |
   | `tempo` | range | `show.bpm`, in BPM |
   | `tap` | button | `show.tapTempo()`; Trigger only |
   | `play` | button | `show.state` playing or paused |
   | `channel` | range | `setChannel({type, qaIndex}, dmx)`, DMX |
   | `colour.<gauge>` | range | `setColour(gauge, value)`: hue °, sat and val %, RGB and CMY DMX |
   | `pan`, `tilt` | range | `setPanTilt(key, dmx)`: fine part kept, others at the same angle |
   | `palette` | button | `applyPalette(palette)`; Trigger only |
   | `clear` | button | `clear()`; Trigger only |

   The programmer kinds (channel to clear) need the universe view's selection, which models
   don't know: `receiveInput(show, input, value, actions)` takes the programmer's actions from
   `main.js`, built by `views/utils/programmer.actions.js` on `$view.universeFixtures` and
   `universeCells` (the universe view's own maths, `sameAngle`, moves there and is shared).
   A target holds `type` and `qaIndex` for a channel, `palette` for a palette (forgotten when
   the palette is deleted). Edit fields stay out: they change the saved show.

   - **Buttons:** pressed means a value above 0.5, or `true`. Toggle flips on each press. Hold
     follows the press and the release. Trigger acts on each press only.
   - **Ranges:** the value is `from + (to - from) × v`, with `v` turned into `1 - v` when
     Invert is on.
3. **Map mode state in `$view`:**
   - `mapMode` (on or off);
   - `mapTarget` (the selected target);
   - `learning`: on while a selected control waits for an input. Selecting a control turns it
     on, and linking an input turns it off. There is no Learn button (Ableton's flow, agreed on
     2026-12-07).

   None of these is saved. Escape goes through `$keyboard`, so map mode is a layer the key path
   knows. The shortcut is tried in Chrome, Firefox and Safari while building, starting with
   Ctrl+Shift+M (Chrome on a Mac uses ⌘⇧M to switch profiles). A key the browser takes gets
   swapped.
4. **Marking controls: a `v-mappable="target"` directive** (`views/directives/mappable.js`,
   registered in `main.js`):
   - it sets `data-mappable` on the element, `data-mapped` with the input's short label
     (`shortLabel` in `mapping.model.js`: `/fader/1`, `N36`, `CC7`, `2·N36`), and
     `data-map-selected` on the selected control;
   - in map mode, its capture-phase pointer events stop the event and set `$view.mapTarget`, so
     the control doesn't act;
   - the look is CSS on `body.map_mode`, using design tokens: a see-through accent-blue overlay
     drawn by `::after` over the whole control (`inset: 0`), its label centred in it. The
     selected control gets a stronger overlay and "Move a control…".

   - it marks the whole item, never a small button inside it: a cue's row in the cue pool
     (`v-mappable:row` marks the `uk-list` row), a chase's cell, a Master row;
   - the overlay is square, and the selected one has a `--border-width` edge, as the rest of
     the UI.

   No component gets a map mode of its own: each one only adds the directive.
5. **The Mappings popup** (`toolbar/_popups/mappings/popup.mappings.vue`), laid out like the
   Outputs popup (sketch approved on 2026-12-07):
   - `uk-popup` without a backdrop and movable, so the controls behind it stay clickable;
   - left: the mappings in sections (Cues, Chases, Groups, Master, Tempo), each a standard
     `uk-list` (icon, control, input as the row's detail, bin) under a header band;
   - right: the selected control, its input fields, its mode or range, and **CLEAR**;
   - its open state is `$view.mapMode`: MAP opens it, and DONE or closing it turns map mode off.

   The modifier strip is not touched.
6. **Inputs: plugin → handler.** `receiveControl` reads a `CONTROL_PARAM`'s transport
   descriptor into an `input` and its value. It passes both to a handler that `main.js`
   registers:
   - while `learning`, the handler links the input to `mapTarget`;
   - otherwise, `mappings.js` finds the input's mapping and acts.

   An unmapped input is dropped without a log line, since controllers send a lot.
7. **Listening.** A gateway sends LISTEN requests on connect, and again when the first mapping
   is added or a control starts waiting for an input: OSC on UDP port 8000, and MIDI over USB (all inputs). It sends
   them only while the show has mappings or a control waits, so a show without mappings never
   bothers an older gateway. A refusal gets one log line ("This gateway can't listen for OSC").
8. **Checks.** An `app:check` scenario, `mapping`, drives map mode through the UI. It feeds
   real packets (`WscPacket.create` → `serialize` → `deserialize`, with a transport descriptor)
   to `receiveControl`.

## Risks / Trade-offs

- **[A busy controller sends many inputs]** → Each input is one lookup (a Map keyed by input)
  and one write, the same as a click. No log line for unmapped inputs.
- **[The directive's capture handlers on many elements]** → They return at once when map mode
  is off.
- **[Fixed OSC port 8000]** → Said in the manual. A port setting comes with the capability
  query (WSC wishlist).
- **[No gateway listens until 7b ships]** → The check covers Studio's side. `rig/outputs` says
  which gateway version listens.

## Migration Plan

Older shows open with no mappings. The `mappings` key is ignored by older Studio versions.
