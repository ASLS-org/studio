/**
 * Default cue fade-in time
 *
 * @constant {Number} DEFAULT_CUE_FADEIN
 */
import Live from './live.model';
import History from './history';

const DEFAULT_CUE_FADEIN = 0;
/**
 * Default cue fade-out time
 *
 * @constant {Number} DEFAULT_CUE_FADEOUT
 */
const DEFAULT_CUE_FADEOUT = 0;

/**
 * @class CueItem
 * @classdesc CueItems are references to a chase's cue instance activity overtime
 */
class CueItem {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Chase Item';
  }

  /**
   * Creates an instance of CueItem.
   *
   * @param {Object} data CueItem configuration object
   * @param {Number} data.id CueItem's ID
   * @param {Object} data.cue CueItem's cue instance handle
   * @param {Number} data.fadeIn CueItem's Fadein duration
   * @param {Number} data.fadeOut CueItem's Fadeout duration
   * @param {Number} data.timeDuration CueItem's duration  TODO: remove this ??
   * @param {Number} data.tickDuration CueItem's tick duration
   * @param {Number} data.timeStart CueItem's start tick
   * @param {Number} data.subDiv CueItem's bar subdivision data TODO: remove this ??
   */
  constructor(data) {
    History.created(this);
    this.id = data.id;
    this.handle = data.cue;
    this.fadeIn = data.fadeIn;
    this.fadeOut = data.fadeOut;
    this.timeDuration = data.timeDuration;
    this.tickDuration = data.tickDuration;
    this.timeStart = data.timeStart;
    this.tickStart = data.tickStart;
    this._subDiv = data.subDiv;
  }

  /**
   * Fadein time
   *
   * @type {Number}
   */
  set fadeIn(fadeIn) {
    this._fadeIn = fadeIn;
  }

  get fadeIn() {
    return this._fadeIn || DEFAULT_CUE_FADEIN;
  }

  /**
   * Fadeout time
   *
   * @type {Number}
   */
  set fadeOut(fadeIn) {
    this._fadeIn = fadeIn;
  }

  get fadeOut() {
    return this._fadeOut || DEFAULT_CUE_FADEOUT;
  }

  /**
   * Hold duration
   *
   * @todo remove this ? replaced with tick ?
   * @type {Number}
   */
  set timeDuration(timeDuration) {
    this._timeDuration = timeDuration;
  }

  /**
   * Hold duration
   *
   * @type {Number}
   */
  set tickDuration(tickDuration) {
    if (History.on) History.record(this, 'length');
    this._tickDuration = tickDuration;
  }

  get tickDuration() {
    return this._tickDuration;
  }

  /**
   * starting time
   *
   * @todo remove this ? replaced with tick ?
   * @type {Number}
   */
  set timeStart(timeStart) {
    this._timeStart = timeStart;
  }

  /**
   * Starting tick
   *
   * @type {Number}
   */
  set tickStart(tickStart) {
    if (History.on) History.record(this, 'tick');
    this._tickStart = tickStart;
  }

  /**
   * Hold duration
   * @todo remove this ? replaced with tick ?
   * @type {Number}
   */
  set length(duration) {
    if (History.on) History.record(this, 'length');
    this._tickDuration = duration;
  }

  get length() {
    return this._tickDuration;
  }

  /**
   * Starting tick position
   *
   * @todo remove this ? replaced with tick ?
   * @type {Number}
   */
  set tick(tickStart) {
    if (History.on) History.record(this, 'tick');
    this._tickStart = tickStart;
  }

  get tick() {
    return this._tickStart;
  }

  /**
   * Cue item's color
   *
   * @readonly
   * @type {String}
   */
  get color() {
    return this.handle.color;
  }

  /**
   * Cue item's name
   *
   * @readonly
   * @type {String}
   */
  get name() {
    return this.handle.name;
  }

  /**
   * CueItem's exportable show data chunk
   *
   * @readonly
   * @type {Object}
   */
  get showData() {
    return {
      id: this.id,
      name: this.name,
      color: this.color,
      tickStart: this.tick,
      tickDuration: this.length,
    };
  }

  /**
   * Plays the item's cue at a time within the item
   *
   * @public
   * @param {Number} t time within the item, in ms
   * @param {Boolean} [continues=false] it continues the previous loop's item of its cue
   * @param {Boolean} [runsOn=false] it runs on into the next loop
   * @param {Object} [play] its lane's play (`Cue.newPlay`); the cue's own when missing
   */
  update(t, continues = false, runsOn = false, play = undefined) {
    this.handle.playItem(t, this.lengthMS, continues, runsOn, play);
  }

  /**
   * Item length in ms (ticks of a sixteenth of a beat)
   *
   * @readonly
   * @type {Number}
   */
  get lengthMS() {
    return this.length * (Live.barDuration / 4 / 16);
  }

  /**
   * Manually remove CueItem instance reference from memory
   *
   * @private
   * @param {Object} instance handle to CueItem instance to be freed
   */
  static deleteInstance(instance) {
    Object.keys(instance).forEach((prop) => {
      delete instance[prop];
    });
    instance = null;
  }
}

export default CueItem;
