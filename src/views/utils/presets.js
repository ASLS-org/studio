import History from '@/models/DMX/history';
import Palettes from '@/models/DMX/palettes';
import { lightColour, readPanTilt, hasPanTilt } from '@/models/DMX/cell.access';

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

/**
 * A colour preset's colour: its look, else from its first saved fixture still in the show
 *
 * @param {Object} show the show
 * @param {Palette} preset
 * @returns {?Array<Number>} `[r, g, b]` 0-255, null when nothing gives one
 */
export function presetColour(show, preset) {
  if (preset.look && preset.look.rgb) return [...preset.look.rgb];
  const ids = Object.keys(preset.values);
  for (let i = 0; i < ids.length; i++) {
    const fixture = show.fixturePool.fixtures.find((f) => f.id === Number(ids[i]));
    const channels = fixture && preset.valuesFor(fixture);
    if (channels) {
      return lightColour(fixture.channels, fixture.wheels, null, (index) => channels[index] ?? 0);
    }
  }
  return null;
}

/**
 * A position preset's aim, as a scene tile draws it (0-1 across for pan, up for tilt): on its
 * first saved fixture still in the show, else on the show's first fixture with pan and tilt (an
 * aimed preset is worked out for that fixture)
 *
 * @param {Object} show the show
 * @param {Palette} preset
 * @returns {?{x: Number, y: Number}} null when no fixture takes it
 */
export function presetAim(show, preset) {
  const { fixtures } = show.fixturePool;
  const saved = Object.keys(preset.values)
    .map((id) => fixtures.find((f) => f.id === Number(id)))
    .find(Boolean);
  const fixture = saved || fixtures.find((f) => hasPanTilt(f.channels || []));
  const channels = fixture && preset.valuesFor(fixture);
  if (!channels) return null;
  const value = readPanTilt(fixture.channels, null, (index) => channels[index] ?? 0);
  return {
    x: (value.pan + value.panFine / 255) / 255,
    y: (value.tilt + value.tiltFine / 255) / 255,
  };
}
