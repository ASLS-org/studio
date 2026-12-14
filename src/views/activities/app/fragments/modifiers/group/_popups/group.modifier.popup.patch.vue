<template>
  <uk-popup
    v-model="state"
    :valid="selectedFixtures.length > 0"
    :header="headerData"
    @submit="addFixturesToGroup"
    @input="update()"
  >
    <uk-flex
      col
      class="group_patch_popup"
    >
      <uk-list
        class="fixture_list"
        :items="availableFixtures"
        colored
        toggleable
        filterable
        no-highlight
        auto-select-first
        @toggle="selectFixtures"
        @hover="hoverRow"
      />
    </uk-flex>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';
import { hoverRow } from '@/views/utils/hover';

export default {
  name: 'UkPopupGroupPatch',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [PopupMixin],
  props: {
    /**
     * Handle to group instance
     */
    group: {
      type: Object,
      default: () => ({}),
    },
  },
  data() {
    return {
      /**
       * POpup header data
       */
      headerData: { title: 'Add Group Fixture' },
      /**
       * List of available fixtures
       */
      availableFixtures: [],
      /**
       * List of fixtures selected for grouping
       */
      selectedFixtures: [],
    };
  },
  watch: {
    state(state) {
      if (state) {
        this.init();
      } else {
        this.deinit();
      }
    },
  },
  mounted() {
    this.init();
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
     * Init popup. Fetch available fixture list by comparing available show fixtures
     * with fixtures that are already present in the group. fixtures that are already
     * present are excluded from the selection.
     *
     * @public
     */
    init() {
      this.availableFixtures = [];
      this.selectedFixtures = [];
      this.availableFixtures = this.$show.universePool.listable.map((universe) => ({
        name: universe.name,
        color: universe.color,
        id: universe.id,
        unfold: universe.unfold.flatMap((fixture) => {
          try {
            this.group.fixturePool.getFromId(fixture.id);
            return Object.assign(fixture, { disabled: true });
          } catch (err) {
            return fixture;
          }
        }),
      }));
    },
    /**
     * Deinit popup and environment. unselects and unhighlights all selected fixtures.
     * @public
     */
    deinit() {
      this.$view.previewFixtures(null);
    },
    /**
     * Select fixture instances to be added into the group
     *
     * @public
     * @param {Array} fixtures array of fixture definition objects
     */
    selectFixtures(fixtures) {
      this.selectedFixtures = fixtures
        .map((fixture) => this.$show.fixturePool.fixtures.find((f) => f.id === fixture.id))
        .filter(Boolean);
      // The 3D view shows the fixtures being picked while the popup is open
      this.$view.previewFixtures(this.selectedFixtures.map((fixture) => fixture.id));
    },
    /**
     * Add selected fixtures to the group
     *
     * @public
     */
    addFixturesToGroup() {
      this.selectedFixtures.forEach((fixture) => {
        this.group.addFixture(fixture);
      });
      this.close();
    },
  },
};
</script>

<style scoped>
.group_patch_popup {
  height: 100%;
}
.fixture_list {
  min-height: 350px;
  max-height: 350px;
  flex: 1;
  width: var(--widget-width-md);
  border-right: var(--border-width) solid var(--primary-dark);
}
.form_validation {
  width: 100%;
  padding: var(--space-4);
  border-top: var(--border-width) solid var(--primary-dark);
}
</style>
