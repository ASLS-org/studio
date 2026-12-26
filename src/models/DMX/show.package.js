import {
  Zip, ZipDeflate, ZipPassThrough, strFromU8, strToU8, unzipSync,
} from 'fflate';
import AudioStore, { hashOf } from '../audio/audio.store';
import FixtureLibrary from '../fixtures/fixture.library';
import GDTFStore from '../fixtures/gdtf.store';
import { PROFILE_SOURCES } from '../fixtures/fixture.profile';

/**
 * An exported show (`.asls`): a zip of the showfile (`show.json`) and the files the show uses that
 * don't ship with Studio, the GDTF files it patches (`fixtures/`) and its timeline's songs
 * (`music/`), as imported. Any zip tool opens it
 */
const SHOWFILE = 'show.json';
const FIXTURES = 'fixtures/';
const MUSIC = 'music/';

/** How much is packed before the page gets a turn (bytes): a show may be playing */
const STEP = 2 ** 18;
/** The largest file every browser can read back in one piece (bytes) */
const MAX_SIZE = 2 ** 31 - 1;
/** What a zip starts with */
const ZIP_MARK = 'PK\u0003\u0004';

/**
 * A place in the archive for a file, named for people: no character a disk refuses, no name twice
 *
 * @param {String} folder
 * @param {String} name
 * @param {Array<Object>} others the folder's assets so far
 * @returns {String}
 */
function placeOf(folder, name, others) {
  const [, base, extension] = /^(.*?)(\.[^.]*)?$/.exec(name.replace(/[\\/:*?"<>|]/g, '_'));
  const used = others.map((a) => a.path.toLowerCase());
  let path = `${folder}${base}${extension || ''}`;
  for (let n = 2; used.includes(path.toLowerCase()); n++) {
    path = `${folder}${base} (${n})${extension || ''}`;
  }
  return path;
}

/**
 * Waits for the browser to have taken what was written, and gives the page a turn. It only tells
 * that it had no room for a blob when the blob is read
 *
 * @param {Blob} blob
 * @throws {Error}
 */
async function taken(blob) {
  try {
    await blob.slice(-1).arrayBuffer();
  } catch (err) {
    throw new Error('its files take more room than this browser has. Leave the music out');
  }
}

/**
 * @class ShowPackage
 * @classdesc Writes and reads exported shows
 */
class ShowPackage {
  /**
   * The files a show uses that don't ship with Studio
   *
   * @public
   * @param {Show} show
   * @returns {Promise<{fixtures: Array<Object>, music: Array<Object>, missing: Array<String>}>}
   * its GDTF files and its songs, each `{ path, name, size, read }`, and the names of those that
   * aren't on this device (or can't be read: exporting never depends on its storage)
   */
  static async assets(show) {
    const fixtures = [];
    const music = [];
    const missing = [];
    const types = new Map(show.fixturePool.fixtures
      .filter((f) => f.source === PROFILE_SOURCES.GDTF).map((f) => [f.model, f]));
    await Promise.all([...types].map(async ([id, fixture]) => {
      const record = await GDTFStore.get(id).catch(() => null);
      if (record) {
        const name = `${record.manufacturer} ${record.name}.gdtf`;
        fixtures.push({
          path: placeOf(FIXTURES, name, fixtures),
          name,
          size: record.file.byteLength,
          read: async () => (await GDTFStore.get(id)).file,
        });
      } else if (!await FixtureLibrary.isBundled(id)) {
        missing.push(fixture.name);
      }
    }));
    const songs = new Map(show.timeline.audioClips.map((clip) => [clip.hash, clip.name]));
    await Promise.all([...songs].map(async ([hash, name]) => {
      const info = await AudioStore.info(hash).catch(() => null);
      if (info) {
        music.push({
          path: placeOf(MUSIC, name, music),
          name,
          size: info.size,
          read: () => AudioStore.bytes(hash),
        });
      } else {
        missing.push(name);
      }
    }));
    return { fixtures, music, missing };
  }

  /**
   * Writes a show and its files into one
   *
   * @public
   * @param {String} showfile the show, as JSON
   * @param {Array<Object>} assets the files to put with it (see `assets`)
   * @returns {Promise<Blob>}
   * @throws {Error} when a file can't be read, or they take too much room together
   */
  static async write(showfile, assets) {
    if (assets.reduce((sum, a) => sum + a.size, showfile.length) > MAX_SIZE) {
      throw new Error('its files take over 2 GB together. Leave the music out');
    }
    // Kept as blobs, which the browser may put on the disk: songs would fill the memory
    const parts = [];
    const zip = new Zip((err, data) => {
      if (err) throw err;
      parts.push(new Blob([data]));
    });
    const pack = async (entry, bytes) => {
      zip.add(entry);
      for (let at = 0; at < bytes.length; at += STEP) {
        entry.push(bytes.subarray(at, at + STEP), at + STEP >= bytes.length);
        // eslint-disable-next-line no-await-in-loop
        await taken(parts[parts.length - 1]);
      }
    };
    await pack(new ZipDeflate(SHOWFILE), strToU8(showfile));
    // eslint-disable-next-line no-restricted-syntax
    for (const { path, name, read } of assets) {
      // eslint-disable-next-line no-await-in-loop
      const bytes = await read().catch(() => null);
      if (!bytes) throw new Error(`"${name}" could not be read on this device`);
      // Stored as it is: songs and GDTF files are compressed already
      // eslint-disable-next-line no-await-in-loop
      await pack(new ZipPassThrough(path), new Uint8Array(bytes));
    }
    zip.end();
    const file = new Blob(parts, { type: 'application/octet-stream' });
    await taken(file);
    return file;
  }

  /**
   * Reads an exported show, known by its content: browsers rename what they download
   *
   * @public
   * @param {File} file
   * @returns {Promise<?{showfile: String, paths: Array<String>, extract: Function}>} the show as
   * JSON, its files' places in the archive and what gives one's bytes; null when the file isn't an
   * archive
   * @throws {Error} when the archive is damaged or holds no show
   */
  static async read(file) {
    const mark = new Uint8Array(await file.slice(0, ZIP_MARK.length).arrayBuffer());
    if (strFromU8(mark, true) !== ZIP_MARK) return null;
    const bytes = new Uint8Array(await file.arrayBuffer());
    // One file at a time, through the archive's index: fflate's streaming reader takes the marks
    // inside a GDTF file (itself a zip) for the archive's own
    const entry = (path) => unzipSync(bytes, { filter: (f) => f.name === path })[path];
    const paths = [];
    unzipSync(bytes, { filter: (f) => { paths.push(f.name); return false; } });
    return {
      showfile: strFromU8(entry(SHOWFILE)),
      paths,
      extract: (path) => entry(path).slice().buffer,
    };
  }

  /**
   * Adds an exported show's files to this device: its GDTF files (the newer revision of a fixture
   * is kept) and the songs the show plays. One that is damaged is left out: opening the show asks
   * for it, as for one that isn't there
   *
   * @public
   * @param {Object} content what `read` gave
   * @param {Object} showData the show's data
   * @param {Function} onFile told each file's name as it starts
   * @throws {DOMException} when this device's storage refuses one
   */
  static async install({ paths, extract }, showData, onFile) {
    const songs = new Map((showData.timeline?.music?.clips || []).map((c) => [c.file, c.name]));
    const add = async (path) => {
      const bytes = extract(path);
      if (path.startsWith(FIXTURES)) {
        await FixtureLibrary.importGDTF(bytes);
      } else {
        const hash = await hashOf(bytes);
        if (songs.has(hash)) await AudioStore.import(bytes, songs.get(hash));
      }
    };
    const files = paths.filter((p) => /^(fixtures|music)\/[^/]+$/.test(p));
    // eslint-disable-next-line no-restricted-syntax
    for (const path of files) {
      onFile(path.slice(path.indexOf('/') + 1));
      try {
        // eslint-disable-next-line no-await-in-loop
        await add(path);
      } catch (err) {
        // The storage's errors are DOMExceptions; any other is about the file
        if (err instanceof DOMException) throw err;
      }
    }
  }
}

export default ShowPackage;
