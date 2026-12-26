# Visualizer (src/plugins/visualizer)

Three.js r170 WebGL renderer for the rig. It is instantiated by
`views/activities/app/fragments/visualizer/visualizer.fragment.vue` and exposed as
`$show.visualizerHandle`, whose `showData` / `preferences` are persisted in the showfile.

| Module | Role |
|---|---|
| `visualizer.js` | renderer, camera, orbit controls, render-on-demand loop, show settings (haze, light, stage, camera, Home), device settings, Stats (FPS, MS, DRAWS) |
| `scene_manager.js` | singleton `THREE.Scene`; its matrices are updated once per drawn frame (`SceneManager.updateMatrixWorld`, `matrixWorldAutoUpdate` off), hidden objects skipped |
| `animation_manager.js` | singleton rAF loop for render-side animations (separate from `Live`) |
| `model_instancer.js` | GLTF/Draco preloading from `public/visualizer/models/model_list.json` (the moving head model whose base, yoke and head parts `fixture_meshes.js` uses); exports the shared `dracoLoader` |
| `fixture_renderer.js` | one `GeometryFixture` per patched fixture from `Show.patchSnapshot` (OFL trees synthesized); decodes universe frames; gizmo handles |
| `geometry_fixture.js` | fixture drawn from a geometry tree (GDTF, or synthesized): axes, per-node decoding with inheritance, lit cells and dark lenses (one instanced mesh: lenses first, then cells), up to 8 clustered projector rows, 1 mm rows for glow-only cells, up to 4 spill rows per fixture for them (surfaces only: texel 12.z skips haze, glow and guides); bodies in shared instanced pools, one per shape (4096 slots) or per GDTF mesh (`type|file|folder`, 16 slots doubling, disposed when empty); `setModelLevel` swaps pieces between them |
| `fixture_shapes.js` | pure: body role and shape per node (GDTF primitive, else role), synthesized trees for OFL fixtures (moving heads keep the bundled model's proportions, pivot at the origin), mesh detail per quality level (`modelDetail`: detail order and triangle budget) |
| `fixture_meshes.js` | unit meshes per body shape (box, cylinder, sphere, conventional, scanner, base, yoke, head), GDTF axes, built on first use |
| `fixture_models.js` | GDTF fixture meshes from the imported file (patch entry `models`): glTF or 3DS (texture maps skipped) baked into one unit-box geometry in GDTF axes with its centre, cached per `type|file|folder` |
| `beam_state.js` | per-beam float texture, 13 texels per row (cone matrix, inverse, colour, gobo, floor footprint, origin, lens radius and light output = summed cell flux / 5,000 lm, linear), rewritten each frame; read by every lighting pass |
| `stage_lighting.js` | quality levels: Guides (unlit), Low (floor decals), Medium/High (deferred light volumes on receivers at a resolution scale), beam guides; object layers RECEIVER/OCCLUDER |
| `gobos.js`, `gobo_patterns.js` | shared gobo texture array: built-in patterns (pure module, also used by the GDTF bundle generator), then GDTF wheel images (`goboImageLayer`, up to 64 layers) |
| `beam_shading.js` | GLSL shared by every beam pass (beam state reads, gobo lookup, light falloff), cone hull geometry, `ACCUM` |
| `air_beams.js` | beams in the haze: cone cut at the lens (hull widened in the vertex shader), inverse-square falloff from the apex behind the lens, soft knee per beam; closed form over 4 pieces (Low; Medium adds a soft gobo averaged over the pieces by their light, open beams untouched) or raymarch with the gobo (High), uniform haze, 1/2 or full buffer, depth-aware upsample |
| `bloom.js` | lens glow sprites (Low and up) and bloom from the air buffer and lens glows (Medium, High); a lens glares only from inside its beam's field (fading over `GLARE_FADE` past it to a dim side glow), growing with log2 of its light output; the bright-pass thresholds the brightest channel and scales the colour (per channel would shift hue) |
| `quality.js` | device settings in `localStorage` (never in `showData`): level, lighting scale, guides, render scale (pixel ratio, default 0.8), gizmo steps (`MOVE_SNAPS`, `ROTATE_SNAPS`), stats and view gizmo shown; starting level from the device, `QualityGovernor` for Auto |
| `controls.js` | TransformControls (translate/rotate) for fixture placement. `Visualizer.warmUp()` draws one frame with a fixture selected at boot, so the gizmo and selection box programs never compile mid-show |
| `outline.js` | screen-space outlines, after the lighting, only while `FixtureRenderer.hasHighlight` and never at Guides (it stalls software rendering when an effect starts; labels show the selection there): each body pool's `highlight` attribute (`selected + 2 × hovered`) drives a mask companion in the outline's own scene; bodies' depth, silhouettes and visible parts into a 4× multisampled target, then an anti-aliased edge composite (selected 2 px orange on top, hovered 1.5 px in `setHoverColor`, 35 % where hidden) |
| `camera_moves.js` | the camera's only moves besides orbit, pan and zoom: views of the view gizmo, Home (audience side, 3/4 from above), Frame (fixtures' bounds along the current direction); one swing around the target, stepped before `controls.update()`, stopped by OrbitControls' `start` |
| `camera_path.js` | the timeline's camera lane in 3D: `CameraPoser` (a hold, drift or move → target, direction, distance, fov), `CameraLane` (places the camera only when the playhead moved since the last frame, so hand moves and edits stay), `turnBetween` shared with `camera_moves.js` |
| `camera_path_view.js` | the path drawn over the frame, in a scene of its own (no beams, outline or picking): built on edits, never per frame |
| `view_gizmo.js` | the world axes as an SVG over the canvas's top-right corner (not in showcase), redrawn when the camera turns; ends named on hover, clicked for a view. Not three's `ViewHelper`: it is Y-up |
| `fixture_labels.js` | fixture labels on a 2D canvas over the view (not in showcase), drawn after the 3D frame, only when a label moved or changed (`changed()`): Selected (selected and hovered fixtures) or All, Name / Address / Both; ordered selected → hovered → nearest, overlaps faded; texts from `setLabelTexts`, widths measured then; preallocated, nothing per frame while off or nothing highlighted |
| `grid.js` | infinite grid helper |
| `orbitcontrol.zup.patch.js` | vendored OrbitControls patched for Z-up. Don't edit or lint it |

## Rules

- The world is **Z-up**. Fixture `position` / `rotation` are persisted in the fixture's `showData`.
- The visualizer is driven by data only. `visualizer.fragment.vue` feeds the renderer:
  `patch_changed` → `setPatch(Show.patchSnapshot)` (coalesced per animation frame),
  `fixture_pose` → `setPose`, and it watches `$view.highlight` → `FixtureRenderer.setSelection(ids,
  gizmo)` (re-applied when a patch rebuild recreates a selected fixture). Each rendered frame the renderer
  re-decodes fixtures whose bytes changed in their universe `frame`. Models never import this folder.
- The only write back is the gizmo: `FixtureHandle` setters emit `fixture_transformed`, and the
  fragment applies it to the fixture (`position` / `rotation` setters). Nothing else here writes
  into models.
- An edit pose (`fixture_pose` with `reattach`, e.g. `Fixture.setPose`) puts the gizmo back on the
  whole selection, so editing several fixtures keeps them all attached.
- Gizmo keys (T, R, H, Escape; a move applies on release, Ctrl+Z is Undo) are
  `Controls.handlesKey` / `handleKey`, registered by the visualizer fragment with
  `$keyboard.addShortcut`: no `window` listener.
- The camera moves only when asked: the operator's orbit, pan or zoom, the camera lane
  (`Visualizer.lane`, its source given by the fragment: Timeline mode with `$view.follow`; it sets
  the camera's lens, never the saved `fov`; `onCameraTaken` turns Follow off), or `Visualizer.moves`
  (`view`, `home`, `frame`), called by the view gizmo, the header (Home, Frame, the `.` and Home
  keys) and `visualizer_frame` (a double-clicked fixture row). Selection, gizmo drags and panel
  switches never move it; Studio opens at Home once (`homeOnStart`). No `AxesHelper`.
- Label texts (name, "Universe · address") come from `visualizer.fragment.vue`'s `labelTexts`
  computed → `Visualizer.setLabelTexts`: the renderer never reads names from models.
- Highlights are `FixtureRenderer.setSelection(ids, gizmo)` (from `$view.highlight`) and
  `setHover(ids)` (from `$view.hoverIds`, colour `$view.hoverColor`), re-applied after a patch
  rebuild; `GeometryFixture.highlighted` / `hovered` write each body piece's state.
- Per-frame code (`update(t)`, setters called each tick) must not allocate: reuse vectors, colours
  and materials. Dispose geometries, materials and textures when removing instances.
- A fixture's skeleton (`_frame` and its axes) isn't in the scene: three walks every object of the
  scene on each of its passes. `updatePose` updates it; instanced pools upload only the slots in use.
- Render on demand: `Visualizer.render()` draws only when `needsRender` is set (DMX change, camera
  move, gizmo `change`, pointer/key input, settings, patch/pose/highlight via `FixtureRenderer`'s
  `onChange`) or something animates (strobe, gobo rotation). Anything new that changes
  the picture must call `visualizer.invalidate()`.
- Tone curve: `NeutralToneMapping` for the scene and the surface light; air beams and lens glows
  use `ROLLOFF_GLSL` (beam_shading.js), which keeps hues and pales toward white past the knee.
- Brightness (as of 2026-12-10, `fix-beam-brightness`, `fix-wide-beams`): `beamPower` = light
  output (lumens / 5,000, linear, 0.02-20; OFL without lumens: 30 lm/W, 15 when the main
  category is Strobe) × 1 / tan² of the half angle relative to 25° (0.005-200). A 25°, 5,000 lm beam is 1. Haze has a soft knee per beam
  (`AIR_KNEE`); surfaces one on the beam's level above normal (`SURFACE_START`, `SURFACE_KNEE`),
  applied before the gobo so patterns keep their contrast. `app:check --only brightness` holds
  the order (Sharpy shaft above washes, PARs and blinders) and a readable gobo spot.
- There are no three.js lights for fixtures. Beam light comes from `stage_lighting.js`; a surface
  lit by beams registers with `lighting.addReceiver(mesh, albedoMaterial)`, and fixture bodies sit on
  the OCCLUDER layer. The world floor is the plane z = 0.
- Static assets load through `import.meta.env.VITE_STATIC_URL` (the `static://` protocol in
  Electron). Never hard-code `/`.
- Many files are `/* eslint-disable */`. Don't spread that: new modules lint clean, and imports from
  `three/examples/jsm/*` keep the explicit `.js` extension (lint override is in `.eslintrc.js`).
- `new Visualizer(canvas, { showcase: true, quality })` is the user manual's hero mode: no
  grid, view gizmo, Stats, orbit or transform controls, a plain matte floor, no render loop of its own
  (the caller calls `render(t)`), and quality settings neither read from nor written to
  `localStorage`. The app never passes options; keep the default path unchanged.
- Show settings live in the visualizer `showData`: `hazeDensity`, `globalBrightness`, `exposure`,
  `grid`, `floor`, `floorShade`, `background`, `fov`, `home` (`{position, target}` or null for
  the default Home). Keys missing from older showfiles take their defaults (haze 50, exposure 100;
  `globalFogging*` ignored). Their setters call `History.record` (`historyName` 'visualizer'),
  and the Visualizer is `History.created` in its constructor. Device settings (quality, gizmo
  steps, `showStats`, `showViewGizmo`, `labels`, `labelText`) go through `saveDeviceSettings` → `applyDeviceSettings`,
  never into `showData`. Stats draw only while shown (`renderer.info` reset per drawn frame).
- `visualizer.render` calls every fixture class's `update(t)` each frame (decoding, whether it
  animates), and only on a drawn frame `writeBeams(beamState)`, in one `begin()` / `end()`. A new
  fixture class writes its rows in `writeBeams` and exposes `_dummy`,
  `position` / `rotation` (radians) and `highlighted` for `Controls` and `FixtureRenderer`.
- Geometry trees use the GDTF convention (beams along -Z, hanging); `GeometryFixture` flips them
  so a fixture rotation of x = 180° hangs it (the renderer takes radians: `x: Math.PI`; the
  fixture model converts its degree setters). OFL Pan/Tilt ranges start at 0 and are re-centred,
  and OFL pan is reversed to turn as the retired `MovingHead` did; GDTF ranges are already signed.
- Fixture meshes follow the quality level: `Visualizer.applyQuality()` → `FixtureRenderer.setModelLevel`.
  A fixture shows its generated parts first and swaps when its meshes resolve (`onChange` redraws);
  meshes come only from `FixtureLibrary.modelFiles` and are never saved or bundled.
- Read a capability entity only when it isn't `implicit` (absent from the data, it spans its whole
  range): e.g. a speed-only rotation would otherwise also decode an index angle.
