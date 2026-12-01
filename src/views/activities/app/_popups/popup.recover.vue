<template>
  <uk-popup
    v-model="state"
    backdrop
    :movable="false"
    :header="headerData"
    validate-txt="recover"
    cancel-txt="discard"
    :on-cancel="discard"
    @submit="recover"
    @input="update()"
  >
    <uk-flex
      col
      class="recover_body"
      gap="12"
    >
      <p class="recover_text">
        Studio closed with unsaved changes to "{{ record?.name || 'Untitled' }}".
      </p>
      <div class="recover_times">
        <h4>Unsaved changes</h4>
        <p>{{ when(record?.at) }}</p>
        <h4>Last save</h4>
        <p>{{ when(record?.savedAt) }}</p>
      </div>
    </uk-flex>
  </uk-popup>
</template>

<script>
import PopupMixin from '@/views/mixins/popup.mixin';
import formatWhen from '@/views/utils/when';

/**
 * At startup, when Studio closed with unsaved changes: Recover opens them (still unsaved),
 * Discard keeps the last save and the discarded changes as a version (models/DMX/show.store.js)
 */
export default {
  name: 'PopupRecover',
  compatConfig: {
    MODE: 3,
  },
  mixins: [PopupMixin],
  props: {
    /**
     * The recovery copy `{ name, at, savedAt, data }`
     */
    record: {
      type: Object,
      default: null,
    },
  },
  data() {
    return {
      /**
       * Popup header definition
       */
      headerData: { title: 'Recover Show' },
      /**
       * Recover or Discard was chosen (any other close discards)
       */
      chosen: false,
    };
  },
  watch: {
    state(open) {
      // Closed with × or Escape: the changes are discarded (kept as a version), as with Discard
      if (!open && !this.chosen && this.record) this.discard();
    },
  },
  methods: {
    when: formatWhen,
    /**
     * Opens the unsaved changes, still marked unsaved
     *
     * @public
     */
    async recover() {
      const { record } = this;
      this.chosen = true;
      this.close();
      await this.$show.recover(record);
      // At startup nothing is in view yet: the show loads in place, as the first load does
      this.$view.reset();
      this.$show.loading.state = false;
    },
    /**
     * Keeps the last save, and the discarded changes as a version
     *
     * @public
     */
    async discard() {
      const { record } = this;
      this.chosen = true;
      await this.$show.discardRecovery(record);
    },
  },
};
</script>

<style scoped>
.recover_body {
  width: var(--widget-width-xl);
  padding: var(--space-7);
}
.recover_text {
  display: block;
}
/* Two label / value rows, aligned */
.recover_times {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--space-3) var(--space-7);
  align-items: center;
}
</style>
