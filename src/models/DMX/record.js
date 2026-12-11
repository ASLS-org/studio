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
 * A fixture's channels by family key: `{ colour: [index, ...] }` (fine channels included), all of
 * them, or only those holding hand-set values
 *
 * @param {Fixture} fixture
 * @param {Boolean} [handSet] only the channels in the programmer
 * @returns {Object<String, Array<Number>>}
 */
function familyChannels(fixture, handSet = false) {
  const byFamily = {};
  const channels = fixture.channels || [];
  for (let i = 0; i < channels.length; i++) {
    if (!handSet || (channels[i].programmed !== null && channels[i].programmed !== undefined)) {
      const key = FAMILY_KEYS[familyAt(channels, i)];
      if (key) (byFamily[key] ||= []).push(i);
    }
  }
  return byFamily;
}

/**
 * What a channel sends now before the masters: its hand-set value, else what playback gives it
 * (a parked channel gives the value under it)
 *
 * @param {Channel} channel
 * @returns {Number} DMX 0-255
 */
function stageValue(channel) {
  const { programmed } = channel;
  return programmed !== null && programmed !== undefined ? programmed : channel.value.DMX;
}

/**
 * Record: what fixtures send now (hand-set values, else what the cues give them, before the
 * masters) written into a group's scenes, one scene per family. Nothing on stage changes: the
 * scenes are saved without playing and hand-set values stay in the programmer. One undo step
 *
 * @module models/DMX/record
 */
const Record = {
  /**
   * The families some fixtures can be recorded for, in family order, and those among them
   * holding hand-set values (ticked at first in the Record popup)
   *
   * @public
   * @param {Array<Fixture>} fixtures
   * @returns {{families: Array<String>, handSet: Array<String>}}
   */
  families(fixtures) {
    const all = new Set();
    const handSet = new Set();
    fixtures.forEach((fixture) => {
      Object.keys(familyChannels(fixture)).forEach((key) => all.add(key));
      if (Programmer.holds(fixture)) {
        Object.keys(familyChannels(fixture, true)).forEach((key) => handSet.add(key));
      }
    });
    return {
      families: FAMILY_KEYS.filter((key) => all.has(key)),
      handSet: FAMILY_KEYS.filter((key) => handSet.has(key)),
    };
  },

  /**
   * Records the fixtures' values of the given families, every channel of each family at what it
   * sends now: into new scenes of the group (one per family), or into one existing scene (one
   * family)
   *
   * @public
   * @param {Object} options
   * @param {Group} options.group
   * @param {Array<Fixture>} options.fixtures the fixtures to record, all in the group
   * @param {Array<String>} options.families family keys
   * @param {?Scene} [options.into] an existing scene of the one family, else new scenes
   * @param {String} [options.mode] RECORD_MODES, for an existing scene
   * @param {Function} [options.name] `(familyKey) => String`, a new scene's name
   * @param {PalettePool} [options.palettes] the show's palettes: a fixture still at the palette
   * it took live is recorded linked to it
   * @returns {Array<Scene>} the scenes recorded into
   */
  record({
    group, fixtures, families, into = null, mode = RECORD_MODES.MERGE, name = (key) => key,
    palettes = null,
  }) {
    const byFamily = fixtures.map((fixture) => familyChannels(fixture));
    const keys = families.filter((key) => byFamily.some((f) => f[key]));
    if (!keys.length) return [];
    return History.step('Record', () => keys.map((key) => {
      const scene = into || group.addCue({
        name: name(key),
        type: CUE_TYPES.SCENE,
        family: key,
        relative: 0,
        color: group.color,
      });
      if (into && mode === RECORD_MODES.REPLACE) Record.clearFamily(scene, key);
      fixtures.forEach((fixture, f) => {
        const indexes = byFamily[f][key];
        if (!indexes) return;
        if (!scene.getFixtureValueFromId(fixture.id)) scene.addFixture(fixture);
        const values = scene.getFixtureValueFromId(fixture.id);
        indexes.forEach((i) => values.writeEntry(i, stageValue(fixture.channels[i])));
        const palette = Palettes.heldPalette(fixture, key, palettes);
        if (palette) values.link(key, palette.id);
        else values.unlink(key);
      });
      return scene;
    }));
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
