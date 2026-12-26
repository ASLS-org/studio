<template>
  <uk-flex
    col
    class="presets"
  >
    <!-- The family's presets: drag to reorder, Ctrl/Shift-click and Delete, double-click to
      rename -->
    <uk-list
      class="presets_list"
      :items="items"
      :selection="pickedId === null ? [] : [pickedId]"
      filterable
      draggable
      deletable
      empty-text="No presets yet: SAVE adds one"
      @select="pick"
      @delete="remove"
      @reorder="reorder"
    >
      <template #row="{ item }">
        <span
          class="presets_row"
          :title="`${item.name} (double-click to rename)`"
        >
          <span
            v-if="item.swatch"
            class="presets_swatch"
            :style="{ background: item.swatch }"
          />
          <uk-cue-picture
            v-else-if="family === 'position'"
            class="presets_picture"
            :picture="item.picture"
          />
          <span
            v-else
            class="presets_row_icon"
            :class="rowIcon"
          />
          <input
            v-if="renamingId === item.id"
            ref="rename"
            class="presets_rename"
            :value="item.name"
            @click.stop
            @pointerdown.stop
            @keydown.stop="onRenameKey($event, item)"
            @blur="rename(item, $event.target.value)"
          >
          <h4
            v-else
            class="presets_row_name"
            @dblclick.stop="startRename(item)"
          >{{ item.name }}</h4>
          <span style="flex: 1" />
          <h4
            v-if="item.more"
            class="presets_row_more"
          >
            {{ item.more }}
          </h4>
        </span>
      </template>
    </uk-list>
    <popup-preset
      v-model="savePopupState"
      :title="`Save ${noun}`"
      :initial="nextName"
      :presets="saved"
      @save="(data) => $emit('save-preset', { family, ...data })"
    />
  </uk-flex>
</template>

<script>
import { FAMILY_LOOKS } from '@/views/utils/cue.families';
import { maskClass } from '@/views/components/uikit/icons/icon.mask';
import History from '@/models/DMX/history';
import Palettes from '@/models/DMX/palettes';
import {
  nextPresetName, deletePresets, presetColour, presetAim,
} from '@/views/utils/presets';
import PopupPreset from './modifier.popup.preset.vue';

/**
 * @component ModifierPresets A widget's preset list, at its right end (the colour picker's,
 * Pan/Tilt's): the show's presets of one family (how many scenes link to each). A click asks the
 * panel to put a preset on the selection (`preset`);
 * the widget's ADD (`openSave()`) asks it to save the selection (`save-preset`, from a popup: a
 * name, a new preset or one to overwrite). Reordering (drag), deleting (bin, or Ctrl/Shift-click
 * then Delete) and renaming (double-click) happen here
 */
export default {
  name: 'ModifierPresets',
  compatConfig: {
    MODE: 3,
  },
  components: {
    PopupPreset,
  },
  props: {
    /**
     * The family the presets are for ('colour' or 'position')
     */
    family: {
      type: String,
      default: 'colour',
    },
  },
  emits: ['preset', 'save-preset'],
  data() {
    return {
      savePopupState: false,
      /**
       * The row picked last (its id), shown selected
       */
      pickedId: null,
      /**
       * The row being renamed (its id)
       */
      renamingId: null,
    };
  },
  computed: {
    /**
     * The family's saved presets, in their order
     *
     * @type {Array<Palette>}
     */
    saved() {
      return this.$show.palettePool.ofFamily(this.family);
    },
    noun() {
      return this.family === 'colour' ? 'colour' : 'position';
    },
    nextName() {
      return nextPresetName(this.$show, this.family, FAMILY_LOOKS[this.family].label);
    },
    rowIcon() {
      return maskClass(FAMILY_LOOKS[this.family].icon);
    },
    /**
     * How many scenes link to each preset, by its id
     *
     * @type {Map<Number, Number>}
     */
    links() {
      return Palettes.linkCounts(this.family, this.$show.groupPool.groups);
    },
    /**
     * The rows: the family's presets, with how many scenes link to each
     *
     * @type {Array<Object>}
     */
    items() {
      return this.saved.map((palette) => {
        const links = this.links.get(palette.id) || 0;
        const rgb = this.family === 'colour' ? this.rgbOf(palette) : null;
        // A position preset drawn as a scene tile draws its aim
        const aim = this.family === 'position' ? presetAim(this.$show, palette) : null;
        return {
          id: `preset-${palette.id}`,
          name: palette.name,
          more: links ? `${links} scene${links === 1 ? '' : 's'}` : '',
          swatch: rgb ? `rgb(${rgb.join(',')})` : null,
          picture: aim ? { kind: 'dots', dots: [aim] } : null,
          palette,
        };
      });
    },
  },
  methods: {
    /**
     * Opens the save popup (the widget's ADD)
     *
     * @public
     */
    openSave() {
      this.savePopupState = true;
    },
    /**
     * A colour preset's colour
     *
     * @public
     * @param {Palette} palette
     * @returns {?Array<Number>} rgb 0-255
     */
    rgbOf(palette) {
      return presetColour(this.$show, palette);
    },
    /**
     * A row clicked: the panel puts the preset on the selection
     *
     * @public
     * @param {Object} item the row's item
     */
    pick(item) {
      if (!item || this.renamingId !== null) return;
      this.pickedId = item.id;
      this.$emit('preset', item.palette);
    },
    /**
     * Rows deleted (the bin, or Delete on the highlighted rows, confirmed): one undo step;
     * scenes linked to them keep their values
     *
     * @public
     * @param {Array<Object>} items the rows' items
     */
    remove(items) {
      const presets = items.map((item) => item.palette).filter(Boolean);
      if (!presets.length) return;
      deletePresets(this.$show, presets);
      if (items.some((item) => item.id === this.pickedId)) this.pickedId = null;
    },
    /**
     * A row dragged: the preset moves in its family's order
     *
     * @public
     * @param {{original: Number, final: Number}} move row indexes
     */
    reorder({ original, final }) {
      this.$show.palettePool.moveInFamily(this.family, original, final);
      this.$show.refreshSaveState();
    },
    /**
     * Double-click on a saved preset's name: it turns into a field
     *
     * @public
     * @param {Object} item the row's item
     */
    startRename(item) {
      this.renamingId = item.id;
      this.$nextTick(() => {
        const field = Array.isArray(this.$refs.rename) ? this.$refs.rename[0] : this.$refs.rename;
        if (field) {
          field.focus();
          field.select();
        }
      });
    },
    onRenameKey(e, item) {
      if (e.key === 'Enter') e.target.blur();
      if (e.key === 'Escape') {
        this.renamingId = null;
        e.preventDefault();
      }
      if (!['Enter', 'Escape'].includes(e.key)) return;
      if (e.key === 'Enter') this.rename(item, e.target.value);
    },
    /**
     * Renames a preset (an empty name keeps the old one): one undo step
     *
     * @public
     * @param {Object} item the row's item
     * @param {String} name
     */
    rename(item, name) {
      if (this.renamingId !== item.id) return;
      this.renamingId = null;
      const trimmed = String(name).trim();
      if (!item.palette || !trimmed || trimmed === item.palette.name) return;
      History.step('Rename Preset', () => { item.palette.name = trimmed; });
      this.$show.refreshSaveState();
    },
  },
};
</script>

<style scoped>
.presets {
  /* At least this wide, and filling the widget's right end */
  flex: 1 0 auto;
  width: var(--widget-width-sm);
  min-width: var(--widget-width-sm);
  height: 100%;
  border-left: var(--border-width) solid var(--primary-dark);
}
.presets_list {
  flex: 1;
  min-height: 0;
  width: 100%;
}
.presets_row {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  flex: 1;
  min-width: 0;
}
.presets_swatch {
  flex-shrink: 0;
  width: var(--icon-sm);
  height: var(--icon-sm);
  border: var(--border-width) solid var(--secondary-light);
}
.presets_picture {
  flex-shrink: 0;
}
.presets_row_icon {
  flex-shrink: 0;
  width: var(--icon-xs);
  height: var(--icon-xs);
  background-color: var(--secondary-lighter);
}
.presets_row_name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.presets_rename {
  flex: 1;
  min-width: 0;
  height: var(--control-height);
  padding: 0 var(--space-2);
  background: var(--primary-dark);
  color: var(--secondary-lighter);
  border: var(--border-width) solid var(--accent-blue);
  font-family: Roboto-Regular;
  font-size: var(--font-xs);
  outline: 0;
}
.presets_row_more {
  flex-shrink: 0;
  color: var(--secondary-light);
}
</style>
