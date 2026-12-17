/**
 * Claims: how playing cues share the stage (the merge engine).
 *
 * Channels with a family (families.js) are decided per fixture and family, in a slot:
 * - each play of a cue (a standalone start, a chase item entering) holds a token;
 * - tokens rank by press: the operator's action (a cue played, a flash held, a chase or Master row
 *   started), then by take order within one press (a chase's items share their chase's press, so
 *   a loop never outranks what was pressed after the chase);
 * - each slot keeps the tokens that wrote to it as its layers, oldest press first: on each fixture,
 *   the last press wins, whatever group it comes from (the group's family stacks only rank its
 *   tokens for the UI: NOW, Covered);
 * - while a cue writes (between open and close), Fixture.setChannel stores its values in its
 *   token; after the tick's cues, settle() folds each live slot's layers upward from the topmost
 *   one held at full (or rest): each layer brings the value toward its own by its fade factor. No
 *   value is remembered between ticks, so nothing jumps when cues start, stop or reverse; snap
 *   channels (wheels, shutters) take the highest showing layer's value.
 *
 * Layers change only on events: a token placed (its first write, or what it drives changed) or
 * released. A Replace token turns off a cue once it covers it on every fixture, faded in; Layer and
 * flash tokens never do, and a chase's tokens are only turned off by their own chase's: covered by
 * anything else, a chase runs underneath and shows again when that stops. A family nobody plays
 * rests: Intensity at its rest level, the others keep their values (`fromValue`, the kept value,
 * taken when the last layer playing lets go). Channels with no family follow the newest writer.
 *
 * Per tick: one Map write per value a cue writes, one fold per live slot's channel (a multiply per
 * layer above the one held at full). Tokens and layer changes are made only on events.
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
    // Families it uses, slots it is a layer of, and how many slots it tops, per family
    this.families = [false, false, false, false];
    this.slots = [];
    this.shown = [0, 0, 0, 0];
    // A chase's owner: the slots its Replace lanes reach (`reach`, decides hand-overs) and the
    // slots it is a layer of once an item of its chase filled them (`slots`, as a Set too)
    this.owner = false;
    this.reach = null;
    this.slotSet = null;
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
 * What a channel's fold starts from under its layers: the value it keeps (`fromValue`); for
 * Intensity while no layer plays, that value going to rest along the layers fading out
 *
 * @param {Object} slot
 * @param {Object} channel
 * @param {Number} decay how much of the kept Intensity is left (1: all, 0: at rest)
 * @returns {Number}
 */
function baseValue(slot, channel, decay) {
  if (!slot.kept || slot.family !== FAMILIES.INTENSITY) return channel.fromValue;
  const rest = channel.restValue;
  return rest + (channel.fromValue - rest) * decay;
}

/**
 * The highest factor among a slot's layers fading out (owners aside)
 *
 * @param {Array<ClaimToken>} layers
 * @param {?ClaimToken} [except] a token left out
 * @returns {Number}
 */
function fadingOut(layers, except = null) {
  let factor = 0;
  for (let k = 0; k < layers.length; k++) {
    const layer = layers[k];
    if (layer !== except && !layer.owner && layer.alive && layer.releasing
      && layer.factor > factor) factor = layer.factor;
  }
  return factor;
}

/**
 * Whether a layer holds its slot at full (the fold starts there): a chase's owner, or a token
 * faded in and not fading out
 *
 * @param {ClaimToken} token
 * @returns {Boolean}
 */
function opaque(token) {
  return token.owner || (token.factor >= 1 && !token.releasing);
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
 * Inserts a token in a family stack, by rank, highest first
 *
 * @param {Array<ClaimToken>} stack
 * @param {ClaimToken} token
 */
function insertRanked(stack, token) {
  let index = 0;
  while (index < stack.length && !outranks(token, stack[index])) index += 1;
  stack.splice(index, 0, token);
}

/**
 * Inserts a token in a slot's layers, by rank, oldest first
 *
 * @param {Array<ClaimToken>} layers
 * @param {ClaimToken} token
 */
function insertLayer(layers, token) {
  let index = layers.length;
  while (index > 0 && outranks(layers[index - 1], token)) index -= 1;
  layers.splice(index, 0, token);
}

/**
 * Where a slot's fold starts: the index of its topmost layer held at full, -1 for rest
 *
 * @param {Array<ClaimToken>} layers
 * @returns {Number}
 */
function baseOf(layers) {
  let b = layers.length - 1;
  while (b >= 0 && !opaque(layers[b])) b -= 1;
  return b;
}

/**
 * A channel's value from its slot's layers: from the base (a layer held at full, an owner's rest,
 * else rest) upward, each layer brought in by its factor. While the slot keeps (no layer playing,
 * only layers fading out), a family that keeps (not Intensity) stays at its kept value. A snap
 * channel takes the highest layer still showing
 *
 * @param {Object} slot
 * @param {Object} channel
 * @param {Number} b the base index (`baseOf`)
 * @param {Number} base the value under the fold's first layer (rest when 0 is given as 0)
 * @returns {Number}
 */
function fold(slot, channel, b, base) {
  const { layers } = slot;
  const keeps = slot.kept && slot.family !== FAMILIES.INTENSITY;
  if (channel.snap) {
    for (let k = layers.length - 1; k > b; k--) {
      const layer = layers[k];
      if (layer.factor > 0 && !(keeps && layer.releasing)) return valueOf(layer, channel);
    }
    return b >= 0 && !layers[b].owner ? valueOf(layers[b], channel) : base;
  }
  let v = b >= 0 && !layers[b].owner ? valueOf(layers[b], channel) : base;
  for (let k = b + 1; k < layers.length; k++) {
    const layer = layers[k];
    if (!(keeps && layer.releasing)) v += (valueOf(layer, channel) - v) * layer.factor;
  }
  return v;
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
   * Slots written each tick: with layers, or written once more after the last left (reused array)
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
   * Chases taken over by chases pressed later (Group.handOver), stopped once nothing of them shows:
   * chase -> the chases taking it over
   *
   * @type {Map<Object, Array<Object>>}
   */
  pendingStops: new Map(),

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
   * A chase's ownership of the fixtures its Replace lanes reach while it plays: a token ranked with
   * the chase's press (below its own items, taken after it), with no values. It joins a slot as an
   * opaque layer (rest, or the kept value) once an item of its chase is in at full there, so an
   * earlier chase never shows through between its steps, and its first item still fades in over
   * what was there. It only covers: it never turns a cue off, and nothing turns it off (`release`
   * it when the chase stops)
   *
   * @public
   * @param {Array<Array>} stage the group's family stacks
   * @param {Array<Boolean>} families the families owned, by index
   * @param {Number} stamp the chase's press
   * @param {Object} chase the chase (raw)
   * @param {Set<Object>} reach the slots its Replace lanes reach
   * @returns {ClaimToken}
   */
  own(stage, families, stamp, chase, reach) {
    this.seq += 1;
    const token = markRaw(new ClaimToken({ stage }, stamp, this.seq, { chase }));
    token.cue = null;
    token.owner = true;
    token.placed = true;
    token.families = families.slice();
    token.reach = reach;
    token.slotSet = new Set();
    this.tokens.add(token);
    for (let f = 0; f < FAMILY_COUNT; f++) {
      if (token.families[f]) insertRanked(stage[f], token);
    }
    return token;
  },

  /**
   * A token pressed again (a cue fading out played again): it ranks as a new press, on top of its
   * slots. Covered somewhere, it starts again from nothing (factor 0, its cue fades it in from the
   * stage), each slot's fold set to go on from the stage
   *
   * @public
   * @param {?ClaimToken} token
   * @returns {Boolean} whether something was above it on one of its slots (it was covered there)
   */
  raise(token) {
    if (!token || !token.alive) return false;
    let above = false;
    token.slots.forEach((slot) => {
      if (slot.layers[slot.layers.length - 1] !== token) above = true;
    });
    if (above) token.factor = 0;
    token.stamp = this.press();
    this.seq += 1;
    token.seq = this.seq;
    for (let f = 0; f < FAMILY_COUNT; f++) {
      if (token.families[f]) {
        removeFrom(token.stage[f], token);
        insertRanked(token.stage[f], token);
      }
    }
    token.slots.forEach((slot) => {
      removeFrom(slot.layers, token);
      insertLayer(slot.layers, token);
      this.fromStage(slot);
    });
    this.refresh(new Set(token.slots), null);
    return above;
  },

  /**
   * Sets what a playing slot's fold starts from so it gives what the stage shows now (the fold is
   * linear in it): after its layers changed order. A slot whose fold starts on a layer held at
   * full, or that keeps, is left as it is
   *
   * @private
   * @param {Object} slot
   */
  fromStage(slot) {
    if (slot.kept) return;
    const { layers, channels } = slot;
    const b = baseOf(layers);
    if (b >= 0 && !layers[b].owner) return;
    for (let j = 0; j < channels.length; j++) {
      const channel = channels[j];
      const from0 = fold(slot, channel, b, 0);
      const scale = fold(slot, channel, b, 1) - from0;
      // Not clamped: only what is written is (a value out of range under a layer fading in)
      if (scale > 0.001) channel.fromValue = (current(channel) - from0) / scale;
    }
  },

  /**
   * Whether a token plays but shows nowhere: it uses a family, and on every fixture it reaches a
   * token pressed after it is on top. Read by the UI, never per tick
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
   * What shows instead of a token, per family it uses and doesn't show: the top layer of one of its
   * slots. Read by the UI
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
        const slot = token.slots.find((s) => s.family === f && s.layers.length
          && s.layers[s.layers.length - 1] !== token);
        const by = slot ? slot.layers[slot.layers.length - 1] : null;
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
   * updates what its slots keep when it starts or stops fading out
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
      token.slots.forEach((slot) => this.updateKept(slot));
    }
  },

  /**
   * Puts a token in its group's family stacks and in its slots' layers, from what it wrote last
   * pass (values it no longer writes are dropped)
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
      removeFrom(slot.layers, token);
      affected.add(slot);
    });
    slots.forEach((slot) => {
      if (slot.layers.indexOf(token) < 0) insertLayer(slot.layers, token);
      affected.add(slot);
    });
    for (let f = 0; f < FAMILY_COUNT; f++) {
      const stack = token.stage[f];
      if (token.families[f] && !families[f]) removeFrom(stack, token);
      else if (!token.families[f] && families[f]) insertRanked(stack, token);
    }
    token.families = families;
    token.slots = [...slots];
    token.placed = true;
    this.refresh(affected, token);
  },

  /**
   * Releases a token: each slot it was a layer of shows what is left, else rests
   *
   * @public
   * @param {?ClaimToken} token
   */
  release(token) {
    if (!token || !token.alive) return;
    token.alive = false;
    this.tokens.delete(token);
    this.pendingOff.delete(token);
    for (let f = 0; f < FAMILY_COUNT; f++) {
      if (token.families[f]) removeFrom(token.stage[f], token);
    }
    const affected = new Set(token.slots);
    token.slots.forEach((slot) => {
      // Let go at once while it still shows: a family that keeps keeps what the stage showed
      this.updateKept(slot, token);
      removeFrom(slot.layers, token);
    });
    token.slots = [];
    if (token.slotSet) token.slotSet.clear();
    this.refresh(affected, null);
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
    this.pendingStops.clear();
    this.liveSlots.forEach((slot) => {
      slot.live = false;
      slot.layers.length = 0;
      slot.top = null;
      slot.kept = true;
      slot.k0 = 0;
    });
    this.liveSlots.length = 0;
    this.writer = null;
  },

  /**
   * Writes the live slots, once the tick's cues ran: each channel folded from its slot's layers.
   * Turns off the cues Replace tokens covered entirely once those have faded in, stops the chases
   * taken over once nothing of them shows, and lets an owner join a slot its chase's item filled
   *
   * @public
   */
  settle() {
    if (this.pendingOff.size) this.turnOffReplaced();
    if (this.pendingStops.size) this.stopTakenOver();
    const slots = this.liveSlots;
    for (let i = slots.length - 1; i >= 0; i--) {
      const slot = slots[i];
      const { layers, channels } = slot;
      const n = layers.length;
      if (n) {
        // An item of a chase in at full: its chase's owner joins under it (earlier chases stay
        // hidden there between its steps)
        const top = layers[n - 1];
        const owner = top.chase && !top.layer && !top.owner && top.factor >= 1 && !top.releasing
          ? top.chase.owner : null;
        if (owner && owner.alive && !owner.slotSet.has(slot)) this.join(owner, slot);
      }
      const b = baseOf(layers);
      slot.base = b;
      // Intensity no layer plays: what it kept goes to rest along the layers fading out
      let decay = 1;
      if (slot.kept && slot.family === FAMILIES.INTENSITY) {
        const left = fadingOut(layers);
        decay = slot.k0 > 0 ? Math.min(1, left / slot.k0) : 0;
      }
      for (let j = 0; j < channels.length; j++) {
        const channel = channels[j];
        writeChannel(channel, fold(slot, channel, b, baseValue(slot, channel, decay)));
      }
      if (!layers.length) {
        // At rest: free for edits until a cue takes it again
        slot.live = false;
        slots[i] = slots[slots.length - 1];
        slots.pop();
      }
    }
  },

  /**
   * Puts a chase's owner in a slot, as a layer
   *
   * @private
   * @param {ClaimToken} owner
   * @param {Object} slot
   */
  join(owner, slot) {
    insertLayer(slot.layers, owner);
    owner.slots.push(slot);
    owner.slotSet.add(slot);
    this.refresh(new Set([slot]), null);
  },

  /**
   * What a slot keeps: once no layer plays (only layers fading out, or none), Colour, Position and
   * Beam hold the stage's values (`fromValue`) and say which cue left them, and Intensity goes to
   * rest along the layers fading out (from their factor now, `k0`). When a layer plays again, the
   * value its fold starts from is set so it goes on from the stage
   *
   * @private
   * @param {Object} slot
   * @param {?ClaimToken} [leaving] a token being let go (counted out)
   */
  updateKept(slot, leaving = null) {
    const { layers } = slot;
    let plays = false;
    let last = null;
    for (let k = 0; k < layers.length; k++) {
      const layer = layers[k];
      if (layer !== leaving && !layer.owner && layer.alive) {
        if (!layer.releasing) plays = true;
        last = layer;
      }
    }
    if (leaving && !leaving.owner) last = last || leaving;
    if (!plays && !slot.kept) {
      slot.kept = true;
      const { channels } = slot;
      if (slot.family === FAMILIES.INTENSITY) {
        slot.k0 = fadingOut(layers, leaving);
        return;
      }
      for (let j = 0; j < channels.length; j++) channels[j].fromValue = current(channels[j]);
      if (last && last.cue) slot.keptFrom = last.cue;
    } else if (plays && slot.kept) {
      // Intensity: the kept value as far as it has gone to rest
      if (slot.family === FAMILIES.INTENSITY) {
        const decay = slot.k0 > 0 ? Math.min(1, fadingOut(layers) / slot.k0) : 0;
        slot.channels.forEach((channel) => {
          channel.fromValue = baseValue(slot, channel, decay);
        });
      }
      slot.kept = false;
      // The fold is linear in what it starts from: start it where the stage is
      this.fromStage(slot);
    }
  },

  /**
   * Refreshes slots whose layers changed: their top (for the UI, Covered and the cue pool's chips)
   * and their place in the live slots; then queues what Replace tokens now cover
   *
   * @private
   * @param {Set<Object>} affected
   * @param {?ClaimToken} token the token placed, if any (its slots' kept state follows it)
   */
  refresh(affected, token) {
    const touched = new Set();
    affected.forEach((slot) => {
      if (token) this.updateKept(slot);
      this.refreshSlot(slot, touched);
    });
    touched.forEach((t) => this.updateHeld(t.cue));
    this.checkReplaced(affected);
  },

  /**
   * A slot's top: its highest layer (null under an owner, or with none)
   *
   * @private
   * @param {Object} slot
   * @param {Set<ClaimToken>} touched tokens whose shown counts changed
   */
  refreshSlot(slot, touched) {
    const f = slot.family;
    const { layers } = slot;
    const highest = layers.length ? layers[layers.length - 1] : null;
    const best = highest && !highest.owner ? highest : null;
    const prev = slot.top;
    if (best !== prev) {
      slot.top = best;
      if (prev) {
        prev.shown[f] -= 1;
        touched.add(prev);
      }
      if (best) {
        best.shown[f] += 1;
        touched.add(best);
      }
    }
    if (best && !best.releasing) slot.keptFrom = null;
    if (!slot.live) {
      slot.live = true;
      this.liveSlots.push(slot);
    }
  },

  /**
   * Queues the layers of some slots that Replace tokens cover on every fixture
   *
   * @private
   * @param {Set<Object>} slots
   */
  checkReplaced(slots) {
    slots.forEach((slot) => {
      const { layers } = slot;
      for (let k = 0; k < layers.length - 1; k++) {
        const layer = layers[k];
        if (!layer.owner && !this.pendingOff.has(layer) && this.isReplaced(layer)) {
          this.pendingOff.add(layer);
        }
      }
    });
  },

  /**
   * Whether a layer replaces a token: a Replace token pressed after it (not a flash, not an owner;
   * for a chase's item, one of its own chase)
   *
   * @private
   * @param {ClaimToken} layer
   * @param {ClaimToken} token
   * @returns {Boolean}
   */
  replaces(layer, token) {
    return layer.alive && !layer.layer && !layer.temporary && !layer.owner
      && outranks(layer, token) && (!token.chase || layer.chase === token.chase);
  },

  /**
   * Whether every slot a token is a layer of has a Replace token above it (see `replaces`); with
   * `full`, faded in
   *
   * @private
   * @param {ClaimToken} token
   * @param {Boolean} [full]
   * @returns {Boolean}
   */
  isReplaced(token, full = false) {
    const { slots } = token;
    if (!slots.length) return false;
    for (let i = 0; i < slots.length; i++) {
      const { layers } = slots[i];
      let found = false;
      for (let k = layers.length - 1; k >= 0 && !found; k--) {
        const layer = layers[k];
        if (layer === token) break;
        if (this.replaces(layer, token) && (!full || (layer.factor >= 1 && !layer.releasing))) {
          found = true;
        }
      }
      if (!found) return false;
    }
    return true;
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
      if (!this.isReplaced(token, true)) return;
      this.pendingOff.delete(token);
      token.cue.letGo(token);
    });
  },

  /**
   * Queues a chase to stop once nothing of it shows (its items and owner each under a layer held at
   * full), as long as the chases taking it over play
   *
   * @public
   * @param {Object} chase the chase, as its pool holds it (stopping it updates its cell)
   * @param {Array<Object>} by the chases taking it over
   */
  stopWhenHidden(chase, by) {
    this.pendingStops.set(chase, by);
  },

  /**
   * Whether a token shows nowhere: on each of its slots, a layer above it is held at full
   *
   * @private
   * @param {?ClaimToken} token
   * @returns {Boolean}
   */
  hidden(token) {
    if (!token || !token.alive) return true;
    return token.slots.every((slot) => {
      const { layers } = slot;
      const at = layers.indexOf(token);
      for (let k = layers.length - 1; k > at; k--) if (opaque(layers[k])) return true;
      return false;
    });
  },

  /**
   * Stops the chases taken over whose looks no longer show anywhere
   *
   * @private
   */
  stopTakenOver() {
    this.pendingStops.forEach((by, chase) => {
      if (!chase.state || by.some((c) => !c.state)) {
        this.pendingStops.delete(chase);
        return;
      }
      const lanes = chase.cues;
      for (let i = 0; i < lanes.length; i++) {
        const { play } = lanes[i];
        if (play && play.claim && !this.hidden(play.claim)) return;
      }
      if (!this.hidden(chase.owner)) return;
      this.pendingStops.delete(chase);
      chase.cue(false);
    });
  },

  /**
   * Updates a cue's held families (cue pool chips): those one of its tokens shows on stage
   *
   * @public
   * @param {?Object} cue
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
