<template>
  <uk-flex class="timeline_audio">
    <!-- The clip: its name, its file, gain and fades; Locate… when its file is missing -->
    <uk-widget :header="{ title: 'Audio Clip' }">
      <uk-flex
        :gap="8"
        col
        class="timeline_audio_settings wide"
      >
        <uk-txt-input
          :model-value="clip.name"
          label="Name"
          @update:model-value="(name) => edit('Rename Audio Clip', { name })"
        />
        <uk-flex :gap="8">
          <uk-txt-input
            :model-value="clock(clip.length)"
            label="Length"
            readonly
          />
          <uk-txt-input
            :model-value="fileText"
            label="File"
            readonly
          />
        </uk-flex>
        <uk-flex :gap="8">
          <uk-num-input
            :model-value="clip.gain"
            label="Gain (dB)"
            :min="GAIN_RANGE[0]"
            :max="GAIN_RANGE[1]"
            :precision="1"
            @update:model-value="(gain) => edit('Audio Clip Gain', { gain })"
          />
          <uk-num-input
            :model-value="clip.fadeIn"
            label="Fade in (s)"
            :max="clip.length - clip.fadeOut"
            :precision="1"
            @update:model-value="(fadeIn) => edit('Fade Audio Clip', { fadeIn })"
          />
          <uk-num-input
            :model-value="clip.fadeOut"
            label="Fade out (s)"
            :max="clip.length - clip.fadeIn"
            :precision="1"
            @update:model-value="(fadeOut) => edit('Fade Audio Clip', { fadeOut })"
          />
        </uk-flex>
        <uk-button
          v-if="clip.missing"
          icon="folder"
          label="Locate…"
          :title="`Find ${clip.name} on this device: its clips play it again`"
          @click="$refs.locateFile.click()"
        />
      </uk-flex>
    </uk-widget>
    <!-- The song's tempo and first downbeat: the file's estimate until typed or applied; Apply
         puts it on the tempo lane -->
    <uk-widget :header="{ title: 'Song Tempo' }">
      <uk-flex
        :gap="8"
        col
        class="timeline_audio_settings"
      >
        <uk-flex :gap="8">
          <uk-num-input
            :model-value="draggingBpm ?? clip.bpm"
            label="BPM"
            placeholder="--"
            :min="TEMPO_RANGE[0]"
            :max="TEMPO_RANGE[1]"
            :precision="3"
            @update:model-value="(bpm) => setTempo({ bpm })"
          />
          <uk-num-input
            :model-value="clip.downbeat"
            label="Downbeat (s)"
            placeholder="--"
            :max="clip.fileDuration"
            :precision="3"
            @update:model-value="(downbeat) => setTempo({ downbeat })"
          />
        </uk-flex>
        <uk-flex :gap="8">
          <uk-button
            label="÷2"
            :disabled="!clip.bpm"
            title="Half the tempo (a beat is two of these)"
            @click="setTempo({ bpm: clip.bpm / 2 })"
          />
          <uk-button
            label="×2"
            :disabled="!clip.bpm"
            title="Double the tempo"
            @click="setTempo({ bpm: clip.bpm * 2 })"
          />
        </uk-flex>
        <p class="timeline_audio_note">
          {{ tempoNote }}
        </p>
        <uk-flex :gap="8">
          <uk-button
            label="Apply"
            :disabled="!canApply"
            title="The tempo lane follows the song while it plays (its BPM from the bar nearest the
              downbeat to its end), and the clip moves so its downbeat falls on that bar"
            @click="apply"
          />
          <uk-button
            :label="detecting ? 'Estimating…' : 'Estimate'"
            :disabled="clip.missing || detecting"
            title="The tempo estimated from the file (worked out again when it has none)"
            @click="restore"
          />
        </uk-flex>
      </uk-flex>
    </uk-widget>
    <!-- The file: the part the clip plays lit, the song's bars (numbered from the downbeat's 1)
         and beats, the downbeat's flag and the playhead; Ctrl+wheel zooms, the wheel scrolls, a
         double-click shows it all, a press on the ruler moves the playhead -->
    <uk-widget
      class="timeline_audio_file"
      :header="{ title: 'Waveform' }"
    >
      <div
        ref="file"
        class="timeline_audio_view"
        :class="{ loading: !info && !clip.missing }"
        title="Ctrl+wheel (or pinch) zooms, the wheel scrolls, a double-click shows the whole file"
        @wheel.prevent="onWheel"
        @dblclick="win = null"
      >
        <svg
          class="timeline_audio_svg"
          :viewBox="`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect
            class="timeline_audio_played"
            :x="view.from"
            :width="view.to - view.from"
            y="0"
            :height="VIEW_HEIGHT"
          />
          <path
            class="timeline_audio_wave"
            :d="view.wave"
          />
        </svg>
        <span
          v-if="!info"
          class="timeline_audio_status"
        >{{ clip.missing ? 'Missing' : 'Loading…' }}</span>
        <!-- Before and after the part played: dimmed -->
        <div
          class="timeline_audio_unplayed"
          :style="{ left: 0, width: `${(view.from / VIEW_WIDTH) * 100}%` }"
        />
        <div
          class="timeline_audio_unplayed"
          :style="{ right: 0, width: `${(1 - view.to / VIEW_WIDTH) * 100}%` }"
        />
        <!-- The ruler: the bars' numbers; a press moves the playhead there -->
        <div
          class="timeline_audio_ruler"
          title="Press to move the playhead here"
          @mousedown.stop="seekAt"
          @dblclick.stop
        />
        <!-- The song's bars and beats on whole pixels, each dragged onto its hit to set the
             tempo (the downbeat stays) -->
        <span
          v-for="line in view.lines"
          :key="line.k"
          class="timeline_audio_line"
          :class="line.bar ? 'bar' : 'beat'"
          :style="{ left: `${line.x}px` }"
          :title="line.title"
          @mousedown.stop="(e) => dragBeat(e, line.k)"
          @dblclick.stop
        >
          <span
            v-if="line.label"
            class="timeline_audio_number"
          >{{ line.label }}</span>
        </span>
        <div
          v-if="view.downbeat !== null"
          class="timeline_audio_downbeat"
          :style="{ left: `${view.downbeat}px` }"
          title="Bar 1, the song's first downbeat: drag it onto its hit (it snaps to the nearest
            hit; Alt: free)"
          @mousedown.stop="dragDownbeat"
          @dblclick.stop
        >
          <span class="timeline_audio_flag">1</span>
        </div>
        <!-- Placed each frame (see step) -->
        <div
          ref="playhead"
          class="timeline_audio_playhead"
        />
      </div>
    </uk-widget>
    <input
      ref="locateFile"
      class="timeline_audio_input"
      type="file"
      accept="audio/*"
      @change="locate"
    >
  </uk-flex>
</template>

<script>
import History from '@/models/DMX/history';
import EventBus from '@/plugins/eventbus';
import { GAIN_RANGE, TEMPO_RANGE } from '@/models/DMX/timeline.model';
import AudioStore, { peaksFor } from '@/models/audio/audio.store';
import { pointerSession } from '@/views/components/uikit/timeline/timeline.gestures';
import formatSize from '@/views/utils/size';

/** The waveform's drawing (viewBox units: stretched to the widget, its lines kept 1px) */
const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 100;
/** Room above and below the waveform (viewBox units) */
const PAD = 6;
/** The shortest stretch the waveform zooms to (s) */
const MIN_WINDOW = 0.05;
/** Ctrl+wheel zooms by this factor a notch */
const WHEEL_FACTOR = 1.25;
/** How far the downbeat's flag looks for a hit to snap to (px each side) */
const SNAP_REACH = 8;
/** A hit: its level over the next 5 ms against the 30 ms before, ending 10 ms before it (s) */
const HIT_AHEAD = 0.005;
const HIT_BEFORE = 0.03;
const HIT_GAP = 0.01;
/** A hit rises at least this much (of 127) and to twice the level before it; a dragged line
 * looks at least this far for one (s) */
const HIT_MIN_RISE = 12;
const HIT_MIN_REACH = 0.025;
/** Room shown before the file's start and after its end (px), so a line there can be grabbed */
const LEAD = 12;
/** The closest beats are drawn (px apart; closer, bars only), bars, and bar numbers */
const BEAT_SPACING = 10;
const BAR_SPACING = 6;
const NUMBER_SPACING = 28;

/** m:ss.d */
const clock = (s) => {
  const whole = Math.max(0, s);
  const tenths = Math.floor((whole % 1) * 10);
  return `${Math.floor(whole / 60)}:${String(Math.floor(whole % 60)).padStart(2, '0')}.${tenths}`;
};

/**
 * @component The Timeline's audio clip panel (the clip panel for an audio clip): the clip's name,
 * length, file, gain and fades; the song's tempo and first downbeat (the file's estimate until
 * typed or applied), applied to the tempo lane; the whole file's waveform with the part played lit
 * and the downbeat's flag to drag. Each edit is one undo step; Locate… finds a missing file
 */
export default {
  name: 'TimelineAudio',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  props: {
    /**
     * The audio clip edited
     */
    clip: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      GAIN_RANGE,
      TEMPO_RANGE,
      VIEW_WIDTH,
      VIEW_HEIGHT,
      /**
       * The downbeat being dragged (seconds into the file), else null
       */
      dragging: null,
      /**
       * The stretch of the file shown ({ from, to } in seconds), null for all of it
       */
      win: null,
      /**
       * The tempo while a beat is dragged, else null; whether the file's tempo is being worked out
       */
      draggingBpm: null,
      detecting: false,
      /**
       * The waveform's width (px)
       */
      width: 0,
    };
  },
  computed: {
    /**
     * The show's timeline
     *
     * @type {Object}
     */
    timeline() {
      return this.$show.timeline;
    },
    /**
     * The file's info (null until read, or when missing; read once the clip stops loading)
     *
     * @type {?Object}
     */
    info() {
      const { clip } = this;
      return clip.missing || clip.loading ? null : AudioStore.known(clip.hash);
    },
    /**
     * The file's estimated tempo, if any
     *
     * @type {?{bpm: Number, downbeat: Number}}
     */
    estimate() {
      return this.info && this.info.tempo;
    },
    /**
     * The file's length and size ("3:42.0 · 8.9 MB"), or Missing
     *
     * @type {String}
     */
    fileText() {
      if (this.clip.missing) return 'Missing';
      const size = this.info && this.info.size ? ` · ${formatSize(this.info.size)}` : '';
      return `${clock(this.clip.fileDuration)}${size}`;
    },
    /**
     * Whether Apply has a tempo and a downbeat to apply
     *
     * @type {Boolean}
     */
    canApply() {
      return !!this.clip.bpm && this.clip.downbeat !== null;
    },
    /**
     * What the tempo is: none, the file's estimate, or the operator's
     *
     * @type {String}
     */
    tempoNote() {
      if (this.detecting) return 'Working out the tempo…';
      if (!this.clip.bpm) return 'No tempo: Estimate it, or type the BPM and first downbeat.';
      if (!this.clip.tempoConfirmed) {
        return 'Estimated: drag the 1 onto the first downbeat and a later bar line onto its '
          + 'hit, then Apply.';
      }
      return 'Drag the 1 and the bar lines onto their hits; Apply puts it on the tempo lane.';
    },
    /**
     * The stretch of the file shown, in seconds
     *
     * @type {{from: Number, to: Number}}
     */
    shown() {
      if (this.win) return this.win;
      const duration = this.clip.fileDuration || 1;
      const px = Math.max(this.width, 4 * LEAD);
      const span = (duration * px) / (px - 2 * LEAD);
      const lead = (LEAD * span) / px;
      return { from: -lead, to: duration + lead };
    },
    /**
     * The stretch shown as drawn (viewBox units): its waveform, the part played, the song's bars
     * and beats, the downbeat
     *
     * @type {Object}
     */
    view() {
      const { clip } = this;
      const { from, to } = this.shown;
      const x = (s) => {
        const at = ((s - from) / (to - from)) * VIEW_WIDTH;
        return Math.max(-1, Math.min(VIEW_WIDTH + 1, at));
      };
      const downbeat = this.dragging ?? clip.downbeat;
      return {
        from: x(clip.offset),
        to: x(clip.offset + clip.length),
        wave: this.waveOf(from, to),
        lines: this.linesOf(from, to, downbeat),
        downbeat: downbeat === null || downbeat < from || downbeat > to ? null
          : this.pixelAt(downbeat),
      };
    },
  },
  mounted() {
    this.observer = new ResizeObserver(() => {
      this.width = this.$refs.file ? this.$refs.file.clientWidth : 0;
    });
    this.observer.observe(this.$refs.file);
    this.lastTime = null;
    this.lastX = null;
    this.step = this.step.bind(this);
    this.frame = requestAnimationFrame(this.step);
  },
  beforeUnmount() {
    if (this.session) this.session();
    if (this.observer) this.observer.disconnect();
    cancelAnimationFrame(this.frame);
  },
  methods: {
    clock,
    /**
     * Each frame: the timeline's playhead placed where it is in the file (hidden outside the part
     * played or the view), and, while it plays, a zoomed-in view turning the page as it runs past
     * it. Written to the element, never rendered (a render at the live ticker's 25 Hz jumps)
     *
     * @public
     */
    step() {
      this.frame = requestAnimationFrame(this.step);
      const { clip, timeline } = this;
      const el = this.$refs.playhead;
      if (!el) return;
      const time = timeline.secondsAt(timeline.positionNow()) - clip.start + clip.offset;
      const played = time >= clip.offset && time <= clip.offset + clip.length;
      const was = this.lastTime;
      this.lastTime = played ? time : null;
      if (played && was !== null && this.win && timeline.playing) {
        const { from, to } = this.win;
        const span = to - from;
        if (was <= to && time > to) this.setWindow(time - span * 0.1, time + span * 0.9);
      }
      const { from, to } = this.shown;
      const x = played && time >= from && time <= to ? this.pixelAt(time) : -1;
      if (x === this.lastX) return;
      this.lastX = x;
      if (x < 0) el.style.display = 'none';
      else {
        el.style.display = '';
        el.style.transform = `translateX(${x}px)`;
      }
    },
    /**
     * A time of the file on the waveform, on a whole pixel from its left
     *
     * @public
     * @param {Number} time in seconds
     * @returns {Number} px
     */
    pixelAt(time) {
      const { from, to } = this.shown;
      return Math.round(((time - from) / (to - from)) * this.width);
    },
    /**
     * The time of the file under the pointer
     *
     * @public
     * @param {MouseEvent} e
     * @returns {Number} in seconds (before 0 or after the end in the room around the file)
     */
    timeAt(e) {
      // From inside its border, as the lines are drawn
      const el = this.$refs.file;
      const left = el.getBoundingClientRect().left + el.clientLeft;
      const { from, to } = this.shown;
      const f = Math.max(0, Math.min(1, (e.clientX - left) / (el.clientWidth || 1)));
      return from + f * (to - from);
    },
    /**
     * Shows a stretch of the file (kept within the file and the room around it; all of it: the
     * whole file)
     *
     * @public
     * @param {Number} from in seconds
     * @param {Number} to in seconds
     */
    setWindow(from, to) {
      const duration = this.clip.fileDuration || 1;
      const px = Math.max(this.width, 4 * LEAD);
      const width = to - from;
      const lead = (LEAD * width) / px;
      if (width >= (duration * px) / (px - 2 * LEAD) - 1e-6) {
        this.win = null;
        return;
      }
      const start = Math.max(-lead, Math.min(duration + lead - width, from));
      this.win = { from: start, to: start + width };
    },
    /**
     * The waveform of a stretch of the file, one column per viewBox unit: the lowest and highest
     * peak in it, at the finest peaks the zoom needs
     *
     * @public
     * @param {Number} from in seconds
     * @param {Number} to in seconds
     * @returns {String}
     */
    waveOf(from, to) {
      if (!this.info) return '';
      const { rate, peaks } = peaksFor(this.info, VIEW_WIDTH / (to - from));
      const count = peaks.length / 2;
      const mid = VIEW_HEIGHT / 2;
      const scale = (VIEW_HEIGHT / 2 - PAD) / 127;
      const per = ((to - from) * rate) / VIEW_WIDTH;
      const start = from * rate;
      const top = [];
      const bottom = [];
      const last = this.clip.fileDuration * rate;
      for (let col = 0; col < VIEW_WIDTH; col++) {
        const outside = start + (col + 1) * per <= 0 || start + col * per >= last;
        const i0 = Math.max(0, Math.min(count - 1, Math.floor(start + col * per)));
        const next = Math.floor(start + (col + 1) * per) - 1;
        const i1 = Math.max(0, Math.min(count - 1, Math.max(i0, next)));
        let lo = 0;
        let hi = 0;
        for (let i = i0; !outside && i <= i1; i++) {
          if (peaks[i * 2] < lo) lo = peaks[i * 2];
          if (peaks[i * 2 + 1] > hi) hi = peaks[i * 2 + 1];
        }
        top.push(`${col},${(mid - hi * scale).toFixed(1)}`);
        bottom.push(`${col},${(mid - lo * scale).toFixed(1)}`);
      }
      return `M${top.join('L')}L${bottom.reverse().join('L')}Z`;
    },
    /**
     * The song's bars and beats in a stretch of the file, from its tempo and a downbeat (bar 1),
     * on whole pixels: beats when 10px apart or more, bars (every 2, 4… bars when closer than
     * 6px), numbers every 1, 2, 4… bars 28px apart or more (bar 1 is the downbeat's flag)
     *
     * @public
     * @param {Number} from in seconds
     * @param {Number} to in seconds
     * @param {?Number} downbeat in seconds
     * @returns {Array<{k: Number, x: Number, bar: Boolean, label: String, title: String}>} k:
     *   beats from the downbeat
     */
    linesOf(from, to, downbeat) {
      const bpm = this.draggingBpm ?? this.clip.bpm;
      if (!bpm || downbeat === null || !this.width) return [];
      const beat = 60 / bpm;
      const beatPx = (beat * this.width) / (to - from);
      const every = (spacing) => {
        let n = 1;
        while (n * 4 * beatPx < spacing && n < 2 ** 20) n *= 2;
        return n;
      };
      const barEvery = every(BAR_SPACING);
      const numberEvery = Math.max(barEvery, every(NUMBER_SPACING));
      const beats = beatPx >= BEAT_SPACING;
      const step = beats ? 1 : 4 * barEvery;
      const lines = [];
      const title = 'Drag it onto its hit to set the tempo (it snaps to the nearest hit; Alt: free)';
      const k0 = Math.ceil((Math.max(from, 0) - downbeat) / beat / step) * step;
      const end = Math.min(to, this.clip.fileDuration);
      for (let k = k0; downbeat + k * beat <= end && lines.length < 2000; k += step) {
        const bar = ((k % 4) + 4) % 4 === 0;
        const n = Math.floor(k / 4) + 1;
        if (k !== 0) {
          lines.push({
            k,
            x: this.pixelAt(downbeat + k * beat),
            bar,
            label: bar && n > 1 && (n - 1) % numberEvery === 0 ? String(n) : '',
            title: `${bar ? `Bar ${n}` : `Beat ${n}.${(((k % 4) + 4) % 4) + 1}`}: ${title}`,
          });
        }
      }
      return lines;
    },
    /**
     * The wheel over the waveform: Ctrl (or a pinch) zooms around the pointer, else it scrolls
     *
     * @public
     * @param {WheelEvent} e
     */
    onWheel(e) {
      const duration = this.clip.fileDuration || 1;
      const { from, to } = this.shown;
      const span = to - from;
      const rect = this.$refs.file.getBoundingClientRect();
      const f = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      let next;
      if (e.ctrlKey || e.metaKey) {
        const factor = e.deltaY < 0 ? 1 / WHEEL_FACTOR : WHEEL_FACTOR;
        const width = Math.max(MIN_WINDOW, Math.min(duration * 2, span * factor));
        const at = from + f * span;
        next = { from: at - f * width, to: at - f * width + width };
      } else {
        const move = ((e.deltaX || e.deltaY) / rect.width) * span;
        next = { from: from + move, to: to + move };
      }
      this.setWindow(next.from, next.to);
    },
    /**
     * The hit nearest a time: where the loudest rise of the file's level within a reach starts
     * (its level over the next 5 ms against the 30 ms before, the nearer the pointer the better;
     * a small rise isn't a hit), at the start of its attack (half way up), to the ms
     *
     * @public
     * @param {Number} time in seconds
     * @param {Number} reach in seconds each side
     * @returns {Number} in seconds (the time itself when nothing rises there)
     */
    hitNear(time, reach) {
      if (!this.info) return time;
      const { rate, peaks } = this.info.levels[0];
      const count = peaks.length / 2;
      // Level at a peak (silence before the file's start and after its end)
      const level = (i) => (i < 0 || i >= count ? 0
        : Math.max(-peaks[i * 2], peaks[i * 2 + 1]));
      const ahead = Math.max(1, Math.round(rate * HIT_AHEAD));
      const before = Math.max(1, Math.round(rate * HIT_BEFORE));
      const gap = Math.max(1, Math.round(rate * HIT_GAP));
      const i0 = Math.max(0, Math.floor((time - reach) * rate));
      const i1 = Math.min(count - 1, Math.ceil((time + reach) * rate));
      let best = -1;
      let bestScore = 0;
      let bestRise = null;
      for (let i = i0; i <= i1; i++) {
        let top = 0;
        for (let j = i; j < i + ahead; j++) top = Math.max(top, level(j));
        let sum = 0;
        for (let j = i - gap - before; j < i - gap; j++) sum += level(j);
        const floor = sum / before;
        const rise = top - floor;
        if (rise >= HIT_MIN_RISE && top >= 2 * floor) {
          const d = Math.abs(i / rate - time) / reach;
          const score = rise * (1 - 0.5 * d * d);
          if (score > bestScore) {
            bestScore = score;
            best = i;
            bestRise = { floor, top };
          }
        }
      }
      if (best < 0) return time;
      // The attack's start: the first peak half way up, from a little before
      const half = bestRise.floor + (bestRise.top - bestRise.floor) / 2;
      for (let j = Math.max(0, best - gap); j < best + ahead; j++) {
        if (level(j) >= half) return j / rate;
      }
      return best / rate;
    },
    /**
     * How far a dragged line looks for a hit: 8px (at least 25 ms), at most a quarter beat (it
     * never jumps to the next beat's hit)
     *
     * @public
     * @returns {Number} in seconds each side
     */
    snapReach() {
      const { from, to } = this.shown;
      const px = Math.max(HIT_MIN_REACH, (SNAP_REACH * (to - from)) / (this.width || 1));
      const bpm = this.draggingBpm ?? this.clip.bpm;
      return bpm ? Math.min(px, 15 / bpm) : px;
    },
    /**
     * One edit of the clip, as one undo step (gain and fades kept within the clip)
     *
     * @public
     * @param {String} label the step's
     * @param {Object} to the fields set
     */
    edit(label, to) {
      History.step(label, () => this.timeline.setAudio(this.clip, to));
    },
    /**
     * The song's tempo or downbeat typed: the operator's from now on (no ?); one undo step
     *
     * @public
     * @param {{bpm: ?Number, downbeat: ?Number}} to
     */
    setTempo(to) {
      History.step('Song Tempo', () => {
        Object.assign(this.clip, to);
        this.clip.tempoConfirmed = true;
      });
    },
    /**
     * Puts the song's tempo on the tempo lane and lines its downbeat up with a bar; one step
     *
     * @public
     */
    apply() {
      const { clip } = this;
      History.step('Apply Song Tempo', () => {
        this.timeline.setSongTempo(clip, clip.bpm, clip.downbeat);
      });
    },
    /**
     * Back to the file's estimate (shown with its ? again); one undo step
     *
     * @public
     */
    async restore() {
      const { clip } = this;
      let tempo = this.estimate;
      if (!tempo) {
        this.detecting = true;
        try {
          tempo = await AudioStore.detect(clip.hash);
        } finally {
          this.detecting = false;
        }
      }
      if (!tempo) return;
      History.step('Song Tempo', () => {
        clip.bpm = tempo.bpm;
        clip.downbeat = tempo.downbeat;
        clip.tempoConfirmed = false;
      });
    },
    /**
     * Drags a bar (or beat) line along the file: the tempo it gives, the downbeat staying, is
     * the operator's on release (one step). It snaps to the nearest hit; Alt: free
     *
     * @public
     * @param {MouseEvent} e
     * @param {Number} k the line's beats from the downbeat
     */
    dragBeat(e, k) {
      if (e.button !== 0) return;
      const { downbeat } = this.clip;
      const reach = this.snapReach();
      const bpmAt = (ev) => {
        const time = this.timeAt(ev);
        const hit = ev.altKey ? time : this.hitNear(time, reach);
        const bpm = (60 * k) / (hit - downbeat);
        return bpm >= TEMPO_RANGE[0] && bpm <= TEMPO_RANGE[1] ? Math.round(bpm * 1000) / 1000
          : null;
      };
      this.draggingBpm = this.clip.bpm;
      this.$utils.setCapture(this.$refs.file, 'ew-resize');
      this.session = pointerSession((ev) => {
        this.draggingBpm = bpmAt(ev) ?? this.draggingBpm;
      }, () => {
        const bpm = this.draggingBpm;
        this.draggingBpm = null;
        this.session = null;
        if (bpm && bpm !== this.clip.bpm) this.setTempo({ bpm });
      });
    },
    /**
     * Drags the downbeat's flag along the file: the operator's downbeat on release (one step)
     *
     * @public
     * @param {MouseEvent} e
     */
    dragDownbeat(e) {
      if (e.button !== 0) return;
      const duration = this.clip.fileDuration;
      const reach = this.snapReach();
      // Where the pointer is in the file, snapped to the nearest hit (Alt: as it is), to the ms
      const at = (ev) => {
        const time = Math.max(0, Math.min(duration, this.timeAt(ev)));
        const snapped = ev.altKey ? time : this.hitNear(time, reach);
        return Math.round(snapped * 1000) / 1000;
      };
      this.dragging = this.clip.downbeat;
      this.$utils.setCapture(this.$refs.file, 'ew-resize');
      this.session = pointerSession((ev) => {
        this.dragging = at(ev);
      }, () => {
        const downbeat = this.dragging;
        this.dragging = null;
        this.session = null;
        if (downbeat !== null && downbeat !== this.clip.downbeat) this.setTempo({ downbeat });
      });
    },
    /**
     * A press on the ruler: the timeline's playhead goes to that moment of the song (within the
     * part played) and follows the pointer while it is held
     *
     * @public
     * @param {MouseEvent} e
     */
    seekAt(e) {
      if (e.button !== 0) return;
      const { clip, timeline } = this;
      const go = (ev) => {
        const time = Math.max(clip.offset, Math.min(clip.offset + clip.length, this.timeAt(ev)));
        timeline.seek(timeline.positionAt(clip.start + time - clip.offset));
        this.$liveTicker.bump();
      };
      go(e);
      this.$utils.setCapture(this.$refs.file, 'pointer');
      this.session = pointerSession(go, () => {
        this.session = null;
      });
    },
    /**
     * A missing file located: imported, its clips play it (one undo step)
     *
     * @public
     * @async
     * @param {Event} e the file input's change
     */
    async locate(e) {
      const [file] = e.target.files || [];
      e.target.value = '';
      if (!file) return;
      try {
        const info = await AudioStore.import(file);
        const { hash } = this.clip;
        History.step('Locate Audio', () => this.timeline.relinkAudio(hash, info));
      } catch (err) {
        EventBus.emit('app_error', err);
      }
    },
  },
};
</script>

<style scoped>
.timeline_audio {
  width: 100%;
  height: 100%;
}
.timeline_audio_settings {
  height: 100%;
  width: 200px;
  flex: none;
  padding: var(--space-5);
  box-sizing: border-box;
}
.timeline_audio_settings.wide {
  width: 280px;
}
.timeline_audio_note {
  white-space: normal; /* widgets don't wrap */
  font-size: var(--font-xs);
  color: var(--secondary-lighter-alt);
}
/* The waveform takes the rest of the panel */
.timeline_audio_file {
  flex: 1;
  min-width: 0;
}
.timeline_audio_view {
  position: relative;
  flex: 1;
  align-self: stretch;
  min-height: 60px;
  margin: var(--space-5);
  background: var(--primary-light-alt);
  border: var(--border-width) solid var(--primary-dark);
  border-radius: var(--radius-sm);
  overflow: hidden;
}
.timeline_audio_svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.timeline_audio_played {
  fill: var(--secondary-darker);
}
.timeline_audio_wave {
  fill: var(--secondary-lighter-alt);
}
/* The ruler: the bars' numbers over the waveform's top (pressed: the playhead goes there) */
.timeline_audio_ruler {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 14px; /* the flag's height */
  background: var(--primary-dark-alt);
  border-bottom: var(--border-width) solid var(--primary-dark);
  cursor: pointer;
}
/* A bar or beat line with room each side to grab it: bars in the tempo lane's colour from the
   ruler's top, numbered in it; beats faint, from the ruler's lower part (a tick there) */
.timeline_audio_line {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 7px;
  margin-left: -3px;
  cursor: ew-resize;
}
.timeline_audio_line::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 3px;
  width: 1px;
  background: var(--accent-sea-green);
  opacity: .85;
}
.timeline_audio_line.beat::before {
  top: 9px; /* a 5px tick in the ruler */
  background: var(--secondary-light-alt);
  opacity: .5;
}
.timeline_audio_line:hover::before {
  opacity: 1;
}
.timeline_audio_number {
  position: absolute;
  top: 0;
  left: 6px;
  font-family: Roboto-medium;
  font-size: var(--font-xs);
  line-height: 14px;
  color: var(--secondary-lighter);
  pointer-events: none;
}
/* The timeline's playhead, as the arrangement's */
.timeline_audio_playhead {
  position: absolute;
  top: 0;
  bottom: 0;
  left: -1px; /* centred on its pixel */
  width: 2px;
  background: var(--accent-maroon);
  pointer-events: none;
  will-change: transform;
}
.timeline_audio_status {
  position: absolute;
  font-family: Roboto-Regular;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: var(--font-xs);
  color: var(--secondary-lighter);
}
/* A file still read: moving stripes, as its clip (one tile: 20px stripes at 45°) */
.timeline_audio_view.loading {
  background: var(--primary-light) var(--idle-stripes);
  background-size: 28.28px 28.28px;
  animation: timeline_audio_loading 1s linear infinite;
}
@keyframes timeline_audio_loading {
  to {
    background-position: 28.28px 0;
  }
}
.timeline_audio_unplayed {
  position: absolute;
  top: 0;
  bottom: 0;
  background: var(--timeline-past-end);
  pointer-events: none;
}
/* The downbeat: a line and a flag at its top, dragged along */
.timeline_audio_downbeat {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 9px;
  margin-left: -4px;
  cursor: ew-resize;
}
.timeline_audio_downbeat::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 4px;
  width: 1px;
  background: var(--accent-sea-green);
}
.timeline_audio_flag {
  position: absolute;
  top: 0;
  left: 4px;
  padding: 0 var(--space-2);
  font-family: Roboto-medium;
  font-size: var(--font-xs);
  line-height: 14px;
  color: var(--on-color-text);
  background: var(--accent-sea-green);
}
.timeline_audio_input {
  display: none;
}
</style>
