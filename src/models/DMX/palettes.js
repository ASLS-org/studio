import { CUE_TYPES } from './cue.model';
import { FAMILY_KEYS, familyAt } from './families';
import History from './history';
import Palette from './palette.model';
import Programmer from './programmer';

const MAX_FINE = 255;

/**
 * The channel indexes of a fixture in one family (fine channels included)
 *
 * @param {Fixture} fixture
 * @param {String} family a family key
 * @returns {Array<Number>}
 */
function familyIndexes(fixture, family) {
  const channels = fixture.channels || [];
  const indexes = [];
  for (let i = 0; i < channels.length; i++) {
    if (FAMILY_KEYS[familyAt(channels, i)] === family) indexes.push(i);
  }
  return indexes;
}

/**
 * Every scene fixture value linked to a palette, in the given groups
 *
 * @param {Array<Group>} groups
 * @param {Number} id the palette's ID
 * @param {String} family a family key
 * @returns {Array<FixtureValue>}
 */
function linkedValues(groups, id, family) {
  const linked = [];
  groups.forEach((group) => group.cuePool.cues.forEach((cue) => {
    if (cue.type !== CUE_TYPES.SCENE) return;
    cue.fixtureValues.forEach((values) => {
      if (values.palettes[family] === id) linked.push(values);
    });
  }));
  return linked;
}

/**
 * Palettes: what is saved from the stage or a scene, put on stage, linked from scenes, and kept
 * in step with them. Each action is one undo step
 *
 * @module models/DMX/palettes
 */
const Palettes = {
  /**
   * How many scenes have a fixture linked to each palette of a family, in one pass over the scenes
   *
   * @public
   * @param {String} family a family key
   * @param {Array<Group>} groups the show's groups
   * @returns {Map<Number, Number>} scenes by palette id (none: not in it)
   */
  linkCounts(family, groups) {
    const counts = new Map();
    groups.forEach((group) => group.cuePool.cues.forEach((cue) => {
      if (cue.type !== CUE_TYPES.SCENE) return;
      const linked = new Set();
      cue.fixtureValues.forEach((values) => {
        const id = values.palettes[family];
        if (id !== undefined) linked.add(id);
      });
      linked.forEach((id) => counts.set(id, (counts.get(id) || 0) + 1));
    }));
    return counts;
  },

  /**
   * The family's values of fixtures as a palette saves them, read through `read(fixture, index)`,
   * and the look other models take (from the first fixture that has one)
   *
   * @public
   * @param {Array<Fixture>} fixtures
   * @param {String} family a family key
   * @param {Function} read `(fixture, index) => ?Number` (null: not saved)
   * @returns {{values: Object, look: ?Object}} `values` empty when there is nothing to save
   */
  capture(fixtures, family, read) {
    const values = {};
    let look = null;
    fixtures.forEach((fixture) => {
      const channels = {};
      familyIndexes(fixture, family).forEach((i) => {
        const value = read(fixture, i);
        if (value !== null && value !== undefined) channels[i] = value;
      });
      if (Object.keys(channels).length) {
        values[fixture.id] = { type: Palette.typeOf(fixture), channels };
        look = look || Palette.lookOf(fixture, family, channels);
      }
    });
    return { values, look };
  },

  /**
   * Whether any of the fixtures has a channel of a family (something a palette could save)
   *
   * @public
   * @param {Array<Fixture>} fixtures
   * @param {String} family a family key
   * @returns {Boolean}
   */
  hasFamily(fixtures, family) {
    return fixtures.some((fixture) => familyIndexes(fixture, family).length > 0);
  },

  /**
   * Gives a palette loaded without a look one, from a show fixture of a model it saved (palettes
   * saved before looks existed). Not an edit: the show stays saved
   *
   * @public
   * @param {Palette} palette
   * @param {Array<Fixture>} fixtures the show's fixtures
   */
  fillLook(palette, fixtures) {
    if (palette.look) return;
    const saved = Object.values(palette.values);
    for (let i = 0; i < fixtures.length && !palette.look; i++) {
      const entry = saved.find((s) => s.type === Palette.typeOf(fixtures[i]));
      if (entry) palette.look = Palette.lookOf(fixtures[i], palette.family, entry.channels);
    }
  },

  /**
   * What a channel sends now, as a palette saves it: a 16-bit value split into its coarse and fine
   * bytes
   *
   * @public
   * @param {Fixture} fixture
   * @param {Number} index channel index
   * @returns {Number} DMX 0-255
   */
  stageValue(fixture, index) {
    const channel = fixture.channels[index];
    if (channel.isFine) {
      const coarse = fixture.channels.find((c) => c.fineChannels.includes(channel));
      const value = coarse ? coarse.output : 0;
      // A fractional coarse value carries the fine byte; else the fine channel's own
      return value % 1 ? Math.round((value % 1) * MAX_FINE) : Math.round(channel.output);
    }
    return Math.floor(channel.output);
  },

  /**
   * A scene's value of a fixture channel as a palette saves it: active entries only
   *
   * @public
   * @param {Scene} scene
   * @returns {Function} `(fixture, index) => ?Number`
   */
  sceneReader(scene) {
    return (fixture, index) => {
      const values = scene.getFixtureValueFromId(fixture.id);
      const entry = values && values.entryOf(index);
      return entry && entry.active ? entry.value : null;
    };
  },

  /**
   * Puts a palette on fixtures in the programmer, and notes which palette each took
   *
   * @public
   * @param {Palette} palette
   * @param {Array<Fixture>} fixtures
   */
  applyLive(palette, fixtures) {
    Programmer.run(fixtures, (fixture) => {
      const channels = palette.valuesFor(fixture);
      if (!channels) return;
      Object.keys(channels).forEach((key) => {
        const channel = fixture.channels[key];
        if (!channel || channel.isFine) return;
        const [fineChannel] = channel.fineChannels;
        const fine = fineChannel ? channels[fineChannel.id - 1] : undefined;
        const value = channels[key] + (fine ? fine / MAX_FINE : 0);
        Programmer.program(fixture, channel, value);
      });
      Programmer.link(fixture, palette.family, palette.id);
    });
  },

  /**
   * Writes a palette's values into scene fixture values (the family's other entries turned off),
   * without touching their links
   *
   * @private
   * @param {Palette} palette
   * @param {Array<FixtureValue>} fixtureValues
   * @returns {Array<FixtureValue>} those it had values for
   */
  write(palette, fixtureValues) {
    return fixtureValues.filter((values) => {
      const channels = palette.valuesFor(values.fixture);
      if (!channels) return false;
      familyIndexes(values.fixture, palette.family).forEach((i) => {
        const entry = values.entryOf(i);
        if (!entry) return;
        if (channels[i] !== undefined) values.writeEntry(i, channels[i]);
        else if (entry.active) values.setQuickAccessor({ ...entry, active: false });
      });
      return true;
    });
  },

  /**
   * Links scene fixture values to a palette: they take its values for its family
   *
   * @public
   * @param {Palette} palette
   * @param {Array<FixtureValue>} fixtureValues
   */
  applyScene(palette, fixtureValues) {
    History.step(`Apply ${palette.name}`, () => {
      Palettes.write(palette, fixtureValues)
        .forEach((values) => values.link(palette.family, palette.id));
    });
  },

  /**
   * Gives a palette new values: those of the models saved replace theirs, other models keep
   * theirs, the look is the new one. Every scene fixture value linked to it takes them
   *
   * @public
   * @param {Palette} palette
   * @param {{values: Object, look: ?Object}} captured what `capture` read
   * @param {Array<Group>} groups the show's groups
   * @param {String} [name] a new name, in the same undo step
   */
  update(palette, captured, groups, name = null) {
    History.step(`Update ${palette.name}`, () => {
      if (name && name !== palette.name) palette.name = name;
      const types = Object.values(captured.values).map((saved) => saved.type);
      const kept = Object.fromEntries(Object.entries(palette.values)
        .filter(([, saved]) => !types.includes(saved.type)));
      palette.values = { ...kept, ...captured.values };
      if (captured.look) palette.look = captured.look;
      Palettes.write(palette, linkedValues(groups, palette.id, palette.family));
    });
  },

  /**
   * Deletes a palette: linked scenes keep their values, unlinked
   *
   * @public
   * @param {Palette} palette
   * @param {PalettePool} pool
   * @param {Array<Group>} groups the show's groups
   */
  remove(palette, pool, groups) {
    Palettes.removeAll([palette], pool, groups);
  },

  /**
   * Deletes palettes, as one undo step: linked scenes keep their values, unlinked
   *
   * @public
   * @param {Array<Palette>} palettes
   * @param {PalettePool} pool
   * @param {Array<Group>} groups the show's groups
   */
  removeAll(palettes, pool, groups) {
    const label = palettes.length > 1 ? `Delete ${palettes.length} Presets` : 'Delete Preset';
    History.step(label, () => palettes.forEach((palette) => {
      linkedValues(groups, palette.id, palette.family)
        .forEach((values) => values.unlink(palette.family));
      pool.delete(palette);
    }));
  },

  /**
   * The palette a recorded fixture's family keeps its link to: the one it took live, while its
   * hand-set values still are that palette's
   *
   * @public
   * @param {Fixture} fixture
   * @param {String} family a family key
   * @param {?PalettePool} pool
   * @returns {?Palette}
   */
  heldPalette(fixture, family, pool) {
    const id = Programmer.linkOf(fixture, family);
    if (id === null || !pool) return null;
    const palette = pool.palettes.find((p) => p.id === id);
    const channels = palette && palette.valuesFor(fixture);
    if (!channels) return null;
    const same = familyIndexes(fixture, family).every((i) => {
      const { programmed } = fixture.channels[i];
      return channels[i] === undefined ? programmed === null : programmed === channels[i];
    });
    return same ? palette : null;
  },
};

export default Palettes;
