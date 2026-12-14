# Epic: Console

Branch: `epic/console` (from `develop`). Workflow: skill `git-collaboration` § Epics.

**Status (2026-12-14):** units 1 and 2 archived; unit 3 proposed. Each unit refines its specs,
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
- **Saved with the show and undoable**, like any show edit. Playing a widget is never an undo
  step and never marks the show unsaved.

## Units

| # | Change | Content | Status |
|---|---|---|---|
| 1 | `add-app-modes` | A mode rail (Program, Console; Timeline later), a layout per mode, the visualizer in all; the mode per device; Alt+digit shortcuts | Archived (branch `feat/add-app-modes`, PR into `epic/console`) |
| 2 | `add-control-targets` | The show's playback controls as addressable targets (kind, live state), driven by the app's own rules; a permanent hidden id per cue and chase, so bindings follow them | Archived (branch `feat/add-control-targets`, stacked on 1) |
| 3 | `add-console` | Pages of pads, buttons, faders and knobs on a grid, bound to targets; Edit and Play; saved and undoable | Proposed |

## Order and dependencies

- 1 and 2 are independent; 3 needs both.
- The timeline epic needs unit 1 (its mode) and unit 2 (timelines become targets), so this epic
  goes into `develop` first.
- Each unit runs lint and its own `app:check` scenarios; the full `app:check` and
  `docs:manual:check` run once on the epic branch before it goes into `develop`.

## Open questions (settled when a unit is refined)

- The grid: fixed cell size or columns that follow the screen; how a page fits a smaller screen.
- What a widget shows when its target is unbound, and whether Play hides unbound widgets.

## Candidates (not planned yet)

- Display tiles: BPM, the timeline clock, a chase's progress.
- A fader setting a cue's own level, as a console's playback faders do (a per-cue level in the
  engine).
- The console on a tablet or a second screen over the network.
- Controller mapping on the same targets (the `control-mapping` epic).
