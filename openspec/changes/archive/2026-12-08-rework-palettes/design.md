# Design

## Context

See proposal.md for why. Before this change:

- The **colour picker** (`modifier.widget.colorpicker.vue`) had a "Color Presets" menu of fixed
  colours (`views/utils/palette.js`) and a SAVE that nothing listened to.
- **Pan/Tilt** (`modifier.widget.pantilt.vue`) had no presets.
- The **palette engine** (`models/DMX/palettes.js`, the pool and the model) already saved, applied
  live, linked scenes, updated linked scenes and deleted.

## Decisions

1. **One preset list component** (`_widgets/modifier.presets.vue`), placed at the right end of
   both widgets. It is a `uk-list` with:
   - search, drag to reorder, and bins;
   - rows showing a colour swatch, or the family's icon, and how many scenes link to the preset
     (`Palettes.linkedScenes`).

   It handles what doesn't depend on the panel:
   - reorder (`PalettePool.moveInFamily`, an undoable move);
   - rename (double-click turns the name into a field);
   - delete (`Palettes.removeAll`, one undo step for any number of presets).

   It asks the panel for the rest: `preset` (clicked) and `save-preset` (from the save popup).

2. **The panels act.**
   - The **universe view** applies live (`Palettes.applyLive`) and saves what is on stage
     (`Palettes.stageValue`).
   - The **scene editor** links (`Palettes.applyScene`) and saves the scene's values
     (`Palettes.sceneReader`).
   - Saving is shared in `views/utils/presets.js` (`savePreset`): a new preset is one undo step;
     an overwrite is `Palettes.update` with the new name, also one undo step.

3. **ADD is the widget's header action.** `uk-widget`'s `action` gains an opt-in `disabled`,
   which greys it when the selection has nothing of the family. It calls the list's `openSave()`,
   which opens the save popup (`modifier.popup.preset.vue`: a name, and **Into**).

4. **No fixed colours.** The colour picker drops `views/utils/palette.js`. The effects' colour
   scope still uses it. Its 39 colours become `palettes` in `public/demo/showfiles/demo.showfile.json`,
   saved as a look (`{ rgb }`) with no fixture values, so any fixture takes them.

5. **Widths.** Each widget is its old width plus `--widget-width-sm` for the list:
   - the colour picker is fixed at 560px plus the list;
   - Pan/Tilt is fixed at `--widget-width-xl` plus the list;
   - the Pan/Tilt grid doesn't shrink, so it keeps its square at any window size.

6. **Removed:** `modifier.widget.palettes.vue`, its name popup, and the panels' widget code. Beam
   palettes stay in the model and the showfile, untouched.

## Risks / Trade-offs

- [The modifier strip is 500px longer in the universe view] → the strip already scrolls
  sideways, and the lists replace a 580px Palettes widget.
- [Beam palettes in an older show can't be picked or edited] → noted on the manual's limitations
  page.

## Migration Plan

Nothing is saved differently. Older showfiles load as before. A show saved with the old fixed
colour menu had no presets, and it still has none.
