/**
 * Control targets arranged for picking: a tree of categories (the show's clock, masters and Master
 * rows; each group's master, chases and cues by family) and a target's path in it ("Ring › Cues
 * · Colour › White"). Used by the console's target picker
 *
 * @module views/utils/target.tree
 */
import { TARGET_CATEGORIES } from '@/models/DMX/targets';
import { FAMILY_LOOKS } from '@/views/utils/cue.families';

/** The tree's row listing every target */
export const ALL_TARGETS = 'all';

/** The show's categories, in order */
const SHOW_CATEGORIES = [
  { key: TARGET_CATEGORIES.CLOCK, name: 'Clock', icon: 'tap' },
  { key: TARGET_CATEGORIES.MASTERS, name: 'Masters', icon: 'knob' },
  { key: TARGET_CATEGORIES.ROWS, name: 'Sections', icon: 'grid' },
  { key: TARGET_CATEGORIES.TIMELINE, name: 'Timeline', icon: 'waveform' },
];

/** A group's categories, in order (cues come after, one per family) */
const GROUP_CATEGORIES = [
  { key: TARGET_CATEGORIES.MASTER, name: 'Master', icon: 'knob' },
  { key: TARGET_CATEGORIES.CHASES, name: 'Chases', icon: 'spline' },
];

/**
 * The category a target belongs to, as a tree row id: `show/<category>`, `<groupId>/<category>`,
 * or `<groupId>/cues/<family>`
 *
 * @param {Object} target a target (models/DMX/targets.js)
 * @returns {String}
 */
export function categoryOf(target) {
  if (target.groupId === null) return `show/${target.category}`;
  if (target.category === TARGET_CATEGORIES.CUES) {
    return `${target.groupId}/cues/${target.family}`;
  }
  return `${target.groupId}/${target.category}`;
}

/**
 * A category's name in the tree and in paths
 *
 * @param {Object} target a target
 * @returns {String}
 */
function categoryName(target) {
  if (target.category === TARGET_CATEGORIES.CUES) {
    return `Cues · ${FAMILY_LOOKS[target.family]?.label || target.family}`;
  }
  const all = [...SHOW_CATEGORIES, ...GROUP_CATEGORIES];
  return all.find((c) => c.key === target.category)?.name || target.category;
}

/**
 * Where a target is, short (no name): its section and its category, a cue's family alone
 *
 * @param {Object} target a target
 * @returns {String} e.g. "Live › Colour", "Ring › Chases", "Show › Clock"
 */
export function contextOf(target) {
  const category = target.category === TARGET_CATEGORIES.CUES
    ? FAMILY_LOOKS[target.family]?.label || target.family
    : categoryName(target);
  return `${target.group || 'Show'} › ${category}`;
}

/**
 * What covers something playing, as a hover line: "Colour covered by Deep Blue (Ring)", one part
 * per family and cue
 *
 * @param {Array<{family: String, name: String, group: ?String}>} coveredBy
 *   (`Targets.read`, `coverNames`)
 * @returns {String} empty when nothing covers it
 */
export function coverText(coveredBy) {
  return (coveredBy || []).map(({ family, name, group }) => {
    const what = FAMILY_LOOKS[family]?.label || family;
    return `${what} covered by ${name}${group ? ` (${group})` : ''}`;
  }).join('; ');
}

/**
 * What a target plays, when it plays something: a cue's type, a chase, a Master row
 *
 * @param {Object} target a target
 * @returns {String} "Scene", "Effect", "Chase", "Row", or empty
 */
export function typeOf(target) {
  switch (target.category) {
    case TARGET_CATEGORIES.CUES: return target.scene ? 'Scene' : 'Effect';
    case TARGET_CATEGORIES.CHASES: return 'Chase';
    case TARGET_CATEGORIES.TIMELINE: return 'Timeline';
    case TARGET_CATEGORIES.ROWS:
      return /\.row\.\d+$/.test(target.address) ? 'Section' : '';
    default: return '';
  }
}

/**
 * Where a target is: its section (Show or its group), its category, its name
 *
 * @param {Object} target a target
 * @returns {String} e.g. "Ring › Cues · Colour › White", "Show › Clock › BPM"
 */
export function pathOf(target) {
  return [target.group || 'Show', categoryName(target), target.label].join(' › ');
}

/**
 * The tree of categories holding some of the targets: All targets, Show, then each group in
 * order, each unfolding to its categories (empty ones left out)
 *
 * @param {Array<Object>} targets the targets offered (already filtered by kind)
 * @param {Array<Object>} groups the show's groups, in order (`id`, `name`, `color`)
 * @returns {Array<Object>} uk-list items: `{ id, name, icon?, color?, unfold? }`
 */
export function treeOf(targets, groups) {
  const used = new Set(targets.map(categoryOf));
  const rows = [{ id: ALL_TARGETS, name: 'All targets' }];
  const show = SHOW_CATEGORIES
    .filter((c) => used.has(`show/${c.key}`))
    .map((c) => ({ id: `show/${c.key}`, name: c.name, icon: c.icon }));
  if (show.length) rows.push({ id: 'show', name: 'Show', unfold: show });
  groups.forEach((group) => {
    const own = GROUP_CATEGORIES
      .filter((c) => used.has(`${group.id}/${c.key}`))
      .map((c) => ({ id: `${group.id}/${c.key}`, name: c.name, icon: c.icon }));
    Object.entries(FAMILY_LOOKS).forEach(([family, look]) => {
      const id = `${group.id}/cues/${family}`;
      if (used.has(id)) own.push({ id, name: `Cues · ${look.label}`, icon: look.icon });
    });
    if (own.length) {
      rows.push({
        id: `group/${group.id}`, name: group.name, color: group.color, unfold: own,
      });
    }
  });
  return rows;
}
