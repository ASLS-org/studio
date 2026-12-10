<template>
  <uk-popup
    v-model="state"
    :header="{ title: 'Spread colour' }"
    validate-txt="apply"
    @submit="apply()"
    @input="update()"
  >
    <uk-flex
      v-if="target"
      class="spread_popup spread_colour"
      col
      :gap="12"
    >
      <uk-choice
        v-if="hasCells"
        class="spread_popup_over"
        label="Over"
        :model-value="over"
        :options="overOptions"
        @update:model-value="pickOver"
      />
      <uk-flex
        col
        :gap="4"
        class="spread_popup_full"
      >
        <div class="label">
          Gradient: click to add a stop, drag one to move it
        </div>
        <modifier-spread-gradient
          :stops="stops"
          :selected="stopIndex"
          :ticks="ticks"
          @add="addStop"
          @select="(i) => { stopIndex = i; }"
          @move="moveStop"
        />
      </uk-flex>
      <uk-flex
        :gap="8"
        class="spread_popup_row spread_popup_stop"
      >
        <uk-color-input
          class="spread_popup_field"
          :label="`Stop ${stopIndex + 1}`"
          :model-value="toHex(stops[stopIndex].rgb)"
          @update:model-value="setStopHex"
        />
        <uk-select-input
          class="spread_popup_field spread_popup_preset"
          label="Preset"
          placeholder="Pick a colour preset"
          :model-value="-1"
          :options="presetOptions"
          :disabled="!colourPresets.length"
          @input="setStopPreset"
        />
        <uk-button
          class="spread_popup_remove"
          icon="trash"
          square
          :disabled="stops.length <= 2"
          :title="stops.length <= 2 ? 'A gradient keeps at least 2 stops' : 'Removes this stop'"
          @click="removeStop"
        />
      </uk-flex>
      <uk-choice
        class="spread_popup_shape"
        label="Shape"
        :model-value="shape"
        :options="shapeOptions"
        @update:model-value="pickShape"
      />
      <p class="spread_popup_note">
        {{ noteText }}
      </p>
    </uk-flex>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';
import { SPREAD_SHAPES, spreadFactors, sampleStops } from '@/views/utils/spread';
import { presetColour } from '@/views/utils/presets';
import { spreadNote } from '@/views/utils/spread.target';
import ModifierSpreadGradient from './modifier.spread.gradient.vue';

/**
 * Whether to spread across fixtures or across every cell
 *
 * @constant {Object} OVER
 */
const OVER = Object.freeze({ FIXTURES: 'fixtures', CELLS: 'cells' });

/**
 * `[r, g, b]` as `#rrggbb`
 *
 * @param {Array<Number>} rgb 0-255
 * @returns {String}
 */
const toHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/**
 * `#rrggbb` as `[r, g, b]`
 *
 * @param {String} hex
 * @returns {Array<Number>}
 */
const fromHex = (hex) => {
  const clean = String(hex).replace('#', '').padEnd(6, '0');
  return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) || 0);
};

/**
 * @component ModifierPopupSpreadColour The Color Picker's Spread: a gradient of colour stops
 * (colours or the show's presets) spread across the selected fixtures in the order they were
 * picked, or across every cell, in a line or from the centre. It writes through a spread target
 * (`views/utils/spread.target.js`: the stage, or the scene being edited) as the operator edits;
 * Apply keeps it, Cancel (Escape, the close icon) puts back what the fixtures had
 */
export default {
  name: 'ModifierPopupSpreadColour',
  compatConfig: {
    MODE: 3,
  },
  components: {
    ModifierSpreadGradient,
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
      toHex,
      stops: [{ at: 0, rgb: [255, 0, 0] }, { at: 1, rgb: [0, 0, 255] }],
      stopIndex: 0,
      over: OVER.FIXTURES,
      shape: SPREAD_SHAPES.LINE,
      applied: false,
    };
  },
  computed: {
    fixtures() {
      return this.target ? this.target.fixtures : [];
    },
    hasCells() {
      return this.fixtures.some((f) => f.cells.length > 1);
    },
    overOptions() {
      return [
        { key: OVER.FIXTURES, label: 'Fixtures', title: 'Each fixture takes one colour' },
        { key: OVER.CELLS, label: 'Cells', title: 'Every cell of every fixture, in order' },
      ];
    },
    shapeOptions() {
      return [
        { key: SPREAD_SHAPES.LINE, label: 'Line', title: 'From the first fixture to the last' },
        {
          key: SPREAD_SHAPES.CENTRE,
          label: 'From centre',
          title: 'From the middle fixture to both ends',
        },
      ];
    },
    /**
     * What the spread writes to: each fixture, or each cell of each fixture
     *
     * @type {Array<{index: Number, cell: ?String}>}
     */
    items() {
      return this.fixtures.flatMap((fixture, index) => (this.over === OVER.CELLS
        && fixture.cells.length > 1
        ? fixture.cells.map((cell) => ({ index, cell: cell.name }))
        : [{ index, cell: undefined }]));
    },
    ticks() {
      return spreadFactors(this.items.length, this.shape);
    },
    colourPresets() {
      return this.$show.palettePool.ofFamily('colour');
    },
    presetOptions() {
      return this.colourPresets.map((preset) => preset.name);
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
    /**
     * Keeps what the fixtures hold, and starts the gradient from the first and last fixtures'
     * colours
     *
     * @public
     */
    begin() {
      if (!this.target) return;
      this.applied = false;
      this.target.begin();
      const last = this.fixtures.length - 1;
      this.stops = [
        { at: 0, rgb: this.target.getColor(0).map((v) => Math.round(v)) },
        { at: 1, rgb: this.target.getColor(last).map((v) => Math.round(v)) },
      ];
      this.stopIndex = 0;
    },
    pickOver(over) {
      this.over = over;
      this.write();
    },
    pickShape(shape) {
      this.shape = shape;
      this.write();
    },
    /**
     * A click on the bar: a stop there, the gradient's colour at that point (nothing changes)
     *
     * @public
     * @param {Number} at 0 to 1
     */
    addStop(at) {
      this.stops = [...this.stops, { at, rgb: sampleStops(this.stops, at) }];
      this.stopIndex = this.stops.length - 1;
    },
    moveStop({ index, at }) {
      this.stops = this.stops.map((stop, i) => (i === index ? { ...stop, at } : stop));
      this.write();
    },
    setStopHex(hex) {
      this.setStopColour(fromHex(hex));
    },
    setStopPreset(index) {
      const preset = this.colourPresets[Number(index)];
      const rgb = preset && presetColour(this.$show, preset);
      if (rgb) this.setStopColour(rgb.map((v) => Math.round(v)));
    },
    setStopColour(rgb) {
      this.stops = this.stops.map((stop, i) => (i === this.stopIndex ? { ...stop, rgb } : stop));
      this.write();
    },
    removeStop() {
      if (this.stops.length <= 2) return;
      this.stops = this.stops.filter((_, i) => i !== this.stopIndex);
      this.stopIndex = 0;
      this.write();
    },
    /**
     * Writes every fixture's (or cell's) colour through the target
     *
     * @public
     */
    writeAll() {
      const factors = spreadFactors(this.items.length, this.shape);
      this.items.forEach(({ index, cell }, i) => {
        this.target.setColor(index, sampleStops(this.stops, factors[i]), cell ? [cell] : undefined);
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
.spread_popup_full,
.spread_popup_row {
  width: 100%;
}
.spread_popup_row {
  align-items: flex-end;
}
.spread_popup_field {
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
