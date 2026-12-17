import { reactive, toRaw } from '../utils/reactivity';
import Live from './live.model';

/**
 * Steps kept for Undo
 *
 * @constant {Number} MAX_STEPS
 */
export const MAX_STEPS = 200;

/**
 * Step names from the field a gesture changed first (the model's `historyName` added)
 *
 * @constant {Object} VERBS
 */
const VERBS = {
  name: (noun) => `Rename ${noun}`,
  color: (noun) => `Change ${noun} Colour`,
  position: (noun) => `Move ${noun}`,
  rotation: (noun) => `Rotate ${noun}`,
  tick: (noun) => `Move ${noun}`,
  length: (noun) => `Resize ${noun}`,
};

/**
 * A copy of a value as it was: plain objects and arrays copied (deeply), model instances and
 * other class objects kept as they are (references)
 *
 * @param {*} value
 * @returns {*}
 */
function copy(value) {
  if (Array.isArray(value)) return value.map(copy);
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, copy(v)]));
  }
  return value;
}

/**
 * Whether two recorded values are the same: equal primitives or references, or plain objects
 * and arrays with the same content
 *
 * @param {*} a
 * @param {*} b
 * @returns {Boolean}
 */
function same(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => same(a[key], b[key]));
}

/**
 * Undo and Redo of edits to what the show saves, applied in place (nothing is reloaded, nothing
 * stops playing). Recorded, never observed: the saved fields' setters call `record()` before
 * they write (it reads the field through its getter), and structural methods (pool add, delete,
 * move) call `op()` with their inverse. Both return at once while `on` is false (loading,
 * undoing, redoing), and playback never calls them (it writes runtime fields only), so recording
 * costs nothing per tick.
 *
 * Entries gather in the open step until `commit()`: the app commits at the end of each edit
 * gesture (pointer up, key up, field change), and `step(label, fn)` makes an action one named
 * step. A field changed many times in a step (a fader drag) keeps its first old value only.
 *
 * @module models/DMX/history
 */
const History = {
  /**
   * Recording: false while paused (loading) or while a step is undone or redone. Setters test
   * it before calling record()
   *
   * @type {Boolean}
   */
  on: true,

  /**
   * What the Edit menu reads: the names of the steps Undo and Redo would apply (null: none)
   *
   * @type {{undo: ?String, redo: ?String}}
   */
  state: reactive({ undo: null, redo: null }),

  /**
   * Set by the app: where an edit happens (the panel in view), stored with each step
   *
   * @type {?Function}
   */
  context: null,

  /**
   * Set by the app: called after a step is undone or redone, with that step's context
   *
   * @type {?Function}
   */
  onApply: null,

  // Steps: { entries, label, context }; entries are value entries { target, key, old, now } or
  // op entries { undo, redo }, in the order they happened
  undoStack: [],
  redoStack: [],
  open: null,
  // Objects created in the open step: their fields aren't recorded (undoing the step removes
  // them, redoing puts the same objects back as they were left)
  fresh: new Set(),
  pauses: 0,

  /**
   * Counts the steps kept, undone and redone: the show's saved data can only have changed when it
   * moved (the toolbar compares the show with its last save only then)
   *
   * @type {Number}
   */
  revision: 0,
  applying: false,
  warned: false,

  /**
   * Keeps the value a saved field has before this edit (first time in the step only). Its
   * setter calls it before writing; the value is read through the field's getter, as it will be
   * at commit, and written back through its setter on Undo
   *
   * @public
   * @param {Object} target the model (raw or reactive)
   * @param {String} key the field
   */
  record(target, key) {
    if (!this.on) return;
    const raw = toRaw(target);
    if (this.fresh.has(raw)) return;
    this.warnIfTicking(key);
    const step = this.openStep();
    let keys = step.values.get(raw);
    if (!keys) {
      keys = new Map();
      step.values.set(raw, keys);
    }
    if (keys.has(key)) return;
    const entry = {
      target: raw, key, old: copy(raw[key]), now: undefined,
    };
    keys.set(key, entry);
    step.entries.push(entry);
  },

  /**
   * Marks a model as created in this step (its constructor calls it): writes to it aren't
   * recorded until the step is committed
   *
   * @public
   * @param {Object} target
   */
  created(target) {
    if (this.on) this.fresh.add(toRaw(target));
  },

  /**
   * Keeps a structural edit with its inverse (pool add, delete, move)
   *
   * @public
   * @param {Function} undo puts it back
   * @param {Function} redo does it again
   * @param {String} [label] what it is ('Delete Cue'): a step is named after its first label
   */
  op(undo, redo, label) {
    if (!this.on) return;
    this.openStep().entries.push({ undo, redo, label });
  },

  /**
   * Runs a structural edit (a pool add or delete, a patch) as one recorded change: `undo` and
   * `redo` replay it, and nothing `fn` writes on the way is recorded (the edit's own inverse
   * covers it, so a pool method called by a larger edit isn't replayed twice). Recorded once
   * `fn` succeeded
   *
   * @public
   * @param {Function} undo takes the edit back
   * @param {Function} redo makes it again
   * @param {Function} fn the edit
   * @param {String} [label] what it is ('Delete Cue'): a step is named after its first label
   * @returns {*} what fn returns
   */
  change(undo, redo, fn, label) {
    if (!this.on) return fn();
    // Opened before the edit: the step notes where it is made while that is still there
    this.openStep();
    this.on = false;
    let result;
    try {
      result = fn();
    } finally {
      this.on = !this.pauses && !this.applying;
    }
    this.op(undo, redo, label);
    return result;
  },

  /**
   * Whether a show is loading (nothing is recorded, deleted objects can be freed)
   *
   * @type {Boolean}
   */
  get loading() {
    return this.pauses > 0;
  },

  /**
   * Closes the open step, if anything was recorded: it becomes the step Undo applies, and what
   * could be redone is dropped
   *
   * @public
   * @param {String} [label] the step's name (else named after its first change)
   * @returns {Boolean} whether a step was kept
   */
  commit(label) {
    const step = this.open;
    this.open = null;
    this.fresh.clear();
    if (!step) return false;
    // What Redo writes back: the field as the step left it. A field set to the value it had (a
    // field sending its value again on blur) is no change, and a step of no change isn't kept
    const entries = step.entries.filter((entry) => {
      if (entry.key === undefined) return true;
      entry.now = copy(reactive(entry.target)[entry.key]);
      return !same(entry.old, entry.now);
    });
    if (!entries.length) return false;
    this.undoStack.push({
      entries,
      label: label || this.describe(entries),
      context: step.context,
    });
    const extra = this.undoStack.length - MAX_STEPS;
    if (extra > 0) this.undoStack.splice(0, extra);
    this.redoStack = [];
    this.revision += 1;
    this.refresh();
    return true;
  },

  /**
   * Runs an action as one named step (what was open before is committed first)
   *
   * @public
   * @param {String} label e.g. 'Delete Cue'
   * @param {Function} fn the action (may return a promise)
   * @returns {*} what fn returns
   */
  step(label, fn) {
    this.commit();
    let result;
    try {
      result = fn();
    } catch (err) {
      this.commit(label);
      throw err;
    }
    if (result && typeof result.then === 'function') {
      return result.finally(() => this.commit(label));
    }
    this.commit(label);
    return result;
  },

  /**
   * Undoes the last step: its changes, newest first
   *
   * @public
   * @returns {Boolean} whether a step was undone
   */
  undo() {
    this.commit();
    const step = this.undoStack.pop();
    if (!step) return false;
    this.apply(() => {
      for (let i = step.entries.length - 1; i >= 0; i--) {
        const entry = step.entries[i];
        if (entry.undo) entry.undo();
        else reactive(entry.target)[entry.key] = copy(entry.old);
      }
    });
    this.redoStack.push(step);
    this.applied(step);
    return true;
  },

  /**
   * Does the last undone step again
   *
   * @public
   * @returns {Boolean} whether a step was redone
   */
  redo() {
    this.commit();
    const step = this.redoStack.pop();
    if (!step) return false;
    this.apply(() => {
      // Structural edits again in their order, then the fields as the step left them, newest
      // first: a setter that also writes another field (a fade preset sets the curve) ran
      // around that field's own record, so it is written last, as it ran
      step.entries.forEach((entry) => {
        if (entry.redo) entry.redo();
      });
      for (let i = step.entries.length - 1; i >= 0; i--) {
        const entry = step.entries[i];
        if (!entry.redo) reactive(entry.target)[entry.key] = copy(entry.now);
      }
    });
    this.undoStack.push(step);
    this.applied(step);
    return true;
  },

  /**
   * Forgets every step (another show opened)
   *
   * @public
   */
  clear() {
    this.undoStack = [];
    this.redoStack = [];
    this.open = null;
    this.fresh.clear();
    this.refresh();
  },

  /**
   * Stops recording (loading a show), until as many resume() calls
   *
   * @public
   */
  pause() {
    this.pauses += 1;
    this.on = false;
  },

  /**
   * Records again once every pause() is resumed
   *
   * @public
   */
  resume() {
    this.pauses = Math.max(0, this.pauses - 1);
    this.on = !this.pauses && !this.applying;
  },

  /**
   * The open step, opened on its first entry (where the edit happens is noted then)
   *
   * @private
   * @returns {Object}
   */
  openStep() {
    if (!this.open) {
      this.open = {
        entries: [], values: new Map(), context: this.context ? this.context() : null,
      };
    }
    return this.open;
  },

  /**
   * Runs undo or redo writes without recording them
   *
   * @private
   * @param {Function} fn
   */
  apply(fn) {
    this.applying = true;
    this.on = false;
    try {
      fn();
    } finally {
      this.applying = false;
      this.on = !this.pauses;
    }
  },

  /**
   * After a step is undone or redone: the menu, then the app (saved state, the change's panel)
   *
   * @private
   * @param {Object} step
   */
  applied(step) {
    this.revision += 1;
    this.refresh();
    if (this.onApply) this.onApply(step.context);
  },

  /**
   * Updates what the Edit menu shows
   *
   * @private
   */
  refresh() {
    const last = (stack) => (stack.length ? stack[stack.length - 1].label : null);
    this.state.undo = last(this.undoStack);
    this.state.redo = last(this.redoStack);
  },

  /**
   * A step's name: its first labelled change ("Delete Cue"), else its first field ("Rename Cue",
   * "Move Fixture", "Edit Scene")
   *
   * @private
   * @param {Array<Object>} entries the step's changes
   * @returns {String}
   */
  describe(entries) {
    const labelled = entries.find((entry) => entry.label);
    if (labelled) return labelled.label;
    const entry = entries.find((e) => e.key !== undefined);
    if (!entry) return 'Edit';
    const noun = entry.target.constructor?.historyName || '';
    if (!noun) return 'Edit';
    return VERBS[entry.key] ? VERBS[entry.key](noun) : `Edit ${noun}`;
  },

  /**
   * Dev only: a saved field written during a Live tick would be recorded from playback
   *
   * @private
   * @param {String} key
   */
  warnIfTicking(key) {
    if (!this.warned && Live.ticking && import.meta.env?.DEV) {
      this.warned = true;
      // eslint-disable-next-line no-console
      console.warn(`History: saved field "${key}" written during playback; it would be undoable`);
    }
  },
};

export default History;
