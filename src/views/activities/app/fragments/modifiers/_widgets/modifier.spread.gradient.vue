<template>
  <div class="spread_gradient">
    <!-- The gradient: a click adds a stop there -->
    <div
      ref="bar"
      class="spread_gradient_bar"
      :style="{ background: css }"
      title="Click to add a colour stop"
      @pointerdown.self="add($event)"
    >
      <!-- The stops: a click selects one, a drag moves it -->
      <div
        v-for="(stop, index) in stops"
        :key="index"
        class="spread_gradient_stop"
        :class="{ selected: index === selected }"
        :style="{ left: `${stop.at * 100}%`, background: `rgb(${stop.rgb.join(',')})` }"
        :title="`Stop ${index + 1}: drag to move`"
        @pointerdown.stop.prevent="startDrag(index)"
      />
    </div>
    <!-- Where each fixture (or cell) takes its colour -->
    <div class="spread_gradient_ticks">
      <span
        v-for="(t, index) in ticks"
        :key="index"
        class="spread_gradient_tick"
        :style="{ left: `${t * 100}%` }"
      />
    </div>
  </div>
</template>

<script>
/**
 * @component ModifierSpreadGradient The Color Picker's Spread gradient, as wide as the popup
 * whatever the number of fixtures: its stops (a click on the bar adds one: `add`, a click
 * selects one: `select`, a drag moves one: `move`), and a tick for each fixture or cell
 */
export default {
  name: 'ModifierSpreadGradient',
  compatConfig: {
    MODE: 3,
  },
  props: {
    /**
     * `{ at: 0..1, rgb: [r, g, b] }`
     */
    stops: {
      type: Array,
      default: () => [],
    },
    /**
     * The selected stop's index
     */
    selected: {
      type: Number,
      default: 0,
    },
    /**
     * Where each fixture or cell samples the gradient (0 to 1)
     */
    ticks: {
      type: Array,
      default: () => [],
    },
  },
  emits: ['add', 'select', 'move'],
  computed: {
    /**
     * The stops as a CSS gradient
     *
     * @type {String}
     */
    css() {
      const sorted = [...this.stops].sort((a, b) => a.at - b.at);
      const parts = sorted.map((s) => `rgb(${s.rgb.join(',')}) ${Math.round(s.at * 1000) / 10}%`);
      return `linear-gradient(to right, ${parts.join(', ')})`;
    },
  },
  methods: {
    /**
     * Where a pointer is along the bar (0 to 1)
     *
     * @public
     * @param {PointerEvent} e
     * @returns {Number}
     */
    atOf(e) {
      const rect = this.$refs.bar.getBoundingClientRect();
      return Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    },
    add(e) {
      this.$emit('add', Math.round(this.atOf(e) * 1000) / 1000);
    },
    startDrag(index) {
      this.$emit('select', index);
      const move = (event) => this.$emit('move', {
        index, at: Math.round(this.atOf(event) * 1000) / 1000,
      });
      const stop = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', stop);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', stop);
    },
  },
};
</script>

<style scoped>
.spread_gradient {
  width: 100%;
  padding: 0 var(--space-3);
}
.spread_gradient_bar {
  position: relative;
  height: var(--control-height);
  border: var(--border-width) solid var(--primary-dark);
  cursor: copy;
}
.spread_gradient_stop {
  position: absolute;
  top: -4px;
  bottom: -4px;
  width: 12px;
  margin-left: -6px;
  border: var(--border-width) solid var(--secondary-lighter);
  box-shadow: 0 0 0 1px var(--primary-dark);
  cursor: grab;
}
.spread_gradient_stop.selected {
  border-color: var(--accent-blue);
  box-shadow: 0 0 0 2px var(--accent-blue);
}
.spread_gradient_ticks {
  position: relative;
  height: 6px;
  margin-top: 6px;
}
/* One mark per fixture or cell: a drawing, 1px whatever the border width */
.spread_gradient_tick {
  position: absolute;
  top: 0;
  width: 1px;
  height: 100%;
  background: var(--secondary-light);
}
</style>
