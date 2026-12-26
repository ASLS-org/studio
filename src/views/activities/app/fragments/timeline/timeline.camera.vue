<template>
  <div class="timeline_camera">
    <!-- The moves: the space between two shots, their ease's curve from one colour to the next -->
    <svg
      v-for="move in drawn.moves"
      :key="`m${move.id}`"
      class="timeline_camera_move"
      xmlns="http://www.w3.org/2000/svg"
      :style="{ left: `${move.x}px` }"
      :width="move.w"
      :height="height"
    >
      <title>{{ move.title }}</title>
      <defs>
        <linearGradient
          :id="`camera-move-${move.id}`"
          gradientUnits="userSpaceOnUse"
          x1="0"
          :x2="move.w"
        >
          <stop :stop-color="move.from" />
          <stop
            offset="1"
            :stop-color="move.to"
          />
        </linearGradient>
      </defs>
      <path
        :d="move.path"
        :stroke="`url(#camera-move-${move.id})`"
      />
    </svg>
    <!-- A shot, as a chase clip: its number and name on its colour, what it does while it holds -->
    <div
      v-for="shot in drawn.shots"
      :key="shot.id"
      class="arrangement_clip timeline_camera_shot"
      :class="{ selected: shot.selected, under: view.under(shot.x, shot.w) }"
      :style="{ '--clip': shot.color, left: `${shot.x}px`, width: `${shot.w}px` }"
      :title="shot.title"
      @mousedown.stop="(e) => $emit('grab', e, shot, 'move')"
      @contextmenu.prevent="$emit('remove', shot.clip)"
      @dblclick.stop
    >
      <div class="arrangement_clip_head">
        <h4 class="arrangement_clip_name">
          {{ shot.number }} {{ shot.name }}
        </h4>
      </div>
      <p class="timeline_camera_drift">
        {{ shot.drift }}
      </p>
      <span
        class="arrangement_clip_edge start"
        title="Drag to trim its start"
        @mousedown.stop="(e) => $emit('grab', e, shot, 'trim')"
      />
      <span
        class="arrangement_clip_edge"
        title="Drag to resize"
        @mousedown.stop="(e) => $emit('grab', e, shot, 'resize')"
      />
    </div>
  </div>
</template>

<script>
import { curvePath } from '@/views/utils/curve';
import { driftText, numbered } from '@/views/utils/shots';

/** Room above and below a move's curve (px) */
const PAD = 8;

/**
 * @component The camera lane's shots, in the Timeline's arrangement (its row holds it): a clip per
 * shot, numbered along the lane and coloured as its path in the 3D view, the camera's moves as
 * curves between them (none at a cut). It only draws: the arrangement's gestures move the shots
 * (`grab`), as chase clips; a right-click deletes (`remove`)
 */
export default {
  name: 'TimelineCamera',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  props: {
    /**
     * The timeline's shots
     */
    shots: {
      type: Array,
      required: true,
    },
    /**
     * Where shots being dragged go (a Map of each clip to its start and length), else null
     */
    moving: {
      type: Object,
      default: null,
    },
    /**
     * The clips and shots selected (ids)
     */
    selected: {
      type: Array,
      default: () => [],
    },
    /**
     * Pixels per bar
     */
    bar: {
      type: Number,
      required: true,
    },
    /**
     * The lane's height (px)
     */
    height: {
      type: Number,
      required: true,
    },
    /**
     * The stretch in view (`uk-timeline`'s `view`)
     */
    view: {
      type: Object,
      required: true,
    },
  },
  emits: ['grab', 'remove'],
  computed: {
    /**
     * The shots as drawn (the ones dragged where they go), and the moves between them
     *
     * @type {{shots: Array<Object>, moves: Array<Object>}}
     */
    drawn() {
      const { bar } = this;
      const picked = new Set(this.selected);
      const at = (clip) => (this.moving && this.moving.get(clip)) || clip;
      const shots = numbered(this.shots, (clip) => at(clip).start)
        .map(({ shot: clip, number, color }) => {
          const { start, length } = at(clip);
          const drift = driftText(clip);
          return {
            id: clip.id,
            clip,
            number,
            color,
            name: clip.name,
            drift,
            start,
            end: start + length,
            selected: picked.has(clip.id),
            x: start * bar,
            w: Math.max(2, length * bar),
            title: `${number} ${clip.name}: bar ${start + 1}, ${length} bar${length === 1 ? '' : 's'}`
              + `${drift ? `, ${drift}` : ''}`,
          };
        });
      const moves = shots.slice(1).map((to, i) => ({ from: shots[i], to }))
        .filter(({ from, to }) => to.start - from.end > 1e-6)
        .map(({ from, to }) => ({
          id: to.id,
          x: from.end * bar,
          w: (to.start - from.end) * bar,
          from: from.color,
          to: to.color,
          path: this.curveOf((to.start - from.end) * bar, to.clip.ease),
          title: `Move from ${from.number} ${from.name} to ${to.number} ${to.name}`,
        }));
      return { shots, moves };
    },
  },
  methods: {
    /**
     * A move's curve: its ease's, from the bottom to the top of the lane
     *
     * @public
     * @param {Number} width px
     * @param {Object} ease the fade
     * @returns {String}
     */
    curveOf(width, ease) {
      const tall = this.height - 1 - 2 * PAD;
      return curvePath(
        ease.controlPoints,
        (time) => (time * width).toFixed(1),
        (value) => (PAD + tall * (1 - value)).toFixed(1),
      );
    },
  },
};
</script>

<style scoped src="./timeline.clip.css"></style>
<style scoped>
/* Over the lane, letting presses on its empty parts reach it */
.timeline_camera {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.timeline_camera_move {
  position: absolute;
  top: 0;
}
.timeline_camera_move path {
  fill: none;
  stroke-width: 1.5px;
}
.timeline_camera_shot {
  pointer-events: auto;
}
.timeline_camera_drift {
  display: block;
  padding: var(--space-1) var(--space-2);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: var(--font-xs);
  color: color-mix(in srgb, var(--clip) 45%, var(--secondary-lighter));
}
</style>
