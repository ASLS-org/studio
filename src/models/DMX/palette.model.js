import History from './history';
import { FAMILY_KEYS } from './families';

/**
 * @class Palette
 * @classdesc A named look for one family (Colour, Position or Beam): each saved fixture's values
 * of that family. Scenes link to it (FixtureValue.palettes) and take its values when it changes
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
   */
  constructor(data = {}) {
    History.created(this);
    this.id = data.id;
    this._family = FAMILY_KEYS.includes(data.family) ? data.family : FAMILY_KEYS[1];
    this.name = data.name || '';
    this.values = data.values || {};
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
   * The values a fixture takes, `{ [index]: value }`: its own while its type still matches (a
   * reused fixture id never takes another type's values), else a saved fixture's of the same type,
   * else null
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
    return same ? same.channels : null;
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
    };
  }
}

export default Palette;
