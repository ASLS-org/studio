import * as THREE from 'three';
import { turnBetween } from './camera_path';

/**
 * How long a camera move takes, in ms
 *
 * @constant {Number} MOVE_MS
 */
const MOVE_MS = 500;

/**
 * Space kept around fixtures when framing them, in metres
 *
 * @constant {Number} FRAME_PADDING
 */
const FRAME_PADDING = 0.5;

/**
 * Distance an empty stage is seen from, in metres
 *
 * @constant {Number} EMPTY_DISTANCE
 */
const EMPTY_DISTANCE = 25;

/**
 * Angle kept off the poles for Top and Below, in radians, so the orbit stays stable and the back
 * of the stage is at the top of the view
 *
 * @constant {Number} POLE_OFFSET
 */
const POLE_OFFSET = 0.001;

/**
 * Direction Home looks from: the audience side (−Y), a little right, about 35° up
 *
 * @constant {THREE.Vector3} HOME_DIRECTION
 */
const HOME_DIRECTION = new THREE.Vector3(0.35, -1, 0.7).normalize();

/**
 * Direction the camera looks from for each view of the view gizmo (stage directions: audience
 * at −Y, back at +Y, X left to right as the audience sees it, Z up)
 *
 * @constant {Object<String, THREE.Vector3>} VIEW_DIRECTIONS
 */
export const VIEW_DIRECTIONS = {
  posX: new THREE.Vector3(1, 0, 0),
  negX: new THREE.Vector3(-1, 0, 0),
  posY: new THREE.Vector3(0, 1, 0),
  negY: new THREE.Vector3(0, -1, 0),
  posZ: new THREE.Vector3(0, -Math.sin(POLE_OFFSET), Math.cos(POLE_OFFSET)),
  negZ: new THREE.Vector3(0, -Math.sin(POLE_OFFSET), -Math.cos(POLE_OFFSET)),
};

const IDENTITY = new THREE.Quaternion();

/**
 * @class CameraMoves
 * @classdesc The camera's only moves besides the operator's own orbit, pan and zoom: views of the
 * view gizmo, Home and Frame. A move swings around the point the camera looks at (direction
 * slerped, distance and target lerped) and stops as soon as the operator takes over. Nothing
 * else moves the camera.
 */
export default class CameraMoves {
  /**
   * @param {THREE.PerspectiveCamera} camera The visualizer's camera (Z up)
   * @param {Object} controls Its orbit controls
   * @param {Function} getInstances Returns the rendered fixtures (Map of id → instance)
   */
  constructor(camera, controls, getInstances) {
    this.camera = camera;
    this.controls = controls;
    this.getInstances = getInstances;
    /**
     * The show's own Home (`{ position, target }` arrays in metres), or null for the default
     *
     * @type {?Object}
     */
    this.homeView = null;
    /**
     * The show's own field of view (°), which Home gives back to the camera
     *
     * @type {?Number}
     */
    this.homeFov = null;
    this.moving = false;
    this.startedAt = 0;
    this.duration = MOVE_MS;
    this.fromTarget = new THREE.Vector3();
    this.toTarget = new THREE.Vector3();
    this.fromDirection = new THREE.Vector3();
    this.fromDistance = 0;
    this.toDistance = 0;
    this.fromFov = 0;
    this.toFov = 0;
    this.turn = new THREE.Quaternion();
    this.step = new THREE.Quaternion();
    this.direction = new THREE.Vector3();
    this.box = new THREE.Box3();
    this.point = new THREE.Vector3();
    this.center = new THREE.Vector3();
    this.stop = this.stop.bind(this);
    controls.addEventListener('start', this.stop);
  }

  /**
   * Moves the camera to look at `target` from `direction`, `distance` away
   *
   * @public
   * @param {THREE.Vector3} target Point looked at
   * @param {THREE.Vector3} direction Unit vector from the target to the camera
   * @param {Number} distance Distance from the target, in metres
   * @param {Number} [ms] Length of the move (0: at once)
   * @param {Number} [fov] Field of view it ends with (°; the camera's by default)
   */
  flyTo(target, direction, distance, ms = MOVE_MS, fov = this.camera.fov) {
    const { controls, camera } = this;
    const limited = THREE.MathUtils.clamp(distance, controls.minDistance, controls.maxDistance);
    this.fromTarget.copy(controls.target);
    this.fromDirection.subVectors(camera.position, controls.target);
    this.fromDistance = this.fromDirection.length() || 1;
    this.fromDirection.divideScalar(this.fromDistance);
    this.toTarget.copy(target);
    this.toDistance = limited;
    this.fromFov = camera.fov;
    this.toFov = fov;
    turnBetween(this.fromDirection, direction, this.turn);
    this.duration = ms;
    this.startedAt = performance.now();
    this.moving = true;
    if (ms <= 0) this.update(this.startedAt);
  }

  /**
   * Advances a move: called on every animation frame before the orbit controls update (does
   * nothing when no move runs)
   *
   * @public
   * @param {Number} [now] Current time, in ms
   */
  update(now = performance.now()) {
    if (!this.moving) return;
    const linear = this.duration > 0 ? Math.min(1, (now - this.startedAt) / this.duration) : 1;
    const t = 1 - (1 - linear) ** 3;
    this.step.slerpQuaternions(IDENTITY, this.turn, t);
    this.direction.copy(this.fromDirection).applyQuaternion(this.step);
    const distance = this.fromDistance + (this.toDistance - this.fromDistance) * t;
    this.controls.target.lerpVectors(this.fromTarget, this.toTarget, t);
    this.camera.position.copy(this.controls.target).addScaledVector(this.direction, distance);
    this.camera.lookAt(this.controls.target);
    if (this.fromFov !== this.toFov) {
      this.camera.fov = this.fromFov + (this.toFov - this.fromFov) * t;
      this.camera.updateProjectionMatrix();
    }
    if (linear >= 1) this.moving = false;
  }

  /**
   * Stops a running move where it is (the operator took over)
   *
   * @public
   */
  stop() {
    this.moving = false;
  }

  /**
   * Turns the camera to one of the view gizmo's views, around the point it looks at, from the
   * same distance
   *
   * @public
   * @param {String} axis `posX`, `negX`, `posY`, `negY`, `posZ` or `negZ`
   */
  view(axis) {
    const direction = VIEW_DIRECTIONS[axis];
    if (!direction) return;
    const distance = this.camera.position.distanceTo(this.controls.target);
    this.flyTo(this.controls.target, direction, distance);
  }

  /**
   * Frames fixtures along the current direction: they fill the view. No fixture found frames the
   * whole rig.
   *
   * @public
   * @param {Array<Number>} [ids] Fixture ids
   */
  frame(ids = []) {
    const radius = this.bounds(ids) || this.bounds();
    this.direction.subVectors(this.camera.position, this.controls.target).normalize();
    if (!radius) {
      this.flyTo(this.center.set(0, 0, 0), this.direction, EMPTY_DISTANCE);
      return;
    }
    this.flyTo(this.center, this.direction, this.distanceFor(radius));
  }

  /**
   * Goes to the show's own Home, else looks at the whole rig from the audience side, three
   * quarters from above; with the show's own field of view
   *
   * @public
   * @param {Number} [ms] Length of the move (0: at once)
   */
  home(ms = MOVE_MS) {
    const fov = this.homeFov || this.camera.fov;
    if (this.homeView) {
      this.center.fromArray(this.homeView.target);
      this.point.fromArray(this.homeView.position).sub(this.center);
      const distance = this.point.length();
      if (distance > 0) {
        this.flyTo(this.center, this.point.divideScalar(distance), distance, ms, fov);
        return;
      }
    }
    const radius = this.bounds();
    if (!radius) {
      this.flyTo(this.center.set(0, 0, 0), HOME_DIRECTION, EMPTY_DISTANCE, ms, fov);
      return;
    }
    this.flyTo(this.center, HOME_DIRECTION, this.distanceFor(radius, fov), ms, fov);
  }

  /**
   * Sets `center` to the middle of the fixtures' bounding box and returns the radius that holds
   * them (padding included)
   *
   * @private
   * @param {Array<Number>} [ids] Fixture ids (none: every fixture)
   * @returns {Number} Radius in metres, 0 when no fixture was found
   */
  bounds(ids) {
    const instances = this.getInstances();
    if (!instances || !instances.size) return 0;
    this.box.makeEmpty();
    const add = (instance) => {
      const position = instance && instance.model && instance.model.position;
      if (position) this.box.expandByPoint(this.point.set(position.x, position.y, position.z));
    };
    if (ids && ids.length) ids.forEach((id) => add(instances.get(Number(id))));
    else instances.forEach(add);
    if (this.box.isEmpty()) return 0;
    this.box.getCenter(this.center);
    return this.box.min.distanceTo(this.box.max) / 2 + FRAME_PADDING;
  }

  /**
   * Distance at which a sphere of `radius` fills the narrower side of the view
   *
   * @private
   * @param {Number} radius Sphere radius, in metres
   * @param {Number} [fov] Field of view (°; the camera's by default)
   * @returns {Number} Distance in metres
   */
  distanceFor(radius, fov = this.camera.fov) {
    const vertical = THREE.MathUtils.degToRad(fov);
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * this.camera.aspect);
    return radius / Math.sin(Math.min(vertical, horizontal) / 2);
  }
}
