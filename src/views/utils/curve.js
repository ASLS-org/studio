/**
 * Small drawings of fade curves, shared by what shows them (the curve widget and its type select,
 * the camera lane's moves)
 *
 * @module views/utils/curve
 */

/** Values a curve's drawing shows, bottom to top: room above 1 and below 0 for overshoots */
export const VIEW_MIN = -0.25;
export const VIEW_MAX = 1.25;

/**
 * A fade's curve as an SVG path
 *
 * @param {Array<Object>} points the two control points
 * @param {Function} x where a time (0 to 1) is drawn
 * @param {Function} y where a value (0 to 1, beyond when it overshoots) is drawn
 * @returns {String}
 */
export function curvePath([cp1, cp2], x, y) {
  return `M${x(0)} ${y(0)}C${x(cp1.x)} ${y(cp1.y)} ${x(cp2.x)} ${y(cp2.y)} ${x(1)} ${y(1)}`;
}

/**
 * A small picture for a select's option (inline SVG, drawn in the text colour)
 *
 * @param {String} path in a 16 x 16 box
 * @returns {String} SVG markup
 */
export const optionIcon = (path) => '<svg class="curve_icon" viewBox="0 0 16 16" width="14" height="14" '
  + 'style="flex-shrink:0;margin-right:6px;overflow:visible" aria-hidden="true">'
  + `<path d="${path}" fill="none" stroke="currentColor" stroke-width="1.6" `
  + 'stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * A fade's curve as an option's picture
 *
 * @param {Array<Object>} points the two control points
 * @returns {String} SVG markup
 */
export const curveIcon = (points) => optionIcon(curvePath(
  points,
  (value) => (1 + value * 14).toFixed(2),
  (value) => (1 + ((VIEW_MAX - value) / (VIEW_MAX - VIEW_MIN)) * 14).toFixed(2),
));
