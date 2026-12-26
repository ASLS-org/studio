<template>
  <div
    class="uikit_timeline_playhead"
    :class="{ grip }"
    :style="{ transform: `translateX(${x}px)` }"
    @mousedown="grip && $emit('grab', $event)"
  />
</template>

<script>
import liveMixin from '@/views/mixins/live.mixin';

/** Following turns the page when the playhead comes this close to the view's right edge (px) */
const FOLLOW_MARGIN = 24;

/**
 * @component TimelinePlayhead A `uk-timeline`'s playhead: the line over its rows, or its grip on
 *   the ruler. The only part of the timeline refreshing with the live ticker; the line scrolls
 *   the timeline to stay in view while following, unless the operator scrolled it out of view
 * @namespace uikit/timeline
 */
export default {
  name: 'UkTimelinePlayhead',
  compatConfig: {
    MODE: 3,
  },
  mixins: [liveMixin],
  props: {
    /**
     * Gives the playhead's position, in ticks (read with the live ticker)
     */
    position: {
      type: Function,
      required: true,
    },
    /**
     * Pixels per tick
     */
    cell: {
      type: Number,
      required: true,
    },
    /**
     * The grip on the ruler (dragged to move the playhead), else the line over the rows
     */
    grip: Boolean,
    /**
     * Whether the timeline scrolls to keep the playhead in view (the line only)
     */
    follow: Boolean,
    /**
     * Gives the scrolling element and the width its lane heads cover on its left (px)
     */
    scroller: {
      type: Function,
      default: null,
    },
  },
  emits: ['grab'],
  computed: {
    /**
     * The playhead's place from the rows' start, in px
     *
     * @type {Number}
     */
    x() {
      return (Number(this.live(this.position())) || 0) * this.cell;
    },
  },
  watch: {
    /**
     * Following, a playhead running out of the part in view turns the page: it comes back near
     * the left. One the operator scrolled out of view is left alone until it is in view again
     * (it never pulls the view back while they look elsewhere)
     */
    x(x) {
      if (this.grip || !this.follow || !this.scroller || !this.cell) return;
      const { el, heads } = this.scroller();
      if (!el) return;
      const tick = x / this.cell;
      const last = this.lastTick;
      this.lastTick = tick;
      if (last === undefined) return;
      const visible = el.clientWidth - heads;
      const shown = (t) => t * this.cell >= el.scrollLeft
        && t * this.cell <= el.scrollLeft + visible - FOLLOW_MARGIN;
      if (shown(last) && !shown(tick)) {
        el.scrollLeft = Math.max(0, tick * this.cell - visible * 0.1);
      }
    },
  },
};
</script>

<style scoped>
/* The chase editor's cursor: a maroon line, a diamond grip on the ruler */
.uikit_timeline_playhead {
  position: absolute;
  top: 0;
  bottom: 0;
  left: -1px; /* centred on its tick */
  width: 2px;
  background: var(--accent-maroon);
  opacity: .8;
  pointer-events: none;
  will-change: transform;
}
.uikit_timeline_playhead.grip {
  top: 12px; /* the ruler's lower half: the line starts there, its diamond on top */
  pointer-events: auto;
  cursor: pointer;
}
.uikit_timeline_playhead.grip:hover,
.uikit_timeline_playhead.grip:active {
  opacity: 1;
}
.uikit_timeline_playhead.grip:before {
  position: absolute;
  content: "";
  width: 10px;
  height: 10px;
  left: -4px;
  background:
    linear-gradient(
      45deg,
      transparent 0%,
      transparent 50%,
      var(--accent-maroon) 50%,
      var(--accent-maroon) 100%
    );
  transform: rotate(45deg);
}
.uikit_timeline_playhead.grip:active {
  cursor: move;
}
</style>
