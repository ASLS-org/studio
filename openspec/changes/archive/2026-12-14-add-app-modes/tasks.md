# Tasks

## 1. View state

- [x] 1.1 `$view.mode` and `setMode(mode)` in `views/view.state.js`, the `MODES` list (key, name,
  icon, shortcut, available), the mode read from and written to `localStorage`
  (`asls.app.mode`, Program when unknown); leaving Program closes the panel's popups (the
  activity blurs a focused element in a hidden region). Verify: in the running app, `$view.setMode('console')`
  from the console, reload, the mode is still Console and the show isn't marked unsaved.
- [x] 1.2 `$view.highlight` is empty outside Program. Verify: select two fixtures, switch to
  Console, no outline or label; back to Program, they're highlighted again.

## 2. UI

- [x] 2.1 The rail fragment (`fragments/rail/rail.fragment.vue`): one cell per available mode,
  icon, tooltip with name and shortcut, the current one lit with an orange left edge, the
  toolbar blocks' hover and active colours. Verify: screenshot of the rail in Program and
  Console, shown to the user before the checks.
- [x] 2.2 `app.activity.vue`: the rail and the mode area; Program's regions under `v-show`; the
  Console placeholder fragment (`fragments/console/console.fragment.vue`: a widget-like header
  and Studio's idle stripes) beside the visualizer at full height. Verify: switch both ways with
  a chase playing; the chase never stops, the visualizer draws at its new size at once, and
  Program comes back with the same panel, selection and scroll.
- [x] 2.3 Shortcuts Alt+1 and Alt+3 through `$keyboard.addShortcut`; `matchShortcut` compares
  `e.code` for Alt with a digit. Verify: ⌥1 and ⌥3 in Chrome and Safari on a Mac, nothing
  happens while typing in a field or with a popup open.
- [x] 2.4 Measure the hidden panels' cost: `app:check` main-thread blocks in Console with the
  demo playing; add the live mixin's skip only if it shows. Verify: the numbers, before and after.

## 3. Checks

- [x] 3.1 An `app:check` scenario `modes`: the rail lists Program and Console; switching keeps a
  playing chase and the panel in view; the highlight clears outside Program; the mode survives a
  reload without the unsaved marker; Alt+3 and Alt+1 switch; a switch blocks the main thread for
  less than 50 ms. Verify: `npm run app:check -- --only modes`.

## 4. Docs and context

- [x] 4.1 Manual: `getting-started/interface` (the mode rail and the modes), `reference/shortcuts`
  (Alt+1, Alt+3, the Linux note), `reference/glossary` (mode). No preview preset maps to
  `app.activity.vue`; the manual check runs on the epic branch. Verify: `npm run
  docs:manual:serve`, the pages read right.
- [x] 4.2 AI context: `src/views/CLAUDE.md` (modes and the rail, `$view.mode` being the one value
  of `$view` stored on the device, the visualizer never re-parented). Verify: every path named
  exists.
- [x] 4.3 `npx eslint` on all touched files is clean.
