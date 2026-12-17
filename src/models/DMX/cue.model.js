import ukColors from '@/views/components/uikit/colors/uikit.colors';
import Live from './live.model';
import Fade from './fade.model';
import Claims from './claims';
import Timing from './timing';
import { FAMILY_KEYS, noFamilies } from './families';
import { markRaw, toRaw } from '../utils/reactivity';
import History from './history';
import newUid from '../utils/uid';
/**
 * Cue types enumeration
 *
 * @constant {Object} CUE_TYPES
 * @enum {Number}
 */
export const CUE_TYPES = {
  SCENE: 0,
  EFFECT: 1,
};
/**
 * Cue states enumeration
 *
 * @constant {Object} CUE_STATES
 * @enum {Number}
 */
export const CUE_STATES = {
  IDLE: 0,
  RUNNING: 1,
};
/**
 * Cue trigger styles enumeration
 *
 * @constant {Object} CUE_TRIGGER_STYLES
 * @enum {Number}
 */
export const CUE_TRIGGER_STYLES = {
  TOGGLE: 0,
  TEMPORARY: 1,
};
/**
 * Cue loop styles enumeration
 *
 * @constant {Object} CUE_LOOP_STYLES
 * @enum {Number}
 */
export const CUE_LOOP_STYLES = {
  ONE_SHOT: 0,
  LOOP: 1,
};

/**
 * Default cue data
 *
 * @constant {Object} DEFAULT_CUE_DATA
 */
const DEFAULT_CUE_DATA = {
  DURATION: 1,
  STATE: CUE_STATES.IDLE,
  TRIGGER_STYLE: CUE_TRIGGER_STYLES.TOGGLE,
  LOOP_STYLE: CUE_LOOP_STYLES.ONE_SHOT,
  RELATIVE: 0,
};

/**
 * @class Cue
 * @classdesc Cues are collections of DMX channels manipulation function bound to specific sets of
 * fixtures. They come in varying types, Currently implemented types include Scene and Effect
 * @see Scene
 * @see Effect
 */
class Cue {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Cue';
  }

  /**
   * Creates an instance of Cue.
   *
   * @param {Object} data Cue configuration object
   * @param {Number} data.id Cue ID
   * @param {Number} data.type Cue ID
   * @param {Number} data.name Cue name
   * @param {Number} data.color Cue color string
   * @param {Number} data.triggerStyle Cue trigger style
   * @param {Number} data.loopStyle Cue loop style
   * @param {Number} data.duration Cue duration
   * @param {Number} data.relative Cue startup configuration
   */
  constructor(data) {
    if (!data.isStub) {
      History.created(this);
      this.id = data.id;
      // Permanent: never changes and is never reused (a control target's address)
      this.uid = data.uid || newUid();
      this.type = data.type;
      this.name = data.name || `Cue ${this.id}`;
      this.color = data.color;
      this.state = CUE_STATES.IDLE;
      this.triggerStyle = data.triggerStyle;
      this.loopStyle = data.loopStyle;
      this.duration = data.duration;
      this.relative = data.relative;
      // How it shares the stage with other cues (claims.js): the family it is made for (it steers
      // editing; playback follows the families it drives)
      this.family = data.family;
      // Its claim on the stage when played by hand (runtime). Chase items have their own, one per
      // chase lane playing the cue (`plays`)
      this.claim = null;
      // Families one of its claims shows on stage (runtime, read through the live ticker)
      this.heldFamilies = noFamilies();
      // The family stacks of its group (runtime, set by its cue pool)
      this.stage = null;
      // Its group's master factor (CuePool), runtime
      this.output = null;
      this.animationId = null;
      this.deltaStart = null;
      this.time = 0;
      this.DMXActivity = 0;
      // Fades: curve and time in bars (0: none)
      this.fadeIn = Cue.buildFade(data.fadeIn, 0);
      this.fadeOut = Cue.buildFade(data.fadeOut, 1);
      // Playback state, never saved: time since cued, fade factor (0: nothing of the cue, 1: the
      // cue's own), the current fade's start time and where on its curve it started (0 to 1: a
      // fade reversed midway starts where its curve meets the level reached, over the time left),
      // fading out
      this.elapsed = 0;
      this.fadeFactor = 1;
      this.fadeStart = 0;
      this.fadeX0 = 0;
      this.releasing = false;
      // The hand play's fade times in bars, read from the Fade master when it starts and when
      // it is let go, for presses from the console (null: the cue's own fades)
      this.handIn = null;
      this.handOut = null;
      // Whether a held press (a flash, a Hold key) started the hand play: its release stops only
      // what it started (runtime)
      this.heldPlay = false;
      // Its progress when it last stopped (runtime): a kept cue's row shows it, frozen
      this.stopProgress = 1;
      // Chase item playback (runtime, raw): a play per chase lane playing the cue (`Cue.newPlay`,
      // kept on the lane), so two chases play it apart; its own play for direct calls; the plays
      // holding a claim or playing now
      this.itemPlay = Cue.newPlay();
      this.plays = markRaw(new Set());
    }
  }

  /**
   * Cue color
   *
   * @type {String}
   */
  set color(color) {
    if (History.on) History.record(this, 'color');
    this._color = color;
  }

  get color() {
    return this._color || ukColors[Object.keys(ukColors)[this.id % Object.keys(ukColors).length]];
  }

  /**
   * Cue name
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

  set state(state) {
    this._state = state !== null ? state : DEFAULT_CUE_DATA.STATE;
  }

  get state() {
    return this._state || DEFAULT_CUE_DATA.STATE;
  }

  /**
   * Cue trigger style
   *
   * @type {Number}
   */
  set triggerStyle(triggerStyle) {
    if (History.on) History.record(this, 'triggerStyle');
    this._triggerStyle = triggerStyle != null ? triggerStyle : DEFAULT_CUE_DATA.TRIGGER_STYLE;
  }

  get triggerStyle() {
    return this._triggerStyle || DEFAULT_CUE_DATA.TRIGGER_STYLE;
  }

  /**
   * Cue loop style
   *
   * @type {Number}
   */
  set loopStyle(loopStyle) {
    if (History.on) History.record(this, 'loopStyle');
    this._loopStyle = loopStyle != null ? loopStyle : DEFAULT_CUE_DATA.LOOP_STYLE;
  }

  get loopStyle() {
    return this._loopStyle || DEFAULT_CUE_DATA.LOOP_STYLE;
  }

  /**
   * Cue duration in bars
   *
   * @type {Number}
   */
  set duration(duration) {
    if (History.on) History.record(this, 'duration');
    this._duration = duration != null ? duration : DEFAULT_CUE_DATA.DURATION;
  }

  get duration() {
    return this._duration || DEFAULT_CUE_DATA.DURATION;
  }

  /**
   * Cue start configuration
   *
   * @type {Boolean}
   */
  set relative(relative) {
    if (History.on) History.record(this, 'relative');
    this._relative = relative != null ? relative : DEFAULT_CUE_DATA.RELATIVE;
  }

  get relative() {
    return this._relative || DEFAULT_CUE_DATA.RELATIVE;
  }

  get durationMS() {
    return this.duration * Live.barDuration;
  }

  /**
   * The family the cue sets: a family key (see families.js), its cue pool column. It steers the
   * editors; playback follows the families the cue drives (usedFamilies). Unknown keys (an older
   * Look before it is split on load) read as Intensity
   *
   * @type {String}
   */
  set family(family) {
    if (History.on) History.record(this, 'family');
    this._family = family;
  }

  get family() {
    return FAMILY_KEYS.includes(this._family) ? this._family : FAMILY_KEYS[0];
  }

  /**
   * The families the cue drives, from its content (one boolean per family index)
   *
   * @readonly
   * @type {Array<Boolean>}
   */
  // eslint-disable-next-line class-methods-use-this
  get usedFamilies() {
    return noFamilies();
  }

  /**
   * Whether the cue is on stage through a chase item that ended without a Fade Out (it keeps its
   * families until a cue takes them, the chase stops or its tile is clicked). Playback state:
   * read it through the live ticker
   *
   * @readonly
   * @type {Boolean}
   */
  get holdsItem() {
    return [...toRaw(this).plays].some((play) => play.claim && play.claim.alive && !play.active);
  }

  /**
   * Whether a running chase plays one of the cue's items now (not one a Replace cue cut).
   * Playback state: read it through the live ticker
   *
   * @readonly
   * @type {Boolean}
   */
  get chaseActive() {
    return [...toRaw(this).plays].some((play) => play.active && !play.cut);
  }

  /**
   * Its claims on the stage: the play by hand, then each chase item's (raw tokens)
   *
   * @readonly
   * @type {Array<Object>}
   */
  get claims() {
    const raw = toRaw(this);
    const list = raw.claim ? [raw.claim] : [];
    raw.plays.forEach((play) => { if (play.claim) list.push(play.claim); });
    return list;
  }

  /**
   * The claim of its latest chase item still on stage, or null (for callers that knew one chase
   * per cue)
   *
   * @readonly
   * @type {?Object}
   */
  get itemClaim() {
    let found = null;
    toRaw(this).plays.forEach((play) => {
      if (play.claim && play.claim.alive) found = play.claim;
    });
    return found;
  }

  /**
   * A new chase item play (runtime, raw): its claim, whether it plays, its time and length in
   * the item, the time carried across a Loop chase's loop (one play: same claim, no fade at the
   * join), whether it is in its fade-out, whether a Replace cue cut it (off until its next item),
   * and its chase
   *
   * @public
   * @param {?Object} [chase] the chase (raw)
   * @returns {Object}
   */
  static newPlay(chase = null) {
    return markRaw({
      claim: null, active: false, time: 0, length: 0, carry: 0, out: false, cut: false, chase,
    });
  }

  /**
   * Whether the cue plays but shows nothing: what it plays (by hand or as a chase item) is held
   * everywhere by cues pressed after it. Playback state, read by the UI
   *
   * @readonly
   * @type {Boolean}
   */
  get covered() {
    const mine = this.claims.filter((t) => t.alive && t.families.some(Boolean));
    return mine.length > 0 && mine.every((t) => Claims.covered(t));
  }

  /**
   * What covers the cue, per family (see `Claims.coverOf`)
   *
   * @readonly
   * @type {Array<{family: Number, cue: Object}>}
   */
  get coveredBy() {
    return this.claims.flatMap((token) => Claims.coverOf(token));
  }

  /**
   * Whether its hand play plays but shows nothing (held everywhere by cues pressed after it); its
   * chase items aside. Playback state, read by console keys
   *
   * @readonly
   * @type {Boolean}
   */
  get handCovered() {
    const token = toRaw(this).claim;
    return !!token && token.alive && token.families.some(Boolean) && Claims.covered(token);
  }

  /**
   * What covers its hand play, per family (see `Claims.coverOf`)
   *
   * @readonly
   * @type {Array<{family: Number, cue: Object}>}
   */
  get handCoveredBy() {
    const token = toRaw(this).claim;
    return token ? Claims.coverOf(token) : [];
  }

  /**
   * Lets go of one of its claims (a Replace cue covered it entirely): the standalone play stops at
   * once, a chase item's claim is released
   *
   * @public
   * @param {Object} token the claim
   */
  letGo(token) {
    const raw = toRaw(this);
    if (token === raw.claim) {
      this.stopNow();
      return;
    }
    Claims.release(token);
    const play = [...raw.plays].find((p) => p.claim === token);
    if (play) {
      // Its item stays off until the playhead enters another of its items: taking its families
      // back at once would turn its replacer off in turn, and the two would swap every tick
      play.claim = null;
      play.cut = true;
    }
  }

  /**
   * A fade from its show data, its time (`duration`, in bars, 0 to 64) `fallback` when missing
   *
   * @public
   * @param {Object} [data] fade show data
   * @param {Number} direction FADE_DIRECTIONS value
   * @param {Number} [fallback=0] time in bars when the data has none
   * @returns {Fade}
   */
  static buildFade(data, direction, fallback = 0) {
    const fade = new Fade({ ...(data || {}), direction });
    const bars = data && data.duration != null ? data.duration : fallback;
    fade.duration = Math.min(Math.max(Number(bars) || 0, 0), 64);
    return fade;
  }

  /**
   * Whether the cue ends by itself after its duration (One Shot)
   *
   * @readonly
   * @type {Boolean}
   */
  get endsAfterDuration() {
    return this.loopStyle !== CUE_LOOP_STYLES.LOOP;
  }

  /**
   * When a cue that ends by itself ends, in ms since cued (its Duration)
   *
   * @readonly
   * @type {Number}
   */
  get endMS() {
    return this.durationMS;
  }

  /**
   * How far its play has got, 0 to 1, as its cue pool row shows it: a scene's fade (1 once faded
   * in), an effect's pass
   *
   * @readonly
   * @type {Number}
   */
  get progress() {
    if (this.type === CUE_TYPES.SCENE) return this.fadeFactor;
    return this.durationMS > 0 ? Math.min(this.time / this.durationMS, 1) : 1;
  }

  /**
   * Fade-in time in ms
   *
   * @readonly
   * @type {Number}
   */
  get fadeInMS() {
    return this.fadeIn.duration * Live.barDuration;
  }

  /**
   * Fade-out time in ms
   *
   * @readonly
   * @type {Number}
   */
  get fadeOutMS() {
    return this.fadeOut.duration * Live.barDuration;
  }

  /**
   * The hand play's fade-in time in ms: the Fade master's when it started, else the cue's own
   *
   * @readonly
   * @type {Number}
   */
  get handInMS() {
    return (this.handIn ?? this.fadeIn.duration) * Live.barDuration;
  }

  /**
   * The hand play's fade-out time in ms: the Fade master's when it was let go, else the cue's own
   *
   * @readonly
   * @type {Number}
   */
  get handOutMS() {
    return (this.handOut ?? this.fadeOut.duration) * Live.barDuration;
  }

  /**
   * How far the hand play's fade has run in time, 0 to 1 (its Fade Out while releasing, else its
   * Fade In; 1 with no fade): the console's LED, which moves from the press on whatever the curve
   *
   * @readonly
   * @type {Number}
   */
  get fadePosition() {
    const raw = toRaw(this);
    const duration = raw.releasing ? raw.handOutMS : raw.handInMS;
    if (!(duration > 0)) return 1;
    return Math.min(1, raw.fadeX0 + (raw.elapsed - raw.fadeStart) / duration);
  }

  /**
   * Fade-in and fade-out times within a chase item, shrunk in proportion when they don't fit it.
   * An edge where the item continues across a Loop chase's loop has no fade
   *
   * @public
   * @param {Number} lengthMS item length in ms
   * @param {Boolean} [noIn=false] the item continues the previous loop's item: no Fade In
   * @param {Boolean} [noOut=false] the item continues into the next loop: no Fade Out
   * @returns {{fadeIn: Number, fadeOut: Number}} times in ms
   */
  itemFades(lengthMS, noIn = false, noOut = false) {
    const fadeIn = noIn ? 0 : this.fadeInMS;
    const fadeOut = noOut ? 0 : this.fadeOutMS;
    const total = fadeIn + fadeOut;
    const k = total > lengthMS && total > 0 ? lengthMS / total : 1;
    return { fadeIn: fadeIn * k, fadeOut: fadeOut * k };
  }

  /**
   * Cue listable data
   *
   * @type {Object}
   * @readonly
   */
  get listable() {
    return {
      name: this.name,
      color: this.color,
      icon: this.type === CUE_TYPES.SCENE ? 'mixer' : 'mixer',
    };
  }

  /**
   * Cue's exportable show data chunk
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
      triggerStyle: this.triggerStyle,
      loopStyle: this.loopStyle,
      relative: this.relative,
      family: this.family,
      fadeIn: { ...this.fadeIn.showData, duration: this.fadeIn.duration },
      fadeOut: { ...this.fadeOut.showData, duration: this.fadeOut.duration },
    };
  }

  /**
   * Cues cue on/off
   *
   * @public
   * @param {Boolean} state cue's cueing state
   * @param {Object} [options]
   * @param {Boolean} [options.held=false] a hit held down (a flash, a Hold key): the cue's own
   * fades, whatever the Fade master and Snap
   * @param {Boolean} [options.timed=false] a press from the console or a target: timed by the
   * Fade master and Snap (the cue pool plays its own fades)
   */
  cue(state, { held = false, timed = false } = {}) {
    const bars = held || !timed ? null : Timing.bars();
    if (state && this.releasing) {
      // Pressed again while fading out: a new press, on top. It goes on in from the level it got
      // down to, over the rest of its Fade In; covered by something, it fades in from the stage
      const raw = toRaw(this);
      const covered = Claims.raise(raw.claim);
      raw.handIn = bars;
      raw.fadeX0 = covered ? 0 : raw.fadeIn.positionOf(raw.fadeFactor);
      raw.fadeStart = raw.elapsed;
      if (covered) {
        raw.fadeFactor = 0;
        if (raw.claim) raw.claim.factor = 0;
      }
      this.releasing = false;
      this.state = CUE_STATES.RUNNING;
      return;
    }
    if (state && this.animationId === null) {
      // Playback runs on the raw cue: per-tick writes trigger no Vue work (UI reads them through
      // the live ticker). The play dots, fade state and claims are playback state too: written raw
      const raw = toRaw(this);
      // A new play: a new claim. A flash (Temporary) and a Layer cue play over what they cover
      Claims.release(raw.claim);
      const temporary = raw.triggerStyle === CUE_TRIGGER_STYLES.TEMPORARY;
      raw.claim = Claims.take(raw, { layer: !!raw.relative || temporary, temporary });
      raw.elapsed = 0;
      raw.fadeStart = 0;
      raw.fadeX0 = 0;
      raw.handIn = bars;
      raw.handOut = null;
      toRaw(raw.fadeIn).t = 0;
      toRaw(raw.fadeOut).t = 0;
      this.animationId = Live.add(raw._update.bind(raw));
      this.state = CUE_STATES.RUNNING;
      return;
    }
    // A running cue stops whatever the argument (the cue pool toggles with cue(true)); a cue
    // fading out and stopped again stops at once
    if (this.animationId != null && !this.releasing) toRaw(this).handOut = bars;
    if (this.animationId != null && !this.releasing && this.handOutMS > 0) {
      // Shown stopped at once, where it had got to; keeps running while it fades out
      toRaw(this).stopProgress = this.progress;
      this.releasing = true;
      // From the level it got to: the part of its Fade Out below that level
      toRaw(this).fadeX0 = toRaw(this.fadeOut).positionOf(1 - this.fadeFactor);
      this.fadeStart = this.elapsed;
      this.state = CUE_STATES.IDLE;
      return;
    }
    this.stopNow();
  }

  /**
   * Stops the cue at once: off Live, back to full strength for edits made while stopped. Its
   * families go to what still plays, else rest
   *
   * @public
   */
  stopNow() {
    const raw = toRaw(this);
    // Where it had got to (a fade-out ending recorded it when it started)
    if (!raw.releasing) raw.stopProgress = raw.progress;
    Claims.release(raw.claim);
    raw.claim = null;
    this.releasing = false;
    if (this.animationId != null) {
      Live.remove(this.animationId);
      this.animationId = null;
    }
    this.state = CUE_STATES.IDLE;
    this.deltaStart = null;
    this.fadeFactor = 1;
  }

  /**
   * Fade factor at a time since the cue: 1 outside fades; along the Fade In curve while fading in,
   * along the Fade Out curve (1 minus it) while releasing, each from where on its curve the fade
   * started (`fadeX0`: a fade reversed midway takes the time left from the level reached)
   *
   * @private
   * @param {Number} t time since cued, in ms
   * @returns {Number} 0 to 1
   */
  computeFadeFactor(t) {
    let factor = 1;
    const time = t - this.fadeStart;
    if (this.releasing) {
      const duration = this.handOutMS;
      const x = this.fadeX0 + (duration > 0 ? time / duration : 1);
      if (x >= 1) {
        factor = 0;
        // The fade widget's play dot rests at the curve's end
        this.fadeOut.t = 1;
      } else factor = 1 - this.fadeOut.getValue(x, 1);
    } else {
      const duration = this.handInMS;
      const x = this.fadeX0 + (duration > 0 ? time / duration : 1);
      if (x < 1) factor = this.fadeIn.getValue(x, 1);
      else this.fadeIn.t = 1;
    }
    this.fadeFactor = Cue.clampFactor(factor);
    return this.fadeFactor;
  }

  /**
   * A fade factor within 0..1 (an overshooting curve may leave it): values stay between the ones
   * the cue started from and its own
   *
   * @private
   * @param {Number} factor
   * @returns {Number}
   */
  static clampFactor(factor) {
    // eslint-disable-next-line no-nested-ternary
    return factor < 0 ? 0 : (factor > 1 ? 1 : factor);
  }

  /**
   * Plays the cue at a time within a chase item: entering the item records the start values
   * (Relative); the Fade In runs from the item's start and the Fade Out ends at its end (both
   * shrunk to fit a short item); the item's length is the hold
   *
   * @public
   * @param {Number} t time within the item, in ms
   * @param {Number} lengthMS item length in ms
   * @param {Boolean} [continues=false] the item continues the cue's item that ended the previous
   * loop of a Loop chase: the same play goes on
   * @param {Boolean} [runsOn=false] the item runs on into the next loop: no Fade Out at its end
   * @param {Object} [play] the chase lane's play (`Cue.newPlay`); the cue's own by default
   */
  playItem(t, lengthMS, continues = false, runsOn = false, play = toRaw(this).itemPlay) {
    const raw = toRaw(this);
    let joined = false;
    if (!play.active || t < play.time) {
      if (continues && play.active && play.claim) {
        // Across the loop: the same claim (no new start), its time running on
        play.carry += play.length;
        joined = true;
      } else {
        // Entering an item: a new claim, ranked with its chase's press (the play's previous
        // item's is let go)
        Claims.release(play.claim);
        const { chase } = play;
        play.claim = Claims.take(raw, {
          layer: !!raw.relative, stamp: chase ? chase.press : undefined, chase,
        });
        play.cut = false;
        play.carry = 0;
      }
    }
    play.active = true;
    play.time = t;
    play.length = lengthMS;
    raw.plays.add(play);
    // Turned off by a Replace cue: off until its next item
    if (play.cut) return;
    let factor = 1;
    play.out = false;
    const { fadeIn, fadeOut } = this.itemFades(lengthMS, joined || play.carry > 0, runsOn);
    const outStart = lengthMS - fadeOut;
    if (t < fadeIn) factor = this.fadeIn.getValue(t, fadeIn);
    else if (fadeOut > 0 && t >= outStart) {
      play.out = true;
      factor = t >= lengthMS ? 0 : 1 - this.fadeOut.getValue(t - outStart, fadeOut);
    }
    // What its row shows (the last play written, when two chases play it)
    raw.fadeFactor = Cue.clampFactor(factor);
    const played = play.carry + t;
    raw.elapsed = played;
    this.play(play.claim, played, raw.fadeFactor, play.out);
  }

  /**
   * Writes the cue under a claim: the claim takes the cue's fade state and the values it writes;
   * the merge puts them on stage (claims.js)
   *
   * @private
   * @param {Object} token the claim
   * @param {Number} t time
   * @param {Number} [factor] its fade factor (the play by hand's by default)
   * @param {Boolean} [releasing] whether it is fading out (the play by hand's by default)
   */
  play(token, t, factor = this.fadeFactor, releasing = this.releasing) {
    if (!token) {
      this.update(t);
      return;
    }
    token.factor = factor;
    token.releasing = releasing;
    Claims.open(token);
    this.update(t);
    Claims.close(token);
  }

  /**
   * Ends the chase item playing the cue: plays its end once (the Fade Out's end). Faded out, its
   * families go back; without a Fade Out it keeps them until a cue takes them, the chase stops or
   * its tile is clicked
   *
   * @public
   * @param {Object} [play] the chase lane's play; the cue's own by default
   */
  endItem(play = toRaw(this).itemPlay) {
    if (!play.active) return;
    if (play.cut) {
      play.active = false;
      play.cut = false;
      toRaw(this).plays.delete(play);
      return;
    }
    this.playItem(play.length, play.length, false, false, play);
    play.active = false;
    toRaw(this).fadeFactor = 1;
    if (play.out) this.releaseItem(play);
  }

  /**
   * What the cue's play button does: plays it with its fades, stops it, or, when an ended chase
   * item left it on stage, lets that go. A Temporary cue isn't triggered: it is held
   * (`hold` / `letGoHold`)
   *
   * @public
   */
  trigger() {
    if (this.triggerStyle === CUE_TRIGGER_STYLES.TEMPORARY) return;
    if (!this.state && this.holdsItem) this.releaseKept();
    else this.cue(true);
  }

  /**
   * A Temporary cue's press: plays it, unless it is already playing (a fading out cue plays again)
   *
   * @public
   * @param {Object} [options]
   * @param {Boolean} [options.timed=false] timed by the Fade master and Snap (a Hold key set to
   *   follow it), else the cue's own fades
   */
  hold({ timed = false } = {}) {
    const raw = toRaw(this);
    if (this.animationId == null || this.releasing) {
      this.cue(true, { held: !timed, timed });
      raw.heldPlay = true;
      return;
    }
    // Already playing: a Temporary cue still stops at the release; anything else stays on (a
    // momentary press)
    raw.heldPlay = raw.triggerStyle === CUE_TRIGGER_STYLES.TEMPORARY;
  }

  /**
   * A Temporary cue's release: stops it if it still plays
   *
   * @public
   * @param {Object} [options]
   * @param {Boolean} [options.timed=false] timed by the Fade master and Snap, as its press
   */
  letGoHold({ timed = false } = {}) {
    const raw = toRaw(this);
    if (raw.heldPlay && this.animationId != null && !this.releasing) {
      this.cue(false, { held: !timed, timed });
    }
    raw.heldPlay = false;
  }

  /**
   * A console key's press: plays the cue by hand, or stops that play, never acting on what its
   * chase items play or left (unlike `trigger`)
   *
   * @public
   */
  toggle() {
    // A toggle owns the play from now: a hold's release won't stop it
    toRaw(this).heldPlay = false;
    this.cue(!this.state, { timed: true });
  }

  /**
   * Lets go of a chase item's claim (its chase stopped), or of every chase item's (the cue or its
   * group deleted)
   *
   * @public
   * @param {?Object} [play] the chase lane's play; all of them when missing
   */
  releaseItem(play = null) {
    const raw = toRaw(this);
    const plays = play ? [play] : [...raw.plays];
    plays.forEach((p) => {
      if (p.claim && p.claim.alive) raw.stopProgress = raw.progress;
      Claims.release(p.claim);
      Object.assign(p, { claim: null, active: false, cut: false });
      raw.plays.delete(p);
    });
  }

  /**
   * Lets go of what ended chase items left on stage (its tile's stop), not of items playing
   *
   * @public
   */
  releaseKept() {
    [...toRaw(this).plays]
      .filter((p) => p.claim && p.claim.alive && !p.active)
      .forEach((p) => this.releaseItem(p));
  }

  /**
   * Updates cue over time
   *
   * @private
   * @param {Number} t update time
   */
  _update(t) {
    if (this.deltaStart == null) {
      this.deltaStart = t;
    }
    this.time = t - this.deltaStart;
    const { time } = this;
    if (time > this.endMS && this.endsAfterDuration && !this.releasing) {
      // A One Shot effect at its end: fades out when it has a Fade Out (the Fade master's when
      // it started), else stops at once
      if (this.handOut === null) this.handOut = this.handIn;
      if (this.handOutMS > 0) {
        this.stopProgress = this.progress;
        this.releasing = true;
        this.fadeX0 = this.fadeOut.positionOf(1 - this.fadeFactor);
        this.fadeStart = time;
        this.state = CUE_STATES.IDLE;
      } else {
        this.stopNow();
        return;
      }
    }
    this.elapsed = time;
    const factor = this.computeFadeFactor(time);
    this.play(this.claim, time);
    if (this.releasing && factor <= 0) this.stopNow();
  }

  /* eslint-disable class-methods-use-this */
  // Abstract methods to be inherited
  update() {}

  deleteFixture() {}
  /* eslint-enable class-methods-use-this */

  /**
   * Manually remove cue instance reference from memory
   *
   * @private
   * @param {Object} instance handle to cue instance to be freed
   */
  static deleteInstance(instance) {
    if (instance.animationId != null) {
      Live.remove(instance.animationId);
    }
    Object.keys(instance).forEach((prop) => {
      delete instance[prop];
    });
    instance = null;
  }
}

export default Cue;
