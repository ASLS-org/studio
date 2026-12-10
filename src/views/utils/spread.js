/**
 * Spread: values spaced evenly across fixtures, from a start value to an end value (the
 * toolbar's SPREAD). Pure helpers, no Vue, no show
 *
 * @module views/utils/spread
 */

/**
 * The shapes a spread can take
 *
 * @constant {Object} SPREAD_SHAPES
 */
export const SPREAD_SHAPES = Object.freeze({
  /** The first fixture gets From, the last To */
  LINE: 'line',
  /** The middle fixture gets From, both ends To, mirrored */
  CENTRE: 'centre',
});

/**
 * Where each fixture sits between From (0) and To (1)
 *
 * @param {Number} count how many fixtures
 * @param {String} shape SPREAD_SHAPES
 * @returns {Array<Number>} one factor per fixture, 0 to 1
 */
export function spreadFactors(count, shape = SPREAD_SHAPES.LINE) {
  if (count < 2) return new Array(Math.max(count, 0)).fill(0);
  const last = count - 1;
  if (shape === SPREAD_SHAPES.CENTRE) {
    const mid = last / 2;
    return Array.from({ length: count }, (_, i) => Math.abs(i - mid) / mid);
  }
  return Array.from({ length: count }, (_, i) => i / last);
}

/**
 * A value between From and To: numbers, or `[r, g, b]` colours (each part on its own), rounded
 *
 * @param {Number|Array<Number>} from
 * @param {Number|Array<Number>} to
 * @param {Number} t 0 (From) to 1 (To)
 * @returns {Number|Array<Number>}
 */
export function mix(from, to, t) {
  if (Array.isArray(from)) return from.map((value, i) => mix(value, to[i], t));
  return Math.round(from + (to - from) * t);
}

/**
 * The colour of a gradient at a point: the two stops around it, mixed (stops are sorted here)
 *
 * @param {Array<{at: Number, rgb: Array<Number>}>} stops at least one, `at` from 0 to 1
 * @param {Number} t 0 to 1
 * @returns {Array<Number>} `[r, g, b]`
 */
export function sampleStops(stops, t) {
  const sorted = [...stops].sort((a, b) => a.at - b.at);
  if (t <= sorted[0].at) return [...sorted[0].rgb];
  const last = sorted[sorted.length - 1];
  if (t >= last.at) return [...last.rgb];
  const next = sorted.findIndex((stop) => stop.at >= t);
  const before = sorted[next - 1];
  const after = sorted[next];
  const span = after.at - before.at;
  return mix(before.rgb, after.rgb, span > 0 ? (t - before.at) / span : 0);
}

/**
 * Shapes of an aim path
 *
 * @constant {Object} PATH_SHAPES
 */
export const PATH_SHAPES = Object.freeze({
  /** Every beam on the first point */
  POINT: 'point',
  /** Straight segments from point to point */
  LINE: 'line',
  /** A smooth curve through the points */
  CURVE: 'curve',
});

/**
 * Samples drawn per span of a curve
 *
 * @constant {Number} CURVE_SAMPLES
 */
const CURVE_SAMPLES = 24;

/**
 * A point of a Catmull-Rom span between p1 and p2
 *
 * @param {Object} p0
 * @param {Object} p1
 * @param {Object} p2
 * @param {Object} p3
 * @param {Number} t 0 to 1
 * @returns {{x: Number, y: Number, z: Number}}
 */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const axis = (k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t
    + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
    + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
  return { x: axis('x'), y: axis('y'), z: axis('z') };
}

/**
 * The path as a polyline: the points themselves (Line), a smooth curve through them (Curve), or
 * the first point (Point)
 *
 * @param {Array<{x: Number, y: Number, z: Number}>} points
 * @param {String} shape PATH_SHAPES
 * @returns {Array<{x: Number, y: Number, z: Number}>}
 */
export function pathPolyline(points, shape) {
  if (!points.length) return [];
  if (shape === PATH_SHAPES.POINT || points.length === 1) return [{ ...points[0] }];
  if (shape !== PATH_SHAPES.CURVE || points.length === 2) return points.map((p) => ({ ...p }));
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)];
    const p3 = points[Math.min(i + 2, points.length - 1)];
    for (let s = 0; s < CURVE_SAMPLES; s++) {
      out.push(catmullRom(p0, points[i], points[i + 1], p3, s / CURVE_SAMPLES));
    }
  }
  out.push({ ...points[points.length - 1] });
  return out;
}

/**
 * `count` spots spaced evenly along the path (by length), the first at its start and the last at
 * its end
 *
 * @param {Array<{x: Number, y: Number, z: Number}>} points
 * @param {String} shape PATH_SHAPES
 * @param {Number} count
 * @returns {Array<{x: Number, y: Number, z: Number}>}
 */
export function pathSpots(points, shape, count) {
  const line = pathPolyline(points, shape);
  if (!line.length || count < 1) return [];
  if (line.length === 1) return Array.from({ length: count }, () => ({ ...line[0] }));
  const lengths = [0];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    lengths.push(lengths[i - 1] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
  }
  const total = lengths[lengths.length - 1];
  return Array.from({ length: count }, (_, i) => {
    const at = count === 1 ? 0 : (i / (count - 1)) * total;
    let k = 1;
    while (k < lengths.length - 1 && lengths[k] < at) k++;
    const span = lengths[k] - lengths[k - 1];
    const t = span > 0 ? (at - lengths[k - 1]) / span : 0;
    const a = line[k - 1];
    const b = line[k];
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
  });
}

/**
 * The middle of points (the average)
 *
 * @param {Array<{x: Number, y: Number, z: Number}>} points
 * @returns {{x: Number, y: Number, z: Number}}
 */
export function centreOf(points) {
  if (!points.length) return { x: 0, y: 0, z: 0 };
  const add = (s, p) => ({ x: s.x + p.x, y: s.y + p.y, z: s.z + p.z });
  const sum = points.reduce(add, { x: 0, y: 0, z: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length, z: sum.z / points.length };
}

/**
 * Points widened (or narrowed) and turned around their middle, then moved: Width is a factor (1 =
 * as drawn), Turn in degrees about the vertical
 *
 * @param {Array<{x: Number, y: Number, z: Number}>} points as drawn
 * @param {{width: Number, turn: Number, offset: {x: Number, y: Number, z: Number}}} adjust
 * @returns {Array<{x: Number, y: Number, z: Number}>}
 */
export function adjustPoints(points, { width = 1, turn = 0, offset = { x: 0, y: 0, z: 0 } }) {
  const c = centreOf(points);
  const a = (turn * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return points.map((p) => {
    const dx = (p.x - c.x) * width;
    const dy = (p.y - c.y) * width;
    const dz = (p.z - c.z) * width;
    return {
      x: c.x + offset.x + dx * cos - dy * sin,
      y: c.y + offset.y + dx * sin + dy * cos,
      z: c.z + offset.z + dz,
    };
  });
}

/**
 * The inverse of `adjustPoints` for one point: where it sits as drawn
 *
 * @param {{x: Number, y: Number, z: Number}} point adjusted
 * @param {Array<{x: Number, y: Number, z: Number}>} points as drawn (their middle is kept)
 * @param {{width: Number, turn: Number, offset: Object}} adjust
 * @returns {{x: Number, y: Number, z: Number}}
 */
export function unadjustPoint(point, points, adjust) {
  const { width = 1, turn = 0, offset = { x: 0, y: 0, z: 0 } } = adjust;
  const c = centreOf(points);
  const a = (-turn * Math.PI) / 180;
  const dx = point.x - c.x - offset.x;
  const dy = point.y - c.y - offset.y;
  const dz = point.z - c.z - offset.z;
  const w = width || 1;
  return {
    x: c.x + (dx * Math.cos(a) - dy * Math.sin(a)) / w,
    y: c.y + (dx * Math.sin(a) + dy * Math.cos(a)) / w,
    z: c.z + dz / w,
  };
}
