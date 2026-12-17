# Proposal

Epic: `openspec/epics/console.md`, unit 4.

## Why

Who controls the stage is ambiguous, most of all in the console. Every chase item counts as a new
start, so a loop retakes the stage from an override fired by hand; stopping the override shows
nothing until the chase's next item; a lit key only means "running"; nothing gives the stage back
to what is programmed. Studio should answer with three plain rules, not priorities to learn.

## What Changes

- **Last pressed wins.** In a group, each family shows what the operator pressed last (Replace,
  Layer and flashes as today).
- **Chase steps aren't presses.** A chase or Master row is one press, at the press (not its
  Quantize); its items rank with it, so a loop never takes over from a later press.
- **Letting go reveals what's underneath.** A covered chase keeps running; stopping the override
  shows it again where it has got to, mid-item.
- **Chases of a group play together**; one another chase has taken entirely stops by itself.
  Master rows still change section.
- **Release**, per group and for the show: cues played by hand turn off.
- **Console keys** read Off, On, **Covered** (hovering names by what) or **Waiting**; pressing a
  covered key **asserts** it. A key's mode defaults to **As the cue**. Group pool cells blink
  while waiting.
- The manual's "What plays together" is rewritten around the three rules.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `playback`: start order by press; covered cues keep running; Release.
- `chases`: chases play together; items rank with their chase's press; a covered chase
  reveals mid-item.
- `master`: Master rows start as one press; Release; waiting cells blink.
- `control-targets`: Covered; Assert; Release targets.
- `console`: covered keys; a press by the key's state; a key's mode As the cue (default),
  Toggle or Hold.

## Impact

- Showfile: none (no saved field changes).
- Unsaved marker: none (playback state only).
- Live playback: the merge's order; no new per-tick work.
- WSC output: follows the new rules. Visualizer: none.
- Web vs Electron: same.

## Out of scope

- Per-cue or per-playback priorities, set by the operator.
- Fade timings of presses (`add-live-timing`).
- Override marks on clips, or anything needing the visualizer.

Manual: `concepts/timing` (What Plays Together), `programming/playback`, `programming/chases`
(When an item ends), `interface/console`, `reference/glossary` (Assert, Covered, Release).
