/* eslint-disable */
// TODO: find a way for the linter to accept node_module nested libs
import * as THREE from 'three';

import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import Stats from 'stats.js';
import ModelInstancer from './model_instancer';
import SceneManager from './scene_manager';
import AnimationManager from './animation_manager';
import History from '@/models/DMX/history';
import Controls from './controls';
import CameraMoves from './camera_moves';
import { CameraLane } from './camera_path';
import CameraPathView from './camera_path_view';
import ViewGizmo from './view_gizmo';
import FixtureLabels, { LABELS } from './fixture_labels';
import Outline from './outline';
import GeometryFixture from './geometry_fixture';
import FixtureRenderer from './fixture_renderer';
import InfiniteGridHelper from './grid';
import BeamState from './beam_state';
import StageLighting, { QUALITY_LEVELS } from './stage_lighting';
import { AIR_SAMPLES } from './air_beams';
import {
  QUALITY_SETTINGS,
  GUIDE_SETTINGS,
  RESOLUTION_SCALES,
  RENDER_SCALES,
  MOVE_SNAPS,
  ROTATE_SNAPS,
  LABEL_MODES,
  LABEL_TEXTS,
  QualityGovernor,
  loadQualitySettings,
  saveQualitySettings,
  startingLevel,
} from './quality';

/**
 * THREE.Vector3 round prototype override.
 * Allows for precision-specified rounding
 *
 * @param {Number} digits Decimal place of rounding
 * @returns {Object} THREE.Vector3 instance
 * @todo put every overrides in an override.js module
 */
THREE.Vector3.prototype.round = function vector3RoundPolyfill(digits) {
  const e = 10 ** (digits || 0);
  this.x = Math.round(this.x * e) / e;
  this.y = Math.round(this.y * e) / e;
  this.z = Math.round(this.z * e) / e;
  return this;
};

/**
 * Default visualizer preferences values
 *
 * @constant
 * @type {String}
 * @default
 */
const DEFAULT_PREFERENCES = {
  HAZE_DENSITY: 50,
  EXPOSURE: 100,
  GLOBAL_BRIGHTNESS: 80,
  GRID: true,
  FLOOR: true,
  FLOOR_SHADE: 100,
  BACKGROUND: '#0C0D0A',
  FOV: 50,
};

/**
 * Floor size in meters (square, centred on the origin)
 *
 * @constant {Number}
 */
const FLOOR_SIZE = 50;

/**
 * Floor brightness without beam light, at a global brightness of 100
 *
 * @constant {Number}
 */
const FLOOR_AMBIENT = 0.16;

/**
 * Tint of the checkerboard floor (albedo): darker and slightly cool, like a stage floor
 *
 * @constant {THREE.Color}
 */
const FLOOR_TINT = new THREE.Color(0.58, 0.6, 0.64);

/**
 * Light on fixture bodies at a global brightness of 100: a key light and a sky/ground ambient
 *
 * @constant {Object}
 */
const BODY_LIGHT = {
  KEY: 1.5,
  SKY: 2.5,
  SKY_COLOR: 0xb8c4d6,
  GROUND_COLOR: 0x3a3430,
};

/**
 * @class
 * @classdesc WebGL Visualizer instance
 */
class Visualizer {
  /**
   * Constructs Visualizer instance
   *
   * @param {Object} domElement handle to domElement to be used by the WEBGL renderer
   * @param {Object} [options]
   * @param {Boolean} [options.showcase=false] Presentation mode (the user manual's hero): no
   * editor helpers (grid, view gizmo, orbit and transform controls, stats), a plain matte floor, no
   * render loop of its own (the caller calls render(t)), and quality settings that are neither
   * read from nor written to this device's storage
   * @param {Object} [options.quality] Quality settings to use instead of the stored ones
   */
  constructor(domElement, options = {}) {
    // Writes while the visualizer is being built are not undo steps
    History.created(this);
    this.domElement = domElement;
    this.showcase = Boolean(options.showcase);
    this.renderer = null;
    this.camera = null;
    this.controls = null;
    this.animation = null;
    /**
     * Draws patched fixtures from the universes' DMX frames (see fixture_renderer.js)
     */
    this.fixtureRenderer = null;
    /**
     * Per-beam state read by the lighting passes
     */
    this.beamState = new BeamState();
    /**
     * Beam light on the stage (quality levels, guides)
     */
    this.lighting = null;
    /**
     * Quality settings stored on this device (never in the showfile)
     */
    this.qualitySettings = options.quality ? { ...options.quality } : loadQualitySettings();
    this.governor = null;
    this.floorMaterial = null;
    this._hazeDensity = DEFAULT_PREFERENCES.HAZE_DENSITY;
    this._exposure = DEFAULT_PREFERENCES.EXPOSURE;
    // Stage look and camera, saved in the show (see showData)
    this._grid = DEFAULT_PREFERENCES.GRID;
    this._floor = DEFAULT_PREFERENCES.FLOOR;
    this._floorShade = DEFAULT_PREFERENCES.FLOOR_SHADE;
    this._background = DEFAULT_PREFERENCES.BACKGROUND;
    this._fov = DEFAULT_PREFERENCES.FOV;
    this._home = null;
    this.gridHelper = null;
    this.floorMesh = null;
    this.floorAlbedo = null;
    /**
     * Whether something changed since the last drawn frame (render on demand)
     */
    this.needsRender = true;
    this.lastFrameAt = null;
    this.lastView = new THREE.Matrix4();
    this.lastProjection = new THREE.Matrix4();
    this.finalComposer = null;
    this.globalBrightness = 100;
    this.globalLightHandle = null;
    /**
     * The camera's moves besides the operator's own (views, Home, Frame; see camera_moves.js)
     */
    this.moves = null;
    /**
     * Places the camera along the timeline's camera lane (see camera_path.js), and draws its path
     */
    this.lane = null;
    this.cameraPath = null;
    /**
     * Called when the operator takes the camera (orbit, pan, zoom, the view gizmo)
     *
     * @type {?Function}
     */
    this.onCameraTaken = null;
    /**
     * The world axes in a corner of the view; clicking an end asks for that view
     */
    this.viewGizmo = null;
    /**
     * Outlines of selected and hovered bodies (see outline.js)
     */
    this.outline = Outline;
    /**
     * Stats panel (frames per second, frame time, draw calls), built at init, shown when on
     */
    this.stats = null;
    this.drawsPanel = null;
    /**
     * Fixture labels over the view (not in showcase), built at init
     */
    this.fixtureLabels = null;
  }

  /**
   * Initialises WebGL Visualizer instance
   *
   * @public
   * @async
   */
  async init() {
    await ModelInstancer.init(`${import.meta.env.VITE_STATIC_URL}/visualizer/models/model_list.json`);
    this.prepareRenderer();
    this.prepareCamera();
    if (!this.showcase) this.prepareControls();
    this.prepareLighting();
    this.resize();
    if (!this.showcase) {
      Controls.init(this.camera, this.domElement, this.controls);
      Controls.handle.addEventListener('change', this.invalidate);
      this.viewGizmo = new ViewGizmo(this.domElement.parentElement, (axis) => {
        this.cameraTaken();
        this.moves.view(axis);
      });
      this.viewGizmo.update(this.camera);
      this.prepareStats();
      this.fixtureLabels = new FixtureLabels(this.domElement.parentElement);
      this.fixtureLabels.resize(this.width, this.height);
      this.applyDeviceSettings();
      this.startRender();
    }
    this.main();
    this.resize();
  }

  /**
   * Visualizer preferences
   *
   * @type {Object}
   */
  set preferences(preferences) {
    // A show without them (older showfiles) gets the defaults, not the last show's values
    const saved = preferences || {};
    this.globalBrightness = saved.globalBrightness;
    this.exposure = saved.exposure;
    // Showfiles from before Haze (fog settings only) open with the default density: their beams
    // always showed, fogging only added moving noise
    this.hazeDensity = saved.hazeDensity;
    this.grid = saved.grid;
    this.floor = saved.floor;
    this.floorShade = saved.floorShade;
    this.background = saved.background;
    this.fov = saved.fov;
    this.home = saved.home;
  }

  /**
   * Name of the visualizer in undo step labels
   *
   * @type {String}
   */
  static get historyName() {
    return 'visualizer';
  }

  /**
   * Haze density, 0 to 100 (0 hides beams in the air)
   *
   * @type {Number}
   */
  set hazeDensity(value) {
    if (History.on) History.record(this, 'hazeDensity');
    const density = Number.isFinite(value) ? value : DEFAULT_PREFERENCES.HAZE_DENSITY;
    this._hazeDensity = Math.min(Math.max(density, 0), 100);
    this.applyHaze();
  }

  get hazeDensity() {
    return this._hazeDensity;
  }

  /**
   * Exposure, 25 to 400 (%): brightness of everything the beams light and the whole picture's tone
   * curve, for a physically accurate (100) or a more readable view
   *
   * @type {Number}
   */
  set exposure(value) {
    if (History.on) History.record(this, 'exposure');
    const exposure = Number.isFinite(value) ? value : DEFAULT_PREFERENCES.EXPOSURE;
    this._exposure = Math.min(Math.max(exposure, 25), 400);
    if (this.lighting) this.lighting.setExposure(this._exposure / 100);
    this.invalidate();
  }

  get exposure() {
    return this._exposure;
  }

  /**
   * Passes the haze settings to the lighting
   *
   * @private
   */
  applyHaze() {
    if (this.lighting) this.lighting.setHaze(this._hazeDensity);
    this.invalidate();
  }

  /**
   * Global scene brightness
   *
   * @type {Number}
   */
  set globalBrightness(value) {
    if (History.on) History.record(this, 'globalBrightness');
    this._globalBrightness = (value || DEFAULT_PREFERENCES.GLOBAL_BRIGHTNESS) / 100;
    if (this.globalLightHandle) {
      this.globalLightHandle.intensity = this._globalBrightness * BODY_LIGHT.KEY;
    }
    if (this.skyLightHandle) {
      this.skyLightHandle.intensity = this._globalBrightness * BODY_LIGHT.SKY;
    }
    if (this.lighting) this.lighting.setAmbient(this._globalBrightness * FLOOR_AMBIENT);
    this.applyFloor();
  }

  get globalBrightness() {
    return this._globalBrightness * 100;
  }

  /**
   * Whether the floor grid shows (saved in the show)
   *
   * @type {Boolean}
   */
  set grid(value) {
    if (History.on) History.record(this, 'grid');
    this._grid = typeof value === 'boolean' ? value : DEFAULT_PREFERENCES.GRID;
    if (this.gridHelper) this.gridHelper.visible = this._grid;
    this.invalidate();
  }

  get grid() {
    return this._grid;
  }

  /**
   * Whether the floor shows, with the beams' light on it (saved in the show)
   *
   * @type {Boolean}
   */
  set floor(value) {
    if (History.on) History.record(this, 'floor');
    this._floor = typeof value === 'boolean' ? value : DEFAULT_PREFERENCES.FLOOR;
    this.applyFloor();
  }

  get floor() {
    return this._floor;
  }

  /**
   * Floor shade, 0 to 100 (%) of its normal tint (saved in the show)
   *
   * @type {Number}
   */
  set floorShade(value) {
    if (History.on) History.record(this, 'floorShade');
    const shade = Number.isFinite(value) ? value : DEFAULT_PREFERENCES.FLOOR_SHADE;
    this._floorShade = Math.min(Math.max(Math.round(shade), 0), 100);
    this.applyFloor();
  }

  get floorShade() {
    return this._floorShade;
  }

  /**
   * Background colour of the 3D view, `#rrggbb` (saved in the show)
   *
   * @type {String}
   */
  set background(value) {
    if (History.on) History.record(this, 'background');
    this._background = /^#[0-9a-f]{6}$/i.test(value) ? value : DEFAULT_PREFERENCES.BACKGROUND;
    if (SceneManager.background) SceneManager.background.set(this._background);
    this.invalidate();
  }

  get background() {
    return this._background;
  }

  /**
   * Camera field of view, 20 to 90 (°, vertical) (saved in the show)
   *
   * @type {Number}
   */
  set fov(value) {
    if (History.on) History.record(this, 'fov');
    const fov = Number.isFinite(value) ? value : DEFAULT_PREFERENCES.FOV;
    this._fov = Math.min(Math.max(Math.round(fov), 20), 90);
    if (this.camera) {
      this.camera.fov = this._fov;
      this.camera.updateProjectionMatrix();
    }
    if (this.moves) this.moves.homeFov = this._fov;
    this.invalidate();
  }

  get fov() {
    return this._fov;
  }

  /**
   * The show's own Home view, `{ position: [x, y, z], target: [x, y, z] }` in metres, or null for
   * the default (the whole rig from the audience side) (saved in the show)
   *
   * @type {?Object}
   */
  set home(value) {
    if (History.on) History.record(this, 'home');
    const point = (list) => Array.isArray(list) && list.length === 3
      && list.every((v) => Number.isFinite(v));
    this._home = value && point(value.position) && point(value.target)
      ? { position: [...value.position], target: [...value.target] }
      : null;
    if (this.moves) this.moves.homeView = this._home;
  }

  get home() {
    return this._home;
  }

  /**
   * Makes the current view the show's Home
   *
   * @public
   */
  setHomeFromView() {
    const { position, target } = this.currentView();
    this.home = { position, target };
  }

  /**
   * The view on screen: the camera's position and the point it looks at, in metres to the
   * centimetre, and its field of view (°)
   *
   * @public
   * @returns {{position: Array<Number>, target: Array<Number>, fov: Number}}
   */
  currentView() {
    const round = (v) => Math.round(v * 100) / 100;
    return {
      position: this.camera.position.toArray().map(round),
      target: this.controls.target.toArray().map(round),
      fov: Math.round(this.camera.fov),
    };
  }

  /**
   * Moves the camera to a view (a shot's), in about half a second
   *
   * @public
   * @param {{position: Array<Number>, target: Array<Number>, fov: Number}} view
   * @param {Number} [ms] length of the move (0: at once)
   */
  goToView(view, ms = undefined) {
    const target = new THREE.Vector3().fromArray(view.target);
    const direction = new THREE.Vector3().fromArray(view.position).sub(target);
    const distance = direction.length();
    if (!distance) return;
    this.moves.flyTo(target, direction.divideScalar(distance), distance, ms, view.fov);
  }

  /**
   * Moves the camera to the camera lane's view at the playhead (nothing with no shots)
   *
   * @public
   */
  goToLane() {
    const pose = this.lane && this.lane.current();
    if (!pose) return;
    this.moves.flyTo(pose.target, pose.direction, pose.distance, undefined, pose.fov);
  }

  /**
   * Draws the camera lane's path in the view (null: none)
   *
   * @public
   * @param {?Array<Object>} shots shots, by start
   * @param {Array<Number>} [selected] ids of the shots shown brighter
   */
  setCameraPath(shots, selected = []) {
    if (!this.cameraPath) return;
    this.cameraPath.set(shots, selected);
    this.invalidate();
  }

  /**
   * The operator took the camera
   *
   * @private
   */
  cameraTaken = () => {
    if (this.onCameraTaken) this.onCameraTaken();
  };

  /**
   * Applies the floor's visibility and shade to the floor, its light receiver and the lighting
   *
   * @private
   */
  applyFloor() {
    const shade = this._floorShade / 100;
    if (this.floorMaterial) {
      this.floorMaterial.color.copy(FLOOR_TINT)
        .multiplyScalar(this._globalBrightness * FLOOR_AMBIENT * shade);
    }
    if (this.floorAlbedo) this.floorAlbedo.color.copy(FLOOR_TINT).multiplyScalar(shade);
    if (this.floorMesh) this.floorMesh.visible = this._floor;
    if (this.lighting) {
      this.lighting.setFloorVisible(this._floor);
      this.lighting.setFloorTint(this.floorAlbedo ? this.floorAlbedo.color : FLOOR_TINT);
    }
    this.invalidate();
  }

  /**
   * Quality setting index (see QUALITY_OPTIONS): Auto, Guides, Low, Medium, High
   *
   * @type {Number}
   */
  set quality(index) {
    const quality = Visualizer.QUALITY_OPTIONS[index];
    if (!quality) return;
    if (quality === QUALITY_SETTINGS.AUTO && this.qualitySettings.quality !== quality) {
      this.governor = null;
    }
    this.qualitySettings.quality = quality;
    this.saveQuality();
  }

  get quality() {
    return Visualizer.QUALITY_OPTIONS.indexOf(this.qualitySettings.quality);
  }

  /**
   * Resolution scale index of the lighting (see RESOLUTION_SCALES), used when quality isn't Auto
   *
   * @type {Number}
   */
  set resolutionScale(index) {
    if (RESOLUTION_SCALES[index] === undefined) return;
    this.qualitySettings.scale = RESOLUTION_SCALES[index];
    this.saveQuality();
  }

  get resolutionScale() {
    return RESOLUTION_SCALES.indexOf(this.qualitySettings.scale);
  }

  /**
   * Beam guides setting index (see GUIDE_OPTIONS): Auto, On, Off
   *
   * @type {Number}
   */
  set beamGuides(index) {
    const guides = Visualizer.GUIDE_OPTIONS[index];
    if (!guides) return;
    this.qualitySettings.guides = guides;
    this.saveQuality();
  }

  get beamGuides() {
    return Visualizer.GUIDE_OPTIONS.indexOf(this.qualitySettings.guides);
  }

  /**
   * Render resolution index (see RENDER_SCALES): pixel ratio of the whole view
   *
   * @type {Number}
   */
  set renderScale(index) {
    if (RENDER_SCALES[index] === undefined) return;
    this.qualitySettings.renderScale = RENDER_SCALES[index];
    this.saveQuality();
  }

  get renderScale() {
    return RENDER_SCALES.indexOf(this.qualitySettings.renderScale);
  }

  /**
   * Move step index of the gizmo (see MOVE_SNAPS), kept on this device
   *
   * @type {Number}
   */
  set moveSnap(index) {
    if (MOVE_SNAPS[index] === undefined) return;
    this.qualitySettings.moveSnap = MOVE_SNAPS[index];
    this.saveDeviceSettings();
  }

  get moveSnap() {
    return MOVE_SNAPS.indexOf(this.qualitySettings.moveSnap ?? 0.5);
  }

  /**
   * Rotate step index of the gizmo (see ROTATE_SNAPS), kept on this device
   *
   * @type {Number}
   */
  set rotateSnap(index) {
    if (ROTATE_SNAPS[index] === undefined) return;
    this.qualitySettings.rotateSnap = ROTATE_SNAPS[index];
    this.saveDeviceSettings();
  }

  get rotateSnap() {
    return ROTATE_SNAPS.indexOf(this.qualitySettings.rotateSnap ?? 0);
  }

  /**
   * Whether the stats panel shows in the view's corner, kept on this device
   *
   * @type {Boolean}
   */
  set showStats(value) {
    this.qualitySettings.stats = Boolean(value);
    this.saveDeviceSettings();
  }

  get showStats() {
    return Boolean(this.qualitySettings.stats);
  }

  /**
   * Whether the view gizmo shows, kept on this device (on unless turned off)
   *
   * @type {Boolean}
   */
  set showViewGizmo(value) {
    this.qualitySettings.viewGizmo = Boolean(value);
    this.saveDeviceSettings();
  }

  get showViewGizmo() {
    return this.qualitySettings.viewGizmo !== false;
  }

  /**
   * Which fixtures get a label, as an index of LABEL_MODES (off, selected, all), kept on this
   * device
   *
   * @type {Number}
   */
  set labels(index) {
    if (LABEL_MODES[index] === undefined) return;
    this.qualitySettings.labels = LABEL_MODES[index];
    this.saveDeviceSettings();
  }

  get labels() {
    const index = LABEL_MODES.indexOf(this.qualitySettings.labels);
    return index < 0 ? 1 : index;
  }

  /**
   * What a label says, as an index of LABEL_TEXTS (name, address, both), kept on this device
   *
   * @type {Number}
   */
  set labelText(index) {
    if (LABEL_TEXTS[index] === undefined) return;
    this.qualitySettings.labelText = LABEL_TEXTS[index];
    this.saveDeviceSettings();
  }

  get labelText() {
    return Math.max(0, LABEL_TEXTS.indexOf(this.qualitySettings.labelText));
  }

  /**
   * Sets the fixture labels' texts (the view feeds them: names and addresses live in the show)
   *
   * @public
   * @param {Array<{id: Number, name: String, address: String}>} texts One entry per fixture
   */
  setLabelTexts(texts) {
    if (!this.fixtureLabels) return;
    this.fixtureLabels.setTexts(texts);
    this.invalidate();
  }

  /**
   * Stores the device settings and applies the gizmo steps and overlays (not the quality)
   *
   * @private
   */
  saveDeviceSettings() {
    if (!this.showcase) saveQualitySettings(this.qualitySettings);
    this.applyDeviceSettings();
  }

  /**
   * Applies the gizmo steps and shows or hides the overlays
   *
   * @private
   */
  applyDeviceSettings() {
    if (Controls.handle) {
      const move = this.qualitySettings.moveSnap ?? 0.5;
      const rotate = this.qualitySettings.rotateSnap ?? 0;
      Controls.handle.translationSnap = move || null;
      Controls.handle.rotationSnap = rotate ? THREE.MathUtils.degToRad(rotate) : null;
    }
    if (this.stats) this.stats.dom.style.display = this.showStats ? 'flex' : 'none';
    if (this.viewGizmo) this.viewGizmo.element.style.display = this.showViewGizmo ? '' : 'none';
    if (this.fixtureLabels) {
      this.fixtureLabels.mode = LABEL_MODES[this.labels];
      this.fixtureLabels.text = LABEL_TEXTS[this.labelText];
      this.fixtureLabels.setVisible(this.fixtureLabels.mode !== LABELS.OFF);
    }
    this.invalidate();
  }

  /**
   * Builds the stats panel in the view's top-left corner: frames per second, frame time and
   * draw calls of the drawn frames, side by side (hidden until turned on)
   *
   * @private
   */
  prepareStats() {
    this.stats = new Stats();
    this.drawsPanel = this.stats.addPanel(new Stats.Panel('DRAWS', '#ff8', '#221'));
    Object.assign(this.stats.dom.style, {
      position: 'absolute',
      top: 'var(--space-4)',
      left: 'var(--space-4)',
      zIndex: 'auto',
      pointerEvents: 'none',
      gap: 'var(--space-2)',
    });
    // stats.js shows one panel at a time (a click switches): show frames per second, frame time
    // and draw calls together (not the memory panel Chrome adds)
    const shown = [this.stats.dom.children[0], this.stats.dom.children[1], this.drawsPanel.dom];
    Array.from(this.stats.dom.children).forEach((panel) => {
      panel.style.display = shown.includes(panel) ? 'block' : 'none';
    });
    this.domElement.parentElement.appendChild(this.stats.dom);
    // Draw calls are counted over the whole frame (every pass), reset when a frame starts
    this.renderer.info.autoReset = false;
  }

  /**
   * Quality level and lighting resolution in use (with Auto, the governor's choice)
   *
   * @type {Object}
   */
  get effectiveQuality() {
    return {
      level: this.lighting ? this.lighting.level : null,
      scale: this.lighting ? this.lighting.scale : null,
      guides: this.lighting ? this.lighting.guides : null,
    };
  }

  /**
   * Stores the quality settings on this device and applies them
   *
   * @private
   */
  saveQuality() {
    if (!this.showcase) saveQualitySettings(this.qualitySettings);
    this.applyQuality();
  }

  /**
   * Applies the quality settings (or the governor's choice with Auto) to the lighting
   *
   * @private
   */
  applyQuality() {
    if (!this.lighting) return;
    const {
      quality, scale, guides, renderScale,
    } = this.qualitySettings;
    if (this.renderer.getPixelRatio() !== renderScale) {
      this.renderer.setPixelRatio(renderScale);
      this.lighting.resize();
    }
    const auto = quality === QUALITY_SETTINGS.AUTO;
    if (auto && !this.governor) {
      this.governor = new QualityGovernor(startingLevel(this.renderer.getContext()));
    }
    const level = auto ? this.governor.level : quality;
    this.lighting.level = level;
    if (this.fixtureRenderer) this.fixtureRenderer.setModelLevel(level);
    this.lighting.scale = auto ? this.governor.scale : scale;
    this.lighting.airSamples = auto ? this.governor.airSamples : AIR_SAMPLES[0];
    this.lighting.guides = guides === GUIDE_SETTINGS.ON
      || (guides === GUIDE_SETTINGS.AUTO && level === QUALITY_LEVELS.GUIDES);
    this.invalidate();
  }

  /**
   * Asks for a new frame (nothing is drawn while nothing changes)
   *
   * @public
   */
  invalidate = () => {
    this.needsRender = true;
  };

  get showData() {
    return {
      hazeDensity: this.hazeDensity,
      exposure: this.exposure,
      globalBrightness: this.globalBrightness,
      grid: this.grid,
      floor: this.floor,
      floorShade: this.floorShade,
      background: this.background,
      fov: this.fov,
      home: this.home,
    };
  }

  /**
   * Starts rendering loop.
   * Pools the rendering function into the animation manager's pool
   *
   * @public
   */
  startRender() {
    if (!this.animation) {
      this.animation = AnimationManager.add(this.render.bind(this));
    }
  }

  /**
   * Stops rendering loop.
   * Removes of the rendering function from the animation manager's pool
   *
   * @public
   */
  stopRender() {
    if (this.animation) {
      AnimationManager.dispose(this.animation);
      this.animation = null;
    }
  }

  /**
   * Sets up visualizer environment
   *
   * @public
   * @async
   */
  async main() {
    // Body light: a key light and a sky/ground ambient, so fixture bodies read in the dark
    this.globalLightHandle = new THREE.DirectionalLight('white', this._globalBrightness * BODY_LIGHT.KEY);
    this.globalLightHandle.castShadow = false;
    this.globalLightHandle.position.set(-10, -10, 10);
    this.skyLightHandle = new THREE.HemisphereLight(BODY_LIGHT.SKY_COLOR, BODY_LIGHT.GROUND_COLOR,
      this._globalBrightness * BODY_LIGHT.SKY);
    this.skyLightHandle.position.set(0, 0, 1);

    GeometryFixture.prepareInstanciation(SceneManager);
    this.fixtureRenderer = new FixtureRenderer(this.invalidate);
    if (this.lighting) this.fixtureRenderer.setModelLevel(this.lighting.level);

    // Floor: the checkerboard, or a plain matte surface in showcase mode
    const texture = this.showcase ? Visualizer.plainTexture() : await new THREE.TextureLoader()
      .setPath(import.meta.env.VITE_STATIC_URL)
      .loadAsync('./visualizer/textures/environment/checkerboard_default.jpg');

    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    if (!this.showcase) texture.repeat.set(8, 8);

    if (this.showcase) {
      this.addFloor(texture);
      return;
    }

    const gridHelper = new InfiniteGridHelper(5, 100, new THREE.Color('white'), 100);
    gridHelper.rotateX(Math.PI / 2.0);
    gridHelper.position.setZ(-0.3);
    gridHelper.visible = this._grid;
    this.gridHelper = gridHelper;
    SceneManager.add(gridHelper);

    this.addFloor(texture);
  }

  /**
   * Adds the floor, a beam light receiver, and the body lights aimed at it
   *
   * @private
   * @param {THREE.Texture} texture Floor albedo map
   */
  addFloor(texture) {
    // The floor is unlit: beam light is added by the lighting passes (see stage_lighting.js)
    this.floorMaterial = new THREE.MeshBasicMaterial({ map: texture });
    this.floorMaterial.color.copy(FLOOR_TINT).multiplyScalar(this._globalBrightness * FLOOR_AMBIENT);

    const floor_geometry = new THREE.BoxGeometry(FLOOR_SIZE, FLOOR_SIZE, 0.5, 1, 1, 1);
    const floor = new THREE.Mesh(floor_geometry, this.floorMaterial);
    floor.position.setZ(-0.25);
    this.floorMesh = floor;
    this.floorAlbedo = new THREE.MeshBasicMaterial({ map: texture, color: FLOOR_TINT });
    this.lighting.addReceiver(floor, this.floorAlbedo);
    this.lighting.setFloor(texture, FLOOR_SIZE, FLOOR_TINT);
    this.applyFloor();

    this.globalLightHandle.target = floor;

    SceneManager.add(this.globalLightHandle, this.skyLightHandle, floor);
    this.invalidate();
  }

  /**
   * Prepares the beam lighting and applies the stored quality settings
   *
   * @public
   */
  prepareLighting() {
    this.lighting = new StageLighting(this.renderer, SceneManager, this.camera, this.beamState);
    this.applyQuality();
    this.applyHaze();
    this.lighting.setAmbient(this._globalBrightness * FLOOR_AMBIENT);
    this.lighting.setExposure(this._exposure / 100);
    this.domElement.addEventListener('pointermove', this.invalidate);
    this.domElement.addEventListener('pointerdown', this.invalidate);
    this.domElement.addEventListener('pointerup', this.invalidate);
    this.domElement.addEventListener('wheel', this.invalidate);
    window.addEventListener('keydown', this.invalidate);
  }

  /**
   * Prepares WebGL renderer
   *
   * @public
   */
  prepareRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.domElement,
      antialias: true,
    });

    this.renderer.autoClear = true;
    this.renderer.shadowMap.autoUpdate = true;
    this.renderer.physicallyCorrectLights = true;
    // Pixel ratio of the view: the Render resolution setting (applyQuality), 80% by default
    this.renderer.setPixelRatio(this.qualitySettings.renderScale);
    // Neutral keeps hues (ACES turned saturated blues purple and greyed colours)
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  /**
   * Prepares Visualizer's camera
   *
   * @public
   */
  prepareCamera() {
    const width = this.domElement.offsetWidth;
    const height = this.domElement.clientHeight;
    const aspect = width / height;
    this.camera = new THREE.PerspectiveCamera(this._fov, aspect, 0.01, 1000);
    this.camera.up.set(0, 0, 1);
    this.camera.position.y = 40;
    this.camera.position.z = 10;
    this.camera.position.x = 40;
    this.camera.lookAt(0, 0, 0);
  }

  /**
   * Prepares Visualizer's camera controls
   *
   * @public
   */
  prepareControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.screenSpacePannning = false;
    this.controls.minDistance = 1;
    this.controls.maxDistance = 100;
    this.controls.maxPolarAngle = Math.PI;
    this.moves = new CameraMoves(
      this.camera,
      this.controls,
      () => this.fixtureRenderer && this.fixtureRenderer.instances,
    );
    this.moves.homeView = this._home;
    this.moves.homeFov = this._fov;
    this.lane = new CameraLane(this.camera, this.controls);
    this.cameraPath = new CameraPathView();
    this.controls.addEventListener('start', this.cameraTaken);
    AnimationManager.add(() => {
      if (this.lane.update()) this.moves.stop();
      this.moves.update();
      this.controls.update();
    });
  }

  /**
   * Resize handler.
   * Handles renderer's resizing and ensures preservation of screen aspect ratio.
   *
   * @public
   */
  resize() {
    const width = this.domElement.offsetWidth;
    const height = this.domElement.clientHeight;
    const aspect = width / height;
    if (this.width !== width || this.height !== height) {
      this.width = width;
      this.height = height;
      this.renderer.setSize(width, height);
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
      if (this.lighting) this.lighting.resize();
      if (this.fixtureLabels) this.fixtureLabels.resize(width, height);
      this.invalidate();
    }
  }

  /**
   * Compiles the programs that are otherwise first needed when something gets selected (the
   * move/rotate gizmo and the selection box): one frame is drawn with the first fixture
   * selected, then the selection is put back. Run once, at boot, behind the splash, so the
   * first selection during a show doesn't stall the main thread (and DMX output with it).
   *
   * @public
   * @returns {Boolean} Whether it ran (false while no fixture is patched)
   */
  warmUp() {
    const renderer = this.fixtureRenderer;
    const [firstId] = renderer ? renderer.instances.keys() : [];
    if (firstId === undefined) return false;
    const previous = renderer.selection || { ids: [], gizmo: false };
    renderer.setSelection([firstId], true);
    this.camera.updateMatrixWorld();
    SceneManager.updateMatrixWorld();
    this.lighting.render();
    renderer.setSelection(previous.ids, previous.gizmo);
    this.invalidate();
    return true;
  }

  /**
   * Render function: decodes changed fixtures, then draws a frame only when something changed
   * (DMX, camera, gizmo, settings, a running beam animation)
   *
   * @public
   * @param {Number} t Time in seconds
   */
  render(t) {
    if (this.fixtureRenderer && this.fixtureRenderer.update()) this.needsRender = true;
    if (GeometryFixture.update(t)) this.needsRender = true;
    this.camera.updateMatrixWorld();
    if (Visualizer.matrixMoved(this.lastView, this.camera.matrixWorld)
      || Visualizer.matrixMoved(this.lastProjection, this.camera.projectionMatrix)) {
      this.lastView.copy(this.camera.matrixWorld);
      this.lastProjection.copy(this.camera.projectionMatrix);
      this.needsRender = true;
      if (this.viewGizmo) this.viewGizmo.update(this.camera);
    }
    if (!this.needsRender) {
      this.lastFrameAt = null;
      return;
    }
    this.needsRender = false;
    const now = performance.now();
    GeometryFixture.writeBeams(this.beamState);
    SceneManager.updateMatrixWorld();
    const stats = this.stats && this.showStats ? this.stats : null;
    if (stats) stats.begin();
    if (this.stats) this.renderer.info.reset();
    this.lighting.render();
    // No outline at Guides (software rendering): it stalls the software renderer when an effect
    // starts. Labels show the selection there
    if (this.fixtureRenderer && this.fixtureRenderer.hasHighlight
      && this.lighting.level !== QUALITY_LEVELS.GUIDES) {
      this.outline.render(this.renderer, SceneManager, this.camera);
    }
    if (this.cameraPath) this.cameraPath.render(this.renderer, this.camera);
    if (this.fixtureLabels && this.fixtureLabels.mode !== LABELS.OFF && this.fixtureRenderer) {
      this.fixtureLabels.render(
        this.camera,
        this.fixtureRenderer.instances,
        this.fixtureRenderer.hasHighlight,
      );
    }
    if (stats) {
      stats.end();
      this.drawsPanel.update(this.renderer.info.render.calls, 2000);
    }
    const work = performance.now() - now;
    if (this.governor && this.lastFrameAt !== null
      && this.qualitySettings.quality === QUALITY_SETTINGS.AUTO
      && this.governor.sample(now - this.lastFrameAt, work, now)) {
      this.applyQuality();
    }
    this.lastFrameAt = now;
  }
}

/**
 * Whether a matrix moved since its last copy. Orbit controls recompute the camera every frame,
 * which changes the last bits of its matrix even when it stands still.
 *
 * @param {THREE.Matrix4} last Last copy
 * @param {THREE.Matrix4} current Current matrix
 * @returns {Boolean} Whether an element changed by more than 1e-6
 */
Visualizer.matrixMoved = (last, current) => {
  for (let i = 0; i < 16; i++) {
    if (Math.abs(last.elements[i] - current.elements[i]) > 1e-6) return true;
  }
  return false;
};

/**
 * A 1×1 white texture: a plain floor whose colour comes from the floor tint
 *
 * @returns {THREE.DataTexture} Texture
 */
Visualizer.plainTexture = () => {
  const texture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  texture.needsUpdate = true;
  return texture;
};

/**
 * Quality setting options, in the order the settings popup lists them
 *
 * @type {Array<String>}
 */
Visualizer.QUALITY_OPTIONS = [
  QUALITY_SETTINGS.AUTO,
  QUALITY_SETTINGS.GUIDES,
  QUALITY_SETTINGS.LOW,
  QUALITY_SETTINGS.MEDIUM,
  QUALITY_SETTINGS.HIGH,
];

/**
 * Beam guides setting options, in the order the settings popup lists them
 *
 * @type {Array<String>}
 */
Visualizer.GUIDE_OPTIONS = [GUIDE_SETTINGS.AUTO, GUIDE_SETTINGS.ON, GUIDE_SETTINGS.OFF];

export default Visualizer;
