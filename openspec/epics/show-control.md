# Epic: Show control

Branch: `epic/show-control` (from `develop`). Workflow: skill `git-collaboration` § Epics.

**Status (2026-12-14):** open. Units 1 to 7n, including the last round asked in review (7c, 6b,
7d), go into `develop` through PR #96. 8 (`add-show-triggers`) is kept for later in this epic;
9 (`add-timecode`) moved to `openspec/epics/timeline.md` (2026-12-14). The other open units (10c,
10d, 11, 12c) mostly wait on gateway support. 7b and 10b moved to
`openspec/epics/control-mapping.md`.

## Goal

Make Studio a console a lighting operator can run a large event on: a playback engine that
behaves like the industry's (grandMA, Eos, MagicQ, Hog, Titan). That means predictable merges,
fades without jumps, a programmer, cue lists, palettes, masters, external control and timecode,
output at scale, and reliability under pressure. Every unit stays plain to use. Studio's
strengths stay: tempo-synced effects, live previews and the 3D visualizer.

## Decisions (2026-11-24, with the user)

- **Families** (`add-cue-families`, 2026-11-25, replacing `add-cue-priorities`):
  - every channel is in a family (Intensity, Colour, Position, Beam); a cue is made for one, or
    Custom for several;
  - one cue per family in a group: a new cue takes its families, turning it off hands them back
    to the newest cue still playing, and a cue left with nothing turns off;
  - Mode **Replace** turns off what it takes over, **Layer** plays over it and gives it back;
  - across groups, the newest cue wins a shared fixture; priority (0 to 200) stays on top;
  - a family nobody holds rests: Intensity back to its level before playback, the rest stays;
  - tiles show the family icons, lit while held, dimmed once taken. No held looks, no Release.
- **Fades** are crossfades from what is on stage, and back into what is handed back to.
- **Scenes** stay on while they hold a family. Chase items play their cues' own fades, and the
  item's length is the hold (`add-cue-fades`).
- **Programmer** (`add-programmer`): it sits above every cue, is emptied with **Clear**, and is
  never saved. **Park** sits above the programmer and is saved. Each channel shows its source.

## Show control goes through WSC

Everything Studio exchanges with the outside world goes through the user's WSC protocol
(https://github.com/ASLS-org/WSC, `@asls/wsc-client` / `@asls/wsc-sdk`, skill `wsc-output`).
Studio never speaks Art-Net, OSC or MIDI itself: the gateway does.
- **Sessions are full-duplex** (spec 06).
- **Message types are protocol-neutral.** The transport descriptor (spec 05) names the protocol
  (DMX512, Art-Net, sACN, KiNET, RDM, MIDI, MIDI 2, MSC, MTC, MMC, OSC, NDI, VISCA, Modbus,
  GPI/GPO, tally, HTTP, WebSocket, MQTT, raw), the interface and the address.
- **The address system** (spec 03) gives Studio's objects protocol-neutral names, for example
  `lighting.cue.42` or `lighting.layer.2.intensity`.

| Need | WSC | Direction |
|---|---|---|
| DMX output: DMX512, Art-Net, sACN, KiNET | `STREAM_CHANNELS` per universe; params PRIORITY (sACN), TTL, IFACE_IDX | out |
| Input merge from another desk or node | `STREAM_CHANNELS` from the gateway | in |
| Timecode master: Studio drives video and audio | `STREAM_TIMECODE` over MTC, MIDI, Art-Net, OSC | out |
| Timecode chase: Studio follows LTC/MTC | `STREAM_TIMECODE` from the gateway | in |
| Trigger other systems (QLab, media servers, Companion) | `CONTROL_CUE` over MSC, OSC, MIDI, HTTP, WebSocket, GPI/GPO, with ACK | out |
| Be triggered: MSC GO, OSC, MIDI notes, Companion | `CONTROL_CUE` to Studio's cue addresses | in |
| Values to other systems (media layers, motors, PLCs, controller feedback) | `CONTROL_PARAM` over OSC, MIDI, Modbus, CANopen, ... | out |
| Faders and encoders driving Studio (MIDI, OSC controllers) | `CONTROL_PARAM` to Studio's parameter addresses | in |
| RDM: discovery and addressing | RDM transport | both |
| Cameras and tally for broadcast events | VISCA, TALLY | out |
| Gateway health, capabilities, errors, keepalive | `STATE_QUERY` / `STATE_ANSWER` / `STATE_ERROR` | both |

**Planning notes.**
- **Inbound at the gateway.** The reference JS gateway (`implementations/js/server`) forwards
  outbound streams and controls and answers keepalive. Inbound listeners (MIDI, OSC, timecode,
  DMX input) are gateway work on the WSC side. Each inbound unit checks the gateway it targets
  first, and confirms against the spec how Studio asks the gateway to listen on a port.
- **Reconnection** is up to the application (spec 06). Studio must reconnect on its own and show
  the session state.
- **Streams drop rather than queue** (spec 06): stale frames are dropped. Control messages that
  must arrive use ACK with retry.

## Units

| # | Change | Content | Status |
|---|---|---|---|
| 1 | `add-cue-fades` | Fade In / Fade Out for every cue (bars); scenes lose Duration and Loop Style and end once faded in; Relative effects fade; chase items start and end their cues by the cues' fades; the item preview draws the fades | Archived (branch `feat/add-cue-fades`, merged with `add-cue-families` in its PR) |
| 2 | `add-cue-families` | Four channel families (Intensity, Colour, Position, Beam), one cue per family in a group, newest wins, Replace (default) and Layer, hand-back and rest, kept values; family columns in the cue pool with a read-only NOW line, blind programming, cue pictures, the Add Cue family picker (`uk-choice`), family-filtered editors, family accents in the chase timeline; older cues split per family on load. Replaces `add-cue-priorities` (merge by channel, held looks), which operators found unreadable | Archived (branch `feat/add-cue-families`, PR into `epic/show-control`) |
| 2b | `rework-outputs` | One Outputs workspace (signal flow: universes → gateways → destinations, wires, inspector) replacing the connections popup, the universe Output select and the Stream widget; gateways (Connect on load, state, round-trip time, system information, log) and DMX routes (protocol, interface, destination, universe number, params, On; several per universe) saved with the show; packets per WSC (TR+GW, transport, channels from 1, Art-Net port-address); keepalive, reconnection with backoff, `STATE_ERROR` shown; toolbar OUTPUT indicator; `@asls/wsc-*` 2.2.0 | Archived (branch `feat/rework-outputs`, PR into `epic/show-control`) |
| 3 | `add-programmer` | Programmer above cues (applied when packing frames), universe-view edits on every selected fixture (same channel, colour per fixture, same angle), Clear (Preferences and Ctrl+Shift+C, the channels widget header, a channel's menu), Park (saved, above everything, in the channel's menu, Unpark in the header), channel source as colour (violet programmer, red parked, blue playback) and tooltip, fixture pool marks; hand values no longer become the rest | Archived (branch `feat/add-programmer`, PR into `epic/show-control`) |
| 4 | `wire-group-masters` | Group knob (playback master), Isolate (solo) and Blackout per group, grand master and DBO on the master column, applied when packing frames (levels only: dimmers, else additive colour; shutters untouched; parked ignores them; the programmer follows the grand master only); not saved; two-tone activity dots (sent / asked), a held-back column greys its knob and says why, double-click to full | Archived (branch `feat/wire-group-masters`, PR into `epic/show-control`) |
| 4b | `add-master-panel` | A Master panel from the master column's header: named rows, show-wide actions, a larger grand master | Dropped for now (2026-12-01): built and reviewed, judged redundant with the group pool; may come back |
| 5 | `add-cue-lists` | Cue lists: numbered steps advanced with GO and Back, per-step fade, delay and follow, as a chase mode | Dropped for now (2026-12-01): built as a chase mode and reviewed, judged confusing; may come back with a different shape |
| 6 | `add-palettes` | Colour, Position and Beam palettes (the show's, one fixture saved per type is enough) in a Palettes widget after the Fixture Pool in the universe view (puts them on stage, in the programmer) and the scene editor (links the scene's fixtures). Scenes keep values and a link per fixture and family; Update rewrites every linked scene, a playing one too; a hand edit unlinks; Record keeps the link; delete keeps the values. One undo step each | Done (archived 2026-12-05) |
| 6b | `rework-palettes` | From the review: palettes become presets in the colour picker and Pan/Tilt (a list at the widget's right end: click to apply or link, drag to reorder, double-click to rename, batch delete; ADD in the header saves new or overwrites), the Palettes widget and the fixed colour menu removed, the demo show's colours as its own presets, no Beam presets in the UI. Tried and dropped on the way: a tile window, then a floating window. Side fixes: kept NOW line unstriped, selected group's chase rows striped again | Archived (branch `feat/rework-palettes`, PR into `epic/show-control`) |
| 7 | `add-record-workflow` | Record: the programmer's hand-set values into a group's scenes (one per family; a new cue, or an existing scene with Merge or Replace) from the Channels widget header or Preferences → Record (Ctrl+Shift+R); the scenes play at full at once and the programmer lets go, so the stage doesn't move; one undo step. Highlight and lowlight left for later | Done (archived 2026-12-04) |
| 7c | `rework-record` | From the review: RECORD and CLEAR as toolbar buttons (CLEAR counts the fixtures set by hand), out of Preferences and the Channels widget header; Record saves what is on stage (hand-set values, else what the cues give, effects at that moment, before the masters), for the selected fixtures or the whole group, at any time; nothing on stage changes after it. Toolbar icons for TAP TEMPO, RECORD, CLEAR and OUTPUT, the OUTPUT dot in the toolbar's colours | Archived (branch `feat/rework-record`, PR into `epic/show-control`) |
| 7d | `add-spread` | From the review: Spread opens from the widget it spreads (SPREAD in Pan/Tilt and the colour picker, Spread… in a channel's menu), across the selected fixtures in the order picked, on stage or into the scene being edited (one undo step). Position aims the beams along a path of points (Point, Line, Curve) on a stage map (Top, Front, Side, zoom), as a reorderable list, moved / widened / turned whole; Colour spreads a gradient of stops (colours or presets) across fixtures or cells; a channel spreads From / To. Live, Apply or Cancel. Pan/Tilt moves to degrees with Fine; aiming matches the visualizer (OFL and GDTF, invert and swap); Home, Down and Audience are aimed presets in every show; OFL Pan/Tilt start at the centre | Archived (branch `feat/add-spread`, PR into `epic/show-control`) |
| 7e | `add-demo-show` | A new demo show (first run and the ASLS Demo template), played live: a ring of 16 Sharpys over the stage, 8 on the floor, LED washes on booms, blinders and strobes over the stage at 60%, on two universes; ten Master rows of short looping chases (1, 2 or 4 bars, each row one colour on a blue-to-orange energy arc, groups coloured by role); a Live group of Layer overrides; presets; an app check plays it all and fires an override; the checks move to their own test show (the earlier demo) | Archived (branch `feat/add-spread`, PR into `epic/show-control`) |
| 7f | `add-snap-channels` | Found in the demo: during fades, channels made of separate steps (colour and gobo wheels, prism, shutter and strobe modes, macros, effects, controls) jump instead of rolling through the values between: at the start of a fade in, at the end of a fade out; dimmers, colour mixing, CTO, pan/tilt, zoom, focus, frost and iris keep fading. Decided per channel from its attribute and capabilities, runtime only | Archived (branch `feat/add-spread`, PR into `epic/show-control`) |
| 7g | `fix-beam-brightness` | Found in the demo: the visualizer drew narrow beams faint and wide ones foggy. Light per solid angle with the physical exponent (1 / tan², wide clamps), light output linear in lumens, strobes and blinders without lumen data at 15 lm/W, a surface knee above normal brightness applied before the gobo, a hue-keeping bloom bright-pass; `app:check --only brightness` holds the order | Archived (branch `feat/add-spread`, PR into `epic/show-control`) |
| 7h | `fix-master-row-handover` | Found in the demo: a Master row stopped every chase at the click, so the stage went dark until the new row's Quantize. A row now hands over group by group when its chases begin (a group with nothing on the row stops then too); the playing row clicked again stops at once; an empty row does nothing | Archived (branch `feat/add-spread`, PR into `epic/show-control`) |
| 7i | `fix-wheel-colour-previews` | Found in the demo: colour previews (cue rows, chase items, NOW, preset swatches) of wheel and macro fixtures were black. `lightColour` reads them as the visualizer lights them (macro, wheel slot as filter or macro, mix); picker, Spread and Record keep the mix | Archived (branch `feat/add-spread`, PR into `epic/show-control`) |
| 7j | `fix-scene-load-inactive` | Found in the demo: opening a show wrote every scene entry onto its fixtures, unused ones too (a head opened tilted to 0), and effects wrote their first values. Only the entries a scene uses are written; effects write nothing until they play | Archived (branch `feat/add-spread`, PR into `epic/show-control`) |
| 7k | `fix-chase-loop-continuity` | Found in the demo: a looping chase restarted every item at its loop, so a look held over the whole loop faded in and out again each time and took back what a Live override held. An item reaching the end and its cue's item at bar 0 play as one (same claim, no fade at the join, effect time running on); the timeline draws the join flat | Archived (branch `feat/add-spread`, PR into `epic/show-control`) |
| 7l | `fix-ofl-default-values` | Found in the demo: an OFL fixture started every channel at 0, so a blinder whose shutter is closed at 0 gave no light from its faders. Channels start at the file's default (DMX value or percentage, 16-bit split), Pan/Tilt centred; Intensity always rests at that start value, not at a level loading or recording left | Archived (branch `feat/add-spread`, PR into `epic/show-control`) |
| 7m | `fix-wide-beams` | Found in the demo: blinders and strobes read tame and showed a dark disc in the haze at Medium when the camera sat inside their beam. Medium's soft gobo is averaged over the lit pieces of the view (open beams untouched); a lens glares from inside its beam only, growing with its light output (a wide beam from anywhere in its cone, a narrow one near its axis); blinders without lumen data count 30 lm/W, strobes 15 | Archived (branch `fix/wide-beams`, PR into `epic/show-control`) |
| 7n | `fix-chase-colours` | Found in the demo: clicking through groups repainted their chases in the group's colour (the Color select sent the value it was shown back as a choice). A select only shows a value the app sets; a group colour change repaints only the chases still in its previous colour | Archived (branch `fix/chase-colours`, PR into `epic/show-control`) |
| 7b | `add-wsc-addressing` | Replaced on 2026-12-07 by a map mode (as in Ableton or Resolume) and a gateway that listens for controllers (`add-wsc-inbound`), then moved with 10b to its own epic: `openspec/epics/control-mapping.md` | Moved (2026-12-08) |
| 8 | `add-show-triggers` | Cues and cue-list steps send WSC `CONTROL_CUE` / `CONTROL_PARAM` to other systems (QLab, media servers, Companion) through a chosen output and transport, with ACK and error feedback | To explore |
| 9 | `add-timecode` | A timecode track per show driving cue lists and chases. Studio is either master (an internal clock sent as `STREAM_TIMECODE` over MTC, Art-Net or OSC) or chase (follows `STREAM_TIMECODE` from the gateway, with freewheel on dropouts and an offset). Frame rates 24, 25, 30 and 60 | Moved (2026-12-14) to `openspec/epics/timeline.md`: sending timecode is its unit 5 `add-timecode-out`; following incoming timecode is a candidate there |
| 10 | `add-output-scale` | Output under load, Studio side only: send a universe when it changes (on every tick it changes, refreshed once a second), skip a frame instead of queueing when a gateway is busy (send errors caught), a Traffic section on the gateway's page (universes, frames sent, skipped) and an amber OUTPUT state; a universe sent to two gateways checked. Rescoped 2026-12-02 from a bench (below) | Done (archived 2026-12-04) |
| 10d | `add-output-network` | sACN priority, input merge (`STREAM_CHANNELS` in, HTP or LTP with Studio's output), node discovery. Split from 10: each needs gateway support first (upstream wishlist) | Waiting on WSC |
| 10b | `add-external-control` | Studio driven from MIDI and OSC controllers. Built as a map mode on 2026-12-07 and 12-08, then parked: overlays and clicks misbehaved on toggle controls. Moved to its own epic, `openspec/epics/control-mapping.md`, with its parked code on the local branch `wip/control-mapping` | Moved (2026-12-08) |
| 10c | `add-rdm` | RDM over WSC: discover fixtures on a line, read and set their DMX addresses and modes, compare them with the patch | To explore |
| 11 | `add-mvr-import` | MVR import (GDTF + positions from Vectorworks or Capture): patch and place a whole rig at once | To explore |
| 12 | `add-reliability` | Autosave with versions, crash recovery, show lock; undo/redo (`add-undo-redo`); visualizer in a worker (`move-visualizer-to-worker`) | Split: 12a `add-autosave-versions` (recovery of unsaved changes, versions) done; 12b `add-undo-redo` (recorded changes, in place; ⌘ shortcuts on a Mac) done; 12c show lock deferred (explained 2026-12-01, kept for later) |

## Order and dependencies

- 2 needs 1, and 3 needs 2 (its layers sit in the merge).
- 4 applies after the merge, so after 2.
- 5 to 7 share the programmer and palettes: do 3 first.
- 2b should come early: every WSC unit (8, 9, 10) builds on a correct output path.
- 8 and 9 trigger playbacks, so they come after 5.
- 7b and 10b moved to the `control-mapping` epic (2026-12-08); 8 and 9 don't wait for them.
- Each inbound unit checks the target gateway's support first.
- 10 to 12 are otherwise independent and can be done when a show needs them.

## Upstream WSC wishlist

Found while building `rework-outputs`; work for the WSC spec and `asls-server`, not Studio:

- A `STATE_QUERY` capability query: which protocols, interfaces, NICs and serial ports a gateway
  has, so Studio offers only those.
- `STATE_ERROR NO_ROUTE` (or `INCOMPATIBLE_PROTOCOL`) instead of dropping a stream the gateway
  can't send (sACN today).
- Wire the existing sACN, serial and USB DMX forwarders into the stream gateway.
- `WscClientManager.createClient` passes `onError` into the `onClose` slot.
- A query id on `STATE_QUERY`, echoed by `STATE_ANSWER`, to time keepalives exactly.

Found by the unit 10 bench (2026-12-02, this Mac, localhost, bundled gateway 2.2.0-rc.6, Art-Net,
every universe sent every tick): up to 256 universes every frame arrived (delay p95 33 ms, Studio
1.3 ms per tick); from about 300 universes (~9 MB/s) the gateway saturates (~150 % CPU), queues
everything (delay 1 to 3 s, memory growing) and the session is lost when keepalives starve; at
1024 the browser's send queue fills and `send()` throws. The limit follows the computer's power
state: rerun on battery in Low Power Mode (2026-12-03), only 64 changing universes kept up. Spec 06
says streams drop rather than queue; the implementation doesn't yet:

- `STREAM_CHANNELS` on an unreliable, unordered data channel (`maxRetransmits: 0`,
  `ordered: false`); the client opens every channel with the reliable, ordered default.
- The gateway keeps the newest frame per universe and drops older ones, instead of queueing.
- `WscClient.send()` throws "send queue is full" when the channel's buffer is full: drop the
  packet (and report it) instead.
- `getDataChannel`'s channel limit never triggers (`Object.keys` on a `Map`).

## Candidates (not planned yet)

- A tracking backup: a second Studio following the main one (its playback state over WSC, through
  the gateway or Studio to Studio), taking over the output when the main one goes quiet.
- Several operators on one show (remote tablets), the same way.
- Camera control and tally for broadcast events (VISCA, TALLY).
- Effect speed groups and per-effect tap.
