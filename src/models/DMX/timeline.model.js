import History from './history';
import Live, { LIVE_STATES } from './live.model';
import Claims from './claims';
import { reactive, toRaw } from '../utils/reactivity';
import AudioEngine from '../audio/audio.engine';
import AudioStore from '../audio/audio.store';
import { CameraShot, cameraAt } from './camera.shot.model';
import { CLIP_GRID, MIN_CLIP_LENGTH, bars } from './timeline.grid';

export { CLIP_GRID, MIN_CLIP_LENGTH };

/** The step a tempo point snaps to, in bars (a beat) */
const TEMPO_GRID = 1 / 4;

/** The tempo a tempo point can set, in BPM */
export const TEMPO_RANGE = [20, 300];

/** A tempo point's position in bars, on a beat */
const beats = (value) => Math.max(0, Math.round((Number(value) || 0) / TEMPO_GRID) * TEMPO_GRID);

/** A tempo in range, to a thousandth of a BPM (a song's tempo kept: at a tenth, a song's bars
 * drift off the grid by tens of ms over a few minutes) */
const tempo = (value) => {
  const bpm = Math.round((Number(value) || TEMPO_RANGE[0]) * 1000) / 1000;
  return Math.min(TEMPO_RANGE[1], Math.max(TEMPO_RANGE[0], bpm));
};

/** A bar at 1 BPM (ms), and how far the playhead is drawn ahead of its last tick (ms) */
const BAR_BEATS_MS = 240000;
const MAX_AHEAD = 34;

/** A new shot's length when nothing stops it, in bars */
const SHOT_LENGTH = 4;

/** The next id in a list of items with ids */
const nextId = (items) => items.reduce((max, item) => Math.max(max, item.id), -1) + 1;

/**
 * A group by id among groups, without allocating (per tick)
 *
 * @param {Array<Object>} groups
 * @param {Number} id
 * @returns {?Object}
 */
const groupById = (groups, id) => {
  for (let i = 0; i < groups.length; i++) if (groups[i].id === id) return groups[i];
  return null;
};

/**
 * A group's chase by permanent id, without allocating (per tick)
 *
 * @param {?Object} group
 * @param {String} uid
 * @returns {?Object}
 */
const chaseByUid = (group, uid) => {
  if (!group) return null;
  const { chases } = group.chasePool;
  for (let i = 0; i < chases.length; i++) if (chases[i].uid === uid) return chases[i];
  return null;
};

/**
 * @class Clip
 * @classdesc A chase placed on a timeline, on its group's lane: a start and a length in bars and
 * an offset into the chase (longer than the chase loops it, shorter cuts it). It names its group
 * by id and its chase by permanent id, resolved on read
 */
export class Clip {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Clip';
  }

  /**
   * Creates a clip
   *
   * @param {Object} data
   * @param {Number} data.id unique in its timeline
   * @param {Number} data.group its group's id
   * @param {String} data.chase its chase's permanent id
   * @param {Number} data.start start in bars from the timeline's start
   * @param {Number} data.length length in bars
   * @param {Number} [data.offset=0] where the chase starts from, in bars
   */
  constructor(data = {}) {
    History.created(this);
    this.id = data.id;
    this.groupId = Number(data.group);
    this.chaseUid = String(data.chase);
    this.start = data.start;
    this.length = data.length;
    this.offset = data.offset ?? 0;
  }

  /**
   * Its chase's permanent id
   *
   * @type {String}
   */
  set chaseUid(uid) {
    if (History.on) History.record(this, 'chaseUid');
    this._chaseUid = String(uid);
  }

  get chaseUid() {
    return this._chaseUid;
  }

  /**
   * Start in bars from the timeline's start
   *
   * @type {Number}
   */
  set start(value) {
    if (History.on) History.record(this, 'start');
    this._start = bars(value);
  }

  get start() {
    return this._start;
  }

  /**
   * Length in bars
   *
   * @type {Number}
   */
  set length(value) {
    if (History.on) History.record(this, 'length');
    this._length = bars(value, MIN_CLIP_LENGTH);
  }

  get length() {
    return this._length;
  }

  /**
   * Where its chase starts from, in bars into the chase
   *
   * @type {Number}
   */
  set offset(value) {
    if (History.on) History.record(this, 'offset');
    this._offset = bars(value);
  }

  get offset() {
    return this._offset;
  }

  /**
   * End in bars from the timeline's start
   *
   * @readonly
   * @type {Number}
   */
  get end() {
    return this.start + this.length;
  }

  /**
   * What the show saves
   *
   * @type {Object}
   */
  get showData() {
    return {
      id: this.id,
      group: this.groupId,
      chase: this.chaseUid,
      start: this.start,
      length: this.length,
      offset: this.offset,
    };
  }
}

/**
 * @class TempoPoint
 * @classdesc A point of the timeline's tempo automation: a tempo at a position, the tempo ramping
 * along the line to the next point (two points on one beat: a jump)
 */
export class TempoPoint {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Tempo Point';
  }

  /**
   * Creates a tempo point
   *
   * @param {Object} data
   * @param {Number} data.id unique in its timeline
   * @param {Number} data.at where it starts, in bars (on a beat)
   * @param {Number} data.bpm its tempo (`TEMPO_RANGE`)
   */
  constructor(data = {}) {
    History.created(this);
    this.id = data.id;
    this.at = data.at;
    this.bpm = data.bpm;
  }

  /**
   * Where it is, in bars from the timeline's start (on a beat)
   *
   * @type {Number}
   */
  set at(value) {
    if (History.on) History.record(this, 'at');
    this._at = beats(value);
  }

  get at() {
    return this._at;
  }

  /**
   * Its tempo in BPM (`TEMPO_RANGE`, to a thousandth)
   *
   * @type {Number}
   */
  set bpm(value) {
    if (History.on) History.record(this, 'bpm');
    this._bpm = tempo(value);
  }

  get bpm() {
    return this._bpm;
  }

  /**
   * What the show saves
   *
   * @type {Object}
   */
  get showData() {
    return { at: this.at, bpm: this.bpm };
  }
}

/** How far a lane's chase may stray from the music before it is placed again (Live ms) */
const LOCK_MS = 8;

/** The shortest an audio clip can be, in seconds */
export const MIN_AUDIO_LENGTH = 0.05;
/** An audio clip's gain range, in dB */
export const GAIN_RANGE = [-60, 6];

/** A time in seconds, at least `min` */
const secs = (value, min = 0) => Math.max(min, Number(value) || 0);

/**
 * @class MusicLane
 * @classdesc A lane of the timeline's music, holding audio clips
 */
export class MusicLane {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Music Lane';
  }

  /**
   * Creates a music lane
   *
   * @param {Object} data
   * @param {Number} data.id unique in its timeline
   * @param {String} data.name
   */
  constructor(data = {}) {
    History.created(this);
    this.id = Number(data.id);
    this.name = data.name;
  }

  /**
   * Its name
   *
   * @type {String}
   */
  set name(value) {
    if (History.on) History.record(this, 'name');
    this._name = String(value || '').trim() || 'Music';
  }

  get name() {
    return this._name;
  }

  /**
   * What the show saves
   *
   * @type {Object}
   */
  get showData() {
    return { id: this.id, name: this.name };
  }
}

/**
 * @class AudioClip
 * @classdesc An audio file placed on a music lane: a start, a length and an offset into the file,
 * all in seconds (no time-stretching: the tempo lane moves it along the bars, never its time), a
 * gain, fades, and the song's tempo and first downbeat when known. It names its file by content
 * hash (models/audio/audio.store.js)
 */
export class AudioClip {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Audio Clip';
  }

  /**
   * Creates an audio clip
   *
   * @param {Object} data
   * @param {Number} data.id unique among the timeline's clips (chase clips too)
   * @param {Number} data.lane its music lane's id
   * @param {String} data.file the file's content hash
   * @param {String} data.name the file's name
   * @param {Number} data.duration the file's length, in seconds
   * @param {Number} data.start in seconds from the timeline's start
   * @param {Number} data.length in seconds
   * @param {Number} [data.offset=0] into the file, in seconds
   * @param {Number} [data.gain=0] in dB (`GAIN_RANGE`)
   * @param {Number} [data.fadeIn=0] in seconds
   * @param {Number} [data.fadeOut=0] in seconds
   * @param {?Number} [data.bpm=null] the song's tempo
   * @param {?Number} [data.downbeat=null] the song's first downbeat, in seconds into the file
   * @param {Boolean} [data.tempoConfirmed=false] whether the operator gave or confirmed the tempo
   *   (else it is the file's estimate, or none)
   */
  constructor(data = {}) {
    History.created(this);
    this.id = data.id;
    this.laneId = data.lane;
    this.hash = data.file;
    this.name = data.name;
    this.fileDuration = secs(data.duration);
    this.start = data.start;
    this.length = data.length;
    this.offset = data.offset ?? 0;
    this.gain = data.gain ?? 0;
    this.fadeIn = data.fadeIn ?? 0;
    this.fadeOut = data.fadeOut ?? 0;
    this.bpm = data.bpm ?? null;
    this.downbeat = data.downbeat ?? null;
    this.tempoConfirmed = !!data.tempoConfirmed;
    // Runtime: its file isn't on this device (models/audio/audio.store.js); its file's info
    // (length, peaks) not read yet (a show just opened)
    this.missing = false;
    this.loading = !AudioStore.known(this.hash);
  }

  /**
   * Its music lane's id
   *
   * @type {Number}
   */
  set laneId(value) {
    if (History.on) History.record(this, 'laneId');
    this._laneId = Number(value);
  }

  get laneId() {
    return this._laneId;
  }

  /**
   * Its file's content hash (a located file gives another)
   *
   * @type {String}
   */
  set hash(value) {
    if (History.on) History.record(this, 'hash');
    this._hash = String(value);
  }

  get hash() {
    return this._hash;
  }

  /**
   * Its file's name
   *
   * @type {String}
   */
  set name(value) {
    if (History.on) History.record(this, 'name');
    this._name = String(value || '');
  }

  get name() {
    return this._name;
  }

  /**
   * Start in seconds from the timeline's start
   *
   * @type {Number}
   */
  set start(value) {
    if (History.on) History.record(this, 'start');
    this._start = secs(value);
  }

  get start() {
    return this._start;
  }

  /**
   * Length in seconds
   *
   * @type {Number}
   */
  set length(value) {
    if (History.on) History.record(this, 'length');
    this._length = secs(value, MIN_AUDIO_LENGTH);
  }

  get length() {
    return this._length;
  }

  /**
   * Where it starts in its file, in seconds
   *
   * @type {Number}
   */
  set offset(value) {
    if (History.on) History.record(this, 'offset');
    this._offset = secs(value);
  }

  get offset() {
    return this._offset;
  }

  /**
   * Gain in dB (`GAIN_RANGE`, to a tenth)
   *
   * @type {Number}
   */
  set gain(value) {
    if (History.on) History.record(this, 'gain');
    const db = Math.round((Number(value) || 0) * 10) / 10;
    this._gain = Math.min(GAIN_RANGE[1], Math.max(GAIN_RANGE[0], db));
  }

  get gain() {
    return this._gain;
  }

  /**
   * Fade in, in seconds
   *
   * @type {Number}
   */
  set fadeIn(value) {
    if (History.on) History.record(this, 'fadeIn');
    this._fadeIn = secs(value);
  }

  get fadeIn() {
    return this._fadeIn;
  }

  /**
   * Fade out, in seconds
   *
   * @type {Number}
   */
  set fadeOut(value) {
    if (History.on) History.record(this, 'fadeOut');
    this._fadeOut = secs(value);
  }

  get fadeOut() {
    return this._fadeOut;
  }

  /**
   * The song's tempo, or null
   *
   * @type {?Number}
   */
  set bpm(value) {
    if (History.on) History.record(this, 'bpm');
    if (value === null || value === undefined || value === '') this._bpm = null;
    else this._bpm = tempo(value);
  }

  get bpm() {
    return this._bpm;
  }

  /**
   * The song's first downbeat, in seconds into the file, or null
   *
   * @type {?Number}
   */
  set downbeat(value) {
    if (History.on) History.record(this, 'downbeat');
    this._downbeat = value === null || value === undefined || value === '' ? null : secs(value);
  }

  get downbeat() {
    return this._downbeat;
  }

  /**
   * Whether the operator gave or confirmed the song's tempo (typed it, applied it); else it is the
   * file's estimate (shown with a ?), or none
   *
   * @type {Boolean}
   */
  set tempoConfirmed(value) {
    if (History.on) History.record(this, 'tempoConfirmed');
    this._tempoConfirmed = !!value;
  }

  get tempoConfirmed() {
    return this._tempoConfirmed;
  }

  /**
   * End in seconds from the timeline's start
   *
   * @readonly
   * @type {Number}
   */
  get end() {
    return this.start + this.length;
  }

  /**
   * Its fades as played: each at most what the clip leaves the other
   *
   * @readonly
   * @type {{fadeIn: Number, fadeOut: Number}}
   */
  get fades() {
    const fadeIn = Math.min(this.fadeIn, this.length);
    return { fadeIn, fadeOut: Math.min(this.fadeOut, this.length - fadeIn) };
  }

  /**
   * What the show saves (never the audio)
   *
   * @type {Object}
   */
  get showData() {
    return {
      id: this.id,
      lane: this.laneId,
      file: this.hash,
      name: this.name,
      duration: this.fileDuration,
      start: this.start,
      length: this.length,
      offset: this.offset,
      gain: this.gain,
      fadeIn: this.fadeIn,
      fadeOut: this.fadeOut,
      bpm: this.bpm,
      downbeat: this.downbeat,
      tempoConfirmed: this.tempoConfirmed,
    };
  }
}

/**
 * @class Timeline
 * @classdesc The show arranged ahead of time (one per show): chases placed as clips on their
 * groups' lanes (a lane per group, not saved), played from any position
 */
export default class Timeline {
  /**
   * What an undo step calls this (models/DMX/history.js)
   *
   * @type {String}
   */
  static get historyName() {
    return 'Timeline';
  }

  /**
   * Creates the show's timeline, with no clips and no tempo points
   *
   * @param {Function} groups gives the show's groups (its lanes, in order)
   * @param {Function} [ownBpm] gives the show's own BPM (with no tempo points, and what Stop
   *   gives back)
   */
  constructor(groups, ownBpm = () => Live.bpm) {
    this.groupsOf = groups;
    this.ownBpm = ownBpm;
    this.clips = [];
    // The tempo lane's automation: tempo points in order (by position; on one beat, a jump, the
    // arriving one first)
    this.tempos = [];
    // The music: lanes (at least one) and their audio clips (ids shared with chase clips)
    this.musicLanes = [new MusicLane({ id: 0, name: 'Music 1' })];
    this.audioClips = [];
    // The camera lane: shots, in any order, never overlapping (ids shared with clips)
    this.shots = [];
    // Shows loaded, never saved: what follows the playhead tells a show opened from a jump
    this.loads = 0;
    // Playback state, never saved: the playhead in bars, the Live animation, the last tick's
    // time and each group's lane (the clip and the chase it plays)
    this.position = 0;
    // Where the last Play started (the start marker): Stop puts the playhead back there
    this.from = 0;
    this.animationId = null;
    this.last = 0;
    // When it last ticked (performance.now), to draw the playhead between ticks
    this.tickedAt = 0;
    this.lanes = {};
    // While music plays: the audio clock leads (position from it, Live's time from it), and the
    // frame callback that holds the music with the show's pause
    this.leadsAudio = false;
    this.frameId = null;
  }

  /**
   * The show's groups: one lane each, in order
   *
   * @readonly
   * @type {Array<Object>}
   */
  get groups() {
    return this.groupsOf();
  }

  /**
   * Rebuilds the clips from saved data (none when there is none), stopped
   *
   * @public
   * @param {?Object} data `showData.timeline`
   */
  load(data) {
    this.stop();
    this.clips = ((data && data.clips) || []).map((c, i) => new Clip({ ...c, id: i }));
    // In their saved order, sorted by position (a stable sort keeps a jump's order); a beat
    // keeps its first and last points
    const points = ((data && data.tempos) || []).map((t, i) => new TempoPoint({ ...t, id: i }))
      .sort((a, b) => a.at - b.at);
    this.tempos = points.filter((t, i) => !(points[i - 1] && points[i - 1].at === t.at
      && points[i + 1] && points[i + 1].at === t.at));
    this.tempos.forEach((t, i) => { t.id = i; });
    // Music: a show without any opens with an empty Music 1; clip ids follow the chase clips'
    const music = (data && data.music) || {};
    this.musicLanes = (music.lanes || []).map((l) => new MusicLane(l));
    if (!this.musicLanes.length) this.musicLanes = [new MusicLane({ id: 0, name: 'Music 1' })];
    const lanes = new Set(this.musicLanes.map((l) => l.id));
    this.audioClips = (music.clips || []).filter((c) => lanes.has(Number(c.lane)))
      .map((c, i) => new AudioClip({ ...c, id: this.clips.length + i }));
    const first = this.clips.length + this.audioClips.length;
    this.shots = ((data && data.camera) || [])
      .map((s, i) => new CameraShot({ ...s, id: first + i }));
    this.loads += 1;
  }

  /**
   * The next id for a clip, chase or audio, or a shot (one selection holds them all)
   *
   * @public
   * @returns {Number}
   */
  nextClipId() {
    return Math.max(nextId(this.clips), nextId(this.audioClips), nextId(this.shots));
  }

  /**
   * No clips, nothing playing (a show cleared)
   *
   * @public
   */
  reset() {
    this.load(null);
  }

  /**
   * Whether it plays
   *
   * @readonly
   * @type {Boolean}
   */
  get playing() {
    return this.animationId != null;
  }

  /**
   * The group of a clip, or null when it was deleted
   *
   * @public
   * @param {Clip} clip
   * @returns {?Object}
   */
  groupOf(clip) {
    return groupById(this.groups, clip.groupId);
  }

  /**
   * The chase of a clip, or null when it or its group was deleted
   *
   * @public
   * @param {Clip} clip
   * @returns {?Object}
   */
  chaseOf(clip) {
    return chaseByUid(this.groupOf(clip), clip.chaseUid);
  }

  /**
   * A group's clips that still have their chase, by start
   *
   * @public
   * @param {Number} groupId
   * @returns {Array<Clip>}
   */
  clipsOf(groupId) {
    return this.clips.filter((c) => c.groupId === Number(groupId) && this.chaseOf(c))
      .sort((a, b) => a.start - b.start);
  }

  /**
   * Where its last clip ends, in bars (0 with no clip); the camera's shots don't count
   *
   * @readonly
   * @type {Number}
   */
  get end() {
    let end = 0;
    const { clips, audioClips } = this;
    for (let i = 0; i < clips.length; i++) {
      if (clips[i].end > end && this.chaseOf(clips[i])) end = clips[i].end;
    }
    // Audio clips end where their time falls through the tempo lane
    for (let i = 0; i < audioClips.length; i++) {
      const at = this.positionAt(audioClips[i].end);
      if (at > end) end = at;
    }
    return end;
  }

  /**
   * The clip of a group under a position, without allocating (per tick)
   *
   * @public
   * @param {Number} groupId
   * @param {Number} position in bars
   * @returns {?Clip}
   */
  clipAt(groupId, position) {
    const { clips } = this;
    for (let i = 0; i < clips.length; i++) {
      const clip = clips[i];
      if (clip.groupId === groupId && position >= clip.start && position < clip.end
        && this.chaseOf(clip)) return clip;
    }
    return null;
  }

  /**
   * Puts a clip in, as an undoable change (Undo of a delete, Redo of an add)
   *
   * @public
   * @param {Clip} clip
   */
  insertClip(clip) {
    this.clips.push(clip);
  }

  /**
   * Adds a clip, as an undoable change; it covers nothing (see `clear`)
   *
   * @public
   * @param {Object} data clip data (`Clip`), its id given here
   * @returns {Clip}
   */
  addClip(data) {
    const clip = new Clip({ ...data, id: this.nextClipId() });
    History.change(
      () => reactive(this).deleteClip(clip),
      () => reactive(this).insertClip(clip),
      () => this.clips.push(clip),
      'Add Clip',
    );
    return clip;
  }

  /**
   * Deletes a clip, as an undoable change
   *
   * @public
   * @param {Clip} clip
   */
  deleteClip(clip) {
    const index = this.clips.indexOf(clip);
    if (index < 0) return;
    History.change(
      () => reactive(this).insertClip(clip),
      () => reactive(this).deleteClip(clip),
      () => this.clips.splice(index, 1),
      'Delete Clip',
    );
  }

  /**
   * Clears a stretch of a group's lane: clips inside it are deleted, clips across its edges
   * shortened (their chase kept in place), a clip spanning it split in two. Recorded in the
   * caller's step
   *
   * @public
   * @param {Number} groupId
   * @param {Number} from in bars
   * @param {Number} to in bars
   * @param {?Clip} [except] a clip left alone (the one being placed)
   */
  clear(groupId, from, to, except = null) {
    this.clips.filter((c) => c !== except && c.groupId === Number(groupId)
      && c.start < to && c.end > from).forEach((clip) => {
      const { start, end } = clip;
      if (start >= from && end <= to) {
        this.deleteClip(clip);
      } else if (start < from && end > to) {
        this.addClip({
          group: clip.groupId,
          chase: clip.chaseUid,
          start: to,
          length: end - to,
          offset: clip.offset + (to - start),
        });
        clip.length = from - start;
      } else if (start < from) {
        clip.length = from - start;
      } else {
        clip.start = to;
        clip.offset += to - start;
        clip.length = end - to;
      }
    });
  }

  /**
   * The bars free on a group's lane from a position to the next clip (0 inside a clip,
   * Infinity with none after it)
   *
   * @public
   * @param {Number} groupId
   * @param {Number} start in bars
   * @returns {Number}
   */
  room(groupId, start) {
    let room = Infinity;
    this.clipsOf(groupId).forEach((clip) => {
      if (clip.start <= start && clip.end > start) room = 0;
      else if (clip.start > start) room = Math.min(room, clip.start - start);
    });
    return room;
  }

  /**
   * Places a chase on its group's lane, up to the next clip (as a Sequence item is added); none
   * inside a clip
   *
   * @public
   * @param {Object} group
   * @param {Object} chase one of the group's chases
   * @param {Number} start in bars
   * @param {Number} [length] in bars (one pass of the chase by default)
   * @returns {?Clip}
   */
  place(group, chase, start, length = chase.duration) {
    const from = bars(start);
    const fits = Math.min(bars(length, MIN_CLIP_LENGTH), this.room(group.id, from));
    if (fits < MIN_CLIP_LENGTH) return null;
    return this.addClip({
      group: group.id, chase: chase.uid, start: from, length: fits,
    });
  }

  /**
   * Places a chase on its group's lane, replacing what it covers. Run it in a `History.step`
   *
   * @public
   * @param {Object} group
   * @param {Object} chase one of the group's chases
   * @param {Number} start in bars
   * @param {Number} [length] in bars (one pass of the chase by default)
   * @returns {Clip}
   */
  placeOver(group, chase, start, length = chase.duration) {
    const from = bars(start);
    const to = from + bars(length, MIN_CLIP_LENGTH);
    this.clear(group.id, from, to);
    return this.addClip({
      group: group.id, chase: chase.uid, start: from, length: to - from,
    });
  }

  /**
   * Moves, resizes or re-offsets a clip (the caller keeps it off its neighbours, as a Sequence
   * item: `uk-timeline`'s gestures). Run it in a `History.step`
   *
   * @public
   * @param {Clip} clip
   * @param {{start: ?Number, length: ?Number, offset: ?Number}} to what changes
   */
  // eslint-disable-next-line class-methods-use-this
  setClip(clip, { start = clip.start, length = clip.length, offset = clip.offset }) {
    if (clip.start !== start) clip.start = start;
    if (clip.length !== length) clip.length = length;
    if (clip.offset !== offset) clip.offset = offset;
  }

  /**
   * Gives a clip another chase of its group, same start and length. Run it in a `History.step`
   *
   * @public
   * @param {Clip} clip
   * @param {Object} chase
   */
  // eslint-disable-next-line class-methods-use-this
  setChase(clip, chase) {
    clip.chaseUid = chase.uid;
  }

  /**
   * Places a copy of a clip right after it, replacing what it covers (Ctrl+D). Run it in a
   * `History.step`
   *
   * @public
   * @param {Clip} clip
   * @returns {Clip} the copy
   */
  duplicate(clip) {
    this.clear(clip.groupId, clip.end, clip.end + clip.length);
    return this.addClip({ ...clip.showData, start: clip.end });
  }

  /**
   * What the camera does at a position (models/DMX/camera.shot.model.js). No allocation
   *
   * @public
   * @param {Number} position in bars
   * @param {Object} out filled: from, to, t, fromDrift
   * @returns {Boolean} false with no shots
   */
  cameraAt(position, out) {
    return cameraAt(toRaw(this).shots, position, out);
  }

  /**
   * The stretch a new shot would take at a position: up to 4 bars or the next shot; inside a
   * shot, the rest of it. Null where it, or what it leaves of that shot, is shorter than a beat
   *
   * @public
   * @param {Number} position in bars
   * @returns {?{start: Number, length: Number, inside: ?CameraShot}}
   */
  shotRoom(position) {
    const start = bars(position);
    const inside = this.shots.find((s) => s.start <= start && s.end > start) || null;
    if (inside && start - inside.start < MIN_CLIP_LENGTH) return null;
    const next = Math.min(...this.shots.filter((s) => s.start > start).map((s) => s.start));
    const length = inside ? inside.end - start : Math.min(SHOT_LENGTH, next - start);
    return length < MIN_CLIP_LENGTH ? null : { start, length, inside };
  }

  /**
   * Puts a shot in, as an undoable change (Undo of a delete, Redo of an add)
   *
   * @public
   * @param {CameraShot} shot
   */
  insertShot(shot) {
    this.shots.push(shot);
  }

  /**
   * Adds a shot, as an undoable change; it covers nothing
   *
   * @public
   * @param {Object} data shot data (`CameraShot`), its id given here
   * @returns {CameraShot}
   */
  addShot(data) {
    const shot = new CameraShot({ ...data, id: this.nextClipId() });
    History.change(
      () => reactive(this).deleteShot(shot),
      () => reactive(this).insertShot(shot),
      () => this.shots.push(shot),
      'Add Shot',
    );
    return shot;
  }

  /**
   * Places a view as a shot at a position; inside a shot, that one ends there and the new one
   * takes the rest. Run it in a `History.step`
   *
   * @public
   * @param {Object} view `{ position, target, fov }`
   * @param {Number} position in bars
   * @returns {?CameraShot} null with no room (see `shotRoom`)
   */
  placeShot(view, position) {
    const room = this.shotRoom(position);
    if (!room) return null;
    if (room.inside) room.inside.length = room.start - room.inside.start;
    return this.addShot({ start: room.start, length: room.length, view });
  }

  /**
   * Deletes a shot, as an undoable change
   *
   * @public
   * @param {CameraShot} shot
   */
  deleteShot(shot) {
    const index = this.shots.indexOf(shot);
    if (index < 0) return;
    History.change(
      () => reactive(this).insertShot(shot),
      () => reactive(this).deleteShot(shot),
      () => this.shots.splice(index, 1),
      'Delete Shot',
    );
  }

  /**
   * Places a copy of a shot right after it, replacing what it covers (Ctrl+D). Run it in a
   * `History.step`
   *
   * @public
   * @param {CameraShot} shot
   * @returns {CameraShot} the copy
   */
  duplicateShot(shot) {
    const from = shot.end;
    const to = from + shot.length;
    this.shots.filter((s) => s !== shot && s.start < to && s.end > from).forEach((s) => {
      const { end } = s;
      if (end - to < MIN_CLIP_LENGTH) this.deleteShot(s);
      else {
        s.start = to;
        s.length = end - to;
      }
    });
    return this.addShot({ ...shot.showData, start: from });
  }

  /**
   * The tempo points on a beat (none, one, or a jump's two)
   *
   * @public
   * @param {Number} at in bars
   * @returns {Array<TempoPoint>}
   */
  tempoOn(at) {
    const position = beats(at);
    return this.tempos.filter((t) => t.at === position);
  }

  /**
   * Puts a tempo point in at an index, as an undoable change (Undo of a delete, Redo of an add)
   *
   * @public
   * @param {TempoPoint} point
   * @param {Number} index its place in order
   */
  insertTempo(point, index) {
    this.tempos.splice(index, 0, point);
  }

  /**
   * Adds a tempo point, as an undoable change. On a beat with one point it makes a jump: the new
   * point goes on the side whose line it continues (arriving when its tempo is nearer the point
   * before than that one's is, else leaving). On a beat with two, the leaving one takes the tempo
   *
   * @public
   * @param {{at: Number, bpm: Number}} data
   * @returns {TempoPoint}
   */
  addTempo({ at, bpm }) {
    const there = this.tempoOn(at);
    if (there.length > 1) {
      there[1].bpm = bpm;
      return there[1];
    }
    const point = new TempoPoint({ at, bpm, id: nextId(this.tempos) });
    // After every point at or before its beat, or before the one on it when it arrives there
    let index = 0;
    while (index < this.tempos.length && this.tempos[index].at <= point.at) index += 1;
    if (there.length) {
      const other = there[0];
      const i = this.tempos.indexOf(other);
      const prev = this.tempos[i - 1];
      const next = this.tempos[i + 1];
      const arrives = prev
        ? Math.abs(point.bpm - prev.bpm) < Math.abs(other.bpm - prev.bpm)
        : !!next && Math.abs(point.bpm - next.bpm) > Math.abs(other.bpm - next.bpm);
      if (arrives) index = i;
    }
    History.change(
      () => reactive(this).deleteTempo(point),
      () => reactive(this).insertTempo(point, index),
      () => this.insertTempo(point, index),
      'Add Tempo Point',
    );
    return point;
  }

  /**
   * Deletes a tempo point, as an undoable change
   *
   * @public
   * @param {TempoPoint} point
   */
  deleteTempo(point) {
    const index = this.tempos.indexOf(point);
    if (index < 0) return;
    History.change(
      () => reactive(this).insertTempo(point, index),
      () => reactive(this).deleteTempo(point),
      () => this.tempos.splice(index, 1),
      'Delete Tempo Point',
    );
  }

  /**
   * Where a tempo point may go: between its neighbours (on their beat makes a jump, unless that
   * beat has two already)
   *
   * @public
   * @param {TempoPoint} point
   * @param {Number} at wanted, in bars
   * @returns {Number} in bars, on a beat
   */
  tempoRoom(point, at) {
    const index = this.tempos.indexOf(point);
    const prev = this.tempos[index - 1];
    const next = this.tempos[index + 1];
    let to = beats(at);
    if (prev) {
      const full = this.tempos[index - 2] && this.tempos[index - 2].at === prev.at;
      to = Math.max(to, prev.at + (full ? TEMPO_GRID : 0));
    }
    if (next) {
      const full = this.tempos[index + 2] && this.tempos[index + 2].at === next.at;
      to = Math.min(to, next.at - (full ? TEMPO_GRID : 0));
    }
    return to;
  }

  /**
   * Moves a tempo point (kept between its neighbours) or sets its tempo. Run it in a
   * `History.step`
   *
   * @public
   * @param {TempoPoint} point
   * @param {{at: ?Number, bpm: ?Number}} to what changes
   */
  setTempo(point, { at = point.at, bpm = point.bpm }) {
    const to = this.tempoRoom(point, at);
    if (to !== point.at) point.at = to;
    if (tempo(bpm) !== point.bpm) point.bpm = bpm;
  }

  /**
   * The tempo at a position: along the line between the points around it, the first point's
   * before it, the last one's after it, the leaving point's on a jump; the show's own BPM with no
   * points. No allocation (per tick)
   *
   * @public
   * @param {Number} position in bars
   * @returns {Number} BPM
   */
  bpmAt(position) {
    const { tempos } = this;
    const n = tempos.length;
    if (!n) return this.ownBpm();
    if (position < tempos[0].at) return tempos[0].bpm;
    // The last point at or before the position (a jump's leaving one)
    let i = 0;
    while (i + 1 < n && tempos[i + 1].at <= position + 1e-9) i += 1;
    const a = tempos[i];
    const b = tempos[i + 1];
    if (!b) return a.bpm;
    return a.bpm + ((b.bpm - a.bpm) * (position - a.at)) / (b.at - a.at);
  }

  /**
   * The time from the timeline's start to a position, through the tempo lane: holds and jumps,
   * and ramps (the integral of 240 / bpm along each line); the show's own BPM with no points
   *
   * @public
   * @param {Number} position in bars
   * @returns {Number} seconds
   */
  secondsAt(position) {
    const { tempos } = this;
    const n = tempos.length;
    // A stretch of `length` bars going from `a` to `b` BPM
    const span = (length, a, b) => (Math.abs(b - a) < 1e-9
      ? (length * 240) / a : (240 * length * Math.log(b / a)) / (b - a));
    if (!n) return (position * 240) / this.ownBpm();
    const first = tempos[0];
    if (position <= first.at) return (position * 240) / first.bpm;
    let seconds = (first.at * 240) / first.bpm;
    for (let i = 0; i + 1 < n; i++) {
      const a = tempos[i];
      const b = tempos[i + 1];
      if (b.at > a.at) {
        const end = Math.min(position, b.at);
        const reached = a.bpm + ((b.bpm - a.bpm) * (end - a.at)) / (b.at - a.at);
        seconds += span(end - a.at, a.bpm, reached);
        if (position <= b.at) return seconds;
      }
    }
    const last = tempos[n - 1];
    return seconds + ((position - last.at) * 240) / last.bpm;
  }

  /**
   * The position a time from the timeline's start falls at, through the tempo lane: the inverse
   * of `secondsAt` (holds, jumps and ramps). No allocation (per tick: the audio clock leads)
   *
   * @public
   * @param {Number} seconds
   * @returns {Number} position in bars
   */
  positionAt(seconds) {
    const { tempos } = this;
    const n = tempos.length;
    if (seconds <= 0) return 0;
    if (!n) return (seconds * this.ownBpm()) / 240;
    const first = tempos[0];
    let t = (first.at * 240) / first.bpm;
    if (seconds <= t) return (seconds * first.bpm) / 240;
    for (let i = 0; i + 1 < n; i++) {
      const a = tempos[i];
      const b = tempos[i + 1];
      if (b.at > a.at) {
        const length = b.at - a.at;
        const d = b.bpm - a.bpm;
        const flat = Math.abs(d) < 1e-9;
        const span = flat ? (length * 240) / a.bpm : (240 * length * Math.log(b.bpm / a.bpm)) / d;
        if (seconds <= t + span) {
          const into = seconds - t;
          if (flat) return a.at + (into * a.bpm) / 240;
          // The ramp's time integral inverted: bpm along it is a + d x / length
          return a.at + ((a.bpm * length) / d) * (Math.exp((into * d) / (240 * length)) - 1);
        }
        t += span;
      }
    }
    const last = tempos[n - 1];
    return last.at + ((seconds - t) * last.bpm) / 240;
  }

  /**
   * Whether the tempo lane sets the show's tempo now: it plays and has tempo points
   *
   * @readonly
   * @type {Boolean}
   */
  get drivesTempo() {
    return this.playing && this.tempos.length > 0;
  }

  /**
   * Sets Live's tempo to the lane's at the playhead (the show's own with no points). No
   * allocation (per tick)
   *
   * @private
   */
  followTempo() {
    const bpm = this.bpmAt(this.position);
    if (Live.bpm !== bpm) Live.bpm = bpm;
  }

  /**
   * A music lane by id, or null
   *
   * @public
   * @param {Number} id
   * @returns {?MusicLane}
   */
  musicLane(id) {
    return this.musicLanes.find((l) => l.id === Number(id)) || null;
  }

  /**
   * A music lane's audio clips, by start
   *
   * @public
   * @param {Number} laneId
   * @returns {Array<AudioClip>}
   */
  audioOf(laneId) {
    return this.audioClips.filter((c) => c.laneId === Number(laneId))
      .sort((a, b) => a.start - b.start);
  }

  /**
   * Puts a music lane in at an index, as an undoable change
   *
   * @public
   * @param {MusicLane} lane
   * @param {Number} index
   */
  insertMusicLane(lane, index) {
    this.musicLanes.splice(index, 0, lane);
  }

  /**
   * Adds a music lane after the others ("Music 2", "Music 3"…), as an undoable change
   *
   * @public
   * @returns {MusicLane}
   */
  addMusicLane() {
    const names = new Set(this.musicLanes.map((l) => l.name));
    let n = this.musicLanes.length + 1;
    while (names.has(`Music ${n}`)) n += 1;
    const lane = new MusicLane({ id: nextId(this.musicLanes), name: `Music ${n}` });
    const index = this.musicLanes.length;
    History.change(
      () => reactive(this).deleteMusicLane(lane),
      () => reactive(this).insertMusicLane(lane, index),
      () => this.insertMusicLane(lane, index),
      'Add Music Lane',
    );
    return lane;
  }

  /**
   * Deletes an empty music lane, as an undoable change; the last one stays
   *
   * @public
   * @param {MusicLane} lane
   * @returns {Boolean} whether it went
   */
  deleteMusicLane(lane) {
    const index = this.musicLanes.indexOf(lane);
    if (index < 0 || this.musicLanes.length < 2 || this.audioOf(lane.id).length) return false;
    History.change(
      () => reactive(this).insertMusicLane(lane, index),
      () => reactive(this).deleteMusicLane(lane),
      () => this.musicLanes.splice(index, 1),
      'Delete Music Lane',
    );
    return true;
  }

  /**
   * The seconds free on a music lane from a time to the next clip (0 inside a clip, Infinity with
   * none after it)
   *
   * @public
   * @param {Number} laneId
   * @param {Number} start in seconds
   * @param {?AudioClip} [except] a clip left out (the one moving)
   * @returns {Number}
   */
  audioRoom(laneId, start, except = null) {
    let room = Infinity;
    const left = except && toRaw(except);
    this.audioOf(laneId).forEach((clip) => {
      if (toRaw(clip) === left) return;
      if (clip.start <= start + 1e-9 && clip.end > start + 1e-9) room = 0;
      else if (clip.start > start) room = Math.min(room, clip.start - start);
    });
    return room;
  }

  /**
   * Puts an audio clip in, as an undoable change (Undo of a delete, Redo of an add)
   *
   * @public
   * @param {AudioClip} clip
   */
  insertAudio(clip) {
    this.audioClips.push(clip);
  }

  /**
   * Places a file on a music lane: the whole file, up to the next clip; none inside a clip (its
   * file decoded ahead for playing)
   *
   * @public
   * @param {MusicLane} lane
   * @param {{hash: String, name: String, duration: Number}} file
   * @param {Number} start in seconds
   * @returns {?AudioClip}
   */
  addAudio(lane, file, start) {
    const from = secs(start);
    const length = Math.min(file.duration, this.audioRoom(lane.id, from));
    if (length < MIN_AUDIO_LENGTH) return null;
    const clip = new AudioClip({
      id: this.nextClipId(),
      lane: lane.id,
      file: file.hash,
      name: file.name,
      duration: file.duration,
      start: from,
      length,
      // The file's estimate, until the operator confirms it
      bpm: file.tempo ? file.tempo.bpm : null,
      downbeat: file.tempo ? file.tempo.downbeat : null,
    });
    History.change(
      () => reactive(this).deleteAudio(clip),
      () => reactive(this).insertAudio(clip),
      () => this.audioClips.push(clip),
      'Add Audio Clip',
    );
    // Decoded ahead, so the first Play starts it on time
    AudioEngine.preload([clip.hash]);
    return clip;
  }

  /**
   * Deletes an audio clip, as an undoable change
   *
   * @public
   * @param {AudioClip} clip
   */
  deleteAudio(clip) {
    const index = this.audioClips.indexOf(clip);
    if (index < 0) return;
    History.change(
      () => reactive(this).insertAudio(clip),
      () => reactive(this).deleteAudio(clip),
      () => this.audioClips.splice(index, 1),
      'Delete Audio Clip',
    );
  }

  /**
   * Moves, trims or re-lanes an audio clip (the caller keeps it off its neighbours). Run it in a
   * `History.step`
   *
   * @public
   * @param {AudioClip} clip
   * @param {Object} to what changes: laneId, start, length, offset, gain, fadeIn, fadeOut
   */
  // eslint-disable-next-line class-methods-use-this
  setAudio(clip, to) {
    ['laneId', 'name', 'start', 'length', 'offset', 'gain', 'fadeIn', 'fadeOut', 'bpm', 'downbeat']
      .forEach((key) => {
        if (key in to && clip[key] !== to[key]) clip[key] = to[key];
      });
  }

  /**
   * Places a copy of an audio clip right after it, where its lane has room. Run it in a
   * `History.step`
   *
   * @public
   * @param {AudioClip} clip
   * @returns {?AudioClip} the copy, or null with no room right after it
   */
  duplicateAudio(clip) {
    const room = this.audioRoom(clip.laneId, clip.end);
    if (room < MIN_AUDIO_LENGTH) return null;
    const copy = new AudioClip({
      ...clip.showData, id: this.nextClipId(), start: clip.end, length: Math.min(clip.length, room),
    });
    History.change(
      () => reactive(this).deleteAudio(copy),
      () => reactive(this).insertAudio(copy),
      () => this.audioClips.push(copy),
      'Duplicate Audio Clip',
    );
    return copy;
  }

  /**
   * Reads the audio clips' files (each `loading` until then), marks those not on this device
   * (`missing`), and decodes the others ahead, in the order they play
   *
   * @public
   * @returns {Promise<Array<{hash: String, name: String, duration: Number}>>} the missing files
   */
  async checkAudio() {
    const missing = new Map();
    const clips = [...this.audioClips].sort((a, b) => a.start - b.start);
    // eslint-disable-next-line no-restricted-syntax
    for (const clip of clips) {
      // eslint-disable-next-line no-await-in-loop
      const known = await AudioStore.info(clip.hash);
      clip.missing = !known;
      clip.loading = false;
      if (!known && !missing.has(clip.hash)) {
        missing.set(clip.hash, { hash: clip.hash, name: clip.name, duration: clip.fileDuration });
      }
    }
    AudioEngine.preload([...new Set(clips.filter((c) => !c.missing).map((c) => c.hash))]);
    return [...missing.values()];
  }

  /**
   * Points a file's clips at another one (a missing file located). Recorded in the caller's
   * step, if any
   *
   * @public
   * @param {String} hash the file the clips name
   * @param {{hash: String, name: String}} file the one they play now
   */
  relinkAudio(hash, file) {
    this.audioClips.filter((c) => c.hash === hash).forEach((clip) => {
      clip.hash = file.hash;
      clip.name = file.name;
      clip.missing = false;
      clip.loading = false;
    });
    AudioEngine.preload([file.hash]);
  }

  /**
   * A time snapped to the nearest beat through the tempo lane
   *
   * @public
   * @param {Number} time in seconds
   * @returns {Number} in seconds
   */
  snapSeconds(time) {
    return this.secondsAt(Math.max(0, Math.round(this.positionAt(time) / TEMPO_GRID) * TEMPO_GRID));
  }

  /**
   * Sets the tempo from a bar on: a point there (the leaving one of a jump when the tempo before
   * differs, or the bar's own). Run it in a `History.step`
   *
   * @private
   * @param {Number} at in bars
   * @param {Number} bpm
   */
  tempoFrom(at, bpm) {
    const there = this.tempoOn(at);
    if (there.length > 1) {
      there[1].bpm = bpm;
      return;
    }
    if (there.length === 1) {
      if (there[0].bpm === tempo(bpm)) return;
      const index = this.tempos.indexOf(there[0]) + 1;
      const point = new TempoPoint({ at, bpm, id: nextId(this.tempos) });
      History.change(
        () => reactive(this).deleteTempo(point),
        () => reactive(this).insertTempo(point, index),
        () => this.insertTempo(point, index),
        'Add Tempo Point',
      );
      return;
    }
    // No point there: the tempo there already holds when it is the one asked for and no ramp
    // runs through; else a point keeps what comes before, and the tempo changes on it
    const before = this.bpmAt(at - 1e-6);
    const next = this.tempos.find((t) => t.at > at);
    const ramping = !!next && Math.abs(next.bpm - before) > 1e-6;
    if (Math.abs(before - bpm) <= 1e-6 && !ramping) return;
    this.addTempo({ at, bpm: before });
    this.tempoFrom(at, bpm);
  }

  /**
   * Puts a tempo point on a beat, arriving there (before the points on it) or leaving it (after
   * them), as an undoable change. Run it in a `History.step`
   *
   * @private
   * @param {Number} at in bars, on a beat
   * @param {Number} bpm
   * @param {String} side 'arrive' or 'leave'
   * @returns {TempoPoint}
   */
  placeTempo(at, bpm, side) {
    const point = new TempoPoint({ at, bpm, id: nextId(this.tempos) });
    let index = 0;
    const before = side === 'arrive' ? (t) => t.at < point.at : (t) => t.at <= point.at;
    while (index < this.tempos.length && before(this.tempos[index])) index += 1;
    History.change(
      () => reactive(this).deleteTempo(point),
      () => reactive(this).insertTempo(point, index),
      () => this.insertTempo(point, index),
      'Add Tempo Point',
    );
    return point;
  }

  /**
   * A song's tempo from its clip: the tempo lane follows the song while it plays (its BPM from the
   * bar nearest its first downbeat to the bar it ends in, the points between them gone), then
   * goes back to what was there after it; the clip moved so the downbeat falls on that bar. Run
   * it in a `History.step`
   *
   * @public
   * @param {AudioClip} clip
   * @param {Number} bpm
   * @param {Number} downbeat in seconds into the file
   */
  setSongTempo(clip, bpm, downbeat) {
    const into = secs(downbeat) - clip.offset;
    // The bar nearest the downbeat, never before the timeline's start
    const first = Math.ceil(this.positionAt(into) - 1e-9);
    const bar = Math.max(first, Math.round(this.positionAt(clip.start + into)));
    const song = tempo(bpm);
    // The bar the song ends in, at its tempo; what plays after it, as it is now
    const endBar = bar + Math.max(1, Math.ceil(((clip.length - into) * song) / 240 - 1e-9));
    const after = this.bpmAt(endBar);
    const later = this.tempos.some((t) => t.at > endBar);
    clip.bpm = bpm;
    clip.downbeat = downbeat;
    clip.tempoConfirmed = true;
    this.tempos.filter((t) => t.at > bar && t.at < endBar).forEach((t) => this.deleteTempo(t));
    this.tempoFrom(bar, song);
    // Its end: arriving at the song's tempo, leaving at what was there
    const there = this.tempoOn(endBar);
    if (!there.length) {
      // Back to what was there: a jump, or one point holding the song's tempo up to the points
      // after it when it is the same
      if (Math.abs(after - song) > 1e-6) {
        this.placeTempo(endBar, song, 'arrive');
        this.placeTempo(endBar, after, 'leave');
      } else if (later) this.placeTempo(endBar, song, 'arrive');
    } else if (there.length === 1) {
      if (there[0].bpm !== song) this.placeTempo(endBar, song, 'arrive');
    } else {
      there[0].bpm = song;
    }
    const start = Math.max(0, this.secondsAt(bar) - into);
    if (this.audioRoom(clip.laneId, start, clip) >= clip.length || start === clip.start) {
      clip.start = start;
    }
  }

  /**
   * Where a clip's chase is at a position, in ms into the chase
   *
   * @private
   * @param {Clip} clip
   * @param {Object} chase
   * @returns {Number}
   */
  chaseTime(clip, chase) {
    const into = (this.position - clip.start + clip.offset) % chase.duration;
    return into * Live.barDuration;
  }

  /**
   * Plays, from the playhead (from the start when it is at the end), which becomes the start
   * marker; plays the show clock if it doesn't play
   *
   * @public
   */
  play() {
    if (this.playing) return;
    const raw = toRaw(this);
    if (raw.position >= raw.end) raw.position = 0;
    raw.from = raw.position;
    if (Live.state !== LIVE_STATES.PLAYING) Live.state = LIVE_STATES.PLAYING;
    raw.lanes = {};
    // With music, the audio clock leads: the music starts from the playhead, Live counts from it
    if (raw.audioClips.some((c) => !c.missing)) {
      raw.leadsAudio = true;
      AudioEngine.start(raw.audioClips, raw.secondsAt(raw.position));
      Live.useClock(AudioEngine.clockMs);
      raw.frameId = Live.onFrame(() => AudioEngine.hold(Live.state !== LIVE_STATES.PLAYING));
    }
    raw.last = Live.time;
    raw.tickedAt = performance.now();
    this.animationId = Live.add(raw.tick.bind(raw), 0);
    raw.followTempo();
    raw.playLanes(true);
  }

  /**
   * Stops: its clips' chases stop, the show gets its own BPM back and the playhead goes back to
   * where Play started it (the start marker); stopped already, to the start
   *
   * @public
   */
  stop() {
    const raw = toRaw(this);
    const back = raw.animationId != null ? raw.from : 0;
    if (raw.animationId != null) {
      Live.remove(raw.animationId);
      this.animationId = null;
      Object.values(raw.lanes).forEach((lane) => raw.stopLane(lane));
      raw.lanes = {};
      Live.bpm = raw.ownBpm();
    }
    if (raw.leadsAudio) {
      raw.leadsAudio = false;
      AudioEngine.stop();
      AudioEngine.hold(false);
      Live.offFrame(raw.frameId);
      raw.frameId = null;
      Live.useClock(null);
    }
    this.position = back;
    raw.from = back;
  }

  /**
   * Plays when it doesn't play, else stops (its control target, its transport)
   *
   * @public
   */
  toggle() {
    if (this.playing) this.stop();
    else this.play();
  }

  /**
   * Moves the playhead; while it plays, each lane plays the clip under it from there at once
   *
   * @public
   * @param {Number} position in bars
   */
  seek(position) {
    const raw = toRaw(this);
    raw.position = Math.max(0, Number(position) || 0);
    if (raw.playing) {
      // The playhead is there now, at the tempo there, and so is the music
      if (raw.leadsAudio) AudioEngine.start(raw.audioClips, raw.secondsAt(raw.position));
      raw.tickedAt = performance.now();
      raw.last = Live.time;
      raw.followTempo();
      raw.playLanes(true);
    }
  }

  /**
   * Where the playhead is at this moment, for drawing it each frame: with music playing, where
   * the music heard is now, else run on from the last tick (ticks aren't in step with frames);
   * stopped or paused, its position. No allocation
   *
   * @public
   * @returns {Number} in bars
   */
  positionNow() {
    const raw = toRaw(this);
    if (raw.leadsAudio && Live.state === LIVE_STATES.PLAYING) {
      return raw.positionAt(AudioEngine.heardNow());
    }
    if (raw.animationId != null && Live.state === LIVE_STATES.PLAYING) {
      // On from the last tick (at most two ticks' worth, should they stall)
      const since = Math.min(MAX_AHEAD, performance.now() - raw.tickedAt);
      return Math.min(raw.end, raw.position + (since * Live.bpm) / BAR_BEATS_MS);
    }
    return raw.position;
  }

  /**
   * One tick: the playhead moves on at the tempo, which follows the tempo lane, each lane
   * follows it, and the timeline stops at the end of its last clip. No allocation
   *
   * @private
   * @param {Number} time Live time in ms
   */
  tick(time) {
    const dt = time - this.last;
    this.last = time;
    this.tickedAt = performance.now();
    if (this.leadsAudio) {
      // The music leads: the playhead is where the music heard now is
      this.position = this.positionAt(AudioEngine.heard());
      this.followTempo();
      AudioEngine.update();
      this.lockLanes();
    } else if (dt > 0) {
      // Live time goes back to 0 when the show clock stops: count nothing
      const from = this.position;
      this.position += dt / Live.barDuration;
      // A tempo point crossed in this tick: the time after it runs at the tempo there, so a
      // jump lands on its beat
      const point = this.nextTempo(from, this.position);
      if (point) {
        this.position = point.at + ((this.position - point.at) * this.bpmAt(point.at)) / Live.bpm;
      }
      this.followTempo();
    }
    if (this.position >= this.end) {
      reactive(this).stop();
      return;
    }
    this.playLanes(false);
  }

  /**
   * While the music leads: each lane's chase placed again where the music says it is when it
   * strays past `LOCK_MS` (the press's lead and the speakers' latency, a loop's restart on a
   * tick). No allocation (per tick)
   *
   * @private
   */
  lockLanes() {
    const { groups } = this;
    for (let i = 0; i < groups.length; i++) {
      const lane = this.lanes[groups[i].id];
      const chase = lane && lane.chase;
      if (chase && chase.state && lane.clip) {
        const expected = this.chaseTime(lane.clip, chase);
        const length = chase.durationMSec;
        let diff = chase.elapsed - expected;
        if (diff > length / 2) diff -= length;
        if (diff < -length / 2) diff += length;
        if (Math.abs(diff) > LOCK_MS) chase.seek(expected, this.last);
      }
    }
  }

  /**
   * The first tempo point after a position and up to another, or null. No allocation (per tick)
   *
   * @private
   * @param {Number} from in bars (excluded)
   * @param {Number} to in bars (included)
   * @returns {?TempoPoint}
   */
  nextTempo(from, to) {
    const { tempos } = this;
    for (let i = 0; i < tempos.length; i++) {
      if (tempos[i].at > from) return tempos[i].at <= to ? tempos[i] : null;
    }
    return null;
  }

  /**
   * Plays, on each group's lane, the clip under the playhead: a new clip starts its chase there
   * (the same chase goes on from there), no clip stops the lane's chase. A chase stopped by hand
   * stays stopped until the clip changes or the playhead moves
   *
   * @private
   * @param {Boolean} jump the playhead moved (or playing starts): every lane is placed again
   */
  playLanes(jump) {
    const { groups } = this;
    for (let i = 0; i < groups.length; i++) {
      const group = groups[i];
      let lane = this.lanes[group.id];
      if (!lane) {
        lane = { clip: null, chase: null };
        this.lanes[group.id] = lane;
      }
      const clip = this.clipAt(group.id, this.position);
      if (clip !== lane.clip || jump) {
        const chase = clip ? this.chaseOf(clip) : null;
        if (chase && chase === lane.chase && chase.state) {
          // The same chase goes on: placed, no gap
          toRaw(chase).looping = clip.length > chase.duration;
          chase.seek(this.chaseTime(clip, chase), this.last);
        } else {
          this.stopLane(lane);
          if (chase) {
            const at = this.chaseTime(clip, chase);
            const loop = clip.length > chase.duration;
            if (chase.state) reactive(chase).cue(false);
            reactive(chase).cue(true, undefined, Claims.press(), { at, loop, time: this.last });
          }
        }
        lane.clip = clip;
        lane.chase = chase;
      }
    }
  }

  /**
   * Stops the chase a lane started, if it still plays
   *
   * @private
   * @param {{clip: ?Clip, chase: ?Object}} lane
   */
  // eslint-disable-next-line class-methods-use-this
  stopLane(lane) {
    if (lane.chase && lane.chase.state) reactive(lane.chase).cue(false);
    lane.chase = null;
    lane.clip = null;
  }

  /**
   * What the show saves (clips whose group or chase is gone are left out)
   *
   * @type {Object}
   */
  get showData() {
    return {
      clips: this.clips.filter((c) => this.chaseOf(c)).map((c) => c.showData),
      tempos: this.tempos.map((t) => t.showData),
      camera: this.shots.map((s) => s.showData),
      music: {
        lanes: this.musicLanes.map((l) => l.showData),
        clips: this.audioClips.filter((c) => this.musicLanes.some((l) => l.id === c.laneId))
          .map((c) => c.showData),
      },
    };
  }
}
