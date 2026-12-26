import Worker from '@/worker?worker';
import Claims from './claims';

/**
 * Live states enumeration
 *
 * @constant {Object} LIVE_STATES
 * @enum {Number}
 */
export const LIVE_STATES = {
  IDLE: 0,
  PLAYING: 1,
  PAUSED: 2,
};
/**
 * Live animation methods enumeration
 *
 * @constant {Object} LIVE_STATES
 * @enum {Number}
 */
const ANIMATION_METHODS = {
  RAF: 0,
  WW: 1,
};

/**
 * TAP BPM precision
 *
 * @constant {Number} TAP_PRECISION
 */
const TAP_PRECISION = 5;
/**
 * Default BPM value
 *
 * @constant {Number} DEFAULT_LIVE_BPM
 */
const DEFAULT_LIVE_BPM = 120;
/**
 * The tempo Live time is measured at: a beat of Live time lasts 500 ms whatever the BPM, and the
 * clock runs faster or slower with the tempo
 *
 * @constant {Number} REFERENCE_BPM
 */
export const REFERENCE_BPM = 120;

const taps = [];

/**
 * @class Animation
 * @classdesc Animations are pooled into Live instance and fed time data over each cycle
 */
class Animation {
  /**
   * Creates an instance of Animation.
   *
   * @param {Function} updateFunction handle to the update function
   * @param {Number} id Animation unique ID
   */
  constructor(updateFunction, id, fps = 60) {
    this.id = id;
    this.quantizedEventPool = [];
    this._updateFunction = updateFunction;
    this.fps = fps;
    this._fpsInterval = 1000 / this.fps;
    this.then = Date.now();
    this.startTime = this.then;
  }

  /**
   * Forward call and time to update function
   *
   * @public
   * @param {Number} t time value in milliseconds
   */
  update(t) {
    const now = Date.now();
    this.elapsed = now - this.then;
    // if enough time has elapsed, draw the next frame

    if (this.elapsed > this._fpsInterval) {
      this.then = now - (this.elapsed % this._fpsInterval);
      this._updateFunction(t);
    }
  }
}

/**
 * @class Live
 * @classdesc Live singletons is in charge of managing the app's time-based animations.
 */
class Live {
  constructor() {
    // eslint-disable-next-line no-use-before-define
    if (!liveInstance) {
      this.time = 0;
      // Live time played so far (the shown `time` reads 0 while stopped, then goes on from here)
      this.clock = 0;
      this.tick = 0;
      this.realTime = null;
      // Where real time comes from: performance.now, or the audio clock while music leads
      this.clockSource = null;
      this.bpm = DEFAULT_LIVE_BPM;
      this.animations = [];
      this.frameCallbacks = [];
      this.frameCallbackId = 0;
      this.rafID = null;
      this.state = LIVE_STATES.PLAYING;
      this.w = new Worker();
      this.animationMethod = ANIMATION_METHODS.WW;
      // eslint-disable-next-line no-use-before-define
      liveInstance = this;
    }
    // eslint-disable-next-line no-use-before-define
    return liveInstance;
  }

  /**
   * Animation loop state
   *
   * @type {number}
   */
  set state(state) {
    switch (state) {
      case LIVE_STATES.IDLE:
        this.time = 0;
        this.tick = 0;
        this._state = LIVE_STATES.IDLE;
        break;
      case LIVE_STATES.PLAYING:
        this._state = LIVE_STATES.PLAYING;
        break;
      case LIVE_STATES.PAUSED:
        this._state = LIVE_STATES.PAUSED;
        break;
      default: break;
    }
  }

  get state() {
    return this._state;
  }

  /**
   * Preffered animation method.
   *
   * Choices include RAF (Request Animation Frame) or
   * WW (Web Workers). While RAF stops working on visibility loss, it seems
   * to be performing better than the WW method. This could however be a matter
   * of me not implementing a debouncing method.
   *
   * @type {number}
   */
  set animationMethod(method) {
    this._animationMethod = method;
    switch (this.animationMethod) {
      case ANIMATION_METHODS.WW:
        this.w.onmessage = () => {
          this.update();
        };
        break;
      case ANIMATION_METHODS.RAF:
        this.w.onmessage = () => {};
        this.update();
        break;
      default: break;
    }
  }

  get animationMethod() {
    return this._animationMethod;
  }

  /**
   * A beat in Live time (ms at `REFERENCE_BPM`): fixed, since Live time runs with the tempo.
   * Never real time: seconds on screen come from the BPM itself
   *
   * @readonly
   * @type {number}
   */
  // eslint-disable-next-line class-methods-use-this
  get beatDuration() {
    return 60000 / REFERENCE_BPM;
  }

  /**
   * A bar in Live time (four beats)
   *
   * @readonly
   * @type {number}
   */
  get barDuration() {
    return this.beatDuration * 4;
  }

  /**
   * Implementation of tap tempo. Sets Beats Per Minute
   * by averaging time difference between two or more calls.
   *
   * @public
   * @return {Number} bpm value following latest tap
   * @todo Implement a more precise algorithm
   */
  tapTempo() {
    const ticks = [];
    taps.push(Date.now());
    if (taps.length >= 4) {
      for (let i = 1; i < taps.length; i++) {
        const tickValue = ((60 / (taps[i] / 1000 - taps[i - 1] / 1000)) * 100) / 100;
        ticks.push(Math.round(tickValue));
      }
    }
    if (taps.length >= 8) {
      taps.shift();
    }
    if (ticks.length >= 2) {
      let n = 0;
      for (let i = ticks.length - 1; i >= 0; i--) {
        n += ticks[i];
        if (ticks.length - i >= TAP_PRECISION) break;
      }
      this.bpm = n / TAP_PRECISION;
    }
    return this.bpm;
  }

  /**
   * Updates pooled animations over time
   *
   * @public
   */
  update() {
    // Set while the tick runs: the undo history warns (dev) when a saved field is written then
    this.ticking = true;
    // Live time runs with the tempo: a tempo change only changes its speed, so what plays (in
    // bars) goes on from where it is
    const now = this.clockSource ? this.clockSource() : performance.now();
    const dt = this.realTime === null ? 0 : now - this.realTime;
    this.realTime = now;
    if (this.state === LIVE_STATES.PLAYING) {
      this.clock += (dt * this.bpm) / REFERENCE_BPM;
      this.time = this.clock;
      this.animations.forEach((animation) => {
        animation.update(this.time);
      });
      this.tick = ((this.time / this.beatDuration) % 4);
    }
    // Merge: the slots cues hold are written once the tick's cues ran
    Claims.settle();
    // Frame phase: runs on every tick, after the animations and whatever the play state
    for (let i = 0; i < this.frameCallbacks.length; i++) {
      this.frameCallbacks[i].fn(this.time);
    }
    this.processing = false;
    this.ticking = false;
    if (this.animationMethod === ANIMATION_METHODS.RAF) {
      this.rafID = requestAnimationFrame(this.update.bind(this));
    }
  }

  /**
   * Takes real time from another clock (the audio clock while the timeline plays music), or back
   * from `performance.now` with none; the next tick counts from the switch, so nothing jumps
   *
   * @public
   * @param {?Function} source gives the time in ms
   */
  useClock(source) {
    this.clockSource = source || null;
    this.realTime = this.clockSource ? this.clockSource() : performance.now();
  }

  /**
   * Adds an animation into the animation pool.
   *
   * @public
   * @param {Function} updateFunction handle to update function
   * @param {number} [quantize=0] Animation quantization in beats (fractions allowed): the
   *   animation starts on the next multiple of `quantize` beats of Live time. 0 starts at once.
   * @param {number} [fps=60] Animation frame rate
   * @param {Function} [quantizeReadyCallback] called when the animation actually starts
   * @return {Number} Animation ID
   */
  add(updateFunction, quantize = 0, fps = 60, quantizeReadyCallback = () => {}) {
    if (quantize > 0) {
      const animationId = this.genAnimationId();
      let first = null;
      const animation = new Animation(((t) => {
        const step = quantize * this.beatDuration;
        const boundary = Math.floor(t / step);
        // Starts when Live time enters another quantize interval: the next boundary, or any jump
        // (transport stopped or reset), so a waiting animation never stays stuck
        if (first === null) {
          first = boundary;
        } else if (boundary !== first) {
          animation._updateFunction = updateFunction;
          quantizeReadyCallback();
          updateFunction(t);
        }
      }), animationId);
      this.animations.push(animation);
      return animationId;
    }
    quantizeReadyCallback();
    const animation = new Animation(updateFunction, this.genAnimationId(), fps);
    this.animations.push(animation);
    return animation.id;
  }

  /**
   * Removes an animation from the animation pool.
   *
   * @public
   * @param {Number} animationId Animation ID
   */
  remove(animationId) {
    const animationIndex = this.animations.findIndex((item) => item.id === Number(animationId));
    if (animationIndex > -1) {
      this.animations.splice(animationIndex, 1);
    } else {
      throw new Error('Could not find animation in animation pool');
    }
  }

  /**
   * Registers a frame callback. Frame callbacks run on every tick after the animations,
   * whether the show is playing, paused or stopped (packing universes, sending output).
   *
   * @public
   * @param {Function} fn callback receiving the current Live time in milliseconds
   * @returns {Number} Frame callback ID, to be passed to offFrame()
   */
  onFrame(fn) {
    const id = this.frameCallbackId++;
    this.frameCallbacks.push({ id, fn });
    return id;
  }

  /**
   * Removes a frame callback
   *
   * @public
   * @param {Number} id Frame callback ID returned by onFrame()
   */
  offFrame(id) {
    const index = this.frameCallbacks.findIndex((callback) => callback.id === id);
    if (index > -1) {
      this.frameCallbacks.splice(index, 1);
    }
  }

  /**
   * Stop and reset animation loop
   *
   * @public
   * @todo Maybe clear animation pool ?
   */
  stop() {
    this.state = LIVE_STATES.IDLE;
    this.time = 0;
    this.tick = 0;
  }

  /**
   * Sets animation loop state to playing
   *
   * @public
   */
  play() {
    this.state = LIVE_STATES.PLAYING;
  }

  /**
   * Sets animation loop state to paused
   *
   * @public
   */
  pause() {
    this.state = LIVE_STATES.PAUSED;
  }

  /**
   * Generates animation unique ID
   *
   * @public
   * @returns {Number} The animation's unique ID
   */
  genAnimationId() {
    return this.animations.reduce(
      (prev, current) => (
        (prev && prev.id > current.id)
          ? prev.id
          : current.id
      ),
      -1,
    ) + 1;
  }
}

// eslint-disable-next-line vars-on-top, no-var, import/no-mutable-exports
var liveInstance = new Live();
export default liveInstance;
