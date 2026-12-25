<template>
  <uk-popup
    v-model="state"
    :header="{ title }"
    :valid="picked !== null"
    validate-txt="ok"
    @submit="submit"
    @input="update()"
  >
    <uk-flex
      col
      class="timeline_add"
    >
      <!-- What to place: a click marks one, a double-click places it -->
      <div class="timeline_add_list">
        <uk-list
          :items="items"
          :selection="picked === null ? [] : [picked]"
          filterable
          no-highlight
          :empty-text="emptyText"
          @selection="(rows) => { picked = rows[0] ? rows[0].id : null; }"
          @activate="(row) => { picked = row.id; submit(); }"
        >
          <template #row="{ item }">
            <span
              class="timeline_add_swatch"
              :style="{ background: item.color }"
            />
            <span class="timeline_add_name">{{ item.name }}</span>
            <span
              v-if="item.more"
              class="timeline_add_more"
            >{{ item.more }}</span>
          </template>
        </uk-list>
      </div>
      <!-- Where: the beat double-clicked, else the playhead -->
      <uk-flex
        :gap="8"
        class="timeline_add_at"
      >
        <uk-num-input
          v-model="bar"
          label="Bar"
          :min="1"
        />
        <uk-num-input
          v-model="beat"
          label="Beat"
          :min="1"
          :max="4"
        />
      </uk-flex>
    </uk-flex>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';

/** Beats in a bar */
const BEATS = 4;

/**
 * @component Adds a clip to a lane (its **+**, or a double-click on it): the group's chases as a
 * searchable list (each with its colour and length), and the bar and beat it goes at. OK or a
 * double-click on a row places it
 */
export default {
  name: 'TimelinePopupAdd',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [PopupMixin],
  props: {
    /**
     * The popup's title
     */
    title: {
      type: String,
      default: 'Add',
    },
    /**
     * What can be placed: `{ id, name, color, more }`
     */
    items: {
      type: Array,
      default: () => [],
    },
    /**
     * Where it goes at first, in bars from 0
     */
    at: {
      type: Number,
      default: 0,
    },
    /**
     * Shown when there is nothing to place
     */
    emptyText: {
      type: String,
      default: 'Nothing to add',
    },
  },
  emits: ['add'],
  data() {
    return {
      /**
       * The id of the item marked
       */
      picked: null,
      /**
       * Where it goes: its bar and beat, from 1
       */
      bar: 1,
      beat: 1,
    };
  },
  watch: {
    /**
     * Opened: where it goes from `at`, the first item marked
     */
    modelValue(open) {
      if (!open) return;
      const beats = Math.floor(this.at * BEATS + 1e-6);
      this.bar = Math.floor(beats / BEATS) + 1;
      this.beat = (beats % BEATS) + 1;
      this.picked = this.items.length ? this.items[0].id : null;
    },
  },
  methods: {
    /**
     * Places the marked item at the bar and beat, and closes
     *
     * @public
     */
    submit() {
      if (this.picked === null) return;
      const bar = Math.max(1, Math.round(Number(this.bar) || 1));
      const beat = Math.min(BEATS, Math.max(1, Math.round(Number(this.beat) || 1)));
      this.$emit('add', { id: this.picked, at: bar - 1 + (beat - 1) / BEATS });
      this.close();
    },
  },
};
</script>

<style scoped>
/* As the target picker: the list flush with the popup, the fields under a divider */
.timeline_add {
  width: var(--widget-width-md);
}
.timeline_add_list {
  height: calc(8 * var(--row-height));
  border-bottom: var(--border-width) solid var(--primary-dark);
}
.timeline_add_at {
  padding: var(--space-6);
}
/* A row: its colour, its name, its length */
.timeline_add_swatch {
  flex-shrink: 0;
  width: var(--icon-sm);
  height: var(--icon-sm);
  margin-right: var(--space-4);
}
.timeline_add_name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-family: Roboto-Regular;
  font-size: var(--font-sm);
  color: var(--secondary-lighter);
}
.timeline_add_more {
  flex-shrink: 0;
  margin-left: var(--space-4);
  font-size: var(--font-xs);
  color: var(--secondary-light);
}
</style>
