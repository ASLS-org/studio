import axios from 'axios';
import {
  EventEmitter,
} from 'events';
import {
  parseStringPromise as XMLParse,
} from 'xml2js';
import EventBus from '../../plugins/eventbus';
import { toRaw } from '../utils/reactivity';
import { storageReason } from '../utils/storage';

import Master from './master.model';
import GroupPool from './group.pool.model';
import UniversePool from './universe.pool.model';
import FixturePool from './fixture.pool.model';
import Live, { LIVE_STATES } from './live.model';
import Claims from './claims';
import Programmer from './programmer';
import Timing from './timing';
import OutputPool from './output.pool.model';
import PalettePool from './palette.pool.model';
import Console from './console.model';
import Sections from './sections.model';
import Timeline from './timeline.model';
import Palettes from './palettes';
import ShowPackage from './show.package';
import ShowStore from './show.store';
import History from './history';
import FixtureLibrary, { MissingFixtureError } from '../fixtures/fixture.library';
import { PROFILE_SOURCES, placeholderProfile } from '../fixtures/fixture.profile';

/**
 * Where Studio kept the saved show before `ShowStore` (localStorage, about 5 MB at most), and when
 * it was written (ms). Only read, once: see `carryOver`
 */
const OLD_SHOWFILE_KEY = 'ASLS_STUDIO_SHOWFILE';
const OLD_SAVED_AT_KEY = 'ASLS_STUDIO_SAVED_AT';
/** Pause in editing before unsaved changes are written to the recovery copy (ms) */
const RECOVERY_DELAY = 2000;
const DEFAULT_PROJECT_NAME = 'new_project.asls';
const DEFAULT_BPM_VALUE = 120;

const SHOWFILE_EXTENSIONS = {
  QLC: 'qxw',
  ASLS: 'json',
};

/**
 * EventBus event asking the operator about fixture types missing on this device. Its payload is
 * `{ missing: [{ manufacturer, fixtureTypeId, name }], done }`; call `done()` to go on loading.
 *
 * @constant {String} MISSING_FIXTURES_EVENT
 */
export const MISSING_FIXTURES_EVENT = 'fixtures_missing';
/**
 * Event asking for the audio files a show's timeline uses that aren't on this device: its
 * payload `{ missing: [{ hash, name, duration }], done }`, `done()` once they are located or
 * skipped (`popup.missing.audio.vue`)
 *
 * @constant {String} MISSING_AUDIO_EVENT
 */
export const MISSING_AUDIO_EVENT = 'audio_missing';

/**
 * Storage for show definitions
 * TODO: Refactor and document.
 *
 * @class Show
 * @todo Refactor whole class. it's messy
 * @extends {EventEmitter}
 */
class Show extends EventEmitter {
  /**
   * Creates an instance of Show.
   */
  constructor() {
    super();
    this.name = '';
    this.isSaved = true;
    this._savedSnapshot = null;
    this._savedAt = 0;
    this.rawOFLFixtures = [];
    this.fixturePool = new FixturePool();
    this.universePool = new UniversePool();
    this.groupPool = new GroupPool();
    this.master = new Master(this.groupPool, this.fixturePool);
    this.outputPool = new OutputPool();
    this.palettePool = new PalettePool();
    // The show's console: pages of widgets bound to control targets (targets.js)
    this.console = new Console();
    // The show's sections: the Master rows' names, colours and kept groups
    this.sections = new Sections();
    // The show's timeline: chases arranged on their groups' lanes
    this._bpm = Live.bpm;
    this.timeline = new Timeline(() => this.groupPool.groups, () => this._bpm);
    this.master.sections = this.sections;
    this.universePool.sink = this.outputPool;
    this.universePool.master = this.master;
    this.running = false;
    this.slave = false;
    this.selectedOutputs = [];
    this.loading = {
      state: true,
      message: 'Preparing Environment',
      percentage: 10,
    };
    this.ready = false;
    this.artnetServerUrl = import.meta.env.VITE_APP_DMX2WS_SERVER_URL;
    this.visualizerHandle = null;
    // Universe and group references to missing fixtures skipped by the last load
    this.droppedReferences = 0;
    this.universePool.addRaw();
    this.preloadFixtureList();
  }

  set saveState(saveState) {
    this.isSaved = saveState;
  }

  get saveState() {
    return this.isSaved;
  }

  get isSaved() {
    return this._isSaved;
  }

  set isSaved(isSaved) {
    this._isSaved = isSaved;
  }

  // eslint-disable-next-line class-methods-use-this
  get tick() {
    return Live.tick;
  }

  get showData() {
    return {
      name: this.name,
      // The show's own: not the tempo a playing timeline sets
      bpm: this._bpm,
      fixtures: this.fixturePool.fixtures.map((f) => f.showData),
      universes: this.universePool.universes.map((u) => u.showData),
      groups: this.groupPool.groups.map((g) => g.showData),
      palettes: this.palettePool.showData,
      console: this.console.showData,
      sections: this.sections.showData,
      timeline: this.timeline.showData,
      visualizer: this.visualizerHandle.showData,
      outputs: this.outputPool.showData,
      routes: this.outputPool.routesData,
    };
  }

  /**
   * Plain description of every patched fixture, for the visualizer. Rebuilt on `patch_changed`.
   * `frame` is the universe's live DMX frame and `chStart` the fixture's address in it (0-based);
   * `models` holds the mesh files of GDTF fixtures and `type` their fixture type ID.
   *
   * @readonly
   * @type {Array<Object>}
   */
  get patchSnapshot() {
    const entries = [];
    this.universePool.universes.forEach((universe) => {
      const { frame } = universe;
      Object.entries(universe._patch).forEach(([address, fixture]) => {
        if (fixture.isPlaceholder) return;
        entries.push({
          id: fixture.id,
          universe: universe.id,
          chStart: Number(address),
          channels: fixture.mode.channels,
          category: fixture.category,
          physical: fixture.profile.physical,
          wheels: fixture.profile.wheels,
          geometry: fixture.mode.geometry || null,
          matrix: fixture.profile.matrix || null,
          images: FixtureLibrary.wheelImages(fixture.profile),
          models: FixtureLibrary.modelFiles(fixture.profile),
          type: fixture.profile.gdtf ? fixture.profile.gdtf.fixtureTypeId : null,
          position: fixture.position,
          rotation: { ...fixture._rotation },
          frame,
        });
      });
    });
    return entries;
  }

  /**
   * Show name
   *
   * @type {String}
   */
  set name(name) {
    if (name) {
      this._name = name.replace(/\.(json|asls)$/i, '');
    } else {
      this._name = 'Untitled project';
    }
  }

  get name() {
    return this._name ? this._name : DEFAULT_PROJECT_NAME;
  }

  /**
   * Current show state
   *
   * @type {Number}
   */
  // eslint-disable-next-line class-methods-use-this
  set state(state) {
    Live.state = state;
  }

  // eslint-disable-next-line class-methods-use-this
  get state() {
    return Live.state;
  }

  /**
   * The tempo: the show's own (saved), set by hand; reads what plays, which is the tempo lane's
   * while the timeline sets it (`tempoLocked`: then setting it does nothing)
   *
   * @type {Number}
   */
  set bpm(bpm) {
    if (this.tempoLocked) return;
    this._bpm = bpm;
    Live.bpm = bpm;
  }

  // eslint-disable-next-line class-methods-use-this
  get bpm() {
    return Live.bpm;
  }

  /**
   * The show's own tempo, as saved (the BPM set by hand); read from `$show`, views follow it
   *
   * @readonly
   * @type {Number}
   */
  get ownBpm() {
    return this._bpm;
  }

  /**
   * Whether the timeline sets the tempo (it plays with tempo changes): the BPM field, Tap and
   * their control targets do nothing then
   *
   * @readonly
   * @type {Boolean}
   */
  get tempoLocked() {
    return this.timeline.drivesTempo;
  }

  /**
   * Show's output DMX streaming interfaces
   *
   * @type {Array<Object>}
   */
  set selectedOutputs(data = []) {
    this._selectedOutputs = data;
  }

  get selectedOutputs() {
    return this._selectedOutputs;
  }

  /**
   * What the toolbar's play state does: plays the show, or pauses it while it plays
   *
   * @public
   */
  togglePlay() {
    this.state = this.state === LIVE_STATES.PLAYING ? LIVE_STATES.PAUSED : LIVE_STATES.PLAYING;
  }

  /**
   * The show's transport, as the toolbar shows it: 'paused' while the show clock is held,
   * 'playing' while the timeline plays, else 'stopped' (what is played by hand still runs)
   *
   * @readonly
   * @type {String}
   */
  get transport() {
    if (Live.state === LIVE_STATES.PAUSED) return 'paused';
    return this.timeline && this.timeline.playing ? 'playing' : 'stopped';
  }

  /**
   * The transport's Play: the show clock runs again, and the timeline plays from its start
   * marker when it doesn't play
   *
   * @public
   */
  play() {
    if (Live.state !== LIVE_STATES.PLAYING) this.state = LIVE_STATES.PLAYING;
    if (this.timeline && !this.timeline.playing) this.timeline.play();
  }

  /**
   * The transport's Pause: holds the show clock (the timeline, its music, everything playing)
   * where it is, or lets it go on
   *
   * @public
   */
  pause() {
    this.togglePlay();
  }

  /**
   * The transport's Stop: the timeline stops, its playhead back at its start marker (stopped
   * already: back at the start); the show clock runs again for what is played by hand
   *
   * @public
   */
  stop() {
    if (this.timeline) this.timeline.stop();
    if (Live.state !== LIVE_STATES.PLAYING) this.state = LIVE_STATES.PLAYING;
  }

  /**
   * Release all: every group's Release (cues played by hand turn off, chases go on)
   *
   * @public
   * @param {Object} [options] see `Group.release`
   */
  release(options = {}) {
    this.groupPool.groups.forEach((group) => group.release(options));
  }

  /**
   * @method tapTempo
   * Forwards tap tempo request to live singleton
   */
  tapTempo() {
    if (this.tempoLocked) return this.bpm;
    this.bpm = Live.tapTempo();
    return this.bpm;
  }

  /**
   * Saves the show on this device: it is what Studio opens at the next start
   *
   * @public
   * @async
   * @throws {Error} when it can't be written, saying why in a few words: the last save and the
   * unsaved marker stay as they were
   */
  async persistLocally() {
    const snapshot = this.genShowFile();
    const at = Date.now();
    // A recovery copy written while the show is saved would be dated after the save
    clearTimeout(this._recoveryTimer);
    try {
      await ShowStore.writeSaved({ at, data: snapshot });
    } catch (err) {
      // The caller tells the operator: no second message when the recovery copy fails too
      this._storeErrorShown = true;
      if (!this.isSaved) this.scheduleRecovery();
      throw new Error(storageReason(err));
    }
    // Saved: no unsaved changes left to recover
    ShowStore.clearRecovery().catch((err) => this.reportStoreError(err));
    this._savedSnapshot = snapshot;
    this._savedAt = at;
    this.isSaved = true;
    this.emit('saveState', this.isSaved);
  }

  /**
   * Compares the current show data with the last saved version and emits
   * `saveState` when the saved state changes. Playback never alters show data,
   * so it never marks the show unsaved.
   *
   * @public
   */
  refreshSaveState() {
    if (!this.ready || this._savedSnapshot === null) return;
    const isSaved = this.genShowFile() === this._savedSnapshot;
    if (isSaved !== this.isSaved) {
      this.isSaved = isSaved;
      this.emit('saveState', this.isSaved);
    }
    if (!isSaved) this.scheduleRecovery();
  }

  /**
   * When the show was last saved (or opened), in ms (0: unknown, or never)
   *
   * @readonly
   * @type {Number}
   */
  get savedAt() {
    return this._savedAt;
  }

  /**
   * Writes the unsaved changes to the recovery copy once editing pauses (one write per pause)
   *
   * @public
   */
  scheduleRecovery() {
    clearTimeout(this._recoveryTimer);
    this._recoveryTimer = setTimeout(() => this.writeRecovery(), RECOVERY_DELAY);
  }

  /**
   * Writes the unsaved changes to the recovery copy now (also when Studio closes)
   *
   * @public
   * @returns {Promise}
   */
  writeRecovery() {
    clearTimeout(this._recoveryTimer);
    if (!this.ready || this.isSaved) return Promise.resolve();
    return ShowStore.writeRecovery({
      name: this.name || '',
      at: Date.now(),
      savedAt: this.savedAt,
      data: this.genShowFile(),
    }).catch((err) => this.reportStoreError(err));
  }

  /**
   * Opens recovered unsaved changes: the show they describe, marked unsaved, the last save left
   * as it is until the next save (the recovery copy is kept until then)
   *
   * @public
   * @async
   * @param {Object} record the recovery copy `{ name, at, savedAt, data }`
   */
  async recover(record) {
    await this.loadUnsaved(record.data, this._savedSnapshot);
    await ShowStore.writeRecovery(record).catch((err) => this.reportStoreError(err));
  }

  /**
   * Drops recovered unsaved changes: kept as a version, then the recovery copy is cleared
   *
   * @public
   * @async
   * @param {Object} record the recovery copy `{ name, at, savedAt, data }`
   */
  async discardRecovery(record) {
    await this.keepVersion('discarded', record.data, record.name);
    await ShowStore.clearRecovery().catch((err) => this.reportStoreError(err));
  }

  /**
   * Keeps a version of the show (the current one by default)
   *
   * @public
   * @param {String} kind 'saved', 'discarded' or 'restore'
   * @param {String} [data] showfile JSON (the current show's by default)
   * @param {String} [name] show name (the current show's by default)
   * @returns {Promise}
   */
  keepVersion(kind, data = this.genShowFile(), name = this.name) {
    return ShowStore.addVersion({ name: name || '', kind, data })
      .catch((err) => this.reportStoreError(err));
  }

  /**
   * Opens a version as the show, and saves it: the show it replaces is kept as a version first
   *
   * @public
   * @async
   * @param {Number} id version id
   */
  async restoreVersion(id) {
    const version = await ShowStore.readVersion(id);
    if (!version) throw new Error('This version is no longer on this device.');
    await this.keepVersion('restore');
    await this.openShow(JSON.parse(version.data));
  }

  /**
   * Reports, once per session, that copies can't be kept on this device (private browsing, full
   * storage)
   *
   * @private
   * @param {Error} err
   */
  reportStoreError(err) {
    if (this._storeErrorShown) return;
    this._storeErrorShown = true;
    EventBus.emit('app_error', new Error('Studio could not keep copies of the show on this device, '
      + `so unsaved changes can't be recovered and versions aren't kept (${err?.message || err}).`));
  }

  /**
   * Prepares universes from show data.
   *
   * @param {Object} showData hande toa show configuration object
   */
  async prepareUniverses(showData) {
    showData.universes.forEach((universeData) => {
      const universe = this.universePool.addRaw(universeData);
      universeData.fixtures.forEach((fixtureData) => {
        // A reference to a fixture the show doesn't have is dropped (reported after loading)
        if (!this.fixturePool.checkIfExists(fixtureData.id)) {
          this.droppedReferences += 1;
          return;
        }
        const fixture = this.fixturePool.getFromId(fixtureData.id);
        universe.patchFixture(fixture, true);
      });
    });
  }

  /**
   * Prepares fixture groups from show data.
   *
   * @param {Object} showData hande toa show configuration object
   */
  prepareGroups(showData) {
    if (showData.groups) {
      showData.groups.forEach((g) => {
        const group = this.groupPool.addRaw(g);
        g.fixtures.forEach((f) => {
          if (!this.fixturePool.checkIfExists(f.id)) {
            this.droppedReferences += 1;
            return;
          }
          const fixture = this.fixturePool.getFromId(f.id);
          group.addFixture(fixture);
        });
        // Older cues setting several families are split per family: their chase lanes follow
        const parts = group.loadCues(g.cues);
        g.chases.forEach((c) => {
          group.addChase(c, parts);
        });
      });
    }
  }

  /**
   * Prepares the show's palettes from show data (an older show has none)
   *
   * @param {Object} showData show configuration object
   */
  preparePalettes(showData) {
    (showData.palettes || []).forEach((data) => {
      Palettes.fillLook(this.palettePool.addRaw(data), this.fixturePool.fixtures);
    });
  }

  /**
   * Prepares show outputs from show data.
   *
   * @param {Object} showData hande toa show configuration object
   */
  prepareOutputs(showData) {
    (showData.outputs || []).forEach((o) => {
      // An older output's saved universe isn't used (and may have been deleted)
      this.outputPool.addRaw({
        id: o.id,
        name: o.name,
        color: o.color,
        remote: o.remote,
        port: o.port,
        autoConnect: o.autoConnect ?? false,
      });
    });
    // A route whose universe or gateway is gone is dropped
    (showData.routes || []).forEach((r) => {
      const universe = this.universePool.universes.some((u) => u.id === Number(r.universe));
      const gateway = this.outputPool.outputs.some((o) => o.id === Number(r.output));
      if (universe && gateway) this.outputPool.addRoute(r);
    });
  }

  /**
   * Deletes a fixture from the show.
   *
   * @param {Object} fixture a fixture configuration object
   */
  deleteFixture(fixture) {
    if (!this.fixturePool.checkIfExists(fixture.id)) return;
    const fixtureHandle = this.fixturePool.getFromId(fixture.id);
    // Each group drops the fixture on its own: one failing doesn't stop the delete
    this.groupPool.groups.forEach((g) => {
      if (!g.fixturePool.checkIfExists(fixtureHandle.id)) return;
      try {
        g.deleteFixture(fixtureHandle);
      } catch (err) {
        EventBus.emit('app_error', new Error(`Group "${g.name}" could not drop fixture `
          + `${fixtureHandle.id}: ${err.message}`));
      }
    });
    // Its universe is the one it's patched in (its universe number may be stale)
    const universe = this.universePool.universes
      .find((u) => u.fixturePool.checkIfExists(fixtureHandle.id))
      || this.universePool.universes.find((u) => u.id === Number(fixtureHandle.universe));
    if (universe) universe.unpatchFixture(fixtureHandle);
    Programmer.drop(fixtureHandle);
    this.fixturePool.delete(fixtureHandle, true);
  }

  /**
   * Clears show data
   *
   * @public
   */
  clearShowData() {
    // Stopped before its chases go
    this.timeline.reset();
    this.groupPool.clearAll();
    this.palettePool.clearAll();
    this.console.reset();
    this.sections.reset();
    this.master.lastRow = -1;
    // The cleared show's claims on the stage and its programmer go with it
    Claims.reset();
    Programmer.reset();
    // A show opens with every master at full and DBO off, the Fade master at Cue (masters are
    // never saved)
    Timing.reset();
    this.master.restore();
    this.universePool.clearAll();
    this.fixturePool.clearAll(true);
    this.outputPool.clearAll();
    this.name = '';
    this.isSaved = true;
    this.bpm = DEFAULT_BPM_VALUE;
  }

  /**
   * The show as a showfile. Read from the raw show: it runs after every click and key (the unsaved
   * mark), and reading it all through Vue takes eight times as long
   *
   * @returns {String} JSON
   */
  genShowFile() {
    return JSON.stringify(toRaw(this).showData);
  }

  /**
   * Opens a showfile from a URL (a template)
   *
   * @public
   * @async
   * @param {String} url local url of the showfile
   * @throws {Error} see `openShow`
   */
  async loadFromUrl(url) {
    const res = await fetch(url);
    const data = await res.json();
    await this.openShow(data);
  }

  /**
   * Opens a showfile, or an exported show with its files, the show named after it
   *
   * @todo re-implement QLC loader better
   *
   * @public
   * @async
   * @param {File} file handle to raw showfile instance
   * @throws {Error} when it isn't a showfile (nothing is touched), else see `openShow`
   */
  async loadFromFile(file) {
    let showData = null;
    let content = null;
    try {
      content = await ShowPackage.read(file);
      showData = content ? JSON.parse(content.showfile)
        : await Show._parseShowData(
          await Show.readFileAsync(file),
          Show._getShowFileType(file.name),
        );
    } catch (err) {
      // Not JSON, or not a kind of file Studio reads: told below
    }
    if (!Array.isArray(showData?.fixtures) || !Array.isArray(showData?.universes)) {
      throw new Error(`"${file.name}" isn't a showfile Studio can open.`);
    }
    if (content) await this.installFiles(content, showData, file.name);
    await this.openShow(showData, file.name);
  }

  /**
   * Adds an exported show's fixtures and songs to this device, before the show itself opens
   *
   * @private
   * @async
   * @param {Object} content the exported show (ShowPackage.read)
   * @param {Object} showData its show's data
   * @param {String} name its file's name
   * @throws {Error} when this device's storage refuses one: the show open is untouched
   */
  async installFiles(content, showData, name) {
    this.loading.percentage = 10;
    this.loading.state = true;
    try {
      await ShowPackage.install(content, showData, (file) => {
        this.loading.message = `Adding ${file}`;
      });
    } catch (err) {
      this.loading.state = false;
      throw new Error(`"${name}" could not be opened: ${storageReason(err)}.`);
    }
  }

  /**
   * Opens a show in place of this one, and saves it. When it can't be loaded or saved, this show
   * comes back with its unsaved changes, its last save untouched
   *
   * @public
   * @async
   * @param {Object} showData the show's data
   * @param {String} [name] its name (the one it was saved with by default)
   * @throws {Error} when it can't be opened, saying why
   */
  async openShow(showData, name = showData.name) {
    const data = this.genShowFile();
    const saved = this._savedSnapshot;
    try {
      await this.loadFromData(showData);
      this.name = name;
      await this.persistLocally();
    } catch (err) {
      await this.loadUnsaved(data, saved);
      throw new Error(`"${name}" could not be opened: ${err?.message || err}. `
        + 'The show you had is back as it was.');
    }
  }

  /**
   * Loads a show that may hold unsaved changes, marked unsaved when it differs from the last save
   *
   * @private
   * @async
   * @param {String} data the show, as JSON
   * @param {String} saved the last save, as JSON
   */
  async loadUnsaved(data, saved) {
    await this.loadFromData(JSON.parse(data));
    this._savedSnapshot = saved;
    this.refreshSaveState();
  }

  /**
   * Opens the saved show as it is: saving it again would date it after, and drop, unsaved changes
   * to recover
   *
   * @public
   * @async
   * @returns {Promise<Boolean>} false when none is saved
   * @throws {Error} when it can't be read or loaded
   */
  async loadSaved() {
    const saved = await ShowStore.readSaved() || await this.carryOver();
    if (!saved) return false;
    await this.loadFromData(JSON.parse(saved.data));
    this._savedAt = saved.at;
    return true;
  }

  /**
   * The show saved by a Studio that kept it in localStorage, kept in the store from now on. Only
   * read when the store holds none, and left where it is: an older Studio opened since may have
   * written its demo there
   *
   * @private
   * @async
   * @returns {Promise<?Object>} the save `{ at, data }`, null when there is none
   */
  async carryOver() {
    const data = localStorage.getItem(OLD_SHOWFILE_KEY);
    if (data === null) return null;
    const saved = { at: Number(localStorage.getItem(OLD_SAVED_AT_KEY)) || 0, data };
    await ShowStore.writeSaved(saved).catch((err) => this.reportStoreError(err));
    return saved;
  }

  /**
   * Builds the show from its data. Loading never saves: see `openShow`
   *
   * @param {Object} showData raw show configuration data to be parsed/loaded
   * @public
   * @async
   */
  async loadFromData(showData) {
    // Loading isn't an edit: nothing is recorded, and the history starts empty on this show
    History.pause();
    try {
      await this.loadShowData(showData);
    } finally {
      History.clear();
      History.resume();
    }
  }

  /**
   * Builds the show from its data (loadFromData, with the history paused)
   *
   * @private
   * @async
   * @param {Object} showData
   */
  async loadShowData(showData) {
    this.loading.state = true;
    this.loading.message = 'Clearing Show Data';
    this.loading.percentage = 20;
    this.clearShowData();

    this.loading.message = 'Setting preferences';
    this.loading.percentage = 30;
    this.visualizerHandle.preferences = showData.visualizer;

    this.loading.message = 'Preloading fixture library';
    this.loading.percentage = 40;
    await this.preloadFixtureList();

    this.loading.message = 'Setting up show fixtures';
    this.loading.percentage = 60;
    this.droppedReferences = 0;
    await this.prepareFixtures(showData);

    this.loading.message = 'Setting up universes';
    this.loading.percentage = 80;
    this.name = showData.name;
    this.bpm = showData.bpm;
    await this.prepareUniverses(showData);

    this.loading.message = 'Loading groups data';
    this.loading.percentage = 90;
    this.prepareGroups(showData);

    this.preparePalettes(showData);
    // After the groups: widgets are bound to their cues and chases (an older show has none)
    this.console.load(showData.console);
    // After the groups too (its kept groups are group ids; an older show has none)
    this.sections.load(showData.sections);
    // After the groups too: clips name their groups and chases (an older show has none)
    this.timeline.load(showData.timeline);
    // Its music's files: those not on this device are asked for (located or skipped)
    const missingAudio = await this.timeline.checkAudio();
    if (missingAudio.length && EventBus.all.has(MISSING_AUDIO_EVENT)) {
      await new Promise((done) => {
        EventBus.emit(MISSING_AUDIO_EVENT, { missing: missingAudio, done });
      });
      await this.timeline.checkAudio();
    }

    this.loading.message = 'Loading outputs';
    this.loading.percentage = 90;
    this.prepareOutputs(showData);

    if (this.droppedReferences) {
      EventBus.emit('app_error', new Error(`${this.droppedReferences} fixture reference(s) in this `
        + 'show pointed to fixtures it no longer has and were dropped. Check your universes and '
        + 'groups.'));
    }

    this.loading.message = 'Finalizing';
    this.loading.percentage = 95;
    this.name = showData.name;
    this.ready = true;
    this.isSaved = true;

    this._savedSnapshot = this.genShowFile();
    EventBus.emit('show_loaded');
    // Gateways set to connect on load connect once the show is up (never while loading)
    setTimeout(() => this.outputPool.connectOnLoad(), 0);
  }

  /**
   * Prepares show fixtures from provided show data
   *
   * @param {Object} handle to show data configuration object
   * @public
   * @async
   */
  async prepareFixtures(showData) {
    const keyOf = (f) => `${f.source || PROFILE_SOURCES.OFL}/${f.manufacturer}/${f.model}`;
    const resolve = async () => {
      const resolved = new Map();
      const missing = [];
      for (let i = 0; i < showData.fixtures.length; i++) {
        const fixtureData = showData.fixtures[i];
        const key = keyOf(fixtureData);
        if (!resolved.has(key)) {
          try {
            resolved.set(key, await FixtureLibrary.getProfile(
              fixtureData.source || PROFILE_SOURCES.OFL,
              fixtureData.manufacturer,
              fixtureData.model,
            ));
          } catch (error) {
            if (!(error instanceof MissingFixtureError)) {
              throw new Error(`its fixture "${fixtureData.name || fixtureData.model}" `
                + `(${fixtureData.manufacturer} ${fixtureData.model}) could not be loaded`);
            }
            resolved.set(key, null);
            missing.push({
              manufacturer: fixtureData.manufacturer,
              fixtureTypeId: fixtureData.model,
              name: fixtureData.name,
            });
          }
        }
      }
      return { resolved, missing };
    };
    let { resolved, missing } = await resolve();
    if (missing.length && EventBus.all.has(MISSING_FIXTURES_EVENT)) {
      // The missing fixtures popup imports files, then resolves (or the operator opens anyway)
      await new Promise((done) => {
        EventBus.emit(MISSING_FIXTURES_EVENT, { missing, done });
      });
      ({ resolved, missing } = await resolve());
    }
    showData.fixtures.forEach((fixtureData) => {
      // A fixture still missing is kept as a placeholder, so its data is saved back unchanged
      const profile = resolved.get(keyOf(fixtureData)) || placeholderProfile(fixtureData);
      this.fixturePool.addRaw({ ...fixtureData, profile });
    });
    const changed = this.fixturePool.fixtures.filter((fixture) => fixture.footprintChanged);
    if (changed.length) {
      const list = changed.map((f) => `${f.name} (universe ${f.universe}, address ${f.chStart + 1})`);
      EventBus.emit('app_error', new Error('These fixtures now use their full channel list, so '
        + `their DMX footprint changed. Check their addresses and scenes: ${list.join(', ')}`));
    }
  }

  /**
   * Preloads fixture library from provided fixture list configuration
   *
   * @public
   * @async
   * @see ./fixtures/fixture_list.json
   * @see https://open-fixture-library.org/
   */
  async preloadFixtureList() {
    try {
      const res = await axios.get(`${import.meta.env.VITE_STATIC_URL}fixtures/fixture_list.json`);
      this.rawOFLFixtures = res.data;
    } catch (err) {
      console.log('could not fetch fixture list.');
    }
  }

  /**
   * Gets showfile type from showfile extension
   *
   * @todo Implement QLC and other showfile formats better
   *
   * @param {String} showFileName show file name
   * @static
   */
  static _getShowFileType(showFileName) {
    const splitted = showFileName.split('.');
    return splitted[splitted.length - 1];
  }

  /**
   * Parses show data
   *
   * @todo Implement QLC and other showfile formats better
   *
   * @param {File} showFile handle to raw showfile instance
   * @param {String} extension extendion of the provided showfile
   * @static
   */
  static _parseShowData(showFile, extension) {
    switch (extension) {
      case SHOWFILE_EXTENSIONS.QLC:
        return Show._parseQLCShowFile(showFile);
      case SHOWFILE_EXTENSIONS.ASLS:
        return JSON.parse(showFile);
      default:
        throw new Error('Could not load provided file');
    }
  }

  /**
   * Parses QLC showfile
   *
   * @todo Implement QLC parsing better
   *
   * @param {File} showFile handle to QLC showfile
   * @static
   * @async
   */
  static async _parseQLCShowFile(showFile) {
    let parsed = await XMLParse(showFile);
    // eslint-disable-next-line prefer-destructuring
    parsed = parsed.Workspace.Engine[0];
    const showData = {
      universes: parsed.InputOutputMap[0].Universe.map((universe) => ({
        id: universe.$.ID,
        name: universe.$.Name,
      })),
      fixtures: parsed.Fixture.map((fixtureData) => ({
        manufacturer: fixtureData.Manufacturer[0].replace(/\s/g, '-').toLowerCase(),
        model: fixtureData.Model[0].replace(/\s/g, '-').toLowerCase(),
        mode: fixtureData.Mode[0],
        id: fixtureData.ID[0],
        chStart: fixtureData.Address[0],
        universe: fixtureData.Universe[0],
      })),
      functions: {
        scenes: parsed.Function.filter((fun) => fun.$.Type === 'Scene').map((sceneData) => ({
          name: sceneData.$.Name,
          id: sceneData.$.ID,
          fixtures: sceneData.FixtureVal.map((fixtureVal) => ({
            id: fixtureVal.$.ID,
            values: fixtureVal._ ? fixtureVal._.split(',') : [],
          })),
        })),
      },
    };
    return showData;
  }

  /**
   * Reads a file asynchronously
   *
   * @todo put this in utils
   *
   * @param {File} file handle to file instance
   * @static
   * @async
   */
  static async readFileAsync(file) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => {
        resolve(fr.result);
      };
      fr.onerror = reject;
      fr.readAsText(file);
    });
  }
}

export default Show;
