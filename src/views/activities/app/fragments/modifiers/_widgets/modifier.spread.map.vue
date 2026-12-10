<template>
  <div class="spread_map">
    <svg
      ref="svg"
      class="spread_map_svg"
      :viewBox="`0 0 ${SIZE.w} ${SIZE.h}`"
      preserveAspectRatio="xMidYMid meet"
      @pointerdown="pressBackground"
      @wheel.prevent="wheel"
    >
      <!-- A 1 m grid -->
      <line
        v-for="line in grid"
        :key="line.key"
        class="spread_map_grid"
        :class="{ zero: line.zero }"
        :x1="line.x1"
        :y1="line.y1"
        :x2="line.x2"
        :y2="line.y2"
      />
      <text
        v-for="side in sides"
        :key="side.key"
        class="spread_map_side"
        :x="side.x"
        :y="side.y"
        :text-anchor="side.anchor"
      >{{ side.text }}</text>
      <!-- The path -->
      <polyline
        v-if="drawnPath.length > 1"
        class="spread_map_path"
        :points="drawnPath.map((p) => `${p.x},${p.y}`).join(' ')"
      />
      <!-- From each fixture to where its beam goes -->
      <g
        v-for="(fixture, i) in drawn"
        :key="fixture.key"
      >
        <line
          v-if="fixture.target"
          class="spread_map_beam"
          :class="{ unreachable: fixture.unreachable }"
          :x1="fixture.x"
          :y1="fixture.y"
          :x2="fixture.target.x"
          :y2="fixture.target.y"
        />
        <circle
          v-if="fixture.target"
          class="spread_map_landing"
          :class="{ unreachable: fixture.unreachable }"
          :cx="fixture.target.x"
          :cy="fixture.target.y"
          r="3"
        />
        <circle
          class="spread_map_fixture"
          :class="{ unreachable: fixture.unreachable }"
          :cx="fixture.x"
          :cy="fixture.y"
          r="5"
        >
          <title>{{ fixture.title }}</title>
        </circle>
        <text
          class="spread_map_number"
          :x="fixture.x"
          :y="fixture.y - 8"
        >{{ i + 1 }}</text>
      </g>
      <!-- The path's points: dragged -->
      <g
        v-for="(point, index) in drawnPoints"
        :key="index"
        class="spread_map_point"
        :class="`spread_map_point_${index}`"
        @pointerdown.stop.prevent="startDrag(index, $event)"
      >
        <circle
          :cx="point.x"
          :cy="point.y"
          r="8"
        />
        <text
          :x="point.x"
          :y="point.y + 3.5"
        >{{ letter(index) }}</text>
      </g>
    </svg>
    <!-- Floating over the map: the view (top-left), the zoom (top-right) -->
    <uk-choice
      class="spread_map_views"
      :model-value="view"
      :options="viewOptions"
      @update:model-value="(v) => $emit('view', v)"
    />
    <uk-flex
      class="spread_map_zoom"
      :gap="4"
    >
      <uk-button
        class="spread_map_zoom_out"
        label="−"
        square
        title="Zoom out (or the mouse wheel)"
        @click="zoomBy(1 / ZOOM_STEP)"
      />
      <uk-button
        class="spread_map_zoom_in"
        label="+"
        square
        title="Zoom in (or the mouse wheel)"
        @click="zoomBy(ZOOM_STEP)"
      />
      <uk-button
        class="spread_map_fit"
        label="fit"
        square
        :disabled="!manual"
        title="Fit the fixtures and the path again"
        @click="fit()"
      />
    </uk-flex>
  </div>
</template>

<script>
/**
 * The map's drawing size (SVG units)
 *
 * @constant {Object} SIZE
 */
const SIZE = Object.freeze({ w: 440, h: 220 });

/**
 * Room around what is fitted (metres)
 *
 * @constant {Number} MARGIN
 */
const MARGIN = 1.5;

/**
 * One zoom step (a factor)
 *
 * @constant {Number} ZOOM_STEP
 */
const ZOOM_STEP = 1.4;

/**
 * A press that moves less than this (SVG units) is a click
 *
 * @constant {Number} CLICK_SLOP
 */
const CLICK_SLOP = 4;

/**
 * The map's views: which stage axes run across and up
 *
 * @constant {Object} VIEWS
 */
export const VIEWS = Object.freeze({
  TOP: {
    key: 'top', label: 'Top', across: 'x', up: 'y',
  },
  FRONT: {
    key: 'front', label: 'Front', across: 'x', up: 'z',
  },
  SIDE: {
    key: 'side', label: 'Side', across: 'y', up: 'z',
  },
});

/**
 * @component ModifierSpreadMap The stage for Pan/Tilt's Spread popup, seen from above (Top: Back
 * up), from the audience (Front) or from the side (Side): a 1 m grid, each fixture (numbered in
 * selection order) and where its beam goes (red when it can't reach it), the path and its points.
 * A point is dragged (`move`: `{ index, point }`), a click on an empty spot adds one (`add`), a
 * drag on an empty spot moves the view, the wheel and − / + zoom, Fit fits everything again
 */
export default {
  name: 'ModifierSpreadMap',
  compatConfig: {
    MODE: 3,
  },
  props: {
    /**
     * VIEWS key
     */
    view: {
      type: String,
      default: VIEWS.TOP.key,
    },
    /**
     * `{ key, title, position, target: ?{x, y, z}, unreachable }` per fixture (metres)
     */
    fixtures: {
      type: Array,
      default: () => [],
    },
    /**
     * The path as a polyline (metres)
     */
    path: {
      type: Array,
      default: () => [],
    },
    /**
     * The path's points (metres)
     */
    points: {
      type: Array,
      default: () => [],
    },
  },
  emits: ['move', 'add', 'view'],
  data() {
    return {
      SIZE,
      ZOOM_STEP,
      /**
       * A view set by hand (zoom or move), else null: the map fits what it shows
       */
      manual: null,
      /**
       * The view kept while a point is dragged
       */
      frozen: null,
    };
  },
  computed: {
    axes() {
      return Object.values(VIEWS).find((v) => v.key === this.view) || VIEWS.TOP;
    },
    viewOptions() {
      return Object.values(VIEWS).map((v) => ({ key: v.key, label: v.label }));
    },
    /**
     * The fitted view: every fixture, beam end and point, with a margin
     *
     * @type {{across: Number, up: Number, scale: Number}} the top-left corner, units per metre
     */
    fitted() {
      const { across, up } = this.axes;
      const a = [0];
      const u = [0];
      const add = (p) => {
        if (!p) return;
        a.push(p[across]);
        u.push(p[up]);
      };
      this.fixtures.forEach((f) => {
        add(f.position);
        add(f.target);
      });
      this.points.forEach(add);
      const minA = Math.min(...a) - MARGIN;
      const maxA = Math.max(...a) + MARGIN;
      const minU = Math.min(...u) - MARGIN;
      const maxU = Math.max(...u) + MARGIN;
      const scale = Math.min(SIZE.w / (maxA - minA), SIZE.h / (maxU - minU));
      return {
        across: (minA + maxA) / 2 - SIZE.w / 2 / scale,
        up: (minU + maxU) / 2 + SIZE.h / 2 / scale,
        scale,
      };
    },
    shown() {
      return this.frozen || this.manual || this.fitted;
    },
    drawn() {
      return this.fixtures.map((f) => ({
        key: f.key,
        title: f.title,
        unreachable: f.unreachable,
        ...this.toMap(f.position),
        target: f.target ? this.toMap(f.target) : null,
      }));
    },
    drawnPath() {
      return this.path.map((p) => this.toMap(p));
    },
    drawnPoints() {
      return this.points.map((p) => this.toMap(p));
    },
    /**
     * What the map's edges face, as the Position Tool names them
     *
     * @type {Array<Object>}
     */
    sides() {
      const mid = { x: SIZE.w / 2, y: SIZE.h / 2 };
      if (this.axes.key === 'top') {
        return [
          {
            key: 't', text: 'Back', x: mid.x, y: 12, anchor: 'middle',
          },
          {
            key: 'b', text: 'Audience', x: mid.x, y: SIZE.h - 4, anchor: 'middle',
          },
        ];
      }
      if (this.axes.key === 'front') {
        return [{
          key: 'b', text: 'Seen from the audience', x: 6, y: SIZE.h - 4, anchor: 'start',
        }];
      }
      return [
        {
          key: 'l', text: 'Audience', x: 6, y: SIZE.h - 4, anchor: 'start',
        },
        {
          key: 'r', text: 'Back', x: SIZE.w - 6, y: SIZE.h - 4, anchor: 'end',
        },
      ];
    },
    /**
     * Grid lines every metre (fewer when zoomed out), the 0 lines marked
     *
     * @type {Array<Object>}
     */
    grid() {
      const { across, up, scale } = this.shown;
      const step = [1, 2, 5, 10, 20].find((s) => s * scale >= 12) || 50;
      const lines = [];
      const right = across + SIZE.w / scale;
      const bottom = up - SIZE.h / scale;
      for (let m = Math.ceil(across / step) * step; m <= right; m += step) {
        const at = (m - across) * scale;
        lines.push({
          key: `a${m}`, zero: m === 0, x1: at, x2: at, y1: 0, y2: SIZE.h,
        });
      }
      for (let m = Math.ceil(bottom / step) * step; m <= up; m += step) {
        const at = (up - m) * scale;
        lines.push({
          key: `u${m}`, zero: m === 0, x1: 0, x2: SIZE.w, y1: at, y2: at,
        });
      }
      return lines;
    },
  },
  watch: {
    view() {
      this.manual = null;
    },
  },
  methods: {
    letter(index) {
      return String.fromCharCode(65 + (index % 26));
    },
    /**
     * Stage metres to map units
     *
     * @public
     * @param {{x: Number, y: Number, z: Number}} point
     * @returns {{x: Number, y: Number}}
     */
    toMap(point) {
      const { across, up, scale } = this.shown;
      return {
        x: ((point[this.axes.across] || 0) - across) * scale,
        y: (up - (point[this.axes.up] || 0)) * scale,
      };
    },
    /**
     * A pointer position in map units
     *
     * @public
     * @param {PointerEvent} e
     * @returns {{u: Number, v: Number}}
     */
    unitsOf(e) {
      const rect = this.$refs.svg.getBoundingClientRect();
      const ratio = Math.min(rect.width / SIZE.w, rect.height / SIZE.h);
      return {
        u: (e.clientX - rect.left - (rect.width - SIZE.w * ratio) / 2) / ratio,
        v: (e.clientY - rect.top - (rect.height - SIZE.h * ratio) / 2) / ratio,
      };
    },
    /**
     * A pointer position on the stage: the two axes the view shows, rounded to centimetres
     *
     * @public
     * @param {PointerEvent} e
     * @returns {Object} `{ [across]: Number, [up]: Number }`
     */
    toStage(e) {
      const { u, v } = this.unitsOf(e);
      const { across, up, scale } = this.shown;
      const round = (n) => Math.round(n * 100) / 100;
      return {
        [this.axes.across]: round(across + u / scale),
        [this.axes.up]: round(up - v / scale),
      };
    },
    startDrag(index, e) {
      this.frozen = { ...this.shown };
      const move = (event) => this.$emit('move', { index, point: this.toStage(event) });
      const stop = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', stop);
        this.frozen = null;
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', stop);
      move(e);
    },
    /**
     * A press on an empty spot: a click adds a point there, a drag moves the view
     *
     * @public
     * @param {PointerEvent} e
     */
    pressBackground(e) {
      const start = this.unitsOf(e);
      const from = { ...this.shown };
      let dragged = false;
      const move = (event) => {
        const now = this.unitsOf(event);
        const du = now.u - start.u;
        const dv = now.v - start.v;
        if (!dragged && Math.hypot(du, dv) < CLICK_SLOP) return;
        dragged = true;
        this.manual = {
          across: from.across - du / from.scale,
          up: from.up + dv / from.scale,
          scale: from.scale,
        };
      };
      const stop = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', stop);
        if (!dragged) this.$emit('add', this.toStage(e));
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', stop);
    },
    /**
     * Zooms by a factor around a map point (the middle by default)
     *
     * @public
     * @param {Number} factor more than 1 zooms in
     * @param {{u: Number, v: Number}} [at]
     */
    zoomBy(factor, at = { u: SIZE.w / 2, v: SIZE.h / 2 }) {
      const { across, up, scale } = this.shown;
      const next = Math.min(Math.max(scale * factor, 2), 400);
      const pointA = across + at.u / scale;
      const pointU = up - at.v / scale;
      this.manual = {
        across: pointA - at.u / next,
        up: pointU + at.v / next,
        scale: next,
      };
    },
    wheel(e) {
      this.zoomBy(e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, this.unitsOf(e));
    },
    fit() {
      this.manual = null;
    },
  },
};
</script>

<style scoped>
.spread_map {
  position: relative;
  width: 100%;
}
/* The view and zoom float in the map's top corners */
.spread_map_views {
  position: absolute;
  top: var(--space-3);
  left: var(--space-3);
  width: 180px;
}
.spread_map_zoom {
  position: absolute;
  top: var(--space-3);
  right: var(--space-3);
}
.spread_map_zoom .uikit_button {
  min-width: 0;
  padding: 0 var(--space-4);
}
.spread_map_svg {
  display: block;
  width: 100%;
  height: auto;
  background: var(--primary-dark-alt);
  border: var(--border-width) solid var(--primary-dark);
  user-select: none;
  cursor: crosshair;
}
/* Grid, path and beams are drawing, not borders: they stay 1px */
.spread_map_grid {
  stroke: var(--primary-dark);
  stroke-width: 1;
}
.spread_map_grid.zero {
  stroke: var(--secondary-darker);
}
.spread_map_side {
  fill: var(--secondary-light);
  font-family: Roboto-Medium;
  font-size: 10px;
  text-transform: uppercase;
}
.spread_map_path {
  fill: none;
  stroke: var(--accent-gold);
  stroke-width: 1.5;
  stroke-dasharray: 4 3;
}
.spread_map_beam {
  stroke: var(--accent-blue);
  stroke-width: 1;
  opacity: .6;
}
.spread_map_landing {
  fill: var(--accent-blue);
}
.spread_map_fixture {
  fill: var(--secondary-lighter);
  stroke: var(--primary-dark);
  stroke-width: 1;
}
.spread_map_fixture.unreachable,
.spread_map_landing.unreachable {
  fill: var(--accent-red);
}
.spread_map_beam.unreachable {
  stroke: var(--accent-red);
}
.spread_map_number {
  fill: var(--secondary-light);
  font-family: Roboto-Medium;
  font-size: 9px;
  text-anchor: middle;
}
.spread_map_point {
  cursor: grab;
}
.spread_map_point circle {
  fill: var(--accent-gold);
  stroke: var(--primary-dark);
  stroke-width: 1;
}
.spread_map_point text {
  fill: var(--primary-dark);
  font-family: Roboto-Bold;
  font-size: 10px;
  text-anchor: middle;
  pointer-events: none;
}
</style>
