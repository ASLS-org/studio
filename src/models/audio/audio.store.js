/**
 * The device's audio files (IndexedDB), for the timeline's music: each kept once, known by a hash
 * of its content, with what the timeline draws and plays (length, sample rate, waveform peaks,
 * the song's tempo as estimated).
 * The show refers to files by hash; the audio itself is never in the show
 *
 * @module models/audio/audio.store
 */

import detectTempo from './audio.tempo';

const DATABASE = 'asls-audio';
const STORE = 'files';
const VERSION = 1;
/** Waveform peaks a second as imported now (a min and a max each); files kept before have 100 */
export const PEAKS_PER_SECOND = 1000;
/** Peaks a second of files kept before `peaksPerSecond` was stored */
const OLD_PEAKS_PER_SECOND = 100;

let opening = null;
let persisted = false;
// What the timeline reads often, by hash, without the bytes: { hash, name, size, duration,
// sampleRate, peaks, peaksPerSecond, levels, tempo }
const infos = new Map();

/**
 * A file that can't be decoded as audio
 *
 * @class AudioDecodeError
 */
export class AudioDecodeError extends Error {
  /**
   * @param {String} name the file's name
   */
  constructor(name) {
    super(`${name} can't be played as audio`);
    this.name = 'AudioDecodeError';
    this.file = name;
  }
}

/**
 * Opens the database (once)
 *
 * @returns {Promise<IDBDatabase>}
 */
function open() {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DATABASE, VERSION);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(STORE, { keyPath: 'hash' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    opening.catch(() => { opening = null; });
  }
  return opening;
}

/**
 * Runs one request in a transaction
 *
 * @param {String} mode 'readonly' or 'readwrite'
 * @param {Function} fn given the object store, returns the request
 * @returns {Promise<*>} the request's result
 */
async function request(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const req = fn(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(req.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

/**
 * The SHA-256 of some bytes, in hex
 *
 * @param {ArrayBuffer} bytes
 * @returns {Promise<String>}
 */
export async function hashOf(bytes) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...digest].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Decodes audio bytes (a copy: decoding detaches them)
 *
 * @param {ArrayBuffer} bytes
 * @returns {Promise<AudioBuffer>}
 */
export function decode(bytes) {
  const context = new OfflineAudioContext(1, 1, 44100);
  return context.decodeAudioData(bytes.slice(0));
}

/**
 * A waveform's peaks: per slice of 1 / PEAKS_PER_SECOND s, the lowest and highest sample of the
 * channels mixed, from -127 to 127
 *
 * @param {AudioBuffer} buffer
 * @returns {Int8Array} min, max, min, max…
 */
function peaksOf(buffer) {
  const channels = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(buffer.getChannelData(c));
  const step = buffer.sampleRate / PEAKS_PER_SECOND;
  const count = Math.ceil(buffer.length / step);
  const peaks = new Int8Array(count * 2);
  for (let i = 0; i < count; i++) {
    let lo = 0;
    let hi = 0;
    const end = Math.min(buffer.length, Math.floor((i + 1) * step));
    for (let s = Math.floor(i * step); s < end; s++) {
      let v = 0;
      for (let c = 0; c < channels.length; c++) v += channels[c][s];
      v /= channels.length;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    peaks[i * 2] = Math.max(-127, Math.round(lo * 127));
    peaks[i * 2 + 1] = Math.min(127, Math.round(hi * 127));
  }
  return peaks;
}

/**
 * Peaks a tenth as fine: each min and max over ten
 *
 * @param {Int8Array} peaks
 * @returns {Int8Array}
 */
function coarser(peaks) {
  const count = Math.ceil(peaks.length / 20);
  const out = new Int8Array(count * 2);
  for (let i = 0; i < count; i++) {
    let lo = 0;
    let hi = 0;
    const end = Math.min(peaks.length / 2, (i + 1) * 10);
    for (let j = i * 10; j < end; j++) {
      if (peaks[j * 2] < lo) lo = peaks[j * 2];
      if (peaks[j * 2 + 1] > hi) hi = peaks[j * 2 + 1];
    }
    out[i * 2] = lo;
    out[i * 2 + 1] = hi;
  }
  return out;
}

/**
 * What a record gives the timeline, without its bytes; its peaks also at a tenth and a hundredth
 * as fine (`levels`, finest first, down to 10 a second), for drawings zoomed out
 *
 * @param {Object} record
 * @returns {Object}
 */
const infoOf = ({
  hash, name, size, duration, sampleRate, peaks, peaksPerSecond, tempo,
}) => {
  const rate = peaksPerSecond || OLD_PEAKS_PER_SECOND;
  const levels = [{ rate, peaks }];
  while (levels[levels.length - 1].rate > 10) {
    const last = levels[levels.length - 1];
    levels.push({ rate: last.rate / 10, peaks: coarser(last.peaks) });
  }
  return {
    hash,
    name,
    size,
    duration,
    sampleRate,
    peaks,
    peaksPerSecond: rate,
    levels,
    tempo: tempo || null,
  };
};

/**
 * The peaks to draw a file with at a zoom: the coarsest with at least one peak a pixel (the
 * finest when even it has fewer)
 *
 * @param {Object} info a file's info
 * @param {Number} pixelsPerSecond
 * @returns {{rate: Number, peaks: Int8Array}}
 */
export function peaksFor(info, pixelsPerSecond) {
  const { levels } = info;
  for (let i = levels.length - 1; i >= 0; i--) {
    if (levels[i].rate >= pixelsPerSecond) return levels[i];
  }
  return levels[0];
}

/**
 * Waits for the page to paint (a step shown before a long, blocking one)
 *
 * @returns {Promise<void>}
 */
const painted = () => new Promise((resolve) => {
  requestAnimationFrame(() => setTimeout(resolve, 0));
});

/**
 * @class AudioStore
 * @classdesc The device's audio files
 */
class AudioStore {
  /**
   * Keeps a file: decoded once for its length, sample rate, peaks and estimated tempo
   * (`{ bpm, downbeat }` or null), its bytes stored. A file already kept (same content) is found,
   * not stored again (its tempo estimated then if it has none yet). The browser is asked to keep
   * the store (persistent storage) on the first import
   *
   * @public
   * @param {File|Blob} file
   * @param {String} [name] the file's name (a File's own by default)
   * @param {Function} [onStep] told each step as it starts ('reading', 'decoding', 'tempo'),
   *   with time for the page to show it
   * @returns {Promise<Object>} its info: { hash, name, size, duration, sampleRate, peaks, tempo }
   * @throws {AudioDecodeError} when it isn't audio the browser decodes
   */
  static async import(file, name = file.name, onStep = null) {
    const step = async (key) => {
      if (!onStep) return;
      onStep(key);
      await painted();
    };
    await step('reading');
    const bytes = await file.arrayBuffer();
    const hash = await hashOf(bytes);
    const known = await AudioStore.info(hash);
    if (known && known.tempo) return known;
    if (known) {
      // Kept before tempi were estimated
      const record = await request('readonly', (store) => store.get(hash));
      if (record && !('tempo' in record)) {
        await step('tempo');
        record.tempo = detectTempo(await decode(record.bytes));
        await request('readwrite', (store) => store.put(record));
        const info = infoOf(record);
        infos.set(hash, info);
        return info;
      }
      return known;
    }
    let buffer;
    await step('decoding');
    try {
      buffer = await decode(bytes);
    } catch (err) {
      throw new AudioDecodeError(name);
    }
    await step('tempo');
    const record = {
      hash,
      name,
      type: file.type || '',
      size: bytes.byteLength,
      duration: buffer.duration,
      sampleRate: buffer.sampleRate,
      peaks: peaksOf(buffer),
      peaksPerSecond: PEAKS_PER_SECOND,
      tempo: detectTempo(buffer),
      bytes,
      importedAt: Date.now(),
    };
    await request('readwrite', (store) => store.put(record));
    if (!persisted && navigator.storage && navigator.storage.persist) {
      persisted = true;
      navigator.storage.persist().catch(() => {});
    }
    const info = infoOf(record);
    infos.set(hash, info);
    return info;
  }

  /**
   * Estimates a kept file's tempo again (or for the first time: files kept before estimates),
   * keeps it and gives it
   *
   * @public
   * @param {String} hash
   * @returns {Promise<?{bpm: Number, downbeat: Number}>} null when it isn't kept or has no beat
   */
  static async detect(hash) {
    const record = await request('readonly', (store) => store.get(hash));
    if (!record) return null;
    record.tempo = detectTempo(await decode(record.bytes));
    await request('readwrite', (store) => store.put(record));
    infos.set(hash, infoOf(record));
    return record.tempo;
  }

  /**
   * A file's info, without its bytes (cached), or null when it isn't kept
   *
   * @public
   * @param {String} hash
   * @returns {Promise<?Object>}
   */
  static async info(hash) {
    if (infos.has(hash)) return infos.get(hash);
    const record = await request('readonly', (store) => store.get(hash));
    if (!record) return null;
    const info = infoOf(record);
    infos.set(hash, info);
    return info;
  }

  /**
   * A kept file's info if it was read already (no wait), else null
   *
   * @public
   * @param {String} hash
   * @returns {?Object}
   */
  static known(hash) {
    return infos.get(hash) || null;
  }

  /**
   * A file's bytes, or null when it isn't kept
   *
   * @public
   * @param {String} hash
   * @returns {Promise<?ArrayBuffer>}
   */
  static async bytes(hash) {
    const record = await request('readonly', (store) => store.get(hash));
    return record ? record.bytes : null;
  }

  /**
   * Whether a file is kept
   *
   * @public
   * @param {String} hash
   * @returns {Promise<Boolean>}
   */
  static async has(hash) {
    return !!(await AudioStore.info(hash));
  }

  /**
   * The kept files' infos, by name
   *
   * @public
   * @returns {Promise<Array<Object>>}
   */
  static async list() {
    const records = await request('readonly', (store) => store.getAll());
    return records.map(infoOf).sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Forgets a file (the check's missing audio)
   *
   * @public
   * @param {String} hash
   * @returns {Promise<void>}
   */
  static async remove(hash) {
    infos.delete(hash);
    await request('readwrite', (store) => store.delete(hash));
  }
}

export default AudioStore;
