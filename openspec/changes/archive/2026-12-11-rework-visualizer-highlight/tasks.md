# Tasks

## 1. Visualizer: outline

- [x] 1.1 Add `src/plugins/visualizer/outline.js` (mask companions per pool, depth prepass, two mask passes into a multisampled target, anti-aliased composite; selected 2 px `#F08A24` on top, hovered 1.5 px in the row's colour, hidden parts at 35 %; target sized to the drawing buffer, resized and disposed) and remove `instance_highlight.js`. Verify: in the running app a selected fixture shows an orange outline with no fill, at the same width zoomed in and out.
- [x] 1.2 `geometry_fixture.js`: pools create and dispose a mask companion in the outline's scene instead of the fill and shell; the `highlight` attribute holds `selected + 2 × hovered`; `GeometryFixture.hovered`. `fixture_renderer.js`: `setHover(ids)`, re-applied after a patch rebuild, and `hasHighlight`. `visualizer.js`: the outline renders after the lighting when `hasHighlight`. Verify: selecting and hovering (from the console) outline the right fixtures; nothing extra is drawn with nothing highlighted.

## 2. Views: hover

- [x] 2.1 `$view.hoverIds`, `hoverColor` and `hoverFixtures(ids, color)`, cleared on show load; the visualizer fragment applies it with `setHover`. Verify: `$view.hoverFixtures([2])` from the console outlines fixture 2 in light grey.
- [x] 2.2 `uk-list` emits `hover` (item or `null`, also on unmount); `views/utils/hover.js` (`rowFixtureIds`, `rowHoverColor`, `hoverRow`); patch bay, fixture pool widget, Scene Fixtures, the effect's Channel Fixtures Activity, Repatch popup, group popup and the group's Patch popup set the hover; `uk-cue-container` emits `header-hover` and the group pool maps it to the group's fixtures. Verify: hovering each kind of row outlines its fixtures and leaving clears it; the selection doesn't change.

## 3. Checks

- [x] 3.1 `app:check` scenario `outline` (demo show): with a fixture selected, orange pixels ring its body and none fill it; zoomed out, the ring stays about 2 px; hovering a patch bay fixture row, then the Ring group header, outlines them in their universe's and Ring's colour, the selected fixture staying orange; leaving clears it; nothing highlighted draws no outline. Verify: `npm run app:check -- --only outline` passes and fails on the code before this change.
- [x] 3.2 Related scenarios: `npm run app:check -- --only highlight select panels camera brightness demo`. Verify: they pass (full run and the manual check wait for the epic branch).

## 4. Docs

- [x] 4.1 Manual: `interface/visualizer` (Placing Fixtures: outline instead of the old look; hovering rows), a sentence where the rows are described on `programming/patching` and `programming/groups`. Verify in `npm run docs:manual:serve`; `docs:manual:check` deferred to the epic branch.
- [x] 4.2 AI context: `src/plugins/visualizer/CLAUDE.md` (module table: `outline.js` replaces `instance_highlight.js`; the highlight state), `src/views/CLAUDE.md` (`$view.hoverFixtures`, `uk-list` `hover`). Verify: every path named exists.
- [x] 4.3 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Archive with `/opsx:archive rework-visualizer-highlight`, set unit b's status in `openspec/epics/visualizer-ux.md`, PR into `feat/rework-visualizer-camera` (stacked on #102).
