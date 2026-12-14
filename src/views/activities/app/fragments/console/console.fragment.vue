<template>
  <uk-flex
    col
    class="console"
  >
    <div class="console_header">
      <h3>Console</h3>
    </div>
    <!-- Pages of pads, buttons, faders and knobs come with add-console -->
    <div class="console_body" />
  </uk-flex>
</template>

<script>
/**
 * @component The Console mode's area, beside the visualizer: the show's console (an empty,
 * idle surface until the console's pages and widgets exist).
 */
export default {
  name: 'ConsoleFragment',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
};
</script>

<style scoped>
.console {
  height: 100%;
  background: var(--primary-light);
  border-right: var(--border-width) solid var(--primary-dark);
  overflow: hidden;
}
.console_header {
  display: flex;
  align-items: center;
  min-height: var(--header-height);
  width: 100%;
  padding: 0 var(--space-4);
  border-bottom: var(--border-width) solid var(--primary-dark);
}
.console_body {
  flex: 1;
  background: var(--primary-light) var(--idle-stripes);
}
</style>
