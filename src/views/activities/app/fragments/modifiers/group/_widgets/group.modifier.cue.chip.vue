<template>
  <!-- Playing: a fill grows across the row with its progress, as a playing chase's; kept (the
    stage keeps its values): the fill stays where it stopped -->
  <span
    v-if="playing || kept"
    class="cue_chip_fill"
    :style="{ width: `${progress}%` }"
  />
  <span
    class="cue_chip"
    :class="{ selected, playing, kept, covered }"
    :data-cue="cue.id"
    :title="cue.name"
  >
    <!-- Its picture, its play button over it while the pointer is on the row (its stop button
      whenever it plays): plays or stops it with its fades, held down for a Temporary cue -->
    <span class="cue_chip_picture">
      <uk-cue-picture :picture="content?.picture || null" />
      <span
        class="cue_chip_play"
        :title="playing ? 'Stop' : 'Play'"
        @click.stop="$emit('play')"
        @pointerdown.stop="$emit('press', $event)"
      >
        <span
          class="cue_chip_play_icon"
          :class="maskIcons[playing ? 'stop' : 'play']"
        />
      </span>
    </span>
    <span class="cue_chip_text">
      <span class="cue_chip_title">
        <span
          class="cue_chip_type"
          :class="maskIcons[cue.type ? 'waveform' : 'mixer']"
        />
        <h4 class="cue_chip_name">{{ cue.name }}</h4>
      </span>
      <!-- Its values in words -->
      <p class="cue_chip_value">
        {{ content?.summary || '' }}
      </p>
    </span>
  </span>
  <!-- On, but every family it sets is held by other cues -->
  <span
    v-if="covered"
    class="cue_chip_covered"
  />
</template>

<script>
import { toRaw } from '@/models/utils/reactivity';
import LiveMixin from '@/views/mixins/live.mixin';
import { familyIndex } from '@/models/DMX/families';
import { keptCue } from '@/views/utils/cue.now';
import { maskClass } from '@/views/components/uikit/icons/icon.mask';

/**
 * Icons drawn as masks on the row, as classes (a component per icon slows the panel down, a style
 * object is set again on every render)
 *
 * @constant {Object} MASK_ICONS
 */
const MASK_ICONS = Object.fromEntries(['mixer', 'waveform', 'play', 'stop']
  .map((name) => [name, maskClass(name)]));

/**
 * @component A cue in the cue pool: the content of its list row. On its own so that playing redraws
 * the rows that play, not the pool
 */
export default {
  name: 'GroupModifierCueChip',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [LiveMixin],
  props: {
    /**
     * Handle to cue instance
     */
    cue: {
      type: Object,
      required: true,
    },
    /**
     * Handle to the cue's group
     */
    group: {
      type: Object,
      required: true,
    },
    /**
     * Its picture and value line, `{ picture, summary }`
     */
    content: {
      type: Object,
      default: null,
    },
    /**
     * Whether it is the cue in view
     */
    selected: Boolean,
  },
  emits: ['play', 'press'],
  data() {
    return {
      /**
       * Icons of the row, as mask classes
       */
      maskIcons: MASK_ICONS,
    };
  },
  computed: {
    /**
     * Whether it plays: started, played by a chase, or held by an ended chase item
     *
     * @type {Boolean}
     */
    playing() {
      const { cue } = this;
      return !!this.live(cue.state || cue.chaseActive || cue.holdsItem);
    },
    /**
     * Whether the stage keeps its values since it stopped: nobody holds its family (NOW reads
     * "kept:" it)
     *
     * @type {Boolean}
     */
    kept() {
      if (this.playing) return false;
      return this.live(keptCue(toRaw(this.group), familyIndex(this.cue.family)))
        === toRaw(this.cue);
    },
    /**
     * Whether it plays with every family it sets held by other cues
     *
     * @type {Boolean}
     */
    covered() {
      return this.playing && !!this.content?.picture
        && !this.live(this.cue.heldFamilies).some(Boolean);
    },
    /**
     * Width of its fill (%): playing, its progress (a scene's fade, an effect's pass); kept, where
     * it stopped
     *
     * @type {Number}
     */
    progress() {
      return Math.round(this.live(this.playing ? this.cue.progress : this.cue.stopProgress) * 100);
    },
  },
};
</script>

<style scoped>
/* A row's content (the list's row slot): picture, name and value line, play button */
.cue_chip {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex: 1;
  min-width: 0;
  height: 100%;
}
.cue_chip_text {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: var(--space-1);
  flex: 1;
  min-width: 0;
}
.cue_chip_title {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}
.cue_chip_type {
  flex-shrink: 0;
  width: var(--icon-xs);
  height: var(--icon-xs);
  background-color: var(--secondary-lighter);
}
.cue_chip_name,
.cue_chip_value {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cue_chip_name {
  font-family: Roboto-medium;
}
.cue_chip_value {
  font-size: var(--font-xs);
  color: var(--secondary-lighter);
}
/* The picture and the play button over it: shown while the pointer is on the row, the picture
   dimmed under it; the stop button whenever the cue plays */
.cue_chip_picture {
  position: relative;
  display: flex;
  flex-shrink: 0;
}
.cue_chip_picture .uikit_cue_picture {
  transition: opacity 0.15s, filter 0.15s;
}
.uikit_list_item:hover .cue_chip_picture .uikit_cue_picture,
.cue_chip.playing .cue_chip_picture .uikit_cue_picture {
  opacity: var(--opacity-dimmed);
  filter: blur(1px);
}
.cue_chip_play {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s;
}
.uikit_list_item:hover .cue_chip_play,
.cue_chip.playing .cue_chip_play {
  opacity: 1;
}
.cue_chip_play_icon {
  width: var(--icon-sm);
  height: var(--icon-sm);
  background-color: var(--secondary-lighter);
}
/* Playing: its stop button blinks, as a playing chase's in the group pool */
.cue_chip.playing .cue_chip_play_icon {
  animation: cue_blink linear 0.8s infinite alternate;
}
/* Playing: the row fills with its progress (a scene's fade in, an effect's pass); kept: the fill
   stays where it stopped */
.cue_chip_fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  background: var(--secondary-light);
  pointer-events: none;
}
.cue_chip_covered {
  position: absolute;
  inset: 0;
  background: var(--idle-stripes);
  pointer-events: none;
}
/* To --secondary-light as an opacity (see uikit.chase.css): never painted again */
@keyframes cue_blink {
  from {
    opacity: 1;
  }
  to {
    opacity: 0.286;
  }
}
@media (prefers-reduced-motion: reduce) {
  .cue_chip.playing .cue_chip_play_icon {
    animation: none;
  }
}
</style>
