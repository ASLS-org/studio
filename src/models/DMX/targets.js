import { LIVE_STATES } from './live.model';
import { CUE_TRIGGER_STYLES, CUE_TYPES } from './cue.model';
import { FAMILY_KEYS } from './families';
import Timing, { FADE_STEPS } from './timing';
import { toRaw } from '../utils/reactivity';

/**
 * Control targets: the show's playback controls (cues, chases, Master rows, the masters and the
 * clock) as one list of addressable targets, driven with the rules of the app's own controls.
 * The console, and later controller mapping and WSC control, go through it.
 *
 * Nothing is kept: targets are worked out from the show on each read, so a deleted cue's address
 * simply stops resolving. Cues and chases are addressed by their permanent `uid`, so an address
 * follows its cue or chase (a chase dragged to another row keeps it).
 *
 * @module targets
 */

/**
 * Kinds of target: a trigger is pressed (and released), a toggle flips, a level is set
 *
 * @constant {Object} TARGET_KINDS
 * @enum {String}
 */
export const TARGET_KINDS = {
  TRIGGER: 'trigger',
  TOGGLE: 'toggle',
  LEVEL: 'level',
};

/**
 * Where a target sits, for pickers: the show's clock, masters and Master rows; a group's master
 * (knob, Isolate, Blackout, Release), chases and cues (by family)
 *
 * @constant {Object} TARGET_CATEGORIES
 * @enum {String}
 */
export const TARGET_CATEGORIES = {
  CLOCK: 'clock',
  MASTERS: 'masters',
  ROWS: 'rows',
  TIMELINE: 'timeline',
  MASTER: 'master',
  CHASES: 'chases',
  CUES: 'cues',
};

/** A master's range, DMX */
const LEVEL_RANGE = { min: 0, max: 255 };

/** The BPM target's range: what a knob or fader sweeps */
const BPM_RANGE = { min: 20, max: 300 };

/** The Fade master's range: its steps' indexes (0: Cue) */
const FADE_RANGE = { min: 0, max: FADE_STEPS.length - 1 };

const PREFIX = 'lighting';

/**
 * A number clamped to a range
 *
 * @param {*} value
 * @param {{min: Number, max: Number}} range
 * @returns {Number}
 */
const clamp = (value, { min, max }) => Math.min(max, Math.max(min, Number(value) || 0));

/**
 * The Master rows holding a chase in at least one group, in order
 *
 * @param {Object} show
 * @returns {Array<Number>}
 */
function masterRows(show) {
  const rows = new Set();
  show.groupPool.groups.forEach((group) => {
    group.chasePool.chases.forEach((chase) => rows.add(Number(chase.id)));
  });
  return [...rows].sort((a, b) => a - b);
}

/**
 * Finds a group's cue or chase by permanent id
 *
 * @param {Object} show
 * @param {String} kind 'cue' or 'chase'
 * @param {String} uid
 * @returns {?{group: Object, item: Object}}
 */
function findByUid(show, kind, uid) {
  let found = null;
  show.groupPool.groups.some((group) => {
    const items = kind === 'cue' ? group.cuePool.cues : group.chasePool.chases;
    const item = items.find((i) => i.uid === uid);
    if (item) found = { group, item };
    return !!item;
  });
  return found;
}

/**
 * Builds a target: what lists and resolves give out
 *
 * @param {String} address
 * @param {String} name
 * @param {String} kind
 * @param {Object} [extra] color, range, temporary, and `ref` (what drives it, not for callers)
 * @returns {Object}
 */
const target = (address, name, kind, extra = {}) => ({
  address, name, kind, color: null, label: name, group: null, groupId: null, ...extra,
});

/**
 * Every target of a group: its cues, its chases, its knob, Isolate, Blackout and Release
 *
 * @param {Object} group
 * @returns {Array<Object>}
 */
function groupTargets(group) {
  const color = group.color || null;
  const g = `${PREFIX}.group.${group.id}`;
  const own = (label, category) => ({
    color, label, group: group.name, groupId: group.id, category,
  });
  return [
    ...group.cuePool.cues.map((cue) => target(
      `${PREFIX}.cue.${cue.uid}`,
      `${cue.name} · ${group.name}`,
      TARGET_KINDS.TRIGGER,
      {
        ...own(cue.name, TARGET_CATEGORIES.CUES),
        family: cue.family,
        scene: cue.type === CUE_TYPES.SCENE,
        temporary: cue.triggerStyle === CUE_TRIGGER_STYLES.TEMPORARY,
      },
    )),
    ...group.chasePool.chases.map((chase) => target(
      `${PREFIX}.chase.${chase.uid}`,
      `${chase.name} · ${group.name}`,
      TARGET_KINDS.TRIGGER,
      own(chase.name, TARGET_CATEGORIES.CHASES),
    )),
    target(`${g}.level`, `${group.name} · Knob`, TARGET_KINDS.LEVEL, {
      ...own('Knob', TARGET_CATEGORIES.MASTER), ...LEVEL_RANGE,
    }),
    target(`${g}.isolate`, `${group.name} · Isolate`, TARGET_KINDS.TOGGLE, own('Isolate', TARGET_CATEGORIES.MASTER)),
    target(`${g}.blackout`, `${group.name} · Blackout`, TARGET_KINDS.TOGGLE, own('Blackout', TARGET_CATEGORIES.MASTER)),
    target(
      `${g}.release`,
      `${group.name} · Release`,
      TARGET_KINDS.TRIGGER,
      own('Release', TARGET_CATEGORIES.MASTER),
    ),
  ];
}

/**
 * The show's targets, in a stable order: each group's (cues, chases, masters), the Master rows,
 * the timeline, the grand master and DBO, then the clock
 *
 * @public
 * @param {Object} show the show (reactive, as the app has it)
 * @returns {Array<Object>} targets: address, name, kind, color (a group's), label (the name
 *   without the group: "Halo", "Isolate"), group and groupId (its group's, or null), category
 *   (`TARGET_CATEGORIES`), a cue's family and `scene` (a scene, else an effect), and for levels
 *   min and max (the Fade master's `steps` names and `reset`, its double-click value); a Temporary
 *   cue's and Snap's `temporary` is true (pressed, it acts until released)
 */
function list(show) {
  return [
    ...show.groupPool.groups.flatMap(groupTargets),
    ...masterRows(show).map((row) => target(
      `${PREFIX}.master.row.${row}`,
      show.sections ? show.sections.nameOf(row) : `Section ${row}`,
      TARGET_KINDS.TRIGGER,
      { category: TARGET_CATEGORIES.ROWS },
    )),
    ...(show.timeline ? [target(`${PREFIX}.timeline`, 'Timeline', TARGET_KINDS.TRIGGER, {
      category: TARGET_CATEGORIES.TIMELINE,
    })] : []),
    target(`${PREFIX}.sections.go`, 'GO', TARGET_KINDS.TRIGGER, { category: TARGET_CATEGORIES.ROWS }),
    target(`${PREFIX}.sections.back`, 'Back', TARGET_KINDS.TRIGGER, {
      category: TARGET_CATEGORIES.ROWS,
    }),
    target(`${PREFIX}.master.level`, 'Grand master', TARGET_KINDS.LEVEL, {
      ...LEVEL_RANGE, category: TARGET_CATEGORIES.MASTERS,
    }),
    target(`${PREFIX}.master.blackout`, 'DBO', TARGET_KINDS.TOGGLE, {
      category: TARGET_CATEGORIES.MASTERS,
    }),
    target(`${PREFIX}.release`, 'Release all', TARGET_KINDS.TRIGGER, {
      category: TARGET_CATEGORIES.MASTERS,
    }),
    target(`${PREFIX}.play`, 'Play/Pause', TARGET_KINDS.TOGGLE, {
      category: TARGET_CATEGORIES.CLOCK,
    }),
    target(`${PREFIX}.tap`, 'Tap', TARGET_KINDS.TRIGGER, { category: TARGET_CATEGORIES.CLOCK }),
    target(`${PREFIX}.bpm`, 'BPM', TARGET_KINDS.LEVEL, {
      ...BPM_RANGE, category: TARGET_CATEGORIES.CLOCK,
    }),
    // Live timing: a level in steps (a widget moves by them and shows their names; `reset` is
    // where a double-click puts it), and a key holding it at 0
    target(`${PREFIX}.fade`, 'Fade master', TARGET_KINDS.LEVEL, {
      ...FADE_RANGE,
      steps: FADE_STEPS.map((s) => s.name),
      reset: 0,
      category: TARGET_CATEGORIES.CLOCK,
    }),
    target(`${PREFIX}.fade.snap`, 'Snap', TARGET_KINDS.TRIGGER, {
      temporary: true, category: TARGET_CATEGORIES.CLOCK,
    }),
  ];
}

/**
 * What drives an address: the object and the part of it, or null when it doesn't resolve
 *
 * @param {Object} show
 * @param {String} address
 * @returns {?{part: String, group: ?Object, item: ?Object, row: ?Number}}
 */
function locate(show, address) {
  const parts = String(address || '').split('.');
  if (parts[0] !== PREFIX) return null;
  const [, kind, a, b] = parts;
  if ((kind === 'cue' || kind === 'chase') && parts.length === 3) {
    const found = findByUid(show, kind, a);
    return found && { part: kind, ...found };
  }
  if (kind === 'timeline' && parts.length === 2) {
    return show.timeline ? { part: 'timeline', item: show.timeline } : null;
  }
  if (kind === 'group' && parts.length === 4
    && ['level', 'isolate', 'blackout', 'release'].includes(b)) {
    const group = show.groupPool.groups.find((g) => String(g.id) === a);
    return group ? { part: `group.${b}`, group } : null;
  }
  if (kind === 'master' && a === 'row' && parts.length === 4) {
    const row = Number(b);
    return masterRows(show).includes(row) ? { part: 'row', row } : null;
  }
  if (kind === 'master' && parts.length === 3 && (a === 'level' || a === 'blackout')) {
    return { part: `master.${a}` };
  }
  if (parts.length === 2 && ['play', 'tap', 'bpm', 'release', 'fade'].includes(kind)) {
    return { part: kind };
  }
  if (kind === 'fade' && a === 'snap' && parts.length === 3) return { part: 'fade.snap' };
  if (kind === 'sections' && parts.length === 3 && (a === 'go' || a === 'back')) {
    return { part: `sections.${a}` };
  }
  return null;
}

/**
 * A Master row's playing chases and its state: playing, waiting while every chase started still
 * waits to begin, covered while all of them are
 *
 * @param {Object} show
 * @param {Number} row
 * @returns {{started: Array<Object>, playing: Boolean, waiting: Boolean, covered: Boolean}}
 */
function rowChases(show, row) {
  const playing = show.master.playingRow === row;
  const started = playing ? show.groupPool.groups
    .map((g) => g.chasePool.chases.find((c) => c.id === row && c.state))
    .filter(Boolean) : [];
  const any = started.length > 0;
  return {
    started,
    playing,
    waiting: any && started.every((c) => c.waiting),
    covered: any && started.every((c) => c.covered),
  };
}

/**
 * What covers a cue or chase, per family, as names: the covering cue's and its group's (one entry
 * per family and cue)
 *
 * @public
 * @param {Object} show
 * @param {Object} item a cue or chase (`coveredBy`)
 * @returns {Array<{family: String, name: String, group: ?String}>}
 */
export function coverNames(show, item, covers = item.coveredBy) {
  const seen = new Set();
  return covers.flatMap(({ family, cue, token }) => {
    // A cue, or a chase owning the family between its steps
    const by = cue || token.chase;
    const key = `${family}/${by.uid}`;
    if (seen.has(key)) return [];
    seen.add(key);
    const group = show.groupPool.groups.find((g) => (cue
      ? g.cuePool.cues.some((c) => toRaw(c) === toRaw(cue))
      : g.chasePool.chases.some((c) => toRaw(c) === toRaw(by))));
    return [{ family: FAMILY_KEYS[family], name: by.name, group: group ? group.name : null }];
  });
}

/**
 * The target at an address, or null (deleted, or not an address)
 *
 * @public
 * @param {Object} show
 * @param {String} address
 * @returns {?Object} the target, as `list` gives it
 */
function resolve(show, address) {
  if (!locate(show, address)) return null;
  return list(show).find((t) => t.address === address) || null;
}

const Targets = {
  /**
   * Called after a target is driven, so the app's controls show it at once (the app sets it to
   * the live ticker's bump: playback writes bypass Vue)
   *
   * @type {Function}
   */
  onDrive: () => {},

  list,
  resolve,

  /**
   * Presses a trigger or a toggle, as its button does: plays or stops a cue (a Temporary cue
   * plays until released), a chase or a Master row, covered or not. Flips Isolate, Blackout, DBO
   * or Play/Pause; releases a group's cues played by hand, or every group's; taps the tempo.
   * Nothing happens for a level or an address that doesn't resolve
   *
   * @public
   * @param {Object} show
   * @param {String} address
   * @param {Object} [options]
   * @param {Boolean} [options.held=false] a held press (a Hold key): a cue plays while held with
   *   its own fades, the Fade master aside, until `release`
   * @param {Boolean} [options.timed=false] a held press timed by the Fade master all the same (a
   *   Hold key set to follow it)
   * @returns {Boolean} whether something was driven
   */
  press(show, address, { held = false, timed = false } = {}) {
    const at = locate(show, address);
    if (!at) return false;
    switch (at.part) {
      case 'cue':
        // The hand play only: what the cue's chase items play or left is theirs. A held press
        // (a Temporary cue, a Hold key) is momentary; covered or not, a press toggles
        if (at.item.triggerStyle === CUE_TRIGGER_STYLES.TEMPORARY || held) at.item.hold({ timed });
        else at.item.toggle();
        break;
      case 'chase':
        at.group.toggleChase(at.item);
        break;
      case 'row':
        show.master.cueRow(at.row);
        break;
      case 'timeline': at.item.toggle(); break;
      case 'group.isolate': at.group.solo = !at.group.solo; break;
      case 'group.blackout': at.group.disabled = !at.group.disabled; break;
      case 'group.release': at.group.release({ timed: true }); break;
      case 'master.blackout': show.master.blackout = !show.master.blackout; break;
      case 'release': show.release({ timed: true }); break;
      case 'sections.go': show.master.go(); break;
      case 'sections.back': show.master.back(); break;
      case 'play': show.togglePlay(); break;
      case 'tap': show.tapTempo(); break;
      case 'fade.snap': Timing.snap = true; break;
      default: return false;
    }
    this.onDrive();
    return true;
  },

  /**
   * Releases a pressed target: a cue lets go of what its held press started (a Temporary cue
   * stops), Snap lets go; other targets ignore it (a Hold key presses them again)
   *
   * @public
   * @param {Object} show
   * @param {String} address
   * @param {Object} [options]
   * @param {Boolean} [options.timed=false] timed by the Fade master, as its press
   * @returns {Boolean} whether something was driven
   */
  release(show, address, { timed = false } = {}) {
    const at = locate(show, address);
    if (at && at.part === 'fade.snap') {
      Timing.snap = false;
      this.onDrive();
      return true;
    }
    if (!at || at.part !== 'cue') return false;
    at.item.letGoHold({ timed });
    this.onDrive();
    return true;
  },

  /**
   * Sets a level, clamped to its range: a group's knob, the grand master (DMX 0-255) or the BPM
   *
   * @public
   * @param {Object} show
   * @param {String} address
   * @param {Number} value
   * @returns {Boolean} whether something was driven
   */
  set(show, address, value) {
    const at = locate(show, address);
    if (!at) return false;
    switch (at.part) {
      case 'group.level': at.group.master = Math.round(clamp(value, LEVEL_RANGE)); break;
      case 'master.level': show.master.level = Math.round(clamp(value, LEVEL_RANGE)); break;
      case 'bpm': show.bpm = Math.round(clamp(value, BPM_RANGE)); break;
      case 'fade': Timing.setStep(value); break;
      default: return false;
    }
    this.onDrive();
    return true;
  },

  /**
   * A target's live state, as the app shows it: `active` (a cue, chase or Master row playing, a
   * toggle on), `value` (a level), `waiting` (a chase or Master row started but not playing
   * yet: its Quantize, or the transport, hasn't come) and `covered` (a cue, chase or Master row
   * playing while what was pressed after it holds all it plays; `coveredBy` names what, per
   * family). A cue reads its hand play only (its chase items aside), with `fade` (0 to 1: how far
   * in time, counting down while fading out) while that play fades in or out (off already while
   * fading out); the Fade master gives `text`, its step's name. Read at the reader's pace, never
   * per tick
   *
   * @public
   * @param {Object} show
   * @param {String} address
   * @returns {?{active: Boolean, value: ?Number, waiting: Boolean, covered: Boolean,
   *   coveredBy: Array<{family: String, name: String, group: ?String}>, text: ?String,
   *   fade: ?Number}} null when the address doesn't resolve
   */
  read(show, address) {
    const at = locate(show, address);
    if (!at) return null;
    const state = (active, value = null, more = {}) => ({
      active: !!active, value, waiting: false, covered: false, coveredBy: [], fade: null, ...more,
    });
    const covers = (item) => (item.covered
      ? { covered: true, coveredBy: coverNames(show, item) } : {});
    switch (at.part) {
      case 'cue': {
        // Its hand play only: a chase playing its items doesn't light it
        const cue = at.item;
        // How far its hand play's fade has run while it fades in or out, in time (an eased curve
        // still shows it running), down while fading out; null at full or stopped
        const raw = toRaw(cue);
        let fade = null;
        if (raw.animationId != null) {
          const position = cue.fadePosition;
          if (raw.releasing) fade = 1 - position;
          else if (position < 1) fade = position;
        }
        if (!cue.state) return state(false, null, { fade });
        return state(true, null, cue.handCovered
          ? { covered: true, coveredBy: coverNames(show, cue, cue.handCoveredBy), fade }
          : { fade });
      }
      case 'chase': {
        const chase = at.item;
        return state(chase.state, null, { waiting: chase.waiting, ...covers(chase) });
      }
      case 'row': {
        const row = rowChases(show, at.row);
        if (!row.playing) return state(false);
        if (row.waiting) return state(true, null, { waiting: true });
        if (!row.covered) return state(true);
        return state(true, null, {
          covered: true, coveredBy: row.started.flatMap((c) => coverNames(show, c)),
        });
      }
      case 'timeline': return state(at.item.playing);
      case 'group.level': return state(at.group.master > 0, at.group.master);
      case 'group.isolate': return state(at.group.solo);
      case 'group.blackout': return state(at.group.disabled);
      case 'master.level': return state(show.master.level > 0, show.master.level);
      case 'master.blackout': return state(show.master.blackout);
      case 'play': return state(show.state === LIVE_STATES.PLAYING);
      case 'tap': return state(false);
      case 'sections.go': return state(false, null, { disabled: show.master.nextRow < 0 });
      case 'sections.back': return state(false, null, { disabled: show.master.previousRow < 0 });
      case 'bpm': return state(true, show.bpm);
      case 'fade': return state(Timing.step > 0, Timing.step, { text: FADE_STEPS[Timing.step].name });
      case 'fade.snap': return state(Timing.snap);
      default: return null;
    }
  },
};

export default Targets;
