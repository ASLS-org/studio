import Palette from './palette.model';
import History from './history';
import { reactive } from '../utils/reactivity';

/**
 * @class PalettePool
 * @classdesc The show's palettes
 * @see Palette
 */
class PalettePool {
  /**
   * Creates an instance of PalettePool.
   */
  constructor() {
    this.palettes = [];
  }

  /**
   * Returns a palette from its ID
   *
   * @public
   * @param {Number} id
   * @return {Palette}
   */
  getFromId(id) {
    const palette = this.palettes.find((item) => item.id === Number(id));
    if (palette) return palette;
    throw new Error('Cannot find palette in pool');
  }

  /**
   * The palettes of one family, in pool order
   *
   * @public
   * @param {String} family a family key
   * @returns {Array<Palette>}
   */
  ofFamily(family) {
    return this.palettes.filter((palette) => palette.family === family);
  }

  /**
   * Creates a palette from configuration data and adds it
   *
   * @public
   * @param {Object} data palette configuration object
   * @return {Palette}
   */
  addRaw(data) {
    const palette = new Palette(data);
    if (palette.id === undefined || palette.id === null) palette.id = this.genId();
    this.add(palette);
    return palette;
  }

  /**
   * Moves a palette within its family's order (the order the presets menus list them in), as an
   * undoable change
   *
   * @public
   * @param {String} family a family key
   * @param {Number} from the palette's index among its family's
   * @param {Number} to where it goes, among its family's
   */
  moveInFamily(family, from, to) {
    const ofFamily = this.ofFamily(family);
    const moved = ofFamily[from];
    const target = ofFamily[to];
    if (!moved || !target || moved === target) return;
    this.moveItem(this.palettes.indexOf(moved), this.palettes.indexOf(target));
  }

  /**
   * Moves a palette in the pool, as an undoable change
   *
   * @public
   * @param {Number} originalIndex
   * @param {Number} finalIndex
   */
  moveItem(originalIndex, finalIndex) {
    History.change(
      () => reactive(this).moveItem(finalIndex, originalIndex),
      () => reactive(this).moveItem(originalIndex, finalIndex),
      () => this.palettes.splice(finalIndex, 0, this.palettes.splice(originalIndex, 1)[0]),
      'Reorder Presets',
    );
  }

  /**
   * Appends a palette, as an undoable change
   *
   * @private
   * @param {Palette} palette
   */
  add(palette) {
    const index = this.palettes.length;
    History.change(
      () => reactive(this).delete(palette),
      () => reactive(this).insert(palette, index),
      () => this.palettes.push(palette),
      'Add Palette',
    );
  }

  /**
   * Puts a palette back at an index (Undo of a delete, Redo of an add)
   *
   * @public
   * @param {Palette} palette
   * @param {Number} index
   */
  insert(palette, index) {
    this.palettes.splice(Math.min(index, this.palettes.length), 0, palette);
  }

  /**
   * Removes a palette, as an undoable change
   *
   * @public
   * @param {Palette} palette
   */
  delete(palette) {
    const index = this.palettes.findIndex((item) => item.id === palette.id);
    if (index < 0) throw new Error('Could not find palette in pool');
    History.change(
      () => reactive(this).insert(palette, index),
      () => reactive(this).delete(palette),
      () => this.palettes.splice(index, 1),
      'Delete Palette',
    );
  }

  /**
   * Removes every palette
   *
   * @public
   */
  clearAll() {
    for (let i = this.palettes.length - 1; i >= 0; i--) this.delete(this.palettes[i]);
  }

  /**
   * A new unique palette ID
   *
   * @public
   * @returns {Number}
   */
  genId() {
    return this.palettes.reduce((max, palette) => Math.max(max, Number(palette.id)), -1) + 1;
  }

  /**
   * Its exportable show data
   *
   * @readonly
   * @type {Array<Object>}
   */
  get showData() {
    return this.palettes.map((palette) => palette.showData);
  }
}

export default PalettePool;
