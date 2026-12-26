<template>
  <div
    class="uikit_cue_container"
    :class="{ selected, master }"
  >
    <div
      class="uikit_cue_container_header"
      :style="{
        borderTopColor: master
          ? 'var(--secondary-light)'
          : group.color + (selected ? '' : 'C0')
      }"
      @pointerenter="$emit('header-hover', true)"
      @pointerleave="$emit('header-hover', false)"
    >
      <div
        v-if="!master"
        class="uikit_cue_container_header_dot"
        :style="{
          borderColor: group.color,
          background: selected ? group.color : 'transparent'
        }"
      />
      <h4
        style="text-overflow: ellipsis;width: 100%"
        :style="{
          textAlign: master ? 'right':'left'
        }"
      >
        {{ master ? "Sections" : group.name }}
      </h4>
    </div>
    <div class="uikit_cue_container_body">
      <div
        ref="cue_list"
        class="uikit_cue_container_body_cue_list invisible_scrollbar"
        @scroll="propagateScroll"
      >
        <template v-if="master">
          <div
            v-for="(row, chaseIndex) in poolsize"
            :key="'A' + chaseIndex"
            class="uikit_chase master"
            :style="[{ top: `${chaseIndex * rowHeight}px` }, sectionDragStyle(chaseIndex)]"
            :class="{
              playing: masterPlayingRow == chaseIndex,
              waiting: masterPlayingRow == chaseIndex && rowWaiting,
              section_dragged: drag?.active && drag.from === chaseIndex,
            }"
          >
            <!-- The section: its colour and name (a click, or a right-click, opens its
              settings) -->
            <p
              class="uikit_chase_title section_title"
              title="Click for its settings"
              @click.stop="$emit('section-menu', chaseIndex)"
              @contextmenu.prevent.stop="$emit('section-menu', chaseIndex)"
            >
              <span
                class="section_mark"
                :style="{ background: $show.sections.colorOf(chaseIndex) }"
              />
              <span
                class="section_name"
                :class="{ unnamed: !sectionOf(chaseIndex)?.name }"
              >{{ sectionOf(chaseIndex)?.name || `Section ${chaseIndex}` }}</span>
            </p>
            <div
              class="uikit_chase_btn"
              @click.stop="toggleRow(chaseIndex)"
            >
              <uk-icon
                v-if="masterPlayingRow === chaseIndex"
                class="uikit_chase_icon"
                :name="'stop'"
              />
              <uk-icon
                v-else
                class="uikit_chase_icon"
                :name="'play'"
              />
            </div>
            <!-- Its number (its address); hovered, the grip that drags it, as a list's row -->
            <div
              class="uikit_chase_btn section_handle"
              title="Drag to reorder"
              @pointerdown.stop="pressSection($event, chaseIndex)"
            >
              <h4 class="section_number">
                {{ chaseIndex }}
              </h4>
              <span
                class="section_grip"
                :class="gripIcon"
              />
            </div>
          </div>
        </template>
        <template v-else>
          <!-- An empty cell: what its group does when its section starts (stop, its square; keep,
            dashed); a right-click switches it. Drawn again only when that changes: there are
            many -->
          <div
            v-for="(row, chaseIndex) in poolsize"
            :key="row"
            v-memo="[keptRows.has(chaseIndex)]"
            class="uikit_cue_container_empty_cue"
            :class="{ kept: keptRows.has(chaseIndex) }"
            :title="keptRows.has(chaseIndex)
              ? 'Keeps playing when this section starts (right-click: stop)'
              : 'Stops when this section starts (right-click: keep playing)'"
            @dblclick="addChase(chaseIndex)"
            @contextmenu.prevent="toggleKeep(chaseIndex)"
          >
            <div
              class="uikit_cue_container_empty_cue_btn"
              @click.stop="stopAll"
              @dblclick.stop
            >
              <!-- The stop icon as a plain square: hundreds of svgs cost the browser each frame -->
              <span class="uikit_cue_container_empty_cue_btn_icon" />
            </div>
          </div>
        </template>
        <template v-if="!master">
          <uk-cue-chase
            v-for="(chase, chaseIndex) in chases"
            :key="'B' + chaseIndex"
            :chase="chase"
            :colour="cellColour(chase)"
            :selected="selectedChaseId === chase.id"
            @mousedown="(e) => startDragChase(e, chase)"
            @mouseup="(e) => stopDragChase(e, chase)"
            @click.stop="selectChase(chase)"
            @toggle="toggle(chase)"
          />
        </template>
      </div>
      <uk-flex
        col
        :gap="8"
        class="uikit_cue_container_body_modifiers"
      >
        <uk-cue-meter
          :group="master ? null : group"
          :colour="accent"
        />
        <!-- A group: its dimmer knob, Isolate, Blackout. The master column: the grand master and
          DBO (models/DMX/master.model.js) -->
        <!-- Grey while something else holds the column back (Blackout, Isolate elsewhere, DBO);
          a double-click puts it back to full -->
        <uk-knob
          v-model="masters.master"
          label=""
          :color="held ? 'var(--secondary-light)' : accent"
          :title="heldReason"
          :disabled="false"
          :min="0"
          :max="255"
          :reset="255"
        />
        <!-- The master column has no Isolate: its place is kept so the knobs stay in line -->
        <uk-button
          v-if="!master"
          v-model="group.solo"
          style="width: 90px"
          color="var(--accent-blue)"
          label="isolate"
          toggleable
        />
        <!-- The master column: Back and GO through the sections, in their order -->
        <uk-flex
          v-else
          class="sections_go"
          :gap="4"
        >
          <uk-button
            class="sections_back"
            style="width: 30px"
            icon="play"
            :disabled="!canBack"
            title="Back: the section before"
            @click="back"
          />
          <uk-button
            class="sections_go_button"
            style="width: 56px"
            label="go"
            :disabled="!canGo"
            title="GO: the next section"
            @click="go"
          />
        </uk-flex>
        <uk-button
          v-model="masters.blackout"
          style="width: 90px"
          color="var(--accent-maroon)"
          label="blackout"
          toggleable
        />
        <!-- Release: the cues played by hand turn off, the stage goes back to the chases (the
          master column's: every group's, as its Blackout is DBO) -->
        <uk-button
          style="width: 90px"
          label="release"
          :title="master
            ? 'Turn off every cue played by hand, in every group: back to the chases'
            : 'Turn off the cues played by hand: back to the chase'"
          @click="release"
        />
      </uk-flex>
    </div>
  </div>
</template>

<script>
import LiveMixin from '@/views/mixins/live.mixin';
import { CHASE_ROW_HEIGHT } from '@/views/utils/geometry';
import Targets from '@/models/DMX/targets';
import History from '@/models/DMX/history';
import { chaseColour } from '@/views/utils/chase.colour';
import { maskClass } from '@/views/components/uikit/icons/icon.mask';

/** Pointer travel (px) before a press on a section's grip becomes a drag (as lists) */
const SECTION_DRAG_THRESHOLD = 3;
/** The sections sliding apart while one is dragged (as lists) */
const SECTION_SLIDE = 'transform 0.15s ease';

export default {
  name: 'UkCueContainer',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [LiveMixin],
  props: {
    /**
     * Handle to group instance
     */
    group: {
      type: Object,
      default: () => ({}),
    },
    /**
     * The group's total chase pool size (empty and used).
     * This is used to sync each container to be the same size
     * so they can be scrolled simultaneously.
     */
    /**
     * Value in px to which the container must be automatically scrolled to
     */
    scrollTo: {
      type: Number,
      default: 0,
    },
    /**
     * Whether the container is a mastster container or not
     */
    master: Boolean,
    /**
     * Whether the container is currently selected or not
     */
    selected: Boolean,
    /**
     * Currently selected chase id
     */
    selectedChaseId: {
      type: Number,
      default: null,
    },
  },
  emits: ['scrolled', 'poolsize', 'select-chase', 'header-hover', 'section-menu'],
  data() {
    return {
      /**
       * A chase row's height (fixed geometry, px)
       */
      rowHeight: CHASE_ROW_HEIGHT,
      poolsize: 100,
      /**
       * List of chases contained within the group
       */
      chases: this.master ? [] : this.group?.chasePool.chases,
      /**
       * A section being dragged, as a list's row: where from, where to, how far it moved
       */
      drag: null,
      gripIcon: maskClass('drag'),
    };
  },
  computed: {
    /**
     * The Master row playing (-1: none), read live: it goes back to -1 when its chases end
     *
     * @type {Number}
     */
    masterPlayingRow() {
      return this.live(this.$show.master.playingRow);
    },
    /**
     * The rows this group keeps playing through when their section starts without a chase of its
     * own
     *
     * @type {Set<Number>}
     */
    keptRows() {
      return new Set(Array.from({ length: this.poolsize }, (_, row) => row)
        .filter((row) => this.keeps(row)));
    },
    /**
     * Whether GO has a section to start
     *
     * @type {Boolean}
     */
    canGo() {
      return this.live(this.$show.master.nextRow) >= 0;
    },
    /**
     * Whether Back has a section to start
     *
     * @type {Boolean}
     */
    canBack() {
      return this.live(this.$show.master.previousRow) >= 0;
    },
    /**
     * Whether the playing Master row still waits for its chases to begin, read live
     *
     * @type {Boolean}
     */
    rowWaiting() {
      const row = this.masterPlayingRow;
      if (!this.master || row < 0) return false;
      return !!this.live(Targets.read(this.$show, `lighting.master.row.${row}`))?.waiting;
    },
    /**
     * What the knob and Blackout drive: a group's dimmer knob and Blackout, or on the master
     * column the grand master and DBO (models/DMX/master.model.js). Never saved
     *
     * @type {{master: Number, blackout: Boolean}}
     */
    masters() {
      const target = this.master ? this.$show.master : this.group;
      const isMaster = this.master;
      return {
        get master() { return isMaster ? target.level : target.master; },
        set master(value) {
          if (isMaster) target.level = value;
          else target.master = value;
        },
        get blackout() { return isMaster ? target.blackout : target.disabled; },
        set blackout(value) {
          if (isMaster) target.blackout = value;
          else target.disabled = value;
        },
      };
    },
    /**
     * The column's colour: its group's, the master column's light grey
     *
     * @type {String}
     */
    accent() {
      return (!this.master && this.group.color) || 'var(--secondary-lighter)';
    },
    /**
     * Why the column's output is held back by something other than its knob: its Blackout,
     * another group isolated, DBO; empty when nothing holds it
     *
     * @type {String}
     */
    heldReason() {
      const { master } = this.$show;
      if (master.blackout) return 'Held back by DBO';
      if (this.master) return '';
      if (this.group.disabled) return 'Held back by its Blackout';
      const isolating = this.$show.groupPool.groups.some((group) => group.solo);
      if (isolating && !this.group.solo) return 'Held back: another group is isolated';
      return '';
    },
    /**
     * Whether the column's output is held back (see heldReason)
     *
     * @type {Boolean}
     */
    held() {
      return !!this.heldReason;
    },
  },
  watch: {
    scrollTo() {
      this.$refs.cue_list.scrollTo(0, this.scrollTo);
    },
  },
  methods: {
    /**
     * Propagtes scroll value to parent element
     *
     * @param {Object} e Scroll event
     */
    propagateScroll(e) {
      const scrollValue = e.target.scrollTop;
      /**
       * Chase container scrolled event
       *
       * @property {Number} scrollValue the group's chase container scroll  Top value in px
       */
      this.$emit('scrolled', scrollValue);
    },
    /**
     * Handles chase selection by re-routing user to selected chase
     *
     * @param {Object} chase Handle to the chase to be displayed
     */
    selectChase(chase) {
      if (chase) {
        this.$emit('select-chase', this.group, chase);
      }
    },
    /**
     * Handles chase creation
     *
     * @param {Object} gridIndex the grid cell index on which the chase should be created.
     */
    addChase(gridIndex) {
      if (!this.master) {
        const chase = this.group.addChase({
          color: this.group.color,
          id: gridIndex,
        });
        this.emptyCues++;
        /**
         * Chase pool size changed event
         *
         * @property {Number} poolsize the group's new pool size
         */
        this.$emit('poolsize');
        this.selectChase(chase);
      }
    },
    /**
     * Triggers chase.
     *
     * @param {Object} chase Handle to the chase to be triggered
     */
    cueChase(chase) {
      this.group.cueChase(chase);
    },
    /**
     * Handles chase deletion
     *
     * @param {Object} chase Handle to the chase to be deleted
     */
    deleteChase(chase) {
      this.group.deleteChase(chase);
      this.emptyCues--;
      this.$emit('poolsize');
    },
    /**
     * Toggles chase's state ON/OFF
     *
     * @param {Object} chase Handle to the chase to be triggered
     */
    toggle(chase) {
      this.group.toggleChase(chase);
    },
    /**
     * A chase's cell colour: its own, else its section's once named, else the group's
     *
     * @public
     * @param {Object} chase
     * @returns {String}
     */
    cellColour(chase) {
      return chaseColour(this.$show, chase, this.group);
    },
    /**
     * A row's section, if it has one
     *
     * @public
     * @param {Number} row
     * @returns {?Object}
     */
    sectionOf(row) {
      return this.$show.sections.find(row);
    },
    /**
     * Whether this group keeps playing when a section starts without a chase of its own
     *
     * @public
     * @param {Number} row
     * @returns {Boolean}
     */
    keeps(row) {
      return !this.master && this.$show.sections.keeps(row, this.group.id);
    },
    /**
     * Switches what this group does when a section starts without a chase of its own (one step)
     *
     * @public
     * @param {Number} row
     */
    toggleKeep(row) {
      if (this.master) return;
      const keep = !this.keeps(row);
      History.step(keep ? 'Keep Group' : 'Stop Group', () => {
        this.$show.sections.setKeep(row, this.group.id, keep);
      });
    },
    /**
     * GO: the next section
     *
     * @public
     */
    go() {
      this.$show.master.go();
      this.$liveTicker.bump();
    },
    /**
     * Back: the section before
     *
     * @public
     */
    back() {
      this.$show.master.back();
      this.$liveTicker.bump();
    },
    /**
     * A press on a section's grip: a drag once the pointer moves, as a list's row (it follows the
     * pointer, the sections it passes slide aside; dropped, it moves there)
     *
     * @public
     * @param {PointerEvent} e
     * @param {Number} row
     */
    pressSection(e, row) {
      // No preventDefault: it would drop the mouseup the drag cursor's overlay waits for
      if (e.button !== 0) return;
      const list = this.$refs.cue_list;
      this.drag = {
        from: row, to: row, startY: e.clientY, startScroll: list.scrollTop, dy: 0, active: false,
      };
      const move = (ev) => {
        const { drag } = this;
        if (!drag) return;
        if (!drag.active) {
          if (Math.abs(ev.clientY - drag.startY) < SECTION_DRAG_THRESHOLD) return;
          drag.active = true;
          // A closed hand wherever the pointer goes until the drop
          this.$utils.setCapture(this.$el, 'grabbing');
        }
        const max = (this.poolsize - 1 - drag.from) * this.rowHeight;
        const dy = ev.clientY - drag.startY + (list.scrollTop - drag.startScroll);
        drag.dy = Math.max(-drag.from * this.rowHeight, Math.min(max, dy));
        drag.to = Math.round((drag.from * this.rowHeight + drag.dy) / this.rowHeight);
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        const { drag } = this;
        this.drag = null;
        if (drag?.active && drag.to !== drag.from) {
          this.$show.master.moveSection(drag.from, drag.to);
          this.$liveTicker.bump();
        }
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    },
    /**
     * Where a section is drawn while one is dragged: the dragged one at the pointer, the ones it
     * passed one row aside to open its place
     *
     * @public
     * @param {Number} row
     * @returns {?Object} inline style
     */
    sectionDragStyle(row) {
      const { drag } = this;
      if (!drag?.active) return null;
      if (row === drag.from) return { transform: `translateY(${drag.dy}px)`, transition: 'none' };
      let shift = 0;
      if (drag.from < drag.to && row > drag.from && row <= drag.to) shift = -this.rowHeight;
      else if (drag.to < drag.from && row >= drag.to && row < drag.from) shift = this.rowHeight;
      return { transform: `translateY(${shift}px)`, transition: SECTION_SLIDE };
    },
    /**
     * Release (the master column: Release all): cues played by hand turn off
     *
     * @public
     */
    release() {
      if (this.master) this.$show.release();
      else this.group.release();
      this.$liveTicker.bump();
    },
    /**
     * Toggles whole master row of chases state ON/OFF
     *
     * @param {Number} rowIndex Index of the row to be toggled
     */
    toggleRow(rowIndex) {
      if (this.master) {
        this.$show.master.cueRow(rowIndex);
        this.$liveTicker.bump();
      }
    },
    /**
     * Stops all the group's chase simultaneously
     *
     * @public
     */
    stopAll() {
      this.group.stopAllChases();
    },
    /**
     * Prepare chase's element dragging.
     *
     */
    startDragChase(e, chase) {
      this.selectChase(chase);
      const chaseEl = e.currentTarget;
      this.$utils.setCapture(chaseEl, 'grab');
      const viewportOffset = chaseEl.getBoundingClientRect();
      const ctx = {
        chase,
        chaseEl,
        startY: viewportOffset.top - chaseEl.offsetTop + chaseEl.clientHeight / 2,
      };
      const dragChase = (dragEvent) => {
        this.dragChase(dragEvent, ctx);
      };
      window.addEventListener('mousemove', dragChase);
      window.addEventListener('mouseup', () => {
        window.removeEventListener('mousemove', dragChase);
      });
    },
    /**
     * Re-compute chase's Y position accordingly to mouse move
     *
     * @param {Object} e mousemove event
     */
    dragChase(e, ctx) {
      let tick = Math.min(
        Math.max(
          Math.floor((e.clientY - ctx.startY + CHASE_ROW_HEIGHT / 2) / CHASE_ROW_HEIGHT),
          0,
        ),
        this.poolsize - 1,
      );
      tick = this.chases.find((chase) => chase.id === tick) ? ctx.chase.id : tick;
      ctx.chaseEl.style.top = `${tick * CHASE_ROW_HEIGHT}px`;
      ctx.chase.id = tick;
      this.selectChase(ctx.chase);
    },
    /**
     * Ends chase element dragging procedure.
     *
     */
    stopDragChase() {
      window.removeEventListener('mousemove', this.dragChase);
    },
  },
};
</script>

<style scoped>
/* The master column's Back and GO, where groups have Isolate: as wide as their buttons */
.sections_go {
  width: 90px;
}
/* Back and GO share the width of one of the column's buttons (uk-button's 70px minimum lifted) */
.sections_back,
.sections_go_button {
  min-width: 0;
  padding: 0;
}
.sections_back :deep(.uikit_button_icon) {
  transform: scaleX(-1);
}
/* A section: its colour mark, then its name (muted while unnamed) */
.section_title {
  gap: var(--space-3);
  cursor: pointer !important;
}
.section_mark {
  flex-shrink: 0;
  width: var(--space-2);
  align-self: stretch;
  margin: var(--space-3) 0;
}
.section_name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.section_name.unnamed {
  color: var(--secondary-light);
}
/* Its number; hovered, the grip that drags it (a list's grip) */
.uikit_chase.master .section_handle {
  cursor: grab;
  touch-action: none;
  user-select: none;
}
.section_grip {
  display: none;
  width: var(--icon-sm);
  height: var(--icon-sm);
  background-color: var(--secondary-lighter);
}
.uikit_chase.master:hover .section_grip,
.uikit_chase.master.section_dragged .section_grip {
  display: block;
}
.uikit_chase.master:hover .section_number,
.uikit_chase.master.section_dragged .section_number {
  display: none;
}
/* The section being dragged: above the others, as a list's dragged row */
.uikit_chase.master.section_dragged {
  z-index: 2;
  opacity: 1 !important;
  outline: var(--border-width) solid var(--accent-blue);
  outline-offset: -1px;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.5);
  cursor: grabbing;
}
/* An empty cell its group keeps playing on: a dashed square instead of its stop */
.uikit_cue_container_empty_cue.kept .uikit_cue_container_empty_cue_btn_icon {
  background: transparent;
  border: var(--border-width) dashed var(--secondary-light);
  border-radius: 0;
}
.uikit_cue_container {
  display: flex;
  height: 100%;
  min-width: 120px;
  max-width: 120px;
  width: 100%;
  border-right: var(--border-width) solid var(--primary-dark);
  background: var(--primary-light);
  flex-direction: column;
}
.uikit_cue_container.selected, .uikit_cue_container.selected .uikit_cue_container_body_modifiers {
  background: var(--primary-lighter-alt);
}
.uikit_cue_container.master {
  border-right: none !important;
  border-left: var(--border-width) solid var(--primary-dark) !important;
}
.uikit_cue_container_header {
  display: flex;
  width: 100%;
  height: 30px;
  min-height: 30px;
  max-height: 30px;
  align-items: center;
  padding: 0 var(--space-4);
  border-bottom: var(--border-width) solid var(--primary-dark);
  border-top: 3px solid rebeccapurple;
}
.uikit_cue_container_header_dot{
  min-height: 8px;
  min-width: 8px;
  border: var(--border-width) solid transparent;
  border-radius: var(--radius-round);
  margin-right: var(--space-4);
}
.uikit_cue_container_body {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}
.uikit_cue_container_body_cue_list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  overflow-x: hidden;
  position: relative;
  height: calc(100% - 30px);
  overflow: hidden;
  overflow-y: auto;
}
.uikit_cue_container_empty_cue {
  display: flex;
  /* the row pitch minus its bottom border (fixed geometry) */
  height: calc(var(--chase-row-height) - 1px);
  min-height: calc(var(--chase-row-height) - 1px);
  background: var(--primary-lighter-alt);
  /* part of the row pitch: stays 1px whatever --border-width is */
  border-bottom: 1px solid var(--primary-dark);
  box-sizing: content-box;
}
.uikit_cue_container_empty_cue:nth-child(even) {
  background: var(--primary-light-alt);
}
/* A selected group keeps its rows striped, one step lighter than the others */
.selected .uikit_cue_container_empty_cue {
  background: color-mix(in srgb, var(--primary-lighter-alt) 70%, var(--primary-lighter));
}
.selected .uikit_cue_container_empty_cue:nth-child(even) {
  background: var(--primary-lighter-alt);
}
.uikit_cue_container_empty_cue_btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 25px;
  height: 100%;
}
.uikit_cue_container_empty_cue_btn:hover .uikit_cue_container_empty_cue_btn_icon {
  background: var(--secondary-light);
}
.uikit_cue_container_empty_cue_btn_icon {
  height: 12px;
  width: 12px;
  background: var(--secondary-darker) padding-box;
  border-radius: var(--radius-sm);
  border: var(--border-width) solid var(--primary-light);
}
.uikit_cue_container_body_modifiers {
  padding: var(--space-7) 0px;
  display: flex;
  overflow: hidden;
  align-items: center;
  justify-content: center;
  position: absolute;
  bottom: 0px;
  width: 100%;
  background: var(--primary-light);
  border-top: 1px solid var(--primary-dark)
}
</style>

<style scoped src="./uikit.chase.css"></style>
