# Design

## Context

`app.activity.vue` lays the screen out as a column: the toolbar, then `.top_fragments` (the patch
bay, its resize handle and the group pool in `.top_fragment_left`, then the visualizer), a
y-resize handle and the modifier strip. The visualizer fragment owns a WebGL renderer and follows
its element's size with a `ResizeObserver` (fixed in `rework-visualizer-camera`). What's in view
and selected lives in `$view` (`views/view.state.js`), by id, never in components; panel popups
are owned by the panel (`modal(name, owner)`) and close on a panel change.

Mockups were approved on 2026-12-14: a 40 px rail of mode icons on the left (chosen over a
switch in the toolbar, which was too crowded, and over icons beside the show name).

## Goals / Non-Goals

**Goals:** a mode rail; Program unchanged; a Console layout with a placeholder area; the
visualizer kept alive across modes; the mode per device; Alt+digit shortcuts.

**Non-Goals:** the console's and the timeline's content; user-defined layouts.

## Decisions

1. **One layout tree, regions shown per mode.** The visualizer is never unmounted or
   re-parented, so the WebGL context, programs and render loop survive a switch. The body under
   the toolbar becomes a row: the rail (`fragments/rail/rail.fragment.vue`, new), then the mode
   area. In the mode area, Program's regions (patch bay, group pool, modifier strip, the two
   resize handles) are wrapped with `v-show`, not `v-if`. Coming back is instant, scroll
   positions and list state stay, and the 50 ms rule holds without remounting hundreds of rows.
   The Console area (`fragments/console/console.fragment.vue`, a placeholder now) uses `v-if`.
   The visualizer stays at the end of the top row in both. In Console, the top row is full height
   and the console area takes its left part (60 %).
   *Alternative:* `KeepAlive` around per-mode components. It would still move the visualizer
   between parents, which a WebGL canvas doesn't survive without a rebuild.
2. **Hidden regions stop costing.** Program's panels hidden by `v-show` kept re-rendering on the
   live ticker while a show plays: measured on the demo (a Master row playing, software
   rendering), Vue's runtime took about 155 ms/s in Console against 106 in Program. Program's
   regions sit in `app.live.region.vue`, a renderless wrapper that provides `liveShown`; the live
   mixin's `liveFrame` returns -1 without reading the ticker while it's false, and catches up as
   soon as the region shows. Vue's runtime in Console fell to 44 ms/s, and the main thread's
   total time in Console is now below Program's.
3. **`$view.mode`** is the mode (`program`, `console`, later `timeline`), with `setMode(mode)`.
   It's a device preference, the one value of `$view` written to `localStorage`
   (`asls.app.mode`), read at construction and falling back to Program when the value is unknown.
   `setMode` closes the panel's popups (`closePanelModals`) when leaving Program, and clears the
   hover outline.
   `$view.highlight` returns nothing outside Program, so the visualizer clears its outline and
   labels through its existing watcher.
4. **Modes on the rail** come from a list in `view.state.js` (`MODES`: key, name, icon,
   shortcut), filtered by an `available` flag. Timeline isn't available until `add-timelines`.
   Icons: `patch` (Program), `waveform` (Timeline), `mixer` (Console). The rail cell copies the
   toolbar block's hover and active colours. The current mode gets the selection orange
   (`SELECTED_HEX`'s token) as a 2 px left edge.
5. **Shortcuts** go through `$keyboard.addShortcut`, registered by the rail. On a Mac ⌥1 types
   `¡`, so `matchShortcut` (`views/utils/platform.js`) also compares `e.code` (`Digit1`) when the
   shortcut uses Alt with a digit. Fields keep their keys and popups block them, as for every
   app-wide shortcut.

## Risks / Trade-offs

- **Chrome on Linux** takes Alt+1..8 for its tabs before the page sees them. Studio can't
  prevent this; the shortcuts page says so, and the rail works there.
- **Hidden but mounted** Program panels keep their memory use. That's acceptable: it's today's
  footprint.
- **Focus in a hidden region:** a list focused in Program would keep keys after the switch.
  `app.activity.vue` blurs the active element when Program hides and it sits in the mode area
  outside the visualizer (the view state doesn't know the DOM).
- The manual's live previews mount fragments without the app shell: the rail and the mode
  aren't involved there, and `$view.mode` defaults to Program in a preview's own view state.
