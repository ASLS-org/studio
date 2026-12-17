# Epic: Console

Branch: `epic/console` (from `develop`). Workflow: skill `git-collaboration` § Epics.

**Status (2026-12-17):** units 1 to 5 and 7 archived; unit 6 deferred. Each unit refines its
specs, design and tasks on its own branch, starting with screen mockups (sketch before building).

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
### The show model (rethought 2026-12-15, with the user)

Studio had the right pieces (groups, family cues, bar chases, rows, masters) but each level replaced
by its own scope (a cue its family, a chase its group, a row the show), and the show itself had no
object. Explored against grandMA, Eos, Hog, MagicQ, Onyx, Titan, Lightkey and Ableton; the
decisions keep the concepts few, so beginners still read the show at a glance.

- **D1 · Last press wins, everywhere.** Each family goes to what the operator pressed last; a
  chase or Master row is one press, at the press (not its Quantize), and its items rank with it,
  so a loop never takes over from a later press (unit 4).
- **D2 · Chases of a group play together.** A chase stops by itself when chases pressed later
  hold, Replace and faded in, every family it plays (as Hog releases an overridden list); cues
  played by hand only cover it, and stopping them reveals it. Rejected: one chase per group
  (Ableton's track rule; lights merge per family), a per-chase "exclusive" option (unit 4).
- **D3 · No override tier.** Overrides are presses: Replace cues get replaced by a later press,
  Layer cues sleep under it (their console key shows Covered and one press asserts them back),
  Hold keys stay on top while held, Release gives everything back. Rejected: an Override layer
  above chases (a concept with its own failure: a forgotten override pinning the stage) (unit 4).
- **D4 · Sections.** Master rows become named, coloured, ordered **Sections**, the show's running
  order, with GO and Back targets; an empty cell is explicit: **stop** (default, as today) or
  **keep**; launching a section is one press handing over group by group (unit 5).
- **D5 · Sections stay positional.** A cell is the chase on that row (Ableton's session grid);
  reuse is a duplicate. Rejected: sections referencing chases (abstract in a grid) (unit 5).
- **D6 · No Look object.** A look is a one-step chase; **Record → New chase** captures the stage
  in one click, a lane per family (unit 6). Rejected: a Look type (a second word for one thing).
- **D7 · The group pool is the session grid.** Groups as columns, sections as rows, several lit
  cells per column, waiting cells blinking, Release under each column; the Timeline is its
  arrangement view, on the same clips (unit 5 for the section header; the timeline epic).
- **D8 · Covered on console keys only.** Other chases taking a chase stop it (D2), so a lit chase
  doing nothing only happens under hand cues covering everything; who holds what stays on
  demand where values are (channel sources, the cue pool's NOW), as on the desks. Rejected:
  darkened cells, per-family marks on clips, outlines on stage (the visualizer is optional).
- **D9 · The surface decides flash or toggle.** A key's mode is **As the cue** (default: Hold
  for a Temporary cue), **Toggle** or **Hold** (unit 4).
- **D10 · Vocabulary.** Master rows become **Sections** in the UI and the manual; their
  addresses (`lighting.master.row.<n>`) stay, so bindings don't break (unit 5).
- **Live timing** (`add-live-timing`): a live **Fade master** (in bars) replaces the fades of
  cues played by hand when it isn't at *Cue*, read at the press (grandMA3 Executor Time, the Eos
  Manual Time Master); **Snap** holds it at 0; hits held down keep their cue's own fades
  (a blinder hit's decay); a cue key shows the cue's
  hand play only (desks light a key for what it plays). Keys carry no fade times of
  their own (desks don't: copy the cue); chase items keep their programmed fades.

## Units

| # | Change | Content | Status |
|---|---|---|---|
| 1 | `add-app-modes` | A mode rail (Program, Console; Timeline later), a layout per mode, the visualizer in all; the mode per device; Alt+digit shortcuts | Archived (branch `feat/add-app-modes`, PR into `epic/console`) |
| 2 | `add-control-targets` | The show's playback controls as addressable targets (kind, live state), driven by the app's own rules; a permanent hidden id per cue and chase, so bindings follow them | Archived (branch `feat/add-control-targets`, stacked on 1) |
| 3 | `add-console` | Pages of buttons (Toggle, Hold), faders and knobs on a grid of cells, bound to targets; unlocked editing (double-click to add, bar to move, corner to resize, popup with a target picker), Lock; saved and undoable; a demo page | Archived (branch `feat/add-console`, stacked on 2) |
| 4 | `clarify-playback-rules` | D1, D2, D3, D8, D9: last press wins, chase steps aren't presses, a covered chase reveals, chases of a group play together (auto-stop when taken entirely), Release, console keys Covered (Assert) and Waiting, waiting cells, a key's mode As the cue | Archived (branch `feat/clarify-playback-rules`, stacked on 3) |
| 5 | `add-sections` | D4, D5, D7, D10: Master rows as named, coloured, ordered Sections; stop or keep per empty cell; GO and Back targets; the session grid's section header | Archived (branch `feat/add-sections`, stacked on 4); with the colour rule (a chase's own colour, else its named section's, else its group's) |
| 6 | `add-record-chase` | D6: Record → New chase from the stage, a lane per family | Deferred (2026-12-16, by the user; its proposal stays in `openspec/changes`) |
| 7 | `add-live-timing` | The Fade master (hand plays, read at the press, double-click to *Cue*) and Snap targets; held hits keep their own fades; cue keys show the hand play only; no per-key fades | Archived (branch `feat/add-live-timing`, stacked on 5); with new buttons 7 × 7, `fix-fade-continuity` (fades start where the stage is, a covered cue fades back, Hold is momentary), `fix-fade-reveal` (looks come back along a fade-out) and `rework-merge-stack` (each fixture follows the last press, every layer blends, proportional fades; Hold keys may follow the Fade master; key LEDs follow the fade) |

## Order and dependencies

- 1 and 2 are independent; 3 needs both; 4 needs 3 (Covered on buttons, after Waiting); 5 needs
  4 (a section press is one press, chases play together); 6 needs 4 (a recorded chase layers);
  7 needs 4 (Release, Hold) and 5 (the demo console's keys).
- The timeline epic needs unit 1 (its mode) and unit 2 (timelines become targets), so this epic
  goes into `develop` first.
- Each unit runs lint and its own `app:check` scenarios; the full `app:check` and
  `docs:manual:check` run once on the epic branch before it goes into `develop`.

## Open questions (settled when a unit is refined)

- Unit 5: the section header's look (mockups first); what GO does past the last section (stop,
  or nothing); whether GO also takes a section's own Quantize or each chase's.

## Candidates (not planned yet)

- Display tiles: BPM, the timeline clock, a chase's progress.
- A fader setting a cue's own level, as a console's playback faders do (a per-cue level in the
  engine).
- The console on a tablet or a second screen over the network.
- Controller mapping on the same targets (the `control-mapping` epic).
