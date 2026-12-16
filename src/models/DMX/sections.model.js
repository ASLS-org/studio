import ukColors from '@/views/components/uikit/colors/uikit.colors';
import History from './history';

/**
 * The palette's own colours (custom ones added later, color.mixin.js, don't move the sections'
 * defaults); read on use, as the palette reads its CSS tokens lazily
 */
const PALETTE_KEYS = Object.keys(ukColors);

/**
 * @class Section
 * @classdesc A section of the show: a row of the group pool (chase *n* of every group), with its
 * name, its colour and the groups that keep playing when it starts without a chase of their own.
 * Made on demand for a row (an untouched row needs none). It skips `History.created`: made inside
 * the step that first edits it, its first recorded value is the default, so Undo brings it back
 */
export class Section {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Section';
  }

  /**
   * @param {Object} data
   * @param {Number} data.row its row (a chase id in every group)
   * @param {String} [data.name] its name ('' unnamed)
   * @param {?String} [data.color] its colour (null: none)
   * @param {Array<Number>} [data.keep] ids of the groups that keep playing when it starts
   */
  constructor(data) {
    this.row = Number(data.row);
    this._name = String(data.name || '');
    this._color = data.color || null;
    this._keep = Array.isArray(data.keep) ? data.keep.map(Number) : [];
  }

  /**
   * Its name ('' unnamed: it reads "Section" and its row)
   *
   * @type {String}
   */
  set name(name) {
    if (History.on) History.record(this, 'name');
    this._name = String(name || '').trim();
  }

  get name() {
    return this._name;
  }

  /**
   * Its colour: the one picked, else the palette's for its row (every section has one; its row's
   * chases take it once the section is named)
   *
   * @type {String}
   */
  set color(color) {
    if (History.on) History.record(this, 'color');
    this._color = color && color !== Section.defaultColor(this.row) ? color : null;
  }

  get color() {
    return this._color || Section.defaultColor(this.row);
  }

  /**
   * A section's colour until one is picked: the palette's, in row order
   *
   * @public
   * @param {Number} row
   * @returns {String}
   */
  static defaultColor(row) {
    return ukColors[PALETTE_KEYS[Math.abs(Number(row)) % PALETTE_KEYS.length]];
  }

  /**
   * Ids of the groups that keep playing when it starts without a chase of their own (replaced
   * whole, never edited in place)
   *
   * @type {Array<Number>}
   */
  set keep(ids) {
    if (History.on) History.record(this, 'keep');
    this._keep = [...new Set((ids || []).map(Number))];
  }

  get keep() {
    return this._keep;
  }

  /**
   * Whether it is as a row with no section data (nothing to save)
   *
   * @readonly
   * @type {Boolean}
   */
  get isDefault() {
    return !this._name && !this._color && !this._keep.length;
  }

  /**
   * What the showfile keeps of it
   *
   * @readonly
   * @type {Object}
   */
  get showData() {
    return {
      row: this.row, name: this._name, color: this._color, keep: [...this._keep],
    };
  }
}

/**
 * @class Sections
 * @classdesc The show's sections, by row: names, colours and kept groups, saved with the show.
 * The rows themselves are positions (chase *n* of every group, `Master.cueRow`)
 */
export default class Sections {
  constructor() {
    /** @type {Array<Section>} sections made so far, any order */
    this.list = [];
  }

  /**
   * The section of a row, made on demand
   *
   * @public
   * @param {Number} row
   * @returns {Section}
   */
  section(row) {
    const at = Number(row);
    let found = this.list.find((s) => s.row === at);
    if (!found) {
      this.list.push(new Section({ row: at }));
      found = this.list[this.list.length - 1];
    }
    return found;
  }

  /**
   * A row's section if it has one, without making it
   *
   * @public
   * @param {Number} row
   * @returns {?Section}
   */
  find(row) {
    const at = Number(row);
    return this.list.find((s) => s.row === at) || null;
  }

  /**
   * A row's colour: its section's (picked, else the palette's for the row)
   *
   * @public
   * @param {Number} row
   * @returns {String}
   */
  colorOf(row) {
    return this.find(row)?.color || Section.defaultColor(row);
  }

  /**
   * A row's name as the app shows it: its section's, else "Section n"
   *
   * @public
   * @param {Number} row
   * @returns {String}
   */
  nameOf(row) {
    return this.find(row)?.name || `Section ${row}`;
  }

  /**
   * Whether a group keeps playing when a row starts without a chase of its own
   *
   * @public
   * @param {Number} row
   * @param {Number} groupId
   * @returns {Boolean}
   */
  keeps(row, groupId) {
    return !!this.find(row)?.keep.includes(Number(groupId));
  }

  /**
   * Sets whether a group keeps playing when a row starts without a chase of its own
   *
   * @public
   * @param {Number} row
   * @param {Number} groupId
   * @param {Boolean} keep
   */
  setKeep(row, groupId, keep) {
    const section = this.section(row);
    const id = Number(groupId);
    const others = section.keep.filter((g) => g !== id);
    section.keep = keep ? [...others, id] : others;
  }

  /**
   * Where a row goes when the section on `from` moves to `to`, as a list's row does: it lands on
   * `to` and the rows between shift by one towards `from`
   *
   * @public
   * @param {Number} row
   * @param {Number} from
   * @param {Number} to
   * @returns {Number}
   */
  static moved(row, from, to) {
    if (row === from) return to;
    if (from < to && row > from && row <= to) return row - 1;
    if (to < from && row >= to && row < from) return row + 1;
    return row;
  }

  /**
   * Moves the section on a row to another place: its data and, in every group, its chases (a
   * chase's row is its plain `id`), the rows between shifting by one, each keeping its
   * colour. Not recorded:
   * `Master.moveSection` makes it one undoable change (moving back is its inverse)
   *
   * @public
   * @param {Number} from
   * @param {Number} to
   * @param {Array<Object>} groups the show's groups
   */
  moveRow(from, to, groups) {
    if (from === to) return;
    // Colours travel with their sections: a section still on its row's palette colour keeps it
    for (let row = Math.min(from, to); row <= Math.max(from, to); row++) {
      const section = this.section(row);
      // eslint-disable-next-line no-underscore-dangle
      if (!section._color) section._color = Section.defaultColor(row);
    }
    groups.forEach((group) => {
      group.chasePool.chases.forEach((chase) => {
        const row = Sections.moved(chase.id, from, to);
        if (row !== chase.id) chase.id = row;
      });
    });
    this.list.forEach((section) => { section.row = Sections.moved(section.row, from, to); });
  }

  /**
   * What the showfile keeps: the sections with a name, a colour or a kept group
   *
   * @readonly
   * @type {Array<Object>}
   */
  get showData() {
    return this.list
      .filter((s) => !s.isDefault)
      .sort((x, y) => x.row - y.row)
      .map((s) => s.showData);
  }

  /**
   * Rebuilds the sections from saved data (none: every row unnamed, stopping empty groups)
   *
   * @public
   * @param {?Array<Object>} data `showData.sections`
   */
  load(data) {
    this.list = (Array.isArray(data) ? data : []).map((d) => new Section(d));
  }

  /**
   * No sections (a show cleared)
   *
   * @public
   */
  reset() {
    this.load(null);
  }
}
