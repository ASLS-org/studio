<template>
  <div
    :class="{ docked, disabled }"
    class="widget"
  >
    <div class="header">
      <uk-icon
        v-if="header.icon"
        class="header_icon"
        :name="header.icon"
      />
      <h3>{{ header.title }}</h3>
      <!-- Opt-in: header actions right after the title, in reach however wide the widget -->
      <div
        v-if="actions.length"
        v-show="!docked"
        class="widget_header_actions"
      >
        <uk-button
          v-for="item in actions"
          :key="item.text"
          square
          :label="item.text"
          :icon="item.icon"
          :title="item.title || null"
          :disabled="!!item.disabled"
          @click="item.callback"
        />
      </div>
      <span style="flex: 1" />
      <div
        v-if="rightActions.length"
        v-show="!docked"
        class="widget_header_right"
      >
        <uk-button
          v-for="item in rightActions"
          :key="item.text"
          :label="item.text"
          :icon="item.icon"
          :title="item.title || null"
          :disabled="!!item.disabled"
          @click="item.callback"
        />
      </div>
      <uk-icon
        v-if="dockable"
        class="widget_action"
        name="arrow_down"
        @click="docked = !disabled && !docked"
      />
    </div>
    <div
      v-show="!docked"
      class="body"
    >
      <slot />
    </div>
  </div>
</template>
<script>
/**
 * @component Widget Widgets are used within modifiers in order to offer users with unique
 * ways to interract with a modifier.
 * @namespace uikit/widgets
 * @story Default {"header":{"title":"Default","icon":"grid"}}
 * @story Disabled {"header":{"title":"Default","icon":"grid"}, "disabled":true}
 * @story Dockable {"header":{"title":"Default","icon":"grid"}, "dockable":true}
 */
export default {
  name: 'UkWidget',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  props: {
    /**
     * Header Definition object:
     * {title: "String", icon: "String"}
     */
    header: {
      type: Object,
      default: () => ({
        title: 'Unnamed Widget',
      }),
    },
    /**
     * Whether the widget is dockable or not
     */
    dockable: {
      type: Boolean,
      default: false,
    },
    /**
     * An action configuration object, on the right of the header:
     * {text: "String", icon: "String", title: "String" (optional tooltip), disabled: Boolean
     * (optional), callback: ()=>{console.log("Hello World")}}
     * Opt-in: an array of them, side by side in that order
     */
    action: {
      type: [Object, Array],
      default: null,
    },
    /**
     * Opt-in: several header actions right after the title, square buttons, each like `action`
     * plus `disabled`
     */
    actions: {
      type: Array,
      default: () => [],
    },
    /**
     * Whether the widget should be docked by default
     */
    defaultDocked: Boolean,
    /**
     * Whether the widget is disabled or not
     */
    disabled: Boolean,
  },
  data() {
    return {
      /**
       * The widget's docking state
       */
      docked: this.defaultDocked,
    };
  },
  computed: {
    /**
     * The header's right-hand actions, in order (`action`, one or several)
     *
     * @type {Array<Object>}
     */
    rightActions() {
      if (!this.action) return [];
      return (Array.isArray(this.action) ? this.action : [this.action]).filter(Boolean);
    },
  },
};
</script>
<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: all 0.2s;
  max-width: 230px;
}
.fade-enter,
.fade-leave-to {
  opacity: 0;
  max-width: 0px;
}
</style>

<style scoped>
.widget {
  display: flex;
  flex-direction: column;
  height: fit-content;
  border-right: var(--border-width) solid var(--primary-dark);
  background: var(--primary-light);
  user-select: none;
  overflow: hidden;
  height: 100%;
  min-width: 150px;
  transition: all .15s ease-in;
  white-space: nowrap;
}
.header {
  display: flex;
  flex-direction: row;
  min-height: var(--widget-header-height);
  width: 100%;
  padding: 0 var(--space-5);
  align-items: center;
  border-bottom: var(--border-width) solid var(--primary-dark);
  user-select: none;
}
.header_icon {
  fill: var(--secondary-lighter) !important;
  margin-right: var(--space-4);
  height: var(--icon-sm) !important;
  width: var(--icon-sm) !important;
}
.widget.docked {
  min-width: 30px !important;
  max-width: 30px !important;
}
.widget_header_right {
  display: flex;
  gap: var(--space-4);
}
.widget_header_actions {
  display: flex;
  gap: var(--space-4);
  margin-left: var(--space-5);
}
.docked .widget_action {
  margin: unset !important;
  transform: rotate(180deg);
}
.widget_action {
  width: 10px !important;
  height: 10px !important;
  fill: var(--secondary-lighter);
  margin-left: var(--space-4);
}
.widget_action:hover {
  cursor: pointer;
}
.body {
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 100%;
  width: 100%;
  overflow: hidden;
}
.docked .header {
  width: 30px !important;
  height: 100%;
  text-align: left;
  justify-content: center;
  text-orientation: vertical-rl;
  padding-bottom: var(--space-5);
  padding-top: var(--space-5);
  flex-direction: column-reverse;
  background:
    repeating-linear-gradient(
      45deg,
      var(--primary-light),
      var(--primary-light) 10px,
      var(--primary-dark) 10px,
      var(--primary-dark) 20px
    );
}
.docked .header_icon {
  margin: 0 !important;
  margin-top: var(--space-4) !important;
}
.docked h3 {
  writing-mode: vertical-lr;
  text-orientation: mixed;
  transform: scale(-1);
}
.disabled .header_icon,
.disabled .widget_action {
  fill: var(--secondary-light) !important;
  cursor: not-allowed;
}
.disabled h3 {
  color: var(--secondary-light) !important;
}
</style>
