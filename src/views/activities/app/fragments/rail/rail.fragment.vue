<template>
  <div
    class="mode_rail"
    role="tablist"
    aria-orientation="vertical"
    aria-label="Modes"
  >
    <div
      v-for="mode in modes"
      :key="mode.key"
      class="mode_rail_cell"
      :class="{ selected: mode.key === $view.mode }"
      :style="{ '--mode-color': mode.color }"
      role="tab"
      :aria-selected="mode.key === $view.mode"
      :title="`${mode.name} (${formatShortcut(mode.shortcut)})`"
      @click="$view.setMode(mode.key)"
    >
      <uk-icon
        class="mode_rail_icon"
        :name="mode.icon"
      />
    </div>
  </div>
</template>

<script>
import { railModes } from '@/views/view.state';
import { formatShortcut, matchShortcut } from '@/views/utils/platform';

/**
 * @component The mode rail: one icon per mode down the left edge (Program, Timeline, Console),
 * the current one lit; a click or the mode's shortcut (Alt+digit) switches to it.
 */
export default {
  name: 'ModeRail',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  computed: {
    /**
     * Modes with content, in the rail's order
     *
     * @type {Array<Object>}
     */
    modes() {
      return railModes();
    },
  },
  mounted() {
    // Alt+1, Alt+3…: app-wide shortcuts (never while typing or behind a popup)
    this.removeShortcuts = this.modes.map((mode) => this.$keyboard?.addShortcut(
      (e) => matchShortcut(e, mode.shortcut),
      () => this.$view.setMode(mode.key),
    ));
  },
  beforeUnmount() {
    (this.removeShortcuts || []).forEach((remove) => remove?.());
  },
  methods: {
    formatShortcut,
  },
};
</script>

<style scoped>
.mode_rail {
  display: flex;
  flex-direction: column;
  /* One toolbar block wide: the rail lines up with the toolbar's cells */
  width: 40px;
  min-width: 40px;
  height: 100%;
  background: var(--primary-light);
  border-right: var(--border-width) solid var(--primary-dark);
  z-index: 20;
}
.mode_rail_cell {
  display: flex;
  align-items: center;
  justify-content: center;
  height: var(--row-height-tall);
  border-bottom: var(--border-width) solid var(--primary-dark);
  cursor: pointer;
}
.mode_rail_cell:hover {
  background: var(--secondary-darker);
}
.mode_rail_cell:active {
  background: var(--secondary-dark);
}
/* The current mode: lit in its own colour (its edge, its icon, a tint), so each mode is known
   by its colour (not a family's: gold, pink, blue and green are taken) */
.mode_rail_cell.selected {
  background: color-mix(in srgb, var(--mode-color) 14%, var(--primary-light));
  box-shadow: inset 2px 0 0 var(--mode-color);
}
.mode_rail_icon {
  height: var(--icon-md) !important;
  width: var(--icon-md) !important;
  fill: var(--secondary-light) !important;
}
.mode_rail_cell:hover .mode_rail_icon {
  fill: var(--secondary-lighter) !important;
}
.mode_rail_cell.selected .mode_rail_icon {
  fill: var(--mode-color) !important;
}
</style>
