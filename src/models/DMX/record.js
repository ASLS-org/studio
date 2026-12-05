import { CUE_TYPES } from './cue.model';
import { FAMILY_KEYS, familyAt } from './families';
import History from './history';
import Programmer from './programmer';
import Palettes from './palettes';

/**
 * How a recording goes into an existing scene
 *
 * @constant {Object} RECORD_MODES
 */
export const RECORD_MODES = Object.freeze({
  /** Adds the recorded values, keeps the scene's others */
  MERGE: 'merge',
  /** Keeps only the recorded values of the family */
  REPLACE: 'replace',
});

/**
 * A fixture's hand-set channels, by family key: `{ colour: [index, ...] }` (fine channels
 * included)
 *
 * @param {Fixture} fixture
 * @returns {Object<String, Array<Number>>}
 */
function heldChannels(fixture) {
  const held = {};
  const channels = fixture.channels || [];
  for (let i = 0; i < channels.length; i++) {
    if (channels[i].programmed !== null && channels[i].programmed !== undefined) {
      const key = FAMILY_KEYS[familyAt(channels, i)];
      if (key) (held[key] ||= []).push(i);
    }
  }
  return held;
}

/**
 * Record: the programmer's hand-set values written into a group's scenes, one scene per family.
 * The recorded values leave the programmer and the scenes play at full at once, so the stage
 * doesn't change. One undo step
 *
 * @module models/DMX/record
 */
const Record = {
  /**
   * The groups that can be recorded into: those with fixtures holding hand-set values, each with
   * those fixtures and the families their values touch (in family order)
   *
   * @public
   * @param {Array<Group>} groups the show's groups
   * @returns {Array<{group: Group, fixtures: Array<Fixture>, families: Array<String>}>}
   */
  recordable(groups) {
    if (!Programmer.state.held.length) return [];
    return groups.map((group) => {
      const fixtures = [];
      const touched = new Set();
      group.fixturePool.fixtures.forEach((fixture) => {
        if (!Programmer.holds(fixture)) return;
        const keys = Object.keys(heldChannels(fixture));
        if (!keys.length) return;
        fixtures.push(fixture);
        keys.forEach((key) => touched.add(key));
      });
      return { group, fixtures, families: FAMILY_KEYS.filter((key) => touched.has(key)) };
    }).filter((entry) => entry.fixtures.length);
  },

  /**
   * Records the group's hand-set values of the given families: into new scenes (one per family),
   * or into one existing scene (one family). Then those values leave the programmer and the
   * scenes play, at full at once
   *
   * @public
   * @param {Object} options
   * @param {Group} options.group
   * @param {Array<String>} options.families family keys
   * @param {?Scene} [options.into] an existing scene of the one family, else new scenes
   * @param {String} [options.mode] RECORD_MODES, for an existing scene
   * @param {Function} [options.name] `(familyKey) => String`, a new scene's name
   * @param {PalettePool} [options.palettes] the show's palettes: a fixture still at the palette
   * it took live is recorded linked to it
   * @returns {Array<Scene>} the scenes recorded into
   */
  record({
    group, families, into = null, mode = RECORD_MODES.MERGE, name = (key) => key, palettes = null,
  }) {
    const fixtures = group.fixturePool.fixtures.filter((fixture) => Programmer.holds(fixture));
    const held = fixtures.map(heldChannels);
    const keys = families.filter((key) => held.some((h) => h[key]));
    if (!keys.length) return [];
    const scenes = History.step('Record', () => keys.map((key) => {
      const scene = into || group.addCue({
        name: name(key),
        type: CUE_TYPES.SCENE,
        family: key,
        relative: 0,
        color: group.color,
      });
      if (into && mode === RECORD_MODES.REPLACE) Record.clearFamily(scene, key);
      fixtures.forEach((fixture, f) => {
        const indexes = held[f][key];
        if (!indexes) return;
        if (!scene.getFixtureValueFromId(fixture.id)) scene.addFixture(fixture);
        const values = scene.getFixtureValueFromId(fixture.id);
        indexes.forEach((i) => values.writeEntry(i, fixture.channels[i].programmed));
        const palette = Palettes.heldPalette(fixture, key, palettes);
        if (palette) values.link(key, palette.id);
        else values.unlink(key);
      });
      return scene;
    }));
    // The scenes hold the look before the programmer lets it go: nothing on stage moves
    scenes.forEach((scene) => scene.startAtFull());
    fixtures.forEach((fixture, f) => keys.forEach((key) => {
      (held[f][key] || []).forEach((i) => Programmer.clearChannel(fixture, fixture.channels[i]));
    }));
    return scenes;
  },

  /**
   * Turns off a scene's values of one family (Replace), every fixture's
   *
   * @private
   * @param {Scene} scene
   * @param {String} key family key
   */
  clearFamily(scene, key) {
    scene.fixtureValues.forEach((values) => {
      const channels = values.fixture.channels || [];
      channels.forEach((channel, i) => {
        if (FAMILY_KEYS[familyAt(channels, i)] !== key) return;
        const entry = values.entryOf(i);
        if (!entry || !entry.active) return;
        History.record(values, 'channelValues');
        values.setQuickAccessor({ ...entry, active: false });
      });
    });
  },
};

export default Record;
