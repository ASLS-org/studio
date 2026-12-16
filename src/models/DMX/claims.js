/**
 * Claims: how playing cues share the stage (the merge engine).
 *
 * Channels with a family (families.js) are decided per fixture and family, in a slot:
 * - each play of a cue (a standalone start, a chase item entering) holds a token;
 * - tokens rank by press: the operator's action (a cue played, a flash held, a chase or Master row
 *   started), then by take order within one press (a chase's items share their chase's press, so
 *   a loop never outranks what was pressed after the chase);
 * - in a group, each family has a stack of the tokens using it, highest rank first: the first one
 *   holds the family in the group, the others are covered;
 * - a slot follows, among the group holders reaching its fixture, the newest; a group whose
 *   holder doesn't reach the fixture leaves it to rest;
 * - while a cue writes (between open and close), Fixture.setChannel stores its values in its
 *   token; after the tick's cues, settle() writes each live slot from its top token, blended with
 *   what is under it while the top fades in or out (its fade factor); snap channels (wheels,
 *   shutters) jump instead.
 *
 * Holders change only on events: a token placed (its first write, or what it drives changed) or
 * released. A Replace token turns off the cues it covers entirely once its fade-in ends; Layer and
 * flash tokens never do, and a chase's tokens are only turned off by their own chase's: covered by
 * anything else, a chase runs underneath and shows again when that stops. A family nobody holds
 * rests: Intensity goes back to its level from before playback took it, the others keep their
 * values. Channels with no family follow the newest writer.
 *
 * Per tick: one Map write per value a cue writes, one pass over the live slots' channels. Tokens,
 * Map keys and stack changes are made only on events.
 *
 * @module Claims
 */
import { FAMILIES, FAMILY_COUNT } from './families';
import { markRaw } from '../utils/reactivity';

/**
 * Highest DMX value
 *
 * @constant {Number} MAX_DMX
 */
const MAX_DMX = 255;

/**
 * The master factor of a cue outside a group: never scaled
 *
 * @constant {Object} FULL
 */
const FULL = Object.freeze({ factor: 1 });

/**
 * @class ClaimToken
 * @classdesc One play of a cue: its rank (press, then take order), its mode, the chase playing it
 * (an item's), the values it wrote last, the slots it reaches and its fade state
 */
class ClaimToken {
  /**
   * @param {Object} cue the cue playing (raw)
   * @param {Number} stamp the press it belongs to
   * @param {Number} seq take order, within a press
   * @param {Object} options
   * @param {Boolean} options.layer plays over what it covers, never turning it off
   * @param {Boolean} options.temporary a flash (held down)
   * @param {?Object} options.chase the chase whose item this is (raw), null for a play by hand
   */
  constructor(cue, stamp, seq, options) {
    this.cue = cue;
    // The family stacks of the cue's group (a cue outside a group gets its own)
    this.stage = cue.stage || [[], [], [], []];
    // Its group's master factor (master.model.js), read when frames are packed
    this.output = cue.output || FULL;
    this.stamp = stamp;
    this.seq = seq;
    this.chase = options.chase || null;
    this.layer = !!options.layer;
    this.temporary = !!options.temporary;
    // Last value written per channel: { v, pass }
    this.values = new Map();
    // Write pass bookkeeping: the pass number, values written in it, whether a channel was new
    this.pass = 0;
    this.written = 0;
    this.added = false;
    this.placed = false;
    this.alive = true;
    // Families it uses, slots it reaches, and how many slots it shows on, per family
    this.families = [false, false, false, false];
    this.slots = [];
    this.shown = [0, 0, 0, 0];
    // Fade state, copied from the cue each pass
    this.factor = 1;
    this.releasing = false;
    this.wasReleasing = false;
  }
}

/**
 * Whether a token outranks another: the one pressed last, then, within a press, the one taken last
 *
 * @param {ClaimToken} a
 * @param {ClaimToken} b
 * @returns {Boolean}
 */
function outranks(a, b) {
  return a.stamp > b.stamp || (a.stamp === b.stamp && a.seq > b.seq);
}

/**
 * A channel's current value, its fine channel as the fraction
 *
 * @param {Object} channel
 * @returns {Number}
 */
function current(channel) {
  const fine = channel.fineChannels[0];
  return channel.value.DMX + (fine ? fine.value.DMX / MAX_DMX : 0);
}

/**
 * Writes a value to a channel and its fine channel (as Fixture.setChannel does)
 *
 * @param {Object} channel
 * @param {Number} value
 */
function writeChannel(channel, value) {
  const v = Math.min(Math.max(value, 0), MAX_DMX);
  const fine = channel.fineChannels[0];
  if (fine) {
    fine.value = Math.round((v % 1) * MAX_DMX);
    channel.value = Math.floor(v);
  } else {
    channel.value = Math.round(v);
  }
}

/**
 * A token's value for a channel of a slot it holds: what it wrote; else 0 for colour (the colour
 * is exactly the cue's), else the channel's value when the slot last changed hands
 *
 * @param {ClaimToken} token
 * @param {Object} channel
 * @returns {Number}
 */
function valueOf(token, channel) {
  const entry = token.values.get(channel);
  if (entry) return entry.v;
  return channel.family === FAMILIES.COLOUR ? 0 : channel.fromValue;
}

/**
 * The merge's blend of a slot's channel at a fade factor: the top's value (rest when nobody holds
 * it), faded from what is under it (else rest while the top fades out, else the stage when the
 * slot last changed hands). A snap channel takes the top's value at once
 *
 * @param {Object} slot
 * @param {Object} channel one of its channels
 * @param {Number} k the fader's factor
 * @returns {Number}
 */
function blend(slot, channel, k) {
  const { top, under } = slot;
  const rest = channel.family === FAMILIES.INTENSITY ? channel.restValue : channel.fromValue;
  const target = top ? valueOf(top, channel) : rest;
  if (k >= 1 || channel.snap) return target;
  let base = channel.fromValue;
  if (under) base = valueOf(under, channel);
  else if (top && top.releasing) base = rest;
  return base + (target - base) * k;
}

/**
 * The fader's factor of a slot: 1 when nothing fades it
 *
 * @param {Object} slot
 * @returns {Number}
 */
function faderOf(slot) {
  const { fader } = slot;
  if (!fader || !fader.alive) return 1;
  return slot.inverse ? 1 - fader.factor : fader.factor;
}

/**
 * Whether a token holds its family in its group for a slot: it tops its group's stack, or it is
 * next under a top fading out that doesn't reach the slot's fixture (it shows again as that fades)
 *
 * @param {ClaimToken} token
 * @param {Object} slot
 * @returns {Boolean}
 */
function heads(token, slot) {
  const stack = token.stage[slot.family];
  if (stack[0] === token) return true;
  const head = stack[0];
  return !!head && head.releasing && stack[1] === token && !slot.cands.includes(head);
}

/**
 * A hand-over of a slot (a new top, a top fading out, a top fading back in): each fading channel
 * keeps how far the stage is from the new blend, so the fade starts where the stage is; `settle`
 * shrinks it to nothing by the fade's end
 *
 * @param {Object} slot
 */
function anchor(slot) {
  const k = faderOf(slot);
  slot.k0 = k;
  const { channels } = slot;
  for (let j = 0; j < channels.length; j++) {
    const channel = channels[j];
    channel.fadeOffset = channel.snap ? 0 : current(channel) - blend(slot, channel, k);
  }
}

/**
 * Removes an item from an array, if there
 *
 * @param {Array} list
 * @param {*} item
 */
function removeFrom(list, item) {
  const index = list.indexOf(item);
  if (index > -1) list.splice(index, 1);
}

/**
 * Inserts a token in a family stack, by rank
 *
 * @param {Array<ClaimToken>} stack
 * @param {ClaimToken} token
 */
function insertRanked(stack, token) {
  let index = 0;
  while (index < stack.length && !outranks(token, stack[index])) index += 1;
  stack.splice(index, 0, token);
}

const Claims = {
  /**
   * Token of the cue writing now, null outside playback (writes then go straight to channels)
   *
   * @type {?ClaimToken}
   */
  writer: null,
  /**
   * Press counter: each press of the operator (a cue played, a flash held, a chase or Master row
   * started) gets the next one
   *
   * @type {Number}
   */
  stamp: 0,
  /**
   * Take order counter (ranks the tokens of one press)
   *
   * @type {Number}
   */
  seq: 0,
  /**
   * Slots written each tick: held, or fading to rest (reused array)
   *
   * @type {Array<Object>}
   */
  liveSlots: [],
  /**
   * Tokens covered entirely by Replace tokens, turned off once those have faded in
   *
   * @type {Set<ClaimToken>}
   */
  pendingOff: new Set(),

  /**
   * Tokens in force
   *
   * @type {Set<ClaimToken>}
   */
  tokens: new Set(),

  /**
   * A new press: its rank, above every press before it
   *
   * @public
   * @returns {Number}
   */
  press() {
    this.stamp += 1;
    return this.stamp;
  },

  /**
   * A new token for a cue starting (or a chase item entering). It takes its families on its first
   * write
   *
   * @public
   * @param {Object} cue the cue (raw)
   * @param {Object} [options]
   * @param {Boolean} [options.layer] plays over what it covers (Layer mode, or a flash)
   * @param {Boolean} [options.temporary] a flash held down
   * @param {Number} [options.stamp] the press it belongs to (a chase item: its chase's); a new
   *   press when missing (a cue played by hand)
   * @param {Object} [options.chase] the chase whose item this is (raw)
   * @returns {ClaimToken}
   */
  take(cue, options = {}) {
    const stamp = options.stamp ?? this.press();
    this.seq += 1;
    // Raw: read through a reactive cue (cue.claim), it stays the same object for the stacks
    const token = markRaw(new ClaimToken(cue, stamp, this.seq, options));
    this.tokens.add(token);
    return token;
  },

  /**
   * A chase's ownership of families while it plays: a token with no values and no slots, placed
   * in the group's family stacks for each family given, ranked with the chase's press (below its
   * own items, taken after it). What is under it shows nowhere; between the chase's steps the
   * families rest or keep, as for a chase alone. It only covers: it never turns a cue off, and
   * nothing turns it off (`release` it when the chase stops)
   *
   * @public
   * @param {Array<Array>} stage the group's family stacks
   * @param {Array<Boolean>} families the families owned, by index
   * @param {Number} stamp the chase's press
   * @param {Object} chase the chase (raw)
   * @returns {ClaimToken}
   */
  own(stage, families, stamp, chase) {
    this.seq += 1;
    const token = markRaw(new ClaimToken({ stage }, stamp, this.seq, { chase }));
    token.cue = null;
    token.owner = true;
    token.placed = true;
    token.families = families.slice();
    this.tokens.add(token);
    const affected = new Set();
    for (let f = 0; f < FAMILY_COUNT; f++) {
      if (token.families[f]) {
        insertRanked(stage[f], token);
        this.stackSlots(stage[f], f, affected);
      }
    }
    this.refresh(affected, stage);
    return token;
  },

  /**
   * Assert: a token playing ranks as pressed now, and takes back what it uses where it plays,
   * at once (it has faded in already). What it now covers is turned off if it is Replace, and plays
   * under it otherwise, as for any press
   *
   * @public
   * @param {?ClaimToken} token
   * @param {Number} [stamp] the press (a chase's, shared by its items); a new one when missing
   */
  assert(token, stamp = this.press()) {
    if (!token || !token.alive) return;
    token.stamp = stamp;
    this.seq += 1;
    token.seq = this.seq;
    const affected = new Set(token.slots);
    for (let f = 0; f < FAMILY_COUNT; f++) {
      if (token.families[f]) {
        const stack = token.stage[f];
        removeFrom(stack, token);
        insertRanked(stack, token);
        this.stackSlots(stack, f, affected);
      }
    }
    this.refresh(affected, token.stage);
  },

  /**
   * Whether a token plays but shows nowhere: it uses a family, and tokens ranked above it hold
   * that family on every fixture it reaches. Read by the UI, never per tick
   *
   * @public
   * @param {?ClaimToken} token
   * @returns {Boolean}
   */
  covered(token) {
    if (!token || !token.alive) return false;
    let uses = false;
    for (let f = 0; f < FAMILY_COUNT; f++) {
      if (token.families[f]) {
        uses = true;
        if (token.shown[f] > 0) return false;
      }
    }
    return uses;
  },

  /**
   * What shows instead of a token, per family it uses and doesn't show: its group's holder, else
   * (another group taking its fixtures) the token on top of one of its slots. Read by the UI
   *
   * @public
   * @param {?ClaimToken} token
   * @returns {Array<{family: Number, cue: ?Object, token: ClaimToken}>} the cues (raw; null for a
   *   chase owning the family between its steps, `token.chase`) and the tokens, by family
   */
  coverOf(token) {
    const found = [];
    if (!token || !token.alive) return found;
    for (let f = 0; f < FAMILY_COUNT; f++) {
      if (token.families[f] && token.shown[f] === 0) {
        let by = token.stage[f][0];
        if (!by || by === token) {
          const slot = token.slots.find((s) => s.family === f && s.top && s.top !== token);
          by = slot ? slot.top : null;
        }
        if (by) found.push({ family: f, cue: by.cue, token: by });
      }
    }
    return found;
  },

  /**
   * Starts a token's writes: Fixture.setChannel stores values in it until close()
   *
   * @public
   * @param {ClaimToken} token
   */
  open(token) {
    token.pass += 1;
    token.written = 0;
    token.added = false;
    this.writer = token;
  },

  /**
   * Stores a value written by the current writer (Fixture.setChannel, coarse channels; the fine
   * channel follows the fraction when the slot is written). A channel with no family is written
   * at once if the writer is its owner, outranks it, or it has none
   *
   * @public
   * @param {Object} channel
   * @param {Number} value
   */
  write(channel, value) {
    const w = this.writer;
    if (channel.isFine) return;
    const v = Number(value) || 0;
    if (!channel.slot) {
      const { owner } = channel;
      if (!owner || owner === w || !owner.alive || outranks(w, owner)) {
        channel.owner = w;
        writeChannel(channel, v);
      }
      return;
    }
    const entry = w.values.get(channel);
    if (entry) {
      entry.v = v;
      if (entry.pass !== w.pass) {
        entry.pass = w.pass;
        w.written += 1;
      }
    } else {
      w.values.set(channel, { v, pass: w.pass });
      w.written += 1;
      w.added = true;
    }
  },

  /**
   * Ends a token's writes: places it when what it drives changed (first pass included), and
   * aims its slots at what they hand back to when it starts fading out
   *
   * @public
   * @param {ClaimToken} token
   */
  close(token) {
    this.writer = null;
    if (!token.alive) return;
    if (!token.placed || token.added || token.written < token.values.size) this.place(token);
    if (token.releasing !== token.wasReleasing) {
      token.wasReleasing = token.releasing;
      if (token.releasing) this.handBack(token);
      else this.fadeBack(token);
    }
  },

  /**
   * Puts a token in its group's family stacks and its slots, from what it wrote last pass
   * (values it no longer writes are dropped)
   *
   * @private
   * @param {ClaimToken} token
   */
  place(token) {
    const { values } = token;
    if (token.written < values.size) {
      values.forEach((entry, channel) => {
        if (entry.pass !== token.pass) values.delete(channel);
      });
    }
    token.added = false;
    const slots = new Set();
    values.forEach((entry, channel) => {
      if (channel.slot) slots.add(channel.slot);
    });
    const families = [false, false, false, false];
    slots.forEach((slot) => { families[slot.family] = true; });
    const affected = new Set();
    token.slots.forEach((slot) => {
      if (slots.has(slot)) return;
      removeFrom(slot.cands, token);
      affected.add(slot);
    });
    slots.forEach((slot) => {
      if (slot.cands.indexOf(token) < 0) slot.cands.push(token);
      affected.add(slot);
    });
    for (let f = 0; f < FAMILY_COUNT; f++) {
      const stack = token.stage[f];
      if (token.families[f] && !families[f]) removeFrom(stack, token);
      else if (!token.families[f] && families[f]) insertRanked(stack, token);
      if (token.families[f] || families[f]) this.stackSlots(stack, f, affected);
    }
    token.families = families;
    token.slots = [...slots];
    token.placed = true;
    this.refresh(affected, token.stage);
  },

  /**
   * Releases a token: its families go to what still plays, else rest
   *
   * @public
   * @param {?ClaimToken} token
   */
  release(token) {
    if (!token || !token.alive) return;
    token.alive = false;
    this.tokens.delete(token);
    this.pendingOff.delete(token);
    const affected = new Set(token.slots);
    for (let f = 0; f < FAMILY_COUNT; f++) {
      if (token.families[f]) {
        removeFrom(token.stage[f], token);
        this.stackSlots(token.stage[f], f, affected);
      }
    }
    token.slots.forEach((slot) => {
      removeFrom(slot.cands, token);
      // A slot fading from it fades on from where it is
      if (slot.under === token) {
        slot.under = null;
        for (let j = 0; j < slot.channels.length; j++) {
          slot.channels[j].fromValue = current(slot.channels[j]);
        }
        anchor(slot);
      }
    });
    this.refresh(affected, token.stage);
    token.slots = [];
    this.updateHeld(token.cue);
  },

  /**
   * Forgets every token (a show is loaded or cleared)
   *
   * @public
   */
  reset() {
    this.tokens.forEach((token) => { token.alive = false; });
    this.tokens.clear();
    this.pendingOff.clear();
    this.liveSlots.forEach((slot) => {
      slot.live = false;
      slot.channels.forEach((channel) => { channel.fadeOffset = 0; });
    });
    this.liveSlots.length = 0;
    this.writer = null;
  },

  /**
   * Writes the live slots, once the tick's cues ran; turns off the cues Replace tokens covered
   * entirely once those have faded in
   *
   * @public
   */
  settle() {
    if (this.pendingOff.size) this.turnOffReplaced();
    const slots = this.liveSlots;
    for (let i = slots.length - 1; i >= 0; i--) {
      const slot = slots[i];
      const { top } = slot;
      const k = faderOf(slot);
      const releasing = !!top && top.releasing;
      // How much of a hand-over's correction is left: all of it at the hand-over, none at the
      // fade's end (0 when fading out, 1 when fading in)
      let left = 0;
      if (releasing) left = slot.k0 > 0 ? k / slot.k0 : 0;
      else left = slot.k0 < 1 ? (1 - k) / (1 - slot.k0) : 0;
      if (left > 1) left = 1;
      const { channels } = slot;
      for (let j = 0; j < channels.length; j++) {
        const channel = channels[j];
        // A snap channel (a wheel, a shutter) never fades: the top's value at once while it fades
        // in, still its value while it fades out (the next top's once it has let go)
        let value = blend(slot, channel, k);
        if (channel.fadeOffset !== 0) {
          if (left > 0) value += channel.fadeOffset * left;
          else channel.fadeOffset = 0;
        }
        writeChannel(channel, value);
      }
      if (!top && k >= 1) {
        // At rest: free for edits until a cue takes it again
        slot.live = false;
        slot.fader = null;
        for (let j = 0; j < channels.length; j++) channels[j].fadeOffset = 0;
        slots[i] = slots[slots.length - 1];
        slots.pop();
      }
    }
  },

  /**
   * Adds the slots of a family stack's tokens, for that family, to a set
   *
   * @private
   * @param {Array<ClaimToken>} stack
   * @param {Number} family
   * @param {Set<Object>} affected
   */
  stackSlots(stack, family, affected) {
    stack.forEach((token) => {
      token.slots.forEach((slot) => {
        if (slot.family === family) affected.add(slot);
      });
    });
  },

  /**
   * Decides the slots an event touched, then the tiles' held families and the Replace check
   *
   * @private
   * @param {Set<Object>} affected
   * @param {Array<Array>} stage the group's family stacks
   */
  refresh(affected, stage) {
    const touched = new Set();
    affected.forEach((slot) => this.refreshSlot(slot, touched));
    touched.forEach((token) => this.updateHeld(token.cue));
    this.checkReplaced(stage);
  },

  /**
   * Decides which token a slot follows: among the tokens reaching it that hold the family in their
   * group, the newest
   *
   * @private
   * @param {Object} slot
   * @param {Set<ClaimToken>} touched tokens whose shown counts changed
   */
  refreshSlot(slot, touched) {
    const f = slot.family;
    const { cands, channels } = slot;
    let best = null;
    for (let i = 0; i < cands.length; i++) {
      const token = cands[i];
      if (heads(token, slot) && (!best || outranks(token, best))) best = token;
    }
    const prev = slot.top;
    if (best === prev) {
      // Still fading out: what it hands back to may have changed (a look under it came back)
      if (best && best.releasing) this.retarget(slot, best);
      return;
    }
    // A holder that ended its fade-out landed on what it handed back to: keep that value (the
    // stage may not have been written at the fade's end yet)
    const handedBack = !!prev && !prev.alive && prev.releasing;
    for (let j = 0; j < channels.length; j++) {
      const channel = channels[j];
      if (!handedBack) channel.fromValue = current(channel);
    }
    slot.top = best;
    if (prev) {
      prev.shown[f] -= 1;
      touched.add(prev);
    }
    if (best) {
      best.shown[f] += 1;
      touched.add(best);
      slot.keptFrom = null;
      slot.under = prev && prev.alive ? prev : null;
      slot.fader = best;
      slot.inverse = false;
      const head = best.stage[f][0];
      // Shown again under a top fading out that doesn't reach this fixture: it comes back along
      // that fade-out
      if (head !== best) {
        slot.fader = head;
        slot.inverse = true;
      }
      // Its group's family went to a cue that doesn't reach this fixture, so another group's
      // cue shows again: it comes back along that cue's fade-in (as a slot left to rest does)
      const taker = prev && prev.alive ? prev.stage[f][0] : null;
      if (head === best && taker && taker !== prev && taker !== best && taker.alive
        && best.factor > 0.99 && taker.factor < 0.99) {
        slot.fader = taker;
      }
      if (best.releasing) this.retarget(slot, best);
    } else {
      // Its group's family went to a cue that doesn't reach this fixture: it rests along that
      // cue's fade-in
      const taker = prev && prev.alive ? prev.stage[f][0] : null;
      slot.under = null;
      slot.fader = taker && taker !== prev ? taker : null;
      slot.inverse = false;
      // Intensity goes back to its start values; the other families keep the value of the cue
      // that left
      if (f !== FAMILIES.INTENSITY && prev) slot.keptFrom = prev.cue;
    }
    anchor(slot);
    if (!slot.live) {
      slot.live = true;
      this.liveSlots.push(slot);
    }
  },

  /**
   * A token starts fading out: each slot it holds blends into what it hands back to (the next
   * holder reaching it, else rest)
   *
   * @private
   * @param {ClaimToken} token
   */
  handBack(token) {
    token.slots.forEach((slot) => {
      if (slot.top === token) this.retarget(slot, token);
    });
    this.revealUnder(token);
  },

  /**
   * A group top starting (or stopping) to fade out: the fixtures it doesn't reach show the look
   * under it again along its fade-out (or go back to rest)
   *
   * @private
   * @param {ClaimToken} token
   */
  revealUnder(token) {
    const affected = new Set();
    for (let f = 0; f < FAMILY_COUNT; f++) {
      if (token.families[f] && token.stage[f][0] === token) {
        this.stackSlots(token.stage[f], f, affected);
      }
    }
    token.slots.forEach((slot) => affected.delete(slot));
    if (affected.size) this.refresh(affected, token.stage);
  },

  /**
   * Aims a slot held by a fading-out token at the token that takes it after
   *
   * @private
   * @param {Object} slot
   * @param {ClaimToken} token the fading-out holder
   */
  retarget(slot, token) {
    const f = slot.family;
    const { cands, channels } = slot;
    let best = null;
    for (let i = 0; i < cands.length; i++) {
      const candidate = cands[i];
      const stack = candidate.stage[f];
      const holder = stack[0] === token ? stack[1] : stack[0];
      if (candidate !== token && holder === candidate && (!best || outranks(candidate, best))) {
        best = candidate;
      }
    }
    slot.under = best;
    slot.fader = token;
    slot.inverse = false;
    for (let j = 0; j < channels.length; j++) channels[j].fromValue = current(channels[j]);
    anchor(slot);
  },

  /**
   * A token fading out is played again: each slot it holds fades back in from the stage
   *
   * @private
   * @param {ClaimToken} token
   */
  fadeBack(token) {
    token.slots.forEach((slot) => {
      if (slot.top === token) anchor(slot);
    });
    this.revealUnder(token);
  },

  /**
   * Queues the tokens of a group that Replace tokens cover entirely
   *
   * @private
   * @param {Array<Array>} stage the group's family stacks
   */
  checkReplaced(stage) {
    for (let f = 0; f < FAMILY_COUNT; f++) {
      const stack = stage[f];
      for (let i = 1; i < stack.length; i++) {
        if (!stack[i].owner && this.isReplaced(stack[i])) this.pendingOff.add(stack[i]);
      }
    }
  },

  /**
   * Whether every family a token uses is held in its group by a Replace token ranked above it
   * (not a flash). A chase's token is only replaced by its own chase's: covered by anything
   * else, it runs on underneath
   *
   * @private
   * @param {ClaimToken} token
   * @returns {Boolean}
   */
  isReplaced(token) {
    let uses = false;
    for (let f = 0; f < FAMILY_COUNT; f++) {
      if (token.families[f]) {
        uses = true;
        const holder = token.stage[f][0];
        if (holder === token || holder.layer || holder.temporary || holder.owner
          || !outranks(holder, token)
          || (token.chase && holder.chase !== token.chase)) return false;
      }
    }
    return uses;
  },

  /**
   * Turns off the queued tokens still covered entirely, once their replacers have faded in
   *
   * @private
   */
  turnOffReplaced() {
    this.pendingOff.forEach((token) => {
      if (!token.alive || !this.isReplaced(token)) {
        this.pendingOff.delete(token);
        return;
      }
      for (let f = 0; f < FAMILY_COUNT; f++) {
        const holder = token.stage[f][0];
        if (token.families[f] && (holder.factor < 1 || holder.releasing)) return;
      }
      this.pendingOff.delete(token);
      token.cue.letGo(token);
    });
  },

  /**
   * Sets a cue's held families (the tile's lit icons): those one of its tokens shows on a fixture
   *
   * @private
   * @param {Object} cue the cue (raw)
   */
  updateHeld(cue) {
    const held = cue && cue.heldFamilies;
    if (!held) return;
    const { claims } = cue;
    for (let f = 0; f < FAMILY_COUNT; f++) {
      held[f] = claims.some((token) => token.alive && token.shown[f] > 0);
    }
  },
};

export default Claims;
