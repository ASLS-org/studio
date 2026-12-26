<template>
  <uk-widget
    :default-docked="defaultDocked"
    :header="headerData"
    :action="headerActions"
    class="pantilt_widget"
    :class="{ no_presets: noPresets }"
    dockable
  >
    <!-- Pan across, tilt down, in degrees from the middle of each range -->
    <div
      ref="grid"
      class="pan_tilt"
      :title="`Pan ${format(panDeg)}°, tilt ${format(tiltDeg)}°: drag to aim`"
      @mousedown="startDrag($event)"
      @mouseup="stopDrag()"
    >
      <div
        ref="tick"
        :style="tickStyle"
        class="tick"
      />
      <div
        :style="fineTickStyle"
        class="tick pantilt_fine_tick"
      />
    </div>
    <uk-flex
      col
      class="textual"
      :gap="16"
    >
      <!-- Each axis in degrees, then its fine channel (0-255) to nudge it below a step -->
      <uk-flex
        v-for="axis in axes"
        :key="axis.key"
        :gap="16"
      >
        <uk-num-input
          :model-value="axis.key === 'pan' ? panDeg : tiltDeg"
          :label="axis.label"
          :min="-ranges[axis.key] / 2"
          :max="ranges[axis.key] / 2"
          :precision="1"
          :default="0"
          :disabled="fineMode"
          class="value_input"
          :class="`pantilt_${axis.key}`"
          @update:model-value="(value) => setAxis(axis.key, value)"
        />
        <uk-num-input
          :model-value="fine[axis.key]"
          label="Fine"
          :min="0"
          :max="255"
          :default="0"
          :disabled="!fineMode"
          class="value_input"
          :class="`pantilt_${axis.key}_fine`"
          :title="`${axis.label.split(' ')[0]}'s fine channel, finer than a degree step`"
          @update:model-value="(value) => setFine(axis.key, value)"
        />
      </uk-flex>
      <uk-flex style="margin-top: var(--space-4)">
        <uk-checkbox
          v-model="fineMode"
          class="pantilt_fine_mode"
          label="Set fine channels"
        />
      </uk-flex>
    </uk-flex>
    <!-- Saved positions (the show's presets), at the right end -->
    <modifier-presets
      v-if="!noPresets"
      ref="presets"
      family="position"
      @preset="pickPreset"
      @save-preset="(data) => $emit('save-preset', data)"
    />
    <modifier-popup-spread-position
      v-model="spreadState"
      :target="spreadTargetNow"
    />
  </uk-widget>
</template>

<script>
import {
  DEFAULT_RANGES, degreesOf, panTiltValue, toDmx,
} from '@/models/DMX/aim';
import ModifierPresets from './modifier.presets.vue';
import ModifierPopupSpreadPosition from './modifier.popup.spread.position.vue';

/**
 * @component PanTilt Pan and tilt in degrees from the middle of each range (the first selected
 * fixture's ranges): a pad, each axis in degrees with its fine channel (Set fine channels: the
 * fine fields and the pad's second tick), and the show's position presets. Emits DMX values
 * (coarse and fine)
 * @namespace activities/app/fragments/modifiers/widgets
 * @story Default {"panTilt":{}}
 */
export default {
  name: 'UkWidgetPantilt',
  compatConfig: {
    // or, for full vue 3 compat in this component:
    MODE: 3,
  },
  components: {
    ModifierPresets,
    ModifierPopupSpreadPosition,
  },
  props: {
    /**
     * Makes the spread target of the selection when Spread opens (`views/utils/spread.target.js`:
     * the stage or the scene being edited), null for no Spread
     */
    spreadTarget: {
      type: Function,
      default: null,
    },
    /**
     * Whether enough fixtures are selected to spread across (at least 2)
     */
    spreadable: Boolean,
    /**
     * Opt-in: no presets list and no ADD, at the widget's old width (a page without a show, such
     * as the manual's home)
     */
    noPresets: Boolean,
    /**
     * Whether the selection has a pan or tilt to save as a preset (the header's ADD)
     */
    presetsSavable: {
      type: Boolean,
      default: true,
    },
    /**
     * Pan and tilt ranges in degrees (the first selected fixture's, `aim.rangesOf`)
     */
    ranges: {
      type: Object,
      default: () => ({ ...DEFAULT_RANGES }),
    },
    panTilt: {
      type: Object,
      default: () => ({
        pan: 0,
        tilt: 0,
        panFine: 0,
        tiltFine: 0,
      }),
    },
    defaultDocked: Boolean,
  },
  emits: ['input', 'preset', 'save-preset'],
  data() {
    return {
      headerData: {
        title: 'Pan/Tilt',
        icon: 'move',
      },
      /**
       * Pan and tilt in degrees from the middle of their ranges
       */
      panDeg: 0,
      tiltDeg: 0,
      dragging: false,
      spreadState: false,
      spreadTargetNow: null,
      /**
       * The fine channels (DMX 0-255)
       */
      fine: { pan: 0, tilt: 0 },
      /**
       * Set fine channels: the Fine fields and the pad's second tick instead of the degrees
       */
      fineMode: false,
      axes: [{ key: 'pan', label: 'Pan °' }, { key: 'tilt', label: 'Tilt °' }],
    };
  },
  computed: {
    /**
     * The header's spread button
     *
     * @type {Array<Object>}
     */
    spreadActions() {
      if (!this.spreadTarget) return [];
      return [{
        text: 'spread',
        icon: 'spread',
        title: this.spreadable
          ? 'Spreads positions across the selected fixtures, in the order you picked them'
          : 'Select at least 2 fixtures to spread positions across them',
        disabled: !this.spreadable,
        callback: () => this.openSpread(),
      }];
    },
    /**
     * The header's right-hand buttons: SPREAD (when the panel offers it), then ADD
     *
     * @type {Array<Object>}
     */
    headerActions() {
      return [...this.spreadActions, ...(this.noPresets ? [] : [this.addAction])];
    },
    /**
     * The header's ADD: saves the selection's position as a preset
     *
     * @type {Object}
     */
    addAction() {
      return {
        icon: 'new',
        text: 'add',
        title: this.presetsSavable
          ? "Saves the selection's position as a preset"
          : 'The selection has no position to save',
        disabled: !this.presetsSavable,
        callback: () => this.$refs.presets?.openSave(),
      };
    },
    /**
     * The tick's place on the pad. In CSS: measuring the pad here would lay the page out again at
     * each live refresh
     *
     * @type {Object}
     */
    tickStyle() {
      return {
        left: this.along(this.panDeg / this.ranges.pan + 0.5),
        top: this.along(this.tiltDeg / this.ranges.tilt + 0.5),
        opacity: this.fineMode ? 0.4 : 1,
      };
    },
    /**
     * The fine channels' tick: each across the pad from 0 to 255
     *
     * @type {Object}
     */
    fineTickStyle() {
      return {
        left: this.along(this.fine.pan / 255),
        top: this.along(this.fine.tilt / 255),
        opacity: this.fineMode ? 1 : 0.4,
      };
    },
  },
  watch: {
    panTilt: {
      handler() {
        this.read();
      },
    },
    ranges: {
      handler() {
        this.read();
      },
    },
  },
  mounted() {
    this.read();
  },
  methods: {
    /**
     * A tick's place along a side of the pad, which it never leaves (it is 12px wide)
     *
     * @public
     * @param {Number} share 0 to 1
     * @returns {String} CSS length
     */
    along(share) {
      return `calc((100% - 12px) * ${Math.min(Math.max(share, 0), 1)})`;
    },
    /**
     * Opens Spread on the selection
     *
     * @public
     */
    openSpread() {
      if (!this.spreadTarget || !this.spreadable) return;
      this.spreadTargetNow = this.spreadTarget();
      this.spreadState = true;
    },

    /**
     * A saved position picked: the panel puts it on the selection (or links the scene's fixtures)
     *
     * @public
     * @param {Palette} preset
     */
    pickPreset(preset) {
      this.$emit('preset', preset);
    },
    /**
     * Reads the given DMX values as degrees
     *
     * @public
     */
    read() {
      if (this.dragging || !this.panTilt) return;
      const degrees = degreesOf(this.panTilt, this.ranges);
      this.panDeg = Math.round(degrees.pan * 10) / 10;
      this.tiltDeg = Math.round(degrees.tilt * 10) / 10;
      this.fine = { pan: this.panTilt.panFine || 0, tilt: this.panTilt.tiltFine || 0 };
    },
    /**
     * One axis typed in degrees: the other keeps its exact value
     *
     * @public
     * @param {String} key 'pan' or 'tilt'
     * @param {Number} degrees
     */
    setAxis(key, degrees) {
      const range = this.ranges[key];
      const clamped = Math.min(Math.max(Number(degrees) || 0, -range / 2), range / 2);
      const dmx = this.dmx();
      dmx[key] = toDmx(clamped, range);
      this.send(dmx);
    },
    /**
     * One axis's fine channel typed: its coarse value stays
     *
     * @public
     * @param {String} key 'pan' or 'tilt'
     * @param {Number} value DMX 0-255
     */
    setFine(key, value) {
      const dmx = this.dmx();
      const fine = Math.min(Math.max(Math.round(Number(value) || 0), 0), 255);
      dmx[key] = Math.floor(dmx[key]) + fine / 255;
      this.send(dmx);
    },
    /**
     * Pan and tilt now, in DMX with the fine channel as a fraction
     *
     * @public
     * @returns {{pan: Number, tilt: Number}}
     */
    dmx() {
      const value = this.panTilt || {};
      return {
        pan: (value.pan || 0) + (value.panFine || 0) / 255,
        tilt: (value.tilt || 0) + (value.tiltFine || 0) / 255,
      };
    },
    /**
     * Shows and sends a pan and tilt (DMX, fine as a fraction)
     *
     * @public
     * @param {{pan: Number, tilt: Number}} dmx
     */
    send(dmx) {
      const value = panTiltValue(dmx.pan, dmx.tilt);
      const degrees = degreesOf(value, this.ranges);
      this.panDeg = Math.round(degrees.pan * 10) / 10;
      this.tiltDeg = Math.round(degrees.tilt * 10) / 10;
      this.fine = { pan: value.panFine, tilt: value.tiltFine };
      this.$emit('input', value);
    },
    /**
     * One decimal, without a trailing ".0"
     *
     * @public
     * @param {Number} value
     * @returns {String}
     */
    format(value) {
      return String(Math.round(value * 10) / 10);
    },
    /**
     * New degrees: shown, and sent as DMX (coarse and fine)
     *
     * @public
     * @param {Number} pan degrees
     * @param {Number} tilt degrees
     */
    setDegrees(pan, tilt) {
      const clamp = (v, range) => Math.min(Math.max(Number(v) || 0, -range / 2), range / 2);
      this.send({
        pan: toDmx(clamp(pan, this.ranges.pan), this.ranges.pan),
        tilt: toDmx(clamp(tilt, this.ranges.tilt), this.ranges.tilt),
      });
    },
    startDrag(e) {
      this.$utils.setCapture(e.currentTarget, 'move');
      this.dragging = true;
      const self = this;
      window.addEventListener('mousemove', self.drag);
      window.addEventListener('mouseup', self.stopDrag);
      this.drag(e);
    },
    drag(e) {
      if (this.dragging === true) {
        const { tick } = this.$refs;
        const { grid } = this.$refs;
        const gridRect = grid.getBoundingClientRect();

        const limX = grid.clientWidth - tick.clientWidth * 2;
        const limY = grid.clientHeight - tick.clientHeight * 2;

        const posX = Math.min(Math.max(e.clientX - gridRect.left - tick.clientWidth, 0), limX);
        const posY = Math.min(Math.max(e.clientY - gridRect.top - tick.clientHeight, 0), limY);

        if (this.fineMode) {
          const dmx = this.dmx();
          this.send({
            pan: Math.floor(dmx.pan) + Math.round((posX / limX) * 255) / 255,
            tilt: Math.floor(dmx.tilt) + Math.round((posY / limY) * 255) / 255,
          });
        } else {
          this.setDegrees(
            (posX / limX - 0.5) * this.ranges.pan,
            (posY / limY - 0.5) * this.ranges.tilt,
          );
        }
      }
    },
    stopDrag() {
      window.removeEventListener('mousemove', null);
      window.removeEventListener('mouseup', null);
      this.dragging = false;
    },
  },
};
</script>

<style scoped>
/* Crosshair and guide lines are drawing, not borders: they stay 1px */
.pantilt_widget {
  /* Its old width plus the presets list: the grid keeps its square */
  min-width: calc(var(--widget-width-xl) + var(--widget-width-sm));
  width: calc(var(--widget-width-xl) + var(--widget-width-sm));
}
.pantilt_widget.no_presets {
  min-width: var(--widget-width-xl);
  width: var(--widget-width-xl);
}
.textual {
  padding: var(--space-5);
  height: 100%;
}
.pan_tilt {
  flex-shrink: 0;
  overflow: hidden;
  position: relative;
  top: -1px;
  left: -1px;
  aspect-ratio: 1 / 1;
  height: 100%;
  background-color: var(--primary-dark-alt);
  background-image:
    linear-gradient(
      to right,
      var(--primary-dark) 0,
      var(--primary-dark) 1px,
      transparent 1px,
      transparent 100%
    ),
    linear-gradient(
      to bottom,
      var(--primary-dark) 0,
      var(--primary-dark) 1px,
      transparent 1px,
      transparent 100%
    );
  background-size: 18px 18px;
  cursor: pointer;
}
.pan_tilt:before,
.pan_tilt:after {
  position: absolute;
  content: "";
  height: 100%;
  width: 0px;
  border-top: 1px solid var(--secondary-light);
  border-right: 1px solid var(--secondary-light);
  left: 50%;
}
.pan_tilt:after {
  top: 50%;
  height: 0px;
  width: 100%;
  left: 0px;
}
.tick {
  position: absolute;
  height: 12px;
  width: 12px;
  border-radius: var(--radius-round);
  border: 2px solid var(--secondary-light);
  /* background: #1e45b9; */
  background: var(--accent-blue)!important;
  z-index: 200;
  top: calc(50% - 6px);
  left: calc(50% - 6px);
  cursor: pointer;
  pointer-events: none;
  opacity: .8
}
.pantilt_fine_tick {
  background: var(--accent-pink)!important;
}
.value_input {
  width: 60px;
}
.hidden {
  display: none;
}
</style>
