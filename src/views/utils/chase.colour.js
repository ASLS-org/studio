/**
 * The colour a chase shows (its cell, its swatches, its editor), from the most specific: its own
 * colour if it has one; else its section's, once the section is named (the grid reads as the
 * show's running order where it has one); else its group's (a group used as a rack of chases
 * reads as its column)
 *
 * @module views/utils/chase.colour
 */
import { toRaw } from '@/models/utils/reactivity';

/**
 * The group holding a chase, or null
 *
 * @param {Object} show
 * @param {Object} chase
 * @returns {?Object}
 */
function groupOf(show, chase) {
  const raw = toRaw(chase);
  return show.groupPool.groups
    .find((g) => g.chasePool.chases.some((c) => toRaw(c) === raw)) || null;
}

/**
 * The colour a chase shows
 *
 * @param {Object} show the show
 * @param {Object} chase
 * @param {?Object} [group] its group, when the caller has it
 * @returns {?String} CSS colour
 */
export function chaseColour(show, chase, group = null) {
  if (!chase) return null;
  if (chase.color) return chase.color;
  const section = show.sections?.find(chase.id);
  if (section && section.name) return section.color;
  return (group || groupOf(show, chase))?.color || null;
}

export default chaseColour;
