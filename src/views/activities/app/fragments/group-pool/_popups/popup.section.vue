<template>
  <uk-popup
    v-model="state"
    :header="{ title: 'Section' }"
    validate-txt="ok"
    @submit="submit"
    @input="update()"
  >
    <uk-flex
      class="section_popup"
      col
      :gap="8"
    >
      <uk-txt-input
        v-model="name"
        label="Name"
        :placeholder="`Section ${row}`"
      />
      <uk-select-input
        label="Colour"
        :options="options"
        :model-value="colourIndex"
        @input="(i) => { colourIndex = Number(i); }"
      />
    </uk-flex>
  </uk-popup>
</template>

<script>
import colorMixin from '@/views/mixins/color.mixin';
import PopupMixin from '@/views/mixins/popup.mixin';
import History from '@/models/DMX/history';

/**
 * @component A section's settings (a row of the group pool's Sections column): its name and its
 * colour (none, or one of the palette). OK applies them as one undo step; Cancel, or closing,
 * changes nothing
 */
export default {
  name: 'PopupSection',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [colorMixin, PopupMixin],
  props: {
    /**
     * The section's row
     */
    row: {
      type: Number,
      default: 0,
    },
  },
  emits: ['update:modelValue', 'input', 'submit'],
  data() {
    return {
      /**
       * The name being edited
       */
      name: '',
      /**
       * The colour picked (its palette index)
       */
      colourIndex: 0,
    };
  },
  computed: {
    /**
     * The palette (every section has a colour: its row's until one is picked)
     *
     * @type {Array<String>}
     */
    options() {
      return this.colorOptions;
    },
  },
  watch: {
    // Each opening starts from the section as it is
    modelValue: {
      immediate: true,
      handler(open) {
        if (!open) return;
        const section = this.$show.sections.find(this.row);
        this.name = section?.name || '';
        // By value (getIndexFromColor reads a palette key, and adds one when it misses)
        const colour = this.$show.sections.colorOf(this.row);
        this.colourIndex = Math.max(0, this.getColors().indexOf(colour));
      },
    },
  },
  methods: {
    /**
     * OK: the name and colour, as one undo step
     *
     * @public
     */
    submit() {
      const color = this.getColors()[this.colourIndex];
      const section = this.$show.sections.find(this.row);
      const name = String(this.name || '').trim();
      if ((section?.name || '') !== name || this.$show.sections.colorOf(this.row) !== color) {
        History.step('Edit Section', () => {
          Object.assign(this.$show.sections.section(this.row), { name, color });
        });
      }
      this.close();
    },
  },
};
</script>

<style scoped>
.section_popup {
  width: var(--widget-width-sm);
  padding: var(--space-6);
}
</style>
