<template>
  <uk-flex class="timeline_clip">
    <!-- An audio clip: its own panel -->
    <timeline-audio
      v-if="audio"
      :key="clip.id"
      :clip="clip"
    />
    <!-- A camera shot: its own too -->
    <timeline-shot
      v-else-if="shot"
      :key="clip.id"
      :shot="clip"
    />
    <chase-modifier
      v-else-if="chase"
      :edit-chase="chase"
      :edit-group="group"
      :deletable="false"
    />
    <!-- Nothing picked: the empty state, as an empty list's -->
    <div
      v-else
      class="timeline_clip_empty"
    >
      <h3>No clip selected: click one to edit it</h3>
    </div>
  </uk-flex>
</template>

<script>
import { AudioClip } from '@/models/DMX/timeline.model';
import { CameraShot } from '@/models/DMX/camera.shot.model';
import ChaseModifier from '../modifiers/chase/chase.modifier.fragment.vue';
import TimelineAudio from './timeline.audio.vue';
import TimelineShot from './timeline.shot.vue';

/**
 * @component The Timeline's clip panel (below the arrangement, always there, as Program's modifier
 * strip): the selected clip's chase in its own editor (settings and Sequence), as Ableton's Clip
 * view; its edits change every clip of that chase; an audio clip's own panel
 * (`timeline.audio.vue`), as a camera shot's (`timeline.shot.vue`). Idle, with its empty state,
 * when no clip is selected
 */
export default {
  name: 'TimelineClip',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  components: {
    ChaseModifier,
    TimelineAudio,
    TimelineShot,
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
     * Whether it is an audio clip
     *
     * @type {Boolean}
     */
    audio() {
      return this.clip instanceof AudioClip;
    },
    /**
     * Whether it is a camera shot
     *
     * @type {Boolean}
     */
    shot() {
      return this.clip instanceof CameraShot;
    },
    /**
     * Its group
     *
     * @type {?Object}
     */
    group() {
      return this.clip && !this.audio && !this.shot ? this.$show.timeline.groupOf(this.clip) : null;
    },
    /**
     * Its chase
     *
     * @type {?Object}
     */
    chase() {
      return this.clip && !this.audio && !this.shot ? this.$show.timeline.chaseOf(this.clip) : null;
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
