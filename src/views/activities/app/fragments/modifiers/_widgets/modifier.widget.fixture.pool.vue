<template>
  <uk-widget
    class="modifier_widget_fixture_pool"
    :header="header"
    dockable
    :action="action"
  >
    <uk-list
      v-if="pool"
      class="modifier_widget_fixture_pool_body"
      filterable
      deletable
      draggable
      :items="items"
      :selection="selection"
      @selection="emitSelection"
      @activate="frameFixture"
      @hover="hoverRow"
      @delete="deleteFixtures"
      @focused="setFocus"
      @reorder="reorderFixtures"
    />
  </uk-widget>
</template>

<script>
/**
 * NOTICE: It might seem like this component is useless as it mostly just forwards the exact same
 * events as a uikit list component. However it seemed like just setting a list component in the
 * modifier caused some weird reactivity issues. I had no time to find a way to patch it but this
 * should be looked into.
 * @todo find a way to either improve or remove this component
 */
import EventBus from '@/plugins/eventbus';
import { hoverRow } from '@/views/utils/hover';

export default {
  name: 'ModifierWidgetFixturePool',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  props: {
    /**
     * Handle to fixture pool
     */
    pool: {
      type: Object,
      default: () => ({
        listable: [],
      }),
    },
    /**
     * Action description object
     */
    action: {
      type: Object,
      default: null,
    },
    /**
     * Selected fixture ids, main one first (the panel's selection, from the view state)
     */
    selection: {
      type: Array,
      default: null,
    },
  },
  emits: ['selection', 'delete', 'focused'],
  data() {
    return {
      /**
       * Widget header data
       */
      header: {
        title: 'Fixture Pool',
        icon: 'patch',
      },
    };
  },
  computed: {
    /**
     * The fixtures as list rows: kept until one changes, as the panel around refreshes with the
     * live ticker and new rows would draw the whole list again each time
     *
     * @type {Array<Object>}
     */
    items() {
      return this.pool.listable;
    },
  },
  methods: {
    /**
     * Outlines in the 3D view the fixtures a hovered row stands for
     *
     * @public
     * @param {?Object} item listable data of the hovered row, or null
     */
    hoverRow(item) {
      hoverRow(this.$view, this.$show, item, this.$view.panel === 'universe' ? null : this.$view.group?.color);
    },
    /**
     * Forwards the selection the operator made: fixture ids, main one first
     *
     * @public
     * @param {Array<Object>} items listable data of the selected rows, selected one first
     */
    emitSelection(items) {
      this.$emit('selection', items.map((item) => item.id));
    },
    /**
     * Frames a double-clicked fixture in the 3D view
     *
     * @public
     * @param {Object} item listable data of the row
     */
    frameFixture(item) {
      if (item) EventBus.emit('visualizer_frame', [Number(item.id)]);
    },
    /**
     * Forwards fixture deletion event
     *
     * @public
     * @param {Array} fixtures Array of references to fixture defintion object
     */
    deleteFixtures(fixtures) {
      this.$emit('delete', fixtures);
    },
    /**
     * Forwards list focus event
     *
       * @public
     * @param {Boolean} state List focusing state
     */
    setFocus(state) {
      this.$emit('focused', state);
    },
    /**
     * Reorder list items
     *
     * @public
     * @param {Object} reorderData list reordering object
     * @param {Number} reorderData.original original item index
     * @param {Number} reorderData.final final item index
     */
    reorderFixtures(reorderData) {
      this.pool.moveItem(reorderData.original, reorderData.final);
    },
  },
};
</script>

<style scoped>
/* As wide as its widest row, within bounds: longer rows are cut and scroll on hover. It doesn't
   shrink when the strip is short of room (the strip scrolls instead) */
.modifier_widget_fixture_pool {
  flex-shrink: 0;
  width: fit-content;
  min-width: var(--widget-width-sm);
  max-width: var(--widget-width-xl);
}
.modifier_widget_fixture_pool_body {
  width: 100%;
  height: 100%;
}
</style>
