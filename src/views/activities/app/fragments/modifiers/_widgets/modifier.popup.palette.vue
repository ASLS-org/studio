<template>
  <uk-popup
    v-model="state"
    :header="{ title }"
    :valid="!!name.trim()"
    :validate-txt="renaming ? 'ok' : 'add'"
    @submit="submit()"
    @input="update()"
  >
    <uk-flex
      class="palette_popup"
      col
      :gap="12"
    >
      <uk-txt-input
        v-model="name"
        label="Name"
      />
    </uk-flex>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';

/**
 * @component ModifierPopupPalette A palette's name: asked when one is added (prefilled like
 * "Colour 1"), or to rename one
 */
export default {
  name: 'ModifierPopupPalette',
  compatConfig: {
    MODE: 3,
  },
  mixins: [PopupMixin],
  props: {
    /**
     * The popup's title ("Add Colour palette", "Rename palette")
     */
    title: {
      type: String,
      default: '',
    },
    /**
     * The name it opens with
     */
    initial: {
      type: String,
      default: '',
    },
    /**
     * Renaming (OK) rather than adding (ADD)
     */
    renaming: Boolean,
  },
  emits: ['name'],
  data() {
    return {
      /**
       * The name typed
       */
      name: this.initial,
    };
  },
  watch: {
    modelValue(open) {
      // Each opening starts from the given name
      if (open) this.name = this.initial;
    },
  },
  methods: {
    /**
     * Gives the name, then closes
     *
     * @public
     */
    submit() {
      this.$emit('name', this.name.trim());
      this.close();
    },
  },
};
</script>

<style scoped>
.palette_popup {
  height: 100%;
  width: 100%;
  padding: var(--space-5);
  min-width: var(--widget-width-md);
}
</style>
