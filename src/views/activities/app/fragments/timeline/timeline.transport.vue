<template>
  <uk-flex
    class="timeline_transport"
    gap="12"
  >
    <uk-button
      :key="`play-${running}`"
      icon="play"
      label="Play"
      toggleable
      :model-value="running"
      color="var(--accent-sea-green)"
      :title="running ? 'Stop where the playhead is' : 'Play from the playhead'"
      @click="play"
    />
    <uk-button
      icon="stop"
      icon-size="xs"
      label="Stop"
      title="Stop, the playhead back at the start"
      @click="stop"
    />
  </uk-flex>
</template>

<script>
import Live, { LIVE_STATES } from '@/models/DMX/live.model';
import liveMixin from '@/views/mixins/live.mixin';

/**
 * @component The timeline's transport (the arrangement's header, right), two labelled buttons:
 * Play (lit while the timeline plays; pressed again, it stops where the playhead is) and Stop
 * (the playhead back at the start)
 */
export default {
  name: 'TimelineTransport',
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
     * Whether it plays with the show clock running (Play lit)
     *
     * @type {Boolean}
     */
    running() {
      return this.live(this.timeline.playing) && this.live(Live.state) === LIVE_STATES.PLAYING;
    },
  },
  methods: {
    /**
     * Play: plays from the playhead (the show clock too, when it is paused); while it plays, stops
     * where the playhead is
     *
     * @public
     */
    play() {
      const { timeline } = this;
      if (!timeline.playing) timeline.play();
      else if (this.$show.state !== LIVE_STATES.PLAYING) this.$show.state = LIVE_STATES.PLAYING;
      else {
        const at = timeline.position;
        timeline.stop();
        timeline.seek(at);
      }
      this.$liveTicker.bump();
    },
    /**
     * Stops the timeline: its chases stop, the playhead goes back to the start
     *
     * @public
     */
    stop() {
      this.timeline.stop();
      this.$liveTicker.bump();
    },
  },
};
</script>

<style scoped>
.timeline_transport {
  align-items: center;
}
</style>
