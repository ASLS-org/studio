/**
 * The timeline's grid, shared by what sits on it (clips, camera shots)
 *
 * @module models/DMX/timeline.grid
 */

/** The finest step a clip's start, length and offset snap to, in bars (a 1024th: the timeline's
 * finest grid lines) */
export const CLIP_GRID = 1 / 1024;

/** The shortest a clip can be, in bars (a beat) */
export const MIN_CLIP_LENGTH = 1 / 4;

/** A position in bars on the grid, at least `min` */
export const bars = (value, min = 0) => {
  const steps = Math.round((Number(value) || 0) / CLIP_GRID);
  return Math.max(min, steps * CLIP_GRID);
};
