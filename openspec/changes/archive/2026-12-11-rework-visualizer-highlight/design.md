# Design

## Context

- Bodies are drawn from shared instanced pools (`geometry_fixture.js`, one per shape or GDTF
  mesh). Each pool owns an `InstanceHighlight` (`instance_highlight.js`): a per-instance float
  attribute `highlight` (0/1) and two companion meshes added to the main scene, a fill (magenta,
  rim) and an inflated back-face shell (cream), with stencil tricks. `GeometryFixture.highlighted`
  writes the flag for each of its pieces; `FixtureRenderer.setSelection` sets it from
  `$view.highlight`.
- `StageLighting.render()` draws the main scene straight to the canvas, then light, air beams,
  bloom and guides on top. The scene's depth is a texture only at Medium/High (lighting
  resolution), so it can't be relied on.
- Rows: `uk-list` rows (`uikit.list.item.vue`) emit no hover; a patch bay universe item carries its
  fixtures in `unfold`, fixture items have `id`; the group pool's headers are
  `uikit.cue.container.vue`'s `.uikit_cue_container_header`.

## Goals / Non-Goals

**Goals:** a constant-width, anti-aliased screen-space outline (selected 2 px orange, hovered
1.5 px in the row's group or universe colour, fainter where hidden), at every quality level, costing nothing when nothing is highlighted; one hover path
from rows to the renderer.

**Non-Goals:** picking in 3D, an active fixture, outlining cells, beams or lenses (bodies only).

## Decisions

1. **One state value per instance.** The `highlight` attribute holds `selected + 2 × hovered`
   (0 to 3). `GeometryFixture` gains `hovered` beside `highlighted`; both write
   `pool.highlight.set(index, value)`. `FixtureRenderer.setHover(ids)` mirrors `setSelection`
   (missing ids ignored, re-applied after a patch rebuild, `onChange`) and exposes `hasHighlight`
   (selection or hover not empty).
2. **Outline pass** (`src/plugins/visualizer/outline.js`, replaces `instance_highlight.js`). Each
   pool keeps one mask companion (an `InstancedMesh` sharing the pool's geometry, instance matrix
   and `highlight` attribute) in the outline's own scene, not the main scene. Per drawn frame,
   only when `hasHighlight`:
   1. Into a drawing-buffer-sized RGBA8 target with depth, multisampled (4×) so edge pixels hold
      partial coverage: the main scene's OCCLUDER and RECEIVER
      layers depth-only (override material, `colorWrite: false`).
   2. The mask companions twice, additive: without depth test writing (selected, hovered) to R and
      G, then with depth test (`LessEqual`, same transforms so a body never hides itself) writing
      them to B and A. A vertex with state 0 is moved off screen.
   3. A full-screen composite on the canvas (normal blending, no depth): each pixel takes the
      nearest silhouette within the width, weighted by distance (full inside it, fading over the
      next pixel), minus the silhouette's own coverage there, so both edges are smooth; full where
      the silhouette is seen (B, A), 35 % where it is all hidden. Selection over hover.
   `Visualizer.render` calls it after `lighting.render()`, so beams and bloom never cover it.
   Alternatives rejected: keep the inflated shell (width varies with distance and normals, seams on
   hard edges); reuse the lighting depth texture (missing at Low and Guides, half resolution).
3. **Colours** (chosen 2026-12-11 from rendered options): selected `#F08A24` (Blender-like
   orange); hovered in the row's colour (`Outline.setHoverColor`, from `$view.hoverColor`): a
   group's header or a list inside a group's views → the group's colour, else the row's universe
   (`views/utils/hover.js` `rowHoverColor`); `#E6E6E6` when none. A neutral white read as raw, a
   lighter orange as the selection.
4. **Hover in views.** `$view` gains a runtime `hoverIds` (reactive, never saved) with
   `hoverFixtures(ids | null)`; it is cleared on show load (`reset`), not on navigation: a click
   on a hovered row opens a panel with the pointer still on the row. The visualizer fragment watches it and calls
   `FixtureRenderer.setHover`.
   - `uk-list` emits `hover` with the row's item on the row's `pointerenter` and `null` on
     `pointerleave` and on unmount while a row is hovered (parent rows too).
   - `views/utils/hover.js` `rowFixtureIds(item)`: `item.unfold` → their ids, else `[item.id]`.
   - Consumers: patch bay (fixture and universe rows), fixture pool widget, Scene Fixtures, the
     effect's Channel Fixtures Activity, Repatch popup, group popup, the group's Patch popup (their
     universe rows too): `@hover="hoverRow"` →
     `$view.hoverFixtures(rowFixtureIds(item))`.
   - `uk-cue-container` emits `header-hover` (true / false) from its header; the group pool maps it
     to the group's fixture ids.

## Risks / Trade-offs

- [Extra passes cost frame time on large rigs] → only while something is highlighted, only on
  frames drawn anyway, instanced (one draw per pool per pass); the depth prepass skips beams, air
  and lighting.
- [Full-resolution target memory] → one RGBA8 + depth target at the drawing buffer size,
  resized with the canvas, freed with the visualizer.
- [Hover stuck when a row disappears without `pointerleave`] → `uk-list` clears on unmount, `$view`
  on show load, and the renderer ignores unknown ids.

## Migration Plan

None: nothing saved changes.
