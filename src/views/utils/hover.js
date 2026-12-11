/**
 * Hovered rows and the fixtures they stand for, outlined in the 3D view (`$view.hoverFixtures`)
 * in the row's group or universe colour
 *
 * @module hover
 */

/**
 * Fixture ids a list row stands for: a universe row's fixtures (its `unfold`), else the row's own
 * id (a fixture row)
 *
 * @param {?Object} item listable data of the hovered row, or null
 * @returns {?Array<Number>} fixture ids, null for none
 */
export function rowFixtureIds(item) {
  if (!item) return null;
  if (Array.isArray(item.unfold)) return item.unfold.map((fixture) => Number(fixture.id));
  return item.id === undefined ? null : [Number(item.id)];
}

/**
 * Outline colour of a hovered row: its own (a universe row), else the colour of the view it is
 * in (a group's), else its fixture's universe's
 *
 * @param {?Object} item listable data of the hovered row, or null
 * @param {Object} show the show
 * @param {?String} [color] colour of the view the row is in (a group's), if any
 * @returns {?String} CSS colour, null for the default
 */
export function rowHoverColor(item, show, color = null) {
  if (!item) return null;
  if (item.color) return item.color;
  if (color) return color;
  let universeId = item.universe;
  if (universeId === undefined && show.fixturePool.checkIfExists(item.id)) {
    universeId = show.fixturePool.getFromId(item.id).universe;
  }
  const universe = show.universePool.universes.find((u) => u.id === Number(universeId));
  return universe ? universe.color : null;
}

/**
 * Outlines the fixtures of a hovered row (or takes the outline away when the pointer left)
 *
 * @param {Object} view `$view`
 * @param {Object} show `$show`
 * @param {?Object} item listable data of the hovered row, or null
 * @param {?String} [color] colour of the view the row is in (a group's), if any
 */
export function hoverRow(view, show, item, color = null) {
  view.hoverFixtures(rowFixtureIds(item), rowHoverColor(item, show, color));
}
