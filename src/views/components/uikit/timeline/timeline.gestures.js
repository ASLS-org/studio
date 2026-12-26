/**
 * The gestures of a `uk-timeline`'s items (a chase's Sequence items, the Timeline's clips): a
 * pointer session and where an item may go among its lane's other items, which it never covers.
 * Items are `{ tick, length }` in the caller's unit (ticks, bars)
 *
 * @module views/components/uikit/timeline/timeline.gestures
 */

/**
 * Starts a window pointer session: `onMove` at most once a frame, `onEnd` on release. The
 * returned function ends it early (a component going away mid-drag)
 *
 * @param {Function} onMove called with the move event, once per animation frame at most
 * @param {Function} [onEnd] called with the up event
 * @returns {Function} cleanup
 */
export function pointerSession(onMove, onEnd) {
  let frame = null;
  let last = null;
  const move = (e) => {
    last = e;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      onMove(last);
    });
  };
  const listeners = {};
  const cleanup = () => {
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', listeners.up);
    if (frame) cancelAnimationFrame(frame);
    frame = null;
  };
  listeners.up = (e) => {
    // The last move lands before the release
    if (frame && last) onMove(last);
    cleanup();
    if (onEnd) onEnd(e);
  };
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', listeners.up);
  return cleanup;
}

/**
 * Where an item dragged to `tick` goes: there when free, else to whichever free side of the item
 * it hits is closer, else after the furthest one (a chain of items)
 *
 * @param {Number} tick where it is asked to go
 * @param {Number} length its length
 * @param {Object} item the item moved (left out of the others)
 * @param {Array<Object>} items its lane's items
 * @returns {Number}
 */
export function positionFor(tick, length, item, items) {
  const requested = Math.max(tick, 0);
  const end = requested + length;
  const others = items.filter((n) => n !== item);
  const hit = others.find((n) => requested < n.tick + n.length && end > n.tick);
  if (!hit) return requested;
  const before = Math.max(0, hit.tick - length);
  const after = hit.tick + hit.length;
  let position = Math.abs(before - requested) <= Math.abs(after - requested) ? before : after;
  const still = others.some((n) => position < n.tick + n.length && position + length > n.tick);
  if (still) position = others.reduce((furthest, n) => Math.max(furthest, n.tick + n.length), 0);
  return position;
}

/**
 * The longest an item may be resized to: up to the next item on its lane
 *
 * @param {Number} length the length asked for
 * @param {Object} item the item resized
 * @param {Array<Object>} items its lane's items
 * @returns {Number}
 */
export function lengthFor(length, item, items) {
  return items
    .filter((n) => n !== item && n.tick > item.tick)
    .reduce((max, n) => Math.min(max, n.tick - item.tick), length);
}

/**
 * The longest a new item at `tick` may be: up to the next item on its lane
 *
 * @param {Number} tick its start
 * @param {Number} length the length asked for
 * @param {Array<Object>} items its lane's items
 * @returns {Number}
 */
export function roomFor(tick, length, items) {
  return items
    .filter((n) => n.tick <= tick + length && tick < n.tick + n.length)
    .reduce((room, n) => {
      const space = n.tick - tick;
      return space >= 0 && space < room ? space : room;
    }, length);
}
