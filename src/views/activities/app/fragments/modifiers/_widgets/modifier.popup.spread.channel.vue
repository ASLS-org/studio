<template>
  <uk-popup
    v-model="state"
    :header="{ title: `Spread ${channelName}` }"
    validate-txt="apply"
    @submit="apply()"
    @input="update()"
  >
    <uk-flex
      v-if="target && row"
      class="spread_popup spread_channel"
      col
      :gap="12"
    >
      <uk-flex
        :gap="8"
        class="spread_popup_row"
      >
        <uk-num-input
          v-for="end in ENDS"
          :key="end.key"
          class="spread_popup_field"
          :class="`spread_popup_${end.key}`"
          :label="end.label"
          :model-value="values[end.key]"
          :min="0"
          :max="255"
          :precision="0"
          @update:model-value="(v) => setEnd(end.key, v)"
        />
      </uk-flex>
      <uk-choice
        class="spread_popup_shape"
        label="Shape"
        :model-value="shape"
        :options="shapeOptions"
        @update:model-value="pickShape"
      />
      <!-- Each fixture's value, in the order they were picked -->
      <div class="spread_popup_values">
        <h4
          v-for="(value, index) in spread"
          :key="index"
          class="spread_popup_value"
          :title="fixtures[index] ? fixtures[index].name : ''"
        >
          {{ value }}
        </h4>
      </div>
      <p class="spread_popup_note">
        {{ noteText }}
      </p>
    </uk-flex>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';
import { SPREAD_SHAPES, spreadFactors, mix } from '@/views/utils/spread';
import { spreadNote } from '@/views/utils/spread.target';

/**
 * The two ends of a spread
 *
 * @constant {Array<Object>} ENDS
 */
const ENDS = [{ key: 'from', label: 'From' }, { key: 'to', label: 'To' }];

/**
 * @component ModifierPopupSpreadChannel A channel's Spread (its menu's Spread…, in the Channels
 * widget): the channel's value from From to To across the selected fixtures in the order they
 * were picked, in a line or from the centre; fixtures without the channel are left alone. It
 * writes through a spread target (the stage, or the scene being edited) as the operator edits;
 * Apply keeps it, Cancel (Escape, the close icon) puts back what the fixtures had
 */
export default {
  name: 'ModifierPopupSpreadChannel',
  compatConfig: {
    MODE: 3,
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
    /**
     * The channel row spread (`type`, `qaIndex`, `name`)
     */
    row: {
      type: Object,
      default: null,
    },
  },
  data() {
    return {
      ENDS,
      values: { from: 0, to: 255 },
      shape: SPREAD_SHAPES.LINE,
      applied: false,
    };
  },
  computed: {
    fixtures() {
      return this.target ? this.target.fixtures : [];
    },
    channelName() {
      return this.row ? (this.row.name || this.row.type) : '';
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
    spread() {
      return spreadFactors(this.fixtures.length, this.shape)
        .map((t) => mix(this.values.from, this.values.to, t));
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
     * Keeps what the fixtures hold, and starts From and To at the first and last fixtures'
     * values of the channel
     *
     * @public
     */
    begin() {
      if (!this.target || !this.row) return;
      this.applied = false;
      this.target.begin();
      const value = (i) => Math.round(this.target.getChannel(i, this.row) ?? 0);
      this.values = { from: value(0), to: value(this.fixtures.length - 1) };
    },
    setEnd(end, value) {
      this.values[end] = Math.min(Math.max(Math.round(Number(value) || 0), 0), 255);
      this.write();
    },
    pickShape(shape) {
      this.shape = shape;
      this.write();
    },
    writeAll() {
      this.spread.forEach((value, i) => {
        // A fixture without the channel is left alone
        if (this.target.getChannel(i, this.row) === null) return;
        this.target.setChannel(i, this.row, value);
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
  width: var(--widget-width-xl);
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
.spread_popup_values {
  display: flex;
  flex-wrap: wrap;
  gap: var(--border-width);
  width: 100%;
  background: var(--primary-dark);
  border: var(--border-width) solid var(--primary-dark);
}
.spread_popup_value {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  height: var(--row-height);
  background: var(--secondary-darker);
}
.spread_popup_note {
  display: block;
  color: var(--secondary-light);
}
</style>
