<template>
  <uk-widget
    class="palettes_widget"
    dockable
    :header="header"
    :actions="headerActions"
  >
    <!-- One column per family a palette can be made for -->
    <div class="palette_columns">
      <div
        v-for="column in columns"
        :key="column.key"
        class="palette_column"
        :class="`palette_column_${column.key}`"
      >
        <div
          class="palette_column_title"
          :title="column.hint"
        >
          <span
            class="palette_column_icon"
            :class="maskIcons[column.icon]"
          />
          <h4 class="palette_column_label">
            {{ column.label }}
          </h4>
          <uk-button
            class="palette_column_add"
            icon="new"
            label="add"
            :disabled="!column.savable"
            :title="column.savable
              ? `Saves the selected fixtures' ${column.label.toLowerCase()} as a palette`
              : `The selected fixtures have no ${column.label.toLowerCase()} to save`"
            @click="openAdd(column)"
          />
        </div>
        <uk-list
          class="palette_column_list"
          :items="column.items"
          :selection="markedId === null ? [] : [markedId]"
          :disabled="column.disabled"
          deletable
          no-highlight
          empty-text="No palettes"
          @select="pick"
          @delete="remove"
        >
          <template #row="{ item }">
            <span
              class="palette_row"
              :title="item.name"
            >
              <span
                v-if="item.swatch"
                class="palette_swatch"
                :style="{ background: item.swatch }"
              />
              <span
                v-else
                class="palette_row_icon"
                :class="maskIcons[column.icon]"
              />
              <h4 class="palette_row_name">{{ item.name }}</h4>
            </span>
          </template>
        </uk-list>
      </div>
    </div>
    <popup-palette
      v-model="namePopupState"
      :title="namePopup.title"
      :initial="namePopup.initial"
      :renaming="namePopup.renaming"
      @name="named"
    />
  </uk-widget>
</template>

<script>
import { FAMILY_LOOKS } from '@/views/utils/cue.families';
import { maskClass } from '@/views/components/uikit/icons/icon.mask';
import { readColor } from '@/models/DMX/cell.access';
import Palettes from '@/models/DMX/palettes';
import History from '@/models/DMX/history';
import { PALETTE_FAMILIES } from '@/models/DMX/palette.model';
import PopupPalette from './modifier.popup.palette.vue';

/**
 * Icons of the heads and rows, as mask classes
 *
 * @constant {Object} MASK_ICONS
 */
const MASK_ICONS = Object.fromEntries(PALETTE_FAMILIES
  .map((key) => FAMILY_LOOKS[key].icon).map((name) => [name, maskClass(name)]));

/**
 * @component ModifierWidgetPalettes The show's palettes, one column per family (Colour, Position,
 * Beam): **add** saves the selected fixtures' values of that family as a new palette, a click puts
 * a palette on them, the bin deletes it (linked scenes keep their values). **Rename** and
 * **Update** act on the palette clicked last. Where values are read from and written to is the
 * panel's: the universe view's stage (programmer), or the scene editor's scene (links)
 */
export default {
  name: 'ModifierWidgetPalettes',
  compatConfig: {
    MODE: 3,
  },
  components: {
    PopupPalette,
  },
  props: {
    /**
     * The panel it sits in ('universe' or 'group'): its popup belongs to it
     */
    owner: {
      type: String,
      default: 'universe',
    },
    /**
     * The only family whose palettes apply here (a scene's), null for all
     */
    family: {
      type: String,
      default: null,
    },
    /**
     * The families the selected fixtures have something of to save (ADD and UPDATE)
     */
    savable: {
      type: Array,
      default: () => PALETTE_FAMILIES,
    },
  },
  emits: ['apply', 'add', 'update'],
  data() {
    return {
      header: { title: 'Palettes', icon: 'colorpreset' },
      maskIcons: MASK_ICONS,
      /**
       * The palette clicked last: Rename and Update act on it
       */
      markedId: null,
      /**
       * What the name popup is for: a new palette of a family, or renaming the marked one
       */
      namePopup: {
        title: '', initial: '', renaming: false, family: null,
      },
    };
  },
  computed: {
    /**
     * The name popup's state, a popup of the panel
     */
    namePopupState: {
      get() {
        return this.$view ? this.$view.isOpen(this.popupName) : false;
      },
      set(state) {
        if (!this.$view) return;
        if (state) this.$view.openModal(this.popupName, this.owner);
        else this.$view.closeModal(this.popupName);
      },
    },
    popupName() {
      return `palettes.name.${this.owner}`;
    },
    pool() {
      return this.$show.palettePool;
    },
    /**
     * The palette clicked last, while it exists
     *
     * @type {?Object}
     */
    marked() {
      return this.pool.palettes.find((palette) => palette.id === this.markedId) || null;
    },
    headerActions() {
      return [
        {
          text: 'rename',
          icon: 'wrench',
          title: 'Renames the palette clicked last',
          disabled: !this.marked,
          callback: () => this.openRename(),
        },
        {
          text: 'update',
          icon: 'save',
          title: "Saves the selected fixtures' values into the palette clicked last: every scene "
            + 'linked to it follows',
          disabled: !this.marked || !this.savable.includes(this.marked.family)
            || (!!this.family && this.marked.family !== this.family),
          callback: () => this.$emit('update', this.marked),
        },
      ];
    },
    /**
     * The name of the only family that applies here
     *
     * @type {String}
     */
    familyLabel() {
      return this.family && FAMILY_LOOKS[this.family] ? FAMILY_LOOKS[this.family].label : '';
    },
    columns() {
      return PALETTE_FAMILIES.map((key) => ({
        key,
        label: FAMILY_LOOKS[key].label,
        icon: FAMILY_LOOKS[key].icon,
        disabled: !!this.family && key !== this.family,
        hint: this.family && key !== this.family
          ? `This scene sets ${this.familyLabel}: only its palettes apply` : null,
        savable: (!this.family || key === this.family) && this.savable.includes(key),
        items: this.pool.ofFamily(key).map((palette) => ({
          id: palette.id,
          name: palette.name,
          palette,
          swatch: key === 'colour' ? this.swatchOf(palette) : null,
        })),
      }));
    },
  },
  methods: {
    /**
     * A colour palette's colour: its look, else from its first saved fixture still in the show
     *
     * @public
     * @param {Object} palette
     * @returns {?String} CSS colour
     */
    swatchOf(palette) {
      if (palette.look && palette.look.rgb) return `rgb(${palette.look.rgb.join(',')})`;
      const ids = Object.keys(palette.values);
      for (let i = 0; i < ids.length; i++) {
        const fixture = this.$show.fixturePool.fixtures.find((f) => f.id === Number(ids[i]));
        const channels = fixture && palette.valuesFor(fixture);
        if (channels) {
          const rgb = readColor(fixture.channels, null, (index) => channels[index] ?? 0);
          return `rgb(${rgb.join(',')})`;
        }
      }
      return null;
    },
    /**
     * A palette clicked: marked, and put on the selected fixtures by the panel
     *
     * @public
     * @param {Object} item the row's item
     */
    pick(item) {
      this.markedId = item.id;
      this.$emit('apply', item.palette);
    },
    openAdd(column) {
      const count = this.pool.ofFamily(column.key).length;
      this.namePopup = {
        title: `Add ${column.label} palette`,
        initial: `${column.label} ${count + 1}`,
        renaming: false,
        family: column.key,
      };
      this.namePopupState = true;
    },
    openRename() {
      this.namePopup = {
        title: 'Rename palette', initial: this.marked.name, renaming: true, family: null,
      };
      this.namePopupState = true;
    },
    /**
     * The name popup confirmed: renames the marked palette, or asks the panel to add one
     *
     * @public
     * @param {String} name
     */
    named(name) {
      if (this.namePopup.renaming) {
        if (this.marked) History.step('Rename Palette', () => { this.marked.name = name; });
      } else {
        this.$emit('add', { family: this.namePopup.family, name });
      }
      this.$show.refreshSaveState();
    },
    /**
     * Deletes palettes (a row's bin or Delete, confirmed): linked scenes keep their values
     *
     * @public
     * @param {Array<Object>} items the rows' items
     */
    remove(items) {
      items.forEach((item) => Palettes.remove(
        item.palette,
        this.pool,
        this.$show.groupPool.groups,
      ));
      this.$show.refreshSaveState();
    },
  },
};
</script>

<style scoped>
.palettes_widget {
  /* Three columns of list rows, as wide as three of the cue pool's */
  width: 580px;
  max-width: 580px !important;
  min-width: 580px !important;
}
.palette_columns {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--border-width);
  height: 100%;
  width: 100%;
  background: var(--primary-dark);
}
.palette_column {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--primary-light);
}
.palette_column_title {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  height: var(--row-height);
  padding: 0 var(--space-4);
  border-bottom: var(--border-width) solid var(--primary-dark);
}
.palette_column_icon,
.palette_row_icon {
  flex-shrink: 0;
  width: var(--icon-xs);
  height: var(--icon-xs);
  background-color: var(--secondary-lighter);
}
.palette_column_label {
  flex: 1;
  min-width: 0;
  font-size: var(--font-xs);
  text-transform: uppercase;
  color: var(--secondary-lighter);
}
.palette_column_add {
  flex-shrink: 0;
}
.palette_column_list {
  flex: 1;
  min-height: 0;
}
.palette_row {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  flex: 1;
  min-width: 0;
}
.palette_swatch {
  flex-shrink: 0;
  width: var(--icon-md);
  height: var(--icon-md);
  border-radius: var(--radius-sm);
}
.palette_row_name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: Roboto-medium;
}
</style>
