/**
 * Mixin for components that display live values (channel values, cue state and progress,
 * chase playheads, activity meters).
 *
 * Playback writes bypass Vue, so read those values in a computed or method that touches
 * `liveFrame`: the component then refreshes with the live ticker (see plugins/live.ticker.js).
 * Call `this.$liveTicker.bump()` after an operator edit to refresh immediately.
 * Inside a region a mode hides (`app.live.region.vue`), the component doesn't refresh while
 * hidden, and catches up when it shows again.
 */
export default {
  inject: {
    /** Whether the region holding the component shows (none: always) */
    liveShown: { default: null },
  },
  computed: {
    /**
     * Live ticker counter; touch it wherever live values are read. While the component's region
     * is hidden the ticker isn't read and the count stays the last one shown, so nothing
     * refreshes, not even on hiding; shown again, it catches up if anything changed
     *
     * @param {Object} vm
     * @param {Number} [last] the count before
     */
    liveFrame(vm, last) {
      if (this.liveShown && !this.liveShown()) return last ?? -1;
      return this.$liveTicker.frame;
    },
  },
  mounted() {
    this.$liveTicker.subscribe();
  },
  methods: {
    /**
     * Returns a live value and makes the calling render refresh with the live ticker,
     * e.g. `live(cue.state)` in a template
     *
     * @param {*} value live value read by the caller
     * @returns {*} the same value
     */
    live(value) {
      // eslint-disable-next-line no-unused-expressions
      this.liveFrame;
      return value;
    },
  },
  beforeUnmount() {
    this.$liveTicker.unsubscribe();
  },
};
