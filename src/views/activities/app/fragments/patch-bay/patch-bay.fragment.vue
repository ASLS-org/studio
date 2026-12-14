<template>
  <div class="patch_bay">
    <div class="patch_bay_header">
      <h3>Patch Bay</h3>
      <span style="flex: 1" />
      <uk-button
        icon="new"
        style="margin-right: var(--space-4)"
        label="new"
        @click="mediaPopupState = true"
      />
    </div>
    <uk-list
      deletable
      colored
      auto-select-first
      class="patch_bay_universe_list"
      filterable
      :items="pool.listable"
      :selection="selection"
      accordion
      @unfold="displayUniverse"
      @selection="displayFixtures"
      @activate="frameFixture"
      @hover="hoverRow"
      @delete="deleteFixtures"
    />
    <media-popup
      v-model="mediaPopupState"
      @create="displayUniverse"
    />
  </div>
</template>

<script>
import modal from '@/views/mixins/modal.mixin';
import History from '@/models/DMX/history';
import EventBus from '@/plugins/eventbus';
import { hoverRow } from '@/views/utils/hover';
import MediaPopup from './_popups/popup.media.vue';

export default {
  name: 'PatchBayFragment',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  components: {
    MediaPopup,
  },
  data() {
    return {
      pool: this.$show.universePool,
    };
  },
  computed: {
    /**
     * New media popup display state
     */
    mediaPopupState: modal('media.new', 'app'),
    /**
     * Fixtures selected in the universe in view (none while another panel is in view)
     *
     * @type {Array<Number>}
     */
    selection() {
      return this.$view.panel === 'universe' ? this.$view.fixtureIds : [];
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
      hoverRow(this.$view, this.$show, item);
    },
    /**
     * Shows an unfolded (or created) universe
     *
     * @public
     * @param {Object} universeData listable data of the universe
     */
    displayUniverse(universeData) {
      if (universeData) this.$view.openUniverse(universeData.id);
    },
    /**
     * Shows the universe of the selected fixtures, with them selected
     *
     * @public
     * @param {Array<Object>} items listable data of the selected rows, selected one first
     */
    displayFixtures(items) {
      const fixtures = items.filter((item) => item && item.universe !== undefined
        && item.unfold === undefined);
      if (!fixtures.length) return;
      const { universe } = fixtures[0];
      this.$view.openUniverse(universe);
      this.$view.selectFixtures(fixtures.filter((f) => f.universe === universe).map((f) => f.id));
    },
    /**
     * Frames a double-clicked fixture in the 3D view (universe rows do nothing more)
     *
     * @public
     * @param {Object} item listable data of the row
     */
    frameFixture(item) {
      if (!item || item.unfold !== undefined || item.universe === undefined) return;
      EventBus.emit('visualizer_frame', [Number(item.id)]);
    },
    /**
     * Deletes the selected fixtures from the show (as the universe view's fixture pool does).
     * Universes in the selection are left alone
     *
     * @public
     * @param {Array<Object>} items listable data of the selected rows
     */
    deleteFixtures(items) {
      const fixtures = items.filter((item) => item && item.unfold === undefined
        && item.universe !== undefined && this.$show.fixturePool.checkIfExists(item.id));
      // One undo step for the whole selection
      History.step(fixtures.length > 1 ? `Delete ${fixtures.length} Fixtures` : 'Delete Fixture', () => {
        fixtures.forEach((fixture) => this.$show.deleteFixture(fixture));
      });
      this.$show.refreshSaveState();
    },
  },
};
</script>

<style scoped>
.patch_bay{
  /* resizable from its right border (app.activity.vue), up to twice its starting width */
  width: 200px;
  min-width: 200px;
  max-width: 400px;
  flex-shrink: 0;
  background: var(--primary-light);
}
.patch_bay_header {
  display: flex;
  flex-direction: row;
  min-height: var(--header-height);
  width: 100%;
  padding: 0 var(--space-4);
  align-items: center;
  border-bottom: var(--border-width) solid var(--primary-dark);
}
.patch_bay_universe_list {
  display: flex;
  width: 100%;
  height: calc(100% - 39px);
}
</style>
