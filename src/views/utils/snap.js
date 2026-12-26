/**
 * What timeline gestures snap to as the zoom changes, as a DAW's adaptive grid: the ticks the
 * timeline draws (`uk-timeline` draws its finest lines with the same spacing), so a dragged edge
 * lands on a line seen
 *
 * @module views/utils/snap
 */

/** Steps in bars, coarsest first: a beat, a 16th, a 64th, a 256th, a 1024th */
export const SNAP_STEPS = [1 / 4, 1 / 16, 1 / 64, 1 / 256, 1 / 1024];
/** The closest the grid's finest lines are drawn, and so snapped to (px) */
export const GRID_SPACING = 8;

/**
 * The step to snap to at a zoom: the finest grid line drawn there (at most a beat)
 *
 * @param {Number} pixelsPerBar
 * @param {Number} [finest=1/1024] the finest step allowed
 * @returns {Number} in bars
 */
export default function snapStep(pixelsPerBar, finest = SNAP_STEPS[SNAP_STEPS.length - 1]) {
  let step = SNAP_STEPS[0];
  SNAP_STEPS.forEach((s) => {
    if (s >= finest - 1e-12 && s * pixelsPerBar >= GRID_SPACING) step = s;
  });
  return step;
}
