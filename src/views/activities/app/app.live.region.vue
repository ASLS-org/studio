<template>
  <!-- Takes no place in the layout; hidden, its content is too -->
  <div :style="{ display: shown ? 'contents' : 'none' }">
    <slot />
  </div>
</template>

<script>
/**
 * @component A region of the app that can hide while it stays mounted (Program's panels in
 * Console, the strip's panels not in view). It hides its content itself: `v-show` on a component
 * draws it all again at each switch. It tells the live widgets inside it whether it shows: hidden,
 * they stop refreshing with the live ticker, and catch up as soon as it shows again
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
      liveShown: () => this.shown && (!this.liveShown || this.liveShown()),
    };
  },
  inject: {
    /** Whether the region this one sits in shows (none: always) */
    liveShown: { default: null },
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
};
</script>
