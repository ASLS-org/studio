import { LIVE_STATES } from './live.model';
import { CUE_TRIGGER_STYLES, CUE_TYPES } from './cue.model';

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
 * (knob, Isolate, Blackout), chases and cues (by family)
 *
 * @constant {Object} TARGET_CATEGORIES
 * @enum {String}
 */
export const TARGET_CATEGORIES = {
  CLOCK: 'clock',
  MASTERS: 'masters',
  ROWS: 'rows',
  MASTER: 'master',
  CHASES: 'chases',
  CUES: 'cues',
};

/** A master's range, DMX */
const LEVEL_RANGE = { min: 0, max: 255 };

/** The BPM target's range: what a knob or fader sweeps */
const BPM_RANGE = { min: 20, max: 300 };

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
 * Every target of a group: its cues, its chases, its knob, Isolate and Blackout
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
  ];
}

/**
 * The show's targets, in a stable order: each group's (cues, chases, masters), the Master rows,
 * the grand master and DBO, then the clock
 *
 * @public
 * @param {Object} show the show (reactive, as the app has it)
 * @returns {Array<Object>} targets: address, name, kind, color (a group's), label (the name
 *   without the group: "Halo", "Isolate"), group and groupId (its group's, or null), category
 *   (`TARGET_CATEGORIES`), a cue's family and `scene` (a scene, else an effect), and for levels
 *   min and max; a Temporary cue's `temporary` is true (pressed, it plays until released)
 */
function list(show) {
  return [
    ...show.groupPool.groups.flatMap(groupTargets),
    ...masterRows(show).map((row) => target(
      `${PREFIX}.master.row.${row}`,
      `Master row ${row}`,
      TARGET_KINDS.TRIGGER,
      { category: TARGET_CATEGORIES.ROWS },
    )),
    target(`${PREFIX}.master.level`, 'Grand master', TARGET_KINDS.LEVEL, {
      ...LEVEL_RANGE, category: TARGET_CATEGORIES.MASTERS,
    }),
    target(`${PREFIX}.master.blackout`, 'DBO', TARGET_KINDS.TOGGLE, {
      category: TARGET_CATEGORIES.MASTERS,
    }),
    target(`${PREFIX}.play`, 'Play/Pause', TARGET_KINDS.TOGGLE, {
      category: TARGET_CATEGORIES.CLOCK,
    }),
    target(`${PREFIX}.tap`, 'Tap', TARGET_KINDS.TRIGGER, { category: TARGET_CATEGORIES.CLOCK }),
    target(`${PREFIX}.bpm`, 'BPM', TARGET_KINDS.LEVEL, {
      ...BPM_RANGE, category: TARGET_CATEGORIES.CLOCK,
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
  if (kind === 'group' && parts.length === 4 && ['level', 'isolate', 'blackout'].includes(b)) {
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
  if (parts.length === 2 && ['play', 'tap', 'bpm'].includes(kind)) return { part: kind };
  return null;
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
   * plays until released), a chase or a Master row; flips Isolate, Blackout, DBO or Play/Pause;
   * taps the tempo. Nothing happens for a level or an address that doesn't resolve
   *
   * @public
   * @param {Object} show
   * @param {String} address
   * @returns {Boolean} whether something was driven
   */
  press(show, address) {
    const at = locate(show, address);
    if (!at) return false;
    switch (at.part) {
      case 'cue':
        if (at.item.triggerStyle === CUE_TRIGGER_STYLES.TEMPORARY) at.item.hold();
        else at.item.trigger();
        break;
      case 'chase': at.group.toggleChase(at.item); break;
      case 'row': show.master.cueRow(at.row); break;
      case 'group.isolate': at.group.solo = !at.group.solo; break;
      case 'group.blackout': at.group.disabled = !at.group.disabled; break;
      case 'master.blackout': show.master.blackout = !show.master.blackout; break;
      case 'play': show.togglePlay(); break;
      case 'tap': show.tapTempo(); break;
      default: return false;
    }
    this.onDrive();
    return true;
  },

  /**
   * Releases a pressed target: a Temporary cue stops; other targets ignore it
   *
   * @public
   * @param {Object} show
   * @param {String} address
   * @returns {Boolean} whether something was driven
   */
  release(show, address) {
    const at = locate(show, address);
    if (!at || at.part !== 'cue' || at.item.triggerStyle !== CUE_TRIGGER_STYLES.TEMPORARY) {
      return false;
    }
    at.item.letGoHold();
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
      default: return false;
    }
    this.onDrive();
    return true;
  },

  /**
   * A target's live state, as the app shows it: `active` (a cue, chase or Master row playing, a
   * toggle on), `value` (a level) and `waiting` (a chase or Master row started but not playing
   * yet: its Quantize, or the transport, hasn't come). Read at the reader's pace, never per tick
   *
   * @public
   * @param {Object} show
   * @param {String} address
   * @returns {?{active: Boolean, value: ?Number, waiting: Boolean}} null when the address doesn't
   *   resolve
   */
  read(show, address) {
    const at = locate(show, address);
    if (!at) return null;
    const state = (active, value = null, waiting = false) => ({ active: !!active, value, waiting });
    switch (at.part) {
      case 'cue': {
        const cue = at.item;
        return state(cue.state || cue.chaseActive || cue.holdsItem);
      }
      case 'chase': return state(at.item.state, null, at.item.waiting);
      case 'row': {
        // Waiting while every chase of the row that was started still waits to begin
        const playing = show.master.playingRow === at.row;
        const started = show.groupPool.groups
          .map((g) => g.chasePool.chases.find((c) => c.id === at.row && c.state))
          .filter(Boolean);
        const waiting = started.length > 0 && started.every((c) => c.waiting);
        return state(playing, null, playing && waiting);
      }
      case 'group.level': return state(at.group.master > 0, at.group.master);
      case 'group.isolate': return state(at.group.solo);
      case 'group.blackout': return state(at.group.disabled);
      case 'master.level': return state(show.master.level > 0, show.master.level);
      case 'master.blackout': return state(show.master.blackout);
      case 'play': return state(show.state === LIVE_STATES.PLAYING);
      case 'tap': return state(false);
      case 'bpm': return state(true, show.bpm);
      default: return null;
    }
  },
};

export default Targets;
