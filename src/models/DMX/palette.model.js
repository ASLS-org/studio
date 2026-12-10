import History from './history';
import { rangesOf, aimDirection, fixtureValue } from './aim';
import { FAMILY_KEYS, familyAt } from './families';
import {
  angleRange, hasMixing, hasPanTilt, readColor, readPanTilt, writeColor, writePanTilt,
} from './cell.access';

/**
 * The families a palette can be made for, in the widget's column order
 *
 * @constant {Array<String>} PALETTE_FAMILIES
 */
export const PALETTE_FAMILIES = ['colour', 'position', 'beam'];

const MAX = 255;
const AXES = [['Pan', 'pan'], ['Tilt', 'tilt']];

/**
 * What a channel is, whatever the model and the cell (Zoom, Focus, Iris…)
 *
 * @param {Object} channel
 * @returns {String}
 */
const kindOf = (channel) => channel.kind || channel.type;

/**
 * Whether a fixture's channel belongs to a family, coarse channels only
 *
 * @param {Array<Object>} channels the fixture's channels
 * @param {Number} index
 * @param {String} family a family key
 * @returns {Boolean}
 */
const coarseOf = (channels, index, family) => !channels[index].isFine
  && FAMILY_KEYS[familyAt(channels, index)] === family;

/**
 * Channel kinds whose values are slots numbered per model (gobos, prisms, wheels, effects): only
 * the same model takes them
 *
 * @constant {RegExp}
 */
const SLOTTED = /gobo|prism|wheel|effect|macro|animation/i;

/**
 * @class Palette
 * @classdesc A named look for one family (Colour, Position or Beam): each saved fixture's values
 * of that family, and a look any fixture model can take (a colour, an aim, values by channel
 * kind). Scenes link to it (FixtureValue.palettes) and take its values when it changes
 */
class Palette {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Palette';
  }

  /**
   * Creates an instance of Palette.
   *
   * @param {Object} [data={}] palette configuration object
   * @param {Number} data.id the palette's unique ID
   * @param {String} data.name its name
   * @param {String} data.family a family key (`FAMILY_KEYS`)
   * @param {Object} data.values `{ [fixtureId]: { type, channels: { [index]: value } } }`
   * @param {?Object} [data.look] what any fixture model takes (see `lookOf`)
   */
  constructor(data = {}) {
    History.created(this);
    this.id = data.id;
    this._family = FAMILY_KEYS.includes(data.family) ? data.family : FAMILY_KEYS[1];
    this.name = data.name || '';
    this.values = data.values || {};
    this.look = data.look || null;
  }

  /**
   * A family's look on a fixture, from its channel values, that any model can take: Colour
   * `{ rgb }`, Position `{ pan, panFine, tilt, tiltFine, panRange, tiltRange }` (ranges in
   * degrees, null when unknown), Beam `{ kinds: { [kind]: value } }` (slotted kinds left out:
   * gobos, prisms, wheels). Null when there is none
   *
   * @public
   * @param {Fixture} fixture
   * @param {String} family a family key
   * @param {Object<Number, Number>} channels the fixture's values `{ [index]: value }`
   * @returns {?Object}
   */
  static lookOf(fixture, family, channels) {
    const all = fixture.channels || [];
    const read = (index) => channels[index] ?? 0;
    if (family === 'colour') {
      return hasMixing(all) ? { rgb: readColor(all, null, read) } : null;
    }
    if (family === 'position') {
      if (!hasPanTilt(all)) return null;
      return {
        ...readPanTilt(all, null, read),
        panRange: angleRange(fixture, 'Pan'),
        tiltRange: angleRange(fixture, 'Tilt'),
      };
    }
    const kinds = {};
    all.forEach((channel, i) => {
      if (!coarseOf(all, i, family) || channels[i] === undefined) return;
      if (SLOTTED.test(kindOf(channel))) return;
      if (!(kindOf(channel) in kinds)) kinds[kindOf(channel)] = channels[i];
    });
    return Object.keys(kinds).length ? { kinds } : null;
  }

  /**
   * A fixture's type as a palette compares it: same fixture definition, same mode
   *
   * @public
   * @param {Fixture} fixture
   * @returns {String}
   */
  static typeOf(fixture) {
    return [fixture.source, fixture.manufacturer, fixture.model, fixture.modeName].join('/');
  }

  /**
   * The family it is a look for (a family key)
   *
   * @readonly
   * @type {String}
   */
  get family() {
    return this._family;
  }

  /**
   * Its name
   *
   * @type {String}
   */
  set name(name) {
    if (History.on) History.record(this, 'name');
    this._name = String(name);
  }

  get name() {
    return this._name;
  }

  /**
   * The saved fixtures' values, `{ [fixtureId]: { type, channels: { [index]: value } } }` (fine
   * channels included). Replaced whole, never edited in place
   *
   * @type {Object}
   */
  set values(values) {
    if (History.on) History.record(this, 'values');
    this._values = values;
  }

  get values() {
    return this._values;
  }

  /**
   * What any fixture model takes (see `lookOf`), null when nothing could be read. Replaced whole
   *
   * @type {?Object}
   */
  set look(look) {
    if (History.on) History.record(this, 'look');
    this._look = look || null;
  }

  get look() {
    return this._look;
  }

  /**
   * The values a fixture takes, `{ [index]: value }`: its own while its type still matches (a
   * reused fixture id never takes another type's values), else a saved fixture's of the same type,
   * else the look on its channels, else null
   *
   * @public
   * @param {Fixture} fixture
   * @returns {?Object<Number, Number>}
   */
  valuesFor(fixture) {
    const type = Palette.typeOf(fixture);
    const own = this._values[fixture.id];
    if (own && own.type === type) return own.channels;
    const same = Object.values(this._values).find((saved) => saved.type === type);
    return same ? same.channels : this.lookFor(fixture);
  }

  /**
   * The look on a fixture's own channels, `{ [index]: value }`: the colour mixed on its colour
   * channels, the same aim (the same angle when both pan and tilt ranges are known), Beam values
   * by channel kind. Null when it has nothing to take
   *
   * @public
   * @param {Fixture} fixture
   * @returns {?Object<Number, Number>}
   */
  lookFor(fixture) {
    const look = this._look;
    const all = fixture.channels || [];
    if (!look) return null;
    const values = {};
    const write = (index, value) => {
      values[index] = Math.min(MAX, Math.max(0, Math.round(value)));
    };
    if (this.family === 'colour' && look.rgb) {
      writeColor(all, look.rgb, null, write);
    } else if (this.family === 'position' && look.aim) {
      // An aimed look (Down, Audience): each fixture's pan and tilt from how it hangs
      const ranges = rangesOf(fixture);
      const degrees = aimDirection(fixture.rotation, look.aim, ranges);
      if (!degrees) return null;
      writePanTilt(all, fixtureValue(fixture, degrees, ranges), null, write);
    } else if (this.family === 'position') {
      const aim = { ...look };
      AXES.forEach(([axis, key]) => {
        const from = look[`${key}Range`];
        const to = angleRange(fixture, axis);
        if (!from || !to) return;
        const degrees = ((look[key] + look[`${key}Fine`] / MAX) / MAX - 0.5) * from;
        const next = Math.min(MAX, Math.max(0, (degrees / to + 0.5) * MAX));
        aim[key] = Math.floor(next);
        aim[`${key}Fine`] = Math.round((next % 1) * MAX);
      });
      writePanTilt(all, aim, null, write);
    } else if (look.kinds) {
      all.forEach((channel, i) => {
        const value = look.kinds[kindOf(channel)];
        if (coarseOf(all, i, this.family) && value !== undefined) write(i, value);
      });
    }
    return Object.keys(values).length ? values : null;
  }

  /**
   * Its exportable show data
   *
   * @readonly
   * @type {Object}
   */
  get showData() {
    return {
      id: this.id,
      name: this.name,
      family: this.family,
      values: this.values,
      ...(this.look ? { look: this.look } : {}),
    };
  }
}

export default Palette;
