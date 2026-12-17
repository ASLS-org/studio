/**
 * The Fade master's steps, in order: a name as the console shows it, and the fade time in bars
 * (`null`: the cue's own fades)
 *
 * @constant {Array<{name: String, bars: ?Number}>} FADE_STEPS
 */
export const FADE_STEPS = Object.freeze([
  { name: 'Cue', bars: null },
  { name: '0', bars: 0 },
  { name: '¼ bar', bars: 0.25 },
  { name: '½ bar', bars: 0.5 },
  { name: '1 bar', bars: 1 },
  { name: '2 bars', bars: 2 },
  { name: '4 bars', bars: 4 },
]);

/**
 * Live timing: the Fade master and Snap, which time the cues played by hand (console, cue pool,
 * any target). Read when a hand play starts or is let go, never per tick; runtime only (never
 * saved, never an undo step). Chase items keep their programmed fades
 *
 * @namespace Timing
 */
const Timing = {
  /**
   * The Fade master's step, an index into `FADE_STEPS` (0: Cue)
   *
   * @type {Number}
   */
  step: 0,

  /**
   * Whether Snap is held: the master acts as 0 whatever its step
   *
   * @type {Boolean}
   */
  snap: false,

  /**
   * The fade time a hand play takes now, in bars: 0 while Snap is held, else the master's step
   * (`null` at Cue: the cue's own fades)
   *
   * @public
   * @returns {?Number}
   */
  bars() {
    if (this.snap) return 0;
    return FADE_STEPS[this.step].bars;
  },

  /**
   * Sets the master to the step nearest a value (an index, fractions allowed)
   *
   * @public
   * @param {*} value
   */
  setStep(value) {
    const step = Math.round(Number(value) || 0);
    this.step = Math.min(FADE_STEPS.length - 1, Math.max(0, step));
  },

  /**
   * A show opens with the master at Cue and Snap let go
   *
   * @public
   */
  reset() {
    this.step = 0;
    this.snap = false;
  },
};

export default Timing;
