<template>
  <uk-popup
    v-model="state"
    :header="{ title: 'Spread position' }"
    validate-txt="apply"
    @submit="apply()"
    @input="update()"
  >
    <uk-flex
      v-if="target"
      class="spread_popup spread_position"
      col
      :gap="12"
    >
      <uk-choice
        class="spread_popup_path_shape"
        label="Path"
        :model-value="shape"
        :options="pathShapeOptions"
        @update:model-value="setShape"
      />
      <modifier-spread-map
        :view="view"
        :fixtures="mapFixtures"
        :path="pathLine"
        :points="usedPoints"
        @view="(v) => { view = v; }"
        @move="movePoint"
        @add="addPoint"
      />
      <!-- The whole path: moved, widened (how wide the beams open) and turned -->
      <uk-flex
        :gap="8"
        class="spread_popup_row spread_popup_whole"
      >
        <uk-num-input
          v-for="axis in XYZ"
          :key="axis"
          class="spread_popup_field"
          :class="`spread_popup_centre_${axis}`"
          :label="`Centre ${axis.toUpperCase()} m`"
          :model-value="round(centre[axis])"
          :min="-100"
          :max="100"
          :precision="2"
          @update:model-value="(v) => setCentre(axis, v)"
        />
        <uk-num-input
          class="spread_popup_field spread_popup_width"
          label="Width %"
          :model-value="Math.round(width * 100)"
          :min="0"
          :max="1000"
          :precision="0"
          :disabled="shape === PATH_SHAPES.POINT"
          @update:model-value="setWidth"
        />
        <uk-num-input
          class="spread_popup_field spread_popup_turn"
          label="Turn °"
          :model-value="turn"
          :min="-180"
          :max="180"
          :precision="0"
          :disabled="shape === PATH_SHAPES.POINT"
          @update:model-value="setTurn"
        />
      </uk-flex>
      <!-- The points: typed in place (a press in a field keeps the focus from the list), dragged
        by their grip to reorder -->
      <uk-list
        class="spread_popup_points"
        :items="pointItems"
        draggable
        no-select
        no-highlight
        @reorder="reorder"
      >
        <template #row="{ item }">
          <span
            class="spread_popup_point"
            :class="[`spread_popup_point_${item.index}`, { unused: item.unused }]"
            :title="item.unused ? 'Point uses only A' : null"
          >
            <h4 class="spread_popup_point_name">{{ item.name }}</h4>
            <uk-num-input
              v-for="axis in XYZ"
              :key="axis"
              class="spread_popup_point_field"
              :class="`spread_popup_point_${axis}`"
              :model-value="round(item.point[axis])"
              :min="-100"
              :max="100"
              :precision="2"
              :disabled="item.unused"
              :title="`${axis.toUpperCase()} (m)`"
              @pointerdown.stop
              @click.stop
              @update:model-value="(v) => setPointAxis(item.index, axis, v)"
            />
            <uk-button
              class="spread_popup_remove"
              icon="trash"
              square
              :disabled="points.length <= 1"
              :title="points.length <= 1 ? 'A path keeps at least one point' : 'Removes this point'"
              @click="removePoint(item.index)"
            />
          </span>
        </template>
      </uk-list>
      <p class="spread_popup_note">
        {{ noteText }}
      </p>
    </uk-flex>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';
import {
  PATH_SHAPES, pathPolyline, pathSpots, centreOf, adjustPoints,
} from '@/views/utils/spread';
import {
  rangesOf, fixtureValue, degreesOfValue, beamDirection, onFloor, aimAt,
} from '@/models/DMX/aim';
import { spreadNote } from '@/views/utils/spread.target';
import ModifierSpreadMap from './modifier.spread.map.vue';

/**
 * The axes of a point
 *
 * @constant {Array<String>} XYZ
 */
const XYZ = ['x', 'y', 'z'];

/**
 * A point's letter: A, B, C…
 *
 * @param {Number} index
 * @returns {String}
 */
const letter = (index) => String.fromCharCode(65 + (index % 26));

/**
 * @component ModifierPopupSpreadPosition Pan/Tilt's Spread: the selected fixtures' beams land
 * evenly, in the order they were picked, along a path of points on the stage (Point, Line or
 * Curve), drawn and dragged on a map (top, front or side), typed in a list (reordered by drag),
 * and moved, widened or turned whole. It writes through a spread target (the stage, or the scene
 * being edited) as the operator edits; Apply keeps it, Cancel puts back what the fixtures had
 */
export default {
  name: 'ModifierPopupSpreadPosition',
  compatConfig: {
    MODE: 3,
  },
  components: {
    ModifierSpreadMap,
  },
  mixins: [PopupMixin],
  props: {
    /**
     * Where the spread reads and writes, made by the panel when the popup opens
     */
    target: {
      type: Object,
      default: null,
    },
  },
  data() {
    return {
      XYZ,
      PATH_SHAPES,
      /**
       * The path's points as drawn (each with a stable id, for the list)
       */
      points: [],
      offset: { x: 0, y: 0, z: 0 },
      width: 1,
      turn: 0,
      shape: PATH_SHAPES.LINE,
      view: 'top',
      /**
       * Where each fixture pointed when the popup opened (degrees)
       */
      start: [],
      nextId: 0,
      applied: false,
    };
  },
  computed: {
    fixtures() {
      return this.target ? this.target.fixtures : [];
    },
    pathShapeOptions() {
      return [
        { key: PATH_SHAPES.POINT, label: 'Point', title: 'Every beam lands on A' },
        { key: PATH_SHAPES.LINE, label: 'Line', title: 'Straight from point to point' },
        { key: PATH_SHAPES.CURVE, label: 'Curve', title: 'A smooth curve through the points' },
      ];
    },
    /**
     * The points moved, widened and turned
     *
     * @type {Array<Object>}
     */
    shown() {
      return adjustPoints(this.points, {
        width: this.width, turn: this.turn, offset: this.offset,
      });
    },
    /**
     * The points the path uses: A alone for Point
     *
     * @type {Array<Object>}
     */
    usedPoints() {
      return this.shape === PATH_SHAPES.POINT ? this.shown.slice(0, 1) : this.shown;
    },
    centre() {
      return centreOf(this.usedPoints);
    },
    pathLine() {
      return pathPolyline(this.usedPoints, this.shape);
    },
    pointItems() {
      return this.shown.map((point, index) => ({
        id: this.points[index].id,
        name: letter(index),
        index,
        point,
        unused: this.shape === PATH_SHAPES.POINT && index > 0,
      }));
    },
    /**
     * Where each fixture's beam should land
     *
     * @type {Array<Object>}
     */
    spots() {
      return pathSpots(this.usedPoints, this.shape, this.fixtures.length);
    },
    /**
     * Each fixture's pan and tilt aimed at its spot (degrees), null where out of reach
     *
     * @type {Array<?Object>}
     */
    positions() {
      return this.fixtures.map((fixture, i) => {
        const pose = { position: fixture.position, rotation: fixture.rotation };
        return aimAt(pose, this.spots[i], rangesOf(fixture), this.start[i]);
      });
    },
    mapFixtures() {
      return this.fixtures.map((fixture, i) => {
        const degrees = this.positions[i];
        const angles = degrees
          ? `pan ${Math.round(degrees.pan)}°, tilt ${Math.round(degrees.tilt)}°`
          : "can't reach its spot";
        return {
          key: fixture.id,
          title: `${i + 1}. ${fixture.name}: ${angles}`,
          position: fixture.position,
          target: this.spots[i] || null,
          unreachable: !degrees,
        };
      });
    },
    noteText() {
      return this.target ? spreadNote(this.target) : '';
    },
  },
  watch: {
    modelValue(open) {
      if (open) this.begin();
      else this.finish();
    },
  },
  methods: {
    round(value) {
      return Math.round(value * 100) / 100;
    },
    point(x, y, z = 0) {
      this.nextId += 1;
      return {
        id: this.nextId, x: this.round(x), y: this.round(y), z: this.round(z),
      };
    },
    /**
     * Keeps what the fixtures hold, and starts the path where the first and last beams land
     *
     * @public
     */
    begin() {
      if (!this.target) return;
      this.applied = false;
      this.target.begin();
      this.start = this.fixtures.map((f, i) => degreesOfValue(f, this.target.getPanTilt(i)));
      const landing = (i) => {
        const f = this.fixtures[i];
        return onFloor(f.position, beamDirection(f.rotation, this.start[i], rangesOf(f)));
      };
      const a = landing(0);
      const b = landing(this.fixtures.length - 1);
      this.points = [
        a ? this.point(a.x, a.y) : this.point(-2, 0),
        b ? this.point(b.x, b.y) : this.point(2, 0),
      ];
      this.offset = { x: 0, y: 0, z: 0 };
      this.width = 1;
      this.turn = 0;
    },
    setShape(shape) {
      this.shape = shape;
      this.write();
    },
    /**
     * Applies Centre, Width and Turn to the points, so a point edited by hand doesn't jump
     *
     * @public
     */
    bake() {
      this.points = this.shown.map((p, i) => ({
        id: this.points[i].id, x: this.round(p.x), y: this.round(p.y), z: this.round(p.z),
      }));
      this.offset = { x: 0, y: 0, z: 0 };
      this.width = 1;
      this.turn = 0;
    },
    movePoint({ index, point }) {
      this.bake();
      this.points = this.points.map((p, i) => (i === index ? { ...p, ...point } : p));
      this.write();
    },
    /**
     * A click on an empty spot of the map: a point there, its third axis from the last point
     *
     * @public
     * @param {Object} at the two axes the view shows
     */
    addPoint(at) {
      this.bake();
      const last = this.points[this.points.length - 1] || { x: 0, y: 0, z: 0 };
      const merged = { ...last, ...at };
      this.points = [...this.points, this.point(merged.x, merged.y, merged.z)];
      if (this.shape === PATH_SHAPES.POINT) this.shape = PATH_SHAPES.LINE;
      this.write();
    },
    removePoint(index) {
      if (this.points.length <= 1) return;
      this.bake();
      this.points = this.points.filter((_, i) => i !== index);
      this.write();
    },
    /**
     * A row dragged by its grip: the point moves in the path's order
     *
     * @public
     * @param {{original: Number, final: Number}} move
     */
    reorder({ original, final }) {
      this.bake();
      const points = [...this.points];
      points.splice(final, 0, points.splice(original, 1)[0]);
      this.points = points;
      this.write();
    },
    setPointAxis(index, axis, value) {
      this.bake();
      this.points = this.points
        .map((p, i) => (i === index ? { ...p, [axis]: Number(value) || 0 } : p));
      this.write();
    },
    /**
     * A Centre field: every point moves by the same amount, so the path's middle lands there
     *
     * @public
     * @param {String} axis 'x', 'y' or 'z'
     * @param {Number} value metres
     */
    setCentre(axis, value) {
      const moveBy = (Number(value) || 0) - this.centre[axis];
      this.offset = { ...this.offset, [axis]: this.offset[axis] + moveBy };
      this.write();
    },
    setWidth(value) {
      this.width = Math.max(0, Number(value) || 0) / 100;
      this.write();
    },
    setTurn(value) {
      this.turn = Math.min(Math.max(Number(value) || 0, -180), 180);
      this.write();
    },
    /**
     * Writes every fixture's pan and tilt through the target; one out of reach keeps where it
     * pointed when the popup opened
     *
     * @public
     */
    writeAll() {
      const { positions } = this;
      this.fixtures.forEach((fixture, i) => {
        const degrees = positions[i] || this.start[i];
        if (degrees) this.target.setPanTilt(i, fixtureValue(fixture, degrees));
      });
    },
    write() {
      if (!this.target) return;
      this.writeAll();
      this.$liveTicker?.bump();
    },
    apply() {
      this.applied = true;
      this.target.apply(() => this.writeAll());
      this.$liveTicker?.bump();
      this.close();
    },
    /**
     * Closed without Apply: what the fixtures held comes back
     *
     * @public
     */
    finish() {
      if (!this.applied && this.target) {
        this.target.cancel();
        this.$liveTicker?.bump();
      }
    },
  },
};
</script>

<style scoped>
.spread_popup {
  width: 480px;
  padding: var(--space-5);
}
.spread_popup_row {
  width: 100%;
  align-items: flex-end;
}
.spread_popup_field {
  flex: 1;
  min-width: 0;
}
.spread_popup_points {
  width: 100%;
  max-height: 160px;
}
.spread_popup_point {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  flex: 1;
  min-width: 0;
}
.spread_popup_point.unused {
  opacity: .4;
}
.spread_popup_point_name {
  width: 16px;
  flex-shrink: 0;
}
.spread_popup_point_field {
  flex: 1;
  min-width: 0;
}
.spread_popup_remove {
  flex-shrink: 0;
  min-width: var(--control-height);
  height: var(--control-height);
}
.spread_popup_note {
  display: block;
  color: var(--secondary-light);
}
</style>
