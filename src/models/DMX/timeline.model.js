import History from './history';
import Live, { LIVE_STATES } from './live.model';
import Claims from './claims';
import { reactive, toRaw } from '../utils/reactivity';

/** The finest step a clip's start, length and offset snap to, in bars (a sixteenth) */
const GRID = 1 / 16;

/** The shortest a clip can be, in bars (a beat) */
export const MIN_CLIP_LENGTH = 1 / 4;

/** A position in bars on the grid, at least `min` */
const bars = (value, min = 0) => Math.max(min, Math.round((Number(value) || 0) / GRID) * GRID);

/** The step a tempo point snaps to, in bars (a beat) */
const TEMPO_GRID = 1 / 4;

/** The tempo a tempo point can set, in BPM */
export const TEMPO_RANGE = [20, 300];

/** A tempo point's position in bars, on a beat */
const beats = (value) => Math.max(0, Math.round((Number(value) || 0) / TEMPO_GRID) * TEMPO_GRID);

/** A tempo in range, to a tenth of a BPM */
const tempo = (value) => {
  const bpm = Math.round((Number(value) || TEMPO_RANGE[0]) * 10) / 10;
  return Math.min(TEMPO_RANGE[1], Math.max(TEMPO_RANGE[0], bpm));
};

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
   * Its tempo in BPM (`TEMPO_RANGE`, to a tenth)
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
    // Playback state, never saved: the playhead in bars, the Live animation, the last tick's
    // time and each group's lane (the clip and the chase it plays)
    this.position = 0;
    this.animationId = null;
    this.last = 0;
    this.lanes = {};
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
   * Where its last clip ends, in bars (0 with no clip)
   *
   * @readonly
   * @type {Number}
   */
  get end() {
    let end = 0;
    const { clips } = this;
    for (let i = 0; i < clips.length; i++) {
      if (clips[i].end > end && this.chaseOf(clips[i])) end = clips[i].end;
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
    const clip = new Clip({ ...data, id: nextId(this.clips) });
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
   * Plays, from the playhead (from the start when it is at the end); plays the show clock if it
   * doesn't play
   *
   * @public
   */
  play() {
    if (this.playing) return;
    const raw = toRaw(this);
    if (raw.position >= raw.end) raw.position = 0;
    if (Live.state !== LIVE_STATES.PLAYING) Live.state = LIVE_STATES.PLAYING;
    raw.last = Live.time;
    raw.lanes = {};
    this.animationId = Live.add(raw.tick.bind(raw), 0);
    raw.followTempo();
    raw.playLanes(true);
  }

  /**
   * Stops: its clips' chases stop, the show gets its own BPM back and the playhead goes back to
   * the start
   *
   * @public
   */
  stop() {
    const raw = toRaw(this);
    if (raw.animationId != null) {
      Live.remove(raw.animationId);
      this.animationId = null;
      Object.values(raw.lanes).forEach((lane) => raw.stopLane(lane));
      raw.lanes = {};
      Live.bpm = raw.ownBpm();
    }
    this.position = 0;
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
      // The playhead is there now, at the tempo there
      raw.last = Live.time;
      raw.followTempo();
      raw.playLanes(true);
    }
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
    // Live time goes back to 0 when the show clock stops: count nothing
    if (dt > 0) {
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
    };
  }
}
