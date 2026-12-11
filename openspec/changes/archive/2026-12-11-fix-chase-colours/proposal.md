## Why

Clicking a group in the group pool repaints all its chases in the group's colour: the demo's row
colours are lost on Ring and Floor as soon as the operator opens them. The Group Settings colour
select emits a choice whenever the group shown changes (its watcher treats the new group's value as
a pick), the widget writes it back to `group.color`, and the group's colour setter repaints every
chase. Even a deliberate change of a group's colour wipes the colours its chases were given.

## What Changes

- A select input whose value is changed by the app (another item opened) only shows the new value;
  only the operator's choice (pointer or keyboard) emits it. This applies to every select.
- Setting a group's colour to the colour it already has changes nothing.
- Changing a group's colour repaints only its chases that were in the group's old colour; chases
  given a colour of their own keep it.

## Out of scope

- Picking a chase's colour (already in Chase Settings), or a colour per Master row.
- Other side effects of selects beyond emitting on a value set by the app.

## Capabilities

### New Capabilities

### Modified Capabilities
- `uikit`: "Select inputs show and move the selection" (a value set by the app isn't a choice).
- `grouping`: adds how a group's colour reaches its chases.

## Impact

- Code: `src/views/components/uikit/inputs/select/uikit.input.select.vue` (watcher),
  `src/models/DMX/group.model.js` (colour setter).
- Showfile format: none. Unsaved marker: clicking groups no longer marks the show unsaved through
  chase colours. Live playback, WSC output, visualizer: none. Web vs Electron: same.
- Manual: `programming/groups` (the Color setting: chases in the group's colour follow it).
