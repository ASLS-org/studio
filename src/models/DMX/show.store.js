/**
 * The shows kept on this device, in IndexedDB (browser and Electron alike): the saved show, the
 * recovery copy of unsaved changes, and versions (the last saves per show name). Built like the
 * GDTF store (models/fixtures/gdtf.store.js).
 *
 * - `recovery`: two records, `saved` (the last save): `{ at, data }`, and `current` (the recovery
 *   copy): `{ name, at, savedAt, data }`. The save has no store of its own: that would take a new
 *   database version, which an older Studio open in another tab blocks, then can't open;
 * - `versions`: `{ id, name, at, kind, size, data }`, kind `saved`, `discarded` or `restore`.
 * `data` is the showfile JSON string.
 *
 * @module models/DMX/show.store
 */

const DATABASE = 'asls-shows';
const RECOVERY = 'recovery';
const VERSIONS = 'versions';
const VERSION = 1;
/**
 * Versions kept per show name
 *
 * @constant {Number} MAX_VERSIONS
 */
export const MAX_VERSIONS = 10;

let opening = null;

/**
 * Opens the database once per session
 *
 * @returns {Promise<IDBDatabase>} Database
 */
function open() {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DATABASE, VERSION);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(RECOVERY);
        const versions = req.result.createObjectStore(VERSIONS, {
          keyPath: 'id',
          autoIncrement: true,
        });
        versions.createIndex('name', 'name');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    opening.catch(() => { opening = null; });
  }
  return opening;
}

/**
 * Runs requests on a store in one transaction
 *
 * @param {String} store store name
 * @param {String} mode `readonly` or `readwrite`
 * @param {Function} fn builds the request from the object store
 * @returns {Promise<*>} the request's result
 */
async function request(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const req = fn(transaction.objectStore(store));
    transaction.oncomplete = () => resolve(req ? req.result : undefined);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

/**
 * @class ShowStore
 * @classdesc The saved show, the recovery copy and the versions of shows on this device
 */
const ShowStore = {
  /**
   * Keeps the show as the last save (replacing the previous one)
   *
   * @public
   * @param {Object} record `{ at, data }`
   * @returns {Promise} rejects when it couldn't be written (no room left): the last save stays
   */
  writeSaved({ at, data }) {
    return request(RECOVERY, 'readwrite', (store) => store.put({ at, data }, 'saved'));
  },

  /**
   * The last save, or undefined
   *
   * @public
   * @returns {Promise<?Object>} `{ at, data }`
   */
  readSaved() {
    return request(RECOVERY, 'readonly', (store) => store.get('saved'));
  },

  /**
   * Keeps the recovery copy of unsaved changes (replacing the previous one). A plain copy is
   * written: IndexedDB can't clone a Vue reactive proxy (a record held in component data)
   *
   * @public
   * @param {Object} record `{ name, at, savedAt, data }`
   * @returns {Promise}
   */
  writeRecovery({
    name, at, savedAt, data,
  }) {
    return request(RECOVERY, 'readwrite', (store) => store.put({
      name, at, savedAt, data,
    }, 'current'));
  },

  /**
   * The recovery copy, or undefined
   *
   * @public
   * @returns {Promise<?Object>}
   */
  readRecovery() {
    return request(RECOVERY, 'readonly', (store) => store.get('current'));
  },

  /**
   * Drops the recovery copy (the show was saved, or its changes discarded)
   *
   * @public
   * @returns {Promise}
   */
  clearRecovery() {
    return request(RECOVERY, 'readwrite', (store) => store.delete('current'));
  },

  /**
   * Keeps a version, then drops that show's oldest beyond MAX_VERSIONS
   *
   * @public
   * @param {Object} record `{ name, at, kind, data }`
   * @returns {Promise}
   */
  async addVersion(record) {
    const name = record.name || '';
    await request(VERSIONS, 'readwrite', (store) => store.add({
      name,
      at: record.at || Date.now(),
      kind: record.kind,
      size: record.data.length,
      data: record.data,
    }));
    const kept = await this.listVersions(name);
    const extra = kept.slice(MAX_VERSIONS);
    if (extra.length) {
      await request(VERSIONS, 'readwrite', (store) => {
        extra.forEach((version) => store.delete(version.id));
        return null;
      });
    }
  },

  /**
   * A show's versions, newest first, without their data
   *
   * @public
   * @param {String} name show name
   * @returns {Promise<Array<Object>>} `{ id, name, at, kind, size }`
   */
  async listVersions(name) {
    const all = await request(VERSIONS, 'readonly', (store) => store.index('name')
      .getAll(name || ''));
    return (all || [])
      .map(({
        id, at, kind, size,
      }) => ({
        id, name: name || '', at, kind, size,
      }))
      .sort((a, b) => b.at - a.at || b.id - a.id);
  },

  /**
   * A version with its data
   *
   * @public
   * @param {Number} id
   * @returns {Promise<?Object>}
   */
  readVersion(id) {
    return request(VERSIONS, 'readonly', (store) => store.get(id));
  },
};

export default ShowStore;
