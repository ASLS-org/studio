<template>
  <!-- Lit from the bottom: bright up to what the group's playback sends after the masters, faint
    up to what its cues ask for (the master column: the rig) -->
  <uk-flex
    reverse
    col
    center-both
    class="uikit_vuemeter"
    :gap="4"
    :title="`Output ${output}%`"
  >
    <div
      v-for="i in count"
      :key="i"
      class="uikit_vuemeter_dot"
      :class="{ sent: i <= sent, asked: i > sent && i <= asked }"
      :style="{ '--dot-color': colour }"
    />
  </uk-flex>
</template>

<script>
import LiveMixin from '@/views/mixins/live.mixin';
import { toRaw } from '@/models/utils/reactivity';

/**
 * How many dots a column has
 *
 * @constant {Number} DOTS
 */
const DOTS = 5;

/**
 * @component A group column's level dots. On its own so that a level moving redraws the dots, not
 * the column
 */
export default {
  name: 'UkCueMeter',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [LiveMixin],
  props: {
    /**
     * Handle to group instance, null for the rig (the master column)
     */
    group: {
      type: Object,
      default: null,
    },
    /**
     * Colour of the lit dots
     */
    colour: {
      type: String,
      default: 'var(--secondary-lighter)',
    },
  },
  data() {
    return { count: DOTS };
  },
  computed: {
    /**
     * Every master setting (knobs, Isolate, Blackout, DBO), so the dots follow them at once, also
     * while the show is paused
     *
     * @type {String}
     */
    masterSettings() {
      const { master } = this.$show;
      const groups = this.$show.groupPool.groups
        .map((group) => `${group.master}/${group.solo}/${group.disabled}`);
      return `${master.level}/${master.blackout}/${groups.join()}`;
    },
    /**
     * What the group's playback asks for and sends after the masters (the master column: the
     * rig), 0-1 each, refreshed by the live ticker and by any master setting
     *
     * @type {{asked: Number, sent: Number}}
     */
    levels() {
      const master = toRaw(this.$show.master);
      // Touched so a master setting refreshes it (it is always set)
      if (!this.masterSettings) return { asked: 0, sent: 0 };
      // The factors as the settings stand now (the next packed frame computes the same)
      master.prepare();
      return this.live(this.group ? master.groupLevels(this.group) : master.rigLevels());
    },
    /**
     * The output in percent. As the dots' counts: a number of its own, so that levels that stay as
     * they are draw nothing again
     *
     * @type {Number}
     */
    output() {
      return Math.round(this.levels.sent * 100);
    },
    /**
     * How many dots light bright: any level lights the first
     *
     * @type {Number}
     */
    sent() {
      return Math.ceil(this.levels.sent * DOTS);
    },
    /**
     * How many dots light at least faintly
     *
     * @type {Number}
     */
    asked() {
      return Math.ceil(this.levels.asked * DOTS);
    },
  },
};
</script>

<style scoped>
.uikit_vuemeter_dot {
  height: 10px;
  width: 10px;
  border-radius: var(--radius-round);
  box-shadow: inset 1px 1px 2px var(--primary-dark);
  background: var(--secondary-dark);
  transition: all .2s;
}
/* Sent after the masters: the column's colour; asked for but held back: a faint tint of it */
.uikit_vuemeter_dot.sent {
  background: var(--dot-color);
}
.uikit_vuemeter_dot.asked {
  background: color-mix(in srgb, var(--dot-color) 30%, var(--secondary-dark));
}
</style>
