<template>
  <StudioFrame
    :caption="caption"
    :padding="0"
  >
    <div class="timeline_lanes">
      <div class="timeline_lanes_grid">
        <!-- The ruler: a click moves the playhead there -->
        <div class="timeline_lanes_corner">
          {{ position }}
        </div>
        <div
          class="timeline_lanes_ruler"
          title="Click to move the playhead"
          @click="seek"
        >
          <span
            v-for="bar in BARS"
            :key="bar"
            class="timeline_lanes_label"
            :style="{ left: `${((bar - 1) / BARS) * 100}%` }"
          >{{ bar }}</span>
          <span
            class="timeline_lanes_grip"
            :style="{ left: `${(time / BARS) * 100}%` }"
          />
        </div>

        <template
          v-for="lane in lanes"
          :key="lane.name"
        >
          <div
            class="timeline_lanes_head"
            :style="{ '--group': lane.color }"
          >
            <b>{{ lane.name }}</b>
            <small>{{ lane.now }}</small>
          </div>
          <div class="timeline_lanes_lane">
            <div
              v-for="clip in lane.clips"
              :key="clip.name"
              class="timeline_lanes_clip"
              :class="{ playing: clip.playing }"
              :style="{
                '--clip': lane.color,
                left: `${(clip.start / BARS) * 100}%`,
                width: `${(clip.length / BARS) * 100}%`,
              }"
            >
              <span class="timeline_lanes_clip_name">{{ clip.name }}</span>
              <span
                v-for="mark in clip.marks"
                :key="mark"
                class="timeline_lanes_clip_mark"
                :style="{ left: `${(mark / clip.length) * 100}%` }"
              />
            </div>
          </div>
        </template>
        <div
          class="timeline_lanes_playhead"
          :style="{ left: `calc(var(--heads) + (100% - var(--heads)) * ${time / BARS})` }"
        />
      </div>
    </div>
  </StudioFrame>
</template>

<script>
/** Bars shown */
const BARS = 8;
/** A bar's length at 120 BPM (ms) */
const BAR_MS = 2000;

/**
 * Each lane: a group, its colour and its clips (start and length in bars, the chase's length)
 * @constant {Array<Object>}
 */
const LANES = [
  {
    name: 'Ring',
    color: 'var(--accent-violet)',
    clips: [
      {
        name: 'Halo', start: 0, length: 4, chase: 2,
      },
      {
        name: 'Tunnel', start: 4, length: 4, chase: 4,
      },
    ],
  },
  {
    name: 'Washes',
    color: 'var(--accent-sea-green)',
    clips: [{
      name: 'Night', start: 0, length: 6, chase: 4,
    }],
  },
  {
    name: 'Strobes',
    color: 'var(--accent-blue)',
    clips: [{
      name: 'Accent', start: 6, length: 2, chase: 1,
    }],
  },
];

/**
 * Illustration of the Timeline's playback: three groups' lanes with their clips over 8 bars, the
 * playhead running at 120 BPM. Each lane plays the clip under the playhead, its chase from where
 * the playhead is in it (a clip longer than its chase loops it, a mark at each loop), and nothing
 * between clips. A click on the ruler moves the playhead, as in Studio.
 * @example <TimelineLanes />
 */
export default {
  name: 'TimelineLanes',
  data() {
    return {
      BARS,
      /** Where the playhead is, in bars from 0 */
      time: 5.2,
      caption: 'Three groups\' lanes over 8 bars: each lane plays the clip under the playhead, its '
        + 'chase from that point. Click the ruler to move the playhead',
    };
  },
  computed: {
    /**
     * The lanes now: each clip lit while it plays, the head saying what the lane plays
     * @type {Array<Object>}
     */
    lanes() {
      return LANES.map((lane) => {
        let now = 'Nothing plays';
        const clips = lane.clips.map((clip) => {
          const into = this.time - clip.start;
          const playing = into >= 0 && into < clip.length;
          if (playing) {
            const bar = Math.floor(into % clip.chase) + 1;
            now = `${clip.name}, its bar ${bar} of ${clip.chase}`;
          }
          const marks = [];
          for (let m = clip.chase; m < clip.length; m += clip.chase) marks.push(m);
          return { ...clip, playing, marks };
        });
        return { ...lane, clips, now };
      });
    },
    /**
     * The playhead as Studio's ruler corner shows it: bar.beat.sixteenth
     * @type {String}
     */
    position() {
      const sixteenths = Math.floor(this.time * 16);
      const bar = Math.floor(sixteenths / 16) + 1;
      const beat = Math.floor((sixteenths % 16) / 4) + 1;
      return `${bar}.${beat}.${(sixteenths % 4) + 1}`;
    },
  },
  mounted() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) this.start();
      else this.stop();
    });
    this.observer.observe(this.$el);
  },
  beforeUnmount() {
    this.stop();
    if (this.observer) this.observer.disconnect();
  },
  methods: {
    /**
     * Runs the playhead, back to the start after the last bar
     */
    start() {
      if (this.frame) return;
      let last = performance.now();
      const step = (now) => {
        this.time = (this.time + (now - last) / BAR_MS) % BARS;
        last = now;
        this.frame = requestAnimationFrame(step);
      };
      this.frame = requestAnimationFrame(step);
    },
    /**
     * Stops the playhead
     */
    stop() {
      if (this.frame) cancelAnimationFrame(this.frame);
      this.frame = null;
    },
    /**
     * A click on the ruler: the playhead goes there
     * @param {MouseEvent} e
     */
    seek(e) {
      const { left, width } = e.currentTarget.getBoundingClientRect();
      this.time = Math.min(BARS - 0.001, Math.max(0, ((e.clientX - left) / width) * BARS));
    },
  },
};
</script>

<style scoped>
.timeline_lanes {
  width: 100%;
  overflow-x: auto;
  background: var(--primary-light);
}

.timeline_lanes_grid {
  --heads: 150px;
  position: relative;
  display: grid;
  grid-template-columns: var(--heads) minmax(0, 1fr);
  grid-auto-rows: 56px;
  grid-template-rows: 25px;
  width: 100%;
  min-width: 520px;
}

.timeline_lanes_corner,
.timeline_lanes_ruler {
  border-bottom: 1px solid var(--primary-dark);
  background: var(--primary-lighter-alt);
  font-family: Roboto-Medium, sans-serif;
  font-size: 12px;
  color: var(--secondary-lighter);
}

.timeline_lanes_corner {
  display: flex;
  align-items: center;
  padding: 0 10px;
  border-right: 1px solid var(--primary-dark);
  background: var(--primary-light);
}

.timeline_lanes_ruler {
  position: relative;
  cursor: pointer;
}

.timeline_lanes_label {
  position: absolute;
  top: 0;
  bottom: 0;
  padding: 4px 6px;
  border-left: 1px solid var(--secondary-light);
  pointer-events: none;
}

.timeline_lanes_grip {
  position: absolute;
  bottom: 0;
  width: 8px;
  height: 8px;
  margin-left: -4px;
  transform: rotate(45deg) translate(3px, 3px);
  background: var(--accent-maroon);
  pointer-events: none;
}

.timeline_lanes_head {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  padding: 0 10px 0 12px;
  border-left: 3px solid var(--group);
  border-right: 1px solid var(--primary-dark);
  border-bottom: 1px solid var(--primary-dark);
  font-size: 12px;
}

.timeline_lanes_head b {
  font-family: Roboto-Medium, sans-serif;
  font-weight: normal;
  color: var(--secondary-lighter);
}

.timeline_lanes_head small {
  font-size: 10px;
  color: var(--secondary-light);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.timeline_lanes_lane {
  position: relative;
  border-bottom: 1px solid var(--primary-dark);
  background-color: var(--primary-light-alt);
  background-image: linear-gradient(to right, var(--secondary-light) 1px, transparent 1px);
  background-size: calc(100% / 8) 100%;
}

.timeline_lanes_clip {
  position: absolute;
  top: 0;
  bottom: 0;
  box-sizing: border-box;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--clip) 35%, transparent);
  border-radius: 2px;
  background:
    linear-gradient(
      color-mix(in srgb, var(--clip) 45%, var(--primary-light)) 0 16px,
      transparent 16px
    ),
    color-mix(in srgb, var(--clip) 10%, var(--primary-light));
  transition: border-color 0.2s, background 0.2s;
}

.timeline_lanes_clip.playing {
  border-color: var(--clip);
  background:
    linear-gradient(var(--clip) 0 16px, transparent 16px),
    color-mix(in srgb, var(--clip) 22%, var(--primary-light));
}

.timeline_lanes_clip_name {
  position: absolute;
  top: 0;
  left: 6px;
  font-family: Roboto-Medium, sans-serif;
  font-size: 10px;
  line-height: 16px;
  color: var(--secondary-lighter);
}

.timeline_lanes_clip_mark {
  position: absolute;
  top: 16px;
  bottom: 0;
  border-left: 1px dashed color-mix(in srgb, var(--clip) 60%, transparent);
}

.timeline_lanes_playhead {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  margin-left: -1px;
  background: var(--accent-maroon);
  pointer-events: none;
}
</style>
