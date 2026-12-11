<template>
  <uk-popup
    v-model="state"
    :header="{ title }"
    :valid="!!name.trim()"
    validate-txt="save"
    @submit="submit()"
    @input="update()"
  >
    <uk-flex
      class="preset_popup"
      col
      :gap="12"
    >
      <uk-txt-input
        v-model="name"
        class="preset_popup_name"
        label="Name"
        auto-update
      />
      <!-- A new preset, or an existing one to overwrite (its linked scenes follow) -->
      <uk-select-input
        class="preset_popup_into"
        label="Into"
        :model-value="intoIndex"
        :options="intoOptions"
        @input="pickInto"
      />
    </uk-flex>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';

/**
 * @component ModifierPopupPreset Saves a preset (the colour picker's or Pan/Tilt's SAVE): a name,
 * prefilled like "Colour 3", and where it goes: a new preset, or an existing one to overwrite
 * (every scene linked to it follows)
 */
export default {
  name: 'ModifierPopupPreset',
  compatConfig: {
    MODE: 3,
  },
  mixins: [PopupMixin],
  props: {
    /**
     * The popup's title ("Save colour", "Save position")
     */
    title: {
      type: String,
      default: '',
    },
    /**
     * The name a new preset gets
     */
    initial: {
      type: String,
      default: '',
    },
    /**
     * The family's saved presets, which can be overwritten
     */
    presets: {
      type: Array,
      default: () => [],
    },
  },
  emits: ['save'],
  data() {
    return {
      /**
       * The name typed
       */
      name: this.initial,
      /**
       * 0: a new preset; else the preset at `intoIndex - 1`
       */
      intoIndex: 0,
    };
  },
  computed: {
    intoOptions() {
      return ['New preset', ...this.presets.map((preset) => preset.name)];
    },
  },
  watch: {
    modelValue(open) {
      // Each opening starts as a new preset with the given name
      if (open) {
        this.name = this.initial;
        this.intoIndex = 0;
      }
    },
  },
  methods: {
    /**
     * Picks where it goes: an existing preset brings its name
     *
     * @public
     * @param {Number} index
     */
    pickInto(index) {
      this.intoIndex = Number(index);
      const into = this.presets[this.intoIndex - 1];
      this.name = into ? into.name : this.initial;
    },
    /**
     * Gives the name and where it goes, then closes
     *
     * @public
     */
    submit() {
      const into = this.presets[this.intoIndex - 1] || null;
      this.$emit('save', { name: this.name.trim(), into });
      this.close();
    },
  },
};
</script>

<style scoped>
.preset_popup {
  height: 100%;
  width: 100%;
  padding: var(--space-5);
  min-width: var(--widget-width-md);
}
</style>
