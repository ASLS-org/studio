import History from '@/models/DMX/history';
import Palettes from '@/models/DMX/palettes';

/**
 * Presets (the show's palettes, saved from the colour picker and Pan/Tilt): saving and deleting,
 * shared by the universe view (values read from the stage) and the scene editor (values read
 * from the scene). Each is one undo step
 *
 * @module views/utils/presets
 */

/**
 * Saves fixtures' values of a family: as a new preset, or into an existing one (renamed, every
 * linked scene following)
 *
 * @param {Object} show the show
 * @param {Object} options
 * @param {String} options.family a family key
 * @param {String} options.name the preset's name
 * @param {?Palette} options.into an existing preset to overwrite, else a new one
 * @param {Array<Fixture>} options.fixtures the fixtures read
 * @param {Function} options.read `(fixture, index) => value` (the stage, or a scene)
 * @returns {?Palette} the preset saved, null when the fixtures had nothing of the family
 */
export function savePreset(show, {
  family, name, into, fixtures, read,
}) {
  const captured = Palettes.capture(fixtures, family, read);
  if (!Object.keys(captured.values).length) return null;
  if (into) {
    Palettes.update(into, captured, show.groupPool.groups, name);
    show.refreshSaveState();
    return into;
  }
  const preset = History.step('Save Preset', () => show.palettePool.addRaw({
    name, family, ...captured,
  }));
  show.refreshSaveState();
  return preset;
}

/**
 * Deletes presets, as one undo step: scenes linked to them keep their values
 *
 * @param {Object} show the show
 * @param {Array<Palette>} presets
 */
export function deletePresets(show, presets) {
  Palettes.removeAll(presets, show.palettePool, show.groupPool.groups);
  show.refreshSaveState();
}

/**
 * A new preset's name: the family's label and the next number ("Colour 3")
 *
 * @param {Object} show the show
 * @param {String} family a family key
 * @param {String} label the family's label
 * @returns {String}
 */
export function nextPresetName(show, family, label) {
  return `${label} ${show.palettePool.ofFamily(family).length + 1}`;
}
