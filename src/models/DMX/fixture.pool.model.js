import Fixture from './fixture.model';
import History from './history';
import { reactive, toRaw } from '../utils/reactivity';

/**
 * @class FixturePool
 * @classdesc Pool of fixture instances
 * @todo It really feels like there could be a parent pool class
 * as many of the pools mostly implement the same functionalities.
 */
class FixturePool {
  constructor() {
    this.fixtures = [];
    this.selected = null;
  }

  /**
   * Pool's listable data
   *
   * Rows of the patch bay and fixture pools (see Fixture.listable)
   * @readonly
   * @type {Array}
   */
  get listable() {
    return this.fixtures.map((fixture) => fixture.listable);
  }

  /**
   * Fixtures pool's exportable show data chunk
   *
   * @readonly
   * @type {Object}
   */
  get showData() {
    return this.fixtures.map((f) => f.showData);
  }

  /**
   * Returns fixture instance from provided ID
   *
   * @public
   * @param {Number} id
   * @return {Object} Fixture instance
   */
  getFromId(id) {
    const fixture = this.fixtures.find((f) => f.id === Number(id));
    if (fixture) {
      return fixture;
    }
    throw new Error('Cannot find fixture in pool');
  }

  /**
   * Checks whether a fixture exists in the pool from provided ID
   *
   * @public
   * @param {Number} id
   * @return {Boolean} whether a fixture exists in the pool or not
   */
  checkIfExists(id) {
    try {
      this.getFromId(id);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Pushes existing fixture into the pool
   *
   * @public
   * @param {Object} fixture fixture instance
   */
  addExisting(fixture) {
    this.add(fixture);
  }

  /**
   * Creates a new fixture instance from provided configuraion data and pushes it to the pool
   *
   * @public
   * @param {Object} chaseData fixture configuration object
   * @return {Object} Fixture instance
   * @see Fixture
   */
  addRaw(fixtureData) {
    const fixture = new Fixture(fixtureData);
    // A saved fixture keeps its id: universes, groups and scenes refer to it
    fixture.id = fixtureData.id != null ? Number(fixtureData.id) : this.genFixtureId();
    this.add(fixture);
    return fixture;
  }

  /**
   * Appends a fixture, as an undoable change. Pools hold raw fixtures: the engine reads them each
   * tick, and a proxy kept here would take every read through Vue (the UI gets proxies anyway,
   * reading the pool through the reactive show)
   *
   * @private
   * @param {Object} item the fixture
   */
  add(item) {
    const fixture = toRaw(item);
    const index = this.fixtures.length;
    History.change(
      () => reactive(this).delete(fixture),
      () => reactive(this).insert(fixture, index),
      () => this.fixtures.push(fixture),
      'Add Fixture',
    );
  }

  /**
   * Puts a fixture back at an index (Undo of a delete, Redo of an add)
   *
   * @public
   * @param {Object} fixture
   * @param {Number} index
   */
  insert(fixture, index) {
    this.fixtures.splice(Math.min(index, this.fixtures.length), 0, toRaw(fixture));
  }

  moveItem(originalIndex, finalIndex) {
    History.change(
      () => reactive(this).moveItem(finalIndex, originalIndex),
      () => reactive(this).moveItem(originalIndex, finalIndex),
      () => this.fixtures.splice(finalIndex, 0, this.fixtures.splice(originalIndex, 1)[0]),
      'Reorder Fixtures',
    );
  }

  /**
   * Removes fixture from pool
   *
   * @public
   * @param {Object} fixture fixture instance handle
   */
  delete(fixture, destroy = false) {
    const index = this.fixtures.findIndex((item) => item.id === fixture.id);
    if (index > -1) {
      History.change(
        () => reactive(this).insert(fixture, index),
        () => reactive(this).delete(fixture),
        () => this.fixtures.splice(index, 1),
        'Remove Fixture',
      );
      // Freed only while a show loads: otherwise Undo may put it back
      if (destroy && History.loading) {
        Fixture.deleteInstance(fixture);
      }
    } else {
      throw new Error('Could not find fixture in fixture pool');
    }
  }

  /**
   * Clears all fixture instances from pool
   *
   * @public
   */
  clearAll(destroy = false) {
    for (let i = this.fixtures.length - 1; i >= 0; i--) {
      this.delete(this.fixtures[i], destroy);
    }
  }

  /**
   * Generates fixture unique ID
   *
   * @public
   * @returns {Number} The fixture's unique ID
   */
  genFixtureId() {
    return this.fixtures.reduce((max, fixture) => Math.max(max, Number(fixture.id)), -1) + 1;
  }
}

export default FixturePool;
