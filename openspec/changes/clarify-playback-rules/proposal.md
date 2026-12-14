# Proposal

Epic: `openspec/epics/console.md`, unit 4.

## Why

Who controls the stage is ambiguous, most of all in the console. Every chase item counts as a new
start, so a loop takes the stage back from an override fired by hand; stopping the override shows
nothing until the chase's next item; a lit button only means "running", even when fully covered;
nothing gives the stage back to what is programmed. Desks answer with priorities to learn; Studio
should answer with three plain rules and a state anyone can read.

## What Changes

- **Last pressed wins.** In a group, each family shows what the operator pressed last (Replace,
  Layer and flashes as today).
- **Chase steps aren't presses.** A chase or Master row counts as pressed once, when pressed (not
  when its Quantize comes). Its items take families with that press, so a loop never takes over
  from something pressed after it; a cue pressed before it is taken over where the chase plays.
- **Letting go reveals what's underneath.** A covered chase keeps running; stopping the override
  shows it again where it has got to, mid-item.
- **Release** targets, per group and for the show: turn off every cue started by hand, giving
  the stage back to the chases (else the rest).
- **One status, everywhere:** Off, On (on stage), **Covered** (running, every family it plays
  held by something pressed later) or **Waiting** (`add-console`), shown alike by console
  buttons, group pool cells, Master rows and cue pool rows; hovering names what covers it.
- The manual's "What plays together" is rewritten around the three rules.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `playback`: start order by press; covered cues keep running; Release.
- `chases`: items take families with their chase's start; a covered chase reveals mid-item.
- `master`: Master rows start as one press; Release for the show.
- `control-targets`: the Covered state; Release targets.
- `console`: buttons show Covered (after `add-console` is archived).

## Impact

- Showfile: none (no saved field changes).
- Unsaved marker: none (playback state only).
- Live playback: the merge's start order; no new per-tick work (Covered comes from the
  families each cue already holds).
- WSC output: follows the new rules. Visualizer: none.
- Web vs Electron: same.

## Out of scope

- Per-cue or per-playback priorities, set by the operator.
- Fade timings of presses (`add-live-timing`).
- Greying out widgets: every control stays usable; its state says what it does.

Manual: `concepts/timing` (What Plays Together), `programming/playback`, `programming/chases`
(When an item ends), `interface/console`, `reference/glossary` (Covered, Release).
