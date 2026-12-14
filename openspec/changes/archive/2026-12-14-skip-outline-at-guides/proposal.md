# Proposal

## Why

At Guides quality, the level Studio picks on computers without a usable graphics card, the 3D
view is drawn in software. There the selection outline (`rework-visualizer-highlight`) makes the
view stall for 1 to 1.8 s when an effect starts while a fixture is selected or hovered, then
slows every frame for about a second: the epic's full `app:check` (`scopes`) catches it in most
runs. On a real graphics card there is no stall. Neither dropping the outline's multisampling
nor its depth pass removes it; only skipping the outline does.

## What Changes

- At Guides quality the outline pass is skipped: no outline for selected or hovered fixtures.
- The selection still shows there: since `add-fixture-labels`, selected and hovered fixtures are
  labelled by default (orange for the selection, the row's colour on hover), and the move/rotate
  gizmo still attaches.
- Low, Medium and High keep the outline as it is.
- From the epic's checks: the glossary links to the visualizer's merged Haze & Light section,
  and the `textscroll` check rests on cut-off UI at 900 × 600 (at 1100 × 700 every panel now
  fits, since the 3D view shrinks with its panel).

## Capabilities

### New Capabilities

### Modified Capabilities
- `visualizer`: the selection and hover outlines are not drawn at Guides quality.

## Impact

- Showfile: none. Unsaved marker: none. Live playback and timing, WSC output: none.
- Visualizer: one pass less per frame at Guides; no stall when an effect starts.
- Web vs Electron: same.

## Out of scope

- A different highlight look at Guides (the labels stand in).
- Finding the exact draw that stalls the software renderer.

Manual: `interface/visualizer` (the outline's note on Guides, the Guides row of the levels table),
`reference/glossary` (the Haze link).
