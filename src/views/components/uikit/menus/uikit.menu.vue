<template>
  <div
    tabindex="0"
    class="menus"
    @focusout="handleFocusOut"
  >
    <div
      v-for="(menu, index) in mens"
      :key="index"
      class="menu"
      @mouseover="handleHover(menu)"
      @click="select(menu)"
    >
      <div
        class="header_menu"
        :class="{ selected: menu.selected }"
      >
        <h3>{{ menu.name }}</h3>
      </div>
      <div
        v-show="menu.selected"
        class="menu_list"
      >
        <uk-list
          tall
          class="list"
          no-highlight
          no-select
          :items="menu.items"
          @select="selectSubItem"
          @selected="unselectAll()"
        />
      </div>
    </div>
  </div>
</template>

<script>
import { matchShortcut, formatShortcut } from '@/views/utils/platform';

export default {
  name: 'UkMenu',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  props: {
    menus: {
      type: Array,
      default: () => [],
    },
  },
  data() {
    return {
      /**
       * Current menu disaply state
       */
      displayState: false,
      mens: [],
    };
  },
  mounted() {
    this.initializeMenus();
  },
  beforeUnmount() {
    (this.removeShortcuts || []).forEach((remove) => remove());
  },
  methods: {
    initializeMenus() {
      // Shortcuts are global shortcuts of the app's keyboard path (views/keyboard.js): they
      // never fire while a popup is open or a field has focus. Outside the app, none.
      this.removeShortcuts = [];
      this.mens = this.menus.map((menu) => {
        menu.items = menu.items.map((item) => {
          if (item.shortcut && this.$keyboard) {
            this.removeShortcuts.push(this.$keyboard.addShortcut(
              (e) => matchShortcut(e, item.shortcut),
              () => item.callback(),
            ));
          }
          // Shown the platform's way: ⇧⌘S on a Mac, Ctrl+Shift+S elsewhere (utils/platform.js)
          item.more = item.shortcut ? formatShortcut(item.shortcut) : '';
          return item;
        });
        return menu;
      });
    },
    /**
     * Handles component focus out
     *
       * @param {Object} e Focus event
     */
    handleFocusOut(e) {
      if (!this.$el.contains(e.relatedTarget) && !this.$el.contains(e.explicitOriginalTarget)) {
        this.unselectAll();
        this.displayState = false;
      }
    },
    /**
     * Handles menu hovering.
     *
       * @param {Object} menu Handle to the menu item being hovered
     */
    handleHover(menu) {
      if (this.displayState) {
        this.mens.forEach((item) => {
          item.selected = false;
        });
        menu.selected = true;
      }
    },
    /**
     * Unselects all menu items.
     *
       */
    unselectAll() {
      this.mens.forEach((menu) => {
        menu.selected = false;
      });
    },
    /**
     * Selects a single menu item. Unselects every other
     *
       * @param {Object} menu Handle to the menu to be selected
     */
    select(menu) {
      this.displayState = !this.displayState;
      const state = !menu.selected;
      this.mens.forEach((item) => {
        item.selected = false;
      });
      menu.selected = state;
    },
    /**
     * Executes menu sub item callback.
     *
       * @param {Object} subItem Handle to the menu's subitem to be selected
     */
    selectSubItem(subItem) {
      // A greyed-out item (`disabled`) does nothing
      if (!subItem.disabled) subItem.callback();
    },
  },
};
</script>

<style scoped>

.menus {
  display: flex;
  height: 100%;
}
.header_menu {
  height: 100%;
  width: 100%;
  z-index: 10;
  justify-content: center;
  align-items: center;
  display: flex;
  padding: 0 var(--space-7);
  background: var(--primary-light);
}
.menu {
  display: flex;
  align-items: center;
  height: 100%;
  width: 100%;
  border-right: var(--border-width) solid var(--primary-dark);
  z-index: 10;
  justify-content: left;
  align-items: center;
}
.header_menu:hover {
  cursor: pointer;
  background: var(--secondary-darker);
}
.menu_list {
  position: absolute;
  top: 40px;
  margin-left: -1px;
  z-index: 1;
  /* box-shadow: 0px 10px 15px 1px var(--primary-dark); */
  box-shadow: -2px 10px 15px 0px rgba(0,0,0,.6);
  border: var(--border-width) solid var(--primary-dark);
  border-top: none;
  border-bottom: none;
  overflow: hidden;
}
.list {
  background: var(--primary-lighter-alt);
  z-index: -1;
  min-width: var(--widget-width-sm);
}
.selected {
  background: var(--secondary-darker);
}
</style>
