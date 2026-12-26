import * as THREE from 'three';
import { LIGHT_LAYERS } from './stage_lighting';
import { goboLayer, goboImageLayer } from './gobos';
import Outline, { HIGHLIGHT } from './outline';
import {
  assignRoles, shapeOf, modelDetail, meshFolder,
} from './fixture_shapes';
import unitShape from './fixture_meshes';
import modelGeometry from './fixture_models';
import { NO_CAPABILITY } from '../../models/fixtures/fixture.profile';

const LIGHT_LENGTH = 60; // meters
const GLOW_LENGTH = 0.001; // meters: cells that only glow write a row for their lens glow only
const GLOW_HALF_ANGLE = 60; // degrees
const MAX_HALF_ANGLE = 45; // degrees
const MAX_PROJECTORS = 8; // projected beams per fixture
// Cells that only glow spill soft light on nearby surfaces (no beam in the haze): one wide, short
// light per group of neighbouring cells, coloured by its cells
const MAX_SPILLS = 4; // spill lights per fixture
const SPILL_HALF_ANGLE = 70; // degrees
const SPILL_LENGTH = 8; // meters, faded out from half of it
const SPILL_POWER = 0.15; // share of the cells' light output: wide lights spread it thin
// Row kinds: a projected beam, a lens glow only, or a spill light on surfaces only
const ROW_BEAM = 0;
const ROW_GLOW = 1;
const ROW_SPILL = 2;
const CLUSTER_SPAN = 0.4; // meters: a group of cells wider than this is split
const CLUSTER_COS = Math.cos((5 * Math.PI) / 180); // cells within 5° point the same way
const PROJECTING_TYPES = ['Wash', 'Spot', 'PC', 'Fresnel'];
const FROST_BLUR = 3; // gobo blur at full frost, in mip levels
const FOCUS_BLUR = 1; // gobo blur at focus 0, in mip levels
const PRISM_FACETS = 3; // prisms without facet data (OFL, image-only GDTF slots)
const PRISM_SPREAD = 1.6; // their facet offset, in half field angles
const PRISM_MIN_SPREAD = Math.tan((4 * Math.PI) / 180); // at least 4°, so narrow beams split
const PRISM_FACET_INTENSITY = 0.6; // most light per facet (3 facets, as the original moving head)
const PRISM_TOTAL = 1.8;
const PRISM_MAX_FACETS = 16;
const CELL_OFF = 0.04; // brightness of an unlit cell
// Light output: (flux / REFERENCE_FLUX)^POWER_CURVE, within limits. Linear, so fixtures keep
// their real ratio (a 20,000 lm spot four times a 5,000 lm wash); the per-beam knees in the haze
// and on surfaces (air_beams.js, beam_shading.js) and the tone curve keep the range on screen
const REFERENCE_FLUX = 5000; // lumens at light output 1
const POWER_CURVE = 1;
const MIN_POWER = 0.02;
const MAX_POWER = 20;
const MIN_IRIS = 0.05; // smallest aperture drawn, share of the beam
const WARM_KELVIN = 2700; // colour temperature of relative CTO values at -100 (OFL)
const COLD_KELVIN = 10000; // and of relative CTB values at 100

// Emitted colour of colour mixing channels (OFL colour names), linear RGB
const EMITTER_COLORS = {
  Red: [1, 0, 0],
  Green: [0, 1, 0],
  Blue: [0, 0, 1],
  White: [1, 1, 1],
  'Warm White': [1, 0.72, 0.42],
  'Cold White': [0.82, 0.9, 1],
  Amber: [1, 0.45, 0],
  UV: [0.25, 0, 1],
  Lime: [0.55, 1, 0],
  Indigo: [0.25, 0, 0.55],
  Cyan: [0, 1, 1],
  Magenta: [1, 0, 1],
  Yellow: [1, 1, 0],
};
// Primary a subtractive filter removes
const SUBTRACTIVE = { Cyan: 0, Magenta: 1, Yellow: 2 };
const BLACK = [0, 0, 0];

// Fixture housings: dark satin, lit by the visualizer's key and sky lights
const BODY_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0x55585e, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide,
});
const LENS_COLOR = new THREE.Color(0x0d0d0d);
const CELL_MATERIAL = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const POOL_CAPACITY = 4096; // body pieces per shape, for the whole rig
const MESH_POOL_CAPACITY = 16; // body pieces per fixture mesh at first, doubled when full
const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

const DISC = new THREE.CircleGeometry(0.5, 20);
const LENS_SCALE = 2.2; // a lens disc's diameter, in cell radii: a dark rim around the lit cell
const LENS_OFFSET = 0.002; // and how far behind the cell it sits (meter)

// Scratch values (no allocation per frame)
const row = {
  origin: new THREE.Vector3(),
  direction: new THREE.Vector3(),
  right: new THREE.Vector3(),
  up: new THREE.Vector3(),
  tanHalf: 0,
  length: LIGHT_LENGTH,
  color: new THREE.Color(),
  intensity: 0,
  radius: 0.05,
  power: 1,
  spill: false,
  goboLayer: 0,
  goboRotation: 0,
  blur: 0,
};
const axis = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const point = new THREE.Vector3();
const turn = new THREE.Quaternion();
const cellMatrix = new THREE.Matrix4();
const cellScale = new THREE.Matrix4();
const cellColor = new THREE.Color();
const tint = [1, 1, 1];
const native = [1, 1, 1];
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const degToRad = (deg) => (deg * Math.PI) / 180;

const instances = [];
let sceneHandle = null;

/**
 * Linear RGB of a colour temperature, written into an array (no allocation)
 *
 * @param {Number} kelvin Colour temperature
 * @param {Array<Number>} out RGB, 0 to 1
 * @returns {Array<Number>} out
 */
function kelvinInto(kelvin, out) {
  const t = kelvin / 100;
  const r = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332;
  const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -0.0755;
  let b = 255;
  if (t <= 19) b = 0;
  else if (t <= 66) b = 138.52 * Math.log(t - 10) - 305.04;
  const linear = (c) => {
    const v = Math.min(Math.max(c, 0), 255) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  out[0] = linear(r);
  out[1] = linear(g);
  out[2] = linear(b);
  return out;
}

/**
 * Linear RGB of a colour temperature
 *
 * @param {Number} kelvin Colour temperature
 * @returns {Array<Number>} RGB, 0 to 1
 */
const kelvinToRGB = (kelvin) => kelvinInto(kelvin, [0, 0, 0]);

/**
 * Beams in a node's subtree
 *
 * @param {Object} entry Node entry
 * @returns {Array<Number>} Beam indexes
 */
function beamsUnder(entry) {
  const out = [];
  const visit = (e) => {
    if (e.beamIndex !== undefined) out.push(e.beamIndex);
    e.children.forEach(visit);
  };
  visit(entry);
  return out;
}

/**
 * Middle of a Pan or Tilt channel's angle range (OFL ranges start at 0), over the capabilities
 * that have an angle
 *
 * @param {Object} channel Profile channel
 * @returns {Number} Middle angle in degrees
 */
function angleCenter(channel) {
  let min = Infinity;
  let max = -Infinity;
  channel.capabilities.forEach((capability) => {
    const entity = capability.entities.pan || capability.entities.tilt;
    if (!entity) return;
    [entity.start, entity.end, entity.value].forEach((v) => {
      if (Number.isFinite(v)) {
        min = Math.min(min, v);
        max = Math.max(max, v);
      }
    });
  });
  return Number.isFinite(min) ? (min + max) / 2 : 0;
}

/**
 * @class ShapePool
 * @classdesc One instanced mesh per body shape (fixture_meshes.js), or per fixture mesh
 * (fixture_models.js), holding every fixture body piece drawn with it, with the selection
 * highlight state (outline.js) attached: one draw per shape or mesh for the whole rig, and the
 * same outline for every fixture. Mesh pools start small, double when full and are
 * disposed when their last piece goes.
 */
class ShapePool {
  /**
   * @param {THREE.BufferGeometry} geometry Unit shape or mesh
   * @param {THREE.Scene} scene Scene
   * @param {Number} [capacity=POOL_CAPACITY] Slots
   * @param {?Function} [onEmpty=null] Called when the last slot is released; the pool then grows
   * when full and is disposed when empty
   */
  constructor(geometry, scene, capacity = POOL_CAPACITY, onEmpty = null) {
    this.source = geometry;
    this.scene = scene;
    this.capacity = capacity;
    this.onEmpty = onEmpty;
    this.free = [];
    this.used = 0;
    this.build();
  }

  /**
   * Creates the instanced mesh and its highlight at the current capacity
   *
   * @private
   */
  build() {
    this.geometry = new THREE.InstancedBufferGeometry();
    THREE.BufferGeometry.prototype.copy.call(this.geometry, this.source);
    this.mesh = new THREE.InstancedMesh(this.geometry, BODY_MATERIAL, this.capacity);
    this.mesh.count = this.used;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.layers.enable(LIGHT_LAYERS.OCCLUDER);
    this.highlight = Outline.attach(this.mesh, this.capacity);
    this.highlight.setCount(this.used);
    this.scene.add(this.mesh);
  }

  /**
   * Removes the instanced mesh and its highlight from the scene and frees them
   *
   * @private
   */
  teardown() {
    this.scene.remove(this.mesh);
    this.highlight.dispose();
    this.mesh.dispose();
    this.geometry.dispose();
  }

  /**
   * Doubles the slots, keeping every piece's matrix and highlight
   *
   * @private
   */
  grow() {
    const matrices = this.mesh.instanceMatrix.array;
    const highlights = this.highlight.attribute.array;
    this.teardown();
    this.capacity *= 2;
    this.build();
    this.mesh.instanceMatrix.array.set(matrices);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.highlight.attribute.array.set(highlights);
    this.highlight.attribute.needsUpdate = true;
  }

  /**
   * Takes a slot
   *
   * @returns {Number} Slot index, or -1 when the pool is full
   */
  alloc() {
    if (this.free.length) return this.free.pop();
    if (this.used >= this.capacity) {
      if (!this.onEmpty) return -1;
      this.grow();
    }
    this.used += 1;
    this.mesh.count = this.used;
    this.highlight.setCount(this.used);
    return this.used - 1;
  }

  /**
   * Frees a slot (hidden until reused). A mesh pool whose last slot is freed is disposed.
   *
   * @param {Number} index Slot index
   */
  release(index) {
    if (index < 0) return;
    this.setMatrix(index, ZERO_MATRIX);
    this.highlight.set(index, HIGHLIGHT.NONE);
    this.free.push(index);
    if (this.onEmpty && this.free.length === this.used) {
      this.teardown();
      this.onEmpty();
    }
  }

  /**
   * Places a slot
   *
   * @param {Number} index Slot index
   * @param {THREE.Matrix4} matrix World matrix
   */
  setMatrix(index, matrix) {
    if (index < 0) return;
    const { instanceMatrix } = this.mesh;
    this.mesh.setMatrixAt(index, matrix);
    instanceMatrix.needsUpdate = true;
    // Only the slots in use are uploaded: the pool holds thousands
    if (instanceMatrix.updateRanges.length) {
      instanceMatrix.updateRanges[0].count = this.used * 16;
    } else {
      instanceMatrix.addUpdateRange(0, this.used * 16);
    }
  }
}

const pools = {};
const meshPools = new Map();

/**
 * The shared pool of a body shape, created on first use
 *
 * @param {String} shape Body shape
 * @returns {ShapePool} Pool
 */
function poolOf(shape) {
  if (!pools[shape]) pools[shape] = new ShapePool(unitShape(shape), sceneHandle);
  return pools[shape];
}

/**
 * The shared pool of a fixture mesh, created when a piece needs it and disposed when empty
 *
 * @param {String} key Fixture type, model file and detail folder
 * @param {THREE.BufferGeometry} geometry Mesh in the unit box
 * @returns {ShapePool} Pool
 */
function meshPoolOf(key, geometry) {
  if (!meshPools.has(key)) {
    meshPools.set(key, new ShapePool(geometry, sceneHandle, MESH_POOL_CAPACITY, () => {
      meshPools.delete(key);
    }));
  }
  return meshPools.get(key);
}

/**
 * Placement of a node's body in the node's frame: the unit shape scaled to the model's size
 *
 * @param {Array<Number>} size Length, width, height
 * @param {Array<Number>} [offset] Body centre relative to the node's origin
 * @returns {THREE.Matrix4} Local matrix
 */
function bodyMatrix(size, offset = [0, 0, 0]) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(offset[0], offset[1], offset[2]),
    new THREE.Quaternion(),
    new THREE.Vector3(...size.map((v) => Math.max(v, 1e-3))),
  );
}

/**
 * @class GeometryFixture
 * @classdesc A fixture drawn from its geometry tree (GDTF, or built from OFL facts): bodies,
 * pan/tilt axes and beams. Each beam follows its own channels, inheriting the channels of the
 * nodes above it. Every beam shows as a lit cell; projected light comes from a few clusters of
 * cells per fixture, so the lighting cost stays per fixture rather than per cell.
 */
class GeometryFixture {
  /**
   * @param {Object} data Fixture data
   * @param {Object} data.geometry Geometry tree (GDTF convention: beams along -Z, hanging)
   * @param {Array<Object>} data.channels Profile channels of the patched mode
   * @param {Object} data.wheels Profile wheels
   * @param {?Object} data.matrix Profile pixel groups (OFL), or null
   * @param {Map<String, ImageBitmap>} [data.images] Wheel slot images by media file name (GDTF)
   * @param {?Array<Number>} [data.lens] Lens field angle range in degrees [min, max]
   * @param {Boolean} [data.zoomInPercent=false] Whether zoom values are a percentage of the lens
   * range (OFL "narrow" / "wide" presets) rather than degrees
   * @param {Boolean} [data.centerAngles=false] Whether Pan/Tilt ranges start at 0 (OFL) and are
   * turned around their middle, as GDTF ranges are
   * @param {Map<String, Object>} [data.models] Mesh files by model file name (GDTF, see
   * FixtureLibrary.modelFiles)
   * @param {?String} [data.type=null] Fixture type ID, which mesh pools are shared by
   * @param {Function} [data.onChange] Called when a mesh replaces a part after loading
   */
  constructor({
    geometry, channels, wheels, matrix, centerAngles = false, images = new Map(),
    lens = null, zoomInPercent = false, models = new Map(), type = null, onChange = () => {},
  }) {
    this._lens = lens;
    this._zoomInPercent = zoomInPercent;
    // Gobo layer of each wheel slot: its image when it has one, else a built-in pattern
    this._slotLayers = {};
    Object.entries(wheels || {}).forEach(([name, wheel]) => {
      this._slotLayers[name] = wheel.slots.map((slot, i) => {
        const image = slot.image && images.get(slot.image);
        const layer = image ? goboImageLayer(image) : -1;
        return layer >= 0 ? layer : goboLayer(wheel.slots, i);
      });
    });
    this._centerAngles = centerAngles;
    // OFL pan turns as the original moving head did; the flipped GDTF frame turns the other way
    this._panSign = centerAngles ? -1 : 1;
    this._wheels = wheels || {};
    this._groups = (matrix && matrix.groups) || {};
    this._position = { x: 0, y: 0, z: 0 };
    this._rotation = { x: 0, y: 0, z: 0 };
    this._highlighted = false;
    this._hovered = false;
    this._lastTime = null;
    this._poseDirty = true;
    this._colorsDirty = true;
    this._lastWorld = new THREE.Matrix4();
    this._facetCache = new Map();

    this._dummy = new THREE.Object3D();
    // GDTF trees hang with beams down; flip them so a fixture rotation of x = 180° hangs them
    this._frame = new THREE.Object3D();
    this._frame.rotation.x = Math.PI;
    // The dummy places the tree but doesn't list it: nothing in it is drawn (bodies and cells are
    // instanced), and three.js would walk its hundreds of nodes on every pass of every frame.
    // `updatePose` works out its matrices, when the fixture moves
    this._frame.parent = this._dummy;

    this._nodes = new Map();
    this._axes = [];
    this._beams = [];
    this._pieces = [];
    this._geometry = geometry;
    this._roles = assignRoles(geometry);
    this._models = models;
    this._type = type;
    this._onChange = onChange;
    this._detail = null;
    this._swap = 0; // bumped on each level change, so late meshes of an older one are ignored
    this._disposed = false;
    this.buildNode(geometry, this._frame, 0, this._roles, null);

    // The dark lens discs, then the lit cells just in front of them
    const beamCount = this._beams.length;
    this._cells = new THREE.InstancedMesh(DISC, CELL_MATERIAL, Math.max(beamCount * 2, 1));
    this._cells.count = beamCount * 2;
    this._cells.frustumCulled = false;
    this._cells.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._cells.setColorAt(0, LENS_COLOR);
    for (let b = 1; b < beamCount; b++) this._cells.setColorAt(b, LENS_COLOR);

    this.routeChannels(channels);
    this._dummy.updateMatrixWorld(true);
    this._frame.updateMatrixWorld(true);
    this.buildClusters();

    sceneHandle.add(this._dummy, this._cells);
    instances.push(this);
  }

  /**
   * Builds the Object3D of a geometry node and its children
   *
   * @private
   * @param {Object} data Geometry node
   * @param {THREE.Object3D} parent Parent object
   * @param {Number} depth Depth in the tree
   * @param {Map<Object, String>} roles Body role by node
   * @param {?Object} parentEntry Parent node entry
   */
  buildNode(data, parent, depth, roles, parentEntry) {
    const object = new THREE.Object3D();
    object.matrix.set(...data.matrix);
    object.matrix.decompose(object.position, object.quaternion, object.scale);
    parent.add(object);
    const entry = {
      data,
      object,
      depth,
      parent: parentEntry,
      children: [],
      rest: object.quaternion.clone(),
      pan: 0,
      tilt: 0,
    };
    if (parentEntry) parentEntry.children.push(entry);
    this._nodes.set(data.name, entry);
    const shape = shapeOf(data, roles.get(data));
    if (shape) {
      const pool = poolOf(shape);
      const local = bodyMatrix(data.size, data.offset);
      this._pieces.push({
        object, data, shape, shapeLocal: local, local, pool, index: pool.alloc(),
      });
    }
    if (data.kind === 'axis') this._axes.push(entry);
    if (data.kind === 'beam') {
      const beam = data.beam || {};
      const radius = Math.max(beam.radius || 0.05, 0.005);
      entry.beamIndex = this._beams.length;
      this._beams.push({
        entry,
        radius,
        fieldAngle: beam.fieldAngle || 25,
        flux: beam.flux || REFERENCE_FLUX,
        projects: PROJECTING_TYPES.includes(beam.type || 'Wash'),
        kelvin: beam.colorTemperature || 6500,
        white: kelvinToRGB(beam.colorTemperature || 6500),
        hasMixing: false,
        state: {
          dimmer: 1,
          shutter: 1,
          strobe: 0,
          add: [0, 0, 0],
          filter: [1, 1, 1],
          zoom: null,
          preset: null,
          focus: 100,
          frost: 0,
          prism: false,
          gobo: null,
          goboSpeed: 0,
          goboAngle: 0,
          goboIndex: 0,
          iris: 1,
          kelvin: null,
          prismSpeed: 0,
          prismIndex: 0,
          prismSpin: 0,
          color: [1, 1, 1],
          intensity: 0,
        },
      });
    }
    data.children.forEach((c) => this.buildNode(c, object, depth + 1, roles, entry));
  }

  /**
   * The node a Pan or Tilt channel turns. For a named geometry: the outermost (Pan) or innermost
   * (Tilt) axis on its path from the root, or the geometry itself when that path has no axis
   * (files that don't declare axes). Channels on the fixture root (OFL, a few GDTF files) turn the
   * outermost (Pan) or innermost (Tilt) axis below it.
   *
   * @private
   * @param {Object} entry Channel's node entry
   * @param {Boolean} tilt Whether the channel is a Tilt channel
   * @returns {?Object} Node entry to turn
   */
  axisFor(entry, tilt) {
    if (entry.parent) {
      // Axes on the path from the root to the named geometry: Pan turns the outermost, Tilt the
      // innermost (some files name the head for both)
      const path = [];
      for (let e = entry; e; e = e.parent) if (e.data.kind === 'axis') path.unshift(e);
      if (tilt && path.length === 1 && entry.data.kind !== 'axis') {
        // Tilt on a plain geometry below the pan axis (the head isn't declared an axis)
        if (!this._axes.includes(entry)) this._axes.push(entry);
        return entry;
      }
      if (tilt && path.length === 1) {
        // Tilt named on the pan axis (some files name the yoke for both): the axis below it
        const below = entry.children.find((c) => this.subtreeHasAxis(c));
        const inner = below && this.axisFor(below, true);
        if (inner && inner !== path[0]) return inner;
        // No axis below (the head is a plain geometry): the child holding the beams
        const head = !below && entry.children.find((c) => c.data.kind !== 'beam'
          && beamsUnder(c).length);
        if (head) {
          if (!this._axes.includes(head)) this._axes.push(head);
          return head;
        }
      }
      if (path.length) return tilt ? path[path.length - 1] : path[0];
      if (!this._axes.includes(entry)) this._axes.push(entry);
      return entry;
    }
    const chain = [];
    let e = entry;
    while (e) {
      if (e.data.kind === 'axis') chain.push(e);
      e = e.children.find((c) => this.subtreeHasAxis(c)) || null;
    }
    if (!chain.length) return null;
    return tilt ? chain[chain.length - 1] : chain[0];
  }

  /**
   * Whether a node or one below it is an axis
   *
   * @private
   * @param {Object} entry Node entry
   * @returns {Boolean} Whether an axis is found
   */
  subtreeHasAxis(entry) {
    return entry.data.kind === 'axis' || entry.children.some((c) => this.subtreeHasAxis(c));
  }

  /**
   * Routes every channel to the axis or beams it drives, shallow nodes first so a beam's own
   * channels override the fixture-wide ones
   *
   * @private
   * @param {Array<Object>} channels Profile channels of the patched mode
   */
  routeChannels(channels) {
    const root = this._nodes.values().next().value;
    this._routes = [];
    channels.forEach((channel, index) => {
      if (channel.isFine || !channel.capabilities.length) return;
      const named = channel.geometry && this._nodes.get(channel.geometry);
      const group = !named && channel.geometry && this._groups[channel.geometry];
      const entry = named || root;
      const isPan = channel.attribute === 'Pan' || channel.type === 'Pan';
      const isTilt = channel.attribute === 'Tilt' || channel.type === 'Tilt';
      const route = {
        index,
        center: this._centerAngles && (isPan || isTilt) ? angleCenter(channel) : 0,
        fine: channel.fine.length ? channel.fine[0] : -1,
        channel,
        depth: group ? 1 : entry.depth,
        axis: isPan || isTilt ? this.axisFor(entry, isTilt) : null,
        beams: group
          ? group.map((key) => this._nodes.get(key)).filter(Boolean).flatMap(beamsUnder)
          : beamsUnder(entry),
      };
      // Beams with colour mixing channels are dark when those are at 0 (not white)
      const mixing = !/^ColorSub_/.test(channel.attribute)
        && channel.capabilities.some((c) => c.type === 'ColorIntensity');
      if (mixing) {
        route.beams.forEach((b) => { this._beams[b].hasMixing = true; });
      }
      this._routes.push(route);
    });
    // A beam with subtractive (CMY) filters has a white source: additive channels on it are
    // accessory LEDs (strips, rings), so it isn't a colour-mixing beam
    this._routes.forEach((route) => {
      if (!/^ColorSub_/.test(route.channel.attribute)) return;
      route.beams.forEach((b) => { this._beams[b].hasMixing = false; });
    });
    this._routes.sort((a, b) => a.depth - b.depth);
  }

  /**
   * Groups the projecting beams into at most MAX_PROJECTORS clusters, and the cells that only glow
   * into at most MAX_SPILLS spill lights
   *
   * @private
   */
  buildClusters() {
    this._clusters = this.clusterBeams((beam) => beam.projects, MAX_PROJECTORS);
    this._spills = this.clusterBeams((beam) => !beam.projects, MAX_SPILLS);
  }

  /**
   * Groups beams into at most `max` clusters: beams moving with the same axis (or the fixture body)
   * and pointing within 5° of each other, split along their long side when wider than 0.4 m
   *
   * @private
   * @param {Function} test Whether a beam belongs to the clusters
   * @param {Number} max Most clusters
   * @returns {Array<Array<Number>>} Beam indexes per cluster
   */
  clusterBeams(test, max) {
    const groups = [];
    this._beams.forEach((beam, index) => {
      if (!test(beam)) return;
      const { object } = beam.entry;
      const e = object.matrixWorld.elements;
      const dir = new THREE.Vector3(-e[8], -e[9], -e[10]).normalize();
      const pos = new THREE.Vector3().setFromMatrixPosition(object.matrixWorld);
      let mover = beam.entry.parent;
      while (mover && mover.data.kind !== 'axis') mover = mover.parent;
      let group = groups.find((g) => g.mover === mover && g.dir.dot(dir) > CLUSTER_COS);
      if (!group) {
        group = { mover, dir, members: [] };
        groups.push(group);
      }
      group.members.push({ index, pos });
    });
    const parts = groups.map((g) => {
      const box = new THREE.Box3().setFromPoints(g.members.map((m) => m.pos));
      const span = box.getSize(new THREE.Vector3());
      let along = span.y >= span.z ? 'y' : 'z';
      if (span.x >= span.y && span.x >= span.z) along = 'x';
      return { g, along, k: Math.max(1, Math.ceil(span[along] / CLUSTER_SPAN)) };
    });
    const total = parts.reduce((s, p) => s + p.k, 0);
    if (total > max) {
      parts.forEach((p) => { p.k = Math.max(1, Math.floor((p.k * max) / total)); });
    }
    const clusters = [];
    parts.forEach(({ g, along, k }) => {
      const sorted = g.members.slice().sort((a, b) => a.pos[along] - b.pos[along]);
      for (let i = 0; i < k; i++) {
        const members = sorted.slice(
          Math.floor((i * sorted.length) / k),
          Math.floor(((i + 1) * sorted.length) / k),
        ).map((m) => m.index);
        if (members.length) {
          if (clusters.length < max) clusters.push(members);
          else clusters[clusters.length - 1].push(...members);
        }
      }
    });
    return clusters;
  }

  /**
   * Decodes the fixture's DMX bytes into its axes and beams
   *
   * @public
   * @param {Uint8Array} values DMX values of the fixture's channels
   */
  decode(values) {
    for (let i = 0; i < this._axes.length; i++) {
      this._axes[i].pan = 0;
      this._axes[i].tilt = 0;
    }
    for (let b = 0; b < this._beams.length; b++) {
      const beam = this._beams[b];
      const s = beam.state;
      s.dimmer = 1;
      s.macro = null;
      s.shutter = 1;
      s.strobe = 0;
      s.add[0] = 0; s.add[1] = 0; s.add[2] = 0;
      s.filter[0] = 1; s.filter[1] = 1; s.filter[2] = 1;
      s.zoom = null;
      s.preset = null;
      s.focus = 100;
      s.frost = 0;
      s.prism = false;
      s.gobo = null;
      s.goboSpeed = 0;
      s.goboIndex = 0;
      s.iris = 1;
      s.kelvin = null;
      s.prismSpeed = 0;
      s.prismIndex = 0;
    }
    for (let r = 0; r < this._routes.length; r++) {
      this.applyRoute(this._routes[r], values);
    }
    for (let b = 0; b < this._beams.length; b++) {
      const beam = this._beams[b];
      const s = beam.state;
      // A colour preset overrides everything. A fixture that mixes its colour
      // is dark with its mix at 0, unless a colour wheel slot (a macro on LED fixtures) is set
      let base = beam.white;
      if (s.preset) base = s.preset;
      else if (beam.hasMixing) {
        base = s.add[0] + s.add[1] + s.add[2] > 0 ? s.add : (s.macro || BLACK);
      }
      // A colour temperature filter tints the source relative to its own temperature
      tint[0] = 1; tint[1] = 1; tint[2] = 1;
      if (s.kelvin !== null) {
        kelvinInto(s.kelvin, tint);
        kelvinInto(beam.kelvin, native);
        const top = Math.max(tint[0] / native[0], tint[1] / native[1], tint[2] / native[2]);
        for (let c = 0; c < 3; c++) tint[c] = tint[c] / native[c] / top;
      }
      const peak = Math.max(base[0], base[1], base[2], 1);
      for (let c = 0; c < 3; c++) s.color[c] = (base[c] / peak) * s.filter[c] * tint[c];
      s.intensity = Math.min(Math.max(s.dimmer, 0), 1);
    }
    this._poseDirty = true;
    this._colorsDirty = true;
  }

  /**
   * Applies one channel's value to its axis or beams
   *
   * @private
   * @param {Object} route Channel route
   * @param {Uint8Array} values DMX values of the fixture's channels
   */
  applyRoute(route, values) {
    const { channel } = route;
    const coarse = values[route.index];
    const lookup = channel.lookup ? channel.lookup[coarse] : NO_CAPABILITY;
    if (lookup === NO_CAPABILITY) return;
    const capability = channel.capabilities[lookup];
    const value = capability.getValue(coarse + (route.fine >= 0 ? values[route.fine] / 256 : 0));
    switch (capability.type) {
      case 'Pan':
        if (route.axis) route.axis.pan = this._panSign * ((value.pan || 0) - route.center);
        return;
      case 'Tilt':
        if (route.axis) route.axis.tilt = (value.tilt || 0) - route.center;
        return;
      default:
        break;
    }
    for (let i = 0; i < route.beams.length; i++) {
      const beam = this._beams[route.beams[i]];
      this.applyToBeam(beam, capability, value, channel);
    }
  }

  /**
   * Applies a decoded capability value to a beam
   *
   * @private
   * @param {Object} beam Beam
   * @param {Capability} capability Capability
   * @param {Object} value Decoded value
   * @param {Object} channel Profile channel
   */
  applyToBeam(beam, capability, value, channel) {
    const s = beam.state;
    switch (capability.type) {
      case 'Intensity':
        // Master and cell dimmers multiply (GDTF relations)
        s.dimmer *= value.intensity;
        break;
      case 'ColorIntensity': {
        const name = value.color;
        const k = Math.min(Math.max(value.colorBrightness || 0, 0), 1);
        if (/^ColorSub_/.test(channel.attribute) && SUBTRACTIVE[name] !== undefined) {
          s.filter[SUBTRACTIVE[name]] *= 1 - k;
        } else if (EMITTER_COLORS[name]) {
          const c = EMITTER_COLORS[name];
          s.add[0] += c[0] * k;
          s.add[1] += c[1] * k;
          s.add[2] += c[2] * k;
        }
        break;
      }
      case 'WheelSlot': {
        // OFL wheel slots without a wheel name use the wheel named like their channel
        const wheelName = value.wheel || channel.name;
        const wheel = this._wheels[wheelName];
        const index = Math.floor(value.slotNumber) - 1;
        const slot = wheel && wheel.slots[index];
        if (!slot) break;
        if (slot.type === 'Color' && slot.colors && slot.colors[0]) {
          cellColor.set(slot.colors[0]);
          if (beam.hasMixing) {
            // On a colour-mixing fixture a wheel colour is a macro, not a filter
            s.macro = [cellColor.r, cellColor.g, cellColor.b];
          } else {
            s.filter[0] *= cellColor.r;
            s.filter[1] *= cellColor.g;
            s.filter[2] *= cellColor.b;
          }
        } else if (slot.type === 'Gobo') {
          s.gobo = this._slotLayers[wheelName][index];
        } else if (slot.type === 'Prism') {
          s.prism = this.facetsOf(slot);
        }
        break;
      }
      case 'WheelSlotRotation':
        // Entities the capability doesn't give span their whole range: skip them
        if (!capability.entities.wheelRotationSpeed.implicit) {
          s.goboSpeed = value.wheelRotationSpeed || 0;
        }
        if (!capability.entities.wheelRotationAngle.implicit) {
          s.goboIndex = value.wheelRotationAngle || 0;
        }
        break;
      case 'PrismRotation':
        if (value.prism && !s.prism) s.prism = this.prismOf(value.wheel || channel.name);
        if (!capability.entities.prismRotationSpeed.implicit) {
          s.prismSpeed = value.prismRotationSpeed || 0;
        }
        if (!capability.entities.prismRotationAngle.implicit) {
          s.prismIndex = value.prismRotationAngle || 0;
        }
        break;
      case 'Iris':
        if (!capability.entities.iris.implicit) {
          s.iris = Math.max(Math.min((value.iris || 0) / 100, 1), MIN_IRIS);
        }
        break;
      case 'ColorTemperature': {
        if (capability.entities.colorTemperature.implicit) break;
        const k = value.colorTemperature || 0;
        // Kelvin, or relative (OFL percentages and presets): -100 warm to 100 cold
        if (Math.abs(k) > 100) s.kelvin = k;
        else if (k < 0) s.kelvin = beam.kelvin + (k / 100) * (beam.kelvin - WARM_KELVIN);
        else s.kelvin = beam.kelvin + (k / 100) * (COLD_KELVIN - beam.kelvin);
        break;
      }
      case 'ShutterStrobe':
        // A closed shutter doesn't black the beam out (OFL files close it at 0); strobes flash
        if (value.strobeEffect !== 'Open' && value.strobeEffect !== 'Closed') {
          s.strobe = value.strobeFrequency || 0;
        }
        break;
      case 'ColorPreset':
        if (value.color && value.color[0]) {
          cellColor.set(value.color[0]);
          s.preset = [cellColor.r, cellColor.g, cellColor.b];
        }
        break;
      case 'Zoom':
        s.zoom = this._zoomInPercent && this._lens
          ? this._lens[0] + (this._lens[1] - this._lens[0]) * (value.zoom / 100)
          : value.zoom;
        break;
      case 'BeamAngle':
        s.zoom = value.angle;
        break;
      case 'Focus':
        s.focus = value.focus;
        break;
      case 'Frost':
        s.frost = Math.max(s.frost, value.frost || 0); // several frost filters: the strongest
        break;
      case 'Prism':
        s.prism = true;
        break;
      default:
        break;
    }
  }

  /**
   * Facet layout of a wheel's prism slot (its first), or true (3 facets) when it has none
   *
   * @private
   * @param {String} wheelName Wheel name
   * @returns {Array<Array<Number>>|Boolean} Facet layout, or true
   */
  prismOf(wheelName) {
    const wheel = this._wheels[wheelName];
    const slot = wheel && wheel.slots.find((s) => s.type === 'Prism');
    return slot ? this.facetsOf(slot) : true;
  }

  /**
   * Facet layout of a prism slot, cached per slot: directions around the beam scaled so the
   * furthest facet is 1 (exporters disagree on the deflection's scale, so only the layout is
   * kept), at most PRISM_MAX_FACETS. Slots without a usable layout give `true` (3 facets).
   *
   * @private
   * @param {Object} slot Prism wheel slot
   * @returns {Array<Array<Number>>|Boolean} Facet layout, or true
   */
  facetsOf(slot) {
    if (this._facetCache.has(slot)) return this._facetCache.get(slot);
    let layout = true;
    const facets = slot.facets || [];
    const reach = Math.max(0, ...facets.map(([x, y]) => Math.hypot(x, y)));
    if (facets.length > 1 && reach > 0) {
      const step = Math.max(1, Math.ceil(facets.length / PRISM_MAX_FACETS));
      layout = facets.filter((_, i) => i % step === 0).map(([x, y]) => [x / reach, y / reach]);
    }
    this._facetCache.set(slot, layout);
    return layout;
  }

  /**
   * Fixture position in 3D space (meter)
   *
   * @type {Object}
   */
  set position(value) {
    this._position = value;
    this._dummy.position.set(value.x, value.y, value.z);
    this._poseDirty = true;
  }

  get position() {
    return this._position;
  }

  /**
   * Fixture rotation in 3D space (radian)
   *
   * @type {Object}
   */
  set rotation(value) {
    this._rotation = value;
    this._dummy.rotation.set(value.x, value.y, value.z);
    this._poseDirty = true;
  }

  get rotation() {
    return this._rotation;
  }

  /**
   * Whether the fixture is highlighted (selection)
   *
   * @type {Boolean}
   */
  set highlighted(state) {
    this._highlighted = Boolean(state);
    this.writeHighlight();
  }

  get highlighted() {
    return this._highlighted;
  }

  /**
   * Whether a hovered row stands for the fixture
   *
   * @type {Boolean}
   */
  set hovered(state) {
    this._hovered = Boolean(state);
    this.writeHighlight();
  }

  get hovered() {
    return this._hovered;
  }

  /**
   * The fixture's highlight state (`HIGHLIGHT` sum: selected, hovered)
   *
   * @readonly
   * @type {Number}
   */
  get highlightState() {
    return (this._highlighted ? HIGHLIGHT.SELECTED : 0) + (this._hovered ? HIGHLIGHT.HOVERED : 0);
  }

  /**
   * Writes the highlight state to every body piece
   *
   * @private
   */
  writeHighlight() {
    const state = this.highlightState;
    this._pieces.forEach((p) => {
      if (p.index >= 0) p.pool.highlight.set(p.index, state);
    });
  }

  /**
   * Whether a beam changes on its own between DMX updates (strobe, rotating gobo)
   *
   * @type {Boolean}
   */
  get animating() {
    for (let b = 0; b < this._beams.length; b++) {
      const s = this._beams[b].state;
      if (s.intensity > 0 && s.shutter > 0 && (s.strobe > 0 || s.goboSpeed !== 0
        || (s.prism && s.prismSpeed !== 0))) return true;
    }
    return false;
  }

  /**
   * Turns the axes and places the cells
   *
   * @private
   */
  updatePose() {
    for (let i = 0; i < this._axes.length; i++) {
      const a = this._axes[i];
      a.object.quaternion.copy(a.rest)
        .multiply(turn.setFromAxisAngle(Z_AXIS, degToRad(a.pan)))
        .multiply(turn.setFromAxisAngle(X_AXIS, degToRad(a.tilt)));
    }
    this._frame.updateMatrixWorld(true);
    const count = this._beams.length;
    for (let b = 0; b < count; b++) {
      const beam = this._beams[b];
      const { matrixWorld } = beam.entry.object;
      const lens = beam.radius * LENS_SCALE;
      cellScale.makeScale(lens, lens, 1).setPosition(0, 0, LENS_OFFSET);
      this._cells.setMatrixAt(b, cellMatrix.multiplyMatrices(matrixWorld, cellScale));
      const d = beam.radius * 2;
      cellScale.makeScale(d, d, 1);
      this._cells.setMatrixAt(count + b, cellMatrix.multiplyMatrices(matrixWorld, cellScale));
    }
    this._cells.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this._pieces.length; i++) {
      const p = this._pieces[i];
      p.pool.setMatrix(p.index, cellMatrix.multiplyMatrices(p.object.matrixWorld, p.local));
    }
  }

  /**
   * Colours the cells from their beams' light
   *
   * @private
   */
  updateCells() {
    for (let b = 0; b < this._beams.length; b++) {
      const s = this._beams[b].state;
      const k = s.intensity * s.shutter;
      cellColor.setRGB(
        CELL_OFF + s.color[0] * k,
        CELL_OFF + s.color[1] * k,
        CELL_OFF + s.color[2] * k,
      );
      this._cells.setColorAt(this._beams.length + b, cellColor);
    }
    if (this._cells.instanceColor) this._cells.instanceColor.needsUpdate = true;
  }

  /**
   * Advances strobes and gobo rotation
   *
   * @private
   * @param {Number} t Time in seconds
   */
  animate(t) {
    const dt = this._lastTime === null ? 0 : t - this._lastTime;
    this._lastTime = t;
    for (let b = 0; b < this._beams.length; b++) {
      const s = this._beams[b].state;
      const open = s.strobe > 0 ? Math.sin(2 * Math.PI * s.strobe * t) > 0 : true;
      const shutter = s.shutter > 0 && open ? 1 : 0;
      if ((s.strobe > 0) !== (s.lastStrobe > 0) || s.strobe > 0) this._colorsDirty = true;
      s.lastStrobe = s.strobe;
      s.open = shutter;
      if (s.goboSpeed !== 0) {
        s.goboAngle = (s.goboAngle + (s.goboSpeed / 60) * 2 * Math.PI * dt) % (2 * Math.PI);
      }
      if (s.prismSpeed !== 0) {
        s.prismSpin = (s.prismSpin + (s.prismSpeed / 60) * 2 * Math.PI * dt) % (2 * Math.PI);
      }
    }
  }

  /**
   * Writes one beam row from a set of beams
   *
   * @private
   * @param {BeamState} beamState Beam state being written
   * @param {Array<Number>} members Beam indexes
   * @param {Number} kind ROW_BEAM, ROW_GLOW (lens glow only) or ROW_SPILL (light on surfaces only)
   */
  writeRow(beamState, members, kind) {
    const glow = kind === ROW_GLOW;
    const spill = kind === ROW_SPILL;
    row.origin.set(0, 0, 0);
    axis.set(0, 0, 0);
    right.set(0, 0, 0);
    row.color.setRGB(0, 0, 0);
    let intensity = 0;
    let field = 0;
    let flux = 0;
    let lens = 0;
    for (let i = 0; i < members.length; i++) {
      const beam = this._beams[members[i]];
      const s = beam.state;
      flux += beam.flux;
      lens = Math.max(lens, beam.radius);
      const e = beam.entry.object.matrixWorld.elements;
      row.origin.add(point.set(e[12], e[13], e[14]));
      axis.add(point.set(-e[8], -e[9], -e[10]));
      right.add(point.set(e[0], e[1], e[2]));
      const k = s.intensity * s.open;
      intensity += k;
      row.color.r += s.color[0] * k;
      row.color.g += s.color[1] * k;
      row.color.b += s.color[2] * k;
      field += (s.zoom !== null && s.zoom > 0 ? s.zoom : beam.fieldAngle) * s.iris;
    }
    if (intensity <= 0) return;
    const n = members.length;
    row.origin.multiplyScalar(1 / n);
    axis.normalize();
    right.addScaledVector(axis, -right.dot(axis)).normalize();
    up.crossVectors(axis, right);
    row.color.multiplyScalar(1 / intensity);
    row.intensity = intensity / n;
    // The row stands for all its cells: their light together, from a lens as large as their area
    row.power = Math.min(Math.max((flux / REFERENCE_FLUX) ** POWER_CURVE, MIN_POWER), MAX_POWER);
    row.radius = Math.min(lens * Math.sqrt(n), CLUSTER_SPAN / 2);
    const lead = this._beams[members[0]].state;
    let half = glow ? GLOW_HALF_ANGLE : Math.min(Math.max(field / n, 0.5) / 2, MAX_HALF_ANGLE);
    if (spill) half = SPILL_HALF_ANGLE;
    row.tanHalf = Math.tan(degToRad(half));
    row.length = glow ? GLOW_LENGTH : LIGHT_LENGTH;
    if (spill) {
      row.length = SPILL_LENGTH;
      row.power *= SPILL_POWER;
    }
    row.spill = spill;
    row.goboLayer = spill ? 0 : lead.gobo || 0;
    row.goboRotation = lead.goboAngle + degToRad(lead.goboIndex);
    row.blur = (lead.frost / 100) * FROST_BLUR + (1 - lead.focus / 100) * FOCUS_BLUR;
    if (glow || spill || !lead.prism) {
      row.direction.copy(axis);
      row.right.copy(right);
      row.up.copy(up);
      beamState.push(row);
      return;
    }
    // One beam per facet: the fixture's facet layout when it has one, else three around the axis
    const facets = Array.isArray(lead.prism) ? lead.prism : null;
    const count = facets ? facets.length : PRISM_FACETS;
    const spread = Math.max(row.tanHalf * PRISM_SPREAD, PRISM_MIN_SPREAD);
    row.intensity *= Math.min(PRISM_FACET_INTENSITY, PRISM_TOTAL / count);
    // The prism turns the facets around the beam (index angle plus rotation)
    const spin = degToRad(lead.prismIndex) + lead.prismSpin;
    const cos = Math.cos(spin);
    const sin = Math.sin(spin);
    for (let k = 0; k < count; k++) {
      const a = (k / count) * 2 * Math.PI;
      const fx = facets ? facets[k][0] : Math.cos(a);
      const fy = facets ? facets[k][1] : Math.sin(a);
      const dx = (fx * cos - fy * sin) * spread;
      const dy = (fx * sin + fy * cos) * spread;
      row.direction.copy(axis)
        .addScaledVector(right, dx)
        .addScaledVector(up, dy)
        .normalize();
      row.up.copy(up).addScaledVector(row.direction, -up.dot(row.direction)).normalize();
      row.right.crossVectors(row.up, row.direction);
      beamState.push(row);
    }
  }

  /**
   * Updates the fixture: strobe and rotations, pose, cells
   *
   * @public
   * @param {Number} t Time in seconds
   */
  update(t) {
    this.animate(t);
    // The gizmo moves fixtures by re-parenting them into its group: follow the world transform
    this._dummy.updateWorldMatrix(true, false);
    if (!this._lastWorld.equals(this._dummy.matrixWorld)) {
      this._lastWorld.copy(this._dummy.matrixWorld);
      this._poseDirty = true;
    }
    if (this._poseDirty) {
      this.updatePose();
      this._poseDirty = false;
    }
    if (this._colorsDirty) {
      this.updateCells();
      this._colorsDirty = false;
    }
  }

  /**
   * Appends the fixture's beams to the beam state
   *
   * @public
   * @param {BeamState} beamState Beam state being written this frame
   */
  writeBeams(beamState) {
    for (let c = 0; c < this._clusters.length; c++) {
      this.writeRow(beamState, this._clusters[c], ROW_BEAM);
    }
    if (!this._glowMembers) {
      this._glowMembers = this._beams.map((b, i) => (b.projects ? -1 : i)).filter((i) => i >= 0)
        .map((i) => [i]);
    }
    for (let g = 0; g < this._glowMembers.length; g++) {
      this.writeRow(beamState, this._glowMembers[g], ROW_GLOW);
    }
    for (let p = 0; p < this._spills.length; p++) {
      this.writeRow(beamState, this._spills[p], ROW_SPILL);
    }
  }

  /**
   * Draws the fixture's parts with its meshes at the detail of a quality level (see
   * fixture_shapes.js modelDetail), or with the generated parts. A part keeps what it shows until
   * its mesh is read, then swaps; results of an older level are ignored.
   *
   * @public
   * @param {?String} level Quality level, null for the generated parts
   */
  setModelLevel(level) {
    if (!this._models.size) return;
    const detail = level ? modelDetail(this._geometry, level, this._roles) : null;
    if (detail === this._detail) return;
    this._detail = detail;
    this._swap += 1;
    const swap = this._swap;
    this._pieces.forEach((p) => {
      const folder = meshFolder(p.data, detail);
      const files = folder && this._models.get(p.data.file);
      if (!files || !files[folder]) {
        this.placePiece(p, poolOf(p.shape), p.shapeLocal);
        return;
      }
      const key = `${this._type}|${p.data.file}|${folder}`;
      modelGeometry(key, folder, files[folder]).then((mesh) => {
        if (this._disposed || swap !== this._swap) return;
        if (!mesh) {
          this.placePiece(p, poolOf(p.shape), p.shapeLocal);
        } else {
          const offset = mesh.center.map((c, k) => c * p.data.size[k]);
          this.placePiece(p, meshPoolOf(key, mesh.geometry), bodyMatrix(p.data.size, offset));
        }
        this._onChange();
      });
    });
  }

  /**
   * Moves a body piece to a pool (shape or mesh), keeping its place and highlight
   *
   * @private
   * @param {Object} piece Body piece
   * @param {ShapePool} pool Pool
   * @param {THREE.Matrix4} local Placement in the node's frame
   */
  placePiece(piece, pool, local) {
    const p = piece;
    p.local = local;
    if (p.pool !== pool) {
      p.pool.release(p.index);
      p.pool = pool;
      p.index = pool.alloc();
    }
    if (p.index < 0) return;
    pool.setMatrix(p.index, cellMatrix.multiplyMatrices(p.object.matrixWorld, p.local));
    pool.highlight.set(p.index, this.highlightState);
  }

  /**
   * Removes the fixture from the scene
   *
   * @public
   */
  dispose() {
    this._disposed = true;
    this._pieces.forEach((p) => p.pool.release(p.index));
    sceneHandle.remove(this._dummy, this._cells);
    this._cells.dispose();
    const index = instances.indexOf(this);
    if (index > -1) instances.splice(index, 1);
  }

  /**
   * Keeps the scene fixtures are added to
   *
   * @public
   * @param {THREE.Scene} scene Scene
   */
  static prepareInstanciation(scene) {
    sceneHandle = scene;
  }

  /**
   * Updates every fixture
   *
   * @public
   * @param {Number} t Time in seconds
   * @returns {Boolean} Whether a beam animates on its own
   */
  static update(t) {
    let animating = false;
    for (let i = 0; i < instances.length; i++) {
      instances[i].update(t);
      animating = animating || instances[i].animating;
    }
    return animating;
  }

  /**
   * Writes every fixture's beams, for a frame about to be drawn
   *
   * @public
   * @param {BeamState} beamState Beam state
   */
  static writeBeams(beamState) {
    beamState.begin();
    for (let i = 0; i < instances.length; i++) instances[i].writeBeams(beamState);
    beamState.end();
  }

  /**
   * Clears the highlight of every fixture
   *
   * @public
   */
  static clearHighlighting() {
    instances.forEach((instance) => { instance.highlighted = false; });
  }
}

export default GeometryFixture;
