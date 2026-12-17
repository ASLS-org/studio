<script>
/**
 * @component A region of the app that a mode can hide while it stays mounted (Program's panels in
 * Console). It renders its content as is, and tells the live widgets inside it whether it shows:
 * hidden, they stop refreshing with the live ticker, and catch up as soon as it shows again
 * (views/mixins/live.mixin.js).
 */
export default {
  name: 'AppLiveRegion',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  provide() {
    return {
      // Read inside the widgets' computed: a change of `shown` refreshes them
      liveShown: () => this.shown,
    };
  },
  props: {
    /**
     * Whether the region is on screen
     */
    shown: {
      type: Boolean,
      default: true,
    },
  },
  render() {
    return this.$slots.default?.();
  },
};
</script>
