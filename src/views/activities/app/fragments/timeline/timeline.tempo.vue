<template>
  <div
    ref="lane"
    class="timeline_tempo"
    :style="{ height: `${height}px` }"
  >
    <!-- The tempo lane's automation, as Ableton draws it: a line through the tempo points, flat
         before the first and after the last, a dot and the BPM at each point -->
    <svg
      class="timeline_tempo_svg"
      xmlns="http://www.w3.org/2000/svg"
      :width="width"
      :height="height"
      @mousedown.self="$emit('select', null)"
      @dblclick.self="addAt"
    >
      <path
        class="timeline_tempo_fill"
        :class="{ idle: !drawn.length }"
        :d="paths.fill"
      />
      <path
        class="timeline_tempo_line"
        :class="{ idle: !drawn.length }"
        :d="paths.line"
      />
      <g
        v-for="p in drawn"
        :key="p.id"
        class="timeline_tempo_point"
        :class="{ selected: p.id === selected }"
        @mousedown.stop="(e) => grab(e, p.point)"
        @dblclick.stop="$emit('edit', p.point)"
        @contextmenu.prevent="remove(p.point)"
      >
        <title>{{ p.title }}</title>
        <circle
          class="timeline_tempo_hit"
          :cx="p.x"
          :cy="p.y"
          r="8"
        />
        <circle
          class="timeline_tempo_dot"
          :cx="p.x"
          :cy="p.y"
          r="3.5"
        />
      </g>
    </svg>
    <!-- Each point's BPM, in the ruler's type on a solid chip -->
    <span
      v-for="p in drawn"
      :key="p.id"
      class="timeline_tempo_bpm"
      :class="{ selected: p.id === selected, left: p.left, below: p.below }"
      :style="{ left: `${p.x}px`, top: `${p.y}px` }"
    >{{ p.bpm }}</span>
  </div>
</template>

<script>
import History from '@/models/DMX/history';
import { TEMPO_RANGE } from '@/models/DMX/timeline.model';
import { pointerSession } from '@/views/components/uikit/timeline/timeline.gestures';

/** What a drag snaps to, in bars (a beat) */
const BEAT = 1 / 4;
/** Room kept above the highest and below the lowest point (px) */
const PAD = 8;
/** The narrowest BPM scale */
const MIN_SPAN = 40;
/** Pointer travel (px) telling a drag from a click */
const DRAG_THRESHOLD = 3;
/** Height a BPM label takes above its dot (px): closer to the top, it goes below */
const LABEL_ROOM = 22;

/** A position in bars snapped to the beat, at least 0 */
const onBeat = (bars) => Math.max(0, Math.round(bars / BEAT) * BEAT);

/** A whole BPM in range */
const wholeBpm = (bpm) => Math.min(TEMPO_RANGE[1], Math.max(TEMPO_RANGE[0], Math.round(bpm)));

/** bar.beat from 1, as the ruler's corner reads it */
const barBeat = (at) => {
  const beats = Math.round(at / BEAT);
  return `${Math.floor(beats / 4) + 1}.${(beats % 4) + 1}`;
};

/** A BPM as written: whole, else to a hundredth */
const bpmText = (bpm) => String(Math.round(bpm * 100) / 100);

/**
 * The BPM scale fitting tempo points: their lowest to highest with a margin, at least
 * `MIN_SPAN` wide (around the show's own BPM with none)
 *
 * @param {Array<Object>} points `{ bpm }`
 * @param {Number} own the show's BPM
 * @returns {{lo: Number, hi: Number}} BPM at the lane's bottom and top
 */
export function fitScale(points, own) {
  const values = points.length ? points.map((p) => p.bpm) : [own];
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  const margin = Math.max(5, (hi - lo) * 0.15);
  lo -= margin;
  hi += margin;
  if (hi - lo < MIN_SPAN) {
    const mid = (hi + lo) / 2;
    lo = mid - MIN_SPAN / 2;
    hi = mid + MIN_SPAN / 2;
  }
  return { lo: Math.floor(lo), hi: Math.ceil(hi) };
}

/**
 * @component The Timeline's tempo lane, in `uk-timeline`'s band: the timeline's tempo points on
 * a BPM scale (`scale`), joined by lines the tempo ramps along (two on one beat: a jump), drawn
 * in pixels. A press selects a point (`select`), a drag moves it along the beats and up or down
 * in BPM between its neighbours (`freeze` while dragging, so the scale holds), a double-click
 * edits it (`edit`), a right-click deletes it; a double-click on the lane adds a point there.
 * Each edit is one undo step, then `edited`
 */
export default {
  name: 'TimelineTempo',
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
     * The lane's width (px): the last point's tempo holds to it
     */
    width: {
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
     * The BPM at the lane's bottom and top (`fitScale`)
     */
    scale: {
      type: Object,
      required: true,
    },
    /**
     * The pointer's position in ticks (`uk-timeline`'s `tickAt`)
     */
    tickAt: {
      type: Function,
      required: true,
    },
    /**
     * The id of the point selected, or null
     */
    selected: {
      type: Number,
      default: null,
    },
  },
  emits: ['select', 'edit', 'edited', 'freeze'],
  data() {
    return {
      /**
       * The point being dragged: { id, at (bars), bpm }
       */
      drag: null,
    };
  },
  computed: {
    /**
     * The points as drawn, in order (the one dragged where it is going)
     *
     * @type {Array<Object>}
     */
    drawn() {
      const bar = this.cell * this.perBar;
      const { tempos } = this.timeline;
      return tempos.map((point, i) => {
        const moving = this.drag && this.drag.id === point.id;
        const at = moving ? this.drag.at : point.at;
        const bpm = moving ? this.drag.bpm : point.bpm;
        const x = at * bar;
        const y = this.yOf(bpm);
        return {
          id: point.id,
          point,
          bpm: bpmText(bpm),
          x,
          y,
          // A jump's arriving point writes its BPM on the left; near the top, below its dot
          left: !!(tempos[i + 1] && tempos[i + 1].at === point.at),
          below: y < LABEL_ROOM,
          title: `${bpmText(bpm)} BPM at ${barBeat(at)}: drag to move, double-click to edit, `
            + 'right-click to delete',
        };
      });
    },
    /**
     * The line through the points (flat to the lane's ends) and the area under it; with no
     * points, a flat line at the show's BPM
     *
     * @type {{line: String, fill: String}}
     */
    paths() {
      const { drawn, width, height } = this;
      if (!drawn.length) {
        const y = this.yOf(this.timeline.bpmAt(0));
        return { line: `M0,${y}H${width}`, fill: '' };
      }
      const line = `M0,${drawn[0].y}${drawn.map((p) => `L${p.x},${p.y}`).join('')}`
        + `H${Math.max(width, drawn[drawn.length - 1].x)}`;
      return { line, fill: `${line}V${height}H0Z` };
    },
  },
  beforeUnmount() {
    if (this.session) this.session();
  },
  methods: {
    /**
     * Where a tempo is drawn (px from the lane's top)
     *
     * @public
     * @param {Number} bpm
     * @returns {Number}
     */
    yOf(bpm) {
      const { lo, hi } = this.scale;
      return PAD + ((hi - bpm) / (hi - lo)) * (this.height - 2 * PAD);
    },
    /**
     * The tempo at a height (px from the lane's top), a whole BPM in range
     *
     * @public
     * @param {Number} y
     * @returns {Number}
     */
    bpmOf(y) {
      const { lo, hi } = this.scale;
      return wholeBpm(hi - ((y - PAD) / (this.height - 2 * PAD)) * (hi - lo));
    },
    /**
     * A double-click on the lane: a point there, at the beat and BPM under the pointer (one undo
     * step)
     *
     * @public
     * @param {MouseEvent} e
     */
    addAt(e) {
      const { top } = e.currentTarget.getBoundingClientRect();
      const at = onBeat(Math.floor(this.tickAt(e.clientX) / (this.perBar * BEAT)) * BEAT);
      const bpm = this.bpmOf(e.clientY - top);
      const point = History.step('Add Tempo Point', () => this.timeline.addTempo({ at, bpm }));
      this.$emit('select', point.id);
      this.$emit('edited');
    },
    /**
     * A point pressed: selected, then dragged along the beats (between its neighbours) and up or
     * down in BPM while the button is held, on the scale it had when pressed; one undo step on
     * release
     *
     * @public
     * @param {MouseEvent} e
     * @param {Object} point
     */
    grab(e, point) {
      if (e.button !== 0) return;
      this.$emit('select', point.id);
      this.$emit('freeze', true);
      const { clientX: x0, clientY: y0 } = e;
      const from = { at: point.at, bpm: point.bpm };
      const bar = this.cell * this.perBar;
      const perPx = (this.scale.hi - this.scale.lo) / (this.height - 2 * PAD);
      let moving = false;
      this.drag = { id: point.id, ...from };
      this.session = pointerSession((ev) => {
        if (!this.drag) return;
        if (!moving) {
          // A drag only once the pointer travels: a click or a double-click stays on the point
          if (Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < DRAG_THRESHOLD) return;
          moving = true;
          // The lane's element: the capture takes HTML elements only, not the SVG point
          this.$utils.setCapture(this.$refs.lane, 'grabbing');
        }
        this.drag = {
          id: point.id,
          at: this.timeline.tempoRoom(point, from.at + (ev.clientX - x0) / bar),
          bpm: ev.clientY === y0 ? from.bpm : wholeBpm(from.bpm - (ev.clientY - y0) * perPx),
        };
      }, () => {
        const { at, bpm } = this.drag || from;
        this.drag = null;
        this.session = null;
        this.$emit('freeze', false);
        if (at === from.at && bpm === from.bpm) return;
        History.step('Move Tempo Point', () => this.timeline.setTempo(point, { at, bpm }));
        this.$emit('edited');
      });
    },
    /**
     * Deletes a point (one undo step)
     *
     * @public
     * @param {Object} point
     */
    remove(point) {
      History.step('Delete Tempo Point', () => this.timeline.deleteTempo(point));
      if (point.id === this.selected) this.$emit('select', null);
      this.$emit('edited');
    },
  },
};
</script>

<style scoped>
.timeline_tempo {
  position: relative;
}
.timeline_tempo_svg {
  display: block;
}
/* In the BPM pulse's colour: the line, a faint area under it */
.timeline_tempo_line {
  fill: none;
  stroke: var(--accent-sea-green);
  stroke-width: 1.5;
  pointer-events: none;
}
.timeline_tempo_line.idle {
  stroke: var(--secondary-light);
  stroke-dasharray: 4 4;
}
.timeline_tempo_fill {
  fill: var(--accent-sea-green);
  opacity: .08;
  pointer-events: none;
}
.timeline_tempo_point {
  cursor: grab;
}
.timeline_tempo_hit {
  fill: transparent;
}
.timeline_tempo_dot {
  fill: var(--primary-light);
  stroke: var(--accent-sea-green);
  stroke-width: 1.5;
}
.timeline_tempo_point:hover .timeline_tempo_dot,
.timeline_tempo_point.selected .timeline_tempo_dot {
  fill: var(--accent-sea-green);
}
.timeline_tempo_point.selected .timeline_tempo_dot {
  stroke: var(--secondary-lighter);
}
/* As the ruler's labels, on the lane's colour so the line never crosses them */
.timeline_tempo_bpm {
  position: absolute;
  padding: 0 var(--space-2);
  transform: translate(var(--space-3), calc(-100% - var(--space-2)));
  border-radius: var(--radius-sm);
  background: var(--primary-light-alt);
  font-family: Roboto-medium;
  font-size: var(--font-sm);
  line-height: 16px; /* the chip's height */
  color: var(--secondary-lighter);
  white-space: nowrap;
  pointer-events: none;
}
.timeline_tempo_bpm.left {
  transform: translate(calc(-100% - var(--space-3)), calc(-100% - var(--space-2)));
}
.timeline_tempo_bpm.below {
  transform: translate(var(--space-3), var(--space-2));
}
.timeline_tempo_bpm.left.below {
  transform: translate(calc(-100% - var(--space-3)), var(--space-2));
}
.timeline_tempo_bpm.selected {
  color: var(--primary-light);
  background: var(--accent-sea-green);
}
</style>
