import Fade from './fade.model';
import History from './history';
import { MIN_CLIP_LENGTH, bars } from './timeline.grid';

/** The field of view a shot can have (°, vertical) */
export const FOV_RANGE = [20, 90];
const DEFAULT_FOV = 50;

/** A move's ease at first: Ease in-out, among the fades' presets (models/DMX/fade.model.js) */
const DEFAULT_EASE = 5;

/** What the camera does while a shot holds (saved: append, never rename) */
export const SHOT_DRIFTS = {
  STILL: 'still', PUSH: 'push', PULL: 'pull', LEFT: 'left', RIGHT: 'right',
};

/** The part of a shot a drift takes to start, and to stop, beside a move */
const DRIFT_RAMP = 0.2;
/** Shots closer than this touch (bars) */
const TOUCH = 1e-6;

/** Whether a drift turns around the point looked at (its amount in degrees, else in %) */
export const orbits = (drift) => drift === SHOT_DRIFTS.LEFT || drift === SHOT_DRIFTS.RIGHT;

/** The most a drift can do: 90° around, or 50 % of the distance */
export const driftMost = (drift) => (orbits(drift) ? 90 : 50);

/** A point of a view, `[x, y, z]` in metres to the centimetre */
const point = (list, otherwise) => (Array.isArray(list) && list.length === 3
  && list.every((v) => Number.isFinite(v)) ? list.map((v) => Math.round(v * 100) / 100)
  : [...otherwise]);

/**
 * How far a drift is along a shot: at a steady speed, reached and left gently on the sides that
 * aren't cuts
 *
 * @param {Number} t how far into the shot, 0 to 1
 * @param {Boolean} cutIn whether it starts on a cut
 * @param {Boolean} cutOut whether it ends on a cut
 * @returns {Number} 0 to 1
 */
export function driftAlong(t, cutIn, cutOut) {
  const speed = 1 / (1 - (DRIFT_RAMP / 2) * ((cutIn ? 0 : 1) + (cutOut ? 0 : 1)));
  let done = t;
  if (!cutIn) done = t < DRIFT_RAMP ? (t * t) / (2 * DRIFT_RAMP) : t - DRIFT_RAMP / 2;
  const late = t - (1 - DRIFT_RAMP);
  if (!cutOut && late > 0) done -= (late * late) / (2 * DRIFT_RAMP);
  return Math.min(1, Math.max(0, done * speed));
}

/**
 * @class CameraShot
 * @classdesc A shot of the timeline's camera lane: a view of the stage held from its start to its
 * end, in bars, drifting or still. The space before it is the camera's move into it
 */
export class CameraShot {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Shot';
  }

  /**
   * Creates a shot
   *
   * @param {Object} data
   * @param {Number} data.id unique in its timeline (clips included)
   * @param {String} data.name
   * @param {Number} data.start in bars from the timeline's start
   * @param {Number} data.length in bars
   * @param {Object} data.view `{ position, target, fov }`: metres, degrees
   * @param {Object} [data.ease] how the camera moves into it: a fade's curve, as a scene's
   *   (`{ type, controlPoints }`)
   * @param {String} [data.drift] what it does while it holds (`SHOT_DRIFTS`)
   * @param {Number} [data.amount=10] how far the drift goes: % of the distance, or degrees
   */
  constructor(data = {}) {
    History.created(this);
    this.id = data.id;
    this.name = data.name;
    this.start = data.start;
    this.length = data.length;
    this.view = data.view;
    // Its curve records its own edits, as a scene's fade
    this.ease = new Fade({ type: DEFAULT_EASE, ...data.ease });
    this.drift = data.drift;
    this.amount = data.amount ?? 10;
  }

  /**
   * Its name
   *
   * @type {String}
   */
  set name(value) {
    if (History.on) History.record(this, 'name');
    this._name = String(value ?? '').trim() || 'Shot';
  }

  get name() {
    return this._name;
  }

  /**
   * Start in bars from the timeline's start
   *
   * @type {Number}
   */
  set start(value) {
    if (History.on) History.record(this, 'start');
    this._start = bars(value);
  }

  get start() {
    return this._start;
  }

  /**
   * Length in bars
   *
   * @type {Number}
   */
  set length(value) {
    if (History.on) History.record(this, 'length');
    this._length = bars(value, MIN_CLIP_LENGTH);
  }

  get length() {
    return this._length;
  }

  /**
   * End in bars from the timeline's start
   *
   * @readonly
   * @type {Number}
   */
  get end() {
    return this.start + this.length;
  }

  /**
   * The view it holds (its first one, when it drifts): `{ position, target, fov }`, replaced
   * whole, never edited in place
   *
   * @type {{position: Array<Number>, target: Array<Number>, fov: Number}}
   */
  set view(value) {
    if (History.on) History.record(this, 'view');
    const { position, target, fov } = value || {};
    const [low, high] = FOV_RANGE;
    this._view = {
      position: point(position, [0, -25, 10]),
      target: point(target, [0, 0, 0]),
      fov: Math.min(high, Math.max(low, Math.round(Number(fov) || DEFAULT_FOV))),
    };
  }

  get view() {
    return this._view;
  }

  /**
   * What the camera does while it holds (`SHOT_DRIFTS`)
   *
   * @type {String}
   */
  set drift(value) {
    if (History.on) History.record(this, 'drift');
    this._drift = Object.values(SHOT_DRIFTS).includes(value)
      ? value : SHOT_DRIFTS.STILL;
  }

  get drift() {
    return this._drift;
  }

  /**
   * How far its drift goes by its end: % of the distance to the point looked at, or degrees
   * around it (`reach` is what plays)
   *
   * @type {Number}
   */
  set amount(value) {
    if (History.on) History.record(this, 'amount');
    this._amount = Math.min(90, Math.max(0, Math.round(Number(value) || 0)));
  }

  get amount() {
    return this._amount;
  }

  /**
   * Its amount within what its drift allows (0 when still)
   *
   * @readonly
   * @type {Number}
   */
  get reach() {
    return this.drift === SHOT_DRIFTS.STILL ? 0 : Math.min(driftMost(this.drift), this.amount);
  }

  /**
   * What the show saves
   *
   * @type {Object}
   */
  get showData() {
    const { position, target, fov } = this.view;
    return {
      id: this.id,
      name: this.name,
      start: this.start,
      length: this.length,
      view: { position: [...position], target: [...target], fov },
      ease: this.ease.showData,
      drift: this.drift,
      amount: this.amount,
    };
  }
}

/**
 * What the camera does at a position: which shot it holds or leaves (`from`, its drift
 * `fromDrift` of the way) and, on a move, the one it goes to (`to`, `t` of the way
 * along its ease, beyond 1 when it overshoots).
 * Before the first shot it holds its first view, after the last its last. No allocation (called
 * each frame)
 *
 * @param {Array<CameraShot>} shots in any order, never overlapping
 * @param {Number} position in bars
 * @param {{from: ?CameraShot, to: ?CameraShot, t: Number, fromDrift: Number}} out filled
 * @returns {Boolean} false with no shots
 */
export function cameraAt(shots, position, out) {
  let from = null;
  let next = null;
  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    if (shot.start <= position) {
      if (!from || shot.start > from.start) from = shot;
    } else if (!next || shot.start < next.start) next = shot;
  }
  out.to = null;
  out.t = 0;
  out.fromDrift = 0;
  out.from = from || next;
  if (!out.from) return false;
  if (!from) return true;
  if (position < from.end) {
    let cutIn = false;
    for (let i = 0; i < shots.length; i++) {
      if (Math.abs(shots[i].end - from.start) < TOUCH) cutIn = true;
    }
    const cutOut = !!next && next.start - from.end < TOUCH;
    out.fromDrift = driftAlong((position - from.start) / from.length, cutIn, cutOut);
    return true;
  }
  out.fromDrift = 1;
  if (next) {
    out.to = next;
    out.t = next.ease.getValue(position - from.end, next.start - from.end);
  }
  return true;
}
