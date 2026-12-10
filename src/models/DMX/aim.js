/**
 * Pan and tilt in degrees, and aiming: where a moving head's beam points for a pan and a tilt,
 * and the pan and tilt that point it at a spot on stage. Pure functions, matching the
 * visualizer: Z is up, a fixture at rotation 0 points its beam up (+Z), rotation X 180° hangs
 * it; pan turns the head about its own Z axis, then tilt about its X axis; an OFL fixture's pan
 * turns the other way.
 *
 * Degrees are measured from the centre of each range: with a 540° pan, -270° to +270°.
 *
 * @module models/DMX/aim
 */
import {
  Euler, MathUtils, Quaternion, Vector3,
} from 'three';
import { angleRange } from './cell.access';

/**
 * Ranges used when a fixture's profile gives none (degrees)
 *
 * @constant {Object} DEFAULT_RANGES
 */
export const DEFAULT_RANGES = Object.freeze({ pan: 540, tilt: 270 });

/**
 * A fixture's pan and tilt ranges (degrees), and which way its pan turns
 *
 * @param {Fixture} fixture
 * @returns {{pan: Number, tilt: Number, panSign: Number, known: Boolean}}
 */
export function rangesOf(fixture) {
  const pan = angleRange(fixture, 'Pan');
  const tilt = angleRange(fixture, 'Tilt');
  return {
    pan: pan || DEFAULT_RANGES.pan,
    tilt: tilt || DEFAULT_RANGES.tilt,
    // Which way +pan turns the beam, as drawn: measured on an OFL head; the visualizer turns
    // GDTF pan the other way from OFL (visualizer/CLAUDE.md)
    panSign: fixture && fixture.source === 'gdtf' ? -1 : 1,
    known: !!(pan || tilt),
  };
}

/**
 * DMX (0-255, a fraction for 16 bits) to degrees from the centre of a range
 *
 * @param {Number} dmx
 * @param {Number} range degrees
 * @returns {Number}
 */
export function toDegrees(dmx, range) {
  return (dmx / 255 - 0.5) * range;
}

/**
 * Degrees from the centre of a range to DMX (0-255, a fraction for 16 bits), kept in range
 *
 * @param {Number} degrees
 * @param {Number} range degrees
 * @returns {Number}
 */
export function toDmx(degrees, range) {
  return Math.min(255, Math.max(0, (degrees / range + 0.5) * 255));
}

/**
 * A fixture's pan and tilt in DMX, as `setPanTilt` takes them (coarse and fine)
 *
 * @param {Number} pan DMX, a fraction for 16 bits
 * @param {Number} tilt DMX, a fraction for 16 bits
 * @returns {{pan: Number, panFine: Number, tilt: Number, tiltFine: Number}}
 */
export function panTiltValue(pan, tilt) {
  return {
    pan: Math.floor(pan),
    panFine: Math.round((pan % 1) * 255),
    tilt: Math.floor(tilt),
    tiltFine: Math.round((tilt % 1) * 255),
  };
}

/**
 * Degrees for a fixture's pan/tilt value (coarse and fine)
 *
 * @param {Object} value `{ pan, panFine, tilt, tiltFine }` DMX
 * @param {Object} ranges `rangesOf`
 * @returns {{pan: Number, tilt: Number}}
 */
export function degreesOf(value, ranges) {
  const pan = (value.pan || 0) + (value.panFine || 0) / 255;
  const tilt = (value.tilt || 0) + (value.tiltFine || 0) / 255;
  return { pan: toDegrees(pan, ranges.pan), tilt: toDegrees(tilt, ranges.tilt) };
}

/**
 * The pan/tilt value (coarse and fine) for degrees
 *
 * @param {{pan: Number, tilt: Number}} degrees
 * @param {Object} ranges `rangesOf`
 * @returns {Object} `{ pan, panFine, tilt, tiltFine }`
 */
export function valueOf(degrees, ranges) {
  return panTiltValue(toDmx(degrees.pan, ranges.pan), toDmx(degrees.tilt, ranges.tilt));
}

/**
 * Whether a fixture's Pan or Tilt has a fine channel
 *
 * @param {Fixture} fixture
 * @param {String} kind 'Pan' or 'Tilt'
 * @returns {Boolean}
 */
function hasFine(fixture, kind) {
  const accessor = fixture.getQuickAccessor && fixture.getQuickAccessor({ type: kind });
  const channel = accessor && fixture.channels[accessor.id - 1];
  return !!(channel && channel.fineChannels && channel.fineChannels.length);
}

/**
 * Inverts a DMX value as the fixture's output does: 255 minus the coarse value, and 255 minus the
 * fine value, so a 16-bit value turns into 256 minus itself (less a 255th)
 *
 * @param {Number} dmx 0-255, a fraction for 16 bits
 * @param {Boolean} fine whether the channel has a fine channel
 * @returns {Number}
 */
function invertDmx(dmx, fine) {
  if (!fine) return 255 - Math.round(dmx);
  return Math.min(255 + 254 / 255, Math.max(0, 256 - 1 / 255 - dmx));
}

/**
 * The pan/tilt value to program so the fixture's beam takes degrees, allowing for its output
 * options: *Invert pan* and *Invert tilt* send 255 minus the value (coarse and fine), *Swap
 * pan/tilt* sends the tilt value on the pan channels and the pan value on the tilt channels
 *
 * @param {Fixture} fixture
 * @param {{pan: Number, tilt: Number}} degrees where the beam should point
 * @param {Object} [ranges] `rangesOf`
 * @returns {Object} `{ pan, panFine, tilt, tiltFine }` to give `setPanTilt`
 */
export function fixtureValue(fixture, degrees, ranges = rangesOf(fixture)) {
  // What the pan and tilt channels must send, then what to program for that
  let pan = toDmx(degrees.pan, ranges.pan);
  let tilt = toDmx(degrees.tilt, ranges.tilt);
  if (fixture.invertPan) pan = invertDmx(pan, hasFine(fixture, 'Pan'));
  if (fixture.invertTilt) tilt = invertDmx(tilt, hasFine(fixture, 'Tilt'));
  const value = panTiltValue(pan, tilt);
  if (!fixture.swapPanTilt) return value;
  // Swapped: the pan channels send the programmed tilt, the tilt channels the programmed pan
  return {
    pan: value.tilt, panFine: value.tiltFine, tilt: value.pan, tiltFine: value.panFine,
  };
}

/**
 * Where a pan/tilt value (as programmed, in a scene or on stage) points a fixture's beam, in
 * degrees, allowing for its output options
 *
 * @param {Fixture} fixture
 * @param {Object} value `{ pan, panFine, tilt, tiltFine }` DMX
 * @param {Object} [ranges] `rangesOf`
 * @returns {{pan: Number, tilt: Number}}
 */
export function degreesOfValue(fixture, value, ranges = rangesOf(fixture)) {
  const source = fixture.swapPanTilt ? {
    pan: value.tilt, panFine: value.tiltFine, tilt: value.pan, tiltFine: value.panFine,
  } : value;
  let pan = (source.pan || 0) + (source.panFine || 0) / 255;
  let tilt = (source.tilt || 0) + (source.tiltFine || 0) / 255;
  if (fixture.invertPan) pan = invertDmx(pan, hasFine(fixture, 'Pan'));
  if (fixture.invertTilt) tilt = invertDmx(tilt, hasFine(fixture, 'Tilt'));
  return { pan: toDegrees(pan, ranges.pan), tilt: toDegrees(tilt, ranges.tilt) };
}

/**
 * Where a fixture's beam points now, in degrees, allowing for its output options (the inverse of
 * `fixtureValue`)
 *
 * @param {Fixture} fixture
 * @param {Object} [ranges] `rangesOf`
 * @returns {{pan: Number, tilt: Number}}
 */
export function fixtureDegrees(fixture, ranges = rangesOf(fixture)) {
  return degreesOfValue(fixture, fixture.getPanTilt(), ranges);
}

/**
 * The quaternion of a rotation in degrees (XYZ, as the visualizer applies it)
 *
 * @param {Object} rotation `{ x, y, z }` degrees
 * @returns {Quaternion}
 */
function bodyOf(rotation) {
  const r = rotation || { x: 0, y: 0, z: 0 };
  return new Quaternion().setFromEuler(new Euler(
    MathUtils.degToRad(r.x || 0),
    MathUtils.degToRad(r.y || 0),
    MathUtils.degToRad(r.z || 0),
    'XYZ',
  ));
}

/**
 * Where the beam points, in the world, for pan and tilt degrees
 *
 * @param {Object} rotation the fixture's rotation `{ x, y, z }` degrees
 * @param {{pan: Number, tilt: Number}} degrees
 * @param {Object} ranges `rangesOf` (its `panSign`)
 * @returns {{x: Number, y: Number, z: Number}} a unit vector
 */
export function beamDirection(rotation, degrees, ranges) {
  const pan = MathUtils.degToRad(ranges.panSign * degrees.pan);
  const tilt = MathUtils.degToRad(degrees.tilt);
  // Tilt about X, then pan about Z, then the body: the head's +Z is the beam
  const local = new Vector3(0, -Math.sin(tilt), Math.cos(tilt))
    .applyAxisAngle(new Vector3(0, 0, 1), pan);
  const world = local.applyQuaternion(bodyOf(rotation));
  return { x: world.x, y: world.y, z: world.z };
}

/**
 * Where the beam meets the floor (z = 0), or null when it doesn't point down
 *
 * @param {Object} position the fixture's position `{ x, y, z }` metres
 * @param {Object} direction a unit vector
 * @returns {?{x: Number, y: Number}}
 */
export function onFloor(position, direction) {
  if (direction.z > -1e-6) return null;
  const t = -position.z / direction.z;
  if (t < 0) return null;
  return { x: position.x + direction.x * t, y: position.y + direction.y * t };
}

/**
 * Whether degrees fit a fixture's ranges
 *
 * @param {{pan: Number, tilt: Number}} degrees
 * @param {Object} ranges `rangesOf`
 * @returns {Boolean}
 */
function fits(degrees, ranges) {
  return Math.abs(degrees.pan) <= ranges.pan / 2 + 1e-6
    && Math.abs(degrees.tilt) <= ranges.tilt / 2 + 1e-6;
}

/**
 * The pan and tilt that point a fixture's beam along a world direction: of the two that do,
 * the one in range, the nearest to `near` (else to the centre)
 *
 * @param {Object} rotation the fixture's rotation `{ x, y, z }` degrees
 * @param {Object} direction `{ x, y, z }`, any length
 * @param {Object} ranges `rangesOf`
 * @param {{pan: Number, tilt: Number}} [near] the current degrees
 * @returns {?{pan: Number, tilt: Number}} degrees, null when no pan and tilt in range point there
 */
export function aimDirection(rotation, direction, ranges, near = { pan: 0, tilt: 0 }) {
  const world = new Vector3(direction.x, direction.y, direction.z);
  if (world.lengthSq() < 1e-12) return null;
  const local = world.normalize().applyQuaternion(bodyOf(rotation).invert());
  // local = Rz(pan) · (0, -sin tilt, cos tilt)
  const tilt = Math.acos(Math.min(1, Math.max(-1, local.z)));
  const pan = Math.abs(Math.sin(tilt)) < 1e-9 ? 0 : Math.atan2(local.x, -local.y);
  const solutions = [];
  [[pan, tilt], [pan + Math.PI, -tilt], [pan - Math.PI, -tilt]].forEach(([p, t]) => {
    // Every turn of the pan that stays in range points the same way
    [-2, -1, 0, 1, 2].forEach((turns) => {
      const degrees = {
        pan: ranges.panSign * MathUtils.radToDeg(p + turns * 2 * Math.PI),
        tilt: MathUtils.radToDeg(t),
      };
      if (fits(degrees, ranges)) solutions.push(degrees);
    });
  });
  if (!solutions.length) return null;
  const distance = (d) => Math.abs(d.pan - near.pan) + Math.abs(d.tilt - near.tilt);
  return solutions.reduce((best, d) => (distance(d) < distance(best) ? d : best));
}

/**
 * The pan and tilt that point a fixture's beam at a spot
 *
 * @param {Object} pose `{ position, rotation }` (metres, degrees)
 * @param {Object} target `{ x, y, z }` metres
 * @param {Object} ranges `rangesOf`
 * @param {{pan: Number, tilt: Number}} [near] the current degrees
 * @returns {?{pan: Number, tilt: Number}} degrees, null when out of reach
 */
export function aimAt(pose, target, ranges, near) {
  const p = pose.position || { x: 0, y: 0, z: 0 };
  return aimDirection(pose.rotation, {
    x: target.x - p.x, y: target.y - p.y, z: (target.z || 0) - p.z,
  }, ranges, near);
}
