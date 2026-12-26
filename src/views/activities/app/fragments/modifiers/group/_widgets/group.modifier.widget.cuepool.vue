<template>
  <uk-widget
    class="cuepool_widget"
    dockable
    :header="header"
  >
    <!-- One column per family: a group plays one cue per family at a time -->
    <div class="cue_columns">
      <div
        v-for="column in columns"
        :key="column.key"
        class="cue_column"
        :class="`cue_column_${column.key}`"
      >
        <!-- The family, its add button, and where it comes from now -->
        <div class="cue_column_head">
          <div class="cue_column_title">
            <span
              class="cue_column_icon"
              :class="maskIcons[column.icon]"
            />
            <h4 class="cue_column_label">
              {{ column.label }}
            </h4>
            <uk-button
              class="cue_column_add"
              icon="new"
              label="add"
              :title="`Add a cue to ${column.label}`"
              @click="displayAddPopup(column)"
            />
          </div>
          <cue-now
            :group="group"
            :column="column"
          />
        </div>
        <!-- Its cues as list rows: hover, selection, keys, the grip to reorder, the trash -->
        <uk-list
          class="cue_column_list"
          :items="column.items"
          :selection="selectionIds"
          draggable
          deletable
          no-highlight
          tall
          empty-text="No cues"
          @select="selectRow"
          @reorder="(e) => reorder(column, e)"
          @delete="deleteCues"
        >
          <template #row="{ item }">
            <cue-chip
              :cue="item.cue"
              :group="group"
              :content="contentById[item.cue.id]"
              :selected="selectedCue === item.cue.id"
              @play="playCue(item.cue)"
              @press="pressCue(item.cue, $event)"
            />
          </template>
        </uk-list>
      </div>
    </div>
    <popup-cue-pool
      v-model="cuePopupDisplayState"
      :family="addFamily"
      :group="group"
      @add="addCue"
    />
  </uk-widget>
</template>

<script>
import modal from '@/views/mixins/modal.mixin';
import { CUE_TRIGGER_STYLES } from '@/models/DMX/cue.model';
import { FAMILY_KEYS, familyIndex } from '@/models/DMX/families';
import { sharedContent } from '@/views/utils/cue.previews';
import { FAMILY_LOOKS } from '@/views/utils/cue.families';
import { maskClass } from '@/views/components/uikit/icons/icon.mask';
import popupCuePool from '../_popups/group.modifier.popup.cuepool.vue';
import CueChip from './group.modifier.cue.chip.vue';
import CueNow from './group.modifier.cue.now.vue';

/**
 * The columns: the families in their order
 *
 * @constant {Array<Object>} COLUMNS
 */
const COLUMNS = FAMILY_KEYS.map((key) => ({
  key,
  label: FAMILY_LOOKS[key].label,
  icon: FAMILY_LOOKS[key].icon,
}));

/**
 * Icons of the heads, drawn as masks
 *
 * @constant {Object} MASK_ICONS
 */
const MASK_ICONS = Object.fromEntries(Object.values(FAMILY_LOOKS)
  .map((look) => [look.icon, maskClass(look.icon)]));

/**
 * @component GroupModifierWidgetCuepool The group's cues, one column per family, as list rows:
 * NOW says where each family comes from (read only); a row pictures what its cue sets and says it
 * in words; a click (or the keys) opens the cue, never plays it (programming is blind); its play
 * button plays and stops it with its fades, a fill across the row showing its progress (kept where
 * it stopped while the stage keeps its values); **add** adds a cue to a column; the grip reorders
 * a column, the trash deletes
 */
export default {
  name: 'GroupModifierWidgetCuepool',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  components: {
    popupCuePool,
    CueChip,
    CueNow,
  },
  props: {
    /**
     * Handle to group instance
     */
    group: {
      type: Object,
      default: () => ({
        cuePool: {
          cues: [],
        },
      }),
    },
  },
  emits: ['add'],
  data() {
    return {
      /**
       * Temporary cue held down with the pointer (stops on release)
       */
      heldCue: null,
      /**
       * Widget header data
       */
      header: {
        title: 'Cue Pool',
        icon: 'grid',
      },
      /**
       * Icons of the heads, as mask classes
       */
      maskIcons: MASK_ICONS,
      /**
       * Family of the column a cue is being added to
       */
      addFamily: FAMILY_KEYS[0],
    };
  },
  computed: {
    /**
     * Cue creation popup display state
     */
    cuePopupDisplayState: modal('cuepool.add', 'group'),
    /**
     * The group's cues
     *
     * @type {Array<Object>}
     */
    cues() {
      return this.group ? this.group.cuePool.cues : [];
    },
    /**
     * The columns and their cues, in id order
     *
     * @type {Array<Object>}
     */
    columns() {
      return COLUMNS.map((column) => {
        const cues = this.cues.filter((cue) => cue.family === column.key)
          .sort((a, b) => a.id - b.id);
        // The rows of its list: keyed by cue id
        return { ...column, cues, items: cues.map((cue) => ({ id: cue.id, name: cue.name, cue })) };
      });
    },
    /**
     * The selected cue's id, for the columns' lists (the one holding it shows it selected)
     *
     * @type {Array<Number>}
     */
    selectionIds() {
      return this.selectedCue == null ? [] : [this.selectedCue];
    },
    /**
     * Each cue's picture and value line, by id (recomputed when a cue is edited)
     *
     * @type {Object}
     */
    contentById() {
      const byId = {};
      this.cues.forEach((cue) => {
        const { previews, summary } = sharedContent(cue);
        const family = familyIndex(cue.family);
        byId[cue.id] = {
          picture: previews.find((p) => p.family === family) || previews[0] || null,
          summary,
        };
      });
      return byId;
    },
    /**
     * Id of the group's selected cue (from the view state)
     *
     * @type {?Number}
     */
    selectedCue() {
      // Outside the app (the manual's home story) there is no view state: no selection
      if (!this.$view || !this.group || this.$view.group?.id !== this.group.id) return null;
      return this.$view.cue?.id ?? null;
    },
  },
  beforeUnmount() {
    this.releaseHeldCue();
  },
  methods: {
    /**
     * A row selected in a column's list (a click, the keys, or the row a drag moved): opens its
     * cue, never plays it
     *
     * @public
     * @param {Object} item the row's item
     */
    selectRow(item) {
      this.selectCue(item.cue);
    },
    /**
     * Selects a cue: its editor opens
     *
     * @public
     * @param {?Object} cue handle to cue instance
     */
    selectCue(cue) {
      if (!this.$view) return;
      if (this.group && this.$view.group?.id !== this.group.id) this.$view.openGroup(this.group.id);
      this.$view.selectCue(cue ? cue.id : null);
    },
    /**
     * Plays or stops a cue with its fades (its play button); a cue on stage through an ended
     * chase item is released
     *
     * @public
     * @param {Object} cue handle to cue instance
     */
    playCue(cue) {
      // A Temporary cue plays while held (see pressCue): the click after the release does nothing
      cue.trigger();
      this.$liveTicker.bump();
    },
    /**
     * Starts a Temporary cue while the pointer is held on its play button, until the button is
     * released (anywhere) or the press is cancelled
     *
     * @public
     * @param {Object} cue handle to cue instance
     * @param {PointerEvent} e pointerdown event
     */
    pressCue(cue, e) {
      if (cue.triggerStyle !== CUE_TRIGGER_STYLES.TEMPORARY || e.button !== 0) return;
      this.releaseHeldCue();
      cue.hold();
      this.heldCue = cue;
      window.addEventListener('pointerup', this.releaseHeldCue);
      window.addEventListener('pointercancel', this.releaseHeldCue);
    },
    /**
     * Stops the Temporary cue held down, if any
     *
     * @public
     */
    releaseHeldCue() {
      window.removeEventListener('pointerup', this.releaseHeldCue);
      window.removeEventListener('pointercancel', this.releaseHeldCue);
      const cue = this.heldCue;
      this.heldCue = null;
      if (cue) cue.letGoHold();
    },
    /**
     * Opens Add Cue for a column
     *
     * @public
     * @param {Object} column
     */
    displayAddPopup(column) {
      this.addFamily = column.key;
      this.cuePopupDisplayState = true;
    },
    /**
     * A cue was added: opens it as a click does, and propagates the event
     *
     * @public
     * @param {Object} cue handle to cue instance
     */
    addCue(cue) {
      this.selectCue(cue);
      this.$emit('add', cue);
    },
    /**
     * Deletes cues from the group (a column's trash or Delete, confirmed)
     *
     * @public
     * @param {Array<Object>} items the rows' items
     */
    deleteCues(items) {
      items.forEach((item) => this.group.deleteCue(item.cue));
    },
    /**
     * A column's list reordered: the column's ids are given out again in the new order (ids stay
     * unique, other columns keep theirs), the selection follows its cue
     *
     * @public
     * @param {Object} column
     * @param {Object} move `{ original, final }` row indexes
     */
    reorder(column, { original, final }) {
      const order = column.cues.slice();
      const ids = order.map((cue) => cue.id);
      const selected = this.cues.find((cue) => cue.id === this.selectedCue);
      const [moved] = order.splice(original, 1);
      order.splice(final, 0, moved);
      order.forEach((cue, i) => { cue.id = ids[i]; });
      if (selected && this.$view) this.$view.selectCue(selected.id);
    },
  },
};
</script>

<style scoped>
.cuepool_widget {
  /* Four columns of list rows */
  width: 772px;
  max-width: 772px !important;
  min-width: 772px !important;
}
.cue_columns {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--border-width);
  height: 100%;
  width: 100%;
  background: var(--primary-dark);
}
/* One surface, heads and rows alike, as a list */
.cue_column {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--primary-light);
}
.cue_column_head {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  border-bottom: var(--border-width) solid var(--primary-dark);
}
/* The title and NOW: two lines a list row high, as the rows under them */
.cue_column_title {
  display: flex;
  align-items: center;
  min-width: 0;
  height: var(--row-height);
  padding: 0 var(--space-4);
  gap: var(--space-2);
}
.cue_column_icon {
  flex-shrink: 0;
  width: var(--icon-xs);
  height: var(--icon-xs);
  background-color: var(--secondary-lighter);
}
.cue_column_label {
  flex: 1;
  min-width: 0;
  font-size: var(--font-xs);
  text-transform: uppercase;
  color: var(--secondary-lighter);
}
.cue_column_add {
  flex-shrink: 0;
}
.cue_column_list {
  flex: 1;
  min-height: 0;
}
</style>
