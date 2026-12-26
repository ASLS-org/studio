<template>
  <div
    class="timeline_position"
    title="The playhead: bar.beat.sixteenth, and hours:minutes:seconds:frames (30 a second)"
  >
    <span class="timeline_position_bars">{{ clock.bars }}</span>
    <span class="timeline_position_timecode">{{ clock.timecode }}</span>
  </div>
</template>

<script>
import liveMixin from '@/views/mixins/live.mixin';

/** Frames a second in the timecode (a frame rate per timeline comes with timecode output) */
const FPS = 30;

/** Two digits */
const two = (n) => String(n).padStart(2, '0');

/**
 * A position as the timeline shows it: bar.beat.sixteenth from 1, and hh:mm:ss:ff
 *
 * @param {Number} position in bars
 * @param {Number} seconds the time from the timeline's start to it (through its tempo changes)
 * @returns {{bars: String, timecode: String}}
 */
export function clockOf(position, seconds) {
  const sixteenths = Math.floor(position * 16 + 1e-6);
  const bar = Math.floor(sixteenths / 16) + 1;
  const beat = Math.floor((sixteenths % 16) / 4) + 1;
  const bars = `${bar}.${beat}.${(sixteenths % 4) + 1}`;
  const frames = Math.floor(seconds * FPS + 1e-6);
  const s = Math.floor(frames / FPS);
  const hms = `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
  const timecode = `${hms}:${two(frames % FPS)}`;
  return { bars, timecode };
}

/**
 * @component Where the timeline's playhead is, in the ruler's corner over the lane heads: in bars
 * and in timecode, read live
 */
export default {
  name: 'TimelinePosition',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [liveMixin],
  props: {
    /**
     * The show's timeline
     */
    timeline: {
      type: Object,
      required: true,
    },
  },
  computed: {
    /**
     * Where the playhead is
     *
     * @type {{bars: String, timecode: String}}
     */
    clock() {
      const position = this.live(this.timeline.position);
      return clockOf(position, this.timeline.secondsAt(position));
    },
  },
};
</script>

<style scoped>
/* In the ruler's type, as its labels */
.timeline_position {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0 var(--space-4);
  font-family: Roboto-medium;
  font-size: var(--font-sm);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.timeline_position_bars {
  color: var(--secondary-lighter);
}
.timeline_position_timecode {
  color: var(--secondary-light);
}
</style>
