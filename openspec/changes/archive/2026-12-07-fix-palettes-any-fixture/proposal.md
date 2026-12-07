# Proposal

## Why

Palettes from `add-palettes` (PR #94, not merged yet) look broken in use:

- A palette does nothing on a fixture model it wasn't saved from. Patch a new kind of light, click
  "Deep blue", and nothing happens.
- In the scene editor, a Colour palette clicked in a Position scene writes colour into that scene,
  so one cue now sets two families. The editor doesn't show those values.
- ADD can save an empty palette (a Colour palette from fixtures with no colour channels).
- UPDATE replaces the whole palette with the selected fixtures' values, so other models' values
  are lost.

## What Changes

- **Any fixture takes a palette.** Besides each saved fixture's values, a palette keeps a look
  that doesn't depend on the model:
  - Colour: the colour, mixed on each fixture's own colour channels (as the colour picker does).
  - Position: the aim, at the same angle when both fixtures' ranges are known, else the same
    pan and tilt values (as the universe view does with several fixtures).
  - Beam: each channel's value, matched by kind (Zoom on Zoom, Focus on Focus).
  The same model still takes its saved values exactly. Palettes saved before this change get
  their look when the show opens, from a fixture of a saved model.
- **The scene editor** only applies palettes of the scene's family: the other columns are greyed
  out.
- **ADD and UPDATE** are greyed out when the selected fixtures have nothing of that family to
  save (no such channels, or none set in the scene).
- **UPDATE keeps other models:** it replaces the values of the models it saves, and the look.

Out of scope:
- Colour wheels on fixtures without colour mixing (they take values only from their own model).
- Gobo and prism slots across models (their numbers mean different things).

## Capabilities

### New Capabilities

### Modified Capabilities
- `palettes`: any fixture takes a palette; family limits in the scene editor; ADD/UPDATE only
  with something to save; UPDATE keeps other models.

## Impact

- Showfile format: an optional `look` per palette. A palette without one gets it on load; the
  show stays saved.
- Unsaved marker, live timing, WSC output, visualizer: none (values are copied when applied).

Manual: `programming/palettes` (any fixture, greyed columns and buttons).
