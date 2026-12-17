<template>
  <div class="group_pool">
    <uk-flex
      center-h
      class="group_pool_header"
    >
      <h3>Group Pool</h3>
      <uk-spacer />
      <uk-button
        icon="new"
        style="margin-right: var(--space-4)"
        label="new"
        @click="displayGroupPopup"
      />
    </uk-flex>
    <uk-flex
      class="group_pool_body"
    >
      <div
        ref="groups"
        tabindex="0"
        :class="{ expand }"
        class="group_pool_groups"
      >
        <uk-cue-container
          v-for="(group, index) in groups"
          :key="index"
          :scroll-to="scrollValue"
          :poolsize="poolsize"
          :group="group"
          :selected="$view.panel === 'group' && $view.group?.id === group.id"
          :selected-chase-id="
            $view.panel === 'chase' && $view.group?.id === group.id ? $view.chase.id : null
          "
          @poolsize="updatePoolSize"
          @scrolled="updateScroll"
          @click="select(group)"
          @select-chase="selectChase"
          @header-hover="(on) => hoverGroup(group, on)"
        />
      </div>
      <!-- The groups' right border: drag it to make the groups wider or narrower -->
      <uk-resize-handle
        v-if="!expand"
        class="groups_resize"
        axis="x"
      />
      <uk-spacer />
      <uk-cue-container
        class="group_pool_master"
        :scroll-to="scrollValue"
        :poolsize="poolsize"
        master
        @scrolled="updateScroll"
        @section-menu="openSection"
      />
    </uk-flex>
    <group-popup v-model="groupPopupDisplayState" />
    <popup-section
      v-model="sectionPopupDisplayState"
      :row="sectionRow"
    />
    <uk-popup
      v-model="deletePopupDsiplayState"
      :header="{ title: 'Delete Group' }"
      @submit="deleteGroup"
    >
      <uk-flex
        col
        style="max-width: var(--widget-width-lg)"
      >
        <p style="padding: var(--space-7)">
          The group will be permanently removed from your project. Do you wish to continue ?
        </p>
      </uk-flex>
    </uk-popup>
  </div>
</template>

<script>
import modal from '@/views/mixins/modal.mixin';
import EventBus from '@/plugins/eventbus';
import KeysMixin from '@/views/mixins/keys.mixin';
import GroupPopup from './_popups/popup.group.vue';
import PopupSection from './_popups/popup.section.vue';
// Dirty trick but it should do for now.

const DEFAULT_POOL_SIZE = 10;

export default {
  name: 'GroupPoolFragment',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  components: {
    GroupPopup,
    PopupSection,
  },
  mixins: [KeysMixin],
  data() {
    return {
      /**
       *  Handle to group pool instance
       */
      pool: this.$show.groupPool,
      /**
       *  handle to group instance
       */
      groups: this.$show.groupPool.groups,
      /**
       * Global chase pool size
       */
      poolsize: DEFAULT_POOL_SIZE,
      /**
       * Global chase pool scroll value
       */
      scrollValue: 0,
      /**
       * Selected group index
       */
      selIndex: 0,
      /**
       * Group pool container expansion styling states
       */
      expand: false,
      /**
       * The section the Section popup edits (its row)
       */
      sectionRow: 0,
    };
  },
  computed: {
    /**
     * Group creation popup display state
     */
    groupPopupDisplayState: modal('group.new', 'app'),
    /**
     * Group deletion popup display state
     */
    deletePopupDsiplayState: modal('group.delete', 'app'),
    /**
     * Section popup display state
     */
    sectionPopupDisplayState: modal('section.edit', 'app'),
  },
  mounted() {
    this.groups = this.$show.groupPool.groups;
    // Dirty trick but it should do for now.
    EventBus.on('visualizer_visibility', (visibility) => {
      this.expand = !visibility;
    });
    EventBus.on('show_loaded', () => {
      this.pool = this.$show.groupPool;
    });
  },
  methods: {
    /**
     * A section's right-click: its Section popup
     *
     * @public
     * @param {Number} row
     */
    openSection(row) {
      this.sectionRow = row;
      this.sectionPopupDisplayState = true;
    },
    /**
     * Outlines in the 3D view, in the group's colour, the fixtures of a group whose header is
     * hovered
     *
     * @public
     * @param {Object} group the group
     * @param {Boolean} on whether the pointer is on its header
     */
    hoverGroup(group, on) {
      this.$view.hoverFixtures(
        on ? group.fixturePool.fixtures.map((fixture) => fixture.id) : null,
        group.color,
      );
    },
    /**
     * Selects a group from the pool
     *
     * @public
     * @param {Object} group the group to show
     */
    select(group) {
      this.$view.openGroup(group.id);
    },
    /**
     * Shows a group's chase
     *
     * @public
     * @param {Object} group the chase's group
     * @param {Object} chase the chase to show
     */
    selectChase(group, chase) {
      this.$view.openChase(group.id, chase.id);
    },
    /**
     * Displays the group creation popup
     *
     * @public
     */
    displayGroupPopup() {
      this.groupPopupDisplayState = true;
    },
    /**
     * Deletes a group from the pool
     *
     * @public
     */
    deleteGroup() {
      this.deletePopupDsiplayState = false;
      // The group in view: once it's gone, the view falls back to the first group
      const group = this.$view.panel === 'group' ? this.$view.group : null;
      if (group) {
        this.pool.delete(group);
        // Forcing pool update. It's a bit sparse but it works
        this.groups = [];
        this.groups.splice();
        this.$nextTick(() => {
          this.groups = this.pool.groups;
          // this.select(0);
        });
      }
    },
    /**
     * Update global pool's chase slots length based on currently used slots amount.
     *
     * @public
     */
    updatePoolSize() {
      // todo: Math.max on arrays got a bit of overhead, change to reduce
      this.poolsize = Math.max(
        ...this.pool.groups.map((group) => group.chasePool.chases.length + DEFAULT_POOL_SIZE),
        DEFAULT_POOL_SIZE,
      );
    },
    /**
     * Update scroll value in order to synchronise each group's chase pool scrolling position.
     *
     * @public
     * @param {Number} scroll Chase pool scrolling offset
     * @todo Maybe throttle the scroll events ?
     */
    updateScroll(scroll) {
      this.scrollValue = scroll;
    },
    /**
     * Element whose focus makes the group pool the focused block
     *
     * @public
     * @returns {?Element}
     */
    keysElement() {
      return this.$refs.groups;
    },
    /**
     * Keys while the group pool has focus: Delete or Backspace asks to delete the group in view
     *
     * @public
     * @param {KeyboardEvent} e keydown event
     * @returns {Boolean} whether the key was handled
     */
    handleKeys(e) {
      if ((e.key === 'Backspace' || e.key === 'Delete') && this.$view.panel === 'group'
        && this.$view.group) {
        this.deletePopupDsiplayState = true;
        return true;
      }
      return false;
    },
  },
};
</script>

<style scoped>
.group_pool {
  width: 100%;
  min-width: 200px;
  overflow: hidden;
  border-left: var(--border-width) solid var(--primary-dark);
  border-right: var(--border-width) solid var(--primary-dark);
  background: var(--primary-light);
  flex: 1;
}
.group_pool_header {
  min-height: var(--header-height);
  width: 100%;
  padding: 0 var(--space-4);
  border-bottom: var(--border-width) solid var(--primary-dark);
}
.group_pool_body {
  height: calc(100% - 40px);
  background: var(--primary-dark-alt) var(--idle-stripes);
}
.group_pool_groups {
  display: flex;
  width: 480px;
  /* leaves room for the patch bay (--patch-bay-width, app.activity.vue) and the visualizer */
  max-width: calc(100vw - 720px - var(--patch-bay-width, 200px));
  min-width: 240px;
  overflow: hidden;
  overflow-x: auto;
}
.group_pool_groups.expand {
  max-width: calc(100vw - 159px - var(--patch-bay-width, 200px));
  width: 100% !important;
}
.group_pool_master {
  width: 0px;
  margin-left: -1px;
}
</style>
