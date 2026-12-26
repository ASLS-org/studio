/**
 * Plays the timeline's music: decoded files in a cache with a memory budget, each clip a source
 * through a gain (its gain and fades) started on the audio clock, scheduled a little ahead of
 * where the music is. Its clock is the one the timeline and Live follow while music plays. Never
 * saved, never reactive
 *
 * @module models/audio/audio.engine
 */
import AudioStore from './audio.store';

/** Decoded samples kept at most (bytes): about 27 minutes of stereo at 48 kHz */
const BUDGET = 600 * 1024 * 1024;
/** How far ahead clips are scheduled and decoded (seconds) */
const LOOKAHEAD = 30;
/** How often the lookahead is checked (seconds of real time) */
const CHECK_EVERY = 0.25;
/** Lead given to sources started from a press or a jump, so they start on time (seconds) */
export const START_LEAD = 0.05;

/** Where the output delay is kept on this device (ms), and its range */
const OUTPUT_DELAY_KEY = 'asls.audio.outputDelay';
export const OUTPUT_DELAY_RANGE = [0, 500];

/** A gain in dB as a factor */
const factorOf = (db) => 10 ** (db / 20);

/** The bytes an AudioBuffer holds */
const sizeOf = (buffer) => buffer.length * buffer.numberOfChannels * 4;

class AudioEngine {
  constructor() {
    this.context = null;
    // Decoded files by hash, the last time each was wanted, and decodes under way
    this.buffers = new Map();
    this.used = new Map();
    this.decoding = new Map();
    // What plays: clip id → { source, gain }
    this.playing = new Map();
    // The clock mapping: timeline time `s0` (seconds) was at audio time `t0`
    this.s0 = 0;
    this.t0 = 0;
    this.clips = [];
    this.lastCheck = -Infinity;
    this.running = false;
    this.clockMs = () => (this.context ? this.context.currentTime * 1000 : 0);
    // The audio clock last seen moving, and when (performance.now), for heardNow
    this.clockAt = 0;
    this.clockSeen = 0;
    // What the speakers lag beyond what the browser reports (s), kept on this device
    let stored = 0;
    try {
      stored = Number(localStorage.getItem(OUTPUT_DELAY_KEY)) || 0;
    } catch (err) {
      stored = 0;
    }
    this.extraDelay = Math.max(0, Math.min(OUTPUT_DELAY_RANGE[1], stored)) / 1000;
  }

  /**
   * The delay the speakers add beyond what the browser reports, in ms (Bluetooth headphones and
   * some interfaces report less than they add): the playhead and the lights follow the music
   * that much later. Kept on this device, never in the show
   *
   * @type {Number}
   */
  set outputDelay(ms) {
    const [low, high] = OUTPUT_DELAY_RANGE;
    const value = Math.round(Math.max(low, Math.min(high, Number(ms) || 0)));
    this.extraDelay = value / 1000;
    try {
      localStorage.setItem(OUTPUT_DELAY_KEY, String(value));
    } catch (err) {
      // Storage blocked: it lasts until reload
    }
  }

  get outputDelay() {
    return Math.round(this.extraDelay * 1000);
  }

  /**
   * What the browser reports the speakers lag behind the audio clock (ms; 0 before any music
   * played)
   *
   * @readonly
   * @type {Number}
   */
  get reportedDelay() {
    const c = this.context;
    if (!c) return 0;
    return Math.round((c.outputLatency || c.baseLatency || 0) * 1000);
  }

  /**
   * The audio context, made on first use (from a press: browsers start audio on a gesture)
   *
   * @public
   * @returns {AudioContext}
   */
  ensureContext() {
    if (!this.context) this.context = new AudioContext({ latencyHint: 'interactive' });
    if (this.context.state === 'suspended') this.context.resume();
    return this.context;
  }

  /**
   * What the speakers lag behind the audio clock (seconds): what the browser reports, plus the
   * output delay
   *
   * @readonly
   * @type {Number}
   */
  get latency() {
    const c = this.context;
    if (!c) return this.extraDelay;
    return (c.outputLatency || c.baseLatency || 0) + this.extraDelay;
  }

  /**
   * Where the music heard now is on the timeline (seconds), from the audio clock
   *
   * @public
   * @returns {Number}
   */
  heard() {
    if (!this.context) return this.s0;
    return this.s0 + Math.max(0, this.context.currentTime - this.latency - this.t0);
  }

  /**
   * Where the music heard is now, for drawing (seconds): as `heard`, run on with real time
   * since the audio clock last moved (it moves in blocks of a few ms), at most 30 ms. No
   * allocation
   *
   * @public
   * @returns {Number}
   */
  heardNow() {
    const c = this.context;
    if (!c) return this.s0;
    const time = c.currentTime;
    const now = performance.now();
    if (time !== this.clockAt) {
      this.clockAt = time;
      this.clockSeen = now;
    }
    const ahead = c.state === 'running' ? Math.min(0.03, (now - this.clockSeen) / 1000) : 0;
    return this.s0 + Math.max(0, time + ahead - this.latency - this.t0);
  }

  /**
   * A decoded file, from the cache or decoded now (then kept, the least used ones dropped past
   * the budget); null when it isn't on this device
   *
   * @public
   * @param {String} hash
   * @returns {Promise<?AudioBuffer>}
   */
  load(hash) {
    this.used.set(hash, performance.now());
    if (this.buffers.has(hash)) return Promise.resolve(this.buffers.get(hash));
    if (this.decoding.has(hash)) return this.decoding.get(hash);
    const decoding = AudioStore.bytes(hash).then(async (bytes) => {
      if (!bytes) return null;
      const rate = this.context ? this.context.sampleRate : 48000;
      const buffer = await new OfflineAudioContext(1, 1, rate).decodeAudioData(bytes.slice(0));
      this.buffers.set(hash, buffer);
      this.trim();
      return buffer;
    }).finally(() => this.decoding.delete(hash));
    this.decoding.set(hash, decoding);
    return decoding;
  }

  /**
   * Drops the least recently wanted files past the budget (never one playing)
   *
   * @private
   */
  trim() {
    let total = 0;
    this.buffers.forEach((b) => { total += sizeOf(b); });
    if (total <= BUDGET) return;
    const busy = new Set([...this.playing.values()].map((p) => p.hash));
    [...this.used.entries()].sort((a, b) => a[1] - b[1]).forEach(([hash]) => {
      if (total <= BUDGET || busy.has(hash) || !this.buffers.has(hash)) return;
      total -= sizeOf(this.buffers.get(hash));
      this.buffers.delete(hash);
    });
  }

  /**
   * Decodes files ahead of need, in order, while the budget holds (a show just opened)
   *
   * @public
   * @param {Array<String>} hashes
   * @returns {Promise<void>}
   */
  async preload(hashes) {
    let total = 0;
    this.buffers.forEach((b) => { total += sizeOf(b); });
    for (let i = 0; i < hashes.length && total < BUDGET; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const buffer = await this.load(hashes[i]).catch(() => null);
      if (buffer) total += sizeOf(buffer);
    }
  }

  /**
   * Starts the music from a time on the timeline: what is under it plays from there, what comes
   * within the lookahead is scheduled; the clock mapping is set (a press, a jump)
   *
   * @public
   * @param {Array<Object>} clips the timeline's audio clips ({ id, hash, start, length, offset,
   *   gain, fades, missing })
   * @param {Number} from timeline time in seconds
   */
  start(clips, from) {
    const context = this.ensureContext();
    this.stopAll();
    this.clips = clips;
    this.s0 = from;
    this.t0 = context.currentTime + START_LEAD;
    this.running = true;
    this.lastCheck = -Infinity;
    this.update();
  }

  /**
   * Schedules what comes within the lookahead and decodes ahead, at most every `CHECK_EVERY`
   * (called each tick while music plays)
   *
   * @public
   */
  update() {
    if (!this.running || !this.context) return;
    const now = this.context.currentTime;
    if (now - this.lastCheck < CHECK_EVERY) return;
    this.lastCheck = now;
    const at = this.s0 + Math.max(0, now - this.t0);
    this.clips.forEach((clip) => {
      if (clip.missing || this.playing.has(clip.id)) return;
      if (clip.start + clip.length <= at || clip.start > at + LOOKAHEAD) return;
      if (this.buffers.has(clip.hash)) this.play(clip);
      else this.load(clip.hash).catch(() => null);
    });
  }

  /**
   * Plays a clip on the audio clock, from where the music is in it, with its gain and fades
   *
   * @private
   * @param {Object} clip
   */
  play(clip) {
    const { context } = this;
    const buffer = this.buffers.get(clip.hash);
    // Audio time of the clip's start on the timeline, and how far into it we are
    const startsAt = this.t0 + (clip.start - this.s0);
    const into = Math.max(0, context.currentTime + START_LEAD - startsAt);
    if (into >= clip.length) return;
    const when = startsAt + into;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    source.connect(gain).connect(context.destination);
    this.envelope(gain.gain, clip, into, when);
    source.start(when, clip.offset + into, clip.length - into);
    source.onended = () => {
      const p = this.playing.get(clip.id);
      if (p && p.source === source) this.playing.delete(clip.id);
      gain.disconnect();
    };
    this.playing.set(clip.id, { source, gain, hash: clip.hash });
    this.used.set(clip.hash, performance.now());
  }

  /**
   * A clip's gain over time from a point in it: its gain, its fade in and fade out as lines
   *
   * @private
   * @param {AudioParam} param
   * @param {Object} clip
   * @param {Number} into seconds into the clip where it starts
   * @param {Number} when audio time it starts at
   */
  // eslint-disable-next-line class-methods-use-this
  envelope(param, clip, into, when) {
    const level = factorOf(clip.gain);
    const { fadeIn, fadeOut } = clip.fades;
    const outFrom = clip.length - fadeOut;
    const at = (t) => {
      if (t < fadeIn) return level * (t / fadeIn);
      if (t > outFrom && fadeOut > 0) return level * Math.max(0, (clip.length - t) / fadeOut);
      return level;
    };
    param.setValueAtTime(at(into), when);
    if (into < fadeIn) param.linearRampToValueAtTime(level, when + (fadeIn - into));
    if (fadeOut > 0) {
      if (into < outFrom) param.setValueAtTime(level, when + (outFrom - into));
      param.linearRampToValueAtTime(0, when + (clip.length - into));
    }
  }

  /**
   * Stops every clip (a jump, Stop); the mapping stays until the next start
   *
   * @public
   */
  stopAll() {
    this.playing.forEach(({ source }) => {
      try { source.stop(); } catch (err) { /* not started yet or already ended */ }
    });
    this.playing.clear();
  }

  /**
   * Stops the music (the timeline stopped)
   *
   * @public
   */
  stop() {
    this.running = false;
    this.stopAll();
  }

  /**
   * Pauses or resumes the audio clock with the show's (the music holds where it is)
   *
   * @public
   * @param {Boolean} paused
   */
  hold(paused) {
    if (!this.context) return;
    if (paused && this.context.state === 'running') this.context.suspend();
    if (!paused && this.context.state === 'suspended') this.context.resume();
  }
}

export default new AudioEngine();
