<template>
  <div
    ref="scroll"
    class="uikit_timeline"
    :style="vars"
    @wheel="onWheel"
    @scroll.passive="onScroll"
  >
    <div
      class="uikit_timeline_canvas"
      :style="{ width: `${headsWidth + width}px` }"
    >
      <!-- The ruler, over the rows: a press moves the playhead, a drag up or down zooms -->
      <div class="uikit_timeline_top">
        <div class="uikit_timeline_corner">
          <slot name="corner" />
        </div>
        <div
          ref="ruler"
          class="uikit_timeline_ruler"
          :style="{ width: `${width}px` }"
          @mousedown="pressRuler"
          @dblclick="resetZoom"
        >
          <div
            v-for="label in labels"
            :key="label.tick"
            class="uikit_timeline_label"
            :style="{ left: `${label.tick * cell}px` }"
          >
            {{ label.text }}
          </div>
          <div
            v-if="end !== null && end < ticks"
            class="uikit_timeline_end_grip"
            :style="{ left: `${end * cell}px` }"
          />
          <uk-timeline-playhead
            v-if="position"
            grip
            :position="position"
            :cell="cell"
            @grab="grabPlayhead"
          />
        </div>
      </div>
      <!-- A band under the ruler (the Timeline's tempo lane): sticky with it, a head of its own,
           the grid, the shade after the end and the playhead as the rows have them -->
      <div
        v-if="$slots.band"
        class="uikit_timeline_band"
      >
        <div class="uikit_timeline_band_head">
          <slot name="band-head" />
        </div>
        <div
          class="uikit_timeline_band_track"
          :style="{ width: `${width}px` }"
        >
          <slot
            name="band"
            :cell="cell"
            :width="width"
            :tick-at="tickAt"
          />
          <div
            v-if="end !== null && end < ticks"
            class="uikit_timeline_end"
            :style="{ left: `${end * cell}px` }"
          />
          <uk-timeline-playhead
            v-if="position"
            :position="position"
            :cell="cell"
          />
        </div>
      </div>
      <div class="uikit_timeline_body">
        <div class="uikit_timeline_heads">
          <slot name="heads" />
        </div>
        <div
          ref="rows"
          class="uikit_timeline_rows"
          :class="{ stretch }"
          :style="{ width: `${width}px` }"
        >
          <slot
            name="rows"
            :cell="cell"
            :width="width"
            :tick-at="tickAt"
            :view="view"
          />
          <!-- The grid again over the rows' content, when asked -->
          <div
            v-if="gridOver"
            class="uikit_timeline_grid_over"
          />
          <!-- After the end: the rows go on, shaded -->
          <div
            v-if="end !== null && end < ticks"
            class="uikit_timeline_end"
            :style="{ left: `${end * cell}px` }"
          />
          <uk-timeline-playhead
            v-if="position"
            :position="position"
            :cell="cell"
            :follow="follow"
            :scroller="scroller"
          />
          <slot
            name="overlay"
            :cell="cell"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { GRID_SPACING } from '@/views/utils/snap';
import { pointerSession } from './timeline.gestures';
import UkTimelinePlayhead from './uikit.timeline.playhead.vue';

/** Labels on the ruler are at least this far apart (px) */
const LABEL_SPACING = 48;
/** Grid lines are at least this far apart (px) */
const LINE_SPACING = GRID_SPACING;
/** Pointer travel (px) telling a ruler press from a drag */
const DRAG_THRESHOLD = 3;
/** Ctrl+wheel zooms by this factor a notch */
const WHEEL_FACTOR = 1.15;

/**
 * @component Timeline Rows along time under a ruler, as the chase editor's Sequence and the
 *   Timeline mode draw them: sticky lane heads on the left (`heads` slot), the ruler on top
 *   (labels every quarter, bar or few bars as the zoom allows), the rows (`rows` slot, given
 *   `cell`, `width`, `tickAt(clientX)` and `view`, the stretch worth drawing; give each row the
 *   class `uk_timeline_row` for the grid lines), the stretch after `end` shaded and the maroon
 *   playhead. An optional band between the ruler and the rows stays in view with the ruler
 *   (`band-head` and `band` slots, the latter given what `rows` is; it sets its own height).
 *   `grid-over` draws the lines over the rows' content too. Zoom: drag the ruler up or down
 *   (exponential), or Ctrl+wheel; a double-click on the ruler resets it. A press on the ruler,
 *   or a drag of the playhead's grip, emits `seek`
 * @namespace uikit/timeline
 * @story Default {"ticks":256,"ticksPerBar":64,"end":192}
 */
export default {
  name: 'UkTimeline',
  compatConfig: {
    MODE: 3,
  },
  components: {
    UkTimelinePlayhead,
  },
  props: {
    /**
     * Length shown, in ticks
     */
    ticks: {
      type: Number,
      required: true,
    },
    /**
     * Ticks in a bar (a chase's 64, the Timeline's 16)
     */
    ticksPerBar: {
      type: Number,
      default: 64,
    },
    /**
     * Where the content ends, in ticks (shaded after it), or null
     */
    end: {
      type: Number,
      default: null,
    },
    /**
     * Gives the playhead's position in ticks, read each frame (none: no playhead)
     */
    position: {
      type: Function,
      default: null,
    },
    /**
     * Pixels per tick at zoom 0 (wider when the length fits the view)
     */
    minCell: {
      type: Number,
      default: 10,
    },
    /**
     * Highest zoom (cells this many times wider than `minCell`, plus one)
     */
    maxZoom: {
      type: Number,
      default: 40,
    },
    /**
     * Lane heads' width (px)
     */
    headsWidth: {
      type: Number,
      default: 180,
    },
    /**
     * Whether it scrolls to keep the playhead in view
     */
    follow: Boolean,
    /**
     * Whether rows share the height left (the Sequence), else keep their own
     */
    stretch: Boolean,
    /**
     * Whether the grid's lines are drawn over the rows' content too, faintly (clips that hide the
     * rows still show where the bars and beats fall)
     */
    gridOver: Boolean,
    /**
     * The finest grid line, in ticks (finer than a tick: the Timeline zoomed far in)
     */
    finestLine: {
      type: Number,
      default: 1,
    },
  },
  emits: ['seek'],
  data() {
    return {
      /**
       * Zoom: cells (1 + zoom) times `minCell`
       */
      zoom: 0,
      /**
       * Width the rows have in view (px), measured on resize
       */
      available: 0,
      /**
       * Where the rows are scrolled to (px), in steps of half a view (see `view`)
       */
      scrolled: 0,
    };
  },
  computed: {
    /**
     * Pixels per tick: the zoom's, at least what fits the view (whole pixels from 4 up)
     *
     * @type {Number}
     */
    cell() {
      const fit = this.ticks > 0 ? this.available / this.ticks : 0;
      const cell = Math.max(this.minCell * (1 + this.zoom), fit);
      return cell >= 4 ? Math.round(cell) : cell;
    },
    /**
     * The stretch of the rows worth drawing (px from their start): the view and half a view each
     * side, moving in steps of half a view, so drawings sized to it (long waveforms) are
     * redrawn only now and then while scrolling. `under(x, width)`: whether something there may
     * run under the lane heads within the step (its label has to stick to stay in view)
     *
     * @type {{from: Number, to: Number, under: Function}}
     */
    view() {
      const half = Math.max(200, this.available / 2);
      const from = Math.max(0, this.scrolled - half);
      const { scrolled } = this;
      return {
        from,
        to: from + this.available + 3 * half,
        under: (x, width) => x < scrolled + half && x + width > scrolled,
      };
    },
    /**
     * The rows' width (px)
     *
     * @type {Number}
     */
    width() {
      return this.cell * this.ticks;
    },
    /**
     * Ticks between two ruler labels, the first far enough apart: a half, a quarter… of a
     * sixteenth (zoomed far in, down to the finest line allowed), a sixteenth, a quarter, a bar,
     * then 2, 4, 8… bars
     *
     * @type {Number}
     */
    labelStep() {
      const sixteenth = this.ticksPerBar / 16;
      if (sixteenth * this.cell >= LABEL_SPACING) {
        // Halves of the step while they stay far enough apart and no finer than the grid
        let step = sixteenth;
        while (step / 2 >= this.finestLine - 1e-12 && (step / 2) * this.cell >= LABEL_SPACING
          && step / 2 >= this.ticksPerBar / 1024 - 1e-12) step /= 2;
        if (Number.isInteger(sixteenth) || step < sixteenth) return step;
      }
      let step = this.ticksPerBar / 4;
      if (step * this.cell >= LABEL_SPACING) return step;
      step = this.ticksPerBar;
      while (step * this.cell < LABEL_SPACING) step *= 2;
      return step;
    },
    /**
     * The ruler's labels in the stretch worth drawing (`view`): bar.quarter.sixteenth.64th (the
     * 64ths of the sixteenth, 0 to 63) finer than sixteenths, bar.quarter.sixteenth while
     * sixteenths show, bar.quarter (from 1.0) while quarters show, else the bar
     *
     * @type {Array<{tick: Number, text: String}>}
     */
    labels() {
      const labels = [];
      const { ticksPerBar: perBar, labelStep: step } = this;
      const quarter = perBar / 4;
      const sixteenth = perBar / 16;
      const first = Math.max(0, Math.floor(this.view.from / this.cell / step));
      const to = Math.min(this.ticks, this.view.to / this.cell);
      for (let i = first; i * step < to; i++) {
        const tick = i * step;
        // In 1024ths of a bar (whole: the steps are powers of two of it)
        const u = Math.round((tick / perBar) * 1024);
        const bar = Math.floor(u / 1024) + 1;
        const beat = Math.floor((u % 1024) / 256);
        const six = Math.floor((u % 256) / 64);
        let text = `${bar}`;
        if (step < sixteenth - 1e-9) text = `${bar}.${beat}.${six}.${u % 64}`;
        else if (step < quarter) text = `${bar}.${beat}.${six}`;
        else if (step < perBar) text = `${bar}.${beat}`;
        labels.push({ tick, text });
      }
      return labels;
    },
    /**
     * The grid's sizes for the rows' lines: the finest lines (a tick, a beat, a bar… the first far
     * enough apart) and the labels' lines
     *
     * @type {Object}
     */
    vars() {
      const perBar = this.ticksPerBar;
      const steps = [perBar / 1024, perBar / 256, perBar / 64, 1, perBar / 16, perBar / 4, perBar];
      const minor = steps.filter((s) => s >= this.finestLine - 1e-12)
        .find((s) => s * this.cell >= LINE_SPACING) || this.labelStep;
      return {
        '--uikit-timeline-heads': `${this.headsWidth}px`,
        '--uikit-timeline-minor': `${minor * this.cell}px`,
        '--uikit-timeline-major': `${this.labelStep * this.cell}px`,
      };
    },
  },
  mounted() {
    this.observer = new ResizeObserver(() => this.measure());
    this.observer.observe(this.$refs.scroll);
    this.measure();
  },
  beforeUnmount() {
    if (this.observer) this.observer.disconnect();
    if (this.session) this.session();
  },
  methods: {
    /**
     * Measures the width the rows have in view
     *
     * @public
     */
    measure() {
      const el = this.$refs.scroll;
      if (el) this.available = Math.max(0, el.clientWidth - this.headsWidth);
      this.onScroll();
    },
    /**
     * Notes where the rows are scrolled to, in steps of half a view (`view`)
     *
     * @public
     */
    onScroll() {
      const el = this.$refs.scroll;
      if (!el) return;
      const half = Math.max(200, this.available / 2);
      const scrolled = Math.floor(el.scrollLeft / half) * half;
      if (scrolled !== this.scrolled) this.scrolled = scrolled;
    },
    /**
     * Back to zoom 0
     *
     * @public
     */
    resetZoom() {
      this.zoom = 0;
    },
    /**
     * The scrolling element (Follow, a caller scrolling back to the start)
     *
     * @public
     * @returns {?HTMLElement}
     */
    scrollElement() {
      return this.$refs.scroll || null;
    },
    /**
     * Gives the playhead what it scrolls to follow
     *
     * @public
     * @returns {{el: ?HTMLElement, heads: Number}}
     */
    scroller() {
      return { el: this.$refs.scroll || null, heads: this.headsWidth };
    },
    /**
     * The position under a pointer, in ticks from the rows' start (fractional, at least 0)
     *
     * @public
     * @param {Number} clientX
     * @returns {Number}
     */
    tickAt(clientX) {
      const { left } = this.$refs.rows.getBoundingClientRect();
      return Math.max(0, (clientX - left) / this.cell);
    },
    /**
     * A ruler press: let go where it was, the playhead goes there; dragged sideways it follows
     * the pointer; dragged up or down it zooms
     *
     * @public
     * @param {MouseEvent} e
     */
    pressRuler(e) {
      if (e.button !== 0) return;
      const x0 = e.clientX;
      const y0 = e.clientY;
      const zoom0 = this.zoom;
      let mode = null;
      const height = this.$refs.scroll.clientHeight || 1;
      this.$utils.setCapture(e.currentTarget, 'col-resize');
      this.session = pointerSession((ev) => {
        if (!mode) {
          if (Math.abs(ev.clientY - y0) > DRAG_THRESHOLD) mode = 'zoom';
          else if (Math.abs(ev.clientX - x0) > DRAG_THRESHOLD) mode = 'seek';
        }
        if (mode === 'zoom') {
          // Exponential: the view's height spans the whole range, every pixel the same factor
          const factor = (1 + this.maxZoom) ** ((y0 - ev.clientY) / height);
          this.zoom = Math.min(this.maxZoom, Math.max(0, (1 + zoom0) * factor - 1));
        } else if (mode === 'seek') {
          this.$emit('seek', this.tickAt(ev.clientX));
        }
      }, (ev) => {
        this.session = null;
        if (!mode) this.$emit('seek', this.tickAt(ev.clientX));
      });
    },
    /**
     * The playhead's grip dragged: it follows the pointer
     *
     * @public
     * @param {MouseEvent} e
     */
    grabPlayhead(e) {
      e.stopPropagation();
      this.$utils.setCapture(e.currentTarget, 'col-resize');
      this.session = pointerSession((ev) => this.$emit('seek', this.tickAt(ev.clientX)), () => {
        this.session = null;
      });
    },
    /**
     * Ctrl+wheel zooms around the pointer; the wheel alone scrolls
     *
     * @public
     * @param {WheelEvent} e
     */
    onWheel(e) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const at = this.tickAt(e.clientX);
      const el = this.$refs.scroll;
      const px = at * this.cell - el.scrollLeft;
      const target = this.cell * (e.deltaY < 0 ? WHEEL_FACTOR : 1 / WHEEL_FACTOR);
      this.zoom = Math.min(this.maxZoom, Math.max(0, target / this.minCell - 1));
      this.$nextTick(() => { el.scrollLeft = at * this.cell - px; });
    },
  },
};
</script>

<style scoped>
/* The grid's borders are part of the row and bar pitch the code lays out: they stay 1px,
   whatever --border-width is */
.uikit_timeline {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: auto;
  /* Idle where nothing is: below the rows, beside a short view */
  background: var(--primary-light) var(--idle-stripes);
}
.uikit_timeline_canvas {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 100%;
  min-height: 100%;
}
.uikit_timeline_top {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  flex: none;
  height: 25px; /* the ruler: part of the rows' pitch */
}
.uikit_timeline_corner {
  position: sticky;
  left: 0;
  z-index: 2;
  display: flex;
  align-items: stretch;
  flex: none;
  width: var(--uikit-timeline-heads);
  box-sizing: border-box;
  background: var(--primary-light);
  border-right: 1px solid var(--primary-dark);
  border-bottom: 1px solid var(--primary-dark);
}
.uikit_timeline_ruler {
  position: relative;
  flex: none;
  overflow: hidden;
  box-sizing: border-box;
  background-color: var(--primary-lighter-alt);
  border-bottom: 1px solid var(--primary-dark);
  cursor: zoom-in;
}
.uikit_timeline_ruler:active {
  cursor: row-resize;
}
.uikit_timeline_label {
  position: absolute;
  top: 5px;
  height: 100%;
  padding: var(--space-1) var(--space-4);
  box-sizing: content-box;
  border-left: 1px solid var(--secondary-light);
  font-family: Roboto-medium;
  font-size: var(--font-sm);
  line-height: 5px;
  color: var(--secondary-lighter);
  white-space: nowrap;
  pointer-events: none;
}
.uikit_timeline_end_grip {
  position: absolute;
  top: 2px;
  width: 10px;
  height: 10px;
  margin-left: -6px;
  transform: rotate(45deg);
  background: rgba(231, 231, 231, 0.281);
  pointer-events: none;
}
.uikit_timeline_band {
  position: sticky;
  top: 25px; /* under the ruler */
  z-index: 19; /* under the ruler, over the heads and rows scrolled under it */
  display: flex;
  flex: none;
  border-bottom: 1px solid var(--primary-dark); /* part of the rows' pitch */
}
.uikit_timeline_band_head {
  position: sticky;
  left: 0;
  z-index: 2;
  display: flex;
  flex: none;
  width: var(--uikit-timeline-heads);
  box-sizing: border-box;
  background: var(--primary-light);
  border-right: 1px solid var(--primary-dark);
}
/* Solid, with the rows' grid lines */
.uikit_timeline_band_track {
  position: relative;
  flex: none;
  background-color: var(--primary-light-alt);
  background-image:
    linear-gradient(to right, var(--secondary-light) 1px, transparent 1px),
    linear-gradient(to right, var(--primary-dark) 1px, transparent 1px);
  background-size: var(--uikit-timeline-major) 100%, var(--uikit-timeline-minor) 100%;
}
.uikit_timeline_body {
  position: relative;
  display: flex;
  flex: 1;
}
.uikit_timeline_heads {
  position: sticky;
  left: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  flex: none;
  width: var(--uikit-timeline-heads);
  /* Idle below the heads (each head paints its own) */
  background: var(--primary-light) var(--idle-stripes);
  border-right: 1px solid var(--primary-dark);
  box-sizing: border-box;
}
.uikit_timeline_rows {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: none;
}
/* A row: the finest lines, and lighter ones at each label */
.uikit_timeline_rows :slotted(.uk_timeline_row) {
  position: relative;
  box-sizing: border-box;
  flex: none;
  min-height: var(--row-height-tall);
  border-bottom: 1px solid var(--primary-dark);
  /* Solid: the idle stripes behind never show through (the tint over its own base) */
  background-color: var(--primary-light);
  background-image:
    linear-gradient(to right, var(--secondary-light) 1px, transparent 1px),
    linear-gradient(to right, var(--primary-dark) 1px, transparent 1px),
    linear-gradient(var(--secondary-darker), var(--secondary-darker));
  background-size: var(--uikit-timeline-major) 100%, var(--uikit-timeline-minor) 100%, 100% 100%;
}
.uikit_timeline_rows.stretch :slotted(.uk_timeline_row) {
  flex: 1 0 auto;
}
.uikit_timeline_rows :slotted(.uk_timeline_row:nth-child(odd)) {
  background-color: var(--primary-light-alt);
  background-image:
    linear-gradient(to right, var(--secondary-light) 1px, transparent 1px),
    linear-gradient(to right, var(--primary-dark) 1px, transparent 1px);
}
/* The grid over the rows' content, faint (a hint of where bars fall, never a cut through a clip):
   a light pixel at each label, fainter on the finest lines; never in the way of a press */
.uikit_timeline_grid_over {
  position: absolute;
  inset: 0;
  z-index: 8; /* over the clips (a selected one too), under the end's shade */
  background-image:
    linear-gradient(to right, var(--secondary-dark) 1px, transparent 1px),
    linear-gradient(to right, var(--secondary-darker) 1px, transparent 1px);
  background-size: var(--uikit-timeline-major) 100%, var(--uikit-timeline-minor) 100%;
  pointer-events: none;
}
.uikit_timeline_end {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 9; /* over the clips, under the sticky heads */
  /* Shaded after the end, the rows and their items still seen through */
  background: var(--timeline-past-end);
  mix-blend-mode: hard-light;
  border-left: 1px dashed rgba(231, 231, 231, 0.281);
  pointer-events: none;
}
</style>
