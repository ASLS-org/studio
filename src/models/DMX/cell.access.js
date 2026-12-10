/**
 * Colour and Pan/Tilt access per cell, shared by fixtures and scene fixture values. Works on a
 * fixture's channels (`attribute`, `kind`, `color`, `cell`, `isFine`, `fineIndexes`) and reads or
 * writes values through callbacks, so each caller keeps its own storage.
 *
 * `cells` is a list of cell names, or null for all cells. A selection whose cells have no colour
 * (or Pan/Tilt) channel of their own falls back to the whole fixture's.
 */

const RGB = ['Red', 'Green', 'Blue'];
const CMY = ['Cyan', 'Magenta', 'Yellow'];
const WHITE = 'White';
const MIXING_ATTRIBUTE = /^Color(Add|Sub|RGB)_/;
const MAX = 255;

/**
 * Whether a channel mixes colour (RGB, CMY or white), not a wheel or a macro
 *
 * @public
 * @param {Object} channel Fixture channel
 * @returns {Boolean} Whether it mixes colour
 */
export function isMixingChannel(channel) {
  return !channel.isFine && Boolean(channel.color) && MIXING_ATTRIBUTE.test(channel.attribute)
    && (RGB.includes(channel.color) || CMY.includes(channel.color) || channel.color === WHITE);
}

/**
 * Whether a channel is a coarse Pan or Tilt channel
 *
 * @public
 * @param {Object} channel Fixture channel
 * @param {String} axis `Pan` or `Tilt`
 * @returns {Boolean} Whether it is
 */
export function isAxisChannel(channel, axis) {
  return !channel.isFine && (channel.attribute === axis || channel.kind === axis);
}

/**
 * Indexes of the channels matching a test in the selected cells, or in the whole fixture when the
 * selected cells have none
 *
 * @param {Array<Object>} channels Fixture channels
 * @param {?Array<String>} cells Selected cells, null for all
 * @param {Function} test Channel test
 * @returns {Array<Number>} Channel indexes
 */
function targets(channels, cells, test) {
  const all = [];
  for (let i = 0; i < channels.length; i++) if (test(channels[i])) all.push(i);
  if (!cells) return all;
  const own = all.filter((i) => cells.includes(channels[i].cell));
  return own.length ? own : all.filter((i) => !channels[i].cell);
}

/**
 * Target channel indexes grouped by cell (whole-fixture channels together), in channel order
 *
 * @param {Array<Object>} channels Fixture channels
 * @param {Array<Number>} indexes Channel indexes
 * @returns {Array<Array<Number>>} Groups
 */
function byCell(channels, indexes) {
  const groups = new Map();
  indexes.forEach((i) => {
    const key = channels[i].cell || '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(i);
  });
  return [...groups.values()];
}

/**
 * Reads the colour of the first selected cell (RGB 0-255): CMY inverted, white added to red,
 * green and blue
 *
 * @public
 * @param {Array<Object>} channels Fixture channels
 * @param {?Array<String>} cells Selected cells, null for all
 * @param {Function} read `(index) => value` DMX value of a channel
 * @returns {Array<Number>} RGB
 */
export function readColor(channels, cells, read) {
  const rgb = [0, 0, 0];
  const [group] = byCell(channels, targets(channels, cells, isMixingChannel));
  if (!group) return rgb;
  let white = 0;
  group.forEach((i) => {
    const { color } = channels[i];
    if (RGB.includes(color)) rgb[RGB.indexOf(color)] = read(i);
    else if (CMY.includes(color)) rgb[CMY.indexOf(color)] = MAX - read(i);
    else if (color === WHITE) white = read(i);
  });
  return rgb.map((v) => Math.min(v + white, MAX));
}

/**
 * Channels whose value picks a colour: colour wheels and colour macros
 *
 * @constant {RegExp} COLOUR_PICK_ATTRIBUTE
 */
const COLOUR_PICK_ATTRIBUTE = /^Color\d|^ColorMacro/;

/**
 * A channel's capability at a DMX value: a fixture channel's lookup, else a profile channel's
 *
 * @param {Object} channel fixture or profile channel
 * @param {Number} dmx DMX value 0-255
 * @returns {?Object} capability
 */
function capabilityAt(channel, dmx) {
  if (channel.getCapability) return channel.getCapability(dmx);
  const index = channel.lookup ? channel.lookup[dmx] : -1;
  return index >= 0 ? channel.capabilities[index] : null;
}

/**
 * RGB 0-255 of a CSS hex colour (`#rrggbb`), null when it isn't one
 *
 * @param {?String} hex
 * @returns {?Array<Number>}
 */
function hexRgb(hex) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!match) return null;
  return [0, 2, 4].map((at) => parseInt(match[1].slice(at, at + 2), 16));
}

/**
 * The colour of the light of the first selected cell (RGB 0-255), as the visualizer draws it
 * (plugins/visualizer/geometry_fixture.js): a colour macro's colour over everything; on a fixture
 * mixing additively its mix, else a wheel slot's colour while the mix is off; otherwise white (or
 * the CMY mix) through the wheel slot's colour. An open slot or a spinning wheel gives no colour;
 * a value between two slots gives the slot before (as the visualizer)
 *
 * @public
 * @param {Array<Object>} channels Fixture channels
 * @param {Object} wheels The fixture's wheels (profile `wheels`), by name
 * @param {?Array<String>} cells Selected cells, null for all
 * @param {Function} read `(index) => value` DMX value of a channel
 * @returns {Array<Number>} RGB
 */
export function lightColour(channels, wheels, cells, read) {
  const mixing = targets(channels, cells, isMixingChannel);
  const mix = mixing.length ? readColor(channels, cells, read) : null;
  const additive = mixing.some((i) => RGB.includes(channels[i].color));
  let macro = null;
  let slot = null;
  targets(channels, cells, (c) => !c.isFine && COLOUR_PICK_ATTRIBUTE.test(c.attribute || ''))
    .forEach((i) => {
      const dmx = Math.min(Math.max(Math.round(read(i)) || 0, 0), MAX);
      const capability = capabilityAt(channels[i], dmx);
      if (!capability || !capability.getValue) return;
      const value = capability.getValue(dmx);
      if (capability.type === 'ColorPreset') {
        const colour = hexRgb(Array.isArray(value.color) ? value.color[0] : value.color);
        if (colour) macro = colour;
      } else if (capability.type === 'WheelSlot') {
        const wheel = wheels && wheels[value.wheel || channels[i].name];
        const found = wheel && wheel.slots[Math.floor(value.slotNumber) - 1];
        const colour = found && found.type === 'Color' && found.colors && hexRgb(found.colors[0]);
        if (colour) slot = colour;
      }
    });
  if (macro) return macro;
  if (additive) {
    if (mix.some((v) => v > 0)) return mix;
    return slot || [0, 0, 0];
  }
  const base = mix || [MAX, MAX, MAX];
  return slot ? base.map((v, c) => Math.round((v * slot[c]) / MAX)) : base;
}

/**
 * Writes a colour (RGB 0-255) to the selected cells: CMY inverted; on a cell with a white channel,
 * white takes the smallest of red, green and blue and they keep the rest
 *
 * @public
 * @param {Array<Object>} channels Fixture channels
 * @param {Array<Number>} rgb Colour
 * @param {?Array<String>} cells Selected cells, null for all
 * @param {Function} write `(index, value)` writes a channel's DMX value
 */
export function writeColor(channels, rgb, cells, write) {
  byCell(channels, targets(channels, cells, isMixingChannel)).forEach((group) => {
    const hasWhite = group.some((i) => channels[i].color === WHITE);
    const hasRgb = group.some((i) => RGB.includes(channels[i].color));
    const white = hasWhite && hasRgb ? Math.min(rgb[0], rgb[1], rgb[2]) : 0;
    group.forEach((i) => {
      const { color } = channels[i];
      if (RGB.includes(color)) write(i, rgb[RGB.indexOf(color)] - white);
      else if (CMY.includes(color)) write(i, MAX - rgb[CMY.indexOf(color)]);
      else if (color === WHITE) write(i, hasRgb ? white : Math.min(rgb[0], rgb[1], rgb[2]));
    });
  });
}

/**
 * Reads Pan and Tilt (coarse and fine, 0-255) of the first selected cell that has them
 *
 * @public
 * @param {Array<Object>} channels Fixture channels
 * @param {?Array<String>} cells Selected cells, null for all
 * @param {Function} read `(index) => value` DMX value of a channel
 * @returns {{pan: Number, panFine: Number, tilt: Number, tiltFine: Number}} Pan/Tilt
 */
export function readPanTilt(channels, cells, read) {
  const result = {
    pan: 0, panFine: 0, tilt: 0, tiltFine: 0,
  };
  [['Pan', 'pan'], ['Tilt', 'tilt']].forEach(([axis, key]) => {
    const [first] = targets(channels, cells, (c) => isAxisChannel(c, axis));
    if (first === undefined) return;
    result[key] = read(first);
    const fine = channels[first].fineIndexes || [];
    if (fine.length) result[`${key}Fine`] = read(fine[0]);
  });
  return result;
}

/**
 * Writes Pan and Tilt (coarse and fine, 0-255) to the selected cells, coarse channels before
 * their fine channels
 *
 * @public
 * @param {Array<Object>} channels Fixture channels
 * @param {{pan: Number, panFine: Number, tilt: Number, tiltFine: Number}} value Pan/Tilt
 * @param {?Array<String>} cells Selected cells, null for all
 * @param {Function} write `(index, value)` writes a channel's DMX value
 */
export function writePanTilt(channels, value, cells, write) {
  [['Pan', 'pan'], ['Tilt', 'tilt']].forEach(([axis, key]) => {
    targets(channels, cells, (c) => isAxisChannel(c, axis)).forEach((i) => {
      write(i, value[key] || 0);
      (channels[i].fineIndexes || []).forEach((f) => write(f, value[`${key}Fine`] || 0));
    });
  });
}

/**
 * Whether the selected cells (or the whole fixture) have colour mixing channels
 *
 * @public
 * @param {Array<Object>} channels Fixture channels
 * @param {?Array<String>} [cells=null] Selected cells, null for all
 * @returns {Boolean} Whether they have
 */
export function hasMixing(channels, cells = null) {
  return targets(channels, cells, isMixingChannel).length > 0;
}

/**
 * Whether the selected cells (or the whole fixture) have Pan and Tilt channels
 *
 * @public
 * @param {Array<Object>} channels Fixture channels
 * @param {?Array<String>} [cells=null] Selected cells, null for all
 * @returns {Boolean} Whether they have
 */
export function hasPanTilt(channels, cells = null) {
  return targets(channels, cells, (c) => isAxisChannel(c, 'Pan')).length > 0
    && targets(channels, cells, (c) => isAxisChannel(c, 'Tilt')).length > 0;
}

/**
 * Angle range (degrees) of a fixture's Pan or Tilt channel, from its profile's capabilities
 *
 * @public
 * @param {Object} fixture Fixture
 * @param {String} kind 'Pan' or 'Tilt'
 * @returns {?Number} null when the profile gives no angles
 */
export function angleRange(fixture, kind) {
  const channels = fixture?.mode?.channels || [];
  const channel = channels.find((c) => !c.isFine && (c.attribute === kind || c.type === kind));
  if (!channel) return null;
  const key = kind.toLowerCase();
  let min = Infinity;
  let max = -Infinity;
  (channel.capabilities || []).forEach((capability) => {
    const entity = capability.entities && capability.entities[key];
    if (!entity) return;
    [entity.start, entity.end, entity.value].forEach((v) => {
      if (Number.isFinite(v)) {
        min = Math.min(min, v);
        max = Math.max(max, v);
      }
    });
  });
  return max > min ? max - min : null;
}
