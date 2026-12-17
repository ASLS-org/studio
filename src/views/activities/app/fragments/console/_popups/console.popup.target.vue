<template>
  <uk-popup
    v-model="state"
    :header="{ title: 'Choose target' }"
    :valid="!!picked"
    validate-txt="ok"
    @submit="submit"
    @input="update()"
  >
    <uk-flex class="target_picker">
      <!-- Where to look: all, the show, each group, unfolding to their categories -->
      <div class="target_picker_tree">
        <uk-list
          :items="tree"
          :selection="[category]"
          no-highlight
          @selection="pickCategory"
        />
      </div>
      <!-- What is there: a click marks one, a double-click picks it -->
      <div class="target_picker_items">
        <uk-list
          :items="items"
          :selection="picked ? [picked] : []"
          filterable
          no-highlight
          empty-text="Nothing this widget can drive here"
          @selection="(rows) => { picked = rows[0] ? rows[0].id : null; }"
          @activate="(row) => { picked = row.id; submit(); }"
        >
          <!-- A cue's picture, a chase's colour, else an icon of what it is (or nothing) -->
          <template #row="{ item }">
            <span class="target_picker_preview">
              <uk-cue-picture
                v-if="item.picture"
                :picture="item.picture"
              />
              <span
                v-else-if="item.swatch"
                class="target_picker_swatch"
                :style="{ background: item.swatch }"
              />
              <span
                v-else-if="item.icon"
                class="target_picker_icon"
                :class="maskClass(item.icon)"
              />
            </span>
            <span class="target_picker_name">{{ item.name }}</span>
          </template>
        </uk-list>
      </div>
    </uk-flex>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';
import { maskClass } from '@/views/components/uikit/icons/icon.mask';
import { previewOf } from '@/views/utils/target.preview';
import {
  ALL_TARGETS, categoryOf, pathOf, treeOf,
} from '@/views/utils/target.tree';

/**
 * @component The console's target picker: the targets a widget can drive, by where they are (all
 * of them, the show's clock, masters and Master rows, each group's master, chases and cues by
 * family) on the left, and the chosen place's targets on the right, searchable. OK or a
 * double-click picks one.
 */
export default {
  name: 'ConsolePopupTarget',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [PopupMixin],
  props: {
    /**
     * The targets offered (models/DMX/targets.js), already the ones the widget's kind can drive
     */
    targets: {
      type: Array,
      default: () => [],
    },
    /**
     * The current target's address, or null
     */
    current: {
      type: String,
      default: null,
    },
  },
  emits: ['update:modelValue', 'input', 'submit', 'pick'],
  data() {
    return {
      /**
       * The category in view (a tree row id)
       */
      category: ALL_TARGETS,
      /**
       * The marked target's address
       */
      picked: null,
    };
  },
  computed: {
    /**
     * The categories holding some of the targets
     *
     * @type {Array<Object>}
     */
    tree() {
      return treeOf(this.targets, this.$show.groupPool.groups);
    },
    /**
     * The category's targets (all of them with their path)
     *
     * @type {Array<Object>}
     */
    items() {
      const all = this.category === ALL_TARGETS;
      return this.targets
        .filter((t) => all || categoryOf(t) === this.category)
        .map((t) => ({ id: t.address, name: all ? pathOf(t) : t.label, ...this.previewOf(t) }));
    },
    /**
     * The show's cues and chases by address, for their previews
     *
     * @type {Map<String, Object>}
     */
    byAddress() {
      const map = new Map();
      this.$show.groupPool.groups.forEach((group) => {
        group.cuePool.cues.forEach((cue) => map.set(`lighting.cue.${cue.uid}`, cue));
        group.chasePool.chases.forEach((chase) => map.set(`lighting.chase.${chase.uid}`, chase));
      });
      return map;
    },
  },
  watch: {
    // Each opening shows where the current target is, marked
    modelValue: {
      immediate: true,
      handler(open) {
        if (!open) return;
        const target = this.targets.find((t) => t.address === this.current);
        this.category = target ? categoryOf(target) : ALL_TARGETS;
        this.picked = target ? target.address : null;
      },
    },
  },
  methods: {
    maskClass,
    /**
     * What a target's row shows before its name (views/utils/target.preview.js)
     *
     * @public
     * @param {Object} target
     * @returns {{picture?: Object, swatch?: String, icon?: String}}
     */
    previewOf(target) {
      return previewOf(target, this.byAddress.get(target.address), this.$show);
    },
    /**
     * A category chosen in the tree (a section only unfolds)
     *
     * @public
     * @param {Array<Object>} rows the selected rows
     */
    pickCategory(rows) {
      const row = rows[0];
      if (!row || row.unfold) return;
      this.category = row.id;
    },
    /**
     * OK: the marked target is picked, the picker closes
     *
     * @public
     */
    submit() {
      if (!this.picked) return;
      this.$emit('pick', this.picked);
      this.close();
    },
  },
};
</script>

<style scoped>
/* As the Arrange popup: the lists flush with the popup, a divider between them */
.target_picker {
  height: calc(12 * var(--row-height));
}
.target_picker_tree {
  width: var(--widget-width-sm);
  min-width: var(--widget-width-sm);
  height: 100%;
  border-right: var(--border-width) solid var(--primary-dark);
}
.target_picker_items {
  width: var(--widget-width-lg);
  height: 100%;
}
/* A row: its preview (or nothing), then its name */
.target_picker_preview {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: var(--icon-lg);
  height: var(--icon-lg);
  margin-right: var(--space-4);
}
.target_picker_swatch {
  width: var(--icon-sm);
  height: var(--icon-sm);
}
.target_picker_icon {
  width: var(--icon-md);
  height: var(--icon-md);
  background-color: var(--secondary-lighter);
}
.target_picker_name {
  min-width: 0;
  font-family: Roboto-Regular;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: var(--font-sm);
  color: var(--secondary-lighter);
}
</style>
