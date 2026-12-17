import History from './history';
import { reactive } from '../utils/reactivity';

/**
 * Kinds of console widget: a button presses a trigger or a toggle, a fader or a knob sets a level
 *
 * @constant {Object} WIDGET_KINDS
 * @enum {String}
 */
export const WIDGET_KINDS = {
  BUTTON: 'button',
  FADER: 'fader',
  KNOB: 'knob',
};

/**
 * How a button acts: once per press (Toggle), or while pressed (Hold)
 *
 * @constant {Object} BUTTON_MODES
 * @enum {String}
 */
export const BUTTON_MODES = {
  // As the cue: Hold for a Temporary cue, Toggle for everything else
  CUE: 'cue',
  TOGGLE: 'toggle',
  HOLD: 'hold',
};

/**
 * A new widget's size in cells, by kind
 *
 * @constant {Object} WIDGET_SIZES
 */
export const WIDGET_SIZES = {
  [WIDGET_KINDS.BUTTON]: { w: 7, h: 7 },
  [WIDGET_KINDS.FADER]: { w: 6, h: 18 },
  [WIDGET_KINDS.KNOB]: { w: 12, h: 12 },
};

/** Units a page offers new widgets across when the view gives none */
export const DEFAULT_COLUMNS = 54;

/** The page a show without a console opens with */
const DEFAULT_PAGE_NAME = 'Main';

/** A whole number of cells, at least `min` */
const cells = (value, min = 0) => Math.max(min, Math.round(Number(value) || 0));

/** The next id in a list of items with ids */
const nextId = (items) => items.reduce((max, item) => Math.max(max, item.id), -1) + 1;

/**
 * Whether two cell rectangles overlap
 *
 * @param {{col: Number, row: Number, w: Number, h: Number}} a
 * @param {{col: Number, row: Number, w: Number, h: Number}} b
 * @returns {Boolean}
 */
const overlap = (a, b) => a.col < b.col + b.w && b.col < a.col + a.w
  && a.row < b.row + b.h && b.row < a.row + a.h;

/**
 * @class ConsoleWidget
 * @classdesc A button, fader or knob on a console page, bound to a control target
 * (models/DMX/targets.js) by its address, placed on whole cells
 */
export class ConsoleWidget {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Widget';
  }

  /**
   * Creates a widget
   *
   * @param {Object} data
   * @param {Number} data.id unique in its page
   * @param {String} data.kind a `WIDGET_KINDS` value
   * @param {?String} data.target the bound target's address
   * @param {String} [data.mode] a button's `BUTTON_MODES` value
   * @param {Boolean} [data.followFade] a button held on a cue follows the Fade master
   * @param {?String} [data.label] its own label (null: the target's name)
   * @param {?String} [data.color] its own colour (null: the target's)
   * @param {Number} data.col first column (0-based)
   * @param {Number} data.row first row (0-based)
   * @param {Number} [data.w] width in cells
   * @param {Number} [data.h] height in cells
   */
  constructor(data = {}) {
    History.created(this);
    this.id = data.id;
    this.kind = Object.values(WIDGET_KINDS).includes(data.kind) ? data.kind : WIDGET_KINDS.BUTTON;
    const size = WIDGET_SIZES[this.kind];
    this.target = data.target ?? null;
    this.mode = data.mode;
    this.followFade = data.followFade;
    this.label = data.label ?? null;
    this.color = data.color ?? null;
    this.col = data.col;
    this.row = data.row;
    this.w = data.w ?? size.w;
    this.h = data.h ?? size.h;
  }

  /**
   * The bound target's address, or null
   *
   * @type {?String}
   */
  set target(address) {
    if (History.on) History.record(this, 'target');
    this._target = address ? String(address) : null;
  }

  get target() {
    return this._target;
  }

  /**
   * A button's mode: As the cue (a Temporary cue's held, anything else toggled; the default and
   * what an unknown value reads as), Toggle or Hold. Faders and knobs ignore it
   *
   * @type {String}
   */
  set mode(mode) {
    if (History.on) History.record(this, 'mode');
    this._mode = Object.values(BUTTON_MODES).includes(mode) ? mode : BUTTON_MODES.CUE;
  }

  get mode() {
    return this._mode;
  }

  /**
   * Whether a button that holds a cue (Hold, or As the cue on a Temporary cue) follows the Fade
   * master and Snap instead of the cue's own fades (false: a hit stays as programmed). A toggled
   * press always follows the master
   *
   * @type {Boolean}
   */
  set followFade(value) {
    if (History.on) History.record(this, 'followFade');
    this._followFade = !!value;
  }

  get followFade() {
    return this._followFade;
  }

  /**
   * Its own label, or null for the target's name
   *
   * @type {?String}
   */
  set label(label) {
    if (History.on) History.record(this, 'label');
    this._label = label === null || label === undefined || label === '' ? null : String(label);
  }

  get label() {
    return this._label;
  }

  /**
   * Its own colour, or null for the target's
   *
   * @type {?String}
   */
  set color(color) {
    if (History.on) History.record(this, 'color');
    this._color = color || null;
  }

  get color() {
    return this._color;
  }

  /**
   * First column, in cells
   *
   * @type {Number}
   */
  set col(col) {
    if (History.on) History.record(this, 'col');
    this._col = cells(col);
  }

  get col() {
    return this._col;
  }

  /**
   * First row, in cells
   *
   * @type {Number}
   */
  set row(row) {
    if (History.on) History.record(this, 'row');
    this._row = cells(row);
  }

  get row() {
    return this._row;
  }

  /**
   * Width, in cells (at least 1)
   *
   * @type {Number}
   */
  set w(w) {
    if (History.on) History.record(this, 'w');
    this._w = cells(w, 1);
  }

  get w() {
    return this._w;
  }

  /**
   * Height, in cells (at least 1)
   *
   * @type {Number}
   */
  set h(h) {
    if (History.on) History.record(this, 'h');
    this._h = cells(h, 1);
  }

  get h() {
    return this._h;
  }

  /**
   * What the show saves
   *
   * @type {Object}
   */
  get showData() {
    return {
      id: this.id,
      kind: this.kind,
      target: this.target,
      mode: this.mode,
      followFade: this.followFade,
      label: this.label,
      color: this.color,
      col: this.col,
      row: this.row,
      w: this.w,
      h: this.h,
    };
  }
}

/**
 * @class ConsolePage
 * @classdesc A named page of the console: widgets on a grid of cells, never overlapping
 */
export class ConsolePage {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Page';
  }

  /**
   * Creates a page
   *
   * @param {Object} data
   * @param {Number} data.id unique in the console
   * @param {String} data.name
   * @param {Array<Object>} [data.widgets] widgets' data
   */
  constructor(data = {}) {
    History.created(this);
    this.id = data.id;
    this.name = data.name || `Page ${this.id + 1}`;
    this.widgets = (data.widgets || []).map((w, i) => new ConsoleWidget({ id: i, ...w }));
  }

  /**
   * The page's name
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
   * Whether a rectangle of cells is free (apart from one widget, when moving it)
   *
   * @public
   * @param {{col: Number, row: Number, w: Number, h: Number}} rect
   * @param {?ConsoleWidget} [except] the widget being moved or resized
   * @returns {Boolean}
   */
  fits(rect, except = null) {
    if (rect.col < 0 || rect.row < 0 || rect.w < 1 || rect.h < 1) return false;
    return !this.widgets.some((w) => w.id !== except?.id && overlap(rect, w));
  }

  /**
   * The first free place for a size, row by row, within a number of columns (or below every
   * widget when none fits)
   *
   * @public
   * @param {Number} w width in cells
   * @param {Number} h height in cells
   * @param {Number} [columns] the columns in view
   * @returns {{col: Number, row: Number}}
   */
  firstFree(w, h, columns = DEFAULT_COLUMNS) {
    const bottom = this.widgets.reduce((max, wd) => Math.max(max, wd.row + wd.h), 0);
    const width = Math.max(columns, w);
    for (let row = 0; row <= bottom; row += 1) {
      for (let col = 0; col + w <= width; col += 1) {
        if (this.fits({
          col, row, w, h,
        })) return { col, row };
      }
    }
    return { col: 0, row: bottom };
  }

  /**
   * The free place for a size nearest a point (its centre as close as can be), on a step, within
   * a number of columns; the first free place when nothing is free around it
   *
   * @public
   * @param {Number} w width in units
   * @param {Number} h height in units
   * @param {Number} col the point's column
   * @param {Number} row the point's row
   * @param {Number} [step] the grid's step, in units
   * @param {Number} [columns] the columns in view
   * @returns {{col: Number, row: Number}}
   */
  nearestFree(w, h, col, row, step = 1, columns = DEFAULT_COLUMNS) {
    const snap = (v) => Math.max(0, Math.round(v / step) * step);
    const c0 = snap(col - w / 2);
    const r0 = snap(row - h / 2);
    const reach = Math.ceil(Math.max(columns, row + h) / step);
    for (let ring = 0; ring <= reach; ring += 1) {
      let best = null;
      for (let dr = -ring; dr <= ring; dr += 1) {
        for (let dc = -ring; dc <= ring; dc += 1) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) === ring) {
            const spot = {
              col: c0 + dc * step, row: r0 + dr * step, w, h,
            };
            if (spot.col >= 0 && spot.row >= 0 && spot.col + w <= Math.max(columns, w)
              && this.fits(spot)) {
              const d = (dc * dc) + (dr * dr);
              if (!best || d < best.d) best = { col: spot.col, row: spot.row, d };
            }
          }
        }
      }
      if (best) return { col: best.col, row: best.row };
    }
    return this.firstFree(w, h, columns);
  }

  /**
   * Adds a widget (at its place, or the first free one), as an undoable change
   *
   * @public
   * @param {Object} data widget data (`ConsoleWidget`), `col` and `row` optional
   * @param {Number} [columns] the columns in view, for the first free place
   * @returns {?ConsoleWidget} the widget, or null when its place is taken
   */
  addWidget(data, columns = DEFAULT_COLUMNS) {
    const widget = new ConsoleWidget({ ...data, id: nextId(this.widgets) });
    if (data.col === undefined || data.row === undefined) {
      const at = this.firstFree(widget.w, widget.h, columns);
      widget.col = at.col;
      widget.row = at.row;
    }
    if (!this.fits(widget)) return null;
    const index = this.widgets.length;
    History.change(
      () => reactive(this).deleteWidget(widget),
      () => reactive(this).insertWidget(widget, index),
      () => this.widgets.push(widget),
      'Add Widget',
    );
    return widget;
  }

  /**
   * Puts a widget back at an index (Undo of a delete, Redo of an add)
   *
   * @public
   * @param {ConsoleWidget} widget
   * @param {Number} index
   */
  insertWidget(widget, index) {
    this.widgets.splice(Math.min(index, this.widgets.length), 0, widget);
  }

  /**
   * Removes a widget, as an undoable change
   *
   * @public
   * @param {ConsoleWidget} widget
   */
  deleteWidget(widget) {
    const index = this.widgets.findIndex((w) => w.id === widget.id);
    if (index < 0) return;
    History.change(
      () => reactive(this).insertWidget(widget, index),
      () => reactive(this).deleteWidget(widget),
      () => this.widgets.splice(index, 1),
      'Delete Widget',
    );
  }

  /**
   * Moves and sizes a widget when the cells are free
   *
   * @public
   * @param {ConsoleWidget} widget
   * @param {{col: Number, row: Number, w: Number, h: Number}} rect where it goes
   * @returns {Boolean} whether it moved
   */
  place(widget, rect) {
    if (!this.fits(rect, widget)) return false;
    Object.assign(widget, {
      col: rect.col, row: rect.row, w: rect.w, h: rect.h,
    });
    return true;
  }

  /**
   * What the show saves
   *
   * @type {Object}
   */
  get showData() {
    return { id: this.id, name: this.name, widgets: this.widgets.map((w) => w.showData) };
  }
}

/**
 * @class Console
 * @classdesc The show's console: pages of widgets bound to control targets, saved with the show.
 * There is always at least one page
 */
export default class Console {
  /**
   * Creates a console with one empty page
   */
  constructor() {
    this.pages = [new ConsolePage({ id: 0, name: DEFAULT_PAGE_NAME })];
  }

  /**
   * Rebuilds the console from saved data (one empty Main page when there is none)
   *
   * @public
   * @param {?Object} data `showData.console`
   */
  load(data) {
    const pages = (data?.pages || []).map((p, i) => new ConsolePage({ id: i, ...p }));
    this.pages = pages.length ? pages : [new ConsolePage({ id: 0, name: DEFAULT_PAGE_NAME })];
  }

  /**
   * Back to one empty page (a show cleared)
   *
   * @public
   */
  reset() {
    this.load(null);
  }

  /**
   * A page by id, or null
   *
   * @public
   * @param {Number} id
   * @returns {?ConsolePage}
   */
  page(id) {
    return this.pages.find((p) => p.id === Number(id)) || null;
  }

  /**
   * Adds a page at the end, as an undoable change
   *
   * @public
   * @param {String} [name]
   * @returns {ConsolePage}
   */
  addPage(name) {
    const id = nextId(this.pages);
    const page = new ConsolePage({ id, name: name || `Page ${this.pages.length + 1}` });
    const index = this.pages.length;
    History.change(
      () => reactive(this).deletePage(page),
      () => reactive(this).insertPage(page, index),
      () => this.pages.push(page),
      'Add Page',
    );
    return page;
  }

  /**
   * Puts a page back at an index (Undo of a delete, Redo of an add)
   *
   * @public
   * @param {ConsolePage} page
   * @param {Number} index
   */
  insertPage(page, index) {
    this.pages.splice(Math.min(index, this.pages.length), 0, page);
  }

  /**
   * Deletes a page, as an undoable change; the last page stays
   *
   * @public
   * @param {ConsolePage} page
   * @returns {Boolean} whether it was deleted
   */
  deletePage(page) {
    const index = this.pages.findIndex((p) => p.id === page.id);
    if (index < 0 || this.pages.length < 2) return false;
    History.change(
      () => reactive(this).insertPage(page, index),
      () => reactive(this).deletePage(page),
      () => this.pages.splice(index, 1),
      'Delete Page',
    );
    return true;
  }

  /**
   * What the show saves
   *
   * @type {Object}
   */
  get showData() {
    return { pages: this.pages.map((p) => p.showData) };
  }
}
