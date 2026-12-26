/**
 * The camera's shots as every view shows them: their numbers and colours (the lane, the 3D path),
 * the names and pictures of their drifts
 *
 * @module views/utils/shots
 */
import { SHOT_DRIFTS, orbits } from '@/models/DMX/camera.shot.model';
import { Section } from '@/models/DMX/sections.model';
import { optionIcon } from './curve';

/** The drifts, in the order their select lists them */
export const DRIFTS = [
  { key: SHOT_DRIFTS.STILL, name: 'Still', path: 'M3 8H13' },
  { key: SHOT_DRIFTS.PUSH, name: 'Push in', path: 'M8 14V3M4 7L8 3L12 7' },
  { key: SHOT_DRIFTS.PULL, name: 'Pull out', path: 'M8 2V13M4 9L8 13L12 9' },
  { key: SHOT_DRIFTS.LEFT, name: 'Orbit left', path: 'M14 12A6 6 0 0 0 3 9M2 4L3 9L8 8' },
  { key: SHOT_DRIFTS.RIGHT, name: 'Orbit right', path: 'M2 12A6 6 0 0 1 13 9M14 4L13 9L8 8' },
];

export const DRIFT_OPTIONS = DRIFTS.map(({ name, path }) => `${optionIcon(path)}${name}`);

/**
 * What a shot does while it holds ("Push in 10 %", "Orbit left 15°"), empty when it stays still
 *
 * @param {Object} shot
 * @returns {String}
 */
export function driftText(shot) {
  if (!shot.reach) return '';
  const { name } = DRIFTS.find((d) => d.key === shot.drift);
  return `${name} ${shot.reach}${orbits(shot.drift) ? '°' : ' %'}`;
}

/**
 * Shots in order along the lane, numbered from 1, each in the palette's colour for its number (as
 * sections by row)
 *
 * @param {Array<Object>} shots
 * @param {Function} [startOf] where one starts (a shot being dragged isn't where it is saved)
 * @returns {Array<{shot: Object, number: Number, color: String}>}
 */
export function numbered(shots, startOf = (shot) => shot.start) {
  return [...shots].sort((a, b) => startOf(a) - startOf(b))
    .map((shot, i) => ({ shot, number: i + 1, color: Section.defaultColor(i) }));
}
