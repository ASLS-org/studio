# Tasks

## 1. Visualizer: labels

- [x] 1.1 `quality.js`: `labels` (`off`, `selected`, `all`; default selected) and `labelText` (`name`, `address`, `both`; default name) device settings, validated. `Visualizer.labels` / `labelText` accessors (select indexes) saved and applied like the other overlays. Verify: survives a reload, never marks the show unsaved.
- [x] 1.2 `fixture_labels.js`: 2D overlay canvas in the stage; `setTexts(map)` (widths measured once); per drawn frame project, skip off-screen and behind, order selected → hovered → nearest, place greedily, fade overlaps to 25 %, colours from the selection and hover; preallocated, no allocation per frame; nothing while off; with Selected only the selected and hovered fixtures. Not created in showcase. Verify: on the demo, names under each head, constant size while zooming.
- [x] 1.3 Visualizer fragment: computed texts (name, "Universe · address") watched into `setTexts`. Verify: renaming a fixture and repatching it change its label at once.

## 2. UI: Overlays

- [x] 2.1 Popup: Labels (Off, Selected, All) and Label text (Name, Address, Both) rows in Overlays. Verify (screenshots shown for approval before the checks): each mode on the demo rig, a selected and a hovered label, a crowded view.

## 3. Checks

- [x] 3.1 `app:check` scenario `labels`: by default only the selected and hovered fixtures' names; All draws each fixture's name near its projected position, not marking the show unsaved; Address reads "<universe> · <address>"; a rename updates the label; overlapping labels are faded except the selected one, drawn in orange; the setting survives a reload; panning the camera keeps drawing within the main-thread budget. Verify: `npm run app:check -- --only labels` passes and fails before this change.
- [x] 3.2 Related scenarios: `npm run app:check -- --only settings --only camera --only outline --only demo`. Verify: they pass (full run and the manual check wait for the epic branch).

## 4. Docs

- [x] 4.1 Manual: `interface/visualizer` (labels: what they show, the fade, the colours) and the Overlays row in `#settings`. Verify in `npm run docs:manual:serve`.
- [x] 4.2 AI context: `src/plugins/visualizer/CLAUDE.md` (`fixture_labels.js`, texts fed by the fragment). Verify: every path named exists.
- [x] 4.3 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Archive with `/opsx:archive add-fixture-labels`, set unit d's status in `openspec/epics/visualizer-ux.md`, PR into `feat/rework-visualizer-settings` (stacked on #104). Then, on `epic/visualizer-ux` once the stack is merged: full `npm run app:check` and `npm run docs:manual:check` before its PR into `develop`.
