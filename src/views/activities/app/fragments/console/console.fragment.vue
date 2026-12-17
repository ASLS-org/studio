<template>
  <uk-flex
    col
    class="console"
    tabindex="0"
  >
    <div class="console_header">
      <h3 class="console_title">
        Console
      </h3>
      <!-- The pages, as tabs: a click shows one; unlocked, a double-click renames it -->
      <div
        class="console_tabs"
        role="tablist"
      >
        <div
          v-for="page in pages"
          :key="page.id"
          class="console_page"
          :class="{ selected: page === current }"
          role="tab"
          :aria-selected="page === current"
          :title="locked ? null : 'Double-click to rename'"
          @click="openPage(page)"
          @dblclick="startRename(page)"
        >
          <uk-icon
            class="console_page_icon"
            name="grid"
          />
          <uk-txt-input
            v-if="renaming === page.id"
            class="console_page_name"
            :model-value="page.name"
            @update:model-value="(name) => renamePage(page, name)"
          />
          <h3
            v-else
            class="console_page_label"
          >
            {{ page.name }}
          </h3>
          <span
            v-if="!locked && page === current && pages.length > 1"
            class="console_page_delete"
            :class="maskClass('trash')"
            title="Delete this page"
            @click.stop="confirmOpen = true"
          />
        </div>
      </div>
      <uk-spacer />
      <uk-button
        v-if="!locked"
        class="console_add_page"
        icon="add"
        label="add page"
        @click="addPage"
      />
      <uk-button
        :key="`lock-${locked}`"
        class="console_lock"
        :icon="locked ? 'lock' : 'unlock'"
        :label="locked ? 'locked' : 'lock'"
        toggleable
        :model-value="locked"
        color="var(--accent-selection)"
        :title="locked ? 'Unlock to move, add and change widgets' : 'Lock widgets in place'"
        @click="$view.setConsoleLocked(!locked)"
      />
    </div>
    <div
      ref="body"
      class="console_body"
      :class="{ locked, spot: !!hovered && !editor.open }"
      :title="locked ? null : 'Double-click to add a widget'"
      @pointerdown.self="deselect"
      @dblclick.self="createAt"
      @pointermove="hoverSpot"
      @pointerleave="hovered = null"
    >
      <div
        class="console_grid"
        :style="gridSize"
        @pointerdown.self="deselect"
        @dblclick.self="createAt"
      >
        <console-widget
          v-for="widget in widgets"
          :key="widget.id"
          :widget="widget"
          :locked="locked"
          :selected="editor.open && editor.widgetId === widget.id"
          :class="{ refused: drag && drag.id === widget.id && !drag.ok }"
          :style="spotStyle(drag && drag.id === widget.id ? drag.rect : widget)"
          @grab="grab(widget, $event)"
          @resize="startResize(widget, $event)"
          @open="edit(widget)"
          @delete="deleteWidget(widget)"
        />
        <!-- Unlocked: where a new widget would go, centred on the pointer (double-click adds) -->
        <div
          v-if="!locked && hovered && !drag && !editor.open"
          class="console_ghost"
          :style="spotStyle(hovered)"
        >
          +
        </div>
      </div>
    </div>
    <console-popup-widget
      v-model="editor.open"
      :widget="editedWidget"
      @submit="applyEditor"
    />
    <uk-popup
      v-model="confirmOpen"
      :header="{ title: 'Delete page ?' }"
      backdrop
      @submit="deletePage"
    >
      <p class="console_confirm">
        Delete the page {{ current ? current.name : '' }} and its widgets?
      </p>
    </uk-popup>
  </uk-flex>
</template>

<script>
import History from '@/models/DMX/history';
import { WIDGET_KINDS, WIDGET_SIZES } from '@/models/DMX/console.model';
import { CONSOLE_UNIT, CONSOLE_GAP, CONSOLE_PAD } from '@/views/utils/geometry';
import { maskClass } from '@/views/components/uikit/icons/icon.mask';
import ConsoleWidget from './console.widget.vue';
import ConsolePopupWidget from './_popups/console.popup.widget.vue';

/** A new button's size, in units */
const BUTTON = WIDGET_SIZES[WIDGET_KINDS.BUTTON];

/**
 * @component The Console mode's area, beside the visualizer: the show's console. Pages as tabs,
 * the page in view as a 14 px grid holding widgets bound to control targets. Widgets always play;
 * unlocked, they are also moved by their top band, resized by their corner, deleted, and created
 * (a double-click on the grid) or changed in a popup (OK or Cancel), each an undo step. Locked,
 * nothing moves.
 */
export default {
  name: 'ConsoleFragment',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  components: {
    ConsoleWidget,
    ConsolePopupWidget,
  },
  data() {
    return {
      /**
       * The widget popup: open, for which widget (null: a new one), and where a new one goes
       */
      editor: { open: false, widgetId: null, at: null },
      /**
       * Grid units across the area (new widgets go in the first free place within them)
       */
      columns: 1,
      /**
       * Unlocked: where a new button would go under the pointer (free), or null
       */
      hovered: null,
      /**
       * The move or resize under way: { id, rect, ok }
       */
      drag: null,
      /**
       * The page whose name is being typed, or null
       */
      renaming: null,
      /**
       * Delete page confirmation shown
       */
      confirmOpen: false,
    };
  },
  computed: {
    /**
     * Whether the console is locked
     *
     * @type {Boolean}
     */
    locked() {
      return this.$view.consoleLocked;
    },
    /**
     * The show's console pages
     *
     * @type {Array<Object>}
     */
    pages() {
      return this.$show.console.pages;
    },
    /**
     * The page in view
     *
     * @type {Object}
     */
    current() {
      return this.$view.consolePage;
    },
    /**
     * The widgets of the page in view
     *
     * @type {Array<Object>}
     */
    widgets() {
      return this.current ? this.current.widgets : [];
    },
    /**
     * The widget whose settings are open, or null (a new one)
     *
     * @type {?Object}
     */
    editedWidget() {
      if (this.editor.widgetId === null) return null;
      return this.widgets.find((w) => w.id === this.editor.widgetId) || null;
    },
    /**
     * The grid's size: its widgets (and room to grow below them while unlocked), at least the
     * area
     *
     * @type {Object}
     */
    gridSize() {
      const cols = Math.max(this.columns, ...this.widgets.map((w) => w.col + w.w));
      const rows = Math.max(1, ...this.widgets.map((w) => w.row + w.h))
        + (this.locked ? 0 : BUTTON.h * 2);
      return {
        width: `${cols * CONSOLE_UNIT + 2 * CONSOLE_PAD}px`,
        height: `${rows * CONSOLE_UNIT + 2 * CONSOLE_PAD}px`,
      };
    },
  },
  watch: {
    locked(locked) {
      if (locked) {
        this.hovered = null;
        this.renaming = null;
        this.stopDrag();
      }
    },
  },
  mounted() {
    this.observer = new ResizeObserver(() => {
      const width = this.$refs.body?.clientWidth || 0;
      this.columns = Math.max(BUTTON.w, Math.floor((width - 2 * CONSOLE_PAD) / CONSOLE_UNIT));
    });
    this.observer.observe(this.$refs.body);
  },
  beforeUnmount() {
    this.observer?.disconnect();
    this.stopDrag();
  },
  methods: {
    maskClass,
    /**
     * Where a rectangle of units sits in the grid (a widget leaves half a gap on each side)
     *
     * @public
     * @param {{col: Number, row: Number, w: Number, h: Number}} rect
     * @returns {Object} style
     */
    spotStyle(rect) {
      return {
        left: `${CONSOLE_PAD + rect.col * CONSOLE_UNIT + CONSOLE_GAP / 2}px`,
        top: `${CONSOLE_PAD + rect.row * CONSOLE_UNIT + CONSOLE_GAP / 2}px`,
        width: `${rect.w * CONSOLE_UNIT - CONSOLE_GAP}px`,
        height: `${rect.h * CONSOLE_UNIT - CONSOLE_GAP}px`,
      };
    },
    /**
     * Where a pointer is, in grid units (fractions kept)
     *
     * @public
     * @param {MouseEvent} e
     * @returns {{col: Number, row: Number}}
     */
    unitAt(e) {
      const box = this.$refs.body.getBoundingClientRect();
      const x = e.clientX - box.left + this.$refs.body.scrollLeft - CONSOLE_PAD;
      const y = e.clientY - box.top + this.$refs.body.scrollTop - CONSOLE_PAD;
      return { col: x / CONSOLE_UNIT, row: y / CONSOLE_UNIT };
    },
    /**
     * Unlocked: the free place under the pointer where a new button would go, centred on it
     *
     * @public
     * @param {PointerEvent} e
     */
    hoverSpot(e) {
      if (this.locked || this.drag || e.target.closest('.console_widget')) {
        this.hovered = null;
        return;
      }
      const at = this.unitAt(e);
      const spot = {
        col: Math.round(at.col - BUTTON.w / 2), row: Math.round(at.row - BUTTON.h / 2), ...BUTTON,
      };
      this.hovered = spot.col >= 0 && spot.row >= 0 && this.current.fits(spot) ? spot : null;
    },
    /**
     * A press on the grid's background: the console takes the keys
     *
     * @public
     */
    deselect() {
      this.$el.focus();
    },
    /**
     * Opens a widget's settings (unlocked)
     *
     * @public
     * @param {Object} widget
     */
    edit(widget) {
      if (this.locked) return;
      this.editor = { open: true, widgetId: widget.id, at: null };
    },
    /**
     * Unlocked: a double-click on the grid's background opens the popup for a new widget there
     * (centred on the pointer)
     *
     * @public
     * @param {MouseEvent} e
     */
    createAt(e) {
      if (this.locked) return;
      this.hovered = null;
      this.editor = { open: true, widgetId: null, at: this.unitAt(e) };
    },
    /**
     * The middle of the view, in units
     *
     * @public
     * @returns {{col: Number, row: Number}}
     */
    viewCentre() {
      const { body } = this.$refs;
      const x = body.scrollLeft + body.clientWidth / 2 - CONSOLE_PAD;
      const y = body.scrollTop + body.clientHeight / 2 - CONSOLE_PAD;
      return { col: x / CONSOLE_UNIT, row: y / CONSOLE_UNIT };
    },
    /**
     * The popup's OK: a new widget at the free place nearest where it was asked for (centred), or
     * the changes to the edited one, as one undo step
     *
     * @public
     * @param {Object} draft kind, target, mode, follows the Fade master, label, colour
     */
    applyEditor(draft) {
      const page = this.current;
      if (!page) return;
      const size = WIDGET_SIZES[draft.kind];
      const widget = this.editedWidget;
      if (!widget) {
        const at = this.editor.at || this.viewCentre();
        const place = page.nearestFree(size.w, size.h, at.col, at.row, 1, this.columns);
        History.step('Add Widget', () => page.addWidget({ ...draft, ...place }, this.columns));
        return;
      }
      History.step('Edit Widget', () => {
        const kindChanged = widget.kind !== draft.kind;
        Object.assign(widget, {
          kind: draft.kind,
          target: draft.target,
          mode: draft.mode,
          followFade: draft.followFade,
          label: draft.label,
          color: draft.color,
        });
        if (kindChanged) page.place(widget, { ...size, col: widget.col, row: widget.row });
      });
    },
    /**
     * Deletes a widget (one undo step)
     *
     * @public
     * @param {Object} widget
     */
    deleteWidget(widget) {
      const page = this.current;
      if (this.locked || !page) return;
      History.step('Delete Widget', () => page.deleteWidget(widget));
    },
    /**
     * Unlocked: a widget's top band pressed moves it with the pointer, on the grid; a click
     * without moving opens its settings
     *
     * @public
     * @param {Object} widget
     * @param {PointerEvent} e
     */
    grab(widget, e) {
      const snap = this.snap.bind(this);
      this.startDrag(widget, e, (dx, dy) => ({
        col: snap(widget.col + dx), row: snap(widget.row + dy), w: widget.w, h: widget.h,
      }), 'Move Widget', () => this.edit(widget));
    },
    /**
     * Unlocked: a widget's corner pulled resizes it, on the grid
     *
     * @public
     * @param {Object} widget
     * @param {PointerEvent} e
     */
    startResize(widget, e) {
      const snap = this.snap.bind(this);
      this.startDrag(widget, e, (dx, dy) => ({
        col: widget.col,
        row: widget.row,
        w: Math.max(1, snap(widget.col + widget.w + dx) - widget.col),
        h: Math.max(1, snap(widget.row + widget.h + dy) - widget.row),
      }), 'Resize Widget');
    },
    /**
     * A position (in units, fractions allowed) on the grid
     *
     * @public
     * @param {Number} units
     * @returns {Number}
     */
    snap(units) {
      return Math.max(0, Math.round(units));
    },
    /**
     * Follows the pointer until it's released, then places the widget when its units are free
     * (one undo step)
     *
     * @public
     * @param {Object} widget
     * @param {PointerEvent} e
     * @param {Function} rectOf (units moved across, down; fractions) → the rectangle it would take
     * @param {String} label the undo step's name
     * @param {Function} [onClick] a release without moving
     */
    startDrag(widget, e, rectOf, label, onClick = null) {
      if (this.locked || e.button !== 0) return;
      e.preventDefault();
      this.stopDrag();
      const from = { x: e.clientX, y: e.clientY };
      const page = this.current;
      this.onDragMove = (ev) => {
        const rect = rectOf(
          (ev.clientX - from.x) / CONSOLE_UNIT,
          (ev.clientY - from.y) / CONSOLE_UNIT,
        );
        this.drag = { id: widget.id, rect, ok: page.fits(rect, widget) };
      };
      this.onDragEnd = (ev) => {
        const { drag } = this;
        this.stopDrag();
        const still = Math.abs(ev.clientX - from.x) < 3 && Math.abs(ev.clientY - from.y) < 3;
        if (still && onClick) {
          onClick();
          return;
        }
        if (!drag || !drag.ok) return;
        const { rect } = drag;
        if (rect.col === widget.col && rect.row === widget.row
          && rect.w === widget.w && rect.h === widget.h) return;
        History.step(label, () => page.place(widget, rect));
      };
      window.addEventListener('pointermove', this.onDragMove);
      window.addEventListener('pointerup', this.onDragEnd);
      window.addEventListener('pointercancel', this.onDragEnd);
    },
    /**
     * Ends a move or resize without placing anything
     *
     * @public
     */
    stopDrag() {
      window.removeEventListener('pointermove', this.onDragMove);
      window.removeEventListener('pointerup', this.onDragEnd);
      window.removeEventListener('pointercancel', this.onDragEnd);
      this.drag = null;
    },
    /**
     * Shows a page (renaming another ends)
     *
     * @public
     * @param {Object} page
     */
    openPage(page) {
      if (this.renaming !== page.id) this.renaming = null;
      this.$view.openConsolePage(page.id);
    },
    /**
     * Unlocked: a double-click on a tab types its name (selected, so typing replaces it)
     *
     * @public
     * @param {Object} page
     */
    startRename(page) {
      if (this.locked) return;
      this.renaming = page.id;
      this.$nextTick(() => {
        const input = this.$el.querySelector('.console_page_name input');
        input?.focus();
        input?.select();
      });
    },
    /**
     * Renames a page (one undo step; an empty name keeps the old one)
     *
     * @public
     * @param {Object} page
     * @param {String} name
     */
    renamePage(page, name) {
      this.renaming = null;
      const trimmed = String(name || '').trim();
      if (!trimmed || trimmed === page.name) return;
      History.step('Rename Page', () => { Object.assign(page, { name: trimmed }); });
    },
    /**
     * Adds a page and shows it (one undo step)
     *
     * @public
     */
    addPage() {
      const { console: board } = this.$show;
      const page = History.step('Add Page', () => board.addPage());
      this.$view.openConsolePage(page.id);
    },
    /**
     * The confirmation's OK: deletes the page in view, never the last (one undo step); the
     * first page shows
     *
     * @public
     */
    deletePage() {
      this.confirmOpen = false;
      const { console: board } = this.$show;
      const page = this.current;
      if (!page || board.pages.length < 2) return;
      History.step('Delete Page', () => board.deletePage(page));
      this.$view.openConsolePage(board.pages[0].id);
    },
  },
};
</script>

<style scoped>
.console {
  height: 100%;
  background: var(--primary-light);
  border-right: var(--border-width) solid var(--primary-dark);
  overflow: hidden;
  outline: none;
}
.console_header {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-height: var(--header-height);
  height: var(--header-height);
  width: 100%;
  padding-right: var(--space-4);
  border-bottom: var(--border-width) solid var(--primary-dark);
}
.console_title {
  padding: 0 var(--space-4);
}
.console_tabs {
  display: flex;
  height: 100%;
  min-width: 0;
  overflow: hidden;
  border-left: var(--border-width) solid var(--primary-dark);
}
/* A page's tab: as the mode rail's cells, side by side */
.console_page {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  height: 100%;
  padding: 0 var(--space-7);
  border-right: var(--border-width) solid var(--primary-dark);
  cursor: pointer;
}
.console_page:hover {
  background: var(--secondary-darker);
}
.console_page.selected {
  background: var(--secondary-darker);
  box-shadow: inset 0 -2px 0 var(--accent-selection);
}
.console_page_icon {
  height: var(--icon-sm) !important;
  width: var(--icon-sm) !important;
  fill: var(--secondary-light) !important;
}
.console_page_label {
  color: var(--secondary-light);
  white-space: nowrap;
}
.console_page.selected .console_page_icon,
.console_page:hover .console_page_icon {
  fill: var(--secondary-lighter) !important;
}
.console_page.selected .console_page_label,
.console_page:hover .console_page_label {
  color: var(--secondary-lighter);
}
.console_page_name {
  width: 120px;
}
.console_page_delete {
  width: var(--icon-sm);
  height: var(--icon-sm);
  background-color: var(--secondary-light);
}
.console_page_delete:hover {
  background-color: var(--accent-red);
}
.console_body {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: auto;
  background: var(--primary-dark);
}
/* The grid: a dot at each unit's corner (clearer while unlocked), scrolling with the widgets */
.console_grid {
  position: relative;
  min-width: 100%;
  min-height: 100%;
  background-image: radial-gradient(circle, var(--secondary-darker) 1px, transparent 1.5px);
  background-size: var(--console-unit) var(--console-unit);
  background-position: calc(var(--console-pad) - var(--console-unit) / 2)
    calc(var(--console-pad) - var(--console-unit) / 2);
}
.console_body:not(.locked) .console_grid {
  background-image: radial-gradient(circle, var(--secondary-dark) 1px, transparent 1.5px);
}
.console_grid > * {
  position: absolute;
}
.console_ghost {
  display: flex;
  align-items: center;
  justify-content: center;
  border: var(--border-width) dashed var(--accent-selection);
  color: var(--accent-selection);
  font-size: var(--font-xl);
  pointer-events: none;
}
/* Over a free spot: a double-click adds a widget there */
.console_body.spot {
  cursor: pointer;
}
.refused {
  outline: 2px solid var(--accent-red) !important;
}
.console_confirm {
  display: block;
  max-width: var(--widget-width-lg);
  padding: var(--space-5);
}
</style>
