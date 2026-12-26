# Views (src/views)

Use skill `vue-ui-change` for any UI work. This file is the map.

```
views/
  view.state.js          ViewState ($view): mode, panel in view, selection by id, memory, popups
  keyboard.js            Keyboard ($keyboard): top popup → focused block → global shortcuts
  activities/            top-level screens
    app/app.activity.vue   main shell: opens the saved show or the demo, lays out fragments
    app/_popups/           app-level popups (splash, error, Recover Show at startup)
    app/fragments/<area>/  toolbar, rail (modes), patch-bay, group-pool, visualizer, console,
                           timeline, modifiers/{universe,group,chase}
      _widgets/            widgets scoped to that fragment (modifiers/_widgets: shared by the
                           modifiers, e.g. the cells selector used by universe and scene views)
      _popups/             popups scoped to that fragment
    visualizer/            standalone visualizer route (/visualizer)
  components/uikit/      `uk-*` design system, registered globally in main.js
  mixins/                popup.mixin.js (v-model open/close), modal.mixin.js (named popup
                         state in $view), keys.mixin.js (keyboard block), color.mixin.js
  utils/                 palette, setCapture (exposed as this.$utils); channel.icons.js and
                         channel.presets.js (channels widget: icon per function, range menu);
                         dmx.js (addresses shown 1-512, stored from 0); placement.js (pure
                         pose maths: line, grid, circle, arc, align, distribute, fan,
                         aim for the Arrange popup; mounts, turn and tilt for the
                         Position Tool; patchPoses for where the patch popup puts new
                         fixtures); effect.scope.js (an effect's waves sampled over one loop
                         and matched per fixture, colour mixing, pan/tilt angle ranges
                         from profiles and the degree view, speed, absolute shapes,
                         spreads and colour presets: the Pan/Tilt and Colour scopes;
                         availableChannels by family); cue.families.js (each cue family's
                         name, icon and hint); cue.previews.js (a cue pool chip's
                         picture and value line: colour, level, aims, beam, wave or path,
                         "75%", "Pan 30° Tilt 45°"; waves over one cycle; cached per cue;
                         colours through `getLightColour`: wheels and macros as lit);
                         cue.now.js (NOW: a family's source and value, the kept cue);
                         presets.js (saving a preset from the stage or a scene,
                         new or overwritten; deleting presets; a colour preset's colour,
                         wheels included, a position preset's aim);
                         spread.js (Spread: Line and From centre factors, colour stops, paths
                         along points, Width / Turn / Centre); spread.target.js (what a Spread
                         popup writes: the stage through the programmer, or the scene being
                         edited, one undo step); channel.source.js (what drives a channel: parked,
                         programmer, cue, kept, rest, with its colour); chase.outcome.js
                         (who holds what along a chase's timeline); outputs.js (gateway and route states for
                         the Outputs views); target.tree.js and target.preview.js (control
                         targets by place, their paths, kinds and previews: the console);
                         chase.colour.js (the colour a chase shows: its own, else its named
                         section's, else its group's); open.show.js (every way to open another
                         show goes through it: reload, or put the view back and report);
                         export.show.js (writes the `.asls` and downloads it); size.js ("8.9 MB")
```

## Ground rules

- Options API only (`name`, `compatConfig: { MODE: 3 }`, `components`, `props`, `emits`, `data`,
  `computed`, `watch`, methods, hooks). No `<script setup>`, no Composition API.
- Show state comes from `this.$show` (reactive singleton). Read it directly and call model methods.
  Don't copy model state into local `data`. There is no Vuex/Pinia store.
- Live values (channel values, cue state/progress, chase playheads, DMX activity) are written by
  playback outside Vue: read them through `views/mixins/live.mixin.js` (`live(value)`), which
  refreshes with `$liveTicker` (25 Hz while playing; `$liveTicker.bump()` after edits).
- **Modes** (`$view.mode`, `MODES` in `view.state.js`): Program, Timeline, Console, chosen
  on the rail (`fragments/rail/`, Alt+digit), each lit in its own `color` (never a family's). The mode is the one `$view` value kept on the device
  (`localStorage` `asls.app.mode`), never in the show. `app.activity.vue` keeps one layout tree:
  the visualizer is never unmounted or moved (its WebGL state survives), Program's regions are
  hidden by `app.live.region.vue` (never `v-show` on them: it redraws a component's whole tree at
  each switch), whose live widgets stop refreshing while hidden; the modifier panels too
  (`modifier.fragment.vue`, regions nest). `$view.highlight` is empty outside Program.
- **What's in view is `$view`'s** (`views/view.state.js`), the single source of truth for the
  panel (universe, group, chase), the selected cue, fixtures and cells, and the open popups.
  Navigate with its actions (`openUniverse`, `openGroup`, `openChase`, `openFixture`), select
  with `selectCue` / `selectFixtures` / `selectCells`, read its getters (`universe`, `group`,
  `cue`, `chase`, `fixtures`; per context `universeFixtures`, `groupFixtures`). It holds ids and
  resolves them on read, so deletes fall back to the first item without repair code: never copy
  its objects into `data`, never write a "selected" flag of your own. Each group and universe
  remembers its selection for the session (never saved). The router only has activities.
- **Lists bound to a selection** use `uk-list`'s `selection` prop (ids) and `selection` event,
  not `auto-select-first`; a row's double-click is `activate` (fixture rows emit
  `visualizer_frame`), its hover `hover` (item, `null` on leave or unmount): lists of fixtures call
  `utils/hover.js` `hoverRow` → `$view.hoverFixtures(ids, color)`, outlined in the row's group or
  universe colour. The 3D highlight follows `$view.highlight` (visualizer fragment):
  don't call the visualizer to highlight; a popup choosing fixtures uses `previewFixtures(ids)`.
- **Popups:** give each one a name with `modal(name, owner)` from `mixins/modal.mixin.js` as a
  computed `v-model`; owner = the panel it belongs to (closed on any panel change) or `'app'`.
  `uk-popup` registers itself as a layer of `$view`: Escape and Enter go to the top one only.
- **Keys:** never add a `window` keydown listener. A block that reacts to keys while focused uses
  `mixins/keys.mixin.js` (`handleKeys(e)` returns true when handled; give it a focusable
  element); app-wide shortcuts use `$keyboard.addShortcut(match, handler)`, matched with
  `utils/platform.js` (Ctrl means ⌘ on a Mac). Fields keep their keys, and nothing behind an
  open popup gets any. Edit → Undo / Redo (toolbar) apply `models/DMX/history.js` steps and
  reopen where the step was made (`$view.where` / `goTo`).
- Styling: `<style scoped>` plain CSS using the design tokens in `src/assets/styles/tokens.css`
  (colours `--primary-*`, `--secondary-*`, `--accent-*`; the design scale `--space-*`, `--font-*`,
  `--icon-*`, `--radius-*`, `--border-width` and the role sizes; shared with the user manual). No
  raw spacing, type or radius values and no new hard-coded colours; palette lives in
  `uikit/colors/uikit.colors.js` and `views/utils/palette.js`. Fixed geometry (sizes the code
  computes with) has its own variable plus a constant in `views/utils/geometry.js`, and is never a
  scale step: see skill `vue-ui-change` § Design scale.
- The user manual mounts real widgets and panels as live previews
  (`docs/manual/.vitepress/theme/previews/presets.js`). Renaming or moving a widget, or changing
  its props, breaks them: update the preset (`npm run docs:manual:check` mounts all of them).
  `previews/FixtureControl.vue` copies the universe fragment's wiring of the channels, colour,
  pan/tilt and cells widgets.
- **The universe view writes into the programmer** (`models/DMX/programmer.js`): every handler
  wraps its writes in `Programmer.run($view.universeFixtures, …)`, so edits reach every selected
  fixture. The channels widget is in live mode when given `sources` (`channelSource` per channel)
  and `held`: menu box and fader coloured by source, Park / Clear first in the channel's menu,
  **Clear programmer** and **Unpark** as `uk-widget` header `actions`. The scene editor passes
  neither and stays blind.
- **Spread** opens from the widget it spreads: SPREAD in Pan/Tilt's and the colour picker's
  header (`uk-widget` `action` as an array), **Spread…** in a channel's menu. The panel passes
  `spread-target` (a function making a `spread.target.js` target) and `spreadable`; the popups
  (`modifiers/_widgets/modifier.popup.spread.*.vue`) never write fixtures or scenes themselves.
  Pan and tilt in degrees and aiming live in the engine (`models/DMX/aim.js`).
- `uk-list` keys rows by item `id`, else `name` (row state survives item changes, the list never
  writes to `items`): see skill `vue-ui-change` § Lists.
- **The cue pool** (`group.modifier.widget.cuepool.vue`) is the group's programming view: one
  column per family, a head with an **add** button and a read-only NOW (`utils/cue.now.js`),
  the cues as `uk-list` rows (`row` slot) with a picture (`uk-cue-picture`) and a value line
  (`utils/cue.previews.js`, `sharedContent`: one cached computed per cue, shared with the chase
  timeline). Cues show no colour of their own. A click (or Up/Down) only opens a cue
  (programming is blind); its play button (over the picture, on hover; the stop whenever it
  plays) plays it with fades, and new cues are Replace; a playing row fills with
  `cue.progress`, a kept cue's stays at `cue.stopProgress`. The chase timeline groups its lanes
  the same way (foldable family heads, each family's accent from `cue.families.js` tinting its
  items, holders and edges) and draws who holds each family
  (`utils/chase.outcome.js`, a pass over the items by the playback rules).
  Icons in rows are mask classes (`maskClass`): components or style objects per row pushed
  panel switches over 50 ms. A row and a head's NOW are components of their own
  (`group.modifier.cue.chip.vue`, `group.modifier.cue.now.vue`), as the group pool's chase cells and
  meters (`uk-cue-chase`, `uk-cue-meter`): only they read live values, so the pool isn't redrawn.
- **Outputs** (`toolbar/_popups/outputs/`): one workspace (Preferences → Outputs, Ctrl+Shift+O,
  the toolbar OUTPUT indicator, a universe's Output widget), laid out as the Arrange popup: the
  signal flow left (universes, gateways, destinations as three `uk-list`s under widget-like
  headers with **Add**, joined by SVG wires drawn from row indexes, `OUTPUT_*` in
  `utils/geometry.js`, never measured), the page of the item clicked last right
  (`outputs.page.vue`, `outputs.row.vue`, `outputs.side.*`). Each list keeps its marked row
  (`{universe, gateway, route}`, the popup's own, not `$view`'s): a route is added from the marked
  universe through the marked gateway.
- **The console** (`fragments/console/`): pages of widgets on a grid of `CONSOLE_UNIT` cells
  (`utils/geometry.js`), bound to control targets (`models/DMX/targets.js`) and showing their
  state through the live mixin (`Targets.read`). `$view` holds the page in view and the lock
  (`consolePageId`, `consoleLocked`, kept on the device); layout edits go through
  `models/DMX/console.model.js` in `History.step`s, playing goes through `Targets` and is never
  an undo step. A widget's Target field is an `external` `uk-select-input` opening the target
  picker popup. A key shows Off, On (green LED), Waiting (pulsing), Fading (amber in, red out, lit by
  how far its cue's fade has run in time: `fade`, `--led-level`) and Covered (dimmed, its title
  naming what covers it); LED colours are the state's on every key (`--led-color`), a button has
  no colour of its own; a press toggles it as any key (`Targets.press`). Its mode **As the
  cue** (`BUTTON_MODES.CUE`, default) holds a Temporary cue and toggles anything else; a Hold
  key presses with `held` (the cue's own fades, or `timed` when its `followFade`, the popup's
  Fades row) and lets go through `Targets.release`
  (momentary), pressing again only targets it doesn't take. A cue key shows the cue's hand play only. A level
  with `steps` (the Fade master: console keys only) shows the step's name, turns by drag only
  (no wheel), and a double-click sets its `reset`; the toolbar shows FADE <step> while it isn't
  at Cue (a click resets it). Covered is shown on console keys only (playback decisions
  D1–D10, `openspec/epics/console.md`); the group pool shows waiting chases (a soft icon fade)
  and Release.
- **The Timeline** (`fragments/timeline/`): the arrangement (`timeline.arrangement.vue`, a lane
  per group on `uk-timeline`, clips drawn in pixels with an SVG pattern transform, never a
  stretched viewBox) beside the visualizer, and the clip panel (`timeline.clip.vue`, the chase
  editor of `$view.clip`) always shown below. Selection is `$view.clipIds` / `selectClips`; lane
  heights are session-only. `uk-timeline` (`components/uikit/timeline/`) is shared with the chase
  editor's Sequence: ruler, zoom, sticky heads, playhead (follows, never pulls back a view the
  operator scrolled away), the stretch after `end` shaded (`--timeline-past-end`), and an optional
  sticky `band` under the ruler: the tempo lane (`timeline.tempo.vue`, an SVG envelope of tempo
  points, its scale fitted and frozen while dragging). The toolbar locks BPM and Tap while
  `$show.tempoLocked` (read live). Music lanes are rows above the group lanes
  (`timeline.music.vue`: each audio clip's waveform drawn in row pixels over the stretch in
  `uk-timeline`'s `view` slot prop only; the file being imported shown with its step), an audio
  clip opens `timeline.audio.vue` in the clip panel (its Waveform's lines on whole measured
  pixels, never a stretched viewBox). `grid-over` draws the grid over clips; gestures snap to the
  finest lines drawn (`utils/snap.js`, `GRID_SPACING` shared with `uk-timeline`); playheads move
  themselves (a transform on whole screen pixels, no render) from `timeline.positionNow()`; a clip's
  name is sticky only when the clip may run under the heads (`view.under`). Play / Pause /
  Stop are the toolbar's (`$show.transport`); Preferences → Audio (`popup.audio.vue`) sets the
  output delay; `app/_popups/popup.missing.audio.vue` asks for missing songs on load. The camera
  lane (`timeline.camera.vue`, `timeline.shot.vue`) shares the clips' gestures and look
  (`timeline.clip.css`); `utils/shots.js` numbers and colours shots for it and the 3D path, and
  `utils/curve.js` draws fade curves and option pictures for it and the curve widget.
- **Sections** are the group pool's master column (`uikit.cue.container.vue`, `master`): a row's
  colour mark and name (a click or right-click emits `section-menu`; the group pool opens
  `_popups/popup.section.vue`), the number's grip moving a section as a list's row
  (`Master.moveSection`), **◀ GO** where groups have Isolate, kept empty cells dashed
  (right-click). Chase cells take `chaseColour` (`utils/chase.colour.js`), never `chase.color`
  directly.
- The patch bay lists top-level media items (DMX universes; other media types later, added
  through its **New** popup, `popup.media.vue`), each unfolding to its fixtures.
- `uk-popup` opens in the injected `popupHost` element when one is provided (the manual's
  previews), else on the body. Idle surfaces (empty lists, the modifier strip, the group pool)
  use `var(--idle-stripes)` over their base colour.
- File names: `<area>.<kind>.<thing>.vue`, e.g. `group.modifier.widget.cuepool.vue`,
  `popup.outputs.vue`, `uikit.input.select.vue`.
