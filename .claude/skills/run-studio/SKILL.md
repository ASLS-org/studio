---
name: run-studio
description: Launch ASLS Studio (web dev server or Electron) and verify a change in the running app, including first-run demo loading, resetting the local show, and per-area manual test recipes. Use when asked to run, start, screenshot or smoke-test the app, or to verify any change before calling it done (there is no automated test suite).
---

# Running and verifying Studio

## Launch

| Target | Command | Notes |
|---|---|---|
| Web (default) | `npm start` | Vite on http://localhost:5173. Run in the background and wait for `ready in`. |
| Desktop | `npm run electron:start` | Spawns the WSC gateway from `src/electron/bin/`. If that folder is empty, run `node src/electron/prebuild.js` first (downloads the gateway for `WSC_VERSION`). |
| Prod web build | `npm run build && npx vite preview` | Catches build-only breakage (`?raw`, `?worker`, static paths). |

Preflight when startup fails:
- `ls node_modules/@asls/wsc-client/src` is empty or missing → `npm install` (a stale `npm link`).
- `node -v` should match `.nvmrc` (18).

## App boot behaviour

1. `app.activity.vue` opens the saved show (IndexedDB `asls-shows`, store `recovery`, key `saved`).
   If there is none, it opens `public/demo/showfiles/demo.showfile.json` and saves it.
2. Opening a file, a template or a version saves it, so it survives reloads; edits need Ctrl+S.
3. **Fresh state:** use File → New Showfile → Blank or Demo, or in DevTools → Application delete the
   `asls-shows` database and `localStorage['ASLS_STUDIO_SHOWFILE']` (an older Studio's save, read
   when the database holds none), then reload. Checks write a show with `__saved.write(json)`.
4. Errors thrown anywhere surface in the error popup (`app_error`) and the console.

## Demo and test shows

- **Demo show** (`public/demo/showfiles/demo.showfile.json`): what Studio opens the first time and
  the **ASLS Demo** template. A light show played live (as of 2026-12-10, design in the archived
  change `add-demo-show`): universes Beams and Stage; groups Ring (16 Clay Paky Sharpy in a circle
  at 8 m), Floor (8 Sharpy), Washes (8 Robe LEDWash 600 on side booms), Blinders (6 Elation CUEPIX
  WW4 over the stage, about 60%), Strobes (4 GLP JDC1, about 60%) and Live (all 42 fixtures, no
  chases: overrides such as Red Out, Blinder Swell, Crowd, Strobe All, then Blackout last so the
  show opens dark); 10 Master rows of short looping chases (1, 2 or 4 bars at 120 BPM, Quantize
  1/1, a different name per group, each row one colour on a blue-to-orange energy arc and never a
  group's own; groups coloured by role; a group may sit a row out); presets White / Cold / Tungsten / Red / Deep Blue
  per fixture, Home / Down / Audience, aimed Tunnel / Twist / Cone / Iris / Crown / Crowd / Fan /
  Stage / Wide. Keep it restrained (white, tungsten, cold, red, deep blue) and symmetrical. Set
  wheel values from exact slot labels, never split ranges; give hits and flashes a zero fade-in.
  Edit it in Studio (load it, change, File → Export, take `show.json` out of the `.asls`) or as JSON, keep it saved through Studio's
  `showData`, and add what a new feature should show. `npm run app:check -- --only demo` must
  pass: it opens clean, every preset resolves, every cue plays, every Master row lights its
  groups, a Live override hands back, it stays saved (`--only rows` uses it too). Keep chases
  short loops; a look held over a whole loop continues across it.
- **Test show** (`scripts/app/check.showfile.json`): every other scenario runs on it (served in
  place of the demo's request). It is the earlier demo; scenarios depend on its names and values
  (`Group 0`, `Cue 6`, 39 colour presets). Keep it matching the checks: when a scenario needs a
  fixture, cue or value, add it there rather than building it at run time, and update the
  scenarios that read what you changed. Never edit it to make a failing check pass.

## Verification recipes

Always check the browser console for errors and the frame rate (visualizer Stats panel) while
playing.

| Area changed | Check |
|---|---|
| Model / showfile | Edit the value → Toolbar → Save as (downloads JSON) → <kbd>Ctrl+S</kbd> → reload the page → value restored. Then load the downloaded file → value restored. Load an older showfile (`scripts/app/check.showfile.json`) → no errors. |
| Unsaved marker | Edit a value → `*` appears before the project name → <kbd>Ctrl+S</kbd> → `*` clears. Set the value back by hand → `*` clears. Play cues and chases on a saved show → `*` never appears. Playing the timeline (toolbar Play / Pause / Stop, <kbd>Space</kbd>) never sets it either. |
| Cues / effects / chases | Trigger, stop and retrigger. Change BPM / tap tempo during playback and check it stays in sync. Pause/resume. Delete while running → no leftover animation (channels stop moving). |
| Patching / fixtures | Patch N fixtures (auto-address) → channel faders move the visualizer → delete → references gone from groups. |
| UI widget | Interact at speed (drag faders and knobs), resize and dock the widget, check the empty/disabled state. |
| Panels, selection, popups, keys, selects, hover text scroll, resize borders, modifier widgets, channel icons and presets, fade curves, repatch | `npm run app:check` (`-- --only keys` for one scenario, `-- --url http://localhost:5173` against a running server). It loads the test show fresh per scenario (`--only demo`: the real demo) and drives real clicks and keys. Its Chrome renders with SwiftShader (software GL): WebGL costs there aren't users' (a canvas resize takes 100 to 600 ms, nothing on a GPU), so profile on the GPU (`--use-angle=metal --enable-gpu`) and on an unminified production build (`npx vite build --minify false --outDir <tmp>`, `npx vite preview --outDir <tmp>`: Vue's dev build is several times slower) before blaming the app, and time such work apart (`__check.spans`). |
| Visualizer | Orbit, transform a fixture, fog and brightness settings, reload → position kept. |
| WSC output | See the skill `wsc-output` § Verify. |
| Electron-only | `npm run electron:start`: static assets load via `static://`, gateway log lines `[wsc stdout]`. |

## Browser automation

When a browser tool is available (built-in browser or Claude in Chrome), open
http://localhost:5173, wait for the splash to clear, and verify with screenshots and the console.
Otherwise give the user the exact manual steps from the table above and say the change is
unverified in-app.

Stop background dev servers when done.
