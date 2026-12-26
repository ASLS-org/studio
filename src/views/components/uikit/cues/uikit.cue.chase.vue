<template>
  <div
    class="uikit_chase"
    :style="{ background: colour, top: `${chase.id * rowHeight}px` }"
    :class="{ playing, waiting, selected }"
  >
    <div
      class="uikit_chase_btn"
      @mousedown.stop
      @mouseup.stop
      @click.stop="$emit('toggle')"
    >
      <uk-icon
        v-if="playing"
        class="uikit_chase_icon"
        :name="'stop'"
      />
      <uk-icon
        v-else
        class="uikit_chase_icon"
        :name="'play'"
      />
    </div>
    <div
      class="uikit_chase_loader"
      :style="{ transform: `scaleX(${progress})` }"
    />
    <h4 class="uikit_chase_title">
      {{ chase.name }}
    </h4>
  </div>
</template>

<script>
import LiveMixin from '@/views/mixins/live.mixin';
import { CHASE_ROW_HEIGHT } from '@/views/utils/geometry';

/** Steps the progress is drawn in */
const PROGRESS_STEPS = 256;

/**
 * @component A chase's cell in a group's column. On its own so that playing redraws the cells
 * that play, not the column
 */
export default {
  name: 'UkCueChase',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [LiveMixin],
  props: {
    /**
     * Handle to chase instance
     */
    chase: {
      type: Object,
      required: true,
    },
    /**
     * The cell's colour
     */
    colour: {
      type: String,
      default: null,
    },
    /**
     * Whether the chase is the one in view
     */
    selected: Boolean,
  },
  emits: ['toggle'],
  data() {
    return {
      /**
       * A chase row's height (fixed geometry, px)
       */
      rowHeight: CHASE_ROW_HEIGHT,
    };
  },
  computed: {
    /**
     * Whether it plays, read live
     *
     * @type {Boolean}
     */
    playing() {
      return !!this.live(this.chase.state);
    },
    /**
     * Whether it is pressed but hasn't begun, read live
     *
     * @type {Boolean}
     */
    waiting() {
      return !!this.live(this.chase.waiting);
    },
    /**
     * How far it is, 0 to 1, read live, in steps about as fine as the cell's pixels: a long
     * chase is redrawn only when it shows
     *
     * @type {Number}
     */
    progress() {
      return Math.round((this.live(this.chase.elapsedPerc) || 0) * PROGRESS_STEPS) / PROGRESS_STEPS;
    },
  },
};
</script>

<style scoped src="./uikit.chase.css"></style>
