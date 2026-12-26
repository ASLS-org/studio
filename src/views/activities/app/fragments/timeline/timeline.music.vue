<template>
  <div
    ref="root"
    class="timeline_music"
  >
    <!-- An audio clip: its file's name and the song's tempo (with a ? while it is the file's
         estimate), its waveform drawn in pixels through the tempo lane with the song's bars and
         beats over it, its fades from its top corners; a missing file striped, one still read
         with moving stripes -->
    <div
      v-for="clip in clips"
      :key="clip.id"
      class="timeline_music_clip"
      :class="{ selected: clip.selected, missing: clip.missing, loading: clip.loading }"
      :style="{ left: `${clip.x}px`, width: `${clip.w}px` }"
      :title="clip.title"
      @mousedown.stop="(e) => grab(e, clip.clip, 'move')"
      @contextmenu.prevent="remove(clip.clip)"
      @dblclick.stop
    >
      <div class="timeline_music_head">
        <!-- Its name and the song's tempo, kept in view when the clip starts under the heads -->
        <div class="timeline_music_label">
          <h4 class="timeline_music_name">
            {{ clip.name }}
          </h4>
          <span
            v-if="clip.tempo"
            class="timeline_music_tempo"
            :class="{ guess: !clip.sure }"
          >{{ clip.tempo }}</span>
        </div>
      </div>
      <div class="timeline_music_body">
        <!-- Only the stretch in view is drawn (a song zoomed in is wider than a browser draws), in
             the clip's own coordinates (the viewBox starts where the stretch does) -->
        <span
          v-if="clip.missing"
          class="timeline_music_status"
        >Missing: locate it from the clip panel</span>
        <span
          v-else-if="clip.loading"
          class="timeline_music_status"
        >Loading…</span>
        <svg
          v-else-if="clip.shown"
          class="timeline_music_svg"
          xmlns="http://www.w3.org/2000/svg"
          :style="{ left: `${clip.shown.from}px` }"
          :width="clip.shown.width"
          :height="body"
          :viewBox="`${clip.shown.from} 0 ${clip.shown.width} ${body}`"
        >
          <path
            class="timeline_music_wave"
            :d="clip.wave"
          />
          <path
            v-if="clip.beats"
            class="timeline_music_beat"
            shape-rendering="crispEdges"
            :d="clip.beats.beats"
          />
          <path
            v-if="clip.beats"
            class="timeline_music_bar"
            shape-rendering="crispEdges"
            :d="clip.beats.bars"
          />
          <path
            v-if="clip.fades"
            class="timeline_music_fade"
            :d="clip.fades"
          />
        </svg>
      </div>
      <span
        class="timeline_music_edge start"
        title="Drag to trim its start"
        @mousedown.stop="(e) => grab(e, clip.clip, 'trim')"
      />
      <span
        class="timeline_music_edge"
        title="Drag to trim its end"
        @mousedown.stop="(e) => grab(e, clip.clip, 'resize')"
      />
      <!-- After the edges: over them at the corners (where a clip without fades has them) -->
      <span
        class="timeline_music_handle"
        :style="{ left: `${clip.fadeIn}px` }"
        title="Drag to fade in"
        @mousedown.stop="(e) => grab(e, clip.clip, 'fadeIn')"
      />
      <span
        class="timeline_music_handle"
        :style="{ left: `${clip.w - clip.fadeOut}px` }"
        title="Drag to fade out"
        @mousedown.stop="(e) => grab(e, clip.clip, 'fadeOut')"
      />
    </div>
    <!-- A file being imported, where it goes, until it is placed -->
    <div
      v-if="pending"
      class="timeline_music_clip loading pending"
      :style="{ left: `${pending.x}px`, width: `${pending.w}px` }"
    >
      <div class="timeline_music_head">
        <div class="timeline_music_label">
          <h4 class="timeline_music_name">
            {{ pending.name }}
          </h4>
        </div>
      </div>
      <div class="timeline_music_body">
        <span class="timeline_music_status">{{ pending.step }}</span>
      </div>
    </div>
  </div>
</template>

<script>
import History from '@/models/DMX/history';
import { MIN_AUDIO_LENGTH } from '@/models/DMX/timeline.model';
import AudioStore, { peaksFor } from '@/models/audio/audio.store';
import { pointerSession } from '@/views/components/uikit/timeline/timeline.gestures';
import snapStep from '@/views/utils/snap';

/** A clip's header height (px), as a chase clip's */
const HEAD = 16;
/** Room above and below the waveform (px) */
const PAD = 2;
/** The closest the song's beats are drawn (px apart; closer, its bars only, then none) */
const BEAT_SPACING = 6;
/** A beat's tick at the body's top and bottom (px) */
const BEAT_TICK = 4;
/** Most beats drawn on a clip */
const MAX_BEATS = 4000;
/** A file being imported: its least width (px) and what is being done to it */
const PENDING_WIDTH = 160;
const IMPORT_STEPS = {
  reading: 'Reading the file…',
  decoding: 'Decoding…',
  tempo: 'Finding the tempo…',
};
/** Pointer travel (px) telling a drag from a click */
const DRAG_THRESHOLD = 3;

/** A position in bars snapped to a step, at least 0 (no step: as it is) */
const snapTo = (bars, step) => Math.max(0, step ? Math.round(bars / step) * step : bars);

/** m:ss */
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * @component A music lane's audio clips, in the Timeline's arrangement (its row holds it): each
 * drawn where its time falls through the tempo lane, with its file's waveform and its fades. A
 * press selects a clip (`select`; Ctrl or Shift adds it), a drag moves it along the grid (a beat,
 * finer zoomed in, `views/utils/snap.js`; by the song's first bar when it has a tempo, so its
 * downbeat lands on the grid; Alt: free) and to another music lane, its edges trim it, its top
 * corners fade it; a right-click deletes it. Each edit is one undo step, then `edited`
 */
export default {
  name: 'TimelineMusic',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  props: {
    /**
     * The show's timeline
     */
    timeline: {
      type: Object,
      required: true,
    },
    /**
     * The music lane drawn
     */
    lane: {
      type: Object,
      required: true,
    },
    /**
     * Pixels per tick (`uk-timeline`'s)
     */
    cell: {
      type: Number,
      required: true,
    },
    /**
     * Ticks in a bar
     */
    perBar: {
      type: Number,
      required: true,
    },
    /**
     * The lane's height (px)
     */
    height: {
      type: Number,
      required: true,
    },
    /**
     * The stretch of the rows worth drawing (`uk-timeline`'s `view`, px from their start)
     */
    view: {
      type: Object,
      default: () => ({ from: 0, to: Infinity }),
    },
    /**
     * The file being imported onto this lane ({ at seconds, name, step, left }), else null
     */
    importing: {
      type: Object,
      default: null,
    },
    /**
     * The clips selected (ids)
     */
    selected: {
      type: Array,
      default: () => [],
    },
  },
  emits: ['select', 'edited'],
  data() {
    return {
      /**
       * The clip being dragged: { id, to: { laneId, start, length, offset, fadeIn, fadeOut } }
       */
      drag: null,
    };
  },
  computed: {
    /**
     * The waveform's height (px)
     *
     * @type {Number}
     */
    body() {
      return Math.max(0, this.height - HEAD - 4);
    },
    /**
     * The file being imported as drawn: where it goes, as wide as 4 bars (at least 160px), up to
     * the next clip; what is being done to it
     *
     * @type {?Object}
     */
    pending() {
      const { importing, timeline } = this;
      if (!importing) return null;
      const bar = this.cell * this.perBar;
      const x = timeline.positionAt(importing.at) * bar;
      const room = timeline.audioRoom(this.lane.id, importing.at);
      const roomPx = Number.isFinite(room)
        ? timeline.positionAt(importing.at + room) * bar - x : Infinity;
      return {
        x,
        w: Math.max(2, Math.min(roomPx, Math.max(PENDING_WIDTH, 4 * bar))),
        name: importing.left ? `${importing.name} (${importing.left} more after it)`
          : importing.name,
        step: IMPORT_STEPS[importing.step] || IMPORT_STEPS.reading,
      };
    },
    /**
     * The lane's clips as drawn (the one dragged where it is going; one dragged in from another
     * lane too)
     *
     * @type {Array<Object>}
     */
    clips() {
      const { timeline } = this;
      // With no tempo points, where seconds fall follows the show's own BPM (read here: the
      // timeline reads it through a plain function, which Vue can't follow)
      // eslint-disable-next-line no-unused-expressions
      this.$show.ownBpm;
      const bar = this.cell * this.perBar;
      const picked = new Set(this.selected);
      const list = timeline.audioClips.filter((c) => {
        const laneId = this.drag && this.drag.id === c.id ? this.drag.to.laneId : c.laneId;
        return laneId === this.lane.id;
      });
      return list.map((clip) => {
        const at = this.drag && this.drag.id === clip.id ? { ...clip, ...this.drag.to } : clip;
        const from = timeline.positionAt(at.start);
        const to = timeline.positionAt(at.start + at.length);
        const x = from * bar;
        const w = Math.max(2, (to - from) * bar);
        const fadeInEnd = timeline.positionAt(at.start + Math.min(at.fadeIn, at.length)) * bar;
        const outAt = at.start + at.length - Math.min(at.fadeOut, at.length);
        const fadeOutFrom = timeline.positionAt(outAt) * bar;
        const fadeIn = Math.min(w, fadeInEnd - x);
        const fadeOut = Math.min(w, x + w - fadeOutFrom);
        // The stretch of it in view (px from its left, whole pixels of the rows)
        const shownFrom = Math.max(0, Math.floor(this.view.from - x));
        const shownTo = Math.min(w, Math.ceil(this.view.to - x));
        const shown = shownTo > shownFrom ? { from: shownFrom, width: shownTo - shownFrom } : null;
        const drawn = shown && !clip.missing && !clip.loading;
        return {
          id: clip.id,
          clip,
          name: clip.name,
          selected: picked.has(clip.id),
          missing: clip.missing,
          loading: clip.loading,
          x,
          w,
          fadeIn,
          fadeOut,
          shown,
          wave: drawn ? this.waveOf(clip, at, x, shown, bar) : '',
          beats: drawn ? this.beatsOf(clip, at, x, shown, bar) : null,
          fades: this.fadesOf(fadeIn, fadeOut, w),
          tempo: clip.bpm ? `${Math.round(clip.bpm * 100) / 100} BPM${clip.tempoConfirmed ? '' : '?'}` : '',
          sure: clip.tempoConfirmed,
          title: `${clip.name}: ${clock(at.length)} from ${clock(at.start)}`
            + `${clip.missing ? ' (missing)' : ''}`
            + `${clip.bpm && !clip.tempoConfirmed
              ? `\nTempo estimated from the file (${Math.round(clip.bpm * 100) / 100} BPM): confirm it in the clip panel`
              : ''}`,
        };
      });
    },
  },
  beforeUnmount() {
    if (this.session) this.session();
  },
  methods: {
    /**
     * A clip's waveform in view as one filled path: one column per pixel of the rows (fixed to
     * them, so a trim or a move never regroups the peaks), the lowest and highest peak in it
     * through the tempo lane, at the finest peaks the zoom needs, scaled by the clip's gain
     *
     * @public
     * @param {Object} clip
     * @param {Object} at where it is drawn ({ start, offset })
     * @param {Number} x its left (px)
     * @param {{from: Number, width: Number}} shown the stretch in view (px from its left)
     * @param {Number} bar pixels per bar
     * @returns {String} in the clip's coordinates
     */
    waveOf(clip, at, x, shown, bar) {
      const info = AudioStore.known(clip.hash);
      if (!info || !this.body) return '';
      const { timeline } = this;
      const fileAt = (px) => timeline.secondsAt((x + px) / bar) - at.start + at.offset;
      const first = Math.floor(x + shown.from);
      const last = Math.ceil(x + shown.from + shown.width);
      const span = fileAt(first + 1 - x) - fileAt(first - x);
      const { rate, peaks } = peaksFor(info, span > 0 ? 1 / span : 1);
      const count = peaks.length / 2;
      const mid = this.body / 2;
      const scale = (this.body / 2 - PAD) / 127;
      const gain = 10 ** ((clip.gain || 0) / 20);
      const level = (v) => Math.max(-127, Math.min(127, v * gain)) * scale;
      const index = (px) => Math.min(count - 1, Math.max(0, Math.floor(fileAt(px) * rate)));
      const top = [];
      const bottom = [];
      // Each column takes the peaks of its own time (zoomed past a peak a pixel, columns share one)
      let next = index(first - x);
      for (let col = first; col < last; col++) {
        const i0 = next;
        next = index(col + 1 - x);
        const i1 = Math.max(i0, next - 1);
        let lo = 0;
        let hi = 0;
        for (let i = i0; i <= i1; i++) {
          if (peaks[i * 2] < lo) lo = peaks[i * 2];
          if (peaks[i * 2 + 1] > hi) hi = peaks[i * 2 + 1];
        }
        const px = (col + 0.5 - x).toFixed(1);
        top.push(`${px},${(mid - level(hi)).toFixed(1)}`);
        bottom.push(`${px},${(mid - level(lo)).toFixed(1)}`);
      }
      if (!top.length) return '';
      return `M${top.join('L')}L${bottom.reverse().join('L')}Z`;
    },
    /**
     * The song's bars (lines down the body) and beats (ticks at its top and bottom) where they
     * fall in a clip, from its tempo and first downbeat; null without a tempo or when even its
     * bars would be too close
     *
     * @public
     * @param {Object} clip
     * @param {Object} at where it is drawn ({ start, length, offset })
     * @param {Number} x its left (px)
     * @param {{from: Number, width: Number}} shown the stretch in view (px from its left)
     * @param {Number} bar pixels per bar
     * @returns {?{bars: String, beats: String}}
     */
    beatsOf(clip, at, x, shown, bar) {
      if (!clip.bpm || clip.downbeat === null || !this.body) return null;
      const { timeline } = this;
      const step = 60 / clip.bpm;
      const xOf = (k) => timeline.positionAt(at.start + clip.downbeat + k * step - at.offset)
        * bar - x;
      const first = Math.ceil((at.offset - clip.downbeat) / step - 1e-9);
      const end = Math.floor((at.offset + at.length - clip.downbeat) / step + 1e-9);
      const last = Math.min(first + MAX_BEATS, end);
      if (last < first) return null;
      const spacing = xOf(first + 1) - xOf(first);
      if (spacing * 4 < BEAT_SPACING) return null;
      const h = this.body;
      let bars = '';
      let beats = '';
      const left = shown.from - 1;
      const right = shown.from + shown.width + 1;
      for (let k = first; k <= last; k++) {
        const at0 = xOf(k);
        if (at0 > right) break;
        if (at0 >= left) {
          const px = at0.toFixed(1);
          if (((k % 4) + 4) % 4 === 0) bars += `M${px},0V${h}`;
          else if (spacing >= BEAT_SPACING) {
            beats += `M${px},0V${BEAT_TICK}M${px},${h - BEAT_TICK}V${h}`;
          }
        }
      }
      return { bars, beats };
    },
    /**
     * The area a clip's fades take out of it: from its bottom corners up to its fade handles
     *
     * @public
     * @param {Number} fadeIn px
     * @param {Number} fadeOut px
     * @param {Number} w px
     * @returns {String}
     */
    fadesOf(fadeIn, fadeOut, w) {
      const h = this.body;
      let d = '';
      if (fadeIn > 0.5) d += `M0,0L${fadeIn},0L0,${h}Z`;
      if (fadeOut > 0.5) d += `M${w},0L${w - fadeOut},0L${w},${h}Z`;
      return d;
    },
    /**
     * The music lane under a pointer, else null
     *
     * @public
     * @param {MouseEvent} ev
     * @returns {?Number} its id
     */
    // eslint-disable-next-line class-methods-use-this
    laneAt(ev) {
      const row = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-music-lane]');
      return row ? Number(row.dataset.musicLane) : null;
    },
    /**
     * A clip pressed: selected (Ctrl or Shift adds it or takes it out), then, as the pointer
     * travels: moved along the beats and across music lanes, trimmed at an edge, or faded at a
     * top corner, never over another clip; one undo step on release
     *
     * @public
     * @param {MouseEvent} e
     * @param {Object} clip
     * @param {String} mode 'move', 'trim', 'resize', 'fadeIn' or 'fadeOut'
     */
    grab(e, clip, mode) {
      if (e.button !== 0) return;
      const additive = e.ctrlKey || e.metaKey || e.shiftKey;
      this.$emit('select', clip.id, additive);
      if (additive) return;
      const { timeline } = this;
      const bar = this.cell * this.perBar;
      const x0 = e.clientX;
      const from = {
        laneId: clip.laneId,
        start: clip.start,
        length: clip.length,
        offset: clip.offset,
        fadeIn: clip.fadeIn,
        fadeOut: clip.fadeOut,
      };
      const end = from.start + from.length;
      const startPos = timeline.positionAt(from.start);
      const endPos = timeline.positionAt(end);
      // The earliest a trim may start: the file's start, the clip before it
      const others = timeline.audioOf(from.laneId).filter((c) => c.id !== clip.id);
      const before = others.filter((c) => c.end <= from.start + 1e-6)
        .reduce((max, c) => Math.max(max, c.end), 0);
      const earliest = Math.max(before, from.start - from.offset);
      // The fade handles where they were pressed (px from the clip's left and right)
      const drawn = this.clips.find((c) => c.id === clip.id) || { fadeIn: 0, fadeOut: 0 };
      const room = timeline.audioRoom(from.laneId, from.start, clip);
      const latest = from.start + Math.min(clip.fileDuration - from.offset, room);
      // The grid's step at this zoom (finer zoomed in); a move snaps the song's first bar in the
      // clip (else its first beat, else its start) to it
      const grid = snapStep(bar);
      let anchor = 0;
      if (clip.bpm && clip.downbeat !== null) {
        const beat = 60 / clip.bpm;
        const songBar = clip.downbeat + Math.ceil((from.offset - clip.downbeat) / (4 * beat) - 1e-9)
          * 4 * beat;
        const songBeat = clip.downbeat + Math.ceil((from.offset - clip.downbeat) / beat - 1e-9)
          * beat;
        if (songBar - from.offset < from.length) anchor = songBar - from.offset;
        else if (songBeat - from.offset < from.length) anchor = songBeat - from.offset;
      }
      const anchorPos = timeline.positionAt(from.start + anchor);
      let moving = false;
      this.drag = { id: clip.id, to: { ...from } };
      this.session = pointerSession((ev) => {
        if (!this.drag) return;
        const dx = ev.clientX - x0;
        if (!moving) {
          if (Math.abs(dx) + Math.abs(ev.clientY - e.clientY) < DRAG_THRESHOLD) return;
          moving = true;
          this.$utils.setCapture(this.$refs.root, mode === 'move' ? 'grabbing' : 'col-resize');
        }
        const to = { ...this.drag.to };
        const step = ev.altKey ? 0 : grid;
        if (mode === 'move') {
          const snapped = timeline.secondsAt(snapTo(anchorPos + dx / bar, step));
          const start = Math.max(0, snapped - anchor);
          const laneId = this.laneAt(ev) ?? to.laneId;
          if (timeline.audioRoom(laneId, start, clip) >= from.length) {
            to.start = start;
            to.laneId = laneId;
          }
        } else if (mode === 'trim') {
          const wanted = timeline.secondsAt(snapTo(startPos + dx / bar, step));
          const start = Math.min(end - MIN_AUDIO_LENGTH, Math.max(earliest, wanted));
          to.start = start;
          to.offset = from.offset + (start - from.start);
          to.length = end - start;
        } else if (mode === 'resize') {
          const wanted = timeline.secondsAt(snapTo(endPos + dx / bar, step));
          const stop = Math.max(from.start + MIN_AUDIO_LENGTH, Math.min(latest, wanted));
          to.length = stop - from.start;
        } else if (mode === 'fadeIn') {
          const t = timeline.secondsAt(startPos + (drawn.fadeIn + dx) / bar) - from.start;
          const most = from.length - from.fadeOut;
          to.fadeIn = Math.round(Math.min(most, Math.max(0, t)) * 10) / 10;
        } else {
          const t = end - timeline.secondsAt(endPos + (dx - drawn.fadeOut) / bar);
          const most = from.length - from.fadeIn;
          to.fadeOut = Math.round(Math.min(most, Math.max(0, t)) * 10) / 10;
        }
        this.drag = { id: clip.id, to };
      }, () => {
        const to = this.drag ? this.drag.to : from;
        this.drag = null;
        this.session = null;
        const changed = Object.keys(to).some((k) => to[k] !== from[k]);
        if (!changed) return;
        const labels = {
          move: 'Move Audio Clip',
          trim: 'Trim Audio Clip',
          resize: 'Trim Audio Clip',
          fadeIn: 'Fade Audio Clip',
          fadeOut: 'Fade Audio Clip',
        };
        History.step(labels[mode], () => timeline.setAudio(clip, to));
        this.$emit('edited');
      });
    },
    /**
     * Deletes a clip (a right-click; one undo step)
     *
     * @public
     * @param {Object} clip
     */
    remove(clip) {
      History.step('Delete Audio Clip', () => this.timeline.deleteAudio(clip));
      this.$emit('edited');
    },
  },
};
</script>

<style scoped>
/* Over the lane, letting presses on its empty parts reach it (drops, double-clicks) */
.timeline_music {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
/* As a chase clip, in a neutral tint: audio has no group colour */
.timeline_music_clip {
  position: absolute;
  top: 1px;
  bottom: 1px;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: clip; /* not a scroll box: its name can stick */
  border: 1px solid var(--secondary-light);
  border-radius: var(--radius-sm);
  background: var(--primary-light-alt);
  pointer-events: auto;
  cursor: grab;
}
.timeline_music_clip.selected {
  z-index: 6;
  border-color: var(--secondary-lighter);
  box-shadow: 0 0 0 1px var(--secondary-lighter);
}
.timeline_music_head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex: none;
  height: 16px; /* HEAD */
  padding: 0 var(--space-3);
  background: var(--secondary-dark);
}
.timeline_music_label {
  position: sticky;
  left: var(--uikit-timeline-heads);
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-width: 0;
}
.timeline_music_name {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-family: Roboto-medium;
  font-size: var(--font-sm);
  line-height: 16px;
  color: var(--secondary-lighter);
}
.timeline_music_body {
  position: relative;
  flex: 1;
  margin: 2px 0;
}
.timeline_music_svg {
  position: absolute;
  top: 0;
  display: block;
}
/* The song's tempo, in the tempo lane's colour; dimmed with its ? while it is an estimate */
.timeline_music_tempo {
  flex: none;
  font-family: Roboto-medium;
  font-size: var(--font-xs);
  line-height: 16px;
  color: var(--accent-sea-green);
  white-space: nowrap;
}
.timeline_music_tempo.guess {
  opacity: .6;
}
.timeline_music_wave {
  fill: var(--secondary-lighter-alt);
}
/* The song's bars and beats, in the tempo lane's colour */
.timeline_music_bar,
.timeline_music_beat {
  fill: none;
  stroke: var(--accent-sea-green);
  stroke-width: 1px;
}
.timeline_music_bar {
  opacity: .8;
}
.timeline_music_beat {
  opacity: .6;
}
.timeline_music_fade {
  fill: var(--primary-dark);
  opacity: .6;
}
.timeline_music_clip.missing .timeline_music_body {
  margin: 0;
  background: var(--primary-light) var(--idle-stripes);
}
/* A file still read: its stripes move (one tile: 20px stripes at 45°) */
.timeline_music_clip.loading .timeline_music_body {
  margin: 0;
  background: var(--primary-light) var(--idle-stripes);
  background-size: 28.28px 28.28px;
  animation: timeline_music_loading 1s linear infinite;
}
.timeline_music_clip.pending {
  pointer-events: none;
  opacity: .8;
}
@keyframes timeline_music_loading {
  to {
    background-position: 28.28px 0;
  }
}
.timeline_music_status {
  position: absolute;
  font-family: Roboto-Regular;
  top: 50%;
  left: var(--space-3);
  transform: translateY(-50%);
  font-size: var(--font-xs);
  color: var(--secondary-lighter);
  white-space: nowrap;
}
/* The fade handles: small squares at the waveform's top corners, as Ableton's (under the
   header, which keeps its name and tempo in view) */
.timeline_music_handle {
  position: absolute;
  top: 16px; /* HEAD */
  width: 7px;
  height: 7px;
  margin-left: -3px;
  background: var(--secondary-lighter);
  cursor: ew-resize;
}
.timeline_music_edge {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 6px;
  cursor: col-resize;
}
.timeline_music_edge.start {
  right: auto;
  left: 0;
}
</style>
