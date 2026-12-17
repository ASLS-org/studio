import { markRaw } from '../utils/reactivity';
import Channel from './channel.model';
import Claims from './claims';
import Programmer from './programmer';
import { familyOf, scaleOf, snapOf } from './families';
import { PROFILE_SOURCES, resolveModeName } from '../fixtures/fixture.profile';
import modeCells from '../fixtures/fixture.cells';
import {
  hasMixing, isAxisChannel, lightColour, readColor, readPanTilt, writeColor, writePanTilt,
} from './cell.access';
import EventBus from '../../plugins/eventbus';
import History from './history';

/**
 * Highest DMX channel value
 *
 * @constant
 * @type {Number}
 * @default
 */
const MAX_DMX_VALUE = 255;

/**
 * Default fixture name
 *
 * @constant
 * @type {Object}
 * @default
 */
const DEFAULT_FIXTURE_NAME = 'Unknown Fixture';

/**
 * Default fixture constructor data
 *
 * @constant
 * @type {Object}
 * @default
 */
const DEFAULT_FIXTURE_DATA = {
  profile: undefined,
  manufacturer: undefined,
  model: undefined,
  mode: undefined,
  id: 0,
  chStart: 0,
  universe: 0,
  position: {
    x: 0,
    y: 0,
    z: 0,
  },
  rotation: {
    x: 0,
    y: 0,
    z: 0,
  },
};

/**
 * @class
 * @classdesc Definition of a DMX512 Fixture model
 */
class Fixture {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Fixture';
  }

  /**
   * @param {Object} data Fixture initialisation data
   * @param {Object} data.profile Fixture profile (see models/fixtures/fixture.profile.js)
   * @param {Object} data.id Fixture's unique identifier
   * @param {Object} data.universe Fixture's DMX512 Universe
   * @param {Object} data.manufacturer Fixture manufacturer name as described in fixture_list.json
   * @param {Object} data.model Manufacturer's fixture model name as described in fixture_list.json
   * @param {String|Number} data.mode Name (or index) of the fixture's selected running mode
   * @param {Object} data.chStart FIxture's universe address/starting channel
   * @param {Number} [data.channelCount] Channel count saved with the show
   * @param {Object} data.position Fixture's position in 3D space
   * @param {Object} data.rotation Fixture's rotation in 3D space
   * @param {Boolean} [data.invertPan] Outputs 255 minus the pan value (see setupOutput)
   * @param {Boolean} [data.invertTilt] Outputs 255 minus the tilt value
   * @param {Boolean} [data.swapPanTilt] Outputs pan on the tilt channels and tilt on the pan ones
   */
  constructor(data = DEFAULT_FIXTURE_DATA) {
    if (!data.isStub) {
      History.created(this);
      this.profile = data.profile;
      this.source = data.profile.source || PROFILE_SOURCES.OFL;
      this.id = parseInt(data.id, 10);
      this.universe = parseInt(data.universe, 10);
      this.manufacturer = data.manufacturer;
      this.model = data.model;
      this.modeName = resolveModeName(data.profile, data.mode);
      this.wheels = {};
      this.name = data.name || DEFAULT_FIXTURE_NAME;
      this.category = data.category;
      this.chStart = parseInt(data.chStart, 10);
      // Channel count saved with the show (absent in showfiles saved before it existed)
      this.savedChannelCount = Number.isInteger(data.channelCount) ? data.channelCount : null;
      this.channels = [];
      this.quickChannelsAccessors = {};
      this._rotation = {
        x: 0,
        y: 0,
        z: 0,
      };
      this._position = data.position || {
        x: 0,
        y: 0,
        z: 0,
      };
      this.position = data.position || {
        x: this.id,
        y: this.universe,
        z: 10,
      };
      this.rotation = data.rotation || {
        x: 180,
        y: 0,
        z: 0,
      };
      // Output options (absent in showfiles saved before them: off)
      this._invertPan = !!data.invertPan;
      this._invertTilt = !!data.invertTilt;
      this._swapPanTilt = !!data.swapPanTilt;
      // Channels start at their home value (GDTF Default, 0 for OFL)
      this.parseFromProfile();
      // Parked channels (absent in showfiles saved before Park): channel index → DMX value. A
      // placeholder keeps them as saved, to save them back unchanged
      this._savedParked = data.parked || null;
      Object.entries(data.parked || {}).forEach(([index, value]) => {
        const channel = this.channels[Number(index)];
        if (channel) this.park(channel, value);
      });
    }
  }

  /** *******************************************
   * DESCRIPTION MODIFIERS                     *
   ******************************************** */

  set model(model) {
    if (History.on) History.record(this, 'model');
    this._model = model?.replace('.json', '');
  }

  get model() {
    return this._model;
  }

  /**
   * The fixture's name
   *
   * @type {String}
   */
  set name(name) {
    if (History.on) History.record(this, 'name');
    // Not `_name`: parseFromProfile keeps the fixture type's name there
    this._fixtureName = name;
  }

  get name() {
    return this._fixtureName;
  }

  get listable() {
    return {
      name: this.name,
      icon: 'movinghead',
      id: this.id,
      universe: this.universe,
      // Held fixtures say so after their address
      more: `${this.addressLabel}${this.heldMark}`,
    };
  }

  /**
   * The fixture's address as rows show it, `U0 - CH1` (DMX addresses read 1 to 512, stored from 0)
   *
   * @readonly
   * @type {String}
   */
  get addressLabel() {
    return `U${this.universe} - CH${this.chStart + 1}`;
  }

  /**
   * What a fixture row adds when the fixture is held by hand: " · prog", " · parked", both, or ''
   *
   * @readonly
   * @type {String}
   */
  get heldMark() {
    let mark = '';
    if (Programmer.holds(this)) mark += ' · prog';
    if (Programmer.state.parked.includes(this.id)) mark += ' · parked';
    return mark;
  }

  /**
   * How many of its channels are parked (fine channels not counted)
   *
   * @readonly
   * @type {Number}
   */
  get parkedCount() {
    return this.channels.filter((channel) => !channel.isFine && channel.parked !== null).length;
  }

  /**
   * Parks a channel: it outputs the value whatever plays, above the programmer, until unparked
   * (the fine channel takes the fraction). Saved with the show.
   *
   * @public
   * @param {Channel} channel
   * @param {Number} [value] DMX 0-255, its current output by default
   */
  park(channel, value = channel.output) {
    if (History.on) History.record(this, 'parked');
    // Written through this fixture's own list, so a change made from the UI reaches the views
    const own = this.channels[this.channels.indexOf(channel)];
    if (!own) return;
    const clamped = Math.min(Math.max(Number(value) || 0, 0), MAX_DMX_VALUE);
    const fine = own.fineChannels.length ? this.channels[own.fineChannels[0].id - 1] : null;
    if (fine) {
      fine.parked = Math.round((clamped % 1) * MAX_DMX_VALUE);
      own.parked = Math.floor(clamped);
    } else {
      own.parked = Math.round(clamped);
    }
    Programmer.trackParked(this);
  }

  /**
   * Frees a parked channel (and its fine channel)
   *
   * @public
   * @param {Channel} channel
   */
  unpark(channel) {
    if (History.on) History.record(this, 'parked');
    const own = this.channels[this.channels.indexOf(channel)];
    if (!own) return;
    own.parked = null;
    if (own.fineChannels.length) this.channels[own.fineChannels[0].id - 1].parked = null;
    Programmer.trackParked(this);
  }

  /**
   * Fixture's exportable show data chunk
   *
   * @readonly
   * @type {Object}
   */
  get showData() {
    return {
      id: this.id,
      model: this.model,
      category: this.category,
      manufacturer: this.manufacturer,
      name: this.name,
      universe: this.universe,
      chStart: this.chStart,
      channelCount: this.channels.length,
      mode: this.modeName,
      source: this.source,
      position: this.position,
      rotation: this.rotation,
      invertPan: this.invertPan,
      invertTilt: this.invertTilt,
      swapPanTilt: this.swapPanTilt,
      ...this.parkedData,
    };
  }

  /**
   * Parked channels as saved, `{ parked: { <channel index>: <value> } }`, or nothing
   *
   * @readonly
   * @type {Object}
   */
  /**
   * The parked channels as saved: channel index → DMX value (16-bit ones as one fractional value).
   * Setting it replaces every park (Undo puts a fixture's parks back this way)
   *
   * @type {Object}
   */
  set parked(parked) {
    if (History.on) History.record(this, 'parked');
    this.channels.forEach((channel) => {
      if (!channel.isFine && channel.parked !== null) this.unpark(channel);
    });
    Object.entries(parked || {}).forEach(([index, value]) => {
      const channel = this.channels[Number(index)];
      if (channel) this.park(channel, value);
    });
  }

  get parked() {
    return this.parkedData.parked || {};
  }

  get parkedData() {
    if (this.isPlaceholder) return this._savedParked ? { parked: this._savedParked } : {};
    const parked = {};
    this.channels.forEach((channel, index) => {
      if (!channel.isFine && channel.parked !== null) {
        const fine = channel.fineChannels[0];
        parked[index] = fine && fine.parked !== null
          ? channel.parked + fine.parked / MAX_DMX_VALUE
          : channel.parked;
      }
    });
    return Object.keys(parked).length ? { parked } : {};
  }

  /**
   * Whether the fixture stands in for a fixture type missing on this device (see
   * placeholderProfile): it keeps its patch, groups and scenes but has no channels to play
   *
   * @public
   * @readonly
   * @type {Boolean}
   */
  get isPlaceholder() {
    return Boolean(this.profile && this.profile.placeholder);
  }

  /**
   * Whether the fixture's channel count differs from the one saved with the show: the profile
   * changed since (for OFL modes with pixel channels, which used to drop them, shows saved before
   * the count existed count as changed)
   *
   * @public
   * @readonly
   * @type {Boolean}
   */
  get footprintChanged() {
    if (this.savedChannelCount !== null) return this.savedChannelCount !== this.channels.length;
    return Boolean(this.mode && this.mode.matrixInserts);
  }

  /** *******************************************
   * POSITION MODIFIERS                        *
   ******************************************** */

  /**
   * Tells the visualizer the fixture's position or rotation changed
   *
   * @private
   * @param {Boolean} [reattach=false] Whether the move/rotate gizmo should be re-attached to the
   * fixture (position tool edits), as opposed to loads and gizmo write-backs
   */
  emitPose(reattach = false) {
    EventBus.emit('fixture_pose', {
      id: this.id,
      position: this.position,
      rotation: { ...this._rotation },
      reattach,
    });
  }

  /**
   * Sets position (metres) and rotation (degrees) at once, telling the visualizer once, as an edit
   * (the gizmo follows)
   *
   * @public
   * @param {Object} position `{ x, y, z }`
   * @param {Object} rotation `{ x, y, z }`
   */
  setPose(position, rotation) {
    if (History.on) History.record(this, 'position');
    if (History.on) History.record(this, 'rotation');
    this._position = { x: position.x, y: position.y, z: position.z };
    this._rotation = {
      x: Fixture.degToRad(rotation.x),
      y: Fixture.degToRad(rotation.y),
      z: Fixture.degToRad(rotation.z),
    };
    this.emitPose(true);
  }

  /**
   * Fixture's X position in 3D space (meter)
   *
   * @type {Number}
   */
  set posX(xVal) {
    if (History.on) History.record(this, 'position');
    if (!Number.isNaN(xVal)) {
      this._position.x = xVal;
      this.emitPose(true);
    } else {
      this._position.x = this.position.x;
    }
  }

  get posX() {
    return this.position.x;
  }

  /**
   * Fixture's Y position in 3D space (meter)
   *
   * @type {Number}
   */
  set posY(yVal) {
    if (History.on) History.record(this, 'position');
    if (!Number.isNaN(yVal)) {
      this._position.y = yVal;
      this.emitPose(true);
    } else {
      this._position.y = this.position.y;
    }
  }

  get posY() {
    return this.position.y;
  }

  /**
   * Fixture's Z position in 3D space (meter)
   *
   * @type {Number}
   */
  set posZ(zVal) {
    if (History.on) History.record(this, 'position');
    if (!Number.isNaN(zVal)) {
      this._position.z = zVal;
      this.emitPose(true);
    } else {
      this._position.z = this.position.z;
    }
  }

  get posZ() {
    return this.position.z;
  }

  /**
   * Fixture's position in 3D space (meter)
   *
   * @type {Object}
   */
  set position(positionData) {
    if (History.on) History.record(this, 'position');
    this._position = {
      x: positionData.x,
      y: positionData.y,
      z: positionData.z, // Math.max(positionData.z, 0)
    };
    this.emitPose();
  }

  get position() {
    return {
      x: this._position.x,
      y: this._position.y,
      z: this._position.z,
    };
  }

  /**
   * Fixture's X rotation in 3D space (degree)
   *
   * @type {Number}
   */
  set rotX(xVal) {
    if (History.on) History.record(this, 'rotation');
    this._rotation.x = Fixture.degToRad(xVal);
    this.emitPose(true);
  }

  get rotX() {
    return this.rotation.x;
  }

  /**
   * Fixture's Y rotation in 3D space (degree)
   *
   * @type {Number}
   */
  set rotY(yVal) {
    if (History.on) History.record(this, 'rotation');
    this._rotation.y = Fixture.degToRad(yVal);
    this.emitPose(true);
  }

  get rotY() {
    return this.rotation.y;
  }

  /**
   * Fixture's Z rotation in 3D space (degree)
   *
   * @type {Number}
   */
  set rotZ(zVal) {
    if (History.on) History.record(this, 'rotation');
    this._rotation.z = Fixture.degToRad(zVal);
    this.emitPose(true);
  }

  get rotZ() {
    return this.rotation.z;
  }

  /**
   * Fixture's rotation in 3D space (degree)
   *
   * @type {Object}
   */
  set rotation(rotationData) {
    if (History.on) History.record(this, 'rotation');
    this._rotation = {
      x: Fixture.degToRad(rotationData.x),
      y: Fixture.degToRad(rotationData.y),
      z: Fixture.degToRad(rotationData.z),
    };
    this.emitPose();
  }

  get rotation() {
    return {
      x: Fixture.radToDeg(this._rotation.x),
      y: Fixture.radToDeg(this._rotation.y),
      z: Fixture.radToDeg(this._rotation.z),
    };
  }

  set rotationRad(rotationData) {
    if (rotationData) {
      if (History.on) History.record(this, 'rotation');

      this._rotation = {
        x: rotationData.x,
        y: rotationData.y,
        z: rotationData.z,
      };
      this.emitPose();
    }
  }

  /** *******************************************************************
   * CHANNELS MODIFIERS                                                *
   * TODO: remove unused content following quickChannelAccessor update *
   ******************************************************************** */

  /**
   * Fixture's mode index for channel setting/parsing mode
   *
   * @type {Number}
   */
  set modeIndex(modeIndex) {
    const previousValues = {};
    this.channels.forEach((channel) => {
      previousValues[`${channel.type}#${channel.qaIndex}`] = channel.value.DMX;
    });
    this.channels = [];
    this.quickChannelsAccessors = {};
    this.modeName = this.modeNames[modeIndex];
    this.prepareChannels();
    this.setupFineChannels();
    this.setupFamilies();
    this.setupQuickAccessors();
    this.setupOutput();
    // Channels the old mode didn't have keep their home value. Coarse channels first: writing a
    // coarse channel resets its fine byte
    const home = this.channels.map((channel) => channel.value.DMX);
    const restore = (channel) => {
      const key = `${channel.type}#${channel.qaIndex}`;
      const value = key in previousValues ? previousValues[key] : home[channel.id - 1];
      this.setChannel(channel.id - 1, value);
    };
    this.channels.filter((channel) => !channel.isFine).forEach(restore);
    this.channels.filter((channel) => channel.isFine).forEach(restore);
  }

  get modeIndex() {
    const modeIndex = this.modeNames.indexOf(this.modeName);
    return modeIndex > -1 ? modeIndex : 0;
  }

  /**
   * Plain channel rows for the universe view's channels widget: the value that goes out (parked,
   * programmer or playback), type, colour, attribute, name and the channel's ranges (shared profile
   * capabilities, read only)
   *
   * @type {Object}
   */
  set simplifiedChannels(channels) {
    channels.forEach((channel, index) => {
      this.setChannel(index, channel.value);
    });
  }

  get simplifiedChannels() {
    return this.channels.map((channel) => ({
      color: channel.color,
      type: channel.type,
      id: channel.id + this.chStart,
      value: channel.output,
      active: channel.active,
      qaIndex: channel.qaIndex,
      cell: channel.cell,
      attribute: channel.attribute,
      name: channel.name,
      isFine: channel.isFine,
      capabilities: channel.capabilities,
    }));
  }

  /**
   * Fixture's pan&tilt channels values (0-255)/(0-255), every head's (reads the first)
   *
   * @type {Object}
   */
  set panTilt(value) {
    this.setPanTilt(value);
  }

  get panTilt() {
    return this.getPanTilt();
  }

  /**
   * Fixture's colour (RGB 0-255), every cell's (reads the first); CMY inverted, white mixed in
   *
   * @type {Array<Number>}
   */
  set color(rgbValue) {
    this.setColor(rgbValue);
  }

  get color() {
    return this.getColor();
  }

  /**
   * Reads the colour that goes out (parked, programmer or playback) of the first of some cells
   * (see cell.access.js)
   *
   * @public
   * @param {?Array<String>} [cells=null] Cell names, null for all
   * @returns {Array<Number>} RGB 0-255
   */
  getColor(cells = null) {
    return readColor(this.channels, cells, (i) => this.channels[i].output);
  }

  /**
   * The colour of the light of the first of some cells, wheels and colour macros included, as the
   * visualizer shows it (see cell.access.js lightColour): for colour previews
   *
   * @public
   * @param {?Array<String>} [cells=null] Cell names, null for all
   * @returns {Array<Number>} RGB 0-255
   */
  getLightColour(cells = null) {
    return lightColour(this.channels, this.wheels || {}, cells, (i) => this.channels[i].output);
  }

  /**
   * Writes a colour to some cells (see cell.access.js)
   *
   * @public
   * @param {Array<Number>} rgbValue RGB 0-255
   * @param {?Array<String>} [cells=null] Cell names, null for all
   */
  setColor(rgbValue, cells = null) {
    writeColor(this.channels, rgbValue, cells, (i, value) => this.setChannel(i, value));
  }

  /**
   * Reads the pan&tilt that goes out (parked, programmer or playback) of the first of some cells
   * (see cell.access.js)
   *
   * @public
   * @param {?Array<String>} [cells=null] Cell names, null for all
   * @returns {Object} `pan`, `panFine`, `tilt`, `tiltFine` (0-255)
   */
  getPanTilt(cells = null) {
    return readPanTilt(this.channels, cells, (i) => this.channels[i].output);
  }

  /**
   * Writes pan&tilt to some cells (see cell.access.js)
   *
   * @public
   * @param {Object} value `pan`, `panFine`, `tilt`, `tiltFine` (0-255)
   * @param {?Array<String>} [cells=null] Cell names, null for all
   */
  setPanTilt(value, cells = null) {
    writePanTilt(this.channels, value, cells, (i, v) => this.setChannel(i, v));
  }

  /**
   * List of fixture's mode names
   *
   * @type {Array<String>}
   * @readonly
   */
  get modeNames() {
    return this.modes.map((mode) => mode.name);
  }

  get instance() {
    return this;
  }

  /**
   * Whether the fixture has dimmer capabilities or not
   *
   * @type {Object}
   * @readonly
   */
  get hasDimmer() {
    return this.quickChannelsAccessors.Dimmer !== undefined;
  }

  /**
   * Whether the fixture has zoom capabilities or not
   *
   * @type {Object}
   * @readonly
   */
  get hasZoom() {
    return this.quickChannelsAccessors.Zoom !== undefined;
  }

  /**
   * Whether the fixture has pan capabilities or not
   *
   * @type {Object}
   * @readonly
   */
  get hasPan() {
    return this.channels.some((channel) => isAxisChannel(channel, 'Pan'));
  }

  /**
   * Whether the fixture has tilt capabilities or not
   *
   * @type {Object}
   * @readonly
   */
  get hasTilt() {
    return this.channels.some((channel) => isAxisChannel(channel, 'Tilt'));
  }

  /**
   * Whether the fixture has color capabilities or not
   *
   * @type {Object}
   * @readonly
   */
  get hasColor() {
    return hasMixing(this.channels);
  }

  /**
   * The fixture's cells (parts repeating a set of channels, see models/fixtures/fixture.cells.js):
   * names and channel indexes. Empty when the fixture has none
   *
   * @type {Array<Object>}
   * @readonly
   */
  get cells() {
    return this._cells || [];
  }

  /**
   * The fixture's stop address as defined by it's universe configuration
   *
   * @type {Number}
   * @readonly
   */
  get chStop() {
    return this.chStart + this.channels.length;
  }

  /**
   * The fixture's number of DMX channels in its current mode
   *
   * @type {Number}
   * @readonly
   */
  get chCount() {
    return this.channels.length;
  }

  setQuickAccessor(channel, value) {
    if (this.hasQuickAccessor(channel)) {
      this.setChannel(this.getQuickAccessor(channel).id - 1, value);
    }
  }

  hasQuickAccessor(channel) {
    return this.quickChannelsAccessors[channel.type] !== undefined
      && this.quickChannelsAccessors[channel.type][channel.qaIndex || 0] !== undefined;
  }

  getQuickAccessor(channel) {
    if (this.hasQuickAccessor(channel)) {
      return this.quickChannelsAccessors[channel.type][channel.qaIndex || 0];
    }
    return null;
  }

  /**
   * Sets specified channel value for given fixture channel index. A channel with a fine
   * companion takes the integer part and its fine channel the fractional part (16-bit);
   * other channels take the value rounded to the nearest step. The visualizer reads the
   * resulting values from the universe frame.
   *
   * @param {Number} id fixture's channel index
   * @param {Number} value channel value (0-255, fractional values allowed)
   */
  setChannel(id, value) {
    const channel = this.channels[id];
    // A hand edit from the universe view goes to the programmer, above playback
    if (Programmer.writing) {
      Programmer.program(this, channel, value);
      return;
    }
    // A playing cue's values go to its claim; the merge writes them once the tick's cues ran
    if (Claims.writer) {
      Claims.write(channel, value);
      return;
    }
    const clampedValue = Math.min(Math.max(Number(value) || 0, 0), MAX_DMX_VALUE);
    if (channel.fineChannels.length > 0) {
      // Fine channel takes the fractional part
      this.setChannel(channel.fineChannels[0].id - 1, (clampedValue % 1) * MAX_DMX_VALUE);
      channel.value = Math.floor(clampedValue);
    } else {
      channel.value = Math.round(clampedValue);
    }
  }

  /**
   * Prepares fixture parameters and channels from the fixture's profile
   *
   * @public
   */
  parseFromProfile() {
    const { profile } = this;
    this.category = profile.category; // Main category of the fixture type
    this.wheels = profile.wheels; // Fixture's wheels configuration
    this.bulb = profile.physical.bulb; // Fixture's bulb configuration
    this._name = profile.name; // Fixture type's default name
    this.modes = profile.modes; // Fixture's modes, shared with every fixture of this type
    this.prepareChannels(); // Prepare fixture's channels
    this.setupFineChannels();
    this.setupFamilies();
    this.setupQuickAccessors();
    this.setupOutput();
  }

  /**
   * Prepares fixture's channels from the selected mode of its profile
   *
   * @public
   */
  prepareChannels() {
    this.mode = this.modes[this.modeIndex] || this.modes[0]; // Selected profile mode
    const { cells, cellOf, kinds } = modeCells(this.mode, this.profile && this.profile.matrix);
    this._cells = cells;
    // Channels are raw: playback writes them every tick, widgets read them through the live ticker
    this.channels = this.mode.channels.map((profileChannel, index) => markRaw(new Channel({
      id: index + 1,
      profileChannel,
      cell: cellOf[index],
      kind: kinds[index],
    })));
  }

  /**
   * Sets up fixture's quick accessors
   *
   * @public
   */
  setupQuickAccessors() {
    this.channels.forEach((channel) => {
      if (this.quickChannelsAccessors[channel.type]) {
        channel.qaIndex = this.quickChannelsAccessors[channel.type].length;
        this.quickChannelsAccessors[channel.type].push(channel);
      } else {
        channel.qaIndex = 0;
        this.quickChannelsAccessors[channel.type] = [channel];
      }
    });
  }

  /**
   * Sets each channel's family and builds the fixture's slots: one per family it has, the channels
   * a cue holding that family drives together (see claims.js). Runtime only
   *
   * @public
   */
  setupFamilies() {
    const slots = [null, null, null, null];
    this.channels.forEach((channel) => {
      channel.family = familyOf(channel);
      channel.slot = null;
      if (channel.family < 0) return;
      if (!slots[channel.family]) {
        slots[channel.family] = markRaw({
          family: channel.family,
          channels: [],
          // The tokens playing on it, oldest press first (claims.js), and the highest (not an
          // owner): what the UI says it shows
          layers: [],
          top: null,
          live: false,
          // No layer plays (only layers fading out, or none): Colour, Position and Beam keep
          // their values (`fromValue`), left by `keptFrom`; Intensity goes to rest along the
          // layers fading out, from their factor `k0`. A new slot keeps what the stage shows
          kept: true,
          keptFrom: null,
          k0: 0,
          // Where its fold started last tick (claims.js `baseOf`): the masters fold from there
          base: -1,
        });
      }
      slots[channel.family].channels.push(channel);
      channel.slot = slots[channel.family];
    });
    this.slots = markRaw(slots);
    this.setupScales();
    this.setupSnaps();
  }

  /**
   * Marks the channels that jump instead of fading during a fade (claims.js `settle`): channels
   * made of separate steps (families.js `snapOf`); fine channels follow their coarse channel.
   * Runtime only
   *
   * @public
   */
  setupSnaps() {
    this.channels.forEach((channel) => {
      if (channel.isFine) return;
      channel.snap = snapOf(channel);
      channel.fineChannels.forEach((fine) => { fine.snap = channel.snap; });
    });
  }

  /**
   * Marks what the masters scale (models/DMX/master.model.js): level channels, else on a fixture
   * without one its additive colour channels; fine channels follow their coarse channel
   *
   * @public
   */
  setupScales() {
    const coarse = this.channels.filter((channel) => !channel.isFine);
    const scales = coarse.map((channel) => scaleOf(channel));
    const dimmed = scales.includes('level');
    this.channels.forEach((channel) => { channel.scale = null; channel.coarse = null; });
    coarse.forEach((channel, i) => {
      const scale = scales[i];
      channel.scale = scale === 'level' || (scale === 'colour' && !dimmed) ? scale : null;
      channel.fineChannels.forEach((fine) => {
        fine.coarse = channel;
        fine.scale = channel.scale;
      });
    });
  }

  /**
   * Sets up fine channels
   *
   * @public
   */
  setupFineChannels() {
    this.channels.forEach((channel) => {
      channel.fineChannels = channel.fineIndexes.map((index) => this.channels[index]);
    });
  }

  /**
   * Whether the pan output is reversed (255 minus the value, fine byte included)
   *
   * @type {Boolean}
   */
  set invertPan(invert) {
    if (History.on) History.record(this, 'invertPan');
    this._invertPan = !!invert;
    this.setupOutput();
  }

  get invertPan() {
    return this._invertPan;
  }

  /**
   * Whether the tilt output is reversed (255 minus the value, fine byte included)
   *
   * @type {Boolean}
   */
  set invertTilt(invert) {
    if (History.on) History.record(this, 'invertTilt');
    this._invertTilt = !!invert;
    this.setupOutput();
  }

  get invertTilt() {
    return this._invertTilt;
  }

  /**
   * Whether the pan and tilt outputs are exchanged (pan values out on the tilt channels and back)
   *
   * @type {Boolean}
   */
  set swapPanTilt(swap) {
    if (History.on) History.record(this, 'swapPanTilt');
    this._swapPanTilt = !!swap;
    this.setupOutput();
  }

  get swapPanTilt() {
    return this._swapPanTilt;
  }

  /**
   * Sets what each channel outputs (Universe.packFrame): its own value, or with Swap pan/tilt the
   * value of its counterpart on the other axis (coarse with coarse, fine with fine, per cell), and
   * reversed (255 - value) on the pan or tilt channels when inverted. Faders and scenes keep the
   * programmed values; only the output changes.
   *
   * @public
   */
  setupOutput() {
    const { channels } = this;
    channels.forEach((channel, index) => {
      channel.outputSource = index;
      channel.outputInvert = false;
    });
    const cells = new Map();
    channels.forEach((channel, index) => {
      const key = channel.cell || '';
      if (!cells.has(key)) cells.set(key, { Pan: null, Tilt: null });
      const axes = cells.get(key);
      ['Pan', 'Tilt'].forEach((axis) => {
        if (axes[axis] === null && isAxisChannel(channel, axis)) axes[axis] = index;
      });
    });
    cells.forEach((axes) => {
      const outputs = (axis) => (axes[axis] === null
        ? [] : [axes[axis], ...channels[axes[axis]].fineIndexes]);
      const pan = outputs('Pan');
      const tilt = outputs('Tilt');
      if (this._swapPanTilt && pan.length && tilt.length) {
        for (let i = 0; i < Math.min(pan.length, tilt.length); i++) {
          channels[pan[i]].outputSource = tilt[i];
          channels[tilt[i]].outputSource = pan[i];
        }
      }
      if (this._invertPan) pan.forEach((i) => { channels[i].outputInvert = true; });
      if (this._invertTilt) tilt.forEach((i) => { channels[i].outputInvert = true; });
    });
  }

  /**
   * Releases a fixture instance. Its 3D instance is removed by the visualizer when the patch
   * changes.
   *
   * @param {Fixture} instance fixture instance
   * @static
   */
  static deleteInstance(instance) {
    instance.channels = [];
  }

  /**
   * Converts a provided value from degrees into radians
   *
   * @param {Number} deg input degrees value to be converted to radians
   * @returns Result of the conversion of the provided degree value into radians
   * @todo this could go in an util.js as it might/will be used elsewhere
   */
  static degToRad(deg) {
    return deg * (Math.PI / 180);
  }

  /**
   * Converts a provided value from radians into degrees
   *
   * @param {Number} deg input radians value to be converted to degrees
   * @returns Result of the conversion of the provided radians value into degrees
   * @todo this could go in an util.js as it might/will be used elsewhere
   */
  static radToDeg(rad) {
    return rad * (180 / Math.PI);
  }
}

export default Fixture;
