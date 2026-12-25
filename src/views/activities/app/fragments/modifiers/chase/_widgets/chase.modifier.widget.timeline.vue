<template>
  <uk-widget
    :disabled="!pool || !pool.cues.length"
    class="widget_pool_timeline"
    :header="header"
  >
    <uk-timeline
      ref="timeline"
      class="widget_pool_timeline_grid_wrapper"
      stretch
      :ticks="pool.actualDuration * pool.barSubDiv"
      :ticks-per-bar="pool.barSubDiv"
      :end="pool.duration * pool.barSubDiv"
      :position="cursorTick"
      @seek="seek"
    >
      <template #corner>
        <div class="widget_pool_timeline_fold_btn">
          <uk-button
            v-model="folded"
            style="width: 100%; height: 100%"
            square
            color="var(--accent-blue)"
            toggleable
            label="fold cues"
            icon="hide"
          />
        </div>
      </template>
      <template #heads>
        <!-- The lanes under their family's head, as in the cue pool -->
        <template
          v-for="section in sections"
          :key="section.key"
        >
          <!-- A click folds or unfolds the family's lanes -->
          <div
            v-show="sectionShown(section)"
            class="widget_pool_timeline_family"
            :class="`timeline_family_${section.key}`"
            :style="{ '--family': section.color }"
            :title="familyFolded[section.key] ? `Show ${section.label}` : `Fold ${section.label}`"
            @click="toggleFamily(section)"
          >
            <span
              class="widget_pool_timeline_family_arrow"
              :class="[masks.arrow, { open: !familyFolded[section.key] }]"
            />
            <span
              class="widget_pool_timeline_family_icon"
              :class="section.mask"
            />
            <h4 class="widget_pool_timeline_family_label">
              {{ section.label }}
            </h4>
            <p
              v-if="holderNames[section.key]"
              class="widget_pool_timeline_family_now"
              :title="`Now: ${holderNames[section.key]}`"
            >
              {{ holderNames[section.key] }}
            </p>
          </div>
          <!-- The lane's cue, as the cue pool's row shows it -->
          <div
            v-for="lane in section.lanes"
            v-show="laneShown(section, lane)"
            :key="lane.index"
            class="widget_pool_timeline_item"
            :style="{ '--family': section.color }"
          >
            <uk-cue-picture :picture="contentOf(lane.pool.cue).picture" />
            <span class="widget_pool_timeline_item_label">
              <span class="widget_pool_timeline_item_title">
                <span
                  class="widget_pool_timeline_item_type"
                  :class="masks[lane.pool.cue.type ? 'waveform' : 'mixer']"
                />
                <h4 class="widget_pool_timeline_item_text">
                  {{ lane.pool.name }}
                </h4>
              </span>
              <p class="widget_pool_timeline_item_value">
                {{ contentOf(lane.pool.cue).summary }}
              </p>
            </span>
          </div>
        </template>
      </template>
      <template #rows="{ cell, tickAt }">
        <template
          v-for="section in sections"
          :key="section.key"
        >
          <!-- Who holds the family over time, by the playback rules -->
          <div
            v-show="sectionShown(section)"
            class="widget_pool_timeline_family_row"
            :style="{ '--family': section.color }"
          >
            <div
              v-for="(stretch, i) in holdersOf(section)"
              :key="i"
              class="widget_pool_timeline_holder"
              :style="computeStretchStyle(stretch, cell)"
              :title="`${section.label}: ${stretch.cue.name}`"
            >
              <uk-cue-picture
                small
                :picture="contentOf(stretch.cue).picture"
              />
              <p class="widget_pool_timeline_holder_name">
                {{ stretch.cue.name }}
              </p>
            </div>
          </div>
          <div
            v-for="lane in section.lanes"
            v-show="laneShown(section, lane)"
            :key="lane.index"
            :style="{ '--family': section.color }"
            class="uk_timeline_row widget_pool_timeline_grid_row"
            @dblclick="(e) => addCueItem(Math.floor(tickAt(e.clientX)), lane.pool)"
          >
            <div
              :key="renderKey"
              class="widget_pool_timeline_grid_row_sub"
            >
              <div
                v-for="(cueItem, itemIndex) in lane.pool.items"
                :key="itemIndex"
                class="widget_pool_timeline_item_cue"
                :style="computeCueStyle(cueItem, cell)"
                :title="itemTitle(cueItem)"
                @dblclick.stop
              >
                <div
                  class="widget_pool_timeline_item_cue_body"
                  @contextmenu.prevent="deleteCueItem(lane.pool, cueItem)"
                  @mousedown="(e) => startDragCue(e, cell, cueItem, lane.pool.items)"
                >
                  <svg
                    class="widget_pool_timeline_item_cue_body_curve"
                    width="100%"
                    height="100%"
                    :viewBox="curveViewBox(cueItem, cell)"
                    preserveAspectRatio="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path :d="computeCueItemCurve(cueItem, lane.pool, cell)" />
                  </svg>

                  <uk-cue-picture
                    class="widget_pool_timeline_item_cue_picture"
                    :picture="contentOf(lane.pool.cue).picture"
                  />
                  <h4 class="widget_pool_timeline_item_cue_text">
                    {{ cueItem.name }}
                  </h4>
                </div>
                <!-- Stretches off stage: covered (striped), turned off (dimmed) -->
                <span
                  v-for="(stretch, i) in coveredOf(cueItem)"
                  :key="`c${i}`"
                  class="widget_pool_timeline_item_covered"
                  :style="computeStretchStyle(stretch, cell, cueItem)"
                />
                <span
                  v-if="offOf(cueItem) !== null"
                  class="widget_pool_timeline_item_off"
                  :style="computeStretchStyle({
                    from: offOf(cueItem), to: cueItem.tick + cueItem.length,
                  }, cell, cueItem)"
                />
                <div
                  class="widget_pool_timeline_item_cue_resize"
                  @mousedown="(e) => startResizeCue(e, cell, cueItem, lane.pool.items)"
                />
              </div>
            </div>
          </div>
        </template>
      </template>
    </uk-timeline>
  </uk-widget>
</template>

<script>
import { nextTick } from 'vue';
import {
  pointerSession, positionFor, lengthFor, roomFor,
} from '@/views/components/uikit/timeline/timeline.gestures';
import LiveMixin from '@/views/mixins/live.mixin';
import {
  FAMILY_KEYS, familyIndex,
} from '@/models/DMX/families';
import { FAMILY_LOOKS } from '@/views/utils/cue.families';
import { holderName } from '@/views/utils/cue.now';
import chaseOutcome from '@/views/utils/chase.outcome';
import { sharedContent } from '@/views/utils/cue.previews';
import { maskClass } from '@/views/components/uikit/icons/icon.mask';

/**
 * The lanes' family sections, in the cue pool's order, each with its accent: its items, holders
 * and lane edges are tinted with it, so families read apart
 *
 * @constant {Array<Object>} SECTIONS
 */
const SECTIONS = FAMILY_KEYS.map((key) => ({
  key,
  family: familyIndex(key),
  label: FAMILY_LOOKS[key].label,
  mask: maskClass(FAMILY_LOOKS[key].icon),
  color: `var(${FAMILY_LOOKS[key].token})`,
}));

/**
 * Icons drawn as masks, as classes (a component per lane and item slows the panel down, a style
 * object is set again on every render)
 *
 * @constant {Object} MASKS
 */
/** The height of an item's fade curve in svg units, stretched to the lane */
const CURVE_HEIGHT = 100;
const MASKS = {
  arrow: maskClass('arrow_down'), mixer: maskClass('mixer'), waveform: maskClass('waveform'),
};

/**
 * @component ChaseModifierWidgetpoolTimeline A chase's items over time, one lane per cue grouped
 * under the cue pool's family heads. Each family head draws who holds the family when, by the
 * playback rules; an item's covered stretches are striped and its stretch after a Replace item
 * turns it off is dimmed. Items are added with a double-click, dragged, resized, deleted with a
 * right-click
 */
export default {
  name: 'ChaseModifierWidgetpoolTimeline',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  mixins: [LiveMixin],
  props: {
    /**
     * Handle to chase pool. Required: almost every render path (grid width,
     * bar labels, cursor position...) dereferences `pool` directly, so a
     * null pool would throw well before `uk-widget`'s disabled state could
     * protect anything.
     */
    pool: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      /**
       * Bumped to force a full remount of the grid rows (see forceReRender).
       */
      renderKey: 0,
      /**
       * Widget header data
       */
      header: {
        title: 'Sequence',
      },
      /**
       * Fold cues flag (only display rows containing cue items)
       */
      folded: false,
      /**
       * Cleanup callbacks of the item drags in flight (cue drag or resize), drained on unmount
       */
      activeSessions: [],
      /**
       * Families whose lanes are folded, by section key (this widget, this session)
       */
      familyFolded: {},
      /**
       * Icons drawn as masks, as classes
       */
      masks: MASKS,
    };
  },
  computed: {
    /**
     * The family sections and their lanes (each with its index in the chase's cue list, which
     * the item refs use), lanes in cue id order
     *
     * @type {Array<Object>}
     */
    sections() {
      const lanes = this.pool.cues.map((cueItemPool, index) => ({ pool: cueItemPool, index }));
      return SECTIONS.map((section) => ({
        ...section,
        lanes: lanes
          .filter((lane) => lane.pool.cue.family === section.key)
          .sort((a, b) => a.pool.cue.id - b.pool.cue.id),
      }));
    },
    /**
     * What the items do to the stage: holders per family, covered and turned-off stretches per
     * item (recomputed on edits)
     *
     * @type {Object}
     */
    outcome() {
      return chaseOutcome(this.pool, this.pool.duration * this.pool.barSubDiv);
    },
    /**
     * Each cue's picture and value line, by cue id, as the cue pool shows them (recomputed on
     * edits)
     *
     * @type {Object}
     */
    contentById() {
      const byId = {};
      this.pool.cues.forEach(({ cue }) => {
        const { previews, summary } = sharedContent(cue);
        const family = familyIndex(cue.family);
        byId[cue.id] = {
          picture: previews.find((p) => p.family === family) || previews[0] || null,
          summary,
        };
      });
      return byId;
    },
    /**
     * Who holds each family in the group now, by section key (read with the live ticker)
     *
     * @type {Object}
     */
    holderNames() {
      this.live(null);
      const lane = this.pool.cues.find((cueItemPool) => cueItemPool.cue.stage);
      const stage = lane ? lane.cue.stage : null;
      const names = {};
      SECTIONS.forEach((section) => {
        const holder = stage ? stage[section.family][0] : null;
        names[section.key] = holder ? holderName(holder) : '';
      });
      return names;
    },
  },
  watch: {
    'pool.duration': function poolDurationWatcher() {
      this.resetZoom();
    },
    'pool.actualDuration': function poolActualDurationWatcher() {
      this.resetZoom();
    },
    pool() {
      this.resetZoom();
      this.forceReRender();
      this.scrollHome();
    },
    folded() {
      this.forceReRender();
      this.scrollHome();
    },
  },
  beforeUnmount() {
    // Drain any drag still in flight so its window listeners don't outlive this component
    this.activeSessions.slice().forEach((cleanup) => cleanup());
  },
  methods: {
    /**
     * Whether a family section shows: it has lanes, with items when folded
     *
     * @public
     * @param {Object} section
     * @returns {Boolean}
     */
    sectionShown(section) {
      if (!section.lanes.length) return false;
      return !this.folded || section.lanes.some((lane) => lane.pool.items.length);
    },
    /**
     * Whether a lane shows: its family unfolded, and with items when Fold Cues is on
     *
     * @public
     * @param {Object} section
     * @param {Object} lane
     * @returns {Boolean}
     */
    laneShown(section, lane) {
      return !this.familyFolded[section.key] && (!this.folded || lane.pool.items.length > 0);
    },
    /**
     * Folds or unfolds a family's lanes
     *
     * @public
     * @param {Object} section
     */
    toggleFamily(section) {
      this.familyFolded = { ...this.familyFolded, [section.key]: !this.familyFolded[section.key] };
    },
    /**
     * A cue's picture and value line
     *
     * @public
     * @param {Object} cue
     * @returns {Object}
     */
    contentOf(cue) {
      return this.contentById[cue.id] || { picture: null, summary: '' };
    },
    /**
     * Holders' stretches of a section's family
     *
     * @public
     * @param {Object} section
     * @returns {Array<Object>}
     */
    holdersOf(section) {
      return this.outcome.families[section.family];
    },
    /**
     * An item's covered stretches
     *
     * @public
     * @param {Object} cueItem
     * @returns {Array<Object>}
     */
    coveredOf(cueItem) {
      const result = this.outcome.items.get(cueItem);
      return result ? result.covered : [];
    },
    /**
     * Where a Replace item turns an item off (in ticks), null when it plays to its end
     *
     * @public
     * @param {Object} cueItem
     * @returns {?Number}
     */
    offOf(cueItem) {
      const result = this.outcome.items.get(cueItem);
      return result ? result.offAt : null;
    },
    /**
     * Position and width of a stretch (ticks): on the timeline, or inside an item
     *
     * @public
     * @param {Object} stretch `{ from, to, cue? }`
     * @param {Number} cell pixels per tick
     * @param {?Object} [cueItem] the item it is drawn in
     * @returns {Object} css
     */
    computeStretchStyle(stretch, cell, cueItem = null) {
      const origin = cueItem ? cueItem.tick : 0;
      return {
        left: `${(stretch.from - origin) * cell}px`,
        width: `${(stretch.to - stretch.from) * cell}px`,
      };
    },
    /**
     * A time in ticks as the timeline's labels write it (bar.quarter)
     *
     * @public
     * @param {Number} tick
     * @returns {String}
     */
    barLabel(tick) {
      const sub = this.pool.barSubDiv;
      return `${Math.floor(tick / sub) + 1}.${Math.floor((tick % sub) / (sub / 4))}`;
    },
    /**
     * An item's tooltip: its cue's Mode, what covers it or turns it off, from when
     *
     * @public
     * @param {Object} cueItem
     * @returns {String}
     */
    itemTitle(cueItem) {
      const cue = cueItem.handle;
      const lines = [`${cue.name} · ${cue.relative ? 'Layer' : 'Replace'}`];
      const result = this.outcome.items.get(cueItem);
      if (result) {
        result.covered.forEach((stretch) => {
          lines.push(`Covered by ${stretch.by} from ${this.barLabel(stretch.from)} to ${this.barLabel(stretch.to)}`);
        });
        if (result.offAt !== null) {
          lines.push(`Turned off by ${result.offBy} at ${this.barLabel(result.offAt)}`);
        }
      }
      lines.push('(in this chase)');
      return lines.join('\n');
    },
    /**
     * Keeps a drag's cleanup until it ends or the widget goes
     *
     * @public
     * @param {Function} start starts the session, given its end callback; returns its cleanup
     */
    trackSession(start) {
      const cleanup = start(() => {
        const index = this.activeSessions.indexOf(cleanup);
        if (index !== -1) this.activeSessions.splice(index, 1);
      });
      this.activeSessions.push(cleanup);
    },
    /**
     * Computes a cue item's position and width
     *
     * @public
     * @param {Object} cue handle to cue item
     * @param {Number} cell pixels per tick
     * @returns {Object} css left position and width
     */
    computeCueStyle(cue, cell) {
      return {
        left: `${cue.tick * cell}px`,
        width: `${cue.length * cell - 1}px`,
      };
    },
    /**
     * An item's curve area: its width in pixels, CURVE_HEIGHT units high
     *
     * @public
     * @param {Object} cueItem
     * @param {Number} cell pixels per tick
     * @returns {String}
     */
    curveViewBox(cueItem, cell) {
      return `0 0 ${cell * cueItem.length || 1} ${CURVE_HEIGHT}`;
    },
    /**
     * Computes cue item curve as svg path data: x in item pixels, y over CURVE_HEIGHT units that
     * the svg stretches to the lane (no measuring, so it draws on the first render)
     *
     * @public
     * @param {Object} cueItem
     * @param {Object} lane the cue's lane in the chase (an edge continuing across the loop is flat)
     * @param {Number} cell pixels per tick
     * @returns {String|null}
     */
    computeCueItemCurve(cueItem, lane, cell) {
      const cue = cueItem.handle;
      const width = cell * cueItem.length;
      const h = CURVE_HEIGHT;
      const { lengthMS } = cueItem;
      if (!cue || !cue.fadeIn || !(lengthMS > 0) || !(width > 0)) return null;

      // The fades as playback plays them (shrunk to fit a short item, none where the item
      // continues across the loop), in item pixels: the Fade In curve from the bottom, a flat
      // hold at the top, the Fade Out curve down to the end
      const chase = this.pool;
      const { fadeIn, fadeOut } = cue.itemFades(
        lengthMS,
        !!lane && chase.continues(lane, cueItem),
        !!lane && chase.runsOn(lane, cueItem),
      );
      const inW = (fadeIn / lengthMS) * width;
      const outW = (fadeOut / lengthMS) * width;
      const outX = width - outW;
      const [i1, i2] = cue.fadeIn.controlPoints;
      const [o1, o2] = cue.fadeOut.controlPoints;
      const n = (v) => Number(v.toFixed(2));
      let d = inW > 0
        ? `M 0,${h} C ${n(i1.x * inW)} ${n((1 - i1.y) * h)}, ${n(i2.x * inW)} ${n((1 - i2.y) * h)}, ${n(inW)} 0`
        : `M 0,${h} L 0,0`;
      d += ` L ${n(outX)},0`;
      d += outW > 0
        ? ` C ${n(outX + o1.x * outW)} ${n(o1.y * h)}, ${n(outX + o2.x * outW)} ${n(o2.y * h)}, ${n(width)} ${h}`
        : ` L ${n(width)},0 L ${n(width)},${h}`;
      return `${d} Z`;
    },
    /**
     * The chase's playhead, in ticks (read live by the timeline's playhead)
     *
     * @public
     * @returns {Number}
     */
    cursorTick() {
      return (Number(this.pool.elapsedPerc) || 0) * this.pool.duration * this.pool.barSubDiv;
    },
    /**
     * The ruler pressed or the playhead dragged: a playing chase goes on from there
     *
     * @public
     * @param {Number} tick
     */
    seek(tick) {
      if (!this.pool.state) return;
      const end = this.pool.duration * this.pool.barSubDiv;
      this.pool.seek(Math.min(Math.floor(tick), end - 1) * this.pool.tickDuration);
      this.$liveTicker.bump();
    },
    /**
     * Resets the timeline's zoom
     *
     * @public
     */
    resetZoom() {
      if (this.$refs.timeline) this.$refs.timeline.resetZoom();
      this.forceReRender();
    },
    /**
     * Scrolls back to the start
     *
     * @public
     */
    scrollHome() {
      const el = this.$refs.timeline && this.$refs.timeline.scrollElement();
      if (el) el.scroll(0, 0);
    },
    /**
     * Deletes a cue item from the selected chase's cue item pool
     *
     * @public
     * @param {Object} cueItemPool handle to cue item pool
     * @param {Object} cueItem handle to cue item to be deleted
     */
    deleteCueItem(cueItemPool, cueItem) {
      cueItemPool.delete(cueItem);
    },
    /**
     * Adds a cue item to a lane at a tick, up to the next item
     *
     * @public
     * @param {Number} tick where it starts
     * @param {Object} cueItemPool handle to cue item pool
     */
    addCueItem(tick, cueItemPool) {
      // An effect's item lasts its Duration; a scene's fits its fades (a bar at least)
      const { cue } = cueItemPool;
      const bars = cue.type === 0
        ? Math.max(1, Math.ceil(cue.fadeIn.duration + cue.fadeOut.duration))
        : cue.duration;
      const tickDuration = roomFor(tick, bars * this.pool.barSubDiv, cueItemPool.items);
      cueItemPool.addRaw({
        tickStart: tick,
        tickDuration,
        subDiv: this.pool.barSubDiv,
      });
    },
    /**
     * An item's right edge dragged: it is resized up to the next item
     *
     * @public
     * @param {MouseEvent} e mousedown event
     * @param {Number} cell pixels per tick
     * @param {Object} cueItem the item resized
     * @param {Array} neighbours its lane's items
     */
    startResizeCue(e, cell, cueItem, neighbours) {
      this.$utils.setCapture(e.currentTarget, 'col-resize');
      const moveStart = e.clientX - cueItem.length * cell;
      this.trackSession((end) => pointerSession((ev) => {
        const requested = Math.floor((ev.clientX - moveStart) / cell);
        // 0 is legitimate (no room at all): never `||` it away
        cueItem.length = Math.max(lengthFor(requested, cueItem, neighbours), 0);
      }, end));
    },
    /**
     * An item's body dragged: it moves along its lane, never over another item
     *
     * @public
     * @param {MouseEvent} e mousedown event
     * @param {Number} cell pixels per tick
     * @param {Object} cueItem the item moved
     * @param {Array} neighbours its lane's items
     */
    startDragCue(e, cell, cueItem, neighbours) {
      if (e.button !== 0) return;
      const startX = e.clientX - cueItem.tick * cell;
      this.trackSession((end) => pointerSession((ev) => {
        const requested = Math.floor((ev.clientX - startX) / cell);
        cueItem.tick = Math.max(positionFor(requested, cueItem.length, cueItem, neighbours), 0);
      }, end));
    },
    /**
     * Force full component re-render (bumps renderKey to remount the grid
     * rows - used after structural changes like switching pool/folding
     * where cached $refs would otherwise go stale).
     *
     * @public
     */
    async forceReRender() {
      await nextTick();
      this.renderKey += 1;
    },
  },
};
</script>

<style scoped>
/* The grid's borders are part of the row and bar pitch the code lays out: they stay 1px,
   whatever --border-width is */
.widget_pool_timeline {
  width: 100%;
  position: relative;
}
/* A lane's head: its cue as the cue pool's row shows it */
.widget_pool_timeline_item {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex: 1;
  background: var(--primary-light);
  box-sizing: border-box;
  padding: 0 var(--space-4);
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
  min-height: var(--row-height-tall);
  /* Its family's accent along its left edge */
  box-shadow: inset 3px 0 0 var(--family);
  border-bottom: 1px solid var(--primary-dark) !important;
}
.widget_pool_timeline_item_label {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: var(--space-1);
  flex: 1;
  min-width: 0;
}
.widget_pool_timeline_item_title {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}
.widget_pool_timeline_item_type {
  flex-shrink: 0;
  width: var(--icon-xs);
  height: var(--icon-xs);
  background-color: var(--secondary-lighter);
}
.widget_pool_timeline_item_text {
  overflow: hidden;
  text-overflow: ellipsis;
  font-family: roboto-medium;
}
.widget_pool_timeline_item_value {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--font-xs);
  color: var(--secondary-lighter);
}
.disabled h4 {
  color: var(--secondary-light);
}
/* An item: tinted with its family's accent, its cue's picture and name over its fade curve */
.widget_pool_timeline_item_cue {
  position: absolute;
  height: 100%;
  display: flex;
  min-width: 10px;
  align-items: center;
  background: color-mix(in srgb, var(--family) 16%, var(--primary-light));
  border: 1px solid color-mix(in srgb, var(--family) 60%, var(--primary-light));
  font-family: Roboto;
  color: var(--secondary-lighter);
  cursor: pointer;
  box-sizing: border-box;
  padding-left: var(--space-3);
}
.widget_pool_timeline_item_cue:hover {
  border-color: var(--family);
}
.widget_pool_timeline_item_cue:active {
  cursor: move;
}
.widget_pool_timeline_item_cue_picture {
  position: relative;
  margin-right: var(--space-3);
}
.widget_pool_timeline_item_cue_resize {
  cursor: col-resize;
  height: 100%;
  min-height: 25px;
  width: 8px;
}
.widget_pool_timeline_item_cue_body {
  align-items: center;
  height: 100%;
  word-break: keep-all;
  overflow: hidden;
  display: flex;
  flex: 1;
}
.widget_pool_timeline_item_cue_text {
  position: relative;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: roboto-medium;
}
.widget_pool_timeline_item_cue_body_curve {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 100%;
  width: 100%;
  stroke: var(--family);
  fill: color-mix(in srgb, var(--family) 30%, transparent);
  stroke-width: 1.5px;
  stroke-opacity: .8;
}
/* Stretched to the lane: the line keeps its width */
.widget_pool_timeline_item_cue_body_curve path {
  vector-effect: non-scaling-stroke;
}
/* A family's head, on both sides at the same fixed height (it is part of the rows' pitch) */
.widget_pool_timeline_family {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex: none;
  height: 24px;
  padding: 0 var(--space-4);
  cursor: pointer;
  box-sizing: border-box;
  background: var(--primary-dark-alt);
  border-bottom: 1px solid var(--primary-dark);
  /* Its family's accent along its left edge */
  box-shadow: inset 3px 0 0 var(--family);
  overflow: hidden;
}
.widget_pool_timeline_family:hover {
  background:
    linear-gradient(var(--secondary-darker), var(--secondary-darker)), var(--primary-dark-alt);
}
/* Points down when the family's lanes show, as an unfolded list row's arrow */
.widget_pool_timeline_family_arrow {
  flex-shrink: 0;
  width: var(--icon-xs);
  height: var(--icon-xs);
  background-color: var(--secondary-lighter);
  transform: rotate(-90deg);
  transition: transform 0.15s ease;
}
.widget_pool_timeline_family_arrow.open {
  transform: none;
}
.widget_pool_timeline_family_icon {
  flex-shrink: 0;
  width: var(--icon-xs);
  height: var(--icon-xs);
  background-color: var(--family);
}
.widget_pool_timeline_family_label {
  flex-shrink: 0;
  font-size: var(--font-xs);
  text-transform: uppercase;
  color: var(--secondary-lighter);
}
.widget_pool_timeline_family_now {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: right;
  font-size: var(--font-xs);
  color: var(--secondary-light);
}
.widget_pool_timeline_family_row {
  position: relative;
  flex: none;
  height: 24px;
  min-width: 100%;
  box-sizing: border-box;
  background: var(--primary-dark-alt);
  border-bottom: 1px solid var(--primary-dark);
}
/* Who holds the family: a bar tinted with its accent, its cue's picture and name, inset 3px in
   the 24px head */
.widget_pool_timeline_holder {
  position: absolute;
  top: 3px;
  bottom: 3px;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  box-sizing: border-box;
  padding: 0 var(--space-1);
  border: 1px solid color-mix(in srgb, var(--family) 60%, var(--primary-light));
  background: color-mix(in srgb, var(--family) 22%, var(--primary-light));
  overflow: hidden;
}
.widget_pool_timeline_holder_name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-family: roboto-medium;
  font-size: var(--font-xs);
  color: var(--secondary-lighter);
}
/* An item's stretch whose families other items hold: on, but not on stage */
.widget_pool_timeline_item_covered {
  position: absolute;
  top: 0;
  bottom: 0;
  background: var(--idle-stripes);
  pointer-events: none;
}
/* An item's stretch after a Replace item turned it off */
.widget_pool_timeline_item_off {
  position: absolute;
  top: 0;
  bottom: 0;
  background: var(--primary-light);
  opacity: calc(1 - var(--opacity-dimmed));
  pointer-events: none;
}
/* The fold button fills the timeline's corner */
.widget_pool_timeline_fold_btn {
  width: 100%;
  height: 100%;
}
/* A lane's items, over its row's grid lines, the row's height */
.widget_pool_timeline_grid_row {
  display: flex;
}
.widget_pool_timeline_grid_row_sub {
  position: relative;
  flex: 1;
}
</style>
