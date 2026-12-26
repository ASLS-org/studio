/**
 * This device's storage (IndexedDB: the shows, their songs, the imported fixtures)
 *
 * @module models/utils/storage
 */

let asked = false;

/**
 * Asks the browser, once per session, to keep Studio's storage when the disk runs short. Called on
 * what the operator chooses to keep (a save, a song): some browsers ask them
 *
 * @public
 */
export default function keepStorage() {
  if (asked || !navigator.storage?.persist) return;
  asked = true;
  navigator.storage.persist().catch(() => {});
}
