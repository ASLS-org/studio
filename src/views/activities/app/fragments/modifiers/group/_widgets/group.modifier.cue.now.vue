<template>
  <div
    class="cue_column_now"
    :class="`now_${now.state}`"
    :title="title"
  >
    <span
      v-if="now.value"
      class="cue_now_value"
      :class="`value_${now.value.kind}`"
    >
      <span
        class="value_fill"
        :style="now.value.style"
      />
    </span>
    <p class="cue_column_now_text">
      {{ now.text }}
    </p>
  </div>
</template>

<script>
import { toRaw } from '@/models/utils/reactivity';
import LiveMixin from '@/views/mixins/live.mixin';
import { familyIndex } from '@/models/DMX/families';
import { familyNow } from '@/views/utils/cue.now';

/**
 * @component NOW, at the head of a cue pool column: where the group's family comes from and what it
 * shows (read only). On its own so that a value moving redraws this line, not the pool
 */
export default {
  name: 'GroupModifierCueNow',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [LiveMixin],
  props: {
    /**
     * Handle to group instance
     */
    group: {
      type: Object,
      required: true,
    },
    /**
     * The column: its family's key and label
     */
    column: {
      type: Object,
      required: true,
    },
  },
  computed: {
    /**
     * What NOW shows (cue.now.js), refreshed with the live ticker: holders and values change
     * outside Vue
     *
     * @type {Object}
     */
    now() {
      // Read raw, but again when the group gains or loses a fixture
      this.live(this.group.fixturePool?.fixtures.length);
      return familyNow(toRaw(this.group), familyIndex(this.column.key));
    },
    /**
     * Where the family comes from, in words
     *
     * @type {String}
     */
    title() {
      const { now, column } = this;
      if (now.state === 'kept') {
        return `${column.label} keeps ${now.text.slice('kept: '.length)}'s last value: no cue `
          + 'holds it';
      }
      if (now.state === 'held') return `${column.label} comes from ${now.text}`;
      return `${column.label} rests: no cue holds it`;
    },
  },
};
</script>

<style scoped>
.cue_column_now {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  height: var(--row-height);
  padding: 0 var(--space-4);
}
.cue_column_now_text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--font-sm);
  color: var(--secondary-lighter);
}
.now_rest .cue_column_now_text {
  color: var(--secondary-light);
}
.cue_now_value {
  position: relative;
  flex-shrink: 0;
  width: var(--icon-md);
  height: var(--icon-md);
  border-radius: var(--radius-sm);
  background: var(--primary-dark);
  overflow: hidden;
}
.value_swatch .value_fill {
  position: absolute;
  inset: 0;
}
.value_level .value_fill {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--secondary-lighter);
}
.value_dot .value_fill {
  position: absolute;
  width: var(--space-2);
  height: var(--space-2);
  margin: 0 0 calc(var(--space-2) / -2) calc(var(--space-2) / -2);
  border-radius: var(--radius-round);
  background: var(--secondary-lighter);
}
</style>
