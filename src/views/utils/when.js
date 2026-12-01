/**
 * A moment as the show's copies are listed: "Today 21:42", "Yesterday 23:40", else "Nov 28 21:42"
 * (with the year when it isn't this one)
 *
 * @module views/utils/when
 */

/**
 * @param {Number} at time in ms
 * @param {Number} [now] the current time in ms (tests)
 * @returns {String}
 */
export default function formatWhen(at, now = Date.now()) {
  if (!at) return 'unknown';
  const date = new Date(at);
  const time = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(new Date(now)) - day(date)) / 86400000);
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Yesterday ${time}`;
  const options = { month: 'short', day: 'numeric' };
  if (date.getFullYear() !== new Date(now).getFullYear()) options.year = 'numeric';
  return `${date.toLocaleDateString(undefined, options)} ${time}`;
}
