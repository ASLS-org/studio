import ukColors from '@/views/components/uikit/colors/uikit.colors';
import Live from './live.model';
import { reactive, toRaw } from '../utils/reactivity';
import CueItemPool from './cue.item.pool.model';
import Cue from './cue.model';
import Claims from './claims';
import History from './history';
import { familyIndex } from './families';
import newUid from '../utils/uid';

/**
 * Default chase duration in bars
 *
 * @constant {Number} CHASE_DEFAULT_DURATION
 */
const CHASE_DEFAULT_DURATION = 1;
/**
 * Chase trigger styles enumeration
 *
 * @constant {Object} CHASE_TRIGGER_STYLES
 * @enum {Number}
 */
const CHASE_TRIGGER_STYLES = {
  LOOP: 0,
  ONE_SHOT: 1,
};
/**
 * Chase states enumeration
 *
 * @constant {Object} CHASE_STATES
 * @enum {Number}
 */
const CHASE_STATES = {
  STOPPED: 0,
  RUNNING: 1,
};
/**
 * Beats each Quantize option waits for, by option index (None, 1/8, 1/4, 1/2, 1/1), in 4/4
 *
 * @constant {Array<Number>} CHASE_QUANTIZE_BEATS
 */
const CHASE_QUANTIZE_BEATS = [0, 0.5, 1, 2, 4];
/**
 * Default chase data
 *
 * @constant {Object} DEFAULT_CHASE_DATA
 */
const DEFAULT_CHASE_DATA = {
  DURATION: 1,
  TRIGGER: CHASE_TRIGGER_STYLES.LOOP,
  QUANTIZE: 4,
};

/**
 * @class Chase
 * @classdesc Chases are collections of cues to be triggered over time
 */
class Chase {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Chase';
  }

  /**
   * Creates an instance of Chase.
   * @param {Object} [data={}] chase configuration object
   * @param {Number} data.id the chase's unique ID
   * @param {String} data.name the chase's name
   * @param {Number} data.gridIndex the chase's grid index TODO: Am I still using this ?
   * @param {String} data.color the chase's color string
   * @param {Number} data.duration the chase's duration in bars
   * @param {CHASE_TRIGGER_STYLES} data.trigger the chase's trigger style
   * @param {Number} [data.quantize=4] the chase's Quantize option index (see CHASE_QUANTIZE_BEATS)
   * @param {Object} data.cues the chase's cue list
   */
  constructor(data = {}) {
    History.created(this);
    this.id = data.id;
    // Permanent: never changes and is never reused, also when the chase moves to another row
    this.uid = data.uid || newUid();
    this.quantize = data.quantize ?? DEFAULT_CHASE_DATA.QUANTIZE;
    this.onEnd = () => {};
    this.name = data.name || `Chase ${this.id}`;
    this.gridIndex = data.gridIndex;
    this.color = data.color;
    this.duration = data.duration || CHASE_DEFAULT_DURATION;
    this.trigger = data.trigger || CHASE_TRIGGER_STYLES.LOOP;
    this.elapsed = 0;
    this._cues = [];
    this.state = CHASE_STATES.STOPPED;
    // this.actualDuration = 0;
    this.cues = data.cues;
    this.deltaStart = null;
    // The press that started it (claims.js): its items rank with it; the families it owns while
    // it plays (an owner token, from its begin). Playback state
    this.press = 0;
    this.owner = null;
    // Started at a position (a timeline's clip): where its first tick puts the playhead, in ms,
    // at what Live time, and whether it loops whatever its trigger style. Playback state
    this.startAt = null;
    this.startTime = null;
    this.looping = false;
  }

  /**
   * Its own colour, or null (Automatic: its section's colour once the section is named, else its
   * group's; views/utils/chase.colour.js resolves it)
   *
   * @type {?String}
   */
  set color(color) {
    if (History.on) History.record(this, 'color');
    this._color = color || null;
  }

  get color() {
    return this._color || null;
  }

  /**
   * The colour older shows saved for a chase given none: the palette's, by its row. Read as
   * Automatic on load
   *
   * @public
   * @param {Number} id its row
   * @returns {String}
   */
  static legacyColor(id) {
    const keys = Object.keys(ukColors);
    return ukColors[keys[Number(id) % keys.length]];
  }

  /**
   * Whether the chase is started but not playing yet: waiting for its Quantize, or for the
   * transport to play (its first update sets `deltaStart`). Playback state, never saved
   *
   * @readonly
   * @type {Boolean}
   */
  get waiting() {
    return !!this.state && this.deltaStart == null;
  }

  /**
   * Whether the chase plays but shows nothing: begun, an item of it playing, and cues pressed after
   * it holding every family its items play, on every fixture. Playback state, read by the UI
   *
   * @readonly
   * @type {Boolean}
   */
  get covered() {
    if (this.waiting || !this.state) return false;
    let any = false;
    const lanes = toRaw(this).cues;
    for (let i = 0; i < lanes.length; i++) {
      const claim = lanes[i].play && lanes[i].play.claim;
      if (claim && claim.alive && claim.families.some(Boolean)) {
        if (!Claims.covered(claim)) return false;
        any = true;
      }
    }
    return any;
  }

  /**
   * What covers the chase's items, per family (see `Claims.coverOf`)
   *
   * @readonly
   * @type {Array<{family: Number, cue: Object}>}
   */
  get coveredBy() {
    const found = [];
    toRaw(this).cues.forEach((lane) => {
      if (lane.play) found.push(...Claims.coverOf(lane.play.claim));
    });
    return found;
  }

  /**
   * The slots its Replace lanes reach: each lane's cue's family on each of its fixtures (an
   * effect's fixtures turned off aside)
   *
   * @public
   * @returns {Set<Object>}
   */
  reach() {
    const slots = new Set();
    toRaw(this).cues.forEach((lane) => {
      if (!lane.items.length) return;
      const cue = toRaw(lane.cue);
      if (cue.relative) return;
      const f = familyIndex(cue.family);
      // A scene lists its fixtures, an effect its FXFixtures (`handle`, `active`)
      (cue.fixtures || []).forEach((entry) => {
        if (!entry || entry.active === false) return;
        const fixture = toRaw(entry.handle || entry);
        const slot = fixture && fixture.slots ? fixture.slots[f] : null;
        if (slot) slots.add(slot);
      });
    });
    return slots;
  }

  /**
   * Takes the families its Replace lanes play on the fixtures they reach, for as long as it plays
   * (`Claims.own`): a chase pressed later holds them between its steps too, and an earlier one
   * never shows through
   *
   * @public
   */
  own() {
    const raw = toRaw(this);
    const families = [false, false, false, false];
    let stage = null;
    raw.cues.forEach((lane) => {
      if (!lane.items.length) return;
      const cue = toRaw(lane.cue);
      stage = stage || cue.stage;
      if (!cue.relative) families[familyIndex(cue.family)] = true;
    });
    Claims.release(raw.owner);
    raw.owner = stage && families.some(Boolean)
      ? Claims.own(stage, families, raw.press, raw, this.reach()) : null;
  }

  /**
   * Chase duration in bars
   *
   * @type {Number}
   */
  set duration(duration) {
    if (History.on) History.record(this, 'duration');
    this._duration = duration != null ? duration : DEFAULT_CHASE_DATA.DURATION;
  }

  get duration() {
    return this._duration || DEFAULT_CHASE_DATA.DURATION;
  }

  /**
   * Chase trigger type
   *
   * @type {Number}
   */
  set trigger(trigger) {
    if (History.on) History.record(this, 'trigger');
    this._trigger = trigger != null ? trigger : DEFAULT_CHASE_DATA.TRIGGER;
  }

  get trigger() {
    return this._trigger || DEFAULT_CHASE_DATA.TRIGGER;
  }

  /**
   * Chase name
   *
   * @type {String}
   */
  set name(name) {
    if (History.on) History.record(this, 'name');
    this._name = name;
  }

  get name() {
    return this._name;
  }

  /**
   * The chase's Quantize, an option index (see CHASE_QUANTIZE_BEATS)
   *
   * @type {Number}
   */
  set quantize(quantize) {
    if (History.on) History.record(this, 'quantize');
    this._quantize = quantize;
  }

  get quantize() {
    return this._quantize;
  }

  /**
   * Chase cue list
   *
   * @type {Object}
   */
  set cues(cues) {
    if (cues != null) {
      cues.forEach((cue) => this.addCue(cue));
    } else {
      this._cues = [];
    }
  }

  get cues() {
    return this._cues || [];
  }

  get actualDuration() {
    return Math.ceil(
      Math.max(
        ...this.cues.map((cue) => cue.duration),
        (this.duration + 2) * this.barSubDiv,
      ) / this.barSubDiv,
    );
  }

  /**
   * Chase tick duration in milliseconds
   *
   * @readonly
   * @type {Number}
   */
  get tickDuration() {
    return this.barLength / this.barSubDiv;
  }

  /**
   * Chase bar length in Live time (ms at the reference tempo)
   *
   * @readonly
   * @type {Number}
   */
  // eslint-disable-next-line class-methods-use-this
  get barLength() {
    return Live.barDuration;
  }

  /**
   * Chase duration in milliseconds
   *
   * @readonly
   * @type {Number}
   */
  get durationMSec() {
    return this.barLength * this.duration;
  }

  /**
   * Chase ellapsed percentage
   *
   * @readonly
   * @type {Number}
   */
  get elapsedPerc() {
    return parseFloat(this.elapsed / this.durationMSec);
  }

  /**
   * Chase bar subdivision
   *
   * @todo set this as a constant ?
   * @readonly
   * @type {Number}
   */
  // eslint-disable-next-line class-methods-use-this
  get barSubDiv() {
    return 64; // Math.ceil(128 / this.duration)
  }

  /**
   * Chase's exportable show data chunk
   *
   * @readonly
   * @type {Object}
   */
  get showData() {
    return {
      id: this.id,
      uid: this.uid,
      name: this.name,
      color: this.color,
      duration: this.duration,
      trigger: this.trigger,
      quantize: this.quantize,
      cues: this.cues.map((c) => c.showData),
    };
  }

  /**
   * Cues chase on/off
   *
   * @public
   * @param {Boolean} state chase's cueing state
   * @param {Function} [onReadyCallback] called when the chase actually starts (after its Quantize)
   * @param {Number} [press] the press starting it (a Master row's, shared by its chases); a new
   *   one when missing. Taken now, not when its Quantize comes: the chase ranks from its press
   * @param {Object} [options]
   * @param {?Number} [options.at=null] starts at once (no Quantize) with its playhead this many
   *   ms in: each lane plays the item under it from its time there (a timeline's clip)
   * @param {Boolean} [options.loop=false] loops whatever its trigger style (a clip longer than
   *   the chase)
   * @param {?Number} [options.time=null] the Live time `at` was worked out for (now by default):
   *   the chase keeps to it, also when its first tick comes later
   */
  cue(state, onReadyCallback = () => {}, press = null, {
    at = null, loop = false, time = null,
  } = {}) {
    this.state = state;
    if (state) {
      toRaw(this).press = press ?? Claims.press();
      this.elapsed = 0;
      this.deltaStart = null;
      // Playback runs on the raw chase (see Cue.cue)
      const raw = toRaw(this);
      raw.startAt = at;
      raw.startTime = at == null ? null : (time ?? Live.time);
      raw.looping = loop;
      const beats = at == null ? (CHASE_QUANTIZE_BEATS[this.quantize] ?? 0) : 0;
      // Begun (its Quantize come): it owns its families, then its group hands over
      this.animationId = Live.add(raw.update.bind(raw), beats, 60, () => {
        raw.own();
        onReadyCallback();
      });
    } else if (this.animationId != null) {
      const raw = toRaw(this);
      this.elapsed = 0;
      // Stopped (by hand or at a One Shot's end): its items hand their families back, its
      // ownership goes; the cues' own plays by hand go on
      raw.cues.forEach((lane) => { if (lane.play) lane.cue.releaseItem(lane.play); });
      Claims.release(raw.owner);
      raw.owner = null;
      Live.remove(this.animationId);
      this.onEnd();
      this.animationId = null;
      this.deltaStart = null;
      raw.startAt = null;
      raw.startTime = null;
      raw.looping = false;
    }
  }

  /**
   * Moves the playhead of a playing chase to a position: the next tick plays each lane's item
   * under it from its time there, and ends the items left (a timeline's playhead moved)
   *
   * @public
   * @param {Number} at position in the chase, in ms
   * @param {Number} [time] the Live time that position is for (now by default)
   */
  seek(at, time = Live.time) {
    const raw = toRaw(this);
    if (!raw.state) return;
    if (raw.deltaStart == null) {
      raw.startAt = at;
      raw.startTime = time;
    } else raw.deltaStart = time - at;
  }

  /**
   * Whether the chase starts again at its end: a Loop chase, or one started to loop (a clip
   * longer than it)
   *
   * @readonly
   * @type {Boolean}
   */
  get loops() {
    return this.looping || this.trigger === CHASE_TRIGGER_STYLES.LOOP;
  }

  /**
   * Whether a chase item runs on into the next loop: a Loop chase, the item reaching the chase's
   * end, and its cue holding an item at bar 0 (they play as one across the loop)
   *
   * @public
   * @param {Object} cueItemPool the cue's lane (`items`)
   * @param {CueItem} item one of its items
   * @returns {Boolean}
   */
  runsOn(cueItemPool, item) {
    if (!this.loops) return false;
    if (item.tick + item.length < this.duration * this.barSubDiv) return false;
    const { items } = cueItemPool;
    for (let i = 0; i < items.length; i++) if (items[i].tick === 0) return true;
    return false;
  }

  /**
   * Whether a chase item continues the previous loop: a Loop chase, the item at bar 0, and its cue
   * holding an item that reaches the chase's end (they play as one across the loop)
   *
   * @public
   * @param {Object} cueItemPool the cue's lane (`items`)
   * @param {CueItem} item one of its items
   * @returns {Boolean}
   */
  continues(cueItemPool, item) {
    if (!this.loops || item.tick !== 0) return false;
    const end = this.duration * this.barSubDiv;
    const { items } = cueItemPool;
    for (let i = 0; i < items.length; i++) if (items[i].tick + items[i].length >= end) return true;
    return false;
  }

  /**
   * Updates chase's cues individually using provided time in milliseconds
   *
   * @public
   * @param {Number} time Live animation time in milliseconds
   */
  update(time) {
    if (this.deltaStart == null) {
      // Started at a position: the playhead begins there
      this.deltaStart = (this.startTime ?? time) - (this.startAt ?? 0);
      this.startAt = null;
      this.startTime = null;
    }
    let t = time - this.deltaStart;
    this.elapsed = Math.min(Math.max(t, 0), this.durationMSec);

    if (t >= this.durationMSec) {
      switch (this.looping ? CHASE_TRIGGER_STYLES.LOOP : this.trigger) {
        case CHASE_TRIGGER_STYLES.LOOP:
          // The next loop plays from this tick: items at bar 0 start (or run on) now
          this.deltaStart = time;
          t = 0;
          this.elapsed = 0;
          break;
        case CHASE_TRIGGER_STYLES.ONE_SHOT:
          // The items still playing reach their end (their Fade Out done) before the chase stops
          this.cues.forEach((lane) => { if (lane.play) lane.cue.endItem(lane.play); });
          this.cue(false);
          return;
        default: break;
      }
    }
    // Each cue plays the item under the playhead (its fades within the item); leaving its item
    // plays the item's end once
    const { cues } = this;
    for (let i = 0; i < cues.length; i++) {
      const cueItemPool = cues[i];
      const { cue, items } = cueItemPool;
      // Each lane plays its cue apart (a cue in two chases plays twice); made once, kept raw
      if (!cueItemPool.play) cueItemPool.play = Cue.newPlay(this);
      const { play } = cueItemPool;
      let active = false;
      for (let j = 0; j < items.length; j++) {
        const item = items[j];
        const start = item.tick * this.tickDuration;
        if (t >= start && t < (item.tick + item.length) * this.tickDuration) {
          item.update(
            t - start,
            this.continues(cueItemPool, item),
            this.runsOn(cueItemPool, item),
            play,
          );
          active = true;
          break;
        }
      }
      if (!active && play.active) cue.endItem(play);
    }
  }

  /**
   * Add a fixture to the chase
   *
   * @public
   * @param {Object} fixture
   */
  addFixture(fixture) {
    this.fixtures.push(fixture);
  }

  /**
   * Add a cue to the chase's cuepool
   *
   * @public
   * @param {Object} cue
   */
  addCue(data) {
    if (data instanceof Cue) {
      data = {
        cue: data,
      };
    }
    let cueItemPool = this.cues.find((pool) => pool.cue.id === data.cue.id);
    if (!cueItemPool) {
      cueItemPool = new CueItemPool(data);
      const lane = cueItemPool;
      const index = this.cues.length;
      History.change(
        () => reactive(this).removeLane(lane),
        () => reactive(this).insertLane(lane, index),
        () => this.cues.push(lane),
      );
    }
  }

  /**
   * Remove a cue from the chase's cuepool
   *
   * @public
   * @param {Object} cueItemData handle to cue to be removed
   */
  deleteCue(cueItemData) {
    const cueItemPoolIndex = this.cues.findIndex(
      (cueItemPool) => cueItemPool.cue.id === cueItemData.id,
    );
    if (cueItemPoolIndex < 0) return;
    // The lane is taken out whole (its items kept), so Undo puts it back as it was
    const lane = this.cues[cueItemPoolIndex];
    History.change(
      () => reactive(this).insertLane(lane, cueItemPoolIndex),
      () => reactive(this).removeLane(lane),
      () => this.cues.splice(cueItemPoolIndex, 1),
    );
  }

  /**
   * Puts a cue's lane back at an index (Undo)
   *
   * @public
   * @param {Object} lane CueItemPool
   * @param {Number} index
   */
  insertLane(lane, index) {
    this.cues.splice(Math.min(index, this.cues.length), 0, lane);
  }

  /**
   * Takes a cue's lane out (Undo)
   *
   * @public
   * @param {Object} lane CueItemPool
   */
  removeLane(lane) {
    const index = this.cues.findIndex((pool) => toRaw(pool) === toRaw(lane));
    if (index > -1) this.cues.splice(index, 1);
  }
}

export default Chase;
