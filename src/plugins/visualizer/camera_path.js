import * as THREE from 'three';

const UP = new THREE.Vector3(0, 0, 1);
const IDENTITY = new THREE.Quaternion();
const axis = new THREE.Vector3();

/**
 * The turn that swings the camera from one direction to another around the point it looks at;
 * opposite views swing over the top (as in Blender) rather than through an arbitrary side
 *
 * @param {THREE.Vector3} from Unit vector from the target to the camera
 * @param {THREE.Vector3} to Unit vector from the target to the camera
 * @param {THREE.Quaternion} turn Filled
 */
export function turnBetween(from, to, turn) {
  if (from.dot(to) < -0.999) {
    axis.crossVectors(from, UP);
    if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
    turn.setFromAxisAngle(axis.normalize(), Math.PI);
  } else {
    turn.setFromUnitVectors(from, to);
  }
}

/**
 * A place of the camera: the point it looks at, the direction and distance it looks from, its
 * field of view
 *
 * @returns {Object}
 */
const createPose = () => ({
  target: new THREE.Vector3(),
  direction: new THREE.Vector3(),
  distance: 1,
  fov: 50,
});

/**
 * Where a shot puts the camera, its drift part of the way: closer or further along the view, or
 * around the vertical through the point looked at (left and right as the camera sees them)
 *
 * @param {Object} shot models/DMX/camera.shot.model.js
 * @param {Number} along how far its drift is, 0 to 1
 * @param {Object} pose Filled
 */
function poseOf(shot, along, pose) {
  const { position, target, fov } = shot.view;
  pose.target.fromArray(target);
  pose.direction.fromArray(position).sub(pose.target);
  pose.distance = pose.direction.length();
  if (pose.distance < 1e-3) {
    pose.distance = 1;
    pose.direction.set(0, -1, 0);
  } else pose.direction.divideScalar(pose.distance);
  pose.fov = fov;
  const gone = shot.reach * along;
  if (!gone) return;
  if (shot.drift === 'push') pose.distance *= 1 - gone / 100;
  else if (shot.drift === 'pull') pose.distance *= 1 + gone / 100;
  else {
    const angle = THREE.MathUtils.degToRad(shot.drift === 'left' ? -gone : gone);
    pose.direction.applyAxisAngle(UP, angle);
  }
}

/**
 * Turns what the camera lane says of a position into a place of the camera, without allocating
 */
export class CameraPoser {
  constructor() {
    this.from = createPose();
    this.to = createPose();
    this.turn = new THREE.Quaternion();
    this.step = new THREE.Quaternion();
    this.pose = createPose();
  }

  /**
   * The camera's place on a hold or a move
   *
   * @public
   * @param {{from: Object, to: ?Object, t: Number, fromDrift: Number}} state `Timeline.cameraAt`'s
   * @returns {Object} `pose`: target, direction, distance, fov
   */
  place(state) {
    const { from, to, pose } = this;
    if (!state.to) {
      poseOf(state.from, state.fromDrift, pose);
      return pose;
    }
    poseOf(state.from, state.fromDrift, from);
    poseOf(state.to, 0, to);
    turnBetween(from.direction, to.direction, this.turn);
    this.step.slerpQuaternions(IDENTITY, this.turn, state.t);
    pose.direction.copy(from.direction).applyQuaternion(this.step);
    pose.target.lerpVectors(from.target, to.target, state.t);
    pose.distance = from.distance + (to.distance - from.distance) * state.t;
    pose.fov = from.fov + (to.fov - from.fov) * state.t;
    return pose;
  }
}

/**
 * @class CameraLane
 * @classdesc Places the camera along the timeline's camera lane whenever the playhead moves. With
 * the playhead still it leaves the camera alone, so the operator's own moves and edits stay
 */
export class CameraLane {
  /**
   * @param {THREE.PerspectiveCamera} camera The visualizer's camera
   * @param {Object} controls Its orbit controls
   */
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;
    /**
     * What it follows, or null: `position()` gives the playhead in bars (null: not following),
     * `loads()` a number that changes when another show opens, `at(position, out)` what the lane
     * says there (false with no shots)
     *
     * @type {?Object}
     */
    this.source = null;
    this.poser = new CameraPoser();
    this.state = {
      from: null, to: null, t: 0, fromDrift: 0,
    };
    this.position = null;
    this.loads = null;
  }

  /**
   * The lane's view at the playhead now, or null (not following, no shots)
   *
   * @public
   * @returns {?Object} pose: target, direction, distance, fov
   */
  current() {
    const position = this.source ? this.source.position() : null;
    if (position === null || !this.source.at(position, this.state)) return null;
    return this.poser.place(this.state);
  }

  /**
   * Each frame: takes the lane's view when the playhead moved since the last one. No allocation
   *
   * @public
   * @returns {Boolean} Whether it placed the camera
   */
  update() {
    const { source } = this;
    const position = source ? source.position() : null;
    const loads = source ? source.loads() : null;
    const last = this.position;
    const sameShow = loads === this.loads;
    this.position = position;
    this.loads = loads;
    // Just turned on, or another show: from the next move on
    if (position === null || last === null || !sameShow || position === last) return false;
    if (!source.at(position, this.state)) return false;
    const pose = this.poser.place(this.state);
    const { camera, controls } = this;
    controls.target.copy(pose.target);
    camera.position.copy(pose.target).addScaledVector(
      pose.direction,
      THREE.MathUtils.clamp(pose.distance, controls.minDistance, controls.maxDistance),
    );
    camera.lookAt(controls.target);
    if (camera.fov !== pose.fov) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
    return true;
  }
}
