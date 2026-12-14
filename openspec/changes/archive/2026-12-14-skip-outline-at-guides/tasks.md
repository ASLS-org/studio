# Tasks

## 1. Visualizer

- [x] 1.1 `visualizer.js`: no outline pass at Guides quality (`lighting.level`). Verify: at Guides the selected fixture has no outline and its label shows in orange; at Low and above the outline is back.

## 2. Checks

- [x] 2.1 `app:check`: the `outline` scenario covers Guides (no outline drawn there, back at Low); `textscroll` rests on cut-off UI at 900 × 600. Verify: `npm run app:check -- --only outline --only textscroll --only scopes` passes, `scopes` five runs in a row.
- [x] 2.2 Full `npm run app:check` and `npm run docs:manual:check` pass (the epic's final run).

## 3. Docs

- [x] 3.1 Manual: `interface/visualizer` (no outline at Guides, the labels show the selection), the glossary's Haze link. Verify: `npm run docs:manual:check` passes.
- [x] 3.2 AI context: `src/plugins/visualizer/CLAUDE.md` (outline skipped at Guides). Lint the touched files.
