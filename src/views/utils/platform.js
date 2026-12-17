/**
 * Shortcuts the platform's way. Shortcut strings are written with Ctrl (`'Ctrl+Shift+S'`): on a
 * Mac, Ctrl means ⌘ (Command) and is shown with the Mac symbols (`⇧⌘S`); elsewhere it is Ctrl,
 * shown as written (`Ctrl+Shift+S`). Browser and Electron alike read the platform from the
 * browser.
 *
 * @module views/utils/platform
 */

/**
 * Whether Studio runs on a Mac (iPad included: it has a ⌘ key)
 *
 * @returns {Boolean}
 */
function detectMac() {
  if (typeof navigator === 'undefined') return false;
  const platform = navigator.userAgentData?.platform || navigator.platform || '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

/**
 * The platform, read once (overridable for checks: `platform.mac = true`)
 *
 * @type {{mac: Boolean}}
 */
export const platform = { mac: detectMac() };

/**
 * Modifiers as written in shortcut strings, in each platform's display order: Mac symbols
 * (⌥ ⇧ ⌘, the Mac order once ⌃ is ⌘), other systems' words (Ctrl+Alt+Shift)
 *
 * @constant {Object} MODIFIERS
 */
const MODIFIERS = {
  mac: [
    { name: 'alt', text: '⌥' },
    { name: 'shift', text: '⇧' },
    { name: 'ctrl', text: '⌘' },
  ],
  other: [
    { name: 'ctrl', text: 'Ctrl' },
    { name: 'alt', text: 'Alt' },
    { name: 'shift', text: 'Shift' },
  ],
};

/**
 * Key names shown differently from how they are written
 *
 * @constant {Object} KEY_LABELS
 */
const KEY_LABELS = { space: 'Space' };

/**
 * Splits a shortcut string into its modifiers and its key
 *
 * @param {String} shortcut e.g. `'Ctrl+Shift+S'`
 * @returns {{mods: Set<String>, key: String}}
 */
function parse(shortcut) {
  const parts = shortcut.split('+').map((p) => p.trim());
  const key = parts.pop();
  return { mods: new Set(parts.map((p) => p.toLowerCase())), key };
}

/**
 * Whether a key event is a shortcut: its key, and exactly its modifiers. On a Mac, Ctrl is ⌘
 * (metaKey) and the Control key must be up; elsewhere Ctrl is ctrlKey and the Windows key up.
 *
 * @param {KeyboardEvent} e key event
 * @param {String} shortcut e.g. `'Ctrl+Shift+S'`
 * @returns {Boolean}
 */
export function matchShortcut(e, shortcut) {
  if (!e.key) return false;
  const { mods, key } = parse(shortcut);
  const primary = platform.mac ? e.metaKey : e.ctrlKey;
  const other = platform.mac ? e.ctrlKey : e.metaKey;
  // Alt with a digit: ⌥1 types "¡" on a Mac, so the key's place on the keyboard decides
  const pressed = mods.has('alt') && /^\d$/.test(key) ? (e.code || '').replace('Digit', '') : e.key;
  return pressed.toLowerCase() === key.toLowerCase()
    && primary === mods.has('ctrl') && !other
    && e.shiftKey === mods.has('shift') && e.altKey === mods.has('alt');
}

/**
 * A shortcut as the platform shows it: `⇧⌘S` on a Mac, `Ctrl+Shift+S` elsewhere
 *
 * @param {String} shortcut e.g. `'Ctrl+Shift+S'`
 * @returns {String}
 */
export function formatShortcut(shortcut) {
  const { mods, key } = parse(shortcut);
  const shown = KEY_LABELS[key.toLowerCase()] || (key.length === 1 ? key.toUpperCase() : key);
  const used = MODIFIERS[platform.mac ? 'mac' : 'other'].filter((m) => mods.has(m.name))
    .map((m) => m.text);
  return platform.mac ? `${used.join('')}${shown}` : [...used, shown].join('+');
}
