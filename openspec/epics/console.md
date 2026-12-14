# Epic: Console

Branch: `epic/console` (from `develop`). Workflow: skill `git-collaboration` § Epics.

**Status (2026-12-14):** units 1 to 3 archived; units 4 and 5 proposed. Each unit refines its specs,
design and tasks on its own branch, starting with screen mockups (sketch before building).

## Goal

Studio needs two things to be a stable v1: a **Console** to run a show live and a **Timeline** to
arrange long or timecoded shows (`openspec/epics/timeline.md`). This epic builds the console and
the two foundations both modes share: a mode switch and one list of control targets.

## Decisions (explored 2026-12-14, with the user)

- **Whole-screen modes:** **Program** (today's screen), **Timeline** and **Console**, with the
  visualizer in all three. A timeline panel in the modifier strip was rejected: the strip
  is too short, and the console needs a screen anyway.
- **A mode rail down the left edge** (settled 2026-12-14 from mockups, in `add-app-modes`): one
  icon per mode, with the current one lit. A switch in the toolbar was rejected as too crowded,
  and so were icons beside the show name. A mode shows on the rail only once it has content, so
  Timeline joins with `add-timelines`. Shortcuts: Alt+1, Alt+2, Alt+3.
- **One list of control targets** for the console, the timeline (timelines become targets) and
  the parked controller mapping (`openspec/epics/control-mapping.md`), which resumes on top of
  it.
- **Console widgets drive playback targets only in v1:** cues, chases, Master rows, timelines,
  group knobs, Isolate and Blackout, the grand master and DBO, Play/Pause, Tap and BPM. No direct
  fixture channels: a smoke burst or a strobe hit is a cue on a pad in Hold mode. Fixture
  channels would write into the programmer, which Clear empties.
- **Edit and Play.** Widgets don't act in Edit, so nothing sits over a live control. Overlays on
  live controls are what parked the controller mapping.
- **Bindings follow their cue or chase** (2026-12-14, in `add-control-targets`): a chase dragged
  to another row keeps its pads. Cues and chases get a hidden permanent id; Master rows stay
  positions.
- **The console's look** (mockups approved 2026-12-14, `add-console`): square cells, dark tiles
  with a coloured top edge, filled while live; EDIT/DONE in the header; a floating Widget panel
  over the visualizer in Edit; Pad and Button merged into one kind (Toggle or Hold).
- **Saved with the show and undoable**, like any show edit. Playing a widget is never an undo
  step and never marks the show unsaved.
- **Three playback rules** (explored 2026-12-14 against grandMA, Eos, Hog, MagicQ, Titan and
  Ableton's Session view, for `clarify-playback-rules`): last pressed wins; a chase or Master
  row counts as pressed once, when pressed, so its steps and loops never take over from a later
  press; a covered chase keeps running and shows again when the override stops. **Release** per
  group and for the show. Operator-set priorities were rejected as a learning curve; greying out
  incompatible widgets too: every control stays usable and its state (Off, On, Covered, Waiting)
  says what it does, the same in the console, group pool and cue pool.
- **Where it plays can override how** (`add-live-timing`): fade times come from the button or
  chase item if set, else the live Fade master (in bars) if not at *Cue*, else the cue's own
  fades. Buttons carry times only (curves stay the cue's, edited in Program); Hold buttons snap
  by default; chase items keep their programmed fades.

## Units

| # | Change | Content | Status |
|---|---|---|---|
| 1 | `add-app-modes` | A mode rail (Program, Console; Timeline later), a layout per mode, the visualizer in all; the mode per device; Alt+digit shortcuts | Archived (branch `feat/add-app-modes`, PR into `epic/console`) |
| 2 | `add-control-targets` | The show's playback controls as addressable targets (kind, live state), driven by the app's own rules; a permanent hidden id per cue and chase, so bindings follow them | Archived (branch `feat/add-control-targets`, stacked on 1) |
| 3 | `add-console` | Pages of buttons (Toggle, Hold), faders and knobs on a grid of cells, bound to targets; unlocked editing (double-click to add, bar to move, corner to resize, popup with a target picker), Lock; saved and undoable; a demo page | Archived (branch `feat/add-console`, stacked on 2) |
| 4 | `clarify-playback-rules` | Last pressed wins; chase steps aren't presses; letting go reveals the chase underneath; Release targets; Off / On / Covered / Waiting shown alike everywhere | Proposed |
| 5 | `add-live-timing` | The timing ladder (button or item → Fade master → cue); a button's Fade; Fade master and Snap targets; Hold buttons snap | Proposed |

## Order and dependencies

- 1 and 2 are independent; 3 needs both; 4 needs 3 (Covered on buttons, after Waiting); 5 needs
  4 (a release fades by the ladder).
- The timeline epic needs unit 1 (its mode) and unit 2 (timelines become targets), so this epic
  goes into `develop` first.
- Each unit runs lint and its own `app:check` scenarios; the full `app:check` and
  `docs:manual:check` run once on the epic branch before it goes into `develop`.

## Open questions (settled when a unit is refined)

- Unit 4: how Covered looks on each surface (mockups first); whether a Master row's press
  also releases hand-fired cues in the groups it starts.
- Unit 5: the Fade master's steps and where it sits on the demo console.

## Candidates (not planned yet)

- Display tiles: BPM, the timeline clock, a chase's progress.
- A fader setting a cue's own level, as a console's playback faders do (a per-cue level in the
  engine).
- The console on a tablet or a second screen over the network.
- Controller mapping on the same targets (the `control-mapping` epic).
