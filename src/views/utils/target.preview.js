/**
 * What shows a control target at a glance: a cue's picture (as in its group's cue pool), a
 * chase's colour, else an icon of what it does; nothing when none fits. Shared by the console's
 * widgets and its target picker
 *
 * @module views/utils/target.preview
 */
import { TARGET_CATEGORIES } from '@/models/DMX/targets';
import { familyIndex } from '@/models/DMX/families';
import { sharedContent } from '@/views/utils/cue.previews';
import { chaseColour } from '@/views/utils/chase.colour';

/** Icons of targets without a picture, by address */
const ICONS = [
  [(a) => a.endsWith('.level') || a === 'lighting.master.level', 'knob'],
  [(a) => a.endsWith('.isolate'), 'focus'],
  [(a) => a.endsWith('.blackout'), 'hide'],
  [(a) => a.endsWith('.release') || a === 'lighting.release', 'undo'],
  [(a) => a.startsWith('lighting.master.row.'), 'grid'],
  [(a) => a === 'lighting.sections.go', 'play'],
  [(a) => a === 'lighting.sections.back', 'undo'],
  [(a) => a === 'lighting.play', 'play'],
  [(a) => a === 'lighting.tap', 'tap'],
  [(a) => a === 'lighting.bpm', 'speed'],
  [(a) => a === 'lighting.fade', 'spline'],
  [(a) => a === 'lighting.fade.snap', 'strobe'],
];

/**
 * The cue or chase a target drives, or null
 *
 * @param {Object} show the show
 * @param {String} address a target's address
 * @returns {?Object} the cue or chase
 */
export function itemOf(show, address) {
  const [, kind, uid] = String(address || '').split('.');
  if (kind !== 'cue' && kind !== 'chase') return null;
  let found = null;
  show.groupPool.groups.some((group) => {
    const items = kind === 'cue' ? group.cuePool.cues : group.chasePool.chases;
    found = items.find((i) => i.uid === uid) || null;
    return !!found;
  });
  return found;
}

/**
 * A target's preview: `{ picture }` (a cue), `{ swatch }` (a chase's colour) or `{ icon }`, or an
 * empty object when nothing fits
 *
 * @param {Object} target a target (models/DMX/targets.js)
 * @param {?Object} item the cue or chase it drives, if any (`itemOf`)
 * @param {?Object} [show] the show, for a chase's colour (views/utils/chase.colour.js)
 * @returns {{picture?: Object, swatch?: String, icon?: String}}
 */
export function previewOf(target, item, show = null) {
  if (target.category === TARGET_CATEGORIES.CUES && item) {
    const { previews } = sharedContent(item);
    const family = familyIndex(item.family);
    const picture = previews.find((p) => p.family === family) || previews[0] || null;
    if (picture) return { picture };
  }
  if (target.category === TARGET_CATEGORIES.CHASES && item) {
    const swatch = show ? chaseColour(show, item) : item.color;
    if (swatch) return { swatch };
  }
  const icon = ICONS.find(([test]) => test(target.address));
  return icon ? { icon: icon[1] } : {};
}
