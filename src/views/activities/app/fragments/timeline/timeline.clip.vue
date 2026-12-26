<template>
  <uk-flex class="timeline_clip">
    <chase-modifier
      v-if="chase"
      :edit-chase="chase"
      :edit-group="group"
      :deletable="false"
    />
    <!-- Nothing picked: the empty state, as an empty list's -->
    <div
      v-else
      class="timeline_clip_empty"
    >
      <h3>No clip selected: click one to edit its chase</h3>
    </div>
  </uk-flex>
</template>

<script>
import ChaseModifier from '../modifiers/chase/chase.modifier.fragment.vue';

/**
 * @component The Timeline's clip panel (below the arrangement, always there, as Program's modifier
 * strip): the selected clip's chase in its own editor (settings and Sequence), as Ableton's Clip
 * view; its edits change every clip of that chase. Idle, with
 * its empty state, when no clip is selected
 */
export default {
  name: 'TimelineClip',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  components: {
    ChaseModifier,
  },
  computed: {
    /**
     * The clip selected last
     *
     * @type {?Object}
     */
    clip() {
      return this.$view.clip;
    },
    /**
     * Its group
     *
     * @type {?Object}
     */
    group() {
      return this.clip ? this.$show.timeline.groupOf(this.clip) : null;
    },
    /**
     * Its chase
     *
     * @type {?Object}
     */
    chase() {
      return this.clip ? this.$show.timeline.chaseOf(this.clip) : null;
    },
  },
};
</script>

<style scoped>
/* As the modifier strip: idle stripes behind its widgets */
.timeline_clip {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  background: var(--primary-light) var(--idle-stripes);
  border-top: var(--border-width) solid var(--primary-dark);
  overflow: hidden;
  overflow-x: auto;
  z-index: 20;
}
.timeline_clip_empty {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
}
.timeline_clip_empty > h3 {
  color: var(--secondary-light);
  text-transform: uppercase;
  font-family: roboto-regular;
}
</style>
